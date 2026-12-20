// LIVE ASSIGNMENTS WALK (AA-113, LA1, 2026-12-18): a student who joins before the teacher
// assigns anything sees the assignment arrive, without reloading, on /join/ and on the
// dashboard. Against the LOCAL Firebase emulators only.
//
//   npm run test:live-assignments   (starts the auth + firestore emulators, runs this file)
//
// Why: on Dec 17, 2026, 11 students in one class and 17 in another joined before their teacher
// assigned The Dig. /join/ and the dashboard read the list once, on load, so they kept showing
// "Your teacher hasn't assigned anything yet", and 27 of the 28 never opened it.
//
// The walk, in two browsers (a teacher's and a student's, each its own sign-in):
//   1. A student joins a class with nothing assigned on /join/, and opens the dashboard in a
//      second tab. Both show the empty state.
//   2. The teacher, signed in on the dashboard's Class tab, assigns The Dig through Mission
//      Control's own save path (Assign several → The Dig → Save assignments). Within a few
//      seconds, with no reload, both student pages list The Dig, and "New from your teacher:
//      The Dig." is in an aria-live="polite" region. Focus has not moved.
//   3. The teacher removes it the same way: it disappears from both, and so does the line.
//   4. A per-student extra (the document Mission Control's writeExtras writes) shows up live,
//      marked "just for you".
//   5. The class is deleted while both pages are open: /join/ offers the join box again, the
//      dashboard's Profile card offers its join form, and neither page logs a console error.
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added (the same rewrite as rating-walk and scripts/uat/). Only this
// server, the Firebase SDK on www.gstatic.com and the two emulators are reachable. Skips (does
// not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// LIVE_SHOTS=<dir> saves a screenshot of each student page at each step.
import { test, before, after } from 'node:test';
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:live-assignments)' : false;
const SHOTS = process.env.LIVE_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'LAQWRT';
const TEACHER = { uid: 'la1_teacher', email: 'la1-teacher@example.com', password: 'la1-password-1', name: 'Ms. Cox' };
const LIVE_MS = 8000;   // "within a few seconds"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'live-assignments-walk');
    db = getFirestore(getApp('live-assignments-walk'));
    adminAuth = getAuth(getApp('live-assignments-walk'));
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

async function context() {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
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

// What a student page shows right now.
const joinState = (page) => page.evaluate(() => ({
    joinedShown: !document.getElementById('step-joined').hidden,
    codeShown: !document.getElementById('step-code').hidden,
    empty: !!document.querySelector('#joined-items .empty'),
    ids: [...document.querySelectorAll('#joined-items .item')].map((a) => a.dataset.id),
    metas: [...document.querySelectorAll('#joined-items .item .meta')].map((m) => m.textContent),
    line: document.getElementById('joined-new').textContent,
    lineLive: document.getElementById('joined-new').getAttribute('aria-live'),
    error: document.getElementById('join-error').hidden ? '' : document.getElementById('join-error').textContent,
}));
const dashState = (page) => page.evaluate(() => {
    const ci = window.agDash && window.agDash.classInfo;
    const line = document.getElementById('sc-class-new');
    return {
        settled: !!(window.agDash && window.agDash.settled),
        ids: ci ? ci.items.map((it) => it.id) : [],
        extras: ci ? ci.items.filter((it) => it.extra).map((it) => it.id) : [],
        homeRow: [...document.querySelectorAll('#sc-home-rows .sc-shelf-h h2')].map((h) => h.textContent),
        // The class row ("From <teacher>"), not Home's other rows (The Dig is always in Simulations).
        homeDig: [...document.querySelectorAll('#sc-home-rows .sc-shelf')].some((sh) => {
            const h = sh.querySelector('.sc-shelf-h h2');
            return h && /^From /.test(h.textContent) && !!sh.querySelector('[data-id="the-dig"]');
        }),
        line: line ? line.textContent : null,
        lineLive: line ? line.getAttribute('aria-live') : null,
        joinForm: !!document.getElementById('sc-join'),
        gone: !!(window.agDash && window.agDash.classGone),
    };
});
async function until(fn, ok, what, ms = LIVE_MS) {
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
const classDoc = async () => (await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data() || {};

// AA-140 follow-up: on a fresh device /join/'s "No, I'm new" count and the Join button both ask
// for a session. They must share one sign-in: two made two anonymous students, and the second
// one's token change broke Firestore's open channel (a 400 on /join/ that failed LA1 in CI).
test('one anonymous sign-in, however many callers ask at once', { skip, timeout: 60000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}/join/?c=${CODE}`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    const uids = await page.evaluate(async () => {
        const users = await Promise.all([1, 2, 3].map(() => window.AuthCore.anonymousSessionOnly()));
        return [...users.map((u) => u.uid), window.AuthCore.auth.currentUser.uid];
    });
    assert.equal(new Set(uids).size, 1, `one uid for every caller and the current user (${uids.join(', ')})`);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('LA1: a student who joined first sees The Dig arrive live on /join/ and the dashboard', { skip, timeout: 180000 }, async () => {
    // 1. The student joins with nothing assigned.
    const sctx = await context();
    const join = await sctx.newPage();
    const joinErrors = watchErrors(join);
    await join.goto(`${base}/join/?c=${CODE}`);
    await join.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await answerNew(join);
    await join.fill('#nickname', 'Maya');
    await join.click('#join-btn');
    await until(() => joinState(join), (s) => s.joinedShown && s.empty, '/join/ shows the empty state after joining');
    const uid = await join.evaluate(() => window.AuthCore.auth.currentUser.uid);
    assert.ok((await db.doc(`artifacts/${APP}/classroom_members/${CODE}_${uid}`).get()).exists, 'the student is on the roster');
    const s0 = await joinState(join);
    assert.equal(s0.line, '', 'no "New from your teacher" line on arrival');
    assert.equal(s0.lineLive, 'polite');

    const dash = await sctx.newPage();
    const dashErrors = watchErrors(dash);
    await dash.goto(`${base}/`);
    await until(() => dashState(dash), (s) => s.settled, 'the dashboard settles');
    const d0 = await dashState(dash);
    assert.deepEqual(d0.ids, [], 'the dashboard lists nothing yet');
    assert.equal(d0.homeDig, false);
    assert.equal(d0.line, '');
    assert.equal(d0.lineLive, 'polite');
    await shot(join, 'la1-1-join-empty');
    await shot(dash, 'la1-1-dash-empty');

    // Focus sits on the join page's "My dashboard" link, and must stay there.
    await join.focus('.after a[href="/"]');

    // 2. The teacher assigns The Dig through Mission Control.
    const t = await teacherPage();
    await toggleAndSave(t.page, 'the-dig');
    assert.deepEqual((await classDoc()).assignedSims, ['the-dig'], 'Mission Control saved The Dig to the class');

    const j1 = await until(() => joinState(join), (s) => s.ids.includes('the-dig'), '/join/ lists The Dig without a reload');
    assert.equal(j1.state.line, 'New from your teacher: The Dig.');
    assert.equal(j1.state.empty, false);
    assert.equal(await join.evaluate(() => document.activeElement && document.activeElement.matches('.after a[href="/"]')), true, 'focus did not move');
    const d1 = await until(() => dashState(dash), (s) => s.homeDig, 'the dashboard lists The Dig on Home without a reload');
    assert.equal(d1.state.line, 'New from your teacher: The Dig.');
    assert.ok(d1.state.homeRow.some((h) => /^From Ms\. Cox$/.test(h)), `Home has the class row (${d1.state.homeRow.join(' | ')})`);
    console.log(`# The Dig reached /join/ in ${j1.ms} ms and the dashboard in ${d1.ms} ms after the save returned`);
    await shot(join, 'la1-2-join-new');
    await shot(dash, 'la1-2-dash-new');
    // Neither page reloaded: the join page is still on its joined step, same document.
    assert.equal(await join.evaluate(() => performance.getEntriesByType('navigation').length), 1);

    // 3. The teacher removes it.
    await toggleAndSave(t.page, 'the-dig');
    assert.deepEqual((await classDoc()).assignedSims, [], 'Mission Control removed The Dig');
    const j2 = await until(() => joinState(join), (s) => !s.ids.includes('the-dig'), 'The Dig disappears from /join/');
    assert.equal(j2.state.empty, true, '/join/ is back to the empty state');
    assert.equal(j2.state.line, '', 'the "New" line goes with it');
    const d2 = await until(() => dashState(dash), (s) => !s.homeDig && !s.ids.length, 'The Dig disappears from the dashboard');
    assert.equal(d2.state.line, '');
    await shot(join, 'la1-3-join-removed');

    // 4. A per-student extra: the document Mission Control's writeExtras writes.
    await db.doc(`artifacts/${APP}/classroom_assignments/${CODE}_${uid}`).set({ classroomCode: CODE, uid, modules: [], games: [], sims: ['the-dig'], updatedAt: Date.now() });
    const j3 = await until(() => joinState(join), (s) => s.ids.includes('the-dig'), 'a per-student extra appears on /join/');
    assert.match(j3.state.metas[j3.state.ids.indexOf('the-dig')], /just for you/);
    assert.equal(j3.state.line, 'New from your teacher: The Dig.');
    const d3 = await until(() => dashState(dash), (s) => s.extras.includes('the-dig') && s.homeDig, 'a per-student extra appears on the dashboard');
    assert.equal(d3.state.line, 'New from your teacher: The Dig.');
    assert.equal(await dash.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-shelf')].some((sh) => {
        const h = sh.querySelector('.sc-shelf-h h2');
        return h && /^From /.test(h.textContent) && /Just for you/.test(sh.textContent);
    })), true, 'the dashboard marks it "Just for you"');
    await shot(join, 'la1-4-join-extra');
    await shot(dash, 'la1-4-dash-extra');

    // 5. The class is deleted while both pages are open.
    await db.doc(`artifacts/${APP}/classroom_assignments/${CODE}_${uid}`).delete();
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).delete();
    const j4 = await until(() => joinState(join), (s) => s.codeShown && !s.joinedShown, '/join/ offers the join box again');
    assert.match(j4.state.error, /isn't there any more/);
    await until(() => dashState(dash), (s) => s.gone && !s.ids.length && !s.homeDig, 'the dashboard drops the class');
    await dash.evaluate(() => { location.hash = '#profile'; });
    await until(() => dashState(dash), (s) => s.joinForm, "the dashboard's Profile card offers the join form");
    await shot(join, 'la1-5-join-gone');
    await shot(dash, 'la1-5-dash-gone');
    await sleep(1000);
    assert.deepEqual(joinErrors, [], '/join/ logged no console errors');
    assert.deepEqual(dashErrors, [], 'the dashboard logged no console errors');

    await t.ctx.close();
    await sctx.close();
});
