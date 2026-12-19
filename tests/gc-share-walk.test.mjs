// SHARE TO GOOGLE CLASSROOM WALK (AA-136, GC1, 2026-12-19): the teacher's button and the
// student's link, end to end, on the real dashboard and /join/, against the LOCAL Firebase
// emulators, with Google's script stubbed (the walk never reaches apis.google.com).
//
//   npm run test:gc-share   (starts the auth + firestore emulators, runs this file)
//
// The walks (the work item's "Done means"):
//   1. A teacher assigns Social Intelligence -> the sheet shows "Also post it in Google
//      Classroom" -> pressing it (twice) loads Google's script ONCE and shares the right url,
//      title and body. t_action share_gc (opened) is written.
//   2. With Google's script blocked -> the lesson page's "Share to Google Classroom" falls back
//      to "Copy link for Classroom", which copies …/join/?c=CODE&go=social-intelligence&src=gc.
//   3. A fresh student opens that link -> the code is pre-filled -> types a nickname -> lands in
//      Social Intelligence -> the teacher's roster shows them, and joinSource is 'gc'.
//   4. The same student opens a second link, for Privacy & Security -> straight in, no nickname.
//   5. A bad go -> the joined screen. An outside address in go -> ignored (the joined screen).
//   6. No request to apis.google.com from any student page.
// (7, the demo's Mr. Bell, is in tests/demo-personas.test.mjs.)
//
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST. GC1_SHOTS=<dir>
// saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:gc-share)' : false;
const SHOTS = process.env.GC1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const T = { uid: 'gc1_teacher', email: 'gc1-teacher@example.com', password: 'gc1-password-1', name: 'Ms. Gc', code: 'GCWALK' };
const LINK = `https://allgoodacademy.com/join/?c=${T.code}&go=social-intelligence&src=gc`;
const BODY = "Open this and type a nickname if it asks. It's free, with no account needed.";
// Google's share API, as the walk sees it: records every call; go() opens a window, as Google's does.
const STUB = `window.__gcCalls = [];
window.gapi = { load: function (n, cb) { if (cb) cb(); }, sharetoclassroom: {
  render: function (c, p) { window.__gcCalls.push({ fn: 'render', id: c && c.id, params: { url: p.url, title: p.title, body: p.body } }); },
  go: function (id) { window.__gcCalls.push({ fn: 'go', id: id }); window.open('about:blank', '_blank'); } } };`;

let srv, base, browser, db, adminAuth, authCore;
const googleAsks = [];      // every request to apis.google.com: { ctx, url }

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'gc-share-walk');
    db = getFirestore(getApp('gc-share-walk'));
    adminAuth = getAuth(getApp('gc-share-walk'));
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
    await adminAuth.createUser({ uid: T.uid, email: T.email, password: T.password, displayName: T.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${T.uid}`).set({ role: 'teacher', displayName: T.name, email: T.email, classroomCode: T.code, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${T.code}`).set({ teacherUid: T.uid, teacherName: T.name, className: 'Period 2', createdAt: new Date(), assignedModules: [], firstAssignedAt: new Date() });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// google: 'stub' (Google's API stubbed), 'block' (the request fails, as on a filtered network).
async function context(name, { google = 'block', viewport = { width: 1366, height: 768 } } = {}) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const url = r.request().url();
        const u = new URL(url);
        if (u.host === 'apis.google.com') {
            googleAsks.push({ ctx: name, url });
            return google === 'stub' ? r.fulfill({ status: 200, contentType: 'text/javascript', body: STUB }) : r.abort();
        }
        if (url.startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host) || u.protocol === 'about:') return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    return ctx;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const signedIn = (page) => page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready, null, { timeout: 25000 });
async function signInAs(page, t) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); localStorage.setItem('aa_ns_v1', JSON.stringify({ hidden: Date.now() })); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, t);
    await page.goto(`${base}/#home`);
    await signedIn(page);
}
async function openLesson(page, id) {
    await page.click('.sc-tabs [data-sc-view="labs"]');
    await page.click(`.sc-view[data-v="labs"] .sc-card[data-id="${id}"]`);
    await page.waitForSelector('#sc-detail[open]', { timeout: 8000 });
}
const box = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }, sel);

/* ================= 1: assign -> Also post it in Google Classroom ================= */
test('GC1: the Assign sheet offers Also post it in Google Classroom; one script load; the right share', { skip, timeout: 180000 }, async () => {
    const ctx = await context('teacher', { google: 'stub' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await signInAs(page, T);
    assert.equal(googleAsks.filter((g) => g.ctx === 'teacher').length, 0, 'no Google script on page load, even for a teacher');
    await openLesson(page, 'social-intelligence');
    await page.click('#sc-detail [data-t="assign"]');
    await page.waitForSelector('#sc-assign[open]');
    await page.click('#sc-assign [data-asdone]');
    const share = '#sc-assign [data-gc="share"]';
    await page.waitForSelector(share, { state: 'visible', timeout: 15000 });
    assert.match(await page.textContent('#sc-assign h2'), /^Assigned$/);
    assert.match((await page.textContent(share)).replace(/\s+/g, ' '), /^Also post it in Google Classroom/);
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.gc), 'share', 'focus moves to the new button');
    const [w, h] = await box(page, share);
    assert.ok(h >= 44 && w >= 44, `the button is at least 44 px (${w}×${h})`);
    assert.equal(googleAsks.filter((g) => g.ctx === 'teacher').length, 0, 'still no Google script before the click');
    await shot(page, '1-sheet-assigned');
    const cls = (await db.doc(`artifacts/${APP}/classrooms/${T.code}`).get()).data();
    assert.ok((cls.assignedModules || []).includes('social-intelligence'), 'Social Intelligence assigned to the whole class');

    // Keyboard: Enter on the focused button.
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => (window.__gcCalls || []).some((c) => c.fn === 'go'), null, { timeout: 8000 });
    await page.waitForFunction(() => /Google Classroom opened/.test(document.querySelector('#sc-assign .sc-gcstat').textContent), null, { timeout: 5000 });
    await page.click(share);
    await page.waitForFunction(() => window.__gcCalls.filter((c) => c.fn === 'go').length === 2, null, { timeout: 8000 });
    const calls = await page.evaluate(() => window.__gcCalls);
    const render = calls.find((c) => c.fn === 'render');
    assert.deepEqual(render.params, { url: LINK, title: 'Social Intelligence', body: BODY });
    assert.equal(calls.find((c) => c.fn === 'go').id, render.id, 'go() opens the container render() drew');
    assert.equal(googleAsks.filter((g) => g.ctx === 'teacher').length, 1, 'Google\'s script loaded once for two presses');
    assert.ok(googleAsks.every((g) => g.url === 'https://apis.google.com/js/platform.js'), 'only platform.js');
    await shot(page, '2-sheet-opened');

    // Done closes the sheet; the class keeps the assignment.
    await page.click('#sc-assign [data-assaved]');
    await page.waitForFunction(() => !document.querySelector('#sc-assign[open]'), null, { timeout: 5000 });

    // t_action share_gc, outcome 'opened'.
    let got = [];
    for (let i = 0; i < 30 && !got.length; i++) {
        const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', T.uid).where('event', '==', 't_action').get();
        got = snap.docs.map((d) => d.data().meta || {}).filter((m) => m.action === 'share_gc');
        if (!got.length) await new Promise((r) => setTimeout(r, 500));
    }
    assert.ok(got.some((m) => m.outcome === 'opened' && m.itemId === 'social-intelligence'), `t_action share_gc opened (${JSON.stringify(got)})`);
    assert.deepEqual(errors, [], 'no page errors');
    await ctx.close();
});

/* ================= 2: Google blocked -> Copy link for Classroom ================= */
test('GC1: with Google\'s script blocked, the lesson page falls back to Copy link for Classroom', { skip, timeout: 120000 }, async () => {
    const ctx = await context('teacher-blocked', { google: 'block' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const page = await ctx.newPage();
    await signInAs(page, T);
    await openLesson(page, 'social-intelligence');
    const link = '#sc-detail [data-gc="share"]';
    await page.waitForSelector(link, { state: 'visible' });
    assert.match((await page.textContent(link)).replace(/\s+/g, ' '), /^Share to Google Classroom/);
    const [, h] = await box(page, link);
    assert.ok(h >= 44, `the link is at least 44 px tall (${h})`);
    await page.click(link);
    const copy = '#sc-detail [data-gc="copy"]';
    await page.waitForSelector(copy, { state: 'visible', timeout: 6000 });
    assert.match((await page.textContent(copy)).replace(/\s+/g, ' '), /^Copy link for Classroom/);
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.gc), 'copy', 'focus moves to Copy link');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /Copied\. Paste it into a Classroom assignment\./.test(document.querySelector('#sc-detail .sc-gcstat').textContent), null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), LINK);
    await shot(page, '3-detail-fallback');
    await ctx.close();
});

/* ================= 3-6: the student's side ================= */
let studentUid = '';
test('GC1: a fresh student opens the link, types a nickname and lands in the lesson; joinSource is gc', { skip, timeout: 180000 }, async () => {
    const ctx = await context('student');
    const page = await ctx.newPage();
    await page.goto(`${base}/join/?c=${T.code}&go=social-intelligence&src=gc`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    assert.equal(await page.inputValue('#code'), T.code, 'the code is pre-filled');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'nickname');
    await shot(page, '4-join-prefilled');
    await page.fill('#nickname', 'Gc Kid');
    await Promise.all([
        page.waitForURL(/\/jsh\/digital-decisions-lab\/social-intelligence\/$/, { timeout: 20000 }),
        page.click('#join-btn'),
    ]);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.waitForAuthReady, null, { timeout: 15000 });
    studentUid = await page.evaluate(async () => { const u = await window.AuthCore.waitForAuthReady(); return u && u.uid; });
    assert.ok(studentUid, 'the student has a session');
    const member = await db.doc(`artifacts/${APP}/classroom_members/${T.code}_${studentUid}`).get();
    assert.ok(member.exists, 'a membership row');
    assert.deepEqual(Object.keys(member.data()).sort(), ['classroomCode', 'joinedAt', 'uid'], 'the membership row is unchanged in shape');
    const me = (await db.doc(`artifacts/${APP}/users/${studentUid}`).get()).data();
    assert.equal(me.joinSource, 'gc');
    assert.equal(me.classroomCode, T.code);
    assert.equal(me.displayName, 'Gc Kid');

    // 4: a second shared link: straight in, no nickname step.
    await page.goto(`${base}/join/?c=${T.code}&go=privacy-security&src=gc`);
    await page.waitForURL(/\/jsh\/digital-decisions-lab\/privacy-security\/$/, { timeout: 20000 });
    const me2 = (await db.doc(`artifacts/${APP}/users/${studentUid}`).get()).data();
    assert.equal(me2.displayName, 'Gc Kid', 'not asked again');

    // 6: the student's own pages: the dashboard too.
    await page.goto(`${base}/`);
    await page.waitForTimeout(3000);
    await ctx.close();

    // The teacher's roster shows them.
    const tctx = await context('teacher-roster', { google: 'block' });
    const tpage = await tctx.newPage();
    await signInAs(tpage, T);
    await tpage.waitForFunction((uid) => window.agTeacher.students.some((s) => s.uid === uid && s.name === 'Gc Kid'), studentUid, { timeout: 15000 });
    await tctx.close();
});

for (const [label, go] of [['an unknown module', 'not-a-module'], ['an outside address', 'https://example.com/evil'], ['a protocol-relative address', '//example.com']]) {
    test(`GC1: go= ${label} -> the joined screen`, { skip, timeout: 120000 }, async () => {
        const ctx = await context('student-bad');
        const page = await ctx.newPage();
        await page.goto(`${base}/join/?c=${T.code}&go=${encodeURIComponent(go)}&src=gc`);
        await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
        await page.fill('#nickname', 'Gc Bad');
        await page.click('#join-btn');
        await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
        assert.equal(new URL(page.url()).pathname, '/join/', 'stayed on /join/');
        assert.match(await page.textContent('#joined-name'), /Period 2|Task Force/);
        await page.waitForSelector('#joined-items .item', { timeout: 10000 });
        await ctx.close();
    });
}

test('GC1: no student page asked apis.google.com for anything', { skip }, () => {
    assert.deepEqual(googleAsks.filter((g) => g.ctx.startsWith('student')), []);
});
