// TEACH REAL WORLD READY LIVE, THE WALK (AA-205, TL3, 2026-12-24): the three labs on the real board, with
// the real pages, Home and /join/, against the LOCAL Firebase emulators.
//
//   npm run test:rwr-live                          all three labs
//   RWR_LAB=money-as-a-skill npm run test:rwr-live   one of them (how CI splits it)
//
// For each lab:
//   1. THIRTY STUDENTS AT ONCE through all four stops: counts equal the taps, one drops and comes back,
//      one joins late, the teacher reloads mid-activity and mid-vote, all do Case 6 alone. No live vote
//      reaches a score, a first try or a finish; Case 6 does. Every ballot is gone after End class.
//   2. The whole lesson at 1366x650, 1024x768 and 390x844, axe on every screen: Case 1 with no vote, the
//      things to tap done on the board before the vote opens, what each choice leads to, the report.
//   3. A whole class by raised hands, with no student device.
//   4. A student's place, who sees the button, and the lab alone as it was.
// Skips (does not fail) without Playwright or the emulator. LIVE_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skip, setUp, tearDown, base, db, APP, LAPTOP, RUN, D, device, teacher, member, tap, seatSays, boardSays, shot, axe, until, counted, live, ballots, nameless, boardEnd, privateView } from './helpers/live-walk.mjs';
import { pick, next } from './helpers/lab-walk.mjs';

const TABLET = { width: 1024, height: 768 }, PHONE = { width: 390, height: 844 };
const STOPS = ['c2', 'c3', 'c4', 'c5'];
const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;
// `tap`: the stops with something to do on the board first, and how many things there are.
const LABS = {
    'reading-the-room': { short: 'RR', tap: { c3: 5, c4: 5 }, c6: ['walk', 'bye', 'push'], done: { c3: /Here’s how you sorted his week.*Monday.*Fits/s, c4: /“Eyes up here\.”/ }, said: /texts is all he’s got|deciding first/ },
    'conflict-has-a-winner': { short: 'CW', tap: { c2: 2, c5: 2 }, c6: ['own', 'took', 'tired'], done: { c2: /Space is the one thing I already know/, c5: /I gave it back\. Tell him/ }, said: /They never disagreed|Splitting it/ },
    'money-as-a-skill': { short: 'MS', tap: { c3: 1, c5: 2 }, c6: ['ask', 'demand', 'pay'], done: { c3: /It started over/, c5: /lasted the year/ }, said: /a reason and a number|Paying \$15 is okay/ },
};
const only = process.env.RWR_LAB;
if (only && !LABS[only]) throw new Error(`RWR_LAB=${only} is not a Real World Ready lab`);
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const attempts = async (uid) => { const out = {}; for (const s of (await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).get()).docs) (await s.ref.collection('scenario_attempts').get()).docs.forEach((a) => { out[a.id] = a.data(); }); return out; };
const scores = async (uid) => (await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).get()).docs.map((d) => d.data());
const shown = (page, n) => page.waitForFunction((k) => { const s = document.getElementById(`page-${k}`); return s && !s.hidden && !document.documentElement.classList.contains('lk-seated') && s.querySelector('.ll-pickup'); }, n, { timeout: 30000 });
async function vote(code, kids, choices, round = 1) {
    await until(async () => { const r = await live(code); return r.phase === 'vote' && r.round === round; }, 'the vote is open');
    const r = await live(code), letters = choices.map((c) => 'ABCDEF'[r.order[r.stopId].indexOf(c)]);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction(([rd]) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), [round], { timeout: 30000 }); await tap(k, letters[i]); }));
    await until(async () => { const b = new Map((await ballots(code)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.stop === r.stopId && x.round === round && x.pick === letters[i]; }); }, `every vote on ${r.stopId} is in`);
    return Object.fromEntries(r.order[r.stopId].map((c) => [c, choices.filter((x) => x === c).length]));
}

for (const [ID, L] of Object.entries(LABS).filter(([id]) => !only || id === only)) {
    const row = registry.find((m) => m.id === ID), LAB = row.url, ASSIGNED = { assignedModules: [ID], assignedSims: [] };
    const stopOf = (id) => row.liveStops.find((s) => s.id === id), best = (id) => stopOf(id).answer, others = (id) => stopOf(id).choices.filter((c) => c !== best(id));
    const sit = async (d, code) => { await d.page.goto('about:blank'); await d.page.goto(`${base}${LAB}#live=${code}`); };
    const open = async (page) => { await page.goto(`${base}${LAB}`); await page.waitForSelector('.ll-spot [data-teach-live]', { timeout: 30000 }); };
    const place = async (uid) => { const d = (await D(`users/${uid}/module_progress/${ID}`).get()).data(); return d && { ...d, state: JSON.parse(d.state) }; };
    const TODO = '#ll-scene [data-ll-day="1"], #ll-scene [data-ll-rev]:not(.on), #ll-scene [data-ll-desk]:not(.on)';
    // The board's things to tap, then the vote. `keys`: with the keyboard. Nothing to tap: straight to the vote.
    async function act(t, id, { keys = false, look } = {}) {
        if (!L.tap[id]) return;
        await t.waitForSelector('#lk-vote');
        assert.equal(await t.isDisabled('#lk-vote'), true, 'the vote waits for the board');
        assert.equal(await t.locator('.lk-big').count(), 0, 'and the choices are not up yet');
        if (look) await look();
        for (let i = 0; i < L.tap[id]; i++) {
            assert.equal(await t.isDisabled('#lk-vote'), true);
            const x = t.locator(TODO).first();
            if (keys) { await x.focus(); await t.keyboard.press('Enter'); } else await x.click();
        }
        await t.waitForSelector('#lk-vote:not([disabled])');
        await t.click('#lk-vote'); await t.waitForSelector('#lk-show');
        assert.match(await t.textContent('#ll-scene'), L.done[id], 'what the class opened stays up for the vote');
        assert.equal(await t.locator(TODO).count(), 0);
    }

    test(`${ID}: thirty students at once: every count right, Case 6 is their own work, and every ballot goes`, { skip, timeout: 420000 }, async () => {
        const CODE = `${L.short}L${RUN}`, N = 30;
        const T = await teacher(`${L.short}_load`, [CODE], LAPTOP, ASSIGNED), t = T.page, kids = [];
        for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: Math.min(6, N - i) }, () => member(CODE, PHONE, { light: true }))));
        await open(t); await t.click('.ll-spot [data-teach-live]'); await t.waitForSelector('#lk-go');
        const early = kids.slice(0, 29);
        await Promise.all(early.map((k) => sit(k, CODE)));
        await boardSays(t, '#lk-here', '29 students aboard');
        const v = await privateView(T); await v.says('.lv-line', '29 of 30 here'); await v.says('.lv-wait', `Not here yet, 1: ${kids[29].name}`);
        await t.click('#lk-go'); await t.click('#ll-film-go'); await act(t, 'c2');
        // Case 2: one drops off with their vote in, one joins late, and the teacher's page reloads mid-vote.
        const [w1, w2] = others('c2'), c2 = kids.map((k, i) => (i % 2 ? w1 : best('c2')));
        await vote(CODE, early, c2.slice(0, 29));
        await kids[7].ctx.setOffline(true); await seatSays(kids[7], /Reconnecting/);
        await sit(kids[29], CODE); await kids[29].page.waitForSelector('.lk-opts');
        await boardSays(t, '#lk-n', '29 of 30 answered');
        await v.says('.lv-wait', `Waiting on 1: ${kids[29].name}`); await v.secret(t); await nameless(t, 'the first vote');
        await t.reload(); await boardSays(t, '#lk-n', '29 of 30 answered');
        let r = await live(CODE); await tap(kids[29], 'ABC'[r.order.c2.indexOf(c2[29])]); await boardSays(t, '#lk-n', '30 of 30 answered');
        await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); r = await counted(CODE, 'c2', 'r1');
        assert.deepEqual(r.counts.c2.r1, { [best('c2')]: 15, [w1]: 15, [w2]: 0 }, 'the dropped student is counted, and so is the late one');
        await t.click('#lk-talk'); await kids[7].ctx.setOffline(false); await seatSays(kids[7], /Talk it over/);
        await t.click('#lk-again');
        const again = await vote(CODE, kids, kids.map((k, i) => (i % 6 ? best('c2') : w2)), 2);
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); r = await counted(CODE, 'c2', 'r2'); assert.deepEqual(r.counts.c2.r2, again);
        await t.click('#lk-check'); await Promise.all(kids.map((k) => seatSays(k, L.said)));
        for (const id of STOPS.slice(1)) {
            await t.click('#lk-next');
            if (L.tap[id]) {
                // A reload in the middle of the tapping: the same step again, and no vote has opened.
                await t.waitForSelector('#lk-vote'); await t.locator(TODO).first().click(); await seatSays(kids[3], /Eyes on the board.*next question/);
                await t.reload(); await t.waitForSelector('#lk-vote'); assert.equal((await live(CODE)).phase, 'film');
                assert.equal(await kids[3].page.locator('.lk-opts').count(), 0);
            }
            await act(t, id);
            const mix = [best(id), others(id)[0], best(id), others(id)[1], others(id)[0]];
            const want = await vote(CODE, kids, kids.map((k, i) => mix[i % mix.length]));
            await boardSays(t, '#lk-n', '30 of 30 answered');
            await t.click('#lk-show'); await t.waitForSelector('#lk-check');
            assert.deepEqual((await counted(CODE, id, 'r1')).counts[id].r1, want, id);
            await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        }
        assert.equal(await t.textContent('#lk-next'), 'Send them to Case 6 on their own');
        const run = (await live(CODE)).run;
        await t.click('#lk-next'); await boardSays(t, '#lk-pace', 'On Case 6, alone30', 60000);
        for (const k of kids) { assert.deepEqual(await attempts(k.uid), {}); assert.deepEqual(await scores(k.uid), []); }
        const own = async (k, i) => { await shown(k.page, 6); await pick(k.page, 'c6', { v: L.c6[i % 3] }); await next(k.page, 6); };
        for (let i = 0; i < N; i += 10) await Promise.all(kids.slice(i, i + 10).map((k, j) => own(k, i + j)));
        await boardSays(t, '#lk-pace', 'Finished30', 90000);
        await v.says('.lv-wait', 'Everyone here has finished'); await v.secret(); await nameless(t, 'solo');
        { const all = await v.rows(); assert.equal(Object.keys(all).length, 30); for (const k of kids) assert.deepEqual(all[k.name], ['✓Answered', '✓Answered', '✓Answered', '✓Answered', 'Finished']); }
        await t.click('#lk-end'); await boardEnd(t); await v.says('.lv-r', `${stopOf('c2').title}15 of 30, then 25 of 30`);
        await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted at the end');
        const kept = (await D(`classrooms/${CODE}/live_results/${run}`).get()).data();
        assert.equal(kept.here, 30); assert.deepEqual(Object.keys(kept.counts).sort(), STOPS);
        assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
        const COMMIT = await kids[0].page.evaluate(() => COMMIT.c6);   // eslint-disable-line no-undef
        for (const [i, k] of kids.entries()) {
            await until(async () => (await scores(k.uid)).some((s) => s.completed === true), `student ${i} finished`);
            const a = await attempts(k.uid);
            assert.deepEqual(Object.keys(a), ['scenario_5'], 'Case 6 is the one answer of their own');
            assert.deepEqual([a.scenario_5.choiceIndex, a.scenario_5.score], COMMIT[L.c6[i % 3]]);
            const p = await place(k.uid);
            assert.deepEqual([p.highestUnlocked, Object.keys(p.state.answers), p.state.live, p.creditStory], [6, ['c6'], STOPS, null]);
        }
        assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []);
        await Promise.all([T, ...kids].map((x) => x.ctx.close()));
    });

    for (const size of [LAPTOP, TABLET, PHONE]) {
        const at = String(size.width);
        test(`${ID} at ${at}: the whole lesson, axe on every screen`, { skip, timeout: 300000 }, async () => {
            const CODE = `${L.short}${at}${RUN}`;
            const T = await teacher(`${L.short}_walk_${at}`, [CODE], size, ASSIGNED), t = T.page;
            const seen = async (label) => {
                await axe(t, `${label} at ${at}`); await shot(t, `${ID}-${at}-${label.replace(/\W+/g, '-')}`);
                const cta = t.locator('#ll-foot .lk-cta').first();
                if (await cta.count()) { const b = await cta.boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= size.height + 1 && b.x + b.width <= size.width + 1, `the main button is on screen: ${label} at ${at}`); }
                const broken = await t.evaluate(() => [...document.querySelectorAll('#ll-board img')].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src)); assert.deepEqual(broken, []);
                assert.equal(await t.isVisible('#ll-voice'), false, 'no recordings, so no voice button');
                assert.equal(await t.locator('#ll-board .hear:visible').count(), 0, 'and nothing says Hear');
            };
            await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
            await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID);
            const dash = t.locator('#sc-detail a:has-text("Teach it live")'); await dash.waitFor(); assert.equal(await t.locator('#sc-detail .sc-btn.go').count(), 1, 'one main button');
            await axe(t, `the lesson page at ${at}`); await shot(t, `${ID}-${at}-lesson-page`);
            await dash.click(); await t.waitForSelector('#lk-go', { timeout: 30000 });
            // The first screen: the button is at the top, and still there after Restart.
            await t.click('#lk-back'); await t.waitForSelector('.ll-spot [data-teach-live]'); await axe(t, `the first screen at ${at}`); await shot(t, `${ID}-${at}-first-screen`);
            await t.click(size.width > 700 ? '#home-toggle' : '#menu-toggle');
            const pop = size.width > 700 ? '#system-menu-modal' : '#case-menu-modal';
            await t.waitForSelector(`${pop} [data-teach-live]`); await axe(t, `the pop-up at ${at}`); await shot(t, `${ID}-${at}-home-pop-up`);
            await t.click(`${pop} >> text=Restart Lab`); assert.equal(await t.isVisible('.ll-spot [data-teach-live]'), true);
            await t.click('.ll-spot [data-teach-live]'); await t.waitForSelector('#lk-go');
            const s = await member(CODE, size), more = await Promise.all(Array.from({ length: 4 }, () => member(CODE, PHONE, { light: true }))), five = [s, ...more];
            await Promise.all(five.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '5 students aboard');
            await nameless(t, 'the lobby'); await seen('lobby'); const v = await privateView(T, size); await v.says('.lv-line', '5 of 5 here'); await axe(s.page, `the seat at ${at}`);
            await t.click('#lk-go'); await t.waitForSelector('#ll-film-go'); await seen('case 1');
            assert.match(await t.textContent('#ll-body'), /First, be honest:.*No vote and no hands/s);
            assert.equal(await t.locator('#ll-body button:not(.hear), #ll-body input').count(), 0, 'Case 1 asks and nothing takes an answer');
            assert.equal(/If you’re scared of somebody/.test(await t.textContent('#ll-body')), ID === 'conflict-has-a-winner', 'the opening safety note is on the board');
            await t.click('#ll-film-go');
            for (const id of STOPS) {
                const n = id.slice(1), full = await s.page.evaluate(([q, v]) => CASE_DATA[q].outs[v][1], [id, others(id)[0]]);   // eslint-disable-line no-undef
                await act(t, id, { keys: id === 'c3' || id === 'c5', look: async () => {
                    await seen(`case ${n} to do`);
                    assert.match(await t.textContent('#ll-body .lk-q'), /^To open the vote, /);
                    await seatSays(s, /Eyes on the board/); assert.equal(await s.page.locator('.band:visible, .desk:visible, [data-rev]:visible, [data-days]:visible').count(), 0, 'students never see the things to tap');
                } });
                await t.waitForSelector('#lk-show'); await s.page.waitForSelector('.lk-opts');
                assert.equal((await t.textContent('#ll-body .lk-tag')).trim(), `Case ${n}`); assert.equal(await t.isDisabled('#lk-show'), true);
                assert.equal(await t.locator('.lk-big li').count(), 3); assert.equal(await s.page.locator('.lk-opts button').count(), 3);
                assert.equal(await t.isVisible('#ll-scene .band-art'), true);
                await seen(`case ${n} vote`); await axe(s.page, `question ${n} at ${at}`); if (id === 'c2') await shot(s.page, `${ID}-${at}-seat-vote`);
                assert.ok(!(await t.textContent('#ll-board')).includes(full), 'nothing is given away before the answer');
                await vote(CODE, five, id === 'c2' ? [best(id), others(id)[0], others(id)[1], best(id), others(id)[0]] : [best(id), best(id), best(id), best(id), others(id)[0]]);
                await t.click('#lk-show');
                if (id === 'c2') {
                    await t.waitForSelector('#lk-talk'); await seen('case 2 answers');
                    await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); assert.match(await t.textContent('#ll-body'), /What on the board made you pick your answer\?/); await seen('talk'); await t.click('#lk-again');
                    await vote(CODE, five, [best(id), best(id), best(id), best(id), others(id)[0]], 2); await t.click('#lk-show');
                }
                await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next');
                assert.equal(await t.locator('#ll-scene .out').count(), 3, 'what each choice leads to'); assert.equal(await t.locator('#ll-scene .out.works').count(), 1); assert.ok((await t.textContent('#ll-scene')).includes(full));
                assert.equal(await t.locator('#ll-scene .anno').count(), ID === 'conflict-has-a-winner' && id === 'c4' ? 1 : 0, 'the three-part message');
                assert.equal(await t.isVisible('#ll-scene .src'), false, 'the source waits behind the light bulb');
                await seen(`case ${n} reveal`); await axe(s.page, `reveal ${n} at ${at}`); if (id === 'c2') await shot(s.page, `${ID}-${at}-seat-reveal`);
                if (id === 'c2') { await t.focus('#ll-scene .bulb'); await t.keyboard.press('Enter'); await t.waitForSelector('#ll-scene .src:not([hidden])'); await axe(t, 'the source'); }
                await t.click('#lk-next');
            }
            // Case 6 alone, back together, alone again; then the debrief on the board.
            await shown(s.page, 6); await seen('own pace'); await axe(s.page, `Case 6 alone at ${at}`); await shot(s.page, `${ID}-${at}-seat-case-6`);
            assert.match(await s.page.textContent('#page-6'), /You pick up right where the class stopped/);
            assert.equal(await s.page.locator('.with-class').count(), 5); assert.equal(await s.page.locator('.with-class .opts:visible, .with-class .ask:visible, .with-class .hintline:visible').count(), 0);
            assert.equal(await s.page.locator('.with-class .ll-recap:visible').count(), 5); assert.equal(await s.page.locator('.with-class .ll-recap .take:visible').count(), 4);
            await s.page.locator('#page-3').scrollIntoViewIfNeeded(); await shot(s.page, `${ID}-${at}-seat-class-case`);
            await t.click('#lk-bring'); await s.page.waitForSelector('html.lk-seated'); await seatSays(s, /The best answer|Good call/); assert.equal(await s.page.isVisible('#lab'), false);
            await t.click('[data-lk="own"]'); await shown(s.page, 6); await pick(s.page, 'c6', { v: L.c6[0] });
            await s.page.locator('#c6-out .take').waitFor();
            assert.equal(/call or text 988/.test(await s.page.textContent('#c6-out')), ID === 'reading-the-room', '988 is on their own screen');
            await axe(s.page, 'Case 6 answered'); await next(s.page, 6);
            assert.match(await s.page.textContent('#end-jodi'), /So\./); assert.doesNotMatch(await s.page.textContent('#end-jodi'), /you told me/);
            await boardSays(t, '#lk-pace', 'Finished1'); await t.click('#lk-debrief'); await t.waitForFunction(() => /What you practiced/.test(document.querySelector('#ll-body').textContent)); await seen('debrief');
            assert.equal(await t.locator('#ll-body .prints li').count(), await t.locator('#page-7 .prints li').count()); assert.doesNotMatch(await t.textContent('#ll-board'), /988|you told me/);
            await t.click('#lk-back'); await t.waitForSelector('#lk-pace'); await t.click('#lk-end'); await boardEnd(t); await seen('mission complete'); await v.says('h3', 'Your report'); await v.axe(`report at ${at}`);
            const rows = await v.page.locator('.lv-r tbody tr').allTextContents(); assert.equal(rows.length, 4); assert.ok(rows[0].startsWith(`${stopOf('c2').title}2 of 5, then 4 of 5`), rows[0]); await v.page.close();
            await until(async () => (await ballots(CODE)).length === 0, 'the ballots are gone');
            await t.click('#lk-home'); await t.waitForFunction(() => !document.documentElement.classList.contains('lk-live')); assert.equal(await t.isVisible('#gb'), true);
            // The board never touched the teacher's own lab.
            assert.deepEqual(await t.evaluate(() => [Object.keys(S).length, dayPicks.length, document.querySelectorAll('#lab [data-rev].on').length]), [0, 0, 0]);   // eslint-disable-line no-undef
            await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
            await t.evaluate((id) => window.agTeacher.openReport(id), ID); await t.waitForSelector('[data-live-class]', { timeout: 20000 });
            assert.match(await t.textContent('[data-live-class]'), /2 of 5.*4 of 5/s); await axe(t, `the class report at ${at}`);
            await t.locator('[data-live-class]').scrollIntoViewIfNeeded(); await shot(t, `${ID}-${at}-class-report`);
            assert.deepEqual([T, ...five].flatMap((x) => x.errors), []);
            await Promise.all([T, ...five].map((x) => x.ctx.close()));
        });
    }

    test(`${ID}: a whole class by raised hands, a student's place, and who sees the button`, { skip, timeout: 240000 }, async () => {
        const CODE = `${L.short}P${RUN}`, H = `${L.short}H${RUN}`;
        const T = await teacher(`${L.short}_place`, [CODE], LAPTOP, ASSIGNED), t = T.page;
        const [N, V] = [await teacher(`${L.short}_none`, []), await device(LAPTOP)];
        const [worked, neu] = await Promise.all([member(CODE, PHONE), member(CODE, PHONE)]);
        // No class, a student, a visitor: no button, and #teach with nothing to teach is the lab as always.
        for (const x of [N, worked, V]) { await x.page.goto(`${base}${LAB}`); await x.page.waitForSelector('#page-1'); await x.page.waitForTimeout(2500); assert.equal(await x.page.locator('[data-teach-live], #ll-board').count(), 0); assert.equal(await x.page.isVisible('.ll-spot'), false); }
        await N.page.goto('about:blank'); await N.page.goto(`${base}${LAB}#teach`); await N.page.waitForTimeout(1500); assert.equal(await N.page.isVisible('#page-1'), true);
        // Hands only, nobody on a device: every stop, first screen to report.
        const Q = await teacher(`${L.short}_hands`, [H], LAPTOP, ASSIGNED), h = Q.page;
        await open(h); await h.click('.ll-spot [data-teach-live]'); await h.click('#lk-go'); await h.click('#ll-film-go');
        const hands = async (p, id) => {
            await act(p, id); await p.click('#lk-count'); await p.fill(`.lk-hands [data-h="${best(id)}"]`, '14'); await p.fill(`.lk-hands [data-h="${others(id)[0]}"]`, '3');
            await boardSays(p, '#lk-n', '17 hands'); await p.click('#lk-show'); await p.click('#lk-check'); await p.waitForSelector('#lk-next');
        };
        for (const id of STOPS) { await hands(h, id); if (id !== 'c5') await h.click('#lk-next'); }
        const hv = await privateView(Q); await hv.says('.lv-note', 'counted by hands'); await h.click('[data-lk="end"]'); await boardEnd(h); await hv.says('.lv-r', '14 of 17');
        assert.equal(((await hv.page.textContent('.lv-r')).match(/14 of 17/g) || []).length, 4);
        // `worked` did Cases 1 and 2 before class, the ordinary way.
        const wp = worked.page; await wp.locator('#page-1 [data-v="kinda"]').click(); await next(wp, 1);
        for (let i = 0; i < 6 && !(await wp.locator('#page-2 .opts').isVisible()); i++) await wp.locator('#page-2 [data-rev]:not(.on)').first().click();
        await pick(wp, 'c2', { v: others('c2')[0] }); await next(wp, 2); await until(async () => (await place(worked.uid))?.highestUnlocked === 2, 'their own place');
        await open(t); await t.click('.ll-spot [data-teach-live]'); await t.waitForSelector('#lk-go');
        for (const k of [worked, neu]) await sit(k, CODE);
        await boardSays(t, '#lk-here', '2 students aboard'); await t.click('#lk-go'); await t.click('#ll-film-go');
        await hands(t, 'c2'); await t.click('#lk-next'); await hands(t, 'c3');
        await until(async () => (await place(neu.uid))?.state.live?.length === 2, 'the place is saved'); await t.click('#lk-next'); await t.waitForFunction(() => /Case 4/.test(document.querySelector('#ll-body').textContent));
        // Their own pace in the middle, then everyone back to the same step.
        await t.click('[data-lk="own"]'); for (const k of [worked, neu]) await shown(k.page, 4);
        await t.click('#lk-bring'); await t.waitForSelector(L.tap.c4 ? '#lk-vote' : '#lk-show'); await wp.waitForSelector('html.lk-seated');
        await t.click('[data-lk="own"]'); for (const k of [worked, neu]) await shown(k.page, 4);
        const p = await place(worked.uid); assert.deepEqual(p.state.answers, { c1: 'kinda', c2: others('c2')[0] }, 'their own answers are kept'); assert.equal(p.creditStory, 'kinda');
        assert.deepEqual(await wp.evaluate(() => [...document.querySelectorAll('.with-class')].map((x) => x.id)), ['page-3'], 'the Cases they did alone still show their own work');
        await t.click('[data-lk="end"]'); await boardEnd(t);
        // Home, and back later: the same place. Then Restart: nothing of the class's stays.
        const np = neu.page; await np.goto(`${base}${LAB}`); await np.waitForFunction(() => !document.getElementById('page-4').hidden); assert.equal(await np.locator('.with-class').count(), 3); await axe(np, 'back later');
        assert.deepEqual(await attempts(neu.uid), {});
        await np.click('#menu-toggle'); await np.click('#case-menu-more >> text=Restart Lab'); await until(async () => { const q = await place(neu.uid); return q.highestUnlocked === 0 && !q.state.live; }, 'a fresh lab'); assert.equal(await np.locator('.with-class').count(), 0);
        // Class over: the seat says so, and the lab opens as usual.
        await sit(neu, CODE); await seatSays(neu, /Your class isn't live right now/); await np.click('[data-keep]'); await np.waitForSelector('#page-1:not([hidden])'); assert.equal(await np.isVisible('#lab'), true);
        const all = [T, N, V, Q, worked, neu]; assert.deepEqual(all.flatMap((x) => x.errors), []); await Promise.all(all.map((x) => x.ctx.close()));
    });
}
