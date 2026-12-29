// THE FIGURE-IT-OUT FAIR, taught live (docs/live-kit.md), against the LOCAL emulators.   npm run test:fair-live
//   sizes    one whole class at three sizes with axe on every screen, then the ribbon round alone, brought back, and the report
//   booths   all nine booths, every vote, a teacher and two students
//   thirty   thirty students at once in one booth: every count right, and who is where on their own
//   who      signed out and a teacher with no class get raised hands; a student never sees the button; each booth's paper sheet
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, counted, live, ballots, teacher, member, device, tap, seatSays, canLeave, boardSays, nameless, boardEnd, privateView } from './helpers/live-walk.mjs';

const need = createRequire(import.meta.url), { CLASS } = need('../public/simulations/the-figure-it-out-fair/class.js'), { BOOTHS } = need('../public/simulations/the-figure-it-out-fair/model.js');
const ID = 'the-figure-it-out-fair', PAGE = `/simulations/${ID}/`, PHONE = { width: 390, height: 844 }, SMALL = { width: 1000, height: 560 }, SET = { assignedSims: [ID] };
before(async () => { if (!skip) await setUp(); });
after(tearDown);
const go = async (p, hash = '') => { await p.goto('about:blank'); await p.goto(`${base}${PAGE}${hash}`); await p.waitForFunction(() => window.FairLive); };
const sit = (d, code) => go(d.page, `#live=${code}`);
const letter = (r, c) => 'ABCD'[r.order[r.stopId].indexOf(c)];
const openBooth = async (t, id) => { await t.evaluate((x) => goIn(x), id); await t.click(`[data-fair-teach="${id}"]`); };
const alone = (k) => k.page.waitForFunction(() => !document.documentElement.classList.contains('lk-seated') && document.querySelector('#app .board'));
async function vote(code, kids, picks, round = 1) {
    await until(async () => { const r = await live(code); return r.phase === 'vote' && r.round === round; }, 'the vote is open'); const r = await live(code);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction((n) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (n === 2), round, { timeout: 30000 }); await tap(k, letter(r, picks[i])); }));
    await until(async () => { const b = new Map((await ballots(code)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.stop === r.stopId && x.round === round && x.pick === letter(r, picks[i]); }); }, 'every vote is in');
}
// The ribbon round, all five right.
async function ribbon(k) {
    const p = k.page; await p.click('#a');
    for (let i = 0; i < 5; i++) {
        await p.waitForSelector('#q .opt, #q .cells button');
        await p.evaluate(() => { if (document.querySelector('#q .opt')) document.querySelectorAll('#q .opt')[item.opts.findIndex((o) => o.ok)].click(); else { item.ans.forEach((h) => document.querySelector(`[data-c="${key(h)}"]`).click()); document.querySelector('#chk').click(); } });
        await p.click('#n');
    }
    await p.waitForFunction(() => /You won the ribbon/.test(document.querySelector('#app').textContent));
}
const cut = (p, tall) => p.evaluate((t) => ['.ll-scene', '.ll-body', '#lk-scr'].flatMap((s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return []; return [...(e.scrollWidth > e.clientWidth + 1 ? [`${s} is wider than its box`] : []), ...(!t && e.scrollHeight > e.clientHeight + 1 ? [`${s} scrolls`] : [])]; }), tall);

for (const [size, seat, id] of [[LAPTOP, PHONE, 'shapes'], [SMALL, SMALL, 'words'], [PHONE, LAPTOP, 'matrix']]) test(`one whole class at ${size.width}: ${id}, axe on every screen`, { skip, timeout: 300000 }, async () => {
    const CODE = `FW${size.width}${RUN}`, T = await teacher(`fair_${size.width}`, [CODE], size, SET), t = T.page;
    const seen = async (l) => { await shot(t, `fair-${size.width}-${l}`); await axe(t, `${l} at ${size.width}`); assert.deepEqual(await cut(t, size.width < 821), [], `${l} at ${size.width}`); };
    const own = async (l) => { await canLeave(s); await shot(s.page, `fair-seat-${seat.width}-${l}`); await axe(s.page, `${l} on a device`); assert.deepEqual(await cut(s.page, seat.width < 821), [], `${l} on a device`); };
    await go(t); await t.click('[data-fair-teach=""]'); await t.waitForSelector('#lk-open'); assert.equal(await t.locator('input[name="lk-group"]').count(), 9); await seen('which-booth'); await t.check(`input[value="${id}"]`, { force: true }); await t.click('#lk-open'); await t.waitForSelector('#lk-go'); assert.equal((await live(CODE)).group, id);
    const s = await member(CODE, seat), kids = [s, ...await Promise.all(Array.from({ length: 4 }, () => member(CODE, PHONE, { light: true })))]; await Promise.all(kids.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '5 students aboard'); await seen('lobby'); const v = await privateView(T);
    await t.click('#lk-go'); await t.waitForSelector('.fair-film'); await seen('film'); await seatSays(s, /Eyes on the board/); await t.click('#lk-vote');
    for (let q = 0; q < 3; q++) {
        await vote(CODE, kids, ['c2', 'c2', 'c1', 'c3', 'c1']); await seen(`vote-${q + 1}`); await own(`vote-${q + 1}`); await nameless(t, 'the vote'); await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); await seen(`split-${q + 1}`);
        if (q === 1) { await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); await own('talk'); await t.click('#lk-again'); await vote(CODE, kids, ['c2', 'c1', 'c1', 'c1', 'c1'], 2); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); }
        await t.click('#lk-check'); await t.waitForSelector('.mc-answers .yes'); await seen(`answer-${q + 1}`); await seatSays(s, /You picked/); await seatSays(kids[2], /You found it/); await own(`answer-${q + 1}`); await t.click('#lk-next');
    }
    await Promise.all(kids.map(alone)); await boardSays(t, '#lk-pace', 'Ribbon round5'); await seen('solo'); await v.says('.lv', BOOTHS.find((b) => b.id === id).name);
    assert.deepEqual(await s.page.evaluate(() => [run.lesson, run.phase, run.lit, run.tries]), [id, 'ribbon', [1, 1, 1], [0, 0, 0]], 'three bulbs from the class, and none of it counted as their own');
    await ribbon(s); await boardSays(t, '#lk-pace', 'Finished1'); await t.click('#lk-bring'); await s.page.waitForSelector('html.lk-seated'); await t.click('[data-lk="own"]'); await alone(s); await s.page.waitForFunction(() => /You won the ribbon/.test(document.querySelector('#app').textContent));
    const run = (await live(CODE)).run; await t.click('#lk-end'); await boardEnd(t); await seen('end'); await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted'); const kept = (await D(`classrooms/${CODE}/live_results/${run}`).get()).data();
    assert.deepEqual([kept.group, kept.here, kept.counts[`${id}-2`].r2.c1], [id, 5, 4]); await t.click('#lk-home'); await t.waitForSelector('h1.nm');
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

test('all nine booths: every vote on both devices, the answer, and that booth\'s ribbon round', { skip, timeout: 500000 }, async () => {
    const CODE = `FE${RUN}`, T = await teacher('fair_every', [CODE], LAPTOP, SET), t = T.page, kids = [await member(CODE, PHONE), await member(CODE, SMALL)], bad = [];
    for (const { id } of BOOTHS) {
        await go(t); await openBooth(t, id); await t.waitForSelector('#lk-go'); await Promise.all(kids.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '2 students aboard'); await t.click('#lk-go'); await t.click('#lk-vote');
        for (const [q, { it }] of CLASS[id].stops.entries()) {
            await vote(CODE, kids, ['c1', 'c2']); for (const k of kids) { assert.equal(await k.page.locator('.lk-opts button').count(), it.opts.length); bad.push(...(await cut(k.page, k === kids[0])).map((x) => `${id} ${q + 1}, a device: ${x}`)); } bad.push(...(await cut(t)).map((x) => `${id} ${q + 1}, the board: ${x}`));
            await t.click('#lk-count'); await t.locator('.lk-hands input').first().fill('7'); await t.click('#lk-show'); await t.click('#lk-check'); await t.waitForSelector('.yes'); await seatSays(kids[0], /You found it/); await seatSays(kids[1], /You picked/); bad.push(...(await cut(t)).map((x) => `${id} answer ${q + 1}, the board: ${x}`)); await t.click('#lk-next');
        }
        for (const k of kids) { await alone(k); assert.deepEqual(await k.page.evaluate(() => [run.lesson, run.phase]), [id, 'ribbon']); } await t.click('#lk-end'); await boardEnd(t); await until(async () => (await live(CODE)).phase === 'end', 'the end is saved');
    }
    assert.deepEqual(bad, []); assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

test('thirty students at once: every count right, one drops, one joins late, and the class stops early', { skip, timeout: 400000 }, async () => {
    const CODE = `FT${RUN}`, T = await teacher('fair_thirty', [CODE], LAPTOP, SET), t = T.page, kids = []; for (let i = 0; i < 30; i += 6) kids.push(...await Promise.all(Array.from({ length: 6 }, () => member(CODE, PHONE, { light: true }))));
    await go(t); await openBooth(t, 'nanalog'); await t.waitForSelector('#lk-go'); await Promise.all(kids.slice(0, 29).map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '29 students aboard'); await t.click('#lk-go'); await t.click('#lk-vote');
    const pick = kids.map((k, i) => `c${(i % 4) + 1}`); await vote(CODE, kids.slice(0, 29), pick.slice(0, 29)); await kids[7].ctx.setOffline(true); await sit(kids[29], CODE); await kids[29].page.waitForSelector('.lk-opts'); await tap(kids[29], letter(await live(CODE), pick[29])); await boardSays(t, '#lk-n', '30 of 30 answered');
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); assert.deepEqual((await counted(CODE, 'nanalog-1', 'r1')).counts['nanalog-1'].r1, { c1: 8, c2: 8, c3: 7, c4: 7 }); await kids[7].ctx.setOffline(false); await t.click('#lk-check'); await t.waitForSelector('.yes'); await seatSays(kids[7], /You picked/);
    await t.click('[data-lk="own"]'); await Promise.all(kids.map(alone)); assert.deepEqual(await kids[3].page.evaluate(() => [run.phase, run.lit, run.obj]), ['practice', [1, 0, 0], 1], 'the bulbs the class never reached are theirs to light'); await boardSays(t, '#lk-pace', 'Lighting bulbs30');
    await t.click('#lk-end'); await boardEnd(t); assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

test('who gets what: signed out, no class, a student, and the paper sheets', { skip, timeout: 200000 }, async () => {
    for (const d of [await device(LAPTOP, { role: 'teacher' }), await teacher('fair_none', [])]) {
        const t = d.page; await go(t); await openBooth(t, 'numbers'); await t.waitForSelector('.fair-film'); assert.equal(await t.locator('.lk-join').count(), 0); await t.click('#lk-vote'); await t.locator('.lk-hands input').first().fill('12'); await boardSays(t, '#lk-n', '12 hands'); await axe(t, 'raised hands'); await t.click('#lk-show'); await t.click('#lk-check'); await t.waitForSelector('.yes');
        await t.click('[data-lk="own"]'); const [sheet] = await Promise.all([t.context().waitForEvent('page'), t.click('.fair-paper')]); await sheet.waitForSelector('.ws'); assert.equal(new URL(sheet.url()).hash, '#numbers-paper'); await sheet.close(); await t.click('#lk-end'); await t.waitForSelector('.mc-end'); await t.click('#lk-home'); await t.waitForSelector('h1.nm'); assert.deepEqual(d.errors, []); await d.ctx.close();
    }
    const CODE = `FS${RUN}`, T = await teacher('fair_who', [CODE], LAPTOP, SET), k = await member(CODE, PHONE); await go(k.page); await k.page.waitForFunction(() => document.documentElement.classList.contains('ab-student')); assert.equal(await k.page.isVisible('.forclass'), false, 'no Teach it live for a student');
    for (const { id } of BOOTHS) { await go(T.page, `#${id}-paper`); await T.page.waitForSelector('.ws.key'); assert.deepEqual(await T.page.evaluate(() => [...document.querySelectorAll('.ws')].map((w) => [w.querySelectorAll('ol>li').length, w.scrollHeight <= w.clientHeight + 1])), [[6, true], [6, true]], id); await axe(T.page, `${id} on paper`); }
    assert.deepEqual([...T.errors, ...k.errors], []); await Promise.all([T.ctx.close(), k.ctx.close()]);
});
