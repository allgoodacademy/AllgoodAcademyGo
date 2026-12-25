// THE MY SKILLS BAR WALK (AA-206, IC1): student Home's bar and its goal, and what teachers see, on the
// real pages against the LOCAL Firebase emulators (the real firestore.rules).
//
//   npm run test:my-skills   (starts the auth + firestore emulators, runs this file)
//
//   1. A new student: the bar is closed; the panel's three empty views; they pick a mission from the
//      bar, and Start opens the right lesson. The profile holds { skill, at } and nothing else; the
//      events name the skill, or the view, only.
//   2. Rae (the demo's sample student): 4 skills, 3 one lesson away, in every view, on the bar and in My
//      badges. Every tab, question and range; every area and skill in each view; by keyboard; at 1366,
//      1024, 720, 390 and 200% zoom; the last view used comes back.
//   3. What can go wrong: each view made to throw, a saved view nobody knows, storage blocked, and
//      views switched off in site-config.js. The bar, Start and Home's rows work through all of it.
//   4. A mission whose badge is earned: "Now you can say it" once, then it is gone. One missed in a
//      lesson: "Not there yet, and that's okay.", with the other lesson.
//   5. A saved student: the mission set on one device shows on another. Their class's teacher sees it
//      (Students, the student's panel, Reports); another teacher can't.
//   6. Activity tracking off: the mission stays in the browser, the profile and the events hold nothing.
//   7. Try it again (AA-208): Rae's missed "Sign out". By keyboard, right: the badge, its date, My
//      badges, the teacher's panel. Not yet: tomorrow, then no questions left. A save that fails, a
//      double tap, two tabs, a question file that won't load, the switch off, tracking off.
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

const events = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((x) => x.data()).filter((e) => /^(goal_|skills_|second_try_)/.test(e.event));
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
const sideways = (page) => page.evaluate(() => { const b = document.querySelector('.mk').getBoundingClientRect(); return [document.documentElement.scrollWidth - document.documentElement.clientWidth, ...[...document.querySelectorAll('.mk *')].filter((e) => e.getClientRects().length && (e.getBoundingClientRect().right > b.right + 1 || e.getBoundingClientRect().left < b.left - 1)).map((e) => `${e.tagName}.${e.getAttribute('class')}`)]; });
const tab = async (page, v) => { await page.click(`#mk-tab-${v}`); await page.waitForSelector(`#mk-vw[data-view="${v}"]`); };
const views = async (uid) => of(await events(uid), 'skills_view').map((e) => e.meta);
const top = (page, sel = '.mk') => page.locator(sel).first().evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); });
// A fresh guest who is the demo's Rae, on Home.
async function raeHome(size, extra = {}, init = null) {
    const d = await device(size);
    if (init) await d.ctx.addInitScript(init);
    await d.page.goto(`${base}/privacy/`);
    await d.page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await d.page.waitForFunction(() => window.AuthCore);
    await d.page.evaluate(() => window.AuthCore.anonymousSessionOnly());
    const uid = await uidOf(d.page);
    await rae(uid, extra);
    await home(d.page); await closeSave(d.page);
    return { ...d, uid };
}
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
    assert.match(await page.textContent('.mk-bar'), /What do you want to be able to do\?.*Pick a mission and we'll show you the lesson\./s);
    assert.equal((await page.textContent('#mk-toggle')).trim(), 'My skills', 'no count at 0');
    assert.doesNotMatch(await page.textContent('.mk'), /teacher can see/i, 'not in a class: it is not said');
    assert.equal(await page.getAttribute('#mk-toggle, [data-mk="pick"]', 'aria-expanded') !== 'true', true, 'closed by default');
    assert.equal(await page.isVisible('#mk-panel'), false);
    assert.equal(await page.locator('.mk-bar [data-mk-goal]').count(), 3);
    assert.deepEqual(await small(page, '.mk button, .mk a'), []);
    await axe(page, 'Home, the closed bar, no skills yet');
    await shot(page, '1-new-closed');
    await page.click('#mk-toggle');
    await page.waitForSelector('#mk-vw[data-view="chart"]');
    const empty = { chart: /Nothing to compare yet\. Earn your first skill and this chart starts answering\./, growth: /Get a skill right in two different lessons and your line starts here\./, cards: /\d+ skills to go after\./ };
    for (const v of ['chart', 'growth', 'cards']) {
        await tab(page, v);
        assert.match(await page.textContent('#mk-vw'), empty[v]);
        assert.match(await page.textContent('.mk-next'), /5 more to reach 5 skills/);
        assert.equal(await page.locator('#mk-vw .mk-dot, #mk-vw .hi, #mk-vw li .mk-sg.e').count(), 0, `${v}: nothing earned`);
        await axe(page, `a new student, ${v}`);
        await shot(page, `2-new-${v}`);
    }
    await page.click('#mk-toggle');
    const skill = await page.getAttribute('.mk-bar [data-mk-goal]', 'data-mk-goal');
    await page.click('.mk-bar [data-mk-goal]');
    await page.waitForSelector('.mk-bar[data-state="goal"]');
    assert.match(await page.textContent('.mk-bar'), /My mission\s+0 of 2 lessons\./);
    assert.ok((await page.textContent('.mk-bar')).includes(CAT[skill].canDo));
    assert.match(await active(page), /^Start /, 'focus lands on Start');
    await axe(page, 'Home, a goal just picked');
    await shot(page, '2-new-mission');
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
    assert.deepEqual(of(ev, 'skills_view').map((e) => e.meta.view).sort(), ['cards', 'chart', 'growth'], 'the one it opened on, then each switch');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Rae: 4 and 3 in every view, on the bar and in My badges; every tab, question, range, area and skill', { skip, timeout: 300000 }, async () => {
    const { ctx, page, errors, uid } = await raeHome(WIDE);
    assert.equal(await state(page), 'has');
    assert.equal((await page.textContent('#mk-toggle')).trim(), 'My skills: 4');
    const closed = await page.locator('.mk').evaluate((e) => e.getBoundingClientRect().height);
    assert.ok(closed <= 76, `about 70px closed: ${closed}`);
    await axe(page, 'Home, the closed bar with skills');
    await shot(page, '3-rae-closed');

    // By keyboard only: open, move along the tabs, ask, open an area, a skill, back.
    await page.focus('#mk-toggle'); await page.keyboard.press('Enter');
    await page.waitForSelector('#mk-vw[data-view="chart"]');
    assert.equal(await active(page), 'mk-toggle', 'focus stays on the button; the panel is next');
    assert.equal(await page.getAttribute('#mk-toggle', 'aria-expanded'), 'true');
    assert.equal((await page.textContent('#mk-toggle')).trim(), 'Close');
    await page.keyboard.press('Tab');
    assert.equal(await active(page), 'mk-tab-chart');
    for (const [key, v] of [['ArrowRight', 'growth'], ['ArrowRight', 'cards'], ['ArrowRight', 'chart'], ['ArrowLeft', 'cards'], ['Home', 'chart'], ['End', 'cards'], ['Home', 'chart']]) {
        await page.keyboard.press(key);
        assert.equal(await active(page), `mk-tab-${v}`, `${key}: focus stays on the tab`);
        assert.deepEqual(await page.$$eval('.mk-tabs [role="tab"]', (els) => els.map((e) => [e.getAttribute('aria-selected'), e.tabIndex])), ['chart', 'growth', 'cards'].map((x) => (x === v ? ['true', 0] : ['false', -1])));
        assert.equal(await page.getAttribute('#mk-vw', 'data-view'), v);
        assert.equal(await page.getAttribute('#mk-vw', 'aria-labelledby'), `mk-tab-${v}`);
    }
    await until(async () => (await views(uid)).length === 8, 'every switch is counted, and the view it opened on once');
    assert.ok((await views(uid)).every((m) => Object.keys(m).join() === 'view'), 'the view and nothing else');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.mkAsk), 'strongest');
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.mkAsk), 'closest', 'focus stays on the question');
    assert.equal((await page.textContent('.mk-ins')).trim(), '3 skills are one lesson away.');
    await page.focus('#mk-a-safe'); await page.keyboard.press('Enter');
    assert.equal(await active(page), 'mk-view', 'focus goes to the area');
    await page.focus(`[data-mk-line="${OUT}"]`); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.mkLine), OUT, 'focus stays on the skill');
    await page.focus('.mk-dh [data-mk="back"]'); await page.keyboard.press('Enter');
    assert.equal(await active(page), 'mk-a-safe', 'back lands on the area they came from');

    // Chart: each question.
    assert.match(await page.textContent('.mk-next'), /1 more to reach 5 skills/);
    const total = (await page.$$eval('.mk-bars .c', (els) => els.reduce((n, e) => n + Number(/of (\d+)/.exec(e.textContent)[1]), 0)));
    for (const [q, says] of [['strongest', /^Staying safe\. You've earned 4 of its \d+ skills\.$/], ['closest', /^3 skills are one lesson away\./], ['room', /^.+\. (It has|Each has) \d+ skills you haven't earned yet\./]]) {
        await page.click(`[data-mk-ask="${q}"]`);
        assert.equal(await page.getAttribute(`[data-mk-ask="${q}"]`, 'aria-pressed'), 'true');
        assert.match((await page.textContent('.mk-ins')).trim(), says);
        assert.ok(await page.locator('.mk-bars .hi').count() >= 1, `${q}: its rows are marked`);
        assert.deepEqual([await page.locator('.mk-bars .mk-sg.e').count(), await page.locator('.mk-bars .mk-sg.h').count(), await page.locator('.mk-bars .mk-sg').count()], [4, 3, total]);
        await axe(page, `Chart, ${q}`);
        await shot(page, `4-chart-${q}`);
    }
    // Every area and every skill in it, from Chart and from Growth.
    for (const v of ['chart', 'growth']) {
        await tab(page, v);
        const seen = [];
        for (const a of await page.$$eval('#mk-vw [data-mk-area]', (els) => els.map((e) => e.dataset.mkArea))) {
            await page.click(`#mk-a-${a}`);
            for (const id of await page.$$eval('.mk-ls [data-mk-line]', (els) => els.map((e) => e.dataset.mkLine))) {
                await page.click(`[data-mk-line="${id}"]`);
                assert.equal(await page.locator('.mk-more').count(), 1, 'one skill open at a time');
                const more = await page.textContent('.mk-more');
                assert.ok(more.includes(CAT[id].canDo), id);
                assert.match(more, /yours for good|Make it my mission|No other lesson|Next lesson|A new question/, id);
                seen.push(id);
            }
            if (a === 'safe') { await page.click(`[data-mk-line="${OUT}"]`); await axe(page, `${v}, an area with a skill open`); await shot(page, `5-area-${v}`); }
            await page.click('.mk-dh [data-mk="back"]');
        }
        assert.equal(new Set(seen).size, total, `${v}: every skill`);
    }
    // Growth: the numbers, both ranges, the medals.
    assert.equal(await page.textContent('[data-n="earned"] b'), '4');
    for (const r of ['all', 'weeks']) {
        await page.click(`[data-mk-range="${r}"]`);
        assert.equal(await page.getAttribute('.mk-ch path[data-last]', 'data-last'), '4');
        const dots = await page.$$eval('.mk-dot', (els) => els.map((e) => [Number(e.dataset.count), e.getBoundingClientRect().left]));
        assert.equal(dots.reduce((n, x) => n + x[0], 0), r === 'all' ? 4 : 3, r);
        await page.locator('.mk-dot').last().click();
        assert.match(await page.textContent('#mk-cap'), /That made 4\.$/);
        await axe(page, `Growth, ${r}`);
        await shot(page, `6-growth-${r}`);
    }
    // Cards: every card, and every skill behind it.
    await tab(page, 'cards');
    assert.match(await page.textContent('.mk-ins'), /^4 skills earned\. 3 more are one lesson away\.$/);
    let cards = 0;
    for (const a of await page.$$eval('[data-mk-card]', (els) => els.map((e) => e.dataset.mkCard))) {
        await page.click(`[data-mk-card="${a}"]`);
        assert.equal(await page.evaluate(() => document.activeElement.dataset.mkCard), a, 'focus stays on the card');
        assert.equal(await page.locator('[data-mk-card][aria-pressed="true"]').count(), 1);
        const more = page.locator('.mk-side [data-mk="all"]');
        if (await more.count()) { assert.equal(await page.locator('.mk-side .mk-line').count(), 4); await more.click(); }
        const ids = await page.$$eval('.mk-side .mk-line', (els) => els.map((e) => e.dataset.mkLine));
        cards += ids.length;
        for (const id of ids) { await page.click(`[data-mk-line="${id}"]`); assert.ok((await page.textContent('.mk-more')).includes(CAT[id].canDo), id); }
    }
    assert.equal(cards, total, 'Cards: every skill');
    await page.click('[data-mk-card="safe"]');
    assert.deepEqual([...new Set(await page.$$eval('.mk-tile .mk-sg', (els) => els.map((e) => Math.round(e.getBoundingClientRect().height))))], [8], 'every box is one size');
    await axe(page, 'Cards'); await shot(page, '7-cards');

    // The pick view.
    await page.click('.mk-foot [data-mk="pick"]');
    await page.waitForSelector('.mk-cards');
    assert.equal(await active(page), 'mk-view');
    const three = () => page.$$eval('.mk-card [data-mk-goal]', (els) => els.map((e) => e.dataset.mkGoal));
    const first = await three();
    assert.equal(first.length, 3);
    assert.doesNotMatch(await page.textContent('.mk'), /teacher can see|\bgoal\b/i);
    await axe(page, 'the pick view'); await shot(page, '8-pick');
    await page.click('[data-mk="others"]');
    assert.equal((await three()).some((id) => first.includes(id)), false, 'three others');
    await page.click('.mk-dh [data-mk="back"]');

    // Every size, nothing sideways; 683 x 325 is 1366 x 650 at 200% zoom.
    for (const [w, h] of [[1366, 650], [1024, 700], [720, 700], [390, 780], [683, 325]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const v of ['chart', 'growth', 'cards', 'area', 'pick']) {
            if (v === 'area') { await tab(page, 'chart'); await page.click('#mk-a-safe'); await page.click(`[data-mk-line="${OUT}"]`); }
            else if (v === 'pick') { await page.click('.mk-dh [data-mk="back"]'); await page.click('.mk-foot [data-mk="pick"]'); }
            else await tab(page, v);
            await page.waitForTimeout(150);
            assert.deepEqual(await sideways(page), [0], `${v} at ${w}: nothing is cut off or scrolls sideways`);
            assert.deepEqual(await small(page, '.mk button, .mk a'), [], `${v} at ${w}: 44 px targets`);
            if (w === 390) await axe(page, `${v} at 390`);
            if (w !== 1366) { await top(page); await shot(page, `9-${w}-${v}`); }
        }
        await page.click('.mk-dh [data-mk="back"]');
    }

    // The last view used comes back on this device, and is never on the profile.
    await page.setViewportSize(WIDE);
    await tab(page, 'growth');
    const n = (await views(uid)).length;
    await page.reload(); await ready(page); await closeSave(page);
    assert.equal(await page.isVisible('#mk-panel'), true, 'left open on this device');
    assert.equal(await page.getAttribute('#mk-vw', 'data-view'), 'growth');
    assert.doesNotMatch(JSON.stringify((await D(`users/${uid}`).get()).data()), /growth|skillsView|ag_skills/);
    await page.waitForTimeout(1500);
    assert.ok((await views(uid)).length <= n + 1, 'a reload in the same visit is not counted again');
    await page.click('#mk-toggle');
    assert.equal(await page.isVisible('#mk-panel'), false);
    assert.equal(await active(page), 'mk-toggle', 'closing keeps focus on the button');
    await page.click('#mk-toggle');
    await page.click('.mk [data-sc-view="badges"]');
    await page.waitForSelector('#sc-skills .ms-card');
    assert.match(await page.textContent('#sc-skills .bd-lede'), new RegExp(`^4 of ${total} earned`), 'My badges counts the same skills');
    assert.equal(await page.locator('#sc-skills .ms-card[data-state="on-its-way"]').count(), 3);
    assert.equal(of(await events(uid), 'skills_bar_open').length >= 1, true);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a view that breaks, a bad saved view, blocked storage and a view switched off never take Home with them', { skip, timeout: 240000 }, async () => {
    const goal = { skillGoal: { skill: OUT, at: new Date() } };
    const { ctx, page, errors } = await raeHome(WIDE, goal);
    const source = readFileSync(new URL('../public/dashboard/my-skills-views.js', import.meta.url), 'utf8');
    const config = readFileSync(new URL('../public/js/site-config.js', import.meta.url), 'utf8');
    let breaks = '', on = null;
    await ctx.route('**/dashboard/my-skills-views.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: source.replace(breaks || /$^/, (x) => `${x}\n    throw new Error('made to fail');`) }));
    await ctx.route('**/js/site-config.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: on ? config.replace(/SKILL_VIEWS = \[.*?\]/, `SKILL_VIEWS = ${JSON.stringify(on)}`) : config }));
    const works = async (why) => {
        assert.equal(await state(page), 'again', why);
        assert.equal(await page.textContent('.mk-bar .mk-go'), 'Try it again', why);
        assert.ok(await page.locator('#sc-home-rows .sc-shelf').count() >= 1, `${why}: Home's rows`);
    };
    for (const [v, at] of [['chart', 'function chartView(M, ui) {'], ['growth', 'function growthView(M, ui) {'], ['growth', 'export function lineChart(M, ui, width) {'], ['cards', 'function cardsView(M, ui) {']]) {
        assert.ok(source.includes(at), at);
        breaks = at;
        await page.evaluate((x) => { localStorage.setItem('ag_skills_view', x); localStorage.setItem('ag_skills_bar', '1'); }, v);
        await page.reload(); await ready(page); await closeSave(page);
        assert.equal((await page.textContent('#mk-vw')).trim(), 'This view isn\'t loading. Try another one.', at);
        await works(at);
        for (const other of ['chart', 'growth', 'cards'].filter((x) => x !== v)) { await tab(page, other); assert.doesNotMatch(await page.textContent('#mk-vw'), /isn't loading/, `${other} still works`); }
        if (v === 'chart') { await tab(page, 'chart'); await axe(page, 'a view that broke'); await shot(page, '10-broken'); }
    }
    breaks = '';
    for (const bad of ['charts', '<img>', '', '{}']) {
        await page.evaluate((x) => localStorage.setItem('ag_skills_view', x), bad);
        await page.reload(); await ready(page);
        assert.equal(await page.getAttribute('#mk-vw', 'data-view'), 'chart', `saved: "${bad}"`);
    }
    on = ['growth', 'cards'];
    await page.reload(); await ready(page);
    assert.deepEqual(await page.$$eval('.mk-tabs button', (els) => els.map((e) => e.textContent)), ['Growth', 'Cards']);
    assert.equal(await page.getAttribute('#mk-vw', 'data-view'), 'growth');
    on = ['cards'];
    await page.reload(); await ready(page);
    assert.equal(await page.locator('.mk-tabs').count(), 0, 'one left: no tabs');
    assert.equal(await page.getAttribute('#mk-vw', 'data-view'), 'cards');
    await axe(page, 'one view, no tabs');
    await works('one view');
    assert.deepEqual(errors, []);
    await ctx.close();

    // This device's storage refuses our key, to read and to write.
    const b = await raeHome(WIDE, goal, () => {
        for (const m of ['getItem', 'setItem']) { const was = Storage.prototype[m]; Storage.prototype[m] = function (k, ...x) { if (/^ag_skills/.test(k)) throw new Error('blocked'); return was.call(this, k, ...x); }; }
    });
    await b.page.click('#mk-toggle');
    assert.equal(await b.page.getAttribute('#mk-vw', 'data-view'), 'chart');
    await tab(b.page, 'cards');
    assert.equal(await state(b.page), 'again');
    assert.deepEqual(b.errors, []);
    await b.ctx.close();
});

test('a finished mission says "Now you can say it" once; a missed one offers another way', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors, uid } = await raeHome(WIDE, { skillGoal: { skill: SCAM, at: new Date(Date.now() - 4 * 864e5) } });
    await page.waitForSelector('.mk-bar[data-state="won"]');
    assert.match(await page.textContent('.mk-bar'), /Now you can say it:.*Pick my next one/s);
    await axe(page, 'a goal, earned');
    await shot(page, '11-won');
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
    await shot(page, '12-missed');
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
    await a.page.click('#mk-toggle'); await a.page.click('.mk-foot [data-mk="pick"]');
    assert.match(await a.page.textContent('.mk-panel'), /Your teacher can see your mission\./);
    await a.page.click('.mk-dh [data-mk="back"]'); await a.page.click('#mk-a-safe');
    await a.page.click(`[data-mk-line="${OUT}"]`); await a.page.click(`.mk-more [data-mk-goal="${OUT}"]`);
    await a.page.waitForSelector('.mk-bar[data-state="again"]');
    assert.match(await a.page.textContent('.mk-bar'), /My mission\s+1 of 2 lessons\..*Your teacher can see this\./s);
    await until(async () => ((await goalIn(uid)) || {}).skill === OUT, 'the goal is saved');
    await shot(a.page, '13-mission-in-class');

    const b = await device({ width: 390, height: 780 });
    await signIn(b, email); await home(b.page); await closeSave(b.page);
    assert.equal(await state(b.page), 'again', 'the other device shows it');
    assert.ok((await b.page.textContent('.mk-bar')).includes(CAT[OUT].canDo));
    await axe(b.page, 'the goal at 390');

    const t = T1.page;
    await t.goto(`${base}/mission-control/`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
    await t.goto(`${base}/#students`); await t.reload();
    await t.waitForSelector('#pane-students .ngoal', { state: 'visible', timeout: 30000 });
    assert.equal(await t.textContent('#pane-students .ngoal'), `Goal: ${CAT[OUT].studentName}`);
    await axe(t, 'the Students list with a goal');
    await shot(t, '14-teacher-students');
    await t.click(`#pane-students [data-open="${uid}"]`);
    await t.waitForSelector('#drawer .sgoal');
    assert.match(await t.textContent('#drawer .sgoal'), new RegExp(`${CAT[OUT].canDo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*1 of 2 lessons · picked `, 's'));
    assert.equal(await t.locator('#drawer .sgoal button, #drawer .sgoal a').count(), 0, 'a teacher cannot set or change it');
    await axe(t, 'the student panel with a goal');
    await shot(t, '15-teacher-panel');
    await t.click('#drawer [data-close-panel]');
    await t.evaluate(() => { location.hash = '#reports'; });
    await t.waitForSelector('#pane-reports .sk-goals', { state: 'visible', timeout: 15000 });
    assert.match((await t.textContent('.sk-goals')).replace(/\s+/g, ' '), new RegExp(`Goals students picked ?${CAT[OUT].studentName} 1 student ?Rae K\\.`));
    await axe(t, 'Reports with the goals');
    await t.locator('.sk-goals').scrollIntoViewIfNeeded();
    await shot(t, '16-teacher-reports');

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

// ---------------------------------------------------------------- Try it again (AA-208) ----
const Q = JSON.parse(readFileSync(new URL('../public/data/second-questions.json', import.meta.url), 'utf8')).questions.filter((q) => q.skill === OUT);
const rightOf = (q) => q.choices.findIndex((c) => c.score === 3);
const VERIFY = 'dc.info.verify-before-acting';
const mission = (skill, days) => ({ skillGoal: { skill, at: new Date(Date.now() - days * 864e5) } });
const kept = async (uid) => (await D(`users/${uid}`).collection('second_tries').get()).docs.map((x) => ({ id: x.id, ...x.data() }));
const words = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
// The same student a day later: every stored second answer moves back a day.
const tomorrow = async (uid) => { for (const k of await kept(uid)) await D(`users/${uid}/second_tries/${k.id}`).update({ at: new Date(k.at.toMillis() - 864e5) }); };
async function sizes(page, name) {
    for (const [w, h] of [[1366, 650], [1024, 700], [720, 700], [390, 780], [683, 325]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(150);
        assert.deepEqual(await sideways(page), [0], `${name} at ${w}: nothing is cut off or scrolls sideways`);
        assert.deepEqual(await small(page, '.mk button, .mk a'), [], `${name} at ${w}: 44 px targets`);
        if (w === 390) await axe(page, `${name} at 390`);
        if (w !== 683) { await top(page); await shot(page, `30-${name}-${w}`); }
    }
    await page.setViewportSize(WIDE);
}

test('Try it again, right, by keyboard: the badge is earned, everywhere, and the teacher sees how', { skip, timeout: 240000 }, async () => {
    const C = `MA${RUN}`;
    const T = await teacher('mkt4', [C], WIDE, { assignedModules: ['privacy-security'], assignedGames: [], assignedSims: [] });
    const { ctx, page, errors, uid } = await raeHome(WIDE, mission(OUT, 4));
    await join(uid, C, 'Rae K.');
    assert.equal(await state(page), 'again');
    assert.match(await words(page, '.mk-bar'), /My mission 1 of 2 lessons\. A new question is ready\. ?Try it again ?My skills: 4$/);
    assert.equal(await page.isVisible('#mk-panel'), false, 'offered, never opened for them');
    await axe(page, 'a question is ready'); await sizes(page, 'ready');
    // In the skill's own line, in Chart, Growth and Cards.
    await page.click('#mk-toggle');
    for (const v of ['chart', 'growth']) { await tab(page, v); await page.click('#mk-a-safe'); assert.equal(await page.locator(`.mk-ls [data-mk-try="${OUT}"]`).count(), 1, v); await axe(page, `${v}: Try it again in the line`); await page.click('.mk-dh [data-mk="back"]'); }
    await tab(page, 'cards'); await page.click('[data-mk-card="safe"]');
    assert.equal(await page.locator(`.mk-side [data-mk-try="${OUT}"]`).count(), 1, 'cards, without Show all');
    await sizes(page, 'line');
    await page.click('#mk-toggle');

    await page.focus('.mk-bar [data-mk-try]'); await page.keyboard.press('Enter');
    await page.waitForSelector('#mk-sit');
    assert.equal(await active(page), 'mk-sit', 'focus goes to the situation');
    assert.equal(await words(page, '#mk-sit'), Q[0].situation, 'the words William approved');
    assert.deepEqual(await page.$$eval('[data-mk-pick]', (els) => els.map((e) => e.textContent)), Q[0].choices.map((c) => c.text));
    assert.match(await page.getAttribute('.mk-qh a', 'href'), /privacy-security\/#case=6$/);
    assert.equal(await page.locator('.mk-tabs').count(), 0);
    await axe(page, 'the question'); await sizes(page, 'question');
    // The save fails: it says so, and nothing is filled.
    await ctx.route(/documents:commit/, (r) => r.abort());
    await page.focus(`[data-mk-pick="${rightOf(Q[0])}"]`); await page.keyboard.press('Enter');
    await page.waitForFunction(() => /didn't save/.test(document.getElementById('mk-say').textContent), null, { timeout: 30000 });
    assert.equal(await page.getAttribute('#mk-say', 'role'), 'status');
    assert.deepEqual(await kept(uid), []);
    assert.match(await words(page, '.mk-bar'), /1 of 2 lessons/);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.mkPick), String(rightOf(Q[0])), 'focus stays on the choice');
    await axe(page, 'a save that failed'); await shot(page, '31-failed');
    await ctx.unroute(/documents:commit/);
    // A double tap saves once.
    await page.evaluate((k) => { for (let i = 0; i < 3; i++) document.querySelector(`[data-mk-pick="${k}"]`).click(); }, rightOf(Q[0]));
    await page.waitForSelector('#mk-fb', { timeout: 30000 });
    assert.equal(await active(page), 'mk-fb', 'focus goes to what Jodi says');
    const got = await kept(uid);
    assert.deepEqual(got.map(({ at, ...x }) => x), [{ id: Q[0].id, skill: OUT, lesson: 'ddc', choice: rightOf(Q[0]), right: true }]);
    assert.ok(Math.abs(got[0].at.toMillis() - Date.now()) < 60000, 'the server\'s time');
    const says = await words(page, '#mk-panel');
    assert.ok(says.includes('That\'s the one.') && says.includes(Q[0].choices[rightOf(Q[0])].jodi) && says.includes('That\'s 5 skills. You hit your next mark.'), says);
    assert.match(await words(page, '.mk-bar'), /Now you can say it\. 2 of 2 lessons\. ?Pick my next mission ?My skills: 5$/);
    assert.equal(await page.locator('.mk-op.pick').count(), 1);
    assert.equal(await page.locator('[data-mk-pick]').count(), 0, 'the first pick is final');
    await axe(page, 'right'); await sizes(page, 'right');
    await until(async () => of(await events(uid), 'second_try_answer').length === 1, 'the answer is counted once');
    const ev = await events(uid);
    assert.deepEqual(of(ev, 'second_try_open').map((e) => [e.meta.skill, e.meta.itemId]), [[OUT, Q[0].id]]);
    assert.deepEqual(of(ev, 'second_try_answer').map((e) => e.meta), [{ skill: OUT, itemId: Q[0].id, right: true }]);
    await until(async () => !(await goalIn(uid)), 'the mission is cleared');
    await page.click('[data-mk="skills"]');
    for (const v of ['growth', 'chart', 'cards']) { await tab(page, v); }
    assert.match(await page.textContent('.mk-ins'), /^5 skills earned\./);
    await page.reload(); await ready(page); await closeSave(page);
    if (!(await page.isVisible('#mk-panel'))) await page.click('#mk-toggle');
    await tab(page, 'growth');
    assert.equal(await page.getAttribute('.mk-ch path[data-last]', 'data-last'), '5', 'still 5 after a reload');
    await page.click('.mk [data-sc-view="badges"]');
    await page.waitForSelector('#sc-skills .ms-card');
    assert.match(await page.textContent('#sc-skills .bd-lede'), /^5 of /);

    // The teacher, if it was still their goal: the count the student sees, and how.
    await D(`users/${uid}`).set({ skillGoal: { skill: OUT, at: new Date() } }, { merge: true });
    const t = T.page;
    await t.goto(`${base}/mission-control/`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
    await t.goto(`${base}/#students`); await t.reload();
    await t.click(`#pane-students [data-open="${uid}"]`);
    await t.waitForSelector('#drawer .sgoal');
    assert.match(await words(t, '#drawer .sgoal'), /2 of 2 lessons, one on a second question · picked /);
    await axe(t, 'the student panel, a second question'); await shot(t, '32-teacher-second');
    assert.deepEqual([...errors.filter((e) => !/ERR_FAILED|Failed to load|commit/i.test(String(e))), ...T.errors], []);
    await ctx.close(); await T.ctx.close();
});

test('not yet: tomorrow, another question, then none left; two tabs keep one answer', { skip, timeout: 240000 }, async () => {
    const { ctx, page, errors, uid } = await raeHome(WIDE, mission(OUT, 4));
    const two = await ctx.newPage();
    await two.goto(`${base}/#home`); await ready(two); await closeSave(two);
    const no = Q[0].choices.findIndex((c) => c.score !== 3);
    for (const p of [page, two]) { await p.click('.mk-bar [data-mk-try]'); await p.waitForSelector('#mk-sit'); }
    await page.click(`[data-mk-pick="${no}"]`); await page.waitForSelector('#mk-fb');
    const says = await words(page, '#mk-panel');
    assert.ok(says.includes('Not there yet, and that\'s okay.') && says.includes(Q[0].choices[no].jodi) && says.includes('Come back another day for a different question.') && says.includes('Review the lesson part'), says);
    assert.match(await words(page, '.mk-bar'), /1 of 2 lessons\. A different question opens tomorrow\. ?Close$/);
    await axe(page, 'not yet'); await sizes(page, 'not-yet');
    // The other tab picks the right one, too late: the first pick is final.
    await two.click(`[data-mk-pick="${rightOf(Q[0])}"]`); await two.waitForSelector('#mk-fb');
    assert.match(await words(two, '#mk-panel'), /Not there yet, and that's okay\./);
    assert.deepEqual((await kept(uid)).map((k) => [k.id, k.right]), [[Q[0].id, false]]);
    await until(async () => of(await events(uid), 'second_try_answer').length === 1, 'counted once');
    await two.close();
    await page.click('#mk-toggle');
    assert.equal(await state(page), 'wait');
    assert.match(await words(page, '.mk-bar'), /A different question opens tomorrow\. ?Review the lesson part/);
    await axe(page, 'waiting'); await sizes(page, 'wait');
    // Review opens the Case that teaches it.
    await page.click('.mk-bar [data-mk-review]');
    await page.waitForURL(/privacy-security\/#case=6$/);
    await page.waitForSelector('#page-6', { state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => { const r = document.getElementById('page-6').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 15000 });

    await tomorrow(uid); await home(page);
    assert.equal(await state(page), 'again');
    await page.click('.mk-bar [data-mk-try]');
    assert.equal(await words(page, '#mk-sit'), Q[1].situation, 'a different question');
    const no2 = Q[1].choices.findIndex((c) => c.score !== 3);
    await page.click(`[data-mk-pick="${no2}"]`); await page.waitForSelector('#mk-fb');
    assert.match(await words(page, '#mk-panel'), /That's every question we have for this one\. Pick another mission and keep going\./);
    await axe(page, 'no questions left, just answered'); await shot(page, '33-none');
    await tomorrow(uid); await home(page);
    assert.equal(await state(page), 'stuck');
    assert.match(await words(page, '.mk-bar'), /That's every question we have for this one\./);
    assert.equal(await page.locator('.mk-bar [data-mk-try]').count(), 0);
    assert.equal(await page.locator('.mk-bar [data-mk="pick"]').count(), 1, 'another mission');
    await axe(page, 'no questions left'); await sizes(page, 'none-left');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('missed today says tomorrow; a file that will not load, the switch off and tracking off offer nothing', { skip, timeout: 240000 }, async () => {
    const { ctx, page, errors, uid } = await raeHome(WIDE, mission(VERIFY, 1));
    assert.equal(await state(page), 'wait');
    assert.match(await words(page, '.mk-bar'), /0 of 2 lessons\. Not there yet, and that's okay\. A new question opens tomorrow\./);
    await axe(page, 'missed today'); await sizes(page, 'missed-today');
    const nothing = async (why, st) => {
        await D(`users/${uid}`).set(mission(OUT, 4), { merge: true });
        await page.reload(); await ready(page); await closeSave(page);
        assert.equal(await page.locator('[data-mk-try]').count(), 0, why);
        assert.equal(await state(page), st, why);
        await page.click('#mk-toggle');
        for (const v of ['growth', 'cards', 'chart']) { await tab(page, v); assert.equal(await page.locator('[data-mk-try]').count(), 0, `${why}: ${v}`); }
        await page.click('#mk-toggle');
        assert.ok(await page.locator('#sc-home-rows .sc-shelf').count() >= 1, `${why}: Home's rows`);
    };
    await ctx.route('**/data/second-questions.json', (r) => r.fulfill({ status: 500, body: 'no' }));
    await nothing('the file will not load', 'stuck');
    await ctx.unroute('**/data/second-questions.json');
    const config = readFileSync(new URL('../public/js/site-config.js', import.meta.url), 'utf8');
    assert.match(config, /SECOND_TRIES = true/);
    await ctx.route('**/js/site-config.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: config.replace('SECOND_TRIES = true', 'SECOND_TRIES = false') }));
    await nothing('switched off', 'stuck');
    // Off keeps a badge already earned on a second question.
    await D(`users/${uid}/second_tries/${Q[0].id}`).set({ skill: OUT, lesson: 'ddc', choice: rightOf(Q[0]), right: true, at: new Date(Date.now() - 36e5) });
    await page.reload(); await ready(page);
    assert.match(await words(page, '.mk'), /My skills: 5/);
    await D(`users/${uid}/second_tries/${Q[0].id}`).delete();
    await ctx.unroute('**/js/site-config.js*');
    // Tracking off, for the account and then for the browser: not offered, nothing written, nothing sent.
    const before_ = (await events(uid)).length;
    await D(`users/${uid}`).set({ activityOff: true }, { merge: true });
    await page.reload(); await ready(page);
    assert.equal(await page.locator('[data-mk-try]').count(), 0, 'the account is off');
    await D(`users/${uid}`).set({ activityOff: false }, { merge: true });
    await page.evaluate(() => localStorage.setItem('ag_no_activity', '1'));
    await page.reload(); await ready(page);
    assert.equal(await page.locator('[data-mk-try]').count(), 0, 'the browser is off');
    assert.equal(await page.evaluate((o) => import('/js/skill-badges.js').then((m) => m.saveSecondTry(o)).then(() => 'saved', () => 'refused'), { id: Q[0].id, skill: OUT, lesson: 'ddc', choice: 0, right: false }), 'refused');
    await page.waitForTimeout(1500);
    assert.deepEqual([await kept(uid), (await events(uid)).length], [[], before_]);
    assert.deepEqual(errors.filter((e) => !/500|Failed to load/.test(String(e))), []);
    await ctx.close();
});

test('Reports shows the goals in a class with nothing assigned, once it has a student', { skip, timeout: 120000 }, async () => {
    const EMPTY = `MKE${RUN}`, uid = `mkfirst_${RUN}`;
    const T = await teacher('mkt3', [EMPTY], WIDE, { assignedModules: [], assignedGames: [], assignedSims: [] });
    const t = T.page;
    const reports = async () => {
        await t.goto(`${base}/#reports`); await t.reload();
        await t.waitForSelector('#pane-reports .rtabs', { state: 'visible', timeout: 30000 });
        const card = t.locator('#pane-reports .sk-card');
        return await card.count() ? (await card.textContent()).replace(/\s+/g, ' ').trim() : null;
    };
    await t.goto(`${base}/mission-control/`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
    assert.equal(await reports(), null, 'nobody has joined: no card');
    await D(`users/${uid}`).set({ role: 'student', displayName: 'Rae', classroomCode: EMPTY });
    await join(uid, EMPTY, 'Rae K.');
    assert.equal(await reports(), 'SkillsGoals students pickedNo goals picked yet.');
    await D(`users/${uid}`).set({ skillGoal: { skill: OUT, at: new Date() } }, { merge: true });
    assert.match(await reports(), new RegExp(`^SkillsGoals students picked ?${CAT[OUT].studentName} 1 student ?Rae K\\.$`));
    await axe(t, 'Reports with goals and nothing assigned');
    await shot(t, '17-reports-goals-only');
    assert.deepEqual(T.errors, []);
    await T.ctx.close();
});

test('activity tracking off: the goal stays in this browser and nothing is written', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await device(WIDE);
    await ctx.addInitScript(() => { try { localStorage.setItem('ag_no_activity', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/#home`);
    await ready(page);
    const skill = await page.getAttribute('.mk-bar [data-mk-goal]', 'data-mk-goal');
    await page.click('.mk-bar [data-mk-goal]');
    await page.waitForSelector('.mk-bar[data-state="goal"]');
    assert.match(await page.textContent('.mk-bar'), /kept on this device/);
    await shot(page, '17-tracking-off');
    await page.click('#mk-toggle');
    for (const v of ['growth', 'cards', 'chart']) await tab(page, v);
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
