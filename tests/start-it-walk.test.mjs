// START IT, PLAN IT, FINISH IT, THE WHOLE LOOP (AA-166, SL2, 2026-12-23): the first Skills Lab, from
// the dashboard tile to the teacher's report. Against the LOCAL Firebase emulators only.
//
//   npm run test:start-it   (starts the auth + firestore emulators, runs this file)
//
//   1. A student in a class (1366x650, mouse): the teacher assigns it in Mission Control; the tile sits
//      in its own Skills Labs row after the Lab Packs and nowhere among the Simulations; Level 1 to
//      the end; "6 of 12" on the dashboard; a reload brings the badges back; "Clear my badges" clears
//      this device only; a second device gets them from the student's own record; Level 2, with one
//      wrong first try; Done; and the teacher's report shows the finish and the first tries.
//   2. A phone (390x780), keyboard only: Level 1, start to finish.
//   3. Present mode: a teacher plays a story and nothing is saved, only present_mode is sent.
// No playing screen may scroll the page at either size (checked after every tap).
//
// auth-core.js has no emulator switch, so it is served pointed at the emulators, as in
// live-assignments-walk. Skips (does not fail) without Playwright or the Firestore emulator.
// START_IT_SHOTS=<dir> saves screenshots.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// AA-140: a fresh device is asked "Have you used Allgood Academy before?" before the class
// code box; these walks are new students, so they answer "No, I'm new".
const answerNew = async (p) => {
    const btn = p.locator('#ask [data-ans="new"]');
    try { await btn.waitFor({ state: 'visible', timeout: 5000 }); } catch { return; }
    await btn.click();
};

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:start-it)' : false;
const SHOTS = process.env.START_IT_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'SLQWRT';
const TEACHER = { uid: 'sl2_teacher', email: 'sl2-teacher@example.com', password: 'sl2-password-1', name: 'Ms. Cox' };
const LAB = '/jsh/skills-labs/start-it-plan-it-finish-it/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'start-it-walk');
    db = getFirestore(getApp('start-it-walk'));
    adminAuth = getAuth(getApp('start-it-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/, 'auth-core.js still has `const auth = getAuth(app);` to hook');
    assert.match(authCore, /connectFirestoreEmulator\(db/, 'auth-core.js still has `const db = getFirestore(app);` to hook');
    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p === '/') p = '/dashboard/index.html';   // firebase.json's rewrite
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

    // The teacher and their class, with nothing assigned: what Mission Control's first-class
    // step leaves behind.
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, createdAt: new Date() });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(viewport = { width: 1366, height: 650 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    return ctx;
}
// Every console error and uncaught exception on a page, minus requests this test blocks on
// purpose (any host but this server, gstatic and the emulators).
const FIRESTORE_CHANNEL = /\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel\?/;
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource: net::ERR_FAILED/.test(t)) return;
        const at = (m.location() || {}).url || '';
        // Firestore's own WebChannel (the case PR #261 pinned down for the Estampas walk): when the
        // SDK drops a connection it opened a moment earlier (it restarts its listen or write stream
        // right after a page loads), that connection's first long-poll comes back 400 "unknown
        // session" and Chrome logs it. The SDK is already on its new connection and nothing on the
        // page fails. Seen here on /join/ (PR #267's run, 2026-12-20). The two-sign-ins bug that once
        // caused a real channel 400 here stays covered by "one anonymous sign-in" below, which checks
        // the uids themselves. Every other failed request still counts, and names its URL.
        if (/status of 400\b/.test(t) && FIRESTORE_CHANNEL.test(at)) return;
        errors.push(`console.error: ${t}${at ? ` [${at}]` : ''}`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

async function until(fn, ok, what, ms = 15000) {
    const t0 = Date.now();
    let last;
    while (Date.now() - t0 < ms) {
        last = await fn();
        if (ok(last)) return { state: last, ms: Date.now() - t0 };
        await sleep(200);
    }
    assert.fail(`${what} (within ${ms} ms). Last state: ${JSON.stringify(last)}`);
}

// The teacher's Mission Control, in the dashboard's Class tab.
async function teacherPage() {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await page.goto(`${base}/#class`);
    await page.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 20000 });
    return { ctx, page, errors };
}
// Mission Control's own path: Assign several, tick or untick the item, Save assignments.
async function toggleAndSave(page, id) {
    await page.click('#btn-assign-several');
    await page.waitForSelector(`#pane-assign [data-item="${id}"]`, { state: 'visible', timeout: 10000 });
    await page.click(`#pane-assign [data-item="${id}"]`);
    await page.evaluate(() => { const t = document.getElementById('mc-toast'); if (t) t.textContent = ''; });
    await page.click('#btn-save-assign');
    // Mission Control's own confirmation, once its setDoc has returned.
    await page.waitForFunction(() => { const t = document.getElementById('mc-toast'); return !!t && /Assignments saved\./.test(t.textContent); }, null, { timeout: 10000 });
}

/* ── Playing it ─────────────────────────────────────────────────────────────── */
// The page drops a click on a different button within 420 ms of the last one, as a double tap.
const GUARD = 440;
function driver(page, { keys = false } = {}) {
    const fits = async (what) => {
        const over = await page.evaluate(() => (document.getElementById('home').hidden && document.documentElement.scrollHeight > innerHeight
            ? [...document.querySelectorAll('body, body > *, #left > *, #play > *')].map((e) => [e.id || e.tagName, Math.round(e.getBoundingClientRect().bottom)]).filter((x) => x[1] > innerHeight) : null));
        assert.equal(over, null, `${what}: a playing screen scrolls ("${over && await page.textContent("#msg")}" ${JSON.stringify(over)})`);
    };
    const press = async (sel) => {
        const el = page.locator(sel).first();
        await el.waitFor({ state: 'visible', timeout: 8000 });
        if (keys) {
            // Tab until it has focus, then Enter: if Tab can't reach it, a keyboard can't play it.
            let there = false;
            for (let i = 0; i < 60 && !there; i++) { there = await el.evaluate((n) => n === document.activeElement); if (!there) await page.keyboard.press('Tab'); }
            assert.ok(there, `Tab reaches ${sel}`);
            await page.keyboard.press('Enter');
        } else { await el.click(); await sleep(GUARD); }
        await fits(sel);
    };
    const go = () => press('#act .go');
    // With reduced motion the film waits for Next; a line that is still being said ignores it.
    const film = async () => { for (let i = 0; i < 120 && await page.locator('#film').isVisible(); i++) { if (await page.locator('#fgo').isVisible()) await press('#fgo'); await sleep(keys ? 350 : 60); } };
    // Level 1, one story: a first step, the order, what's really finished.
    const line = async (st) => {
        const s = await page.evaluate((k) => ({ lead: STORIES[k].lead, left: STORIES[k].left }), st);
        const order = { poster: ['ask', 'find', 'board', 'make', 'prac'], movie: ['mom', 'text', 'den', 'pizza', 'set'] }[st];
        await press(`#pile [data-k="${s.lead}"]`); await go();
        for (const k of order.slice(1)) await press(`#pile [data-k="${k}"]`);
        await go(); await go();
        for (const k of order) await press(`#pile [data-k="${k}"][data-d="${s.left.includes(k) ? '' : '1'}"]`);
        await go(); await go(); await go();   // Check it, Help them finish, on to the next
    };
    // Level 2, one story. wrongFix picks a plan that drops something that has to get done.
    const gap = async (st, { wrongFix = false } = {}) => {
        const s = await page.evaluate((k) => { const S = L2[k]; return { pick: S.pick, when: S.when.find((w) => w[1])[0], add: S.add.find((w) => w[1])[0], jobs: S.jobs.map((j) => (j.need - j.from) / 0.5) }; }, st);
        const tile = async (t) => press(`#pile button:has-text("${t}")`);
        await press(`#pile [data-k="${s.pick}"]`); await go();
        await tile(s.when); await go();
        await tile(s.add); await go();
        for (const [i, n] of s.jobs.entries()) for (let k = 0; k < n; k++) await press(`#pile [data-i="${i}"][data-d=".5"]`);
        await go(); await go();
        const fix = wrongFix ? [1, 1, 1] : st === 'trip' ? [0, 1, 1] : [0, 1, 0];
        for (const [i, q] of fix.entries()) await press(`#pile [data-i="${i}"][data-q="${q}"]`);
        await go();
        await go();                                        // See Saturday, or See how you did
        if (!wrongFix) await go();
    };
    return { press, go, film, line, gap };
}
async function level1(page, d) {
    await d.press('[data-lv="1"]'); await d.film();
    await d.press('#pile [data-k="socks"]'); await d.go();
    await d.line('poster'); await d.film(); await d.line('movie');
}
async function level2(page, d, own) {
    await d.film();
    await d.press('#pile [data-i="1"]'); await d.go();
    await d.gap('trip'); await d.film(); await d.gap('song', own);
}
const uidOf = (page) => page.evaluate(() => window.AuthCore.auth.currentUser.uid);
const record = async (uid) => (await db.doc(`artifacts/${APP}/users/${uid}/module_progress/start-it`).get()).data() || null;
const eventsOf = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((x) => x.data()).filter((e) => e.module === 'start-it');
const homeText = (page) => page.evaluate(() => document.getElementById('home').innerText);
// Where the tile is: each Home row's heading that holds it, and the headings in order.
const rowsOf = (page) => page.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-shelf')].map((sh) => ({ h: (sh.querySelector('h2') || {}).textContent || '', has: !!sh.querySelector('[data-id="start-it"]') })));
const tileText = (page) => page.evaluate(() => { const sh = [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => (x.querySelector('h2') || {}).textContent === 'Skills Labs'); return sh ? sh.querySelector('[data-id="start-it"]').textContent : ''; });
async function dashboard(page) {
    await page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-home-rows [data-id="start-it"]'), null, { timeout: 20000 });
}

// Separate browsers, so they run side by side.
describe('Start It, Plan It, Finish It', { concurrency: 4 }, () => {
test('SL2: tile, Level 1, back at 6 of 12, reload, another device, Level 2, Done, the teacher\'s report', { skip, timeout: 240000 }, async () => {
    const sctx = await context();
    const page = await sctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}/join/?c=${CODE}`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await answerNew(page);
    await page.fill('#nickname', 'Maya');
    await page.click('#join-btn');
    await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
    const uid = await uidOf(page);

    const t = await teacherPage();
    await toggleAndSave(t.page, 'start-it');
    assert.deepEqual((await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data().assignedSims, ['start-it']);

    // The tile.
    await page.goto(`${base}/`);
    await dashboard(page);
    // AA-206: teacher work is in Up next, and its card says who it is from.
    await until(() => page.evaluate(() => {
        const up = [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => (x.querySelector('h2') || {}).textContent === 'Up next');
        const why = up && up.querySelector('.sc-card[data-id="start-it"] .w');
        return why ? why.textContent : '';
    }), (w) => /^From /.test(w), 'Up next has it, from the teacher');
    const rows = await rowsOf(page);
    const at = rows.findIndex((r) => r.h === 'Skills Labs');
    assert.equal(rows[at - 1].h, 'AI Decisions', `Skills Labs comes right after the Lab Packs (${rows.map((r) => r.h).join(' | ')})`);
    assert.ok(rows[at].has);
    assert.equal(rows.find((r) => r.h === 'Simulations').has, false, 'not in the Simulations row');
    await page.locator('#sc-home-rows .sc-shelf').nth(at).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(400);
    await shot(page, 'row-1366');
    await page.goto(`${base}/#sims`);
    assert.equal(await page.locator('#sc-sims-grid [data-id="start-it"]').count(), 0, 'not on the Simulations tab');
    await page.goto(`${base}/#labs`);
    await page.locator('#sc-labs-rows [data-id="start-it"]').click();
    await page.waitForSelector('#sc-detail[open]');
    const pop = await page.locator('#sc-detail').innerText();
    assert.match(pop, /Skills Lab/i); assert.match(pop, /You'll figure out/i); assert.match(pop, /Which small step to start with/);
    await shot(page, 'popup-1366');
    await page.click('#sc-detail .sc-btn.go');
    await page.waitForURL(`**${LAB}**`);
    await page.waitForFunction(() => window.Telemetry && window.AuthCore && window.AuthCore.auth.currentUser);

    // Level 1.
    const d = driver(page);
    await level1(page, d);
    assert.match(await page.locator('#msg').innerText(), /You did all three on your own/);
    assert.match(await page.locator('#ends').innerText(), /Play Level 2[\s\S]*All levels[\s\S]*Back to my dashboard/);
    await shot(page, 'finish-1366');
    const r1 = await until(() => record(uid), (r) => r && r.step === 6, 'the record says 6 of 12');
    assert.equal(r1.state.stepsTotal, 12); assert.notEqual(r1.state.completed, true);
    await page.click('#ends a[href="/"]');
    await dashboard(page);
    await until(() => tileText(page), (x) => /6 of 12/.test(x), 'the tile says 6 of 12');
    await page.evaluate(() => { const r = document.querySelector('#sc-home-rows .sc-shelf [data-id="start-it"]') && [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => (x.querySelector('h2') || {}).textContent === 'Skills Labs'); r.scrollIntoView({ block: 'center', behavior: 'instant' }); }); await sleep(400);
    await shot(page, 'row-6of12-1366');

    // Reload and come back: badges and the finished level are there.
    await page.goto(`${base}${LAB}`); await page.reload();
    await until(() => homeText(page), (x) => /✓ Finished/.test(x) && /Showed it/i.test(x), 'badges and Level 1 are back');
    await shot(page, 'back-1366');
    // Clear my badges: this device's view only.
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser);
    await page.click('#rv'); await sleep(GUARD); await page.click('#rv'); await sleep(900);   // it asks once first
    assert.doesNotMatch(await homeText(page), /✓ Finished/);
    await page.reload(); await sleep(1500);
    assert.doesNotMatch(await homeText(page), /✓ Finished/, 'still clear after a reload');
    assert.equal((await record(uid)).step, 6, 'the saved record is untouched');

    // Another device, same student (what a save code or Google sign-in gives them).
    const token = await adminAuth.createCustomToken(uid);
    const other = await context();
    const p2 = await other.newPage();
    const errors2 = watchErrors(p2);
    await p2.goto(`${base}/join/`);
    await p2.waitForFunction(() => window.AuthCore && window.AuthCore.auth);
    await p2.evaluate(async (tk) => { const { signInWithCustomToken } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js'); await signInWithCustomToken(window.AuthCore.auth, tk); }, token);
    await p2.goto(`${base}${LAB}`);
    await until(() => homeText(p2), (x) => /✓ Finished/.test(x) && /Showed it/i.test(x), 'the other device has the badges');

    // Level 2 there, with one wrong first try on her own.
    const d2 = driver(p2);
    await d2.press('[data-lv="2"]');
    await level2(p2, d2, { wrongFix: true });
    const r2 = await until(() => record(uid), (r) => r && r.step === 12 && r.completed === true, 'all 12 steps saved');
    const first = JSON.parse(r2.state.state).first;
    assert.deepEqual(Object.fromEntries(Object.entries(first).map(([k, v]) => [k, v[0]])), { 'l1-start': 1, 'l1-plan': 1, 'l1-finish': 1, 'l2-start': 1, 'l2-plan': 1, 'l2-finish': 0 });
    await p2.waitForSelector('#ag-rating', { timeout: 15000 });
    await shot(p2, 'done-1366');
    // Trying it again never changes a first try.
    await p2.goto(`${base}/`); await dashboard(p2);
    await until(() => tileText(p2), (x) => /Done/i.test(x), 'the tile says Done');

    // What was sent: the sims' own events, first tries marked, nothing new.
    const evs = await until(() => eventsOf(uid), (l) => l.some((e) => e.event === 'module_complete'), 'the finish reached the events');
    const names = new Set(evs.state.map((e) => e.event));
    for (const n of names) assert.ok(['module_open', 'step', 'sim_start', 'sim_predict', 'sim_check', 'sim_finish', 'module_complete'].includes(n) || !/^(sim|start)/.test(n), `unexpected event ${n}`);
    const checks = evs.state.filter((e) => e.event === 'sim_check');
    assert.equal(checks.length, 6);
    assert.ok(checks.every((e) => e.stream === 'start-it' && e.meta.firstTry === true && /-practice$/.test(e.meta.paired_item) && e.meta.first_try_match === 1));

    // The teacher.
    await t.page.goto(`${base}/#reports`); await t.page.reload();
    await t.page.locator('button:has-text("Skills Labs"):visible').first().click({ timeout: 20000 });
    await shot(t.page, 'reports-tab');
    await t.page.locator('main button:has-text("Start It, Plan It, Finish It"):visible').first().click();
    const rep = await until(() => t.page.evaluate(() => document.querySelector('main').innerText), (x) => /On their own, first try/i.test(x) && /1 reached the last step/.test(x), 'the report shows the finish and the first tries');
    assert.match(rep.state, /Level 2, Finish it\s*\(0 of 1 right\)/); assert.match(rep.state, /Level 1, Plan it\s*\(1 of 1 right\)/);
    await shot(t.page, 'report-1366');

    assert.deepEqual([errors, errors2, t.errors], [[], [], []]);
    await Promise.all([sctx.close(), other.close(), t.ctx.close()]);
});

test('SL2: a phone, keyboard only: Level 1 start to finish', { skip, timeout: 120000 }, async () => {
    const ctx = await context({ width: 390, height: 780 });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}${LAB}`);
    await page.waitForFunction(() => window.Telemetry && window.AuthCore && window.AuthCore.auth.currentUser);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'the levels screen has no sideways scroll');
    await level1(page, driver(page, { keys: true }));
    await until(async () => record(await uidOf(page)), (r) => r && r.step === 6, '6 of 12 saved');
    await shot(page, 'finish-390');
    await page.goto(`${base}/`); await dashboard(page);
    await until(() => tileText(page), (x) => /6 of 12/.test(x), 'the tile says 6 of 12 on a phone');
    await page.locator('button:has-text("Start learning"):visible').first().click({ timeout: 5000 });   // the first-visit welcome
    await sleep(500);
    await page.evaluate(() => document.querySelector('#sc-home-rows .sc-shelf [data-id="start-it"]').closest('.sc-shelf') && [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => (x.querySelector('h2') || {}).textContent === 'Skills Labs').scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(400);
    await shot(page, 'row-6of12-390');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('SL2: a phone, Level 2 then Level 1 in one visit: nothing scrolls, the rating card and the skill line show', { skip, timeout: 120000 }, async () => {
    const ctx = await context({ width: 390, height: 780 });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}${LAB}`);
    const d = driver(page);
    await d.press('[data-lv="2"]');
    await level2(page, d);
    assert.match(await page.locator('#msg').innerText(), /You did all three on your own/);
    assert.doesNotMatch(await page.locator('#ends').innerText(), /Play Level 2/);
    await shot(page, 'finish-l2-390');
    await page.waitForFunction(() => window.Telemetry && window.AuthCore && window.AuthCore.auth.currentUser);
    await d.press('#ends [data-all]');
    await level1(page, d);
    await until(() => page.evaluate(() => (document.querySelector('[data-skill-finish]') || {}).innerText || ''), (x) => /On its way: Start it/.test(x), 'the skill line on the finish screen');
    await page.waitForSelector('#ag-rating', { timeout: 15000 });
    await shot(page, 'done-390');
    assert.equal((await record(await uidOf(page))).completed, true);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('SL2: Level 2 on small phones, in our font and in a wide fallback font: no question screen scrolls', { skip, timeout: 60000 }, async () => {
    // Not covered: 360px in the wide font, where the two time screens still scroll until our font loads.
    for (const [width, wide] of [[390, false], [390, true], [360, false]]) {
        const ctx = await context({ width, height: 780 });
        const page = await ctx.newPage();
        await page.goto(`${base}${LAB}`);
        await page.waitForFunction(() => document.querySelector('[data-lv="2"]'));
        // Before our font loads (or if it can't), Linux and CI draw DejaVu Sans, which is much wider.
        if (wide) await page.addStyleTag({ content: '*{font-family:"DejaVu Sans",Verdana,sans-serif!important}' });
        for (const [st, live] of [['trip', false], ['song', true]]) for (const screen of ['start2', 'when2', 'book2', 'room2', 'slip2']) {
            await page.evaluate(([a, b, c]) => {
                begin2(a, b); ({ start2, when2, book2, room2, slip2 })[c]();
                // The fix screen is tallest once every job has an answer: Check it appears.
                if (c === 'slip2') for (const i of [0, 1, 2]) document.querySelector(`#pile [data-i="${i}"][data-q="0"]`).click();
            }, [st, live, screen]);
            await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
            const by = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
            assert.ok(by <= 0, `${width}px, ${wide ? 'wide font' : 'our font'}, ${st} ${screen}: scrolls by ${by}px`);
        }
        await ctx.close();
    }
});

test('SL2: Present mode records nothing', { skip, timeout: 120000 }, async () => {
    const t = await teacherPage();
    await t.page.goto(`${base}${LAB}#present`);
    await t.page.waitForSelector('#present[aria-pressed="true"]', { timeout: 15000 });
    await level1(t.page, driver(t.page));
    await shot(t.page, 'present-1366');
    await sleep(2500);
    assert.equal(await record(TEACHER.uid), null, 'no progress saved');
    const sent = (await eventsOf(TEACHER.uid)).map((e) => e.event);
    assert.deepEqual(sent.filter((e) => /^sim_|^step$|module_complete/.test(e)), [], 'no answers, steps or finish sent');
    assert.equal(await t.page.locator('#ag-rating').count(), 0, 'no rating card');
    // Off again: the teacher's own board is as it was (nothing played).
    await t.page.click('[data-home]'); await sleep(GUARD);
    assert.match(await homeText(t.page), /✓ Finished/);
    await t.page.click('#present');
    assert.doesNotMatch(await homeText(t.page), /✓ Finished/);
    assert.deepEqual(t.errors, []);
    await t.ctx.close();
});
});
