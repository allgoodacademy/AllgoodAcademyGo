// REAL WORLD READY WALK (AA-204, RB3): the three labs and the Challenge, the way a student plays them,
// in headless Chromium against the LOCAL Firebase emulators (the real rules).
//
//   npm run test:rwr-walk
//
// 1. Each lab start to finish: every best answer at 1366x650, every weakest at 1024x768, best again at
//    390x844. The answers, their scores and labVersion 2 are saved; the end screen has its star line; the
//    first screen asks for no picture from a later Case.
// 2. Leaving a lab after Case 3 and coming back lands on Case 4 with the answers kept. A place saved by
//    the first build starts fresh, with no error.
// 3. The Challenge: one topic, then all three (72 of 72), and a run that doesn't pass. A place saved
//    by the first build starts fresh; an old pass keeps its badge.
// 4. Mission Control: a student's new choices, and an old Challenge answer in its old words.
// 5. Keyboard only through a lab, axe on every Case, and the teacher sheet and the paper version
//    (12 Letter pages).
//
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. RWR_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { MODULE_DATA } from '../public/mission-control/module-data.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:rwr-walk)' : false;
const SHOTS = process.env.RWR_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const LABS = ['money-as-a-skill', 'conflict-has-a-winner', 'reading-the-room'];
const lab = (id) => `/jsh/real-world-ready-lab/${id}/`;
const CH = '/educational-games/real-world-ready/';
const CODE = 'RWRWLK';
const TEACHER = { uid: 'rwr_teacher', email: 'rwr-teacher@example.com', password: 'rwr-password-1', name: 'Ms. Lane' };

let srv, base, browser, db, authCore, axeSrc;
before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'rwr-walk');
    db = getFirestore(getApp('rwr-walk'));
    await getAuth(getApp('rwr-walk')).createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, createdAt: new Date(), assignedModules: ['money-as-a-skill', 'rwr-challenge'] });
    axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/);
    assert.match(authCore, /connectFirestoreEmulator\(db/);
    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p === '/') p = '/dashboard/index.html';
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function open(width, height, role = 'student') {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const ok = new Set([EMU, AUTH_EMU, 'www.gstatic.com']);
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) || ok.has(new URL(r.request().url()).host) ? r.continue() : r.abort()));
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    await ctx.addInitScript((r) => { localStorage.setItem('ag_role', r); if (r === 'teacher') localStorage.setItem('ag_account', '1'); localStorage.setItem('aa_jodi_voice', 'read'); }, role);
    const page = await ctx.newPage();
    page.errors = []; page.missing = [];
    page.on('pageerror', (e) => page.errors.push(String(e)));
    page.on('response', (r) => { if (r.status() === 404 && /real-world-ready|\/cast\//.test(r.url())) page.missing.push(r.url()); });
    return page;
}
const shot = (page, name) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}.png`) }) : null);
const U = (uid) => `artifacts/${APP}/users/${uid}`;
const uidOf = (page) => page.evaluate(() => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid);
const progress = async (uid, id) => (await db.doc(`${U(uid)}/module_progress/${id}`).get()).data() || {};
async function until(fn, what) { for (let i = 0; i < 50; i++) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } assert.fail(`timed out: ${what}`); return null; }
// Every answer this student has saved for one game, oldest first.
async function attempts(uid, game) {
    const out = [];
    for (const g of (await db.collection(`${U(uid)}/game_scores`).where('gameName', '==', game).get()).docs) (await g.ref.collection('scenario_attempts').get()).forEach((d) => out.push(d.data()));
    return out;
}
async function axe(page, where) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
    const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(bad, [], `axe on ${where}`);
}
const noSideScroll = async (page, where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${where} scrolls sideways`);

// Plays Case n. `pick` is 'best' or 'weakest' (score 0). A picture's activity comes before its question.
async function playCase(page, n, pick, { keyboard = false } = {}) {
    const press = async (loc) => { if (keyboard) { await loc.focus(); await page.keyboard.press('Enter'); } else await loc.click(); };
    const sec = page.locator(`#page-${n}`);
    await sec.waitFor({ state: 'visible' });
    for (let i = 0; i < 8 && !(await sec.locator('[data-q]').isVisible()); i++) {
        const todo = sec.locator('[data-rev]:not(.on), .desk:not(.on), [data-day]').first();
        await press(todo);
    }
    const v = await page.evaluate(([k, want]) => { const c = COMMIT[`c${k}`]; return k === 1 ? 'yep' : Object.keys(c).find((x) => c[x][1] === (want === 'best' ? 3 : 0)); }, [n, pick]);   // eslint-disable-line no-undef
    await press(sec.locator(`[data-v="${v}"]`));
    await sec.locator('.next:not([hidden]) button').waitFor();
    return v;
}
const next = (page, n) => page.locator(`#page-${n} .next button`).click();

const RUNS = [[1366, 650, 'best'], [1024, 768, 'weakest'], [390, 844, 'best']];
for (const id of LABS) {
    for (const [w, h, pick] of RUNS) {
        test(`${id}: start to finish, ${pick} answers (${w}x${h})`, { skip, timeout: 120000 }, async () => {
            const page = await open(w, h);
            await page.goto(base + lab(id));
            const uid = await until(() => uidOf(page), 'signed in');
            const later = await page.evaluate(() => { const src = (s) => [...document.querySelectorAll(s)].map((i) => i.src); const first = new Set(src('#page-1 img')); return src('.case:not(#page-1) img').filter((s) => /real-world-ready/.test(s) && !first.has(s)); });
            assert.ok(later.length > 3);
            // Asked for only after the first screen has finished loading.
            const early = await page.evaluate(() => { const at = performance.getEntriesByType('navigation')[0].loadEventStart; return performance.getEntriesByType('resource').filter((e) => e.startTime < at).map((e) => e.name); });
            assert.ok(early.length > 5);
            assert.deepEqual(early.filter((u) => later.includes(u)), [], 'the first Case never waits on a later picture');
            for (let n = 1; n <= 6; n++) {
                await playCase(page, n, pick);
                await noSideScroll(page, `Case ${n}`);
                await axe(page, `${id} Case ${n}`);
                if (SHOTS) { await page.locator(`#page-${n}`).screenshot({ path: join(SHOTS, `${id}-${w}-case${n}.png`) }); }
                await next(page, n);
            }
            await page.locator('#page-7').waitFor({ state: 'visible' });
            assert.match(await page.textContent('#header-page-indicator'), /7 \/ 7/);
            await axe(page, `${id} Case 7`); await noSideScroll(page, 'Case 7');
            if (SHOTS) await page.locator('#page-7').screenshot({ path: join(SHOTS, `${id}-${w}-case7.png`) });
            // Every picture on the page arrived.
            await page.evaluate(() => document.querySelectorAll('#lab img').forEach((i) => { i.loading = 'eager'; }));
            await until(() => page.evaluate(() => [...document.querySelectorAll('#lab img')].every((i) => i.complete && i.naturalWidth > 0)), 'every picture loads');
            const name = MODULE_DATA[id].name;
            const rows = await until(async () => { const a = await attempts(uid, name); return a.length === 6 && a; }, 'six answers saved');
            assert.ok(rows.every((r) => r.labVersion === 2), 'every answer says labVersion 2');
            assert.deepEqual(rows.filter((r) => r.scenarioIndex > 0).map((r) => r.score), Array(5).fill(pick === 'best' ? 3 : 0));
            await until(async () => (await db.collection(`${U(uid)}/game_scores`).where('completed', '==', true).get()).size === 1, 'one finished record');
            assert.deepEqual([page.errors, page.missing], [[], []]);
            await page.context().close();
        });
    }
}

for (const id of LABS) test(`${id}: leave halfway and come back; a first-build place starts fresh`, { skip, timeout: 120000 }, async () => {
    const page = await open(1366, 650);
    await page.goto(base + lab(id));
    const uid = await until(() => uidOf(page), 'signed in');
    const picked = [];
    for (let n = 1; n <= 3; n++) { picked.push(await playCase(page, n, n === 2 ? 'weakest' : 'best')); await next(page, n); }
    await until(async () => (await progress(uid, id)).highestUnlocked === 3, 'the place is saved');
    await page.goto(base + lab(id));
    await until(async () => /4 \/ 7/.test(await page.textContent('#header-page-indicator')), 'back at Case 4');
    for (let n = 1; n <= 3; n++) await page.locator(`#page-${n} [data-v="${picked[n - 1]}"][aria-pressed="true"]`).waitFor({ state: 'visible' });
    assert.equal(await page.isVisible('#page-5'), false);
    await until(() => page.evaluate(() => { const r = document.querySelector('#page-4 h2').getBoundingClientRect(); return r.top > 0 && r.top < 400; }), 'the page is at Case 4');
    // What the first build saved: a page number and no version.
    await db.doc(`${U(uid)}/module_progress/${id}`).set({ highestUnlocked: 4, pageCompletion: { 0: true, 1: true, 2: true, 3: true }, lastUpdated: new Date() });
    await page.goto(base + lab(id));
    await until(() => uidOf(page), 'signed in again'); await page.waitForTimeout(1500);
    assert.match(await page.textContent('#header-page-indicator'), /1 \/ 7/, 'an old place starts fresh');
    await playCase(page, 1, 'best'); await next(page, 1);
    await until(async () => { const p = await progress(uid, id); return p.v === 2 && p.highestUnlocked === 1; }, 'and the new place replaces it');
    assert.deepEqual(page.errors, []);
    await page.context().close();
});

const card = (page, name) => page.locator(`#tcards .tcard:has-text("${name}")`);
const screen = (page) => page.evaluate(() => document.querySelector('.screen.on').id);
async function play(page, count, score) {
    for (let i = 0; i < count; i++) {
        assert.equal(await screen(page), 's-scen', `situation ${i + 1}`);
        const ci = await page.evaluate((s) => scen(viewing).choices.findIndex((c) => c.score === s), score);   // eslint-disable-line no-undef
        await page.click(`#choices button.choice[data-ci="${ci}"]`);
        await page.waitForSelector('#nextbtn:not([hidden])');
        await page.click('#nextbtn');
    }
}
for (const [w, h] of [[1366, 650], [1024, 768], [390, 844]]) {
    test(`the Challenge: one topic, then all three, 72 of 72 (${w}x${h})`, { skip, timeout: 180000 }, async () => {
        const page = await open(w, h);
        await page.goto(base + CH);
        await page.waitForSelector('#s-start.on .tcard');
        await axe(page, 'the start screen'); await noSideScroll(page, 'the start screen'); await shot(page, `challenge-${w}-start`);
        const uid = await until(() => uidOf(page), 'signed in');
        await card(page, 'Conflict Has a Winner').click();
        await axe(page, 'a situation'); await noSideScroll(page, 'a situation'); await shot(page, `challenge-${w}-situation`);
        await play(page, 8, 3);
        assert.equal(await screen(page), 's-check');
        assert.match(await page.innerText('#s-check'), /Conflict Has a Winner: done/);
        await shot(page, `challenge-${w}-topic`);
        await until(async () => Object.keys((await progress(uid, 'rwr-challenge')).answeredScenarioScores || {}).length === 8, 'eight answers saved');
        await page.goto(base + CH);
        await until(() => page.isVisible('#startbtn'), 'the main button for a returning student');
        assert.match(await card(page, 'Conflict Has a Winner').innerText(), /Done/);
        await page.click('#menu-toggle');
        const menu = (await page.innerText('#topic-list')).replace(/\s+/g, ' ');
        assert.match(menu, /Money as a Skill 0 of 8/, 'the menu counts 8 situations a topic');
        assert.match(menu, /Conflict Has a Winner Done/);
        await shot(page, `challenge-${w}-menu`);
        await page.keyboard.press('Escape');
        await card(page, 'Money as a Skill').click(); await play(page, 8, 3);
        await page.click('#keepbtn'); await play(page, 8, 3);
        assert.equal(await screen(page), 's-res');
        assert.match(await page.textContent('#resscore'), /72 of 72/);
        await axe(page, 'the result'); await noSideScroll(page, 'the result'); await shot(page, `challenge-${w}-result`);
        const won = await until(async () => { const s = await db.collection(`${U(uid)}/game_scores`).where('completed', '==', true).get(); return s.size === 1 && s.docs[0].data(); }, 'one finished record');
        assert.equal(won.finalScore, 72); assert.equal(won.challengeVersion, 'rw-v2'); assert.equal(won.gameName, 'Real World Ready Challenge');
        assert.ok((await attempts(uid, 'Real World Ready Challenge')).every((r) => r.labVersion === 2 && r.challengeVersion === 'rw-v2'));
        assert.equal((await db.doc(`${U(uid)}/module_progress/digital-decisions`).get()).exists, false, 'nothing is written to the Digital Decisions Challenge');
        assert.deepEqual([page.errors, page.missing], [[], []]);
        await page.context().close();
    });
}
// The path that earns the most badges at once: every best answer in the labs, then in the Challenge.
test('all three labs, then the Challenge: every badge earned stays inside the finish card (390x844)', { skip, timeout: 180000 }, async () => {
    const page = await open(390, 844);
    for (const id of LABS) {
        await page.goto(base + lab(id));
        const uid = await until(() => uidOf(page), 'signed in');
        for (let n = 1; n <= 6; n++) { await playCase(page, n, 'best'); await next(page, n); }
        await until(async () => (await progress(uid, id)).highestUnlocked === 6, `${id} is saved`);
    }
    await page.goto(base + CH);
    await page.waitForSelector('#s-start.on .tcard');
    await card(page, 'Money as a Skill').click(); await play(page, 8, 3);
    await page.click('#keepbtn'); await play(page, 8, 3);
    await page.click('#keepbtn'); await play(page, 8, 3);
    await page.waitForSelector('.sf-card .sf-badges .sb-badge', { timeout: 20000 });
    const out = await page.evaluate(() => {
        const box = document.querySelector('.sf-card').getBoundingClientRect(), badges = [...document.querySelectorAll('.sf-card .sf-badges .sb-badge')];
        return { n: badges.length, outside: badges.filter((b) => { const r = b.getBoundingClientRect(); return r.left < box.left || r.right > box.right; }).length };
    });
    assert.ok(out.n > 6, `many badges at once (${out.n})`);
    assert.equal(out.outside, 0, 'no badge spills out of the card');
    await noSideScroll(page, 'the finish card');
    await page.locator('.sf-card').scrollIntoViewIfNeeded(); await shot(page, 'badges-390');
    await page.context().close();
});

test('the Challenge: an old half-finished place starts fresh, and a run of okay answers does not pass', { skip, timeout: 120000 }, async () => {
    const page = await open(1366, 650);
    await page.goto(base + CH);
    const uid = await until(() => uidOf(page), 'signed in');
    await db.doc(`${U(uid)}/module_progress/rwr-challenge`).set({ answeredScenarioScores: { 1: 3, 2: 3, 3: 3, 9: 1 }, totalChallengeScore: 10, lastUpdated: new Date() });
    await page.goto(base + CH);
    await until(() => uidOf(page), 'signed in again'); await page.waitForTimeout(1500);
    assert.equal(await page.isVisible('#startbtn'), false, 'a new student\'s start screen');
    await card(page, 'Money as a Skill').click();
    await play(page, 8, 1);
    assert.equal(Object.keys((await progress(uid, 'rwr-challenge')).answeredScenarioScores).length, 8, 'the old answers are gone from the place');
    await page.click('#keepbtn'); await play(page, 8, 1);
    await page.click('#keepbtn'); await play(page, 8, 1);
    assert.match(await page.textContent('#resscore'), /24 of 72/);
    assert.doesNotMatch(await page.innerText('#s-res'), /passed/i);
    await shot(page, 'challenge-1366-not-passed');
    assert.deepEqual(page.errors, []);
    await page.context().close();
});

test('Mission Control: new lab choices, and an old Challenge answer in its old words', { skip, timeout: 120000 }, async () => {
    const s = await open(1366, 650);
    await s.goto(`${base}/join/?c=${CODE}`);
    await s.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    const isNew = s.locator('#ask [data-ans="new"]');
    try { await isNew.waitFor({ state: 'visible', timeout: 5000 }); await isNew.click(); } catch { /* not asked */ }
    await s.fill('#nickname', 'Priya'); await s.click('#join-btn');
    await s.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
    await s.goto(base + lab('money-as-a-skill'));
    const uid = await until(() => uidOf(s), 'signed in');
    for (let n = 1; n <= 6; n++) { await playCase(s, n, 'best'); await next(s, n); }
    await until(async () => (await attempts(uid, 'Money as a Skill')).length === 6, 'the lab is saved');
    // One answer the first Challenge saved: no labVersion.
    const t0 = new Date(Date.now() - 3 * 86400000), old = { scenarioIndex: 1, choiceIndex: 1, score: 3, timestamp: t0 };
    const gs = db.doc(`${U(uid)}/game_scores/rwr_old`);
    await gs.set({ gameName: 'Real World Ready Challenge', finalScore: 66, completed: true, lastUpdated: t0 });
    await gs.collection('scenario_attempts').doc('scenario_1').set(old);
    await db.doc(`artifacts/${APP}/events/rwr_old_1`).set({ uid, role: 'student', isGuest: true, module: 'rwr-challenge', gameName: 'Real World Ready Challenge', stream: 'core', sessionId: 'rwr_old', event: 'choice', step: null, meta: { scenarioIndex: 1, choiceIndex: 1, score: 3 }, ts: t0, clientTs: +t0 });

    const t = await open(1366, 768, 'teacher');
    await t.goto(`${base}/mission-control/`);
    await t.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await t.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await t.goto(`${base}/#reports`);
    await t.locator('[data-rtab="challenges"]').click({ timeout: 20000 });
    await t.click('#rpanel [data-drill="rwr-challenge"]');
    await t.locator('.rtable button:has-text("Priya")').click();
    const drawer = t.locator('#drawer');
    for (const name of ['Money as a Skill', 'Real World Ready Challenge']) await drawer.locator(`summary:has-text("${name}")`).first().click();
    const text = (await drawer.innerText()).replace(/\s+/g, ' ');
    assert.ok(text.includes(MODULE_DATA['money-as-a-skill'].steps[1].choices[1].text), 'the words Priya picked in the lab');
    assert.ok(text.includes(MODULE_DATA['rwr-challenge'].versions[1].steps[0].choices[1].text), 'the old answer in its old words');
    assert.ok(!text.includes(MODULE_DATA['rwr-challenge'].steps[0].choices[1].text), 'and never the new option at that index');
    await shot(t, 'mission-control-student');
    // The guide tile links to the paper version.
    await t.goto(`${base}/#guides`);
    await t.reload();
    const link = t.locator('#pane-guides a[href="/for-teachers/real-world-ready-paper/"]');
    await link.waitFor({ state: 'visible', timeout: 15000 });
    await link.scrollIntoViewIfNeeded(); await shot(t, 'mission-control-guide-tile');
    assert.deepEqual([...s.errors, ...t.errors], []);
    await s.context().close(); await t.context().close();
});

test('a lab by keyboard only', { skip, timeout: 120000 }, async () => {
    for (const id of LABS) {
        const page = await open(1366, 650);
        await page.goto(base + lab(id));
        await until(() => uidOf(page), 'signed in');
        for (let n = 1; n <= 6; n++) {
            await playCase(page, n, 'best', { keyboard: true });
            await page.locator(`#page-${n} .next button`).focus(); await page.keyboard.press('Enter');
            await until(() => page.evaluate((id2) => !!document.activeElement.closest(`#${id2}`), `page-${n + 1}`), `focus moves to Case ${n + 1}`);
        }
        assert.deepEqual(page.errors, []);
        await page.context().close();
    }
});

test('the teacher sheet and the paper version, linked from /for-teachers/; the paper prints 12 Letter pages', { skip, timeout: 120000 }, async () => {
    for (const [w, h] of [[1366, 650], [390, 844]]) {
        const page = await open(w, h);
        await page.goto(`${base}/for-teachers/`);
        for (const p of ['teacher-sheet', 'paper']) assert.equal(await page.locator(`.sheet a[href="/for-teachers/real-world-ready-${p}/"]`).count(), 1, p);
        await page.locator('.sheet a[href="/for-teachers/real-world-ready-paper/"]').scrollIntoViewIfNeeded();
        await noSideScroll(page, '/for-teachers/'); await shot(page, `for-teachers-${w}`);
        for (const p of ['teacher-sheet', 'paper']) {
            await page.goto(`${base}/for-teachers/real-world-ready-${p}/`);
            await axe(page, p); await noSideScroll(page, p); await shot(page, `${p}-${w}`);
        }
        if (w > 1000) {
            assert.equal(await page.locator('.pg').count(), 12);
            await page.emulateMedia({ media: 'print' });
            assert.deepEqual(await page.$$eval('.pg', (els) => els.map((e, i) => (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 ? i + 1 : 0)).filter(Boolean)), [], 'nothing is cut off');
            const pdf = (await page.pdf({ preferCSSPageSize: true, ...(SHOTS ? { path: join(SHOTS, 'paper.pdf') } : {}) })).toString('latin1');
            assert.equal((pdf.match(/\/Type\s*\/Page\b/g) || []).length, 12);
            assert.ok([...pdf.matchAll(/\/MediaBox\s*\[([^\]]*)\]/g)].every((m) => m[1].trim().split(/\s+/).map(Number).join() === '0,0,612,792'), 'US Letter');
        }
        assert.deepEqual(page.errors, []);
        await page.context().close();
    }
});
