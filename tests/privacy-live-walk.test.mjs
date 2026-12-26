// TEACH PRIVACY & SECURITY LIVE, THE WALK (AA-189, TL2, 2026-12-24): the real board, the real lab, the
// real Home and /join/, against the LOCAL Firebase emulators.
//
//   npm run test:privacy-live
//
//   1. THIRTY STUDENTS AT ONCE through all four stops: counts equal the taps, one drops and comes back,
//      one joins late, the teacher reloads mid-vote, all do Case 6 alone. No live vote reaches a score,
//      a first try or a finish; Case 6 does. Every ballot is gone after End class.
//   2. The whole lesson at 1366x650, 1024x768 and 390x844, axe on every screen: Case 1 with no vote,
//      the calls walked through on the board, Jodi from the board only, Count hands, the debrief, the
//      report, and the class report on the dashboard.
//   3. A student's place: their own earlier work is kept, a live Case is a place and never an answer, a
//      saved place from before this change still opens, and a slow read is never written over.
//   4. Who sees the button; the lab alone is as it was.
// Skips (does not fail) without Playwright or the emulator. LIVE_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { skip, setUp, tearDown, base, db, APP, LAPTOP, RUN, D, device, teacher, member, tap, seatSays, boardSays, shot, axe, until, counted, live, ballots, nameless, boardEnd, privateView } from './helpers/live-walk.mjs';
import { pick, next } from './helpers/lab-walk.mjs';

const LAB = '/jsh/digital-decisions-lab/privacy-security/', ID = 'privacy-security';
const TABLET = { width: 1024, height: 768 }, PHONE = { width: 390, height: 844 };
const ASSIGNED = { assignedModules: [ID], assignedSims: [] };
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const sit = async (d, code) => { await d.page.goto('about:blank'); await d.page.goto(`${base}${LAB}#live=${code}`); };
const open = async (page) => { await page.goto(`${base}${LAB}`); await page.waitForSelector('#start [data-teach-live]', { timeout: 30000 }); };
const place = async (uid) => { const d = (await D(`users/${uid}/module_progress/${ID}`).get()).data(); return d && { ...d, state: JSON.parse(d.state) }; };
const attempts = async (uid) => { const out = {}; for (const s of (await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).get()).docs) (await s.ref.collection('scenario_attempts').get()).docs.forEach((a) => { out[a.id] = a.data(); }); return out; };
const scores = async (uid) => (await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).get()).docs.map((d) => d.data());
const shown = (page, n) => page.waitForFunction((k) => { const s = document.getElementById(`page-${k}`); return s && !s.hidden && !document.documentElement.classList.contains('lk-seated') && s.querySelector('.ll-pickup'); }, n, { timeout: 30000 });
const letterOf = async (code, choice) => { const r = await live(code); return 'ABCDEF'[r.order[r.stopId].indexOf(choice)]; };
// The class votes: choices[i] is what student i picks.
async function vote(code, T, kids, choices, round = 1) {
    await until(async () => (await live(code)).phase === 'vote' && (await live(code)).round === round, 'the vote is open');
    const r = await live(code), letters = choices.map((c) => 'ABCDEF'[r.order[r.stopId].indexOf(c)]);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction(([rd]) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), [round], { timeout: 30000 }); await tap(k, letters[i]); }));
    await until(async () => { const b = new Map((await ballots(code)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.stop === r.stopId && x.round === round && x.pick === letters[i]; }); }, `every vote on ${r.stopId} is in`);
    return Object.fromEntries(r.order[r.stopId].map((c) => [c, choices.filter((x) => x === c).length]));
}
const openAll = async (t) => { const b = t.locator('[data-open-all]'); if (await b.count()) await b.click(); else await t.click('[data-walk] summary'); await t.waitForSelector('[data-after]:not([hidden]) .take'); };
const caseSix = async (page, v) => { const got = await pick(page, 'c6', { v }); await next(page, 6); return got; };

test('thirty students at once, four stops: every count right, Case 6 is their own work, and every ballot goes', { skip, timeout: 420000 }, async () => {
    const CODE = `PSL${RUN}`, N = 30;
    const T = await teacher('ps_load', [CODE], LAPTOP, ASSIGNED), t = T.page;
    const kids = [];
    for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: Math.min(6, N - i) }, () => member(CODE, PHONE, { light: true }))));
    await open(t); await t.click('#start [data-teach-live]'); await t.waitForSelector('#lk-go');
    const early = kids.slice(0, 29);
    await Promise.all(early.map((k) => sit(k, CODE)));
    await boardSays(t, '#lk-here', '29 students aboard');
    const v = await privateView(T); await v.says('.lv-line', '29 of 30 here'); await v.says('.lv-wait', `Not here yet, 1: ${kids[29].name}`);
    await t.click('#lk-go'); await t.waitForSelector('#ll-film-go'); await t.click('#ll-film-go');
    // Case 2: one drops off with their vote in, one joins late, and the teacher's page reloads mid-vote.
    const c2 = Array.from({ length: N }, (_, i) => (i % 2 ? 'scam' : 'legit'));
    await vote(CODE, T, early, c2.slice(0, 29));
    await kids[7].ctx.setOffline(true); await seatSays(kids[7], /Reconnecting/);
    await sit(kids[29], CODE); await kids[29].page.waitForSelector('.lk-opts');
    await boardSays(t, '#lk-n', '29 of 30 answered');
    await t.reload(); await boardSays(t, '#lk-n', '29 of 30 answered');
    await tap(kids[29], await letterOf(CODE, c2[29])); await boardSays(t, '#lk-n', '30 of 30 answered');
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk');
    let r = await counted(CODE, 'playlist', 'r1');
    assert.deepEqual(r.counts.playlist.r1, { legit: 15, scam: 15 }, 'the dropped student is counted, and so is the late one');
    await t.click('#lk-talk'); await kids[7].ctx.setOffline(false); await seatSays(kids[7], /Talk it over/);
    await t.click('#lk-again');
    const second = kids.map((k, i) => (i % 6 ? 'legit' : 'scam')), w2 = await vote(CODE, T, kids, second, 2);
    await t.click('#lk-show'); await t.waitForSelector('#lk-check'); r = await counted(CODE, 'playlist', 'r2'); assert.deepEqual(r.counts.playlist.r2, w2);
    await t.click('#lk-check'); await Promise.all(kids.map((k) => seatSays(k, /A saved contact, a link he can read end to end/)));
    // Cases 3, 4 and 5: one vote each.
    for (const [stop, picks] of [['camera', ['deny', 'allow', 'deny']], ['password', ['clever', 'words', 'same', 'clever']], ['tell', ['block', 'who', 'block', 'ignore']]]) {
        await t.click('#lk-next');
        const want = await vote(CODE, T, kids, kids.map((k, i) => picks[i % picks.length]));
        await boardSays(t, '#lk-n', '30 of 30 answered');
        await t.click('#lk-show'); await t.waitForSelector('#lk-check');
        assert.deepEqual((await counted(CODE, stop, 'r1')).counts[stop].r1, want, stop);
        await t.click('#lk-check'); await t.waitForSelector('#lk-next');
    }
    assert.equal(await t.textContent('#lk-next'), 'Send them to Case 6 on their own');
    const run = (await live(CODE)).run;
    await t.click('#lk-next'); await boardSays(t, '#lk-pace', 'On Case 6, alone30', 60000);
    // Before Case 6 nobody has an answer, a score or a finish from any of it.
    for (const k of kids) { assert.deepEqual(await attempts(k.uid), {}); assert.deepEqual(await scores(k.uid), []); }
    const own = async (k, i) => { await shown(k.page, 6); return caseSix(k.page, ['out', 'close', 'leave'][i % 3]); };
    for (let i = 0; i < N; i += 10) await Promise.all(kids.slice(i, i + 10).map((k, j) => own(k, i + j)));
    await boardSays(t, '#lk-pace', 'Finished30', 90000);
    await v.says('.lv-wait', 'Everyone here has finished'); await v.secret(); await nameless(t, 'solo');
    { const all = await v.rows(); assert.equal(Object.keys(all).length, 30); for (const k of kids) assert.deepEqual(all[k.name], ['✓Answered', '✓Answered', '✓Answered', '✓Answered', 'Finished']); }
    assert.equal(await t.getAttribute('#lk-debrief', 'class'), 'lk-cta', 'the debrief is next once everyone is done');
    await t.click('#lk-end'); await boardEnd(t);
    await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted at the end');
    const kept = (await D(`classrooms/${CODE}/live_results/${run}`).get()).data();
    assert.equal(kept.here, 30); assert.deepEqual(Object.keys(kept.counts).sort(), ['camera', 'password', 'playlist', 'tell']);
    assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
    for (const [i, k] of kids.entries()) {
        await until(async () => (await scores(k.uid)).some((s) => s.completed === true), `student ${i} finished`);
        const a = await attempts(k.uid);
        assert.deepEqual(Object.keys(a), ['scenario_5'], 'Case 6 is the one answer of their own');
        assert.deepEqual([a.scenario_5.choiceIndex, a.scenario_5.score], [[0, 3], [1, 1], [2, 0]][i % 3]);
        const p = await place(k.uid);
        assert.deepEqual([p.highestUnlocked, Object.keys(p.state.answers), p.state.live], [6, ['c6'], ['playlist', 'camera', 'password', 'tell']]);
        assert.equal(p.passwordPrediction, null);
    }
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []);
    await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

for (const size of [LAPTOP, TABLET, PHONE]) {
    const at = String(size.width);
    test(`at ${at}: the whole lesson, axe on every screen`, { skip, timeout: 240000 }, async () => {
        const CODE = `PS${at}${RUN}`;
        const T = await teacher(`ps_walk_${at}`, [CODE], size, ASSIGNED), t = T.page;
        const seen = async (label) => {
            await axe(t, `${label} at ${at}`); await shot(t, `ps-${at}-${label.replace(/\W+/g, '-')}`);
            // The button that moves the class on is always on screen.
            const cta = t.locator('#ll-foot .lk-cta').first();
            if (await cta.count()) { const b = await cta.boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= size.height + 1 && b.x + b.width <= size.width + 1, `the main button is on screen: ${label} at ${at}`); }
        };
        // The dashboard's lesson page has the button, and one class goes straight to the lobby.
        await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
        await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID);
        const dash = t.locator('#sc-detail a:has-text("Teach it live")'); await dash.waitFor(); assert.equal(await t.locator('#sc-detail .sc-btn.go').count(), 1, 'one main button');
        await axe(t, `the lesson page at ${at}`); await shot(t, `ps-${at}-lesson-page`);
        await dash.click(); await t.waitForSelector('#lk-go', { timeout: 30000 });
        assert.equal(await t.isVisible('#start'), false, 'no start card behind the lobby');
        await t.click('#lk-back'); await t.waitForSelector('#start [data-teach-live]'); await axe(t, `the start card at ${at}`); await shot(t, `ps-${at}-start-card`);
        // The start card keeps the keyboard, the new button included.
        await t.focus('#start [data-mode="read"]'); await t.keyboard.press('Tab');
        assert.equal(await t.evaluate(() => document.activeElement.hasAttribute('data-teach-live')), true);
        await t.click('#start [data-mode="read"]'); await t.click(size.width > 700 ? '#home-toggle' : '#menu-toggle');
        const pop = size.width > 700 ? '#system-menu-modal' : '#case-menu-modal';
        await t.waitForSelector(`${pop} [data-teach-live]`); await axe(t, `the pop-up at ${at}`); await shot(t, `ps-${at}-home-pop-up`);
        await t.click(`${pop} [data-teach-live]`); await t.waitForSelector('#lk-go');
        // One student at each size, and four more in the room.
        const s = await member(CODE, size), more = await Promise.all(Array.from({ length: 4 }, () => member(CODE, PHONE, { light: true }))), five = [s, ...more];
        await Promise.all(five.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '5 students aboard');
        await nameless(t, 'the lobby'); await seen('lobby'); const v = await privateView(T, size); await v.says('.lv-line', '5 of 5 here'); await axe(s.page, `the seat at ${at}`);
        await t.click('#lk-go'); await t.waitForSelector('#ll-film-go'); await seen('case 1');
        assert.match(await t.textContent('#ll-body'), /how many different passwords do you actually use\?.*No vote and no hands/s);
        assert.equal(await t.locator('#ll-body button:not(.hear), #ll-body input').count(), 0, 'Case 1 asks and nothing takes an answer');
        // Jodi reads from the board only.
        await t.waitForSelector('#ll-voice:not([hidden])'); await t.click('#ll-voice');
        await t.waitForFunction(() => document.querySelector('#ll-board .jodi.speaking[data-line="c1.intro"]'));
        await t.click('#ll-film-go'); await t.waitForFunction(() => document.querySelector('#ll-scene .jodi.speaking[data-line="c2.intro"]'));
        await t.click('#ll-voice'); assert.equal(await t.locator('.jodi.speaking').count(), 0);
        await seatSays(s, /The playlist message from Sarah: legit or scam\?/);
        assert.equal(await s.page.locator('.lk-seat .hear').count(), 0); assert.equal(await s.page.evaluate(() => document.querySelector('#jodi-audio').src), '', 'no sound on a student\'s device');
        await seen('case 2 vote'); await axe(s.page, `the question at ${at}`); await shot(s.page, `ps-${at}-seat-vote`);
        assert.match(await t.textContent('#ll-body .lk-tag'), /^Case 2$/); assert.equal(await t.isDisabled('#lk-show'), true);
        await vote(CODE, T, five, ['legit', 'scam', 'scam', 'legit', 'scam']);
        await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); await seen('case 2 answers');
        assert.equal(await t.locator('.ll-back').count(), 0, 'nothing is given away before the answer');
        await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); await seen('talk'); await t.click('#lk-again');
        await vote(CODE, T, five, ['legit', 'legit', 'legit', 'legit', 'scam'], 2);
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        // The other four, out loud: nothing shows until each is opened; the wrap-up after the last.
        await seen('case 2 reveal'); await axe(s.page, `the reveal at ${at}`); await shot(s.page, `ps-${at}-seat-reveal`);
        assert.equal(await t.isVisible('.ll-back'), false); assert.equal(await t.isVisible('[data-after]'), false);
        const calls = t.locator('.ll-call summary'); assert.equal(await calls.count(), 4);
        for (let i = 0; i < 4; i++) { await calls.nth(i).focus(); await t.keyboard.press('Enter'); }
        await t.waitForSelector('[data-after]:not([hidden])'); assert.match(await t.textContent('#ll-scene'), /Scam\. .*Legit\. .*The hurry is the con/s); await seen('case 2 walked');
        // Case 3, by hands.
        await t.click('#lk-next'); await t.waitForSelector('#lk-count'); await t.click('#lk-count'); await seen('case 3 hands');
        await t.fill('.lk-hands [data-h="deny"]', '4'); await t.fill('.lk-hands [data-h="allow"]', '9'); await boardSays(t, '#lk-n', '13 hands');
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        await openAll(t); assert.match(await t.textContent('#ll-scene'), /Allow\. This one it actually needs/); await seen('case 3 walked');
        await t.click('#lk-next'); await vote(CODE, T, five, ['clever', 'clever', 'clever', 'words', 'same']); await seen('case 4 vote');
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        assert.match(await t.textContent('#ll-body'), /Instantly.*About 93 days/s); await seen('case 4 reveal'); await openAll(t); assert.match(await t.textContent('#ll-scene'), /About 5,000 years/); await seen('case 4 one more word');
        await t.click('#lk-next'); await t.waitForSelector('#ll-scene .jodi[data-line="live.tell"] .hear:not([hidden])');
        await vote(CODE, T, five, ['block', 'block', 'block', 'block', 'who']); await seen('case 5 vote');
        assert.doesNotMatch(await t.textContent('#ll-board'), /fishing/, 'what it is fishing for waits for the reveal');
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        assert.equal(await t.locator('#ll-scene .hl').count(), 3); assert.equal(await t.locator('.ll-three li').count(), 3); await seen('case 5 reveal');
        // Case 6 alone, back together, alone again; then the debrief on the board.
        await t.click('#lk-next'); await shown(s.page, 6); await seen('own pace'); await axe(s.page, `Case 6 alone at ${at}`); await shot(s.page, `ps-${at}-seat-case-6`);
        assert.match(await s.page.textContent('#page-6'), /You pick up right where the class stopped/); assert.equal(await s.page.evaluate(() => Voice.on), false);
        assert.equal(await s.page.locator('.with-class').count(), 5); assert.equal(await s.page.locator('.with-class .opts:visible, .with-class #perms:visible, .with-class #sort-btns:visible, .with-class #fish:visible').count(), 0);
        await s.page.locator('#page-3').scrollIntoViewIfNeeded(); await shot(s.page, `ps-${at}-seat-class-case`);
        await t.click('#lk-bring'); await s.page.waitForSelector('html.lk-seated'); await seatSays(s, /The answer|Good call/); assert.equal(await s.page.isVisible('#lab'), false);
        await t.click('[data-lk="own"]'); await shown(s.page, 6); await caseSix(s.page, 'out');
        assert.match(await s.page.textContent('#c7-jodi'), /Here's your homework/); assert.doesNotMatch(await s.page.textContent('#c7-jodi'), /you told me|you figured|you bet/);
        await boardSays(t, '#lk-pace', 'Finished1'); await t.click('#lk-debrief'); await t.waitForFunction(() => /What you're walking out with/.test(document.querySelector('#ll-body').textContent)); await seen('debrief');
        assert.deepEqual(await t.locator('#ll-body .jodi .hear:visible').evaluateAll((b) => b.map((x) => x.closest('.jodi').dataset.line)), ['live.homework', 'c7.b.clever'], 'the homework, then the class\'s own first vote, both with her voice');
        await t.click('#ll-voice'); await t.waitForFunction(() => document.querySelector('#ll-body .jodi.speaking[data-line="live.homework"]')); await t.click('#ll-voice');
        await t.click('#lk-back'); await t.waitForSelector('#lk-pace');
        await t.click('#lk-end'); await boardEnd(t); await seen('mission complete'); await v.says('h3', 'Your report'); await v.axe(`report at ${at}`);
        const rows = await v.page.locator('.lv-r tbody tr').allTextContents(); assert.equal(rows.length, 4);
        assert.match(rows[0], /Jordan's phone2 of 5, then 4 of 5/); assert.match(rows[1], /Marcus's new app4 of 13$/); assert.match(await v.page.textContent('.lv-wait'), /Look again at “Sarah's campaign page/); await v.page.close();
        await until(async () => (await ballots(CODE)).length === 0, 'the ballots are gone');
        await t.click('#lk-home'); await t.waitForFunction(() => !document.documentElement.classList.contains('lk-live')); assert.equal(await t.isVisible('#gb'), true);
        assert.equal(await place(T.uid).then((p) => p && Object.keys(p.state.answers).length), await place(T.uid).then((p) => (p ? 0 : undefined)), 'the board never writes the teacher\'s own lab');
        // The class report on the dashboard.
        await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
        await t.evaluate((id) => window.agTeacher.openReport(id), ID); await t.waitForSelector('[data-live-class]', { timeout: 20000 });
        assert.match(await t.textContent('[data-live-class]'), /Jordan's phone.*2 of 5.*4 of 5.*Look again at “Sarah's campaign page”/s); await axe(t, `the class report at ${at}`);
        await t.locator('[data-live-class]').scrollIntoViewIfNeeded(); await shot(t, `ps-${at}-class-report`);
        assert.deepEqual([T, ...five].flatMap((x) => x.errors), []);
        await Promise.all([T, ...five].map((x) => x.ctx.close()));
    });
}

test('a student\'s place: their own work stays theirs, an old saved place opens, and a failed read is never written over', { skip, timeout: 180000 }, async () => {
    const CODE = `PSP${RUN}`, T = await teacher('ps_place', [CODE], LAPTOP, ASSIGNED), t = T.page;
    const [worked, slow, neu] = await Promise.all([member(CODE, PHONE), member(CODE, PHONE), member(CODE, PHONE)]);
    // Saved before Teach it live existed: Cases 1 and 2 done, no `live` in it.
    const deal = { c2: ['prize', 'clock', 'sarah', 'link', 'school'], c5a: ['school', 'alone', 'last', 'phone', 'where', 'friend'], c4: ['clever', 'words', 'same'], c5b: ['who', 'block', 'ignore'], c6: ['out', 'close', 'leave'] };
    const calls = { prize: 'scam', clock: 'scam', sarah: 'scam', link: 'scam', school: 'legit' };
    const saved = { v: 2, highestUnlocked: 2, pageCompletion: { 0: true, 1: true, 2: false, 3: false, 4: false, 5: false, 6: true }, passwordHabit: 'few', passwordPrediction: null, state: JSON.stringify({ answers: { c1: 'few', c2: { calls, at: 4 } }, deal }), lastUpdated: new Date() };
    for (const k of [worked, slow]) await D(`users/${k.uid}/module_progress/${ID}`).set(saved);
    await worked.page.goto(`${base}${LAB}`); await worked.page.waitForFunction(() => !document.getElementById('page-3').hidden && /You called/.test(document.querySelector('#c2-out').textContent));
    assert.equal(await worked.page.isVisible('#start'), false); assert.equal(await worked.page.locator('.with-class').count(), 0);
    await open(t); await t.click('#start [data-teach-live]'); await t.waitForSelector('#lk-go');
    // `slow`: their saved place can't be read while the class goes through Case 2 and 3.
    let block = true, tried = 0;
    await slow.page.route(/BatchGetDocuments|Listen\/channel|:batchGet/, async (r) => { const b = r.request().postData() || ''; if (block && b.includes('module_progress')) { tried += 1; return r.abort(); } return r.fallback(); });
    for (const k of [worked, slow, neu]) await sit(k, CODE);
    await boardSays(t, '#lk-here', '3 students aboard');
    await t.click('#lk-go'); await t.click('#ll-film-go');
    for (const [pass] of [[1], [2], [3]]) {
        await t.waitForSelector('#lk-count'); await t.click('#lk-count'); await t.locator('.lk-hands input').first().fill('6'); await t.click('#lk-show');
        await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        await until(async () => (await place(neu.uid))?.state.live?.length === pass, `the place after stop ${pass} is saved`);
        if (pass < 3) await t.click('#lk-next');
    }
    const still = await D(`users/${slow.uid}/module_progress/${ID}`).get(); if (tried) assert.equal(still.data().state, saved.state, 'nothing written over a place that was not read');
    block = false;
    await t.click('[data-lk="own"]');
    for (const k of [worked, slow, neu]) await shown(k.page, 5);
    for (const k of [worked, slow]) {
        await until(async () => (await place(k.uid)).state.live?.length === 3, 'the class\'s Cases join their own');
        const p = await place(k.uid); assert.deepEqual(p.state.answers.c2.calls, calls, 'their own calls are kept'); assert.equal(p.state.answers.c1, 'few'); assert.equal(p.highestUnlocked, 4);
        assert.deepEqual(await k.page.evaluate(() => [...document.querySelectorAll('.with-class')].map((x) => x.id)), ['page-3', 'page-4'], 'the Case they did alone still shows their own work');
    }
    // On their own from Case 5, class over, home, and back later: the same place, no start card.
    await t.click('[data-lk="end"]'); await boardEnd(t);
    const p = neu.page; for (const f of ['school', 'alone', 'where']) await p.click(`#fish [data-f="${f}"]`); await p.click('#fish-check'); await p.waitForSelector('#c5-more:not([hidden])'); await pick(p, 'c5b', { v: 'block' }); await next(p, 5);
    await until(async () => (await place(neu.uid)).highestUnlocked === 5, 'saved');
    await p.goto(`${base}${LAB}`); await p.waitForFunction(() => !document.getElementById('page-6').hidden); assert.equal(await p.isVisible('#start'), false); assert.equal(await p.locator('.with-class').count(), 4); await axe(p, 'back later');
    assert.deepEqual(Object.keys(await attempts(neu.uid)), ['scenario_4'], 'Case 5 is theirs, because they did it');
    // Restart: nothing of the class's stays.
    await p.click('#menu-toggle'); await p.click('#case-menu-more >> text=Restart Lab'); await until(async () => { const q = await place(neu.uid); return q.highestUnlocked === 0 && !q.state.live; }, 'a fresh lab');
    assert.equal(await p.locator('.with-class').count(), 0); await p.waitForSelector('#start');
    assert.deepEqual([T, worked, slow, neu].flatMap((x) => x.errors), []);
    await Promise.all([T, worked, slow, neu].map((x) => x.ctx.close()));
});

test('who sees the button, and a class that is not live', { skip, timeout: 120000 }, async () => {
    const CODE = `PSB${RUN}`, B2 = `PSC${RUN}`;
    const none = await teacher('ps_none', []), two = await teacher('ps_two', [CODE, B2], LAPTOP, ASSIGNED), s = await member(CODE, LAPTOP), v = await device(LAPTOP);
    for (const x of [none, s, v]) { await x.page.goto(`${base}${LAB}`); await x.page.waitForSelector('#start:not([hidden])'); await x.page.waitForTimeout(2500); assert.equal(await x.page.locator('[data-teach-live]').count(), 0); assert.equal(await x.page.locator('#ll-board').count(), 0); }
    // Straight to #teach with nothing to teach: the lab as it always opens.
    await none.page.goto('about:blank'); await none.page.goto(`${base}${LAB}#teach`); await none.page.waitForSelector('#start:not([hidden])', { timeout: 30000 });
    // Two classes: the board asks which one.
    await open(two.page); await two.page.click('#start [data-teach-live]'); await two.page.waitForSelector('input[name="lk-class"]'); await axe(two.page, 'pick a class'); assert.equal(await two.page.locator('input[name="lk-group"]').count(), 0);
    await two.page.check(`input[name="lk-class"][value="${B2}"]`); await two.page.click('#lk-open'); await two.page.waitForSelector('#lk-go'); assert.ok(await live(B2)); assert.equal(await live(CODE), undefined);
    await two.page.setViewportSize({ width: 683, height: 384 }); await axe(two.page, 'the lobby at 200%'); await two.page.click('#lk-go'); await two.page.click('#ll-film-go'); await two.page.waitForSelector('#lk-count'); await axe(two.page, 'the vote at 200%');
    // A student of the other class: not live, and the lab opens as usual on their own.
    await sit(s, CODE); await seatSays(s, /Your class isn't live right now/); await s.page.click('[data-keep]'); await s.page.waitForSelector('#start:not([hidden])'); await axe(s.page, 'on their own');
    assert.deepEqual([none, two, s, v].flatMap((x) => x.errors), []);
    await Promise.all([none, two, s, v].map((x) => x.ctx.close()));
});
