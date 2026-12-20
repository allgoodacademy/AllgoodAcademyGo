// SHARE TO GOOGLE CLASSROOM WALK (AA-136, GC1; AA-148, GC1b): the teacher's button and the
// student's link, end to end, on the real dashboard and /join/, against the LOCAL Firebase
// emulators, with window.open stubbed (the walk never reaches Google).
//
//   npm run test:gc-share   (starts the auth + firestore emulators, runs this file)
//
// The walks (the work items' "Done means"):
//   1. A teacher assigns Social Intelligence -> the sheet shows "Also post it in Google
//      Classroom" -> pressing it opens Google's share URL (right url, title, body) IN THE SAME
//      TASK AS THE CLICK, and only then says it opened. t_action share_gc (opened) is written.
//   2. window.open returns null (a blocked window) -> never "opened": the honest line and
//      "Copy link for Classroom", which copies …/join/?c=CODE&go=social-intelligence&src=gc.
//      A window already shut when it comes back -> the fallback too. A window that opens -> success.
//   3. A fresh student opens that link -> the code is pre-filled -> types a nickname -> lands in
//      Social Intelligence -> the teacher's roster shows them, and joinSource is 'gc'.
//   4. The same student opens a second link, for Privacy & Security -> straight in, no nickname.
//   5. A bad go -> the joined screen. An outside address in go -> ignored (the joined screen).
//   6. No request to apis.google.com or classroom.google.com from any page: no Google script.
//   GC2 (AA-149): the post is each lesson's own (registry shareCopy + its skills' canDo, via
//   /js/gc-share.js shareBody): a Lab, a Simulation and an Español historia each put their own
//   text in Google's share URL, and Copy link for Classroom copies the post above the link.
//   MH2 (AA-150, data readiness for a future Classroom comparison): share_gc carries method
//   ('window' | 'copy') and classCode beside itemId and outcome; content_assigned carries
//   classCode; each Classroom join is tagged on its own classroom_members row (joinSource 'gc'),
//   two students join from the link, and a join from anywhere else is not tagged.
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
import { readFileSync } from 'node:fs';
import { shareBody, copyText } from '../public/js/gc-share.js';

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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:gc-share)' : false;
const SHOTS = process.env.GC1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const T = { uid: 'gc1_teacher', email: 'gc1-teacher@example.com', password: 'gc1-password-1', name: 'Ms. Gc', code: 'GCWALK' };
const LINK = `https://allgoodacademy.com/join/?c=${T.code}&go=social-intelligence&src=gc`;
// GC2 (AA-149): each lesson's own post, built from the same files the page reads.
const REG = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;
const CAT = JSON.parse(readFileSync(new URL('../public/data/skills.json', import.meta.url), 'utf8'));
const postFor = (id) => shareBody(REG.find((m) => m.id === id), CAT);
const BODY = postFor('social-intelligence');
const SHARE = 'https://classroom.google.com/share?' + new URLSearchParams({ url: LINK, title: 'Social Intelligence', body: BODY, itemtype: 'assignment' });
// window.open, as the walk sees it. window.__gcMode: 'window' (a window opens), 'null' (the
// browser blocked it), 'closes' (an extension shut it at once). Every call is recorded with
// inClick: was it made synchronously inside the click? Two tests, both must hold: the click is
// still being dispatched (a window-level capture listener sets a flag, the window-level bubble
// listener, the last to run, clears it: catches a timer or a fetch), AND the page's own click
// listener (/dashboard/showcase.js) is still on the call stack (catches even `await` on a
// settled promise, after which the listener has returned).
const OPEN_STUB = () => {
    window.__gcOpens = [];
    window.__gcWins = [];
    window.__gcMode = 'window';
    let inClick = false;
    window.addEventListener('click', () => { inClick = true; }, true);
    window.addEventListener('click', () => { inClick = false; });
    window.open = function (url, target, features) {
        const mode = window.__gcMode;
        const sync = /\/dashboard\/showcase\.js/.test(String(new Error().stack));
        window.__gcOpens.push({ url: String(url), target, features, inClick: inClick && sync, mode, active: !!(navigator.userActivation && navigator.userActivation.isActive) });
        if (mode === 'null') return null;
        const w = { closed: mode === 'closes', opener: window, close() { this.closed = true; } };
        window.__gcWins.push(w);
        return w;
    };
};

let srv, base, browser, db, adminAuth, authCore;
const googleAsks = [];      // every request to a Google Classroom host: { ctx, url }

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

// Every request to Google's script host or to Classroom is recorded and refused.
async function context(name, { viewport = { width: 1366, height: 768 }, stubOpen = false } = {}) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    if (stubOpen) await ctx.addInitScript(OPEN_STUB);
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const url = r.request().url();
        const u = new URL(url);
        if (u.host === 'apis.google.com' || u.host === 'classroom.google.com') {
            googleAsks.push({ ctx: name, url });
            return r.abort();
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
async function openLesson(page, id, view = 'labs') {
    await page.click(`.sc-tabs [data-sc-view="${view}"]`);
    await page.click(`.sc-view[data-v="${view}"] .sc-card[data-id="${id}"]`);
    await page.waitForSelector('#sc-detail[open]', { timeout: 8000 });
}
const box = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }, sel);

/* ================= 1: assign -> Also post it in Google Classroom ================= */
test('GC1b: Also post it in Google Classroom opens Google\'s share URL inside the click, then says it opened', { skip, timeout: 180000 }, async () => {
    const ctx = await context('teacher', { stubOpen: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await signInAs(page, T);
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
    assert.equal(await page.evaluate(() => window.__gcOpens.length), 0, 'nothing opens before the press');
    assert.equal(await page.textContent('#sc-assign .sc-gcstat'), '', 'and nothing is claimed');
    await shot(page, '1-sheet-assigned');
    const cls = (await db.doc(`artifacts/${APP}/classrooms/${T.code}`).get()).data();
    assert.ok((cls.assignedModules || []).includes('social-intelligence'), 'Social Intelligence assigned to the whole class');

    // Keyboard: Enter on the focused button.
    await page.keyboard.press('Enter');
    let opens = await page.evaluate(() => window.__gcOpens);
    assert.equal(opens.length, 1, 'one window, opened by the press');
    assert.equal(opens[0].url, SHARE, 'Google\'s share page, with our link, title and body');
    assert.equal(opens[0].target, '_blank');
    assert.match(opens[0].features, /width=\d+,height=\d+/);
    assert.doesNotMatch(opens[0].features, /noopener/);
    assert.equal(opens[0].inClick, true, 'window.open ran in the same task as the click (nothing awaited before it)');
    assert.equal(opens[0].active, true, 'while the browser still counts the tap');
    await page.waitForFunction(() => /Google Classroom opened in a new window/.test(document.querySelector('#sc-assign .sc-gcstat').textContent), null, { timeout: 5000 });
    assert.equal(await page.isHidden('#sc-assign [data-gc="copy"]'), true, 'no fallback when the window opened');
    await page.click(share);
    opens = await page.evaluate(() => window.__gcOpens);
    assert.equal(opens.length, 2);
    assert.equal(opens[1].inClick, true, 'a mouse click too');
    // Google's page cuts our handle to its window once it loads (COOP), so it then reads as
    // closed. The page must not take that for a blocked window.
    await page.evaluate(() => { window.__gcWins.forEach((w) => { w.closed = true; }); });
    await page.waitForTimeout(2000);
    assert.match(await page.textContent('#sc-assign .sc-gcstat'), /Google Classroom opened in a new window/, 'still says opened');
    assert.equal(await page.isHidden('#sc-assign [data-gc="copy"]'), true);
    assert.equal(await page.evaluate(() => document.querySelectorAll('script[src*="google.com"]').length), 0, 'no Google script on the page');
    assert.deepEqual(googleAsks.filter((g) => g.ctx === 'teacher'), [], 'the page itself asked Google for nothing');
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
    // MH2 (AA-150): how it left us, and for which class.
    const opened = got.filter((m) => m.outcome === 'opened');
    assert.ok(opened.every((m) => m.method === 'window' && m.classCode === T.code), `share_gc opened: method window, classCode ${T.code} (${JSON.stringify(opened)})`);
    const assigned = (await db.collection(`artifacts/${APP}/events`).where('uid', '==', T.uid).where('event', '==', 't_action').get())
        .docs.map((d) => d.data().meta || {}).filter((m) => m.action === 'content_assigned');
    assert.ok(assigned.some((m) => m.itemId === 'social-intelligence' && m.classCode === T.code), `content_assigned carries classCode (${JSON.stringify(assigned)})`);
    assert.deepEqual(errors, [], 'no page errors');
    await ctx.close();
});

/* ================= 2: the window is blocked -> the honest line and Copy link ================= */
test('GC1b: a blocked window never says "opened": the lesson page shows the honest line and Copy link for Classroom', { skip, timeout: 120000 }, async () => {
    const ctx = await context('teacher-blocked', { stubOpen: true });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const page = await ctx.newPage();
    await signInAs(page, T);
    await openLesson(page, 'social-intelligence');
    const link = '#sc-detail [data-gc="share"]';
    const copy = '#sc-detail [data-gc="copy"]';
    const stat = () => page.textContent('#sc-detail .sc-gcstat');
    await page.waitForSelector(link, { state: 'visible' });
    assert.match((await page.textContent(link)).replace(/\s+/g, ' '), /^Share to Google Classroom/);
    const [, h] = await box(page, link);
    assert.ok(h >= 44, `the link is at least 44 px tall (${h})`);
    // Every status the line ever shows, so "opened" can't flash past unseen.
    await page.evaluate(() => {
        window.__gcSaid = [];
        const p = document.querySelector('#sc-detail .sc-gcstat');
        new MutationObserver(() => window.__gcSaid.push(p.textContent)).observe(p, { childList: true, characterData: true, subtree: true });
    });

    // window.open returns null: the browser blocked it.
    await page.evaluate(() => { window.__gcMode = 'null'; });
    await page.click(link);
    assert.equal(await page.isVisible(copy), true, 'Copy link shows at once');
    assert.equal(await stat(), 'Your browser blocked the Google window. Copy the link and paste it in Classroom.');
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.gc), 'copy', 'focus moves to Copy link');
    assert.equal((await page.evaluate(() => window.__gcOpens)).at(-1).inClick, true, 'the lesson page opens in the click too');
    await page.waitForTimeout(1800);
    assert.ok(!(await page.evaluate(() => window.__gcSaid)).some((t) => /opened/i.test(t)), 'never claimed it opened');
    await shot(page, '3-detail-fallback');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /Copied the post and the link\. Paste them into a Classroom assignment\./.test(document.querySelector('#sc-detail .sc-gcstat').textContent), null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), copyText(BODY, LINK), 'the lesson\'s post, then the link');
    // MH2 (AA-150): the copy is recorded as method 'copy', for this class.
    let copied = [];
    for (let i = 0; i < 30 && !copied.length; i++) {
        const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', T.uid).where('event', '==', 't_action').get();
        copied = snap.docs.map((d) => d.data().meta || {}).filter((m) => m.action === 'share_gc' && m.outcome === 'fallback_copy');
        if (!copied.length) await new Promise((r) => setTimeout(r, 500));
    }
    assert.ok(copied.length && copied.every((m) => m.method === 'copy' && m.classCode === T.code && m.itemId === 'social-intelligence'), `share_gc fallback_copy: method copy, classCode (${JSON.stringify(copied)})`);

    // A window that closes straight away is not "opened" either.
    await page.evaluate(() => { window.__gcMode = 'closes'; window.__gcSaid.length = 0; });
    await page.click(link);
    assert.equal(await stat(), 'Your browser blocked the Google window. Copy the link and paste it in Classroom.');
    await page.waitForTimeout(600);
    assert.equal(await page.isVisible(copy), true);
    assert.ok(!(await page.evaluate(() => window.__gcSaid)).some((t) => /opened/i.test(t)), 'never claimed it opened');

    // And when it does open: success, and the fallback goes away.
    await page.evaluate(() => { window.__gcMode = 'window'; });
    await page.click(link);
    await page.waitForFunction(() => /Google Classroom opened in a new window/.test(document.querySelector('#sc-detail .sc-gcstat').textContent), null, { timeout: 5000 });
    assert.equal(await page.isHidden(copy), true);
    const opens = await page.evaluate(() => window.__gcOpens);
    assert.ok(opens.length === 3 && opens.every((o) => o.url === SHARE && o.inClick), 'three presses, three opens, each in its click');
    assert.deepEqual(googleAsks.filter((g) => g.ctx === 'teacher-blocked'), []);
    await ctx.close();
});

/* ================= GC2: three module types, three posts ================= */
test('GC2: a Lab, a Simulation and an Español historia each put their own post in Google\'s share window', { skip, timeout: 120000 }, async () => {
    const ctx = await context('teacher-gc2', { stubOpen: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await signInAs(page, T);
    const seen = [];
    for (const [id, view] of [['social-intelligence', 'labs'], ['water-cycle', 'sims'], ['la-habana', 'espanol']]) {
        await openLesson(page, id, view);
        const link = '#sc-detail [data-gc="share"]';
        await page.waitForSelector(link, { state: 'visible' });
        await page.click(link);
        const o = (await page.evaluate(() => window.__gcOpens)).at(-1);
        assert.equal(o.inClick, true, `${id}: opened in the click`);
        const u = new URL(o.url);
        assert.equal(u.origin + u.pathname, 'https://classroom.google.com/share');
        assert.equal(u.searchParams.get('url'), `https://allgoodacademy.com/join/?c=${T.code}&go=${id}&src=gc`, id);
        assert.equal(u.searchParams.get('body'), postFor(id), `${id}: its own post in the body param`);
        assert.match(u.searchParams.get('body'), /^Today: /, id);
        seen.push(u.searchParams.get('body'));
        await shot(page, `gc2-${id}`);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('#sc-detail[open]'), null, { timeout: 5000 });
    }
    assert.equal(new Set(seen).size, 3, 'three different posts');
    assert.match(seen[2], /^Abre el enlace y escribe un apodo\. /m, 'the historia carries the Spanish join line');
    assert.deepEqual(errors, [], 'no page errors');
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
    await answerNew(page);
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
    // MH2 (AA-150): the Classroom join is tied to this class: { source, classCode, at }.
    // AA-151: and the row carries this class's nickname.
    assert.deepEqual(Object.keys(member.data()).sort(), ['classroomCode', 'joinSource', 'joinedAt', 'nickname', 'uid'], 'the membership row carries joinSource and the class\'s nickname');
    assert.equal(member.data().joinSource, 'gc');
    assert.equal(member.data().nickname, 'Gc Kid');
    assert.equal(member.data().classroomCode, T.code);
    assert.ok(member.data().joinedAt && typeof member.data().joinedAt.toMillis === 'function', 'joinedAt is a server time');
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
    const tctx = await context('teacher-roster');
    const tpage = await tctx.newPage();
    await signInAs(tpage, T);
    await tpage.waitForFunction((uid) => window.agTeacher.students.some((s) => s.uid === uid && s.name === 'Gc Kid'), studentUid, { timeout: 15000 });
    await tctx.close();
});

/* ================= MH2: a second student from the link; a join from elsewhere is not tagged ================= */
test('MH2: a second student joins from the link (tagged gc); then joins another class by code (not tagged)', { skip, timeout: 180000 }, async () => {
    const OTHER = 'GCOTHR';
    await db.doc(`artifacts/${APP}/classrooms/${OTHER}`).set({ teacherUid: T.uid, teacherName: T.name, className: 'Period 5', createdAt: new Date(), assignedModules: [] });
    const ctx = await context('student-2');
    const page = await ctx.newPage();
    await page.goto(`${base}/join/?c=${T.code}&go=social-intelligence&src=gc`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await answerNew(page);
    await page.fill('#nickname', 'Gc Kid Two');
    await Promise.all([
        page.waitForURL(/\/jsh\/digital-decisions-lab\/social-intelligence\/$/, { timeout: 20000 }),
        page.click('#join-btn'),
    ]);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.waitForAuthReady, null, { timeout: 15000 });
    const uid2 = await page.evaluate(async () => { const u = await window.AuthCore.waitForAuthReady(); return u && u.uid; });
    assert.ok(uid2 && uid2 !== studentUid, 'a second, different student');
    const m1 = (await db.doc(`artifacts/${APP}/classroom_members/${T.code}_${uid2}`).get()).data();
    assert.equal(m1.joinSource, 'gc', 'the second Classroom join is tagged too');

    // The same student joins another class by typing its code (no src): that membership is not tagged.
    await page.goto(`${base}/join/?c=${OTHER}`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await page.fill('#nickname', 'Gc Kid Two');
    await page.click('#join-btn');
    await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
    const m2 = await db.doc(`artifacts/${APP}/classroom_members/${OTHER}_${uid2}`).get();
    assert.ok(m2.exists, 'a membership in the other class');
    assert.equal(m2.data().joinSource, undefined, 'a join by code is not a Classroom join');
    // The first membership keeps its tag: per class, so a student in two classes is not ambiguous.
    assert.equal((await db.doc(`artifacts/${APP}/classroom_members/${T.code}_${uid2}`).get()).data().joinSource, 'gc');
    await ctx.close();
});

for (const [label, go] of [['an unknown module', 'not-a-module'], ['an outside address', 'https://example.com/evil'], ['a protocol-relative address', '//example.com']]) {
    test(`GC1: go= ${label} -> the joined screen`, { skip, timeout: 120000 }, async () => {
        const ctx = await context('student-bad');
        const page = await ctx.newPage();
        await page.goto(`${base}/join/?c=${T.code}&go=${encodeURIComponent(go)}&src=gc`);
        await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
        await answerNew(page);
        await page.fill('#nickname', 'Gc Bad');
        await page.click('#join-btn');
        await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
        assert.equal(new URL(page.url()).pathname, '/join/', 'stayed on /join/');
        assert.match(await page.textContent('#joined-name'), /Period 2|Task Force/);
        await page.waitForSelector('#joined-items .item', { timeout: 10000 });
        await ctx.close();
    });
}

test('GC1: no page asked apis.google.com or classroom.google.com for anything', { skip }, () => {
    assert.deepEqual(googleAsks, []);
});
