// THE MY SKILLS BAR WALK (AA-206, IC1): student Home's bar and its goal, and what teachers see, on the
// real pages against the LOCAL Firebase emulators (the real firestore.rules).
//
//   npm run test:my-skills   (starts the auth + firestore emulators, runs this file)
//
//   1. A new student: the bar is closed; they pick a goal from it, and Start opens the right lesson.
//      The profile holds { skill, at } and nothing else; the events name the skill only.
//   2. Rae (the demo's sample student): 4 she can say, 3 one lesson away, the same as My badges. The
//      chart, an area, a line and the pick view, by keyboard, at 1366, 1024, 720, 390 and 200% zoom.
//   3. A goal whose badge is earned: "Now you can say it" once, then the goal is gone. A goal missed
//      in a lesson: "Not there yet, and that's okay.", with the other lesson.
//   4. A saved student: the goal set on one device shows on another.
//   5. Their class's teacher sees it (Students, the student's panel, Reports); another teacher can't.
//   6. Activity tracking off: the goal stays in the browser, the profile and the events hold nothing.
// axe (WCAG 2.1/2.2 AA) runs on every state. LIVE_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { skip, setUp, tearDown, device, teacher, shot, axe, until, uidOf, base, db, adminAuth, D, APP, PW, RUN } from './helpers/live-walk.mjs';
import { baseSeed } from '../scripts/demo-seed/base-seed.mjs';

const require = createRequire(import.meta.url);
const REG = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;
const CAT = JSON.parse(readFileSync(new URL('../public/data/skills.json', import.meta.url), 'utf8')).skills;
const urlOf = (id) => REG.find((m) => m.id === id).url;
const SCAM = 'dc.safety.spot-scam', OUT = 'dc.security.sign-out';
const WIDE = { width: 1366, height: 650 };
const CODE = `MK${RUN}`, OTHER = `MX${RUN}`;

before(async () => { if (!skip) await setUp(); });
after(tearDown);

const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((x) => x.data()).filter((e) => /^(goal_|skills_bar)/.test(e.event));
const of = (list, name) => list.filter((e) => e.event === name);
const goalIn = async (uid) => ((await D(`users/${uid}`).get()).data() || {}).skillGoal;
const ready = (page) => page.waitForSelector('#sc-skillbar[data-ready] .mk', { timeout: 30000 });
const state = (page) => page.getAttribute('.mk-bar', 'data-state');
async function home(page) { await page.goto(`${base}/#home`); await page.reload(); await ready(page); }
// The one-time "save your progress" nudge opens over Home for an unsaved student who finished something.
async function closeSave(page) {
    await page.waitForTimeout(1200);
    if (await page.isVisible('#save-modal')) { await page.keyboard.press('Escape'); await page.waitForSelector('#save-modal', { state: 'hidden' }); }
}
const small = (page, sel) => page.$$eval(sel, (els) => els.filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 40), w: r.width, h: r.height }; }).filter((x) => x.w < 44 || x.h < 43.9));
const active = (page) => page.evaluate(() => (document.activeElement && (document.activeElement.id || document.activeElement.textContent.trim())) || '');

// The demo's Rae, written onto a real account (rel times become Timestamps).
async function rae(uid, extra = {}) {
    const { Timestamp } = require('firebase-admin/firestore');
    const at = (v) => (v && typeof v === 'object' ? ('__rel' in v ? Timestamp.fromMillis(Date.now() + v.__rel) : Array.isArray(v) ? v.map(at) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, at(x)]))) : v);
    const from = `artifacts/${APP}/users/mk_sb00`;
    const batch = db.batch();
    for (const [path, data] of baseSeed().docs) {
        if (path !== from && !path.startsWith(`${from}/`)) continue;
        const doc = JSON.parse(JSON.stringify(data).replaceAll('mk_sb00', uid));
        if (path === from) { delete doc.skillGoal; delete doc.classroomCode; }
        batch.set(db.doc(path.replace('mk_sb00', uid)), { ...at(doc), ...(path === from ? extra : {}) });
    }
    await batch.commit();
}
async function join(uid, code, nickname) {
    await D(`users/${uid}`).set({ role: 'student', classroomCode: code }, { merge: true });
    await D(`classroom_members/${code}_${uid}`).set({ classroomCode: code, uid, nickname, joinedAt: new Date() });
}
async function signIn(d, email) {
    await d.page.goto(`${base}/privacy/`);
    await d.page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await d.page.waitForFunction(() => window.__signIn);
    await d.page.evaluate(([e, p]) => window.__signIn(e, p), [email, PW]);
}

test('a new student picks a goal from the bar, and Start opens the right lesson', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await device(WIDE);
    await page.goto(`${base}/#home`);
    await ready(page);
    assert.equal(await state(page), 'new');
    assert.match(await page.textContent('.mk-bar'), /What do you want to be able to say\?/);
    assert.doesNotMatch(await page.textContent('.mk'), /teacher can see/i, 'not in a class: it is not said');
    assert.equal(await page.getAttribute('#mk-toggle, [data-mk="pick"]', 'aria-expanded') !== 'true', true, 'closed by default');
    assert.equal(await page.isVisible('#mk-panel'), false);
    assert.equal(await page.locator('.mk-bar .mk-pill[data-mk-goal]').count(), 3);
    assert.deepEqual(await small(page, '.mk button, .mk a'), []);
    await axe(page, 'Home, the closed bar, no skills yet');
    await shot(page, '1-new-closed');
    const skill = await page.getAttribute('.mk-bar .mk-pill[data-mk-goal]', 'data-mk-goal');
    await page.click('.mk-bar .mk-pill[data-mk-goal]');
    await page.waitForSelector('.mk-bar[data-state="goal"]');
    assert.match(await page.textContent('.mk-bar'), /My goal, 0 of 2 lessons/);
    assert.ok((await page.textContent('.mk-bar')).includes(CAT[skill].canDo));
    assert.match(await active(page), /^Start /, 'focus lands on Start');
    await axe(page, 'Home, a goal just picked');
    await shot(page, '2-new-goal');
    const uid = await uidOf(page);
    await until(async () => !!(await goalIn(uid)), 'the goal is saved');
    const g = await goalIn(uid);
    assert.deepEqual(Object.keys(g).sort(), ['at', 'skill']);
    assert.equal(g.skill, skill);
    assert.ok(Math.abs(g.at.toMillis() - Date.now()) < 60000, 'the server\'s time');
    const mod = await page.getAttribute('.mk-act .mk-go', 'data-mk-mod');
    assert.ok(Object.values(REG.find((m) => m.id === mod).items).some((it) => (it.skills || []).includes(skill)), `${mod} checks ${skill}`);
    await page.click('.mk-act .mk-go');
    await page.waitForURL((u) => u.pathname === new URL(urlOf(mod), base).pathname, { timeout: 15000 });
    await until(async () => of(await events(uid), 'goal_start').length === 1, 'goal_start is recorded');
    const ev = await events(uid);
    assert.deepEqual(of(ev, 'goal_set').map((e) => e.meta), [{ skill, from: 'bar' }]);
    assert.deepEqual(of(ev, 'goal_start').map((e) => e.meta), [{ skill, moduleId: mod }]);
    assert.equal(of(ev, 'skills_bar_show').length, 1, 'shown once a visit');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Rae sees 4 and 3, the bar matches My badges, and the panel works by keyboard at every size', { skip, timeout: 180000 }, async () => {
    const { ctx, page, errors } = await device(WIDE);
    await page.goto(`${base}/privacy/`);
    await page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await page.waitForFunction(() => window.AuthCore);
    await page.evaluate(() => window.AuthCore.anonymousSessionOnly());
    const uid = await uidOf(page);
    await rae(uid);
    await home(page); await closeSave(page);
    assert.equal(await state(page), 'has');
    assert.match(await page.textContent('.mk-say'), /I can say 4 things now.*3 more are one lesson away/s);
    assert.equal(await page.locator('.mk-bar .mk-box.full').count(), 4);
    assert.equal(await page.locator('.mk-bar .mk-box.half').count(), 3);
    await axe(page, 'Home, the closed bar with skills');
    await shot(page, '3-rae-closed');

    await page.focus('#mk-toggle'); await page.keyboard.press('Enter');
    await page.waitForSelector('.mk-rows');
    assert.equal(await active(page), 'mk-view', 'focus goes into the panel');
    assert.equal(await page.getAttribute('#mk-toggle', 'aria-expanded'), 'true');
    assert.equal((await page.textContent('#mk-toggle')).trim(), 'Close');
    assert.equal((await page.textContent('.mk-ins')).trim(), 'You can say 4 things now. 3 more are one lesson away. Digital Decisions Challenge could finish all 3.');
    assert.deepEqual([await page.locator('.mk-rows .mk-box.full').count(), await page.locator('.mk-rows .mk-box.half').count()], [4, 3], 'the chart agrees with the bar');
    const boxes = await page.locator('.mk-rows .mk-box').count();
    await axe(page, 'the chart');
    await shot(page, '4-rae-chart');

    await page.focus('#mk-a-safe'); await page.keyboard.press('Enter');
    await page.waitForSelector('.mk-lines');
    assert.equal(await active(page), 'mk-view');
    await page.focus(`[data-mk-line="${OUT}"]`); await page.keyboard.press('Enter');
    await page.waitForSelector('.mk-more');
    assert.match(await page.textContent('.mk-more'), /Privacy & Security.*Digital Decisions Challenge/s, 'its two lessons');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.mkLine), OUT, 'focus stays on the line');
    assert.equal(await page.locator('.mk-more').count(), 1, 'one thing at a time');
    await axe(page, 'one line, open');
    await shot(page, '5-rae-line');
    await page.click('.mk [data-mk="map"]');
    assert.equal(await active(page), 'mk-a-safe', 'back lands on the row they came from');
    await page.click('.mk-top [data-mk="pick"]');
    await page.waitForSelector('.mk-cards');
    const three = () => page.$$eval('.mk-card [data-mk-goal]', (els) => els.map((e) => e.dataset.mkGoal));
    const first = await three();
    assert.equal(first.length, 3);
    assert.doesNotMatch(await page.textContent('.mk'), /teacher can see/i);
    await axe(page, 'the pick view');
    await shot(page, '6-rae-pick');
    await page.click('[data-mk="others"]');
    assert.equal((await three()).some((id) => first.includes(id)), false, 'three others');

    // Every size, nothing sideways; 683 x 325 is 1366 x 650 at 200% zoom. The bar stays open across a reload.
    for (const [w, h] of [[1024, 700], [720, 700], [390, 780], [683, 325]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const v of ['pick', 'map', 'area']) {
            if (v === 'map') await page.click('.mk [data-mk="map"]');
            if (v === 'area') await page.click('#mk-a-safe');
            const bad = await page.evaluate(() => { const b = document.querySelector('.mk').getBoundingClientRect(); return [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('.mk *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > b.right + 1).map((e) => e.className)]; });
            assert.deepEqual(bad, [0], `${v} at ${w}: nothing is cut off or scrolls sideways`);
            assert.deepEqual(await small(page, '.mk button, .mk a'), [], `${v} at ${w}: 44 px targets`);
            if (w === 390) { await axe(page, `${v} at 390`); await page.locator('.mk').evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); }); await shot(page, `7-rae-390-${v}`); }
        }
        await page.click('.mk [data-mk="map"]'); await page.click('.mk-top [data-mk="pick"]');
    }
    await page.setViewportSize(WIDE);
    await page.reload(); await ready(page); await closeSave(page);
    assert.equal(await page.isVisible('#mk-panel'), true, 'left open on this device');
    await page.click('#mk-toggle');
    assert.equal(await page.isVisible('#mk-panel'), false);
    assert.equal(await active(page), 'mk-toggle', 'closing keeps focus on the button');
    await page.click('#mk-toggle');
    await page.click('.mk [data-sc-view="badges"]');
    await page.waitForSelector('#sc-skills .ms-card');
    assert.match(await page.textContent('#sc-skills .bd-lede'), new RegExp(`^4 of ${boxes} earned`), 'My badges counts the same skills');
    assert.equal(await page.locator('#sc-skills .ms-card[data-state="on-its-way"]').count(), 3);
    assert.equal(of(await events(uid), 'skills_bar_open').length >= 1, true);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a finished goal says "Now you can say it" once; a missed one offers another way', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await device(WIDE);
    await page.goto(`${base}/privacy/`);
    await page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await page.waitForFunction(() => window.AuthCore);
    await page.evaluate(() => window.AuthCore.anonymousSessionOnly());
    const uid = await uidOf(page);
    await rae(uid, { skillGoal: { skill: SCAM, at: new Date(Date.now() - 4 * 864e5) } });
    await home(page); await closeSave(page);
    await page.waitForSelector('.mk-bar[data-state="won"]');
    assert.match(await page.textContent('.mk-bar'), /Now you can say it:.*Pick my next one/s);
    await axe(page, 'a goal, earned');
    await shot(page, '8-won');
    await until(async () => !(await goalIn(uid)), 'the goal is cleared');
    await until(async () => of(await events(uid), 'goal_earned').length === 1, 'goal_earned is recorded');
    await page.reload(); await ready(page);
    assert.equal(await state(page), 'has', 'said once');

    // Standing up for someone: answered wrong the first time in Social Intelligence, after it was picked.
    const si = REG.find((m) => m.id === 'social-intelligence');
    const missed = si.items['4'].skills.find((id) => REG.filter((m) => m.items && !['game', 'video'].includes(m.type) && !m.retired && Object.values(m.items).some((it) => (it.skills || []).includes(id))).length > 1);
    assert.ok(missed, 'a skill of Case 5 with another lesson');
    await D(`users/${uid}`).set({ skillGoal: { skill: missed, at: new Date(Date.now() - 9 * 864e5) } }, { merge: true });
    await page.reload(); await ready(page);
    assert.equal(await state(page), 'missed');
    assert.match(await page.textContent('.mk-bar'), /Not there yet, and that's okay\. Here's another way\./);
    assert.notEqual(await page.getAttribute('.mk-act .mk-go', 'data-mk-mod'), 'social-intelligence', 'the other lesson');
    await axe(page, 'a goal, missed');
    await shot(page, '9-missed');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a saved student\'s goal follows them; their teacher sees it, another teacher can\'t', { skip, timeout: 180000 }, async () => {
    const T1 = await teacher('mkt1', [CODE], WIDE, { assignedModules: ['privacy-security'], assignedGames: [], assignedSims: [] });
    const T2 = await teacher('mkt2', [OTHER], WIDE, { assignedModules: [], assignedGames: [], assignedSims: [] });
    const uid = `mkkid_${RUN}`, email = `${uid}@example.com`.toLowerCase();
    await adminAuth.createUser({ uid, email, password: PW });
    await rae(uid); await join(uid, CODE, 'Rae K.');
    const a = await device(WIDE);
    await signIn(a, email); await home(a.page); await closeSave(a.page);
    await a.page.click('#mk-toggle'); await a.page.click('.mk-top [data-mk="pick"]');
    assert.match(await a.page.textContent('.mk-panel'), /Your teacher can see your goal\./);
    await a.page.click('.mk [data-mk="map"]'); await a.page.click('#mk-a-safe');
    await a.page.click(`[data-mk-line="${OUT}"]`); await a.page.click(`.mk-more [data-mk-goal="${OUT}"]`);
    await a.page.waitForSelector('.mk-bar[data-state="goal"]');
    assert.match(await a.page.textContent('.mk-bar'), /My goal, 1 of 2 lessons.*Your teacher can see this\./s);
    await until(async () => ((await goalIn(uid)) || {}).skill === OUT, 'the goal is saved');
    await shot(a.page, '10-goal-in-class');

    const b = await device({ width: 390, height: 780 });
    await signIn(b, email); await home(b.page); await closeSave(b.page);
    assert.equal(await state(b.page), 'goal', 'the other device shows it');
    assert.ok((await b.page.textContent('.mk-bar')).includes(CAT[OUT].canDo));
    await axe(b.page, 'the goal at 390');

    const t = T1.page;
    await t.goto(`${base}/mission-control/`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
    await t.goto(`${base}/#students`); await t.reload();
    await t.waitForSelector('#pane-students .ngoal', { state: 'visible', timeout: 30000 });
    assert.equal(await t.textContent('#pane-students .ngoal'), `Goal: ${CAT[OUT].studentName}`);
    await axe(t, 'the Students list with a goal');
    await shot(t, '11-teacher-students');
    await t.click(`#pane-students [data-open="${uid}"]`);
    await t.waitForSelector('#drawer .sgoal');
    assert.match(await t.textContent('#drawer .sgoal'), new RegExp(`${CAT[OUT].canDo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*1 of 2 lessons · picked `, 's'));
    assert.equal(await t.locator('#drawer .sgoal button, #drawer .sgoal a').count(), 0, 'a teacher cannot set or change it');
    await axe(t, 'the student panel with a goal');
    await shot(t, '12-teacher-panel');
    await t.click('#drawer [data-close-panel]');
    await t.evaluate(() => { location.hash = '#reports'; });
    await t.waitForSelector('#pane-reports .sk-goals', { state: 'visible', timeout: 15000 });
    assert.match((await t.textContent('.sk-goals')).replace(/\s+/g, ' '), new RegExp(`Goals students picked ?${CAT[OUT].studentName} 1 student ?Rae K\\.`));
    await axe(t, 'Reports with the goals');
    await t.locator('.sk-goals').scrollIntoViewIfNeeded();
    await shot(t, '13-teacher-reports');

    // Another teacher: not on any page of hers, and the profile itself is refused.
    await T2.page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser, null, { timeout: 30000 });
    const got = await T2.page.evaluate(async (kid) => {
        const { getDoc, doc } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
        return getDoc(doc(window.AuthCore.db, 'artifacts', 'allgood-academy', 'users', kid)).then(() => 'read', (e) => e.code);
    }, uid);
    assert.equal(got, 'permission-denied');
    for (const d of [a, b, T1]) { assert.deepEqual(d.errors, []); }
    for (const d of [a, b, T1, T2]) await d.ctx.close();
});

test('activity tracking off: the goal stays in this browser and nothing is written', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await device(WIDE);
    await ctx.addInitScript(() => { try { localStorage.setItem('ag_no_activity', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/#home`);
    await ready(page);
    const skill = await page.getAttribute('.mk-bar .mk-pill[data-mk-goal]', 'data-mk-goal');
    await page.click('.mk-bar .mk-pill[data-mk-goal]');
    await page.waitForSelector('.mk-bar[data-state="goal"]');
    assert.match(await page.textContent('.mk-bar'), /kept on this device/);
    await shot(page, '14-tracking-off');
    await page.click('#mk-toggle');
    await axe(page, 'tracking off, open');
    await page.reload(); await ready(page);
    assert.equal(await state(page), 'goal', 'still here on this device');
    const uid = await uidOf(page).catch(() => '');
    await page.waitForTimeout(2500);
    if (uid) { assert.equal(await goalIn(uid), undefined, 'nothing in the profile'); assert.deepEqual(await events(uid), [], 'no event'); }
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('ag_skill_goal'))).skill, skill);
    assert.deepEqual(errors, []);
    await ctx.close();
});
