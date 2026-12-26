// WHAT DID YOU JUST TELL IT?, taught live (AA-216, WT1; docs/live-kit.md), against the LOCAL emulators.
//
//   npm run test:tell-it-live
//
//   thirty           thirty students at once: every count right; one drops and comes back, one joins late, the teacher
//                    reloads mid-vote; Monday alone; every ballot gone after End class; a vote is never a skill.
//   three sizes      the whole lesson with axe on every screen, the lobby message included.
//   hands            one class with Count hands only and no student devices; who sees the button.
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, counted, live, ballots, teacher, member, device, tap, seatSays, canLeave, boardSays, nameless, boardEnd, privateView, listening } from './helpers/live-walk.mjs';
import { play, events, checksOf, PRIVATE_PARTS } from './helpers/tell-it-play.mjs';

const ID = 'what-did-you-just-tell-it', URL_ = `/simulations/${ID}/`, ASSIGNED = { assignedSims: [ID] };
const PHONE = { width: 390, height: 844 };
const ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === ID);
const STOPS = ROW.liveStops.map((s) => s.id), stopOf = (id) => ROW.liveStops.find((s) => s.id === id), best = (id) => stopOf(id).answer, others = (id) => stopOf(id).choices.filter((c) => c !== best(id));
before(async () => { if (!skip) await setUp(); });
after(tearDown);

const sit = async (d, code) => { await d.page.goto('about:blank'); await d.page.goto(`${base}${URL_}#live=${code}`); };
const start = async (t) => { await t.goto(`${base}${URL_}`); await t.waitForSelector('#tbar [data-teach-live]', { timeout: 30000 }); };
const rec = async (uid) => { const d = (await D(`users/${uid}/module_progress/${ID}`).get()).data(); return d && { ...d, state: JSON.parse(d.state) }; };
const draftDone = async (k, cut) => { await k.page.waitForSelector('#lob7 .seg', { timeout: 30000 }); for (const i of cut) await k.page.click(`#lob7 [data-s="${i}"]`); await k.page.click('#lob7 #back'); await seatSays(k, /You're in/); };
const alone = (k) => k.page.waitForFunction(() => !document.documentElement.classList.contains('lk-seated') && /Monday, and it's a new app/.test((document.querySelector('#stage') || {}).textContent || ''), null, { timeout: 60000 });
// The clip that is playing, by its file name, or ''.
const saying = (p) => p.evaluate(() => { const a = document.querySelector('#jodi-audio'); return a.paused ? '' : a.src.split('/').pop(); });
async function vote(code, kids, choices, round = 1) {
    await until(async () => { const r = await live(code); return r.phase === 'vote' && r.round === round; }, 'the vote is open');
    const r = await live(code), letters = choices.map((c) => 'ABCDEF'[r.order[r.stopId].indexOf(c)]);
    await Promise.all(kids.map(async (k, i) => { await k.page.waitForFunction(([rd]) => document.querySelector('.lk-opts') && /Vote again/.test(document.querySelector('#lk-scr').textContent) === (rd === 2), [round], { timeout: 30000 }); await tap(k, letters[i]); }));
    await until(async () => { const b = new Map((await ballots(code)).map((x) => [x.id, x.data()])); return kids.every((k, i) => { const x = b.get(k.uid); return x && x.stop === r.stopId && x.round === round && x.pick === letters[i]; }); }, `every vote on ${r.stopId} is in`);
    return Object.fromEntries(r.order[r.stopId].map((c) => [c, choices.filter((x) => x === c).length]));
}

test('thirty students at once: every count right, Monday is their own, and every ballot goes', { skip, timeout: 500000 }, async () => {
    const CODE = `TLL${RUN}`, N = 30, T = await teacher('tell_load', [CODE], LAPTOP, ASSIGNED), t = T.page, kids = [];
    for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: Math.min(6, N - i) }, () => member(CODE, PHONE, { light: true }))));
    await start(t); await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-go');
    const early = kids.slice(0, 29), late = kids[29];
    await Promise.all(early.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '29 students aboard');
    const v = await privateView(T); await v.says('.lv-line', '29 of 30 here'); await v.says('.lv-wait', `Not here yet, 1: ${late.name}`);
    // Twenty-eight send their first message in the lobby; one is still on it when the class moves on.
    await Promise.all(early.slice(0, 28).map((k, i) => draftDone(k, i % 2 ? PRIVATE_PARTS : [1])));
    for (const k of early.slice(0, 2)) await until(async () => !!(await rec(k.uid))?.state.f1, 'the message is in their own place');
    assert.doesNotMatch(JSON.stringify(await live(CODE)), /part|f1|before/, 'nothing of it is on the live record'); assert.ok((await ballots(CODE)).every((b) => !b.data().pick && !/part|f1|before/.test(JSON.stringify(b.data()))), 'or on a ballot');
    await t.click('#lk-go'); await t.click('#ll-film-go');
    // Vote 1: one drops off with their vote in, one joins late, and the teacher's page reloads mid-vote.
    const a = STOPS[0], first = kids.map((k, i) => (i % 2 ? others(a)[0] : best(a)));
    await vote(CODE, early, first.slice(0, 29));
    await kids[7].ctx.setOffline(true); await seatSays(kids[7], /Reconnecting/);
    await sit(late, CODE); await late.page.waitForSelector('.lk-opts'); assert.equal(await late.page.locator('#lob7').count(), 0, 'late: no lobby message');
    await boardSays(t, '#lk-n', '29 of 30 answered');
    await v.says('.lv-line', '29 of 30 answered'); await v.says('.lv-wait', `Waiting on 1: ${late.name}`); await v.secret(t); await nameless(t, 'vote 1'); assert.deepEqual([(await v.rows())[kids[0].name][0], (await v.rows())[kids[1].name][0], (await v.rows())[late.name][0]], ['✓Answered', '✓Answered', ''], 'two different picks look the same');
    await t.reload(); await boardSays(t, '#lk-n', '29 of 30 answered');
    let r = await live(CODE); await tap(late, 'ABCD'[r.order[a].indexOf(first[29])]); await boardSays(t, '#lk-n', '30 of 30 answered');
    await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); r = await counted(CODE, a, 'r1');
    assert.deepEqual(r.counts[a].r1, { none: 15, school: 15, phone: 0, photo: 0 }, 'the dropped student is counted, and so is the late one');
    await t.click('#lk-talk'); await kids[7].ctx.setOffline(false); await seatSays(kids[7], /Talk it over/); await t.click('#lk-again'); await v.says('.lv-line', '0 of 30 answered'); await v.says('.lv-line', 'second vote');
    const again = await vote(CODE, kids, kids.map((k, i) => (i % 6 ? best(a) : others(a)[1])), 2);
    await t.click('#lk-show'); await t.waitForSelector('#lk-check'); r = await counted(CODE, a, 'r2'); assert.deepEqual(r.counts[a].r2, again);
    await t.click('#lk-check'); await t.waitForSelector('#lk-next');
    for (const id of STOPS.slice(1)) {
        await t.click('#lk-next'); const mix = [best(id), others(id)[0], best(id), others(id)[1], others(id)[0]];
        const want = await vote(CODE, kids, kids.map((k, i) => mix[i % 5])); await boardSays(t, '#lk-n', '30 of 30 answered');
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); assert.deepEqual((await counted(CODE, id, 'r1')).counts[id].r1, want, id);
        await t.click('#lk-check'); await t.waitForSelector('#lk-next');
    }
    assert.equal(await t.textContent('#lk-next'), 'Send them in alone'); const run = (await live(CODE)).run;
    for (const k of kids) { assert.deepEqual(checksOf(await events(k.page)), {}); const d = await rec(k.uid); assert.deepEqual(d.state.first, {}, 'a vote is never a skill'); assert.notEqual(d.completed, true, 'or a finish'); }
    await t.click('#lk-next'); await Promise.all(kids.map(alone)); await boardSays(t, '#lk-pace', '30', 60000);
    for (let i = 0; i < N; i += 10) await Promise.all(kids.slice(i, i + 10).map((k, j) => play(k.page, ['careful', 'average', 'struggling'][(i + j) % 3])));
    await boardSays(t, '#lk-pace', 'Finished30', 90000);
    await v.says('.lv-wait', 'Everyone here has finished'); await v.secret(); await nameless(t, 'solo');
    { const all = await v.rows(); assert.equal(Object.keys(all).length, 30); for (const k of kids) assert.deepEqual(all[k.name], ['✓Answered', '✓Answered', '✓Answered', '✓Answered', 'Finished']); }
    assert.match(await kids[0].page.textContent('#stage'), /Tuesday, before the lesson/); assert.doesNotMatch(await late.page.textContent('#stage'), /Tuesday, before the lesson/); assert.match(await late.page.textContent('#stage'), /good calls out of 7 on Monday/);
    await t.click('#lk-end'); await boardEnd(t); await v.says('h3', 'Your report'); await v.says('.lv-r', `${stopOf(STOPS[0]).title}15 of 30, then 25 of 30`); assert.equal(Object.keys(await v.rows()).length, 30, 'who answered stays up'); await v.shot('private-thirty-report'); await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted at the end');
    const kept = (await D(`classrooms/${CODE}/live_results/${run}`).get()).data(); assert.equal(kept.here, 30); assert.deepEqual(Object.keys(kept.counts).sort(), [...STOPS].sort());
    assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
    for (const [i, k] of kids.entries()) {
        await until(async () => ((await rec(k.uid)) || {}).completed === true, `student ${i} finished`); const d = await rec(k.uid), got = checksOf(await events(k.page));
        assert.deepEqual(Object.fromEntries(Object.entries(d.state.first).map(([x, v]) => [x, [v[0], true]])), got); assert.deepEqual(d.state.live, STOPS);
        if (i % 3 === 0) assert.deepEqual(Object.values(got).map((x) => x[0]), [1, 1, 1]);
        assert.doesNotMatch(JSON.stringify(await events(k.page)), new RegExp(`${CODE}|${k.uid}|all-three|who-reads|one-safe`), 'nothing about the class in an event');
    }
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []); await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

for (const size of [LAPTOP, { width: 1000, height: 560 }, PHONE]) {
    const at = String(size.width);
    test(`the whole lesson at ${at}, axe on every screen`, { skip, timeout: 300000 }, async () => {
        const CODE = `TL${at}${RUN}`, T = await teacher(`tell_walk_${at}`, [CODE], size, ASSIGNED), t = T.page; await listening(T);
        const seen = async (label) => {
            await axe(t, `${label} at ${at}`); await shot(t, `live-${at}-${label.replace(/\W+/g, '-')}`);
            const cta = t.locator('#ll-foot .lk-cta').first(); if (await cta.count()) { const b = await cta.boundingBox(); assert.ok(b && b.y >= 0 && b.y + b.height <= size.height + 1 && b.x + b.width <= size.width + 1, `the main button is on screen: ${label} at ${at}`); }
            assert.deepEqual(await t.evaluate(() => [...document.querySelectorAll('#ll-board img')].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src)), []);
            assert.equal(await t.isVisible('#ll-voice'), true, 'Jodi can be turned off');
        };
        await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
        await t.evaluate((id) => window.agShowcase.teacherHooks().openDetail(id), ID); const dash = t.locator('#sc-detail a:has-text("Teach it live")'); await dash.waitFor(); await axe(t, `the lesson page at ${at}`); await shot(t, `live-${at}-lesson-page`);
        await dash.click(); await t.waitForSelector('#lk-go', { timeout: 30000 });
        await t.click('#lk-back'); await t.waitForSelector('#tbar [data-teach-live]'); assert.equal(await t.isVisible('#present'), true); await axe(t, `the first screen at ${at}`); await shot(t, `live-${at}-first-screen`);
        await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-go');
        const s = await member(CODE, size), more = await Promise.all(Array.from({ length: 4 }, () => member(CODE, PHONE, { light: true }))), five = [s, ...more]; await listening(s);
        await Promise.all(five.map((k) => sit(k, CODE))); await boardSays(t, '#lk-here', '5 students aboard'); assert.match(await t.textContent('#ll-body'), /While the crew checks in, fix the message on your screen/);
        await nameless(t, 'the lobby'); await seen('lobby'); const v = await privateView(T, size); await v.says('.lv-line', '5 of 5 here'); await v.axe(`lobby at ${at}`); await v.shot(`live-${at}-private-lobby`); await s.page.waitForSelector('#lob7 .seg'); await axe(s.page, `the lobby message at ${at}`); await shot(s.page, `live-${at}-seat-lobby`);
        assert.equal(await s.page.locator('.lk-lobby img').count(), 0, 'Jodi is never in the chat app'); await draftDone(s, PRIVATE_PARTS); await axe(s.page, `the seat at ${at}`);
        await until(async () => (await rec(s.uid))?.state.f1, 'the message is saved'); await sit(s, CODE); await seatSays(s, /You're in/); await s.page.waitForTimeout(1500); assert.equal(await s.page.locator('#lob7').count(), 0, 'once: a reload does not ask again');
        await t.click('#lk-go'); await t.waitForSelector('#ll-film-go'); await seen('this is Jordan'); await seatSays(s, /Eyes on the board/); assert.equal(await more[0].page.locator('#lob7').count(), 0, 'the class moved on, so the message is put away');
        await t.click('#ll-film-go');
        // Leave class goes Home in one tap, and coming back lands wherever the class is.
        await s.page.waitForSelector('.lk-opts'); await canLeave(s); await s.page.click('.lk-leave'); await s.page.waitForURL(`${base}/`); await sit(s, CODE);
        for (const id of STOPS) {
            await t.waitForSelector('#lk-show'); await s.page.waitForSelector('.lk-opts'); await canLeave(s); assert.equal(await t.isDisabled('#lk-show'), true);
            assert.equal(await t.locator('.lk-big li').count(), stopOf(id).choices.length); if (id === 'all-three') { assert.match(await t.locator('.lk-big li').last().textContent(), /None of these/); await shot(s.page, `live-${at}-seat-vote`); }
            await seen(`${id} vote`); await axe(s.page, `${id} on a device at ${at}`);
            if (id === 'all-three') { await tap(more[0], 'A'); await v.says('.lv-line', '1 of 5 answered'); await v.axe(`vote at ${at}`); await v.secret(t); await v.shot(`live-${at}-private-vote`); }
            await vote(CODE, five, id === 'all-three' ? [best(id), others(id)[0], others(id)[1], best(id), others(id)[0]] : [best(id), best(id), best(id), best(id), others(id)[0]]); await t.click('#lk-show');
            if (id === 'all-three') { await t.waitForSelector('#lk-talk'); await seen('answers'); await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); assert.match(await t.textContent('#ll-body'), /What did the app need\?/); await seen('talk'); await t.click('#lk-again'); await vote(CODE, five, [best(id), best(id), best(id), best(id), others(id)[0]], 2); await t.click('#lk-show'); }
            await t.waitForSelector('#lk-check'); await t.click('#lk-check'); await t.waitForSelector('#lk-next'); assert.match(await saying(t), new RegExp(`^board-${id.replace('-', '')}-`), 'the board says why'); assert.equal(await t.locator('.tl-why .hear:visible').count(), 1); await seen(`${id} reveal`); await axe(s.page, `${id} answer on a device at ${at}`); if (id === 'who-reads') await shot(s.page, `live-${at}-seat-reveal`);
            assert.equal(/What's true/.test(await t.textContent('#ll-board')), id === 'who-reads');
            await t.click('#lk-next');
        }
        await alone(s); assert.deepEqual([await saying(s.page), await s.page.locator('.hear:visible, .snd:visible').count()], ['', 0], 'a student in a live class hears nothing from their own device'); await seen('own pace'); await v.says('.lv-line', '0 of 5 finished'); await v.axe(`solo at ${at}`); await v.shot(`live-${at}-private-solo`); await shot(s.page, `live-${at}-seat-monday`);
        await t.click('#lk-bring'); await s.page.waitForSelector('html.lk-seated'); assert.equal(await s.page.isVisible('#stage'), false); assert.equal(await s.page.isVisible('#app'), false);
        await t.click('[data-lk="own"]'); await alone(s); await play(s.page, 'careful', { look: (p, st, n) => assert.deepEqual(st.wide, [], `alone at ${at}, tap ${n}`) }); await boardSays(t, '#lk-pace', 'Finished1'); await axe(s.page, 'the ending'); await shot(s.page, `live-${at}-seat-ending`);
        await t.click('#lk-debrief'); await t.waitForFunction(() => /When has an app asked you/.test(document.querySelector('#ll-body').textContent)); assert.match(await saying(t), /^board-debrief-/); await t.click('#ll-voice'); assert.equal(await saying(t), ''); await seen('debrief');
        await t.click('#lk-back'); await t.waitForSelector('#lk-pace'); await t.click('#lk-end'); await boardEnd(t); await seen('mission complete'); assert.match(await t.textContent('.mc-end'), /Who\? Where\? Whose\?Ask before you hit send\.On “Quiz on Friday,” 2 of you had it at first\. After talking it over, 4 did\./);
        await v.says('h3', 'Your report'); await v.axe(`report at ${at}`); await v.shot(`live-${at}-private-report`); await v.page.click('[data-lv-report]'); await v.page.waitForSelector('[data-live-class]'); assert.match(await v.page.textContent('[data-live-class]'), /2 of 5.*4 of 5/s); await v.page.close();
        await until(async () => (await ballots(CODE)).length === 0, 'the ballots are gone'); await t.click('#lk-home'); await t.waitForFunction(() => !document.documentElement.classList.contains('lk-live')); await t.waitForSelector('#stage.title');
        await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 }); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
        await t.waitForSelector('[data-live-class]', { timeout: 20000 }); assert.match(await t.textContent('[data-live-class]'), /2 of 5.*4 of 5/s); await shot(t, `live-${at}-class-report`);
        assert.deepEqual([T, ...five].flatMap((x) => x.errors), []); await Promise.all([T, ...five].map((x) => x.ctx.close()));
    });
}

test('a whole class by raised hands, a student who began before class, and who sees the button', { skip, timeout: 240000 }, async () => {
    const CODE = `TLP${RUN}`, H = `TLH${RUN}`, T = await teacher('tell_place', [CODE], LAPTOP, ASSIGNED), t = T.page, [N, V, w] = [await teacher('tell_none', []), await device(LAPTOP), await member(CODE, PHONE)];
    for (const x of [N, w, V]) { await x.page.goto(`${base}${URL_}`); await x.page.waitForSelector('#next'); await x.page.waitForTimeout(2500); assert.equal(await x.page.locator('[data-teach-live], #ll-board').count(), 0); }
    const Q = await teacher('tell_hands', [H], LAPTOP, ASSIGNED), h = Q.page; await start(h); await h.click('#tbar [data-teach-live]'); await h.click('#lk-go'); await h.click('#ll-film-go');
    const hands = async (p, id) => { await p.click('#lk-count'); await p.fill(`.lk-hands [data-h="${best(id)}"]`, '14'); await p.fill(`.lk-hands [data-h="${others(id)[0]}"]`, '3'); await boardSays(p, '#lk-n', '17 hands'); await p.click('#lk-show'); await p.click('#lk-check'); await p.waitForSelector('#lk-next'); };
    for (const id of STOPS) { await hands(h, id); if (id !== 'friend') await h.click('#lk-next'); }
    const hv = await privateView(Q); await hv.says('.lv-note', 'counted by hands'); await h.click('[data-lk="end"]'); await boardEnd(h); await hv.says('.lv-r', '14 of 17'); assert.equal(((await hv.page.textContent('.lv-r')).match(/14 of 17/g) || []).length, 4);
    // `w` played part 1 before class: no message in the lobby, and afterward Monday, with Tuesday kept.
    await play(w.page, 'average', { stop: (st) => st.part >= 1 }); await until(async () => (await rec(w.uid))?.step === 1, 'their own place'); const before1 = (await rec(w.uid)).state.f1;
    await start(t); await t.click('#tbar [data-teach-live]'); await t.waitForSelector('#lk-go'); await sit(w, CODE); await boardSays(t, '#lk-here', '1 student aboard'); await seatSays(w, /You're in/); await w.page.waitForTimeout(1500); assert.equal(await w.page.locator('#lob7').count(), 0);
    await t.click('#lk-go'); await t.click('#ll-film-go'); await hands(t, STOPS[0]); await until(async () => (await rec(w.uid))?.state.live?.length === 1, 'the class is a place'); assert.deepEqual((await rec(w.uid)).state.f1, before1);
    await t.click('[data-lk="own"]'); await alone(w); await t.click('[data-lk="end"]'); await boardEnd(t);
    await w.page.goto(`${base}${URL_}`); await w.page.waitForSelector('#over'); assert.match(await w.page.textContent('#stage'), /You're on part 5 of 5/);
    await sit(w, CODE); await seatSays(w, /Your class isn't live right now/); await w.page.click('[data-keep]'); await w.page.waitForSelector('#over');
    const all = [T, N, V, Q, w]; assert.deepEqual(all.flatMap((x) => x.errors), []); await Promise.all(all.map((x) => x.ctx.close()));
});
