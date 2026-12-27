// EL MUNDIAL V2, THE WALK (AA-287, HV4): the real page, Mission Control and a live class, against the LOCAL
// Firebase emulators.
//
//   npm run test:el-mundial-walk
//
//   1. A new student plays it to the end: what is saved, the rating box, what the teacher sees.
//   2. A student who finished the first version: nothing of theirs changes, even if they play the new one.
//   3. A student who was halfway through the first version: a fresh start, no error, the old answers kept.
//   4. A student who leaves the new one comes back to the same chapter.
//   5. A live class: Embarque alone in the lobby, a split vote, the talk, the second vote, the answer, raised
//      hands, out on their own, the end. No vote ever reaches a student's own answers.
// Skips (does not fail) without Playwright or the emulator. LIVE_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skip, setUp, tearDown, base, db, APP, LAPTOP, PHONE, RUN, D, teacher, member, tap, seatSays, boardSays, shot, axe, until, counted, live, ballots, nameless, boardEnd } from './helpers/live-walk.mjs';
import { play, RIGHT_MUNDIAL as RIGHT } from './helpers/la-habana-play.mjs';

before(async () => { if (!skip) await setUp(); });
after(tearDown);
const URL_ = '/espanol/el-mundial/', ASSIGNED = { assignedSims: [], assignedModules: [], assignedStories: ['el-mundial'] };
const doc = async (uid) => (await D(`users/${uid}/module_progress/el-mundial`).get()).data();
const scores = async (uid) => (await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).get()).docs.map((d) => d.data());
const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data()).filter((e) => e.module === 'el-mundial');
const choices = async (uid) => (await events(uid)).filter((e) => e.event === 'choice').sort((a, b) => a.clientTs - b.clientTs).map((e) => e.meta);
const open = async (d) => { await d.page.goto(`${base}${URL_}`); await d.page.waitForSelector('#b-start'); await d.page.waitForFunction(() => window.ElMundial.PL.ready, null, { timeout: 30000 }); };

const oldAnswers = { done: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, choice: { 1: 'A', 2: 'B', 3: { 1: 'cantaban', 2: 'falló', 3: 'cantaban' }, 4: { a: 'conocía', b: 'conocí' }, 5: {} }, conf: { 1: 1, 2: 0, 3: 1, 4: 1, 5: 0 }, path: { f1: 'super' } };
const oldChecks = { v: 1, form: 'A', emb: [1, 0, 0, 1, 0], adu: [1, 1, 1, 1, 0], embDone: true, aduDone: true };
/* The first version's score row has no firstTryPuertas: it never wrote one. What it left behind for a student: their place, their answers and, if finished, their score. */
async function firstVersion(code, uid, finished) {
    const at = new Date(Date.now() - 5 * 864e5), sid = `v1_${uid}`;
    await D(`users/${uid}/module_progress/el-mundial`).set({ v: '1.9', finished, step: finished ? 10 : 5, stepsTotal: 10, state: JSON.stringify(finished ? oldAnswers : { done: { 1: 1, 2: 1 }, conf: { 1: 1, 2: 0 }, path: { f1: 'plaza' } }), checks: finished ? oldChecks : { v: 1, form: 'A', emb: [1, 0, 0, 1, 0], adu: [], embDone: true, aduDone: false }, lastUpdated: at });
    const gates = finished ? oldAnswers.conf : { 1: 1, 2: 0 };
    await D(`sessions/${sid}`).set({ schema: 1, uid, role: 'student', isGuest: true, module: 'el-mundial', gameName: 'El Mundial', stream: 'espanol', sessionId: sid, classroomCode: code, stepsTotal: 10, startedAt: at, lastSeenAt: at, activeMs: 900000, maxStep: finished ? 10 : 5, completed: finished, summary: { gates, path: { f1: finished ? 'super' : 'plaza' }, mode: 'solo' } });
    for (const [n, score] of Object.entries(gates)) await D(`events/${sid}_${n}`).set({ uid, classroomCode: code, sessionId: sid, module: 'el-mundial', stream: 'espanol', event: 'choice', ts: at, clientTs: at.getTime() + Number(n), meta: { scenarioIndex: Number(n), choiceIndex: score ? 0 : 1, score, category: 'gate' } });
    if (finished) await D(`users/${uid}/game_scores/${sid}`).set({ uid, gameName: 'El Mundial', sessionId: sid, completed: true, score: 3, finalScore: 3, maxScore: 5, lastUpdated: at });
}

test('a new student, the first version finished, the first version halfway: each one is right, for them and for the teacher', { skip, timeout: 420000 }, async () => {
    const CODE = `EM1${RUN}`, T = await teacher('EM_one', [CODE], LAPTOP, ASSIGNED);
    const [neu, fin, half] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP), member(CODE, PHONE)]);
    await firstVersion(CODE, fin.uid, true); await firstVersion(CODE, half.uid, false);
    const before_ = await doc(fin.uid);

    await Promise.all([
        (async () => {
            await open(neu); await axe(neu.page, 'the opening'); await neu.page.click('#b-start');
            await play(neu.page, { pick: RIGHT });
            await neu.page.waitForSelector('.card.end [data-star]', { timeout: 15000 });
            await axe(neu.page, 'the ending'); await shot(neu.page, 'end-with-rating');
            await neu.page.click('.card.end [data-star="4"]');
            await until(async () => (await db.collection(`artifacts/${APP}/course_feedback`).where('uid', '==', neu.uid).get()).size === 1, 'the stars are saved');
        })(),
        (async () => { await open(fin); assert.doesNotMatch(await fin.page.textContent('#start'), /Seguir/); await fin.page.click('#b-start'); await play(fin.page, { pick: (q, at) => 1 - RIGHT(q, at) }); })(),
        (async () => {
            await open(half); assert.match(await half.page.textContent('#b-start'), /Empezar/, 'a fresh start');
            await half.page.click('#b-start');
            await play(half.page, { until: (s, at) => /^3/.test(at) });
            await until(async () => ((await doc(half.uid)) || {}).v === '2.0', 'their new place is saved');
        })(),
    ]);

    // 1. The new student.
    await until(async () => (await scores(neu.uid)).length === 1, 'one score');
    const [s] = await scores(neu.uid), c = await choices(neu.uid), d = await doc(neu.uid);
    assert.deepEqual([s.v, s.score, s.maxScore, s.firstTryPuertas, s.completed], [2, 4, 4, 4, true]);
    assert.deepEqual(c.map((m) => [m.v, m.scenarioIndex, m.choice, m.score]), [[2, 6, 'p6:pret', 1], [2, 7, 'p7:imp', 1], [2, 8, 'p8:pret', 1], [2, 9, 'p9:imp', 1]]);
    assert.deepEqual([d.v, d.finished, d.checks.v, d.checks.emb.length, d.checks.adu.length, d.checks.tr.length], ['2.0', true, 2, 4, 4, 2]);

    // 2. Finished before: byte for byte the same place, and their first result is still the first.
    const same = await doc(fin.uid); delete same.rated;
    assert.deepEqual(same, before_, 'the finished student\'s place is untouched');
    assert.equal((await scores(fin.uid)).filter((x) => x.finalScore === 3 && !x.v).length, 1, 'the first result is still there');

    // 3. Halfway: a new place, with the old one kept inside it.
    const h = await doc(half.uid);
    assert.equal(h.v, '2.0'); assert.equal(h.finished, false); assert.deepEqual(h.v1.checks.emb, [1, 0, 0, 1, 0]); assert.match(h.v1.state, /"plaza"/);
    assert.deepEqual(JSON.parse(h.state).done, { 6: 1 }, 'only the new stop they just answered: no old answer is taken for a new one');
    await half.page.waitForTimeout(1500);
    // 4. Back again: the same chapter.
    await open(half); assert.match(await half.page.textContent('#b-start'), /Seguir: Capítulo 3/); await axe(half.page, 'the opening, coming back');
    await half.page.click('#b-start'); await half.page.waitForFunction(() => /^3/.test(document.querySelector('.lr-step b').textContent));

    // The teacher, in Mission Control: the class report, then each student's own.
    const t = T.page; await t.goto(`${base}/#reports`); await t.reload();
    await t.locator('[data-rtab="espanol"]').click({ timeout: 20000 }); await t.click('#rpanel [data-drill="el-mundial"]');
    await t.waitForFunction(() => /En el hostal/i.test(document.querySelector('#pane-reports').innerText) && /Embarque \(before\)/.test(document.querySelector('#pane-reports').innerText), null, { timeout: 20000 });
    const says = (await t.innerText('#pane-reports')).replace(/\s+/g, ' ');
    const row = (k) => new RegExp(`${k.name} (.*?)(?=Nick-|1 student hasn)`).exec(says)[1];
    assert.match(says, /2 of 3 finished 3 of 3 opened it/);
    assert.match(row(neu), /^Yes 4 of 4 stops on the first try 4 of 4 → 4 of 4/);
    assert.match(row(fin), /^Yes 3 of 5 Puertas on the first try 2 of 5 → 4 of 5/, 'the first version\'s result, though they missed every stop of the new one since');
    assert.match(row(half), /^Not yet/);
    // The two versions are two reports, each with its own words: four questions in the new one, five in the old.
    const cfg = JSON.parse(readFileSync(new URL('../public/espanol/el-mundial/checks.json', import.meta.url), 'utf8')), has = (text, x) => text.includes(x.skill.replace(/\s+/g, ' '));
    const [now, first] = says.split('· first version From the first version');
    for (const x of cfg.slots) assert.ok(has(now, x), `the new table asks: ${x.skill}`);
    for (const x of cfg.older.slots) { assert.ok(has(first, x), `the first version's table asks: ${x.skill}`); assert.ok(!has(now, x), `and only there: ${x.skill}`); }
    assert.match(now, /4 questions is a practice check/); assert.match(first, /5 questions is a practice check/);
    assert.match(says, /EN EL HOSTAL · .*First version: each Puerta, hardest first 1 student played the first version.*PUERTA 1 · VOS/is);
    assert.match(says, /Just for fun: the paths they picked/, 'the old fork still shows');
    if (process.env.LIVE_SHOTS) await t.locator('#pane-reports').screenshot({ path: `${process.env.LIVE_SHOTS}/mc-report.png` }); await axe(t, 'the report, two versions');
    for (const x of [neu, fin, half, T]) assert.deepEqual(x.errors, []);
    await Promise.all([T, neu, fin, half].map((x) => x.ctx.close()));
});

test('a live class: Embarque alone, a split vote, the talk, the second vote, hands, then out on their own', { skip, timeout: 420000 }, async () => {
    const CODE = `EM2${RUN}`, T = await teacher('EM_live', [CODE], LAPTOP, ASSIGNED), t = T.page;
    const kids = await Promise.all([LAPTOP, PHONE, PHONE, PHONE, PHONE].map((size, i) => member(CODE, size, { light: i > 1 })));
    await t.goto(`${base}${URL_}`); await t.waitForSelector('[data-teach-live]'); await shot(t, 'opening-teacher'); await axe(t, 'the opening, a teacher');
    await t.click('[data-teach-live]'); await t.waitForSelector('#lk-go');
    await Promise.all(kids.map((k) => k.page.goto(`${base}${URL_}#live=${CODE}`)));
    await boardSays(t, '#lk-here', '5 students aboard'); await shot(t, 'live-lobby'); await axe(t, 'the lobby');
    // Embarque, alone, in the lobby. One of them is still doing it when the class starts.
    await kids[0].page.waitForSelector('.lk-seat .opt'); await shot(kids[0].page, 'live-seat-embarque'); await axe(kids[0].page, 'Embarque in the lobby');
    for (const k of kids.slice(0, 4)) for (let i = 0; i < 4; i++) { await k.page.waitForFunction((n) => { const h = document.querySelector('.lk-seat .panel .h'); return h && h.textContent.includes(`${n} de 4`) && document.querySelector('.lk-seat .opt:not([disabled])'); }, i + 1); await k.page.click('.lk-seat .opt[data-k="0"]'); }
    await t.click('#lk-go'); await t.waitForSelector('#ll-film-go'); await axe(t, 'the start of the story'); await t.click('#ll-film-go');

    const vote = async (picks, round, who = kids) => {
        await until(async () => { const r = await live(CODE); return r.phase === 'vote' && r.round === round; }, 'the vote is open');
        const r = await live(CODE); await Promise.all(who.map(async (k, i) => { await k.page.waitForFunction((rd) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), round, { timeout: 30000 }); await tap(k, 'AB'[r.order[r.stopId].indexOf(picks[i])]); }));
    };
    // The first stop: the story plays on the board, to the question.
    await t.waitForSelector('#ll-scene #stage .cap:not([hidden])', { timeout: 20000 }); await t.waitForTimeout(400); await shot(t, 'live-film'); await axe(t, 'the film on the board');
    assert.equal(await t.isDisabled('#lk-vote'), true, 'the vote waits for the story');
    for (let i = 0; i < 600 && await t.isDisabled('#lk-vote'); i++) { await t.evaluate(() => { const g = document.querySelector('#ll-scene .chip .go, #ll-scene .hot:not(.found)'); if (g) g.click(); else window.ElMundial.skipTo(); }); await t.waitForTimeout(60); }
    await axe(t, 'the story at the question'); await t.click('#lk-vote'); await t.waitForSelector('#lk-show'); assert.equal((await live(CODE)).stopId, 'hostal');
    await vote(['pret', 'imp', 'imp', 'pret', 'imp'], 1); await boardSays(t, '#lk-n', '5 of 5 answered');
    await shot(t, 'live-vote');
    const sides = await t.evaluate(() => ['.ll-scene', '.ll-panel'].map((q) => document.querySelector(q).getBoundingClientRect())).then((r) => r.map((x) => [x.left, x.right]));
    assert.ok(sides[0][1] <= sides[1][0] + 1, `the picture and the question sit side by side: ${JSON.stringify(sides)}`); await shot(kids[0].page, 'live-seat-vote'); await shot(kids[1].page, 'live-phone-vote');
    // The story's own picture is put away on a seat, at every size (it used to leave a dark block over the vote on a phone).
    for (const k of kids) assert.equal(await k.page.evaluate(() => getComputedStyle(document.getElementById('stage')).display), 'none', 'the vote has the screen to itself');
    await axe(t, 'the vote'); await axe(kids[0].page, 'the vote on a seat'); await axe(kids[1].page, 'the vote on a phone');
    assert.doesNotMatch(await t.textContent('#ll-board'), /met him|already knew|happened|✓/, 'nothing gives the answer away before the reveal');
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk');
    assert.deepEqual((await counted(CODE, 'hostal', 'r1')).counts.hostal.r1, { pret: 2, imp: 3 }); await nameless(t, 'the counts'); await shot(t, 'live-split');
    assert.doesNotMatch(await t.textContent('#ll-board'), /met him|already knew|happened|✓/, 'nor with the first counts');
    await t.click('#lk-talk'); await seatSays(kids[1], /Talk it over/); await shot(t, 'live-talk'); await t.click('#lk-again');
    await vote(['pret', 'pret', 'imp', 'pret', 'pret'], 2); await boardSays(t, '#lk-n', '5 of 5 answered'); await t.click('#lk-show'); await t.waitForSelector('#lk-check');
    assert.deepEqual((await counted(CODE, 'hostal', 'r2')).counts.hostal.r2, { pret: 4, imp: 1 });
    await t.click('#lk-check'); await t.waitForSelector('#lk-next'); await t.waitForTimeout(300); await shot(t, 'live-answer'); await axe(t, 'the answer'); await shot(kids[0].page, 'live-seat-answer'); await axe(kids[0].page, 'the answer on a seat');
    // The second stop: skip the film, and count raised hands.
    await t.click('#lk-next'); await t.waitForSelector('.lh-skip'); await t.click('.lh-skip'); await t.click('#lk-vote'); await t.waitForSelector('#lk-count');
    await t.click('#lk-count'); await t.locator('#lk-hands input').first().fill('9'); await t.locator('#lk-hands input').nth(1).fill('1'); await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next'); await shot(t, 'live-hands-answer');
    // Out, with two stops still to go.
    await t.click('button:has-text("Let them finish on their own")'); await t.waitForSelector('#lk-pace'); await shot(t, 'live-own'); await axe(t, 'on their own');
    const k = kids[0]; await k.page.waitForFunction(() => !document.documentElement.classList.contains('lk-seated') && document.querySelector('#stage'), null, { timeout: 30000 });
    await until(async () => ((await doc(k.uid)) || {}).state, 'the place the class reached is saved');
    assert.deepEqual(JSON.parse((await doc(k.uid)).state).live.sort(), ['hostal', 'tren']); assert.deepEqual(await choices(k.uid), [], 'a vote is never an answer of theirs');
    await play(k.page, { pick: RIGHT }); await until(async () => (await scores(k.uid)).length === 1, 'finished');
    const [s] = await scores(k.uid);
    assert.deepEqual((await choices(k.uid)).map((m) => m.scenarioIndex), [8, 9], 'only the stops they did alone');
    assert.deepEqual([s.v, s.score, s.maxScore, 'firstTryPuertas' in s], [2, 2, 2, false], 'no first-try score from a class that voted');
    assert.equal((await doc(k.uid)).checks.emb.length, 4, 'Embarque from the lobby counts'); await boardSays(t, '#lk-pace', 'Finished1');
    await t.click('#lk-debrief'); await shot(t, 'live-debrief'); await axe(t, 'the debrief'); await t.click('#lk-end'); await boardEnd(t); await shot(t, 'live-end'); await axe(t, 'the end');
    await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted');
    for (const x of [T, ...kids]) assert.deepEqual(x.errors, []);
    await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});
