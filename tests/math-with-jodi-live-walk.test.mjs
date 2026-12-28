// MATH WITH JODI, taught live (AA-282, MJ5; docs/live-kit.md), against the LOCAL emulators.
//   npm run test:math-with-jodi-live            thirty students in three lessons, a class at four sizes, who gets what
//   npm run test:math-with-jodi-live-every      all 73, a teacher and two students in each (MJ_PART=1/3 splits it)
//
//   thirty        in `factors`, `same` and `slope`: every count right; one drops and comes back, one joins late, one reloads
//                 mid-vote and so does the teacher; a vote never changes a student's skills; the report names the lesson
//   sizes         one whole class with axe on every screen, nothing cut off
//   who           no class, signed out, two classes, a class live in another lesson, a lesson switched off, the picker
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, counted, live, ballots, teacher, member, device, tap, seatSays, canLeave, boardSays, nameless, boardEnd, privateView } from './helpers/live-walk.mjs';
import { player, liveProblems } from './helpers/math-play.mjs';

const { MODS, H } = createRequire(import.meta.url)('../scripts/lib/math-with-jodi.js'), byId = (id) => MODS.find((m) => m.id === id);
const ID = 'math-with-jodi', PAGE = '/jsh/math-with-jodi/', PHONE = { width: 390, height: 844 }, SMALL = { width: 1000, height: 560 }, ASSIGNED = { assignedSims: [ID] };
const SHOT = new Set(['same', 'factors', 'slope', 'powers', 'roots']);
const EVERY = !!process.env.MJ_EVERY, [part, of] = (process.env.MJ_PART || '1/1').split('/').map(Number), only = (process.env.MJ_LIVE || '').split(',').filter(Boolean);
before(async () => { if (!skip) await setUp(); });
after(tearDown);
const go = async (p, hash = '') => { await p.goto('about:blank'); await p.goto(`${base}${PAGE}${hash}`); };
const sit = (d, code) => go(d.page, `#live=${code}`);
const asks = (id) => byId(id).beats.filter((b) => b.k === 'ask');
const letter = (r, c) => 'ABCD'[r.order[r.stopId].indexOf(c)];
const saved = async (uid) => { const d = (await D(`users/${uid}/module_progress/${ID}`).get()).data(); return d ? JSON.parse(d.state || 'null') || d : null; };
const skills = async (uid) => JSON.stringify(((await saved(uid)) || {}).skills || {});
const fits = async (p, label, tall = false) => assert.deepEqual(await liveProblems(p, { tall }), [], label);
async function vote(code, kids, picks, round = 1) {
    await until(async () => { const r = await live(code); return r.phase === 'vote' && r.round === round; }, 'the vote is open');
    const r = await live(code);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction((rd) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), round, { timeout: 30000 }); await tap(k, letter(r, picks[i])); }));
    await until(async () => { const b = new Map((await ballots(code)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.run === r.run && x.stop === r.stopId && x.round === round && x.pick === letter(r, picks[i]); }); }, 'every vote is in');
    return Object.fromEntries(byId(r.group).beats.find((b, j) => b.k === 'ask' && (r.stop ? j > 1 : j < 1)).opts.map((o, k) => [`c${k + 1}`, picks.filter((x) => x === `c${k + 1}`).length]));
}
// The steps and the words, one tap at a time, then their turn.
async function toTry(t, id, look = async () => {}) { const n = byId(id).beats[1].steps.length; await t.waitForSelector('#mj-next'); for (let i = 0; i < n; i++) { await look(`step ${i + 1}`); await t.click('#mj-next'); } await look('the words'); await t.click('#lk-vote'); await t.waitForSelector('#ll-scene .mj-try'); }
const doBeat = (id) => { const d = byId(id).beats[3]; return { I: d.input, k: d.input.kind, ans: d.ans, rc: d.rc, form: d.form, opts: (d.input.opts || []).map((o) => !!o.ok) }; };
const inPractice = (k, id) => k.page.waitForFunction((n) => !document.documentElement.classList.contains('lk-seated') && document.querySelector('.card.q') && window.__cur && window.mod2(n).skills.some((s) => s[0] === window.__cur.id), id, { timeout: 60000 });

if (!EVERY) {
for (const id of ['factors', 'same', 'slope'].filter((x) => !only.length || only.includes(x))) test(`thirty students at once in ${id}: every count right, and a vote never touches a skill`, { skip, timeout: 500000 }, async () => {
    const CODE = `MJ${id.slice(0, 2).toUpperCase()}${RUN}`, N = 30, T = await teacher(`math_${id}`, [CODE], LAPTOP, ASSIGNED), t = T.page, kids = [], S = [`${id}-1`, `${id}-2`], n = asks(id).map((b) => b.opts.length);
    for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: 6 }, () => member(CODE, PHONE, { light: true }))));
    const early = kids.slice(0, 29), late = kids[29], pick = (q, i) => `c${(i % n[q]) + 1}`;
    await go(t, `#${id}`); await t.click(`[data-go="${id}-teach"]`); await t.waitForSelector('#lk-go'); assert.equal(await t.locator('input[name="lk-group"]').count(), 0, 'on a lesson she never picks one'); assert.equal((await live(CODE)).group, id);
    await Promise.all(early.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '29 students aboard'); const v = await privateView(T); await v.says('.lv-line', '29 of 30 here'); await v.says('.lv-notes', H.plain(byId(id).teach.ask)); await v.says('.lv-notes', H.plain(byId(id).teach.watch));
    await t.click('#lk-go'); const first = kids.map((k, i) => pick(0, i)); await vote(CODE, early, first.slice(0, 29));
    await kids[7].ctx.setOffline(true); await seatSays(kids[7], /Reconnecting/); await sit(late, CODE); await late.page.waitForSelector('.lk-opts'); await kids[3].page.reload(); await kids[3].page.waitForSelector('.lk-opts [aria-pressed=true]');
    await boardSays(t, '#lk-n', '29 of 30 answered'); await v.secret(t); await nameless(t, 'the vote'); assert.doesNotMatch(await t.evaluate(() => document.documentElement.outerHTML), new RegExp(H.plain(byId(id).teach.watch).slice(0, 24).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'her notes are not on the board');
    assert.equal(await t.locator('.yes, .no').count(), 0, 'no answer before it is shown'); assert.doesNotMatch(JSON.stringify(await live(CODE)), /answer|right/, 'nor in the record');
    await t.reload(); await boardSays(t, '#lk-n', '29 of 30 answered'); let r = await live(CODE); await tap(late, letter(r, first[29])); await boardSays(t, '#lk-n', '30 of 30 answered');
    const want = (list, q) => Object.fromEntries(Array.from({ length: n[q] }, (_, k) => [`c${k + 1}`, list.filter((x) => x === `c${k + 1}`).length]));
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); r = await counted(CODE, S[0], 'r1'); assert.deepEqual(r.counts[S[0]].r1, want(first, 0), 'the dropped student is counted, and so is the late one');
    await t.click('#lk-talk'); await kids[7].ctx.setOffline(false); await seatSays(kids[7], /Talk it over|Which one did you pick/); await t.click('#lk-again');
    const second = kids.map((k, i) => (i % 5 ? 'c1' : 'c2')); await vote(CODE, kids, second, 2); await boardSays(t, '#lk-n', '30 of 30 answered'); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); assert.deepEqual((await counted(CODE, S[0], 'r2')).counts[S[0]].r2, want(second, 0));
    await t.click('#lk-check'); await t.waitForSelector('.mc-answers .yes'); assert.equal(await t.locator('.mc-answers .yes').count(), 1); await boardSays(t, '#ll-body', '24 of 30'); await seatSays(kids[1], /You picked/); await seatSays(kids[0], new RegExp(H.plain(asks(id)[0].after[0]).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 16)));
    await t.click('#lk-next'); await seatSays(kids[2], /Eyes on the board/); await toTry(t, id); await v.says('.lv-wait', 'trying one on their own screen');
    // Their turn: everyone has it, one gets it right, one misses, and nothing is sent.
    const before = JSON.stringify(await live(CODE)); await Promise.all(kids.map((k) => k.page.waitForSelector('.lk-seat .mj-try'))); const P = player(kids[1].page), M = player(kids[2].page); await P.right(doBeat(id)); await kids[1].page.click('.mj-say .btn'); await kids[1].page.waitForSelector('.mj-try.ok'); await M.wrong(doBeat(id)); await kids[2].page.click('.mj-say .btn'); await kids[2].page.waitForFunction(() => /Not yet|Almost/.test(document.querySelector('.mj-say').textContent));
    assert.equal(JSON.stringify(await live(CODE)), before); assert.equal((await ballots(CODE)).filter((b) => b.data().stopId === S[1]).length, 0, 'nothing they try is sent');
    await t.click('#lk-rewind'); await t.waitForSelector('#mj-next'); await seatSays(kids[1], /Eyes on the board/); await toTry(t, id); await t.click('#lk-vote'); await t.waitForSelector('#lk-show');
    const third = kids.map((k, i) => (i < 27 ? 'c1' : 'c3')); await vote(CODE, kids, third); await boardSays(t, '#lk-n', '30 of 30 answered'); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); assert.deepEqual((await counted(CODE, S[1], 'r1')).counts[S[1]].r1, want(third, 1)); await t.click('#lk-check'); await t.waitForSelector('.mc-answers .yes');
    for (const k of kids) assert.equal(await skills(k.uid), '{}', 'a vote is not a skill');
    const run = (await live(CODE)).run; await t.click('#lk-next'); await Promise.all(kids.map((k) => inPractice(k, id))); await boardSays(t, '#lk-pace', '30', 60000); await v.says('.lv', byId(id).name);
    // Their own ten: that lesson's Practice, and it is what counts.
    await player(kids[4].page).set(); await boardSays(t, '#lk-pace', 'Finished1', 60000); await until(async () => (await skills(kids[4].uid)) !== '{}', 'practice counts as her own work'); assert.equal(await skills(kids[5].uid), '{}'); await nameless(t, 'practice');
    await t.click('#lk-end'); await boardEnd(t); await boardSays(t, '.mc-end', H.plain(byId(id).name)); await v.says('h3', 'Your report'); await v.shot(`${id}-private-report`); assert.equal(await kids[6].page.locator('.card.q').count(), 1, 'a student still practicing keeps going');
    await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted at the end'); const kept = (await D(`classrooms/${CODE}/live_results/${run}`).get()).data();
    assert.deepEqual([kept.here, kept.group, kept.counts[S[0]].r1, kept.counts[S[0]].r2, kept.counts[S[1]].r1], [30, id, want(first, 0), want(second, 0), want(third, 1)]); assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
    // Reports → this activity: which lesson it was, and the questions as they were asked.
    const R = await T.ctx.newPage(); R.setDefaultTimeout(30000); R.on('pageerror', (e) => T.errors.push(`report: ${e}`)); await R.goto(`${base}/#class`); await R.waitForFunction(() => window.agTeacher && /finished/.test(document.body.innerText)); await R.evaluate((x) => window.agTeacher.openReport(x), ID); await R.waitForFunction((x) => [...document.querySelectorAll('h3')].some((h) => /^Taught live/.test(h.textContent) && h.textContent.includes(x)), byId(id).name).catch(async () => { await shot(R, `${id}-report-missing`); throw new Error(`the report does not name the lesson: ${(await R.evaluate(() => document.body.innerText)).slice(0, 1500)}`); });
    assert.ok((await R.evaluate(() => document.body.textContent)).includes(H.plain(asks(id)[0].q)), 'the question, as it was asked'); await R.locator('h3', { hasText: 'Taught live' }).first().scrollIntoViewIfNeeded(); await shot(R, `${id}-class-report`);
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

for (const [size, seat] of [[LAPTOP, SMALL], [{ width: 1024, height: 768 }, PHONE], [SMALL, { width: 683, height: 325 }], [PHONE, { width: 768, height: 1024 }]].filter(() => !only.length || only.includes('sizes'))) {
    const at = `${size.width}`, id = 'same', tall = size.width < 900 || size.height < 600;   // the board on a phone, or a very short screen, scrolls beside its buttons
    test(`one whole class at ${at}, axe on every screen, a device at ${seat.width}`, { skip, timeout: 300000 }, async () => {
        const CODE = `MW${at}${RUN}`, T = await teacher(`math_walk_${at}`, [CODE], size, ASSIGNED), t = T.page, seen = async (label) => { await shot(t, `board-${at}-${label.replace(/\W+/g, '-')}`); await axe(t, `${label} at ${at}`); await fits(t, `${label} at ${at}`, tall || label === 'which lesson'); };
        const own = async (label) => { await canLeave(s); await axe(s.page, `${label} on a device at ${seat.width}`); if (seat.height >= 560) await fits(s.page, `${label} on a device at ${seat.width}`, seat.width < 760); await shot(s.page, `seat-${seat.width}-${label.replace(/\W+/g, '-')}`); };
        // From the page itself: a level by its topic, then a lesson by its topic.
        await go(t); await t.click('.foot [data-go="teach"]'); await t.waitForSelector('#lk-open'); assert.equal(await t.locator('#lk-sec option').count(), 10); await t.selectOption('#lk-sec', { label: 'Level 2: Fractions' }); assert.match(await t.textContent(`#lk-groups label:has([value="${id}"])`), /Equivalent fractions.*Same size, different name/); await seen('which lesson'); await t.check(`input[value="${id}"]`, { force: true }); await t.click('#lk-open'); await t.waitForSelector('#lk-go');
        const s = await member(CODE, seat), five = [s, ...await Promise.all(Array.from({ length: 4 }, () => member(CODE, PHONE, { light: true })))]; await Promise.all(five.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '5 students aboard'); await seen('lobby'); await own('the wait');
        await t.click('#lk-go'); await t.waitForSelector('#lk-show'); await s.page.waitForSelector('.lk-opts'); await seen('vote'); await own('vote'); await vote(CODE, five, ['c2', 'c2', 'c1', 'c3', 'c1']); await own('picked'); await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); await seen('the split');
        await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); await seen('talk'); await own('talk'); await t.click('#lk-again'); await vote(CODE, five, ['c2', 'c1', 'c1', 'c1', 'c1'], 2); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('.yes'); await seen('the answer'); await seatSays(s, /You picked/); await own('the answer');
        await t.click('#lk-next'); await toTry(t, id, seen); await seen('their turn'); await s.page.waitForSelector('.lk-seat .mj-try'); await own('their turn'); await player(s.page).right(doBeat(id)); await s.page.click('.mj-say .btn'); await s.page.waitForSelector('.mj-try.ok'); await own('their turn right');
        await t.click('#lk-vote'); await vote(CODE, five, ['c1', 'c1', 'c1', 'c1', 'c1']); await t.click('#lk-show'); await t.click('#lk-check'); await t.click('#lk-next'); await inPractice(s, id); await seen('their own practice'); await t.click('#lk-bring'); await s.page.waitForSelector('html.lk-seated'); assert.equal(await s.page.isVisible('#app'), false); await t.click('[data-lk="own"]'); await inPractice(s, id);
        await t.click('#lk-end'); await boardEnd(t); await seen('mission complete'); await t.click('#lk-home'); await t.waitForSelector('.stopcard'); assert.equal(new URL(t.url()).hash, `#${id}`, 'back on the lesson'); assert.deepEqual([T, ...five].flatMap((x) => x.errors), []); await Promise.all([T, ...five].map((x) => x.ctx.close()));
    });
}

test('who gets what: signed out, no class, a student, two classes, another lesson, a lesson switched off', { skip: skip || (only.length && !only.includes('who')), timeout: 300000 }, async () => {
    // Signed out, and a teacher with no class: the board, with raised hands, and nothing written.
    for (const d of [await device(LAPTOP, { role: 'teacher' }), await teacher('math_none', [])]) {
        const t = d.page; await go(t, '#factors'); await t.click('[data-go="factors-teach"]'); await t.waitForSelector('#lk-show'); assert.equal(await t.isVisible('#lk-count'), false); assert.equal(await t.locator('.lk-join').count(), 0); await axe(t, 'the board with no class'); await fits(t, 'the board with no class'); await shot(t, 'hands-vote');
        await t.locator('.lk-hands input').first().fill('12'); await t.locator('.lk-hands input').nth(1).fill('9'); await boardSays(t, '#lk-n', '21 hands'); await t.click('#lk-show'); await t.click('#lk-talk'); await t.click('#lk-again'); await t.locator('.lk-hands input').first().fill('20'); await t.click('#lk-show'); await t.click('#lk-check'); await t.waitForSelector('.yes'); await t.click('#lk-next'); await toTry(t, 'factors'); await t.click('#lk-vote'); assert.equal(await t.textContent('#lk-show'), 'Skip the count'); await t.click('#lk-show'); await t.waitForSelector('.yes'); await t.click('#lk-next');
        const [sheet] = await Promise.all([t.context().waitForEvent('page'), t.click('.mj-paper')]); await sheet.waitForSelector('.ws'); assert.equal(new URL(sheet.url()).hash, '#factors-paper'); await sheet.close(); await t.click('#lk-end'); await t.waitForSelector('.mc-end'); await t.click('#lk-home'); await t.waitForSelector('.stopcard'); assert.deepEqual(d.errors, []); await d.ctx.close();
    }
    // Two classes: she picks the class, never the lesson. One still live in another lesson is named, and its counts are kept.
    const A = `MA${RUN}`, B = `MB${RUN}`, T = await teacher('math_two', [A, B], LAPTOP, ASSIGNED), t = T.page; await go(t, '#factors-teach'); await t.waitForSelector('#lk-open'); assert.deepEqual([await t.locator('input[name="lk-class"]').count(), await t.locator('input[name="lk-group"]').count()], [2, 0]); await axe(t, 'which class'); await shot(t, 'which-class'); await t.check(`input[value="${B}"]`, { force: true }); await t.click('#lk-open'); await t.waitForSelector('#lk-go'); assert.deepEqual([await live(A), (await live(B)).group], [undefined, 'factors']);
    const run = (await live(B)).run; await t.click('#lk-go'); await t.click('#lk-count'); await t.locator('.lk-hands input').first().fill('14'); await t.click('#lk-show'); await counted(B, 'factors-1', 'r1');
    await go(t, '#same-teach'); await t.waitForSelector('#lk-open'); assert.match(await t.textContent('#ll-body'), /is live now in “Factors and multiples”/); await t.check(`input[value="${B}"]`, { force: true }); await t.click('#lk-open'); await t.waitForSelector('#lk-go'); await until(async () => (await live(B)).group === 'same', 'the new lesson'); await until(async () => (await D(`classrooms/${B}/live_results/${run}`).get()).exists, 'the counts of the lesson that ended are kept');
    // Back to that class: its own link, and the lesson it is in. The Back button gives the lesson page.
    await go(t, `#teach=${B}`); await t.waitForSelector('#lk-go'); assert.equal((await live(B)).group, 'same'); await go(t, '#same'); await t.click('[data-go="same-teach"]'); await t.waitForSelector('#lk-go'); await t.goBack(); await t.waitForSelector('.stopcard'); assert.equal(await t.locator('.ll-board:not([hidden])').count(), 0);
    // Her private view opened on a live class before the registry has come: her notes still arrive, with no press on the board.
    { const p = await T.ctx.newPage(); p.setDefaultTimeout(15000); await p.route(/modules-registry\.json/, async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); }); await p.goto(`${base}/#live`); await p.waitForSelector('#pane-live .lv-line'); assert.equal(await p.locator('.lv-notes').count(), 0, 'the registry is still on its way'); await p.waitForFunction((x) => (document.querySelector('#pane-live .lv-notes') || {}).textContent?.includes(x), H.plain(byId('same').teach.ask)); await p.close(); }
    // Switched off in Insider: not started, not in the list.
    const cfg = D('config/math_lessons'), was = (await cfg.get()).data(); try {
        await cfg.set({ off: ['factors'], updatedAt: new Date() });
        await go(t, '#factors-teach'); await t.waitForFunction(() => /fixing this lesson/i.test(document.querySelector('#app').textContent)); assert.equal(await t.locator('.ll-board:not([hidden])').count(), 0); await go(t, '#teach'); await t.waitForSelector('#lk-sec'); assert.deepEqual([await t.locator('input[value="factors"]').count(), await t.locator('#lk-groups input').count()], [0, MODS.filter((m) => m.lv === 1).length - 1]);
    } finally { if (was) await cfg.set(was); else await cfg.delete(); }
    // A student never sees the button.
    const k = await member(A, PHONE); await go(k.page, '#same'); await k.page.waitForSelector('.stopcard'); await k.page.waitForFunction(() => document.documentElement.classList.contains('ab-student') || document.body.classList.contains('ab-student') || document.querySelector('.ab-bar')); await k.page.waitForTimeout(1500); assert.equal(await k.page.isVisible('[data-go="same-teach"]'), false, 'no Teach it live for a student');
    assert.deepEqual([...T.errors, ...k.errors], []); await Promise.all([T.ctx.close(), k.ctx.close()]);
});
} else test(`every lesson starts, shows both votes, and ends in its own Practice (part ${part} of ${of})`, { skip, timeout: 1500000 }, async () => {
    const mine = MODS.filter((m, i) => (only.length ? only.includes(m.id) : i % of === part - 1)).map((m) => m.id), all = mine.length, bad = [], done = [], again = new Set(), EMULATOR = /INTERNAL ASSERTION FAILED: Unexpected state \(ID: c050\)/;
    const room = async (n) => {
        const CODE = `ME${part}${n}${RUN}`, T = await teacher(`math_every_${part}_${n}`, [CODE], LAPTOP, ASSIGNED), t = T.page, kids = [await member(CODE, PHONE), await member(CODE, SMALL)];
        for (let id; (id = mine.shift());) try {
            const seats = async (label) => { for (const k of kids) { await k.page.waitForTimeout(60); for (const x of await liveProblems(k.page, { tall: k === kids[0] })) bad.push(`${id} ${label}, a device ${k === kids[0] ? 390 : 1000} wide: ${x}`); } };
            await go(t, `#${id}-teach`); await t.waitForSelector('#lk-go'); await Promise.all(kids.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '2 students aboard'); await t.click('#lk-go');
            for (const [q, b] of asks(id).entries()) {
                await Promise.all(kids.map((k) => k.page.waitForSelector('.lk-opts'))); for (const k of kids) assert.deepEqual([await k.page.locator('.lk-opts button').count(), await k.page.locator('#lk-scr .mj-pic').count() > 0], [b.opts.length, !!b.vis], `question ${q + 1} on a device`); await seats(`question ${q + 1}`); if (SHOT.has(id)) await shot(kids[0].page, `every-${id}-q${q + 1}`);
                await vote(CODE, kids, ['c1', 'c2']); await t.click('#lk-count'); await t.locator('.lk-hands input').first().fill('7'); await t.click('#lk-show'); await t.click('#lk-check'); await t.waitForSelector('.yes'); await Promise.all(kids.map((k) => seatSays(k, /You picked|You got it/))); await seats(`answer ${q + 1}`); await t.click('#lk-next');
                if (!q) { await toTry(t, id); await Promise.all(kids.map((k) => k.page.waitForSelector('.lk-seat .mj-try'))); await seats('their turn'); for (const k of kids) { await player(k.page).right(doBeat(id)); await k.page.click('.mj-say .btn'); await k.page.waitForSelector('.mj-try.ok', { timeout: 4000 }); } await seats('their turn, right'); await t.click('#lk-vote'); }
            }
            await Promise.all(kids.map((k) => inPractice(k, id))); await t.click('#lk-end'); await boardEnd(t); await until(async () => (await live(CODE)).phase === 'end', 'the end is saved'); done.push(id);
        } catch (e) {
            await D(`classrooms/${CODE}/live/now`).delete();
            // The emulator now and then answers with no timestamp, and the Firestore library stops itself (assertion c050, its own
            // fromVersion()). Only for that: the same lesson again from the start, once. A second time fails, like anything else.
            const crashed = [T, ...kids].filter((x) => x.errors.some((m) => EMULATOR.test(m)));
            if (crashed.length && !again.has(id)) { again.add(id); for (const x of crashed) x.errors.splice(0, x.errors.length, ...x.errors.filter((m) => !EMULATOR.test(m))); console.log(`# ${id}: the emulator sent a reply with no timestamp; walking it again`); mine.unshift(id); continue; }
            bad.push(`${id}: ${e.message.slice(0, 400)} ${(e.stack.match(/live-walk\.test\.mjs:\d+:\d+/g) || []).join(" ")} | board: ${(await t.evaluate(() => document.body.innerText).catch(() => "")).slice(0, 300)} | seat: ${(await kids[1].page.evaluate(() => document.body.innerText).catch(() => "")).slice(0, 300)}`);
        }
        bad.push(...[T, ...kids].flatMap((x) => x.errors)); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
    };
    await Promise.all([1, 2, 3].map(room)); assert.deepEqual([...new Set(bad)], []); assert.equal(done.length, all);
});

