// REASONS FOR THE SEASONS v2.0 (AA-292, RS2), students and a teacher: the real page against the LOCAL emulators.
//   npm run test:seasons-walk
//
//   three sizes   the whole lesson, axe on every screen; the first tries; the finish, with the site's own cards on it
//   coming back   a part is saved and opens again on another device, with the guess the last screen shows; a replay is practice
//   the old one   a finish from the first version is still a finish, and the page opens cleanly
//   a teacher     Present is theirs and sends one event; nothing of their own look is saved; the report shows the three skills
// LIVE_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setUp, tearDown, skip, base, D, RUN, LAPTOP, axe, shot, until, teacher, member } from './helpers/live-walk.mjs';
import { ID, play, open, events, problems } from './helpers/seasons-play.mjs';

const ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === ID);
before(async () => { if (!skip) await setUp(); });
after(tearDown);
const EVENTS = () => D('events/x').parent;
const ref = (uid) => D(`users/${uid}/module_progress/${ID}`);
const rec = async (uid) => { const d = (await ref(uid).get()).data(); return d && { ...d, state: d.state ? JSON.parse(d.state) : null }; };
const room = async (code) => D(`classrooms/${code}`).set({ teacherUid: 'nobody', teacherName: 'Ms. Rivera', createdAt: new Date() });
const firsts = (r) => Object.fromEntries(Object.entries(r.state.first).map(([k, v]) => [k, v[0]]));
const known = (p) => p.waitForFunction(() => PL.known);
// What the site puts on the last screen by itself covers none of its words or buttons.
const covered = (p) => p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), up = (e) => e && R(e).width > 0 && getComputedStyle(e).visibility !== 'hidden';
    const cards = [...document.querySelectorAll('#ag-rating, #ag-save-offer')].filter(up), on = [...document.querySelectorAll('#wrap h2, #wrap li, #wrap .real, #wrap .end > *')].filter(up), out = [];
    for (const c of cards) for (const e of on) { const a = R(c), b = R(e); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`#${c.id} is on "${e.textContent.slice(0, 30)}"`); }
    return out; });

for (const size of [LAPTOP, { width: 1000, height: 560 }, { width: 390, height: 844 }]) test(`the whole lesson, axe on every screen (${size.width}x${size.height})`, { skip, timeout: 240000 }, async () => {
    const CODE = `RS${size.width}${RUN}`; await room(CODE); const s = await member(CODE, size), p = s.page; let n = 0;
    await open(p, base); await known(p);
    await play(p, { how: 'auto', right: true, look: async (q, name) => { assert.deepEqual(await problems(q), [], name); await axe(q, name); await shot(q, `solo-${size.width}-${String(++n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}`); } });
    await until(async () => (await rec(s.uid))?.completed === true, 'the finish is saved');
    await p.waitForSelector('#ag-rating', { timeout: 20000 }); await p.waitForTimeout(1500); await shot(p, `solo-${size.width}-finish`); assert.deepEqual(await covered(p), []); await axe(p, 'the finish, with the rating card');
    const r = await rec(s.uid), evs = await events(p);
    assert.deepEqual([r.v, r.step, r.stepsTotal, r.completed], ['2.0', 5, 5, true]); assert.deepEqual(firsts(r), Object.fromEntries(Object.keys(ROW.items).map((k) => [k, 1])));
    assert.deepEqual(evs.filter((e) => e.meta.firstTry).map((e) => [e.ev, e.meta.item, e.meta.match]), [['sim_predict', 'closest', 1], ['sim_check', 'singapore', 1], ['sim_check', 'buenos-aires', 1]]);
    assert.equal(evs.filter((e) => e.ev === 'complete').length, 1); assert.equal(await p.locator('.lr-present:visible').count(), 0, 'a student has no Present button');
    // The rules let every event through: the last one is in Firestore.
    await until(async () => (await EVENTS().where('uid', '==', s.uid).where('event', '==', 'sim_finish').get()).size === 1, 'the events are stored');
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('a part is saved, and opens again on another device; the first tries stand', { skip, timeout: 200000 }, async () => {
    const CODE = `RSP${RUN}`; await room(CODE); await D(`classrooms/${CODE}`).set({ assignedSims: [ID] }, { merge: true });
    const s = await member(CODE, LAPTOP), p = s.page;
    await open(p, base); await known(p); await play(p, { how: 'auto', until: 'lean' });
    await until(async () => (await rec(s.uid))?.state.part === 3, 'part 3 is saved');
    let r = await rec(s.uid); assert.deepEqual([r.step, r.completed, r.state.did, firsts(r)], [3, undefined, { closest: 'july' }, { closest: 0 }]); const when = r.state.first.closest[1];
    await p.goto(`${base}/`); await p.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 }); await until(() => p.evaluate((id) => !!document.querySelector(`[data-id="${id}"]`), ID), 'the lesson is on Home'); await shot(p, 'student-home');
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (!/firebase|ag_role|walk/.test(k)) localStorage.removeItem(k); sessionStorage.clear(); });
    await open(p, base); await known(p); await p.click('#start');
    assert.match(await p.textContent('.lr-step'), /3 \/ 5/); assert.match(await p.textContent('#line'), /It leans the same way all year/);
    await play(p, { how: 'auto', from: 'tilt' }); await until(async () => (await rec(s.uid))?.completed === true, 'the finish is saved');
    assert.match(await p.textContent('#rows'), /Your first tryIn July/);
    r = await rec(s.uid); assert.deepEqual(firsts(r), { closest: 0, singapore: 0, 'buenos-aires': 0 });
    // Again, all right this time: practice.
    await p.click('#again'); await play(p, { how: 'auto', right: true, from: 'trade' }); await p.waitForTimeout(800); r = await rec(s.uid);
    assert.deepEqual([r.completed, firsts(r), r.state.first.closest[1]], [true, { closest: 0, singapore: 0, 'buenos-aires': 0 }, when]);
    assert.deepEqual((await events(p)).filter((e) => e.meta.firstTry === false).length, 3); assert.equal((await events(p)).filter((e) => e.ev === 'complete').length, 1);
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

for (const [name, old, done] of [['finished', { completed: true, step: 7, stepsTotal: 7, finishedCount: 1 }, true], ['half done', { step: 4, stepsTotal: 7 }, false]]) test(`the first version, ${name}: it opens cleanly at the start${done ? ', and stays done' : ''}`, { skip, timeout: 120000 }, async () => {
    const CODE = `RSO${done ? 1 : 0}${RUN}`; await room(CODE); const s = await member(CODE, LAPTOP), p = s.page;
    await ref(s.uid).set({ ...old, lastUpdated: new Date() });
    await open(p, base); await known(p); await p.click('#start'); assert.match(await p.textContent('.lr-step'), /1 \/ 5/);
    await play(p, { how: 'auto', from: 'trade', until: 'lean' }); await until(async () => (await rec(s.uid)).state?.first.closest, 'the guess is saved'); await p.waitForTimeout(600);
    const r = await rec(s.uid); assert.equal(r.completed, done ? true : undefined); if (done) assert.equal(r.finishedCount, 1);
    assert.deepEqual(s.errors, []); await s.ctx.close();
});

test('a teacher: Present is theirs, and the report shows the three skills', { skip, timeout: 200000 }, async () => {
    const CODE = `RST${RUN}`, T = await teacher('uat-test-seasons', [CODE], LAPTOP, { assignedSims: [ID] }), t = T.page;
    const [a, b] = await Promise.all([member(CODE, LAPTOP), member(CODE, LAPTOP)]);
    for (const [x, right] of [[a, true], [b, false]]) { await open(x.page, base); await known(x.page); await play(x.page, { how: 'auto', right }); await until(async () => (await rec(x.uid))?.completed, 'saved'); }
    await a.page.waitForTimeout(2500);
    await t.goto(`${base}/#home`); await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 }); await t.evaluate((id) => window.agTeacher.openReport(id), ID);
    await t.locator('text=On their own, first try').first().waitFor(); const text = await t.evaluate(() => document.body.innerText);
    for (const it of Object.values(ROW.items)) assert.ok(text.includes(`${it.label} (1 of 2 right)`), it.label);
    assert.match(text, /The guess about when Earth is closest to the Sun, and the two new cities\./); assert.match(text, /Two new cities/); assert.doesNotMatch(text, /handles a new app|leaning rod/);
    await axe(t, 'the report'); await shot(t, 'teacher-report');
    await t.goto('about:blank'); await open(t, base); await t.waitForSelector('.lr-present:not([hidden])'); await t.click('.lr-present');
    assert.equal(await t.isVisible('.ab-bar'), false); await play(t, { how: 'auto', until: 'lean' }); await axe(t, 'Present mode'); await shot(t, 'present');
    assert.deepEqual((await events(t)).map((e) => [e.ev, e.meta]), [['present_mode', { on: true }]]);
    await t.waitForTimeout(800); assert.equal((await rec(T.uid))?.state ?? null, null, 'nothing of a teacher\'s look is saved');
    assert.deepEqual([T, a, b].flatMap((x) => x.errors), []); await Promise.all([T, a, b].map((x) => x.ctx.close()));
});
