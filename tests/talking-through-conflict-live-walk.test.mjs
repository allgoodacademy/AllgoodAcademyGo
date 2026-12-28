// TALKING THROUGH CONFLICT, taught live (AA-255, TC1; docs/live-kit.md), against the LOCAL emulators.
//   npm run test:talking-live
//
//   thirty        thirty students at once: every count right; one drops and comes back, one joins late, the teacher
//                 reloads mid-vote; no line is ever marked; a vote is never a skill or a finish; every ballot gone
//   three sizes   one whole class with axe on every screen, the play-on and a tie included
//   hands         every level by raised hands alone, with no student devices; who sees the button
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, counted, live, ballots, teacher, member, device, tap, seatSays, canLeave, boardSays, nameless, boardEnd, privateView } from './helpers/live-walk.mjs';
import { ID, PAGE, LEVELS, SLUGS, play, events, problems } from './helpers/talking-play.mjs';

const ASSIGNED = { assignedSims: [ID] }, PHONE = { width: 390, height: 844 }, LINES = ['line-1', 'line-2', 'line-3'];
before(async () => { if (!skip) await setUp(); });
after(tearDown);
const sit = async (d, code) => { await d.page.goto('about:blank'); await d.page.goto(`${base}${PAGE}#live=${code}`); };
const start = async (t) => { await t.goto(`${base}${PAGE}`); await t.waitForSelector('#tbar [data-teach-live]', { timeout: 30000 }); };
const lobby = async (t, lv) => { await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-open'); await t.check(`input[name="lk-group"][value="${SLUGS[lv]}"]`, { force: true }); await t.click('#lk-open'); await t.waitForSelector('#lk-go'); };
const rec = async (uid) => { const d = (await D(`users/${uid}/module_progress/${ID}`).get()).data(); return d && { ...d, state: JSON.parse(d.state) }; };
// On their own: the class's level, from its first screen.
const alone = async (k, lv) => { await k.page.waitForFunction((w) => !document.documentElement.classList.contains('lk-seated') && document.querySelector('#setup').textContent === w && document.querySelector('#app .r'), LEVELS[lv].setup, { timeout: 60000 }); await k.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); };   // the bar is measured with the first frame drawn
async function vote(code, kids, picks, round = 1) {
    await until(async () => { const r = await live(code); return r.phase === 'vote' && r.round === round; }, 'the vote is open');
    const r = await live(code), letters = picks.map((c) => 'ABC'[r.order[r.stopId].indexOf(c)]);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction((rd) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), round, { timeout: 30000 }); await tap(k, letters[i]); }));
    await until(async () => { const b = new Map((await ballots(code)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.round === round && x.pick === letters[i]; }); }, 'every vote is in');
    return Object.fromEntries(LINES.map((c) => [c, picks.filter((x) => x === c).length]));
}
// No board or seat screen ever says a line was right.
const unmarked = async (p, label) => assert.doesNotMatch(await p.evaluate(() => (document.querySelector('.ll-board:not([hidden]), .lk-seat:not([hidden])') || { innerText: '' }).innerText), /\bright answer|correct|got it right|had it at first|matched|\d+ of \d+ of you/i, label);
// Plays on to the end by the first line each time; gives back how many lines it took.
// Every screen: the words are whole, above the person, and the person is there.
const picture = (t) => t.evaluate(() => { const p = document.querySelector('.tt-pic'); if (!p) return []; const P = p.getBoundingClientRect(), w = p.querySelector('.tt-who').getBoundingClientRect(); return [...(w.height < 170 ? [`small: ${w.height}`] : []), ...(w.bottom > P.bottom + 1 ? ['the person is cut'] : []), ...[...p.querySelectorAll('.b')].flatMap((e) => { const r = e.getBoundingClientRect(); return r.right > P.right + 1 || r.bottom > w.top + 1 ? [`cut or on the face: ${e.textContent}`] : []; })]; });
async function playOn(t, look = async () => {}) { let n = 0; for (;;) { await t.waitForSelector('#tt-over'); assert.deepEqual(await picture(t), []); await look(n); if (await t.locator('#tt-own').count()) return n; await t.click('.tt-play [data-n="0"]'); n++; } }

test('thirty students at once: every count right, no line is marked, and every ballot goes', { skip, timeout: 400000 }, async () => {
    const CODE = `TCL${RUN}`, N = 30, lv = 1, S = LEVELS[lv].id, T = await teacher('talk_load', [CODE], LAPTOP, ASSIGNED), t = T.page, kids = [];
    for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: 6 }, () => member(CODE, PHONE, { light: true }))));
    const early = kids.slice(0, 29), late = kids[29];
    await start(t); await lobby(t, lv); await Promise.all(early.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '29 students aboard');
    const v = await privateView(T); await v.says('.lv-line', '29 of 30 here'); await t.click('#lk-go'); await t.click('#ll-film-go');
    const first = kids.map((k, i) => LINES[i % 3]);
    await vote(CODE, early, first.slice(0, 29));
    await kids[7].ctx.setOffline(true); await seatSays(kids[7], /Reconnecting/);
    await sit(late, CODE); await late.page.waitForSelector('.lk-opts'); await boardSays(t, '#lk-n', '29 of 30 answered'); await v.secret(t); await nameless(t, 'the vote');
    await t.reload(); await boardSays(t, '#lk-n', '29 of 30 answered');
    let r = await live(CODE); assert.equal(r.group, SLUGS[lv], 'a reload keeps the level'); await tap(late, 'ABC'[r.order[S].indexOf(first[29])]); await boardSays(t, '#lk-n', '30 of 30 answered');
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); r = await counted(CODE, S, 'r1'); assert.deepEqual(r.counts[S].r1, { 'line-1': 10, 'line-2': 10, 'line-3': 10 }, 'the dropped student is counted, and so is the late one'); await unmarked(t, 'the split');
    await t.click('#lk-talk'); await kids[7].ctx.setOffline(false); await seatSays(kids[7], /Talk it over|Which line would you say/); await t.click('#lk-again');
    const again = await vote(CODE, kids, kids.map((k, i) => LINES[i % 5 ? 1 : 0]), 2);
    await boardSays(t, '#lk-n', '30 of 30 answered'); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); assert.deepEqual((await counted(CODE, S, 'r2')).counts[S].r2, { ...again }); assert.deepEqual(again, { 'line-1': 6, 'line-2': 24, 'line-3': 0 });
    await t.click('#lk-check'); await t.waitForSelector('[data-play]'); assert.equal(await t.locator('[data-play]').count(), 1); assert.equal(await t.getAttribute('[data-play]', 'data-play'), 'line-2', 'the top line after talking'); await unmarked(t, 'what they say back');
    const n = LEVELS[lv].n, back = LINES.map((x, i) => n[n.hi.r[i][1]] && n[n.hi.r[i][1]].m); for (const b of back) assert.ok((await t.textContent('#ll-body')).includes(b), `the board says: ${b}`);
    await seatSays(kids[1], new RegExp('You picked')); await unmarked(kids[1].page, 'a seat');
    const before = JSON.stringify(await live(CODE)); await t.click('[data-play]'); assert.ok(await playOn(t) > 0); assert.equal(JSON.stringify(await live(CODE)), before, 'raised hands save nothing');
    for (const k of kids) { assert.equal(await rec(k.uid), undefined, 'a vote saves nothing of a student'); assert.deepEqual((await events(k.page)).filter((e) => /sim_check|sim_predict|complete/.test(e.ev)), []); }
    const run = (await live(CODE)).run; assert.equal(await t.textContent('#tt-own'), 'Let them finish on their own'); await t.click('#tt-own'); await Promise.all(kids.map((k) => alone(k, lv))); await boardSays(t, '#lk-pace', '30', 60000);
    for (let i = 0; i < N; i += 10) await Promise.all(kids.slice(i, i + 10).map((k) => play(k.page, lv, { from: 'class' })));
    await boardSays(t, '#lk-pace', 'Finished30', 90000); await v.says('.lv-wait', 'Everyone here has finished'); await nameless(t, 'solo');
    await t.click('#lk-end'); await boardEnd(t); await v.says('h3', 'Your report'); await v.says('.lv-r', '24'); assert.doesNotMatch(await v.page.textContent('#pane-live'), /\d+ of 30, then|Look again/); await v.shot('talk-private-report');
    await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted at the end');
    const kept = (await D(`classrooms/${CODE}/live_results/${run}`).get()).data(); assert.equal(kept.here, 30); assert.deepEqual({ r1: kept.counts[S].r1, r2: kept.counts[S].r2 }, { r1: { 'line-1': 10, 'line-2': 10, 'line-3': 10 }, r2: again }); assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
    for (const [i, k] of kids.entries()) { await until(async () => (await rec(k.uid))?.completed === true, `student ${i} finished`); const d = await rec(k.uid); assert.deepEqual([d.state.done, Object.keys(d.state.first)], [{ 2: 'Done' }, ['l2-new']]); assert.doesNotMatch(JSON.stringify(await events(k.page)), new RegExp(`${CODE}|${k.uid}|line-\\d`), 'nothing about the class in an event'); }
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

for (const size of [LAPTOP, { width: 1000, height: 560 }, PHONE]) {
    const at = String(size.width);
    test(`one whole class at ${at}, axe on every screen`, { skip, timeout: 300000 }, async () => {
        const CODE = `TC${at}${RUN}`, lv = 0, S = LEVELS[lv].id, T = await teacher(`talk_walk_${at}`, [CODE], size, ASSIGNED), t = T.page;
        const seen = async (label) => {
            await axe(t, `${label} at ${at}`); await shot(t, `live-${at}-${label.replace(/\W+/g, '-')}`); await unmarked(t, label);
            for (const cta of await t.locator('#ll-foot button').all()) { const b = await cta.boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= size.height + 1 && b.x >= -1 && b.x + b.width <= size.width + 1 && b.height >= 43.5, `its buttons are on screen: ${label} at ${at}`); }
            assert.deepEqual(await picture(t), [], `the picture side: ${label} at ${at}`);
        };
        await start(t); await axe(t, `the levels at ${at}`); await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-open'); assert.equal(await t.locator('input[name="lk-group"]').count(), 5); await seen('which level'); await t.click('#lk-back'); await t.waitForSelector('#tbar [data-teach-live]');
        await lobby(t, lv); const s = await member(CODE, size), five = [s, ...await Promise.all(Array.from({ length: 4 }, () => member(CODE, PHONE, { light: true })))]; await Promise.all(five.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '5 students aboard'); await seen('lobby'); await axe(s.page, `the seat at ${at}`);
        await t.click('#lk-go'); await t.waitForSelector('#ll-film-go'); await seen('the moment'); await seatSays(s, /Eyes on the board/); await t.click('#ll-film-go'); await t.waitForSelector('#lk-show');
        await s.page.waitForSelector('.lk-opts'); await canLeave(s); await axe(s.page, `the vote on a device at ${at}`); await shot(s.page, `live-${at}-seat-vote`); await seen('vote');
        await vote(CODE, five, ['line-1', 'line-1', 'line-2', 'line-3', 'line-3']); await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); await seen('the split');
        await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); await seen('talk'); await t.click('#lk-again'); await vote(CODE, five, ['line-1', 'line-1', 'line-3', 'line-3', 'line-2'], 2); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await seen('the second split');
        await t.click('#lk-check'); await t.waitForSelector('[data-play]'); assert.equal(await t.locator('[data-play]').count(), 2, 'a tie: the teacher picks'); await seen('what she says back'); await seatSays(s, /You picked/); await axe(s.page, `what she says back, on a device at ${at}`); await shot(s.page, `live-${at}-seat-back`);
        await t.click('[data-play="line-3"]'); await playOn(t, (n) => seen(`play on ${n}`)); await t.click('#tt-over'); await t.waitForSelector('[data-play]'); await t.click('[data-play="line-1"]'); await playOn(t); await seen('the end of it');
        await t.click('#tt-own'); await alone(s, lv); assert.deepEqual(await problems(s.page), []); await seen('own pace');
        await t.click('#lk-bring'); await s.page.waitForSelector('html.lk-seated'); assert.equal(await s.page.isVisible('#app'), false); await t.click('[data-lk="own"]'); await alone(s, lv);
        await play(s.page, lv, { from: 'class', look: async (p, k, h) => assert.deepEqual(await problems(p), [], h) }); await boardSays(t, '#lk-pace', 'Finished1');
        await t.click('#lk-end'); await boardEnd(t); await seen('mission complete'); assert.match(await t.textContent('.mc-end'), /Look back at what you said\.You can always try a different line\./); assert.equal(await five[1].page.isVisible('#app'), true, 'a student still playing keeps playing');
        assert.deepEqual([T, ...five].flatMap((x) => x.errors), []); await Promise.all([T, ...five].map((x) => x.ctx.close()));
    });
}

test('every level by raised hands alone, the report\'s split, and who sees the button', { skip, timeout: 240000 }, async () => {
    const CODE = `TCH${RUN}`, T = await teacher('uat-test-hands', [CODE], LAPTOP, ASSIGNED), t = T.page, [N, V, w] = [await teacher('talk_none', []), await device(LAPTOP), await member(CODE, PHONE)];
    for (const x of [N, V, w]) { await x.page.goto(`${base}${PAGE}`); await x.page.waitForSelector('.lv button'); await x.page.waitForTimeout(2500); assert.equal(await x.page.locator('[data-teach-live], #ll-board').count(), 0); }
    for (let lv = 0; lv < 5; lv++) {
        const S = LEVELS[lv].id; await start(t); await lobby(t, lv); await t.click('#lk-go'); await t.click('#ll-film-go'); await t.click('#lk-count'); await t.fill('.lk-hands [data-h="line-2"]', '14'); await t.fill('.lk-hands [data-h="line-1"]', '3'); await boardSays(t, '#lk-n', '17 hands'); await t.click('#lk-show');
        if (await t.locator('#lk-check').count() === 0) await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.click('[data-play="line-2"]'); await playOn(t); await unmarked(t, `level ${lv + 1}`); await t.click('#tt-own'); await t.click('#lk-end'); await boardEnd(t);
        await until(async () => (await D(`classrooms/${CODE}/live_results/${(await live(CODE)).run}`).get()).exists, 'the counts are kept'); assert.deepEqual((await live(CODE)).counts[S].r1, { 'line-1': 3, 'line-2': 14, 'line-3': 0 });
        await t.click('#lk-home'); await t.waitForFunction(() => !document.documentElement.classList.contains('lk-live'));
    }
    await play(w.page, 0); await until(async () => (await rec(w.uid))?.completed, 'one student played');   // so the report has someone in it
    await t.goto('about:blank'); await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 }); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    await t.waitForSelector('[data-live-class]'); const said = await t.textContent('[data-live-class]'); assert.match(said, /No line is right or wrong/); assert.match(said, /No second vote/); assert.doesNotMatch(said, /\d+ of 17|matched/); await axe(t, 'the report, with the split'); await t.locator('[data-live-class]').scrollIntoViewIfNeeded(); await shot(t, 'talk-class-report');
    await sit(w, CODE); await seatSays(w, /Your class isn't live right now/);
    // Class ends while they're in it: half a level keeps no place, so the screen never says so.
    await start(t); await lobby(t, 2); await sit(w, CODE); await boardSays(t, '#lk-here', '1 student aboard'); await t.click('#lk-go'); await t.click('#ll-film-go'); await w.page.waitForSelector('.lk-opts'); await t.click('[data-lk="end"]'); await seatSays(w, /That's a wrap/); assert.match(await w.page.textContent('#lk-scr'), /is here if you want to play it on your own/); assert.doesNotMatch(await w.page.textContent('#lk-scr'), /place is saved/);
    const all = [T, N, V, w]; assert.deepEqual(all.flatMap((x) => x.errors), []); await Promise.all(all.map((x) => x.ctx.close()));
});

// After Back the classes are read again. A press before they arrive used to find none and do nothing.
test('Back, then the button again before the classes are read: it still opens', { skip, timeout: 120000 }, async () => {
    const T = await teacher('talk_quick', [`TQ${RUN}`], LAPTOP, ASSIGNED), t = T.page;
    await start(t); await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-open');
    // Hold only the read of her classes, the part that used to leave her with none.
    const held = []; let hold = true;
    await t.route(/\/google\.firestore\.v1\.Firestore\//, (r) => { if (hold && /classrooms/.test(decodeURIComponent(r.request().postData() || ''))) held.push(r); else r.continue(); });
    await t.click('#lk-back'); await until(async () => held.length > 0, 'the classes are being read again');
    await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-open', { timeout: 5000 });
    hold = false; await Promise.all(held.map((r) => r.continue().catch(() => {}))); await t.waitForTimeout(1500);
    assert.equal(await t.locator('#lk-open').count(), 1, 'the picker stays when they arrive');
    assert.deepEqual(T.errors, []); await T.ctx.close();
});
