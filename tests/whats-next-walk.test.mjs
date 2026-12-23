// WHAT'S NEXT WALK (AA-139, NX1, 2026-12-19): the teacher's second assignment, end to end, on the
// real dashboard and Mission Control, against the LOCAL Firebase emulators.
//
//   npm run test:whats-next   (starts the auth + firestore emulators, runs this file)
//
// Mr. Bell's persona: Social Intelligence assigned to 3rd period, 3 of 4 students finished, one
// midway, Reports already seen on this device (aa_ns_v1.reportsSeen), nothing else assigned.
//   1. Home shows "What's next · Privacy & Security · Next in Digital Decisions" (rule 1), with
//      Assign to 3rd period, See other options and Not now; 44 px targets; at 1366, 1024 and 390
//      wide it fits the viewport; a polite live region says it once.
//   2. Not now hides it; a reload (the next visit) brings it back.
//   3. See other options opens Labs.
//   4. Assign to 3rd period opens the Assign sheet on that lesson with Whole class picked; Assign
//      -> the card is gone (the new lesson is underway), and nx_card show / later / other / assign
//      reached the teacher stream with rule 1.
//   5. Back after 14+ days (aa_ns_v1.seenAt) with nothing underway: "Pick up where you left off".
// auth-core.js is served pointed at the emulators (as in next-step-walk). Skips (does not fail)
// without Playwright or without FIRESTORE_EMULATOR_HOST. NX1_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:whats-next)' : false;
const SHOTS = process.env.NX1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const BELL = { uid: 'nx1_bell', email: 'nx1-bell@example.com', password: 'nx1-password-1', name: 'Mr. Bell', code: 'NXBELL', className: '3rd period' };
const VIEWPORTS = [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 390, height: 844 }];
let Timestamp;

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const fsAdmin = require('firebase-admin/firestore');
    const { getFirestore } = fsAdmin;
    Timestamp = fsAdmin.Timestamp;
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'whats-next-walk');
    db = getFirestore(getApp('whats-next-walk'));
    adminAuth = getAuth(getApp('whats-next-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`)
            // Google's popup needs apis.google.com, which the walk can't reach: the emulator
            // takes an unsigned Google credential instead, and the rest of teacherGoogleSignIn
            // (the link, finishTeacherSignIn) runs as it is.
            .replace('(await linkWithPopup(current, provider)).user', '(await linkWithCredential(current, ns1GoogleCredential())).user')
            + "\nfunction ns1GoogleCredential() { return GoogleAuthProvider.credential(JSON.stringify({ sub: 'ns1-google-' + Date.now(), email: 'ns1-new-' + Date.now() + '@example.com', email_verified: true, name: 'Ms. New' })); }\n";
    assert.match(authCore, /linkWithCredential\(current, ns1GoogleCredential\(\)\)/, 'auth-core.js still links a preview visitor with linkWithPopup(current, provider)');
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


    await adminAuth.createUser({ uid: BELL.uid, email: BELL.email, password: BELL.password, displayName: BELL.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${BELL.uid}`).set({ role: 'teacher', displayName: BELL.name, email: BELL.email, classroomCode: BELL.code, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${BELL.code}`).set({ teacherUid: BELL.uid, teacherName: BELL.name, name: BELL.className, createdAt: new Date(), assignedModules: ['social-intelligence'] });
    // Four students: three finished Social Intelligence two days ago, one stopped midway.
    const at = Date.now() - 2 * 864e5;
    for (let i = 0; i < 4; i++) {
        const uid = `nx1_kid${i}`, done = i < 3, ts = Timestamp.fromMillis(at + i * 60000);
        await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', displayName: `Test Student ${i}`, classroomCode: BELL.code, isGuest: true });
        await db.doc(`artifacts/${APP}/classroom_members/${BELL.code}_${uid}`).set({ uid, classroomCode: BELL.code, displayName: `Test Student ${i}`, joinedAt: new Date(at - 3600e3) });
        await db.doc(`artifacts/${APP}/sessions/nx1_${uid}`).set({ uid, role: 'student', isGuest: true, module: 'social-intelligence', gameName: 'Social Intelligence', stream: 'core', classroomCode: BELL.code, maxStep: done ? 7 : 3, stepsTotal: 7, completed: done, activeMs: 600000, startedAt: ts, lastSeenAt: ts, lastActionAt: ts });
        await db.doc(`artifacts/${APP}/users/${uid}/module_progress/social-intelligence`).set({ highestUnlocked: done ? 6 : 2, lastUpdated: ts });
        if (done) await db.doc(`artifacts/${APP}/users/${uid}/game_scores/social-intelligence`).set({ gameName: 'Social Intelligence', completed: true, percentage: 80, lastUpdated: ts });
    }
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(viewport = { width: 1366, height: 768 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    // The deploy writes /data/assign-ranking.json; the walk serves its own, so rule 1 must win over it.
    await ctx.route('**/data/assign-ranking.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ schema: 1, items: ['the-dig'] }) }));
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource: net::ERR_FAILED/.test(t)) return;
        errors.push(`console.error: ${t}`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 });
const signedIn = (page) => page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready, null, { timeout: 25000 });
const cardText = (page) => page.evaluate(() => { const c = document.getElementById('ns-card'); return c && !c.hidden && c.getClientRects().length ? c.textContent.replace(/\s+/g, ' ').trim() : null; });
const waitCard = (page, re, timeout = 10000) => page.waitForFunction((src) => { const c = document.getElementById('ns-card'); return !!c && !c.hidden && new RegExp(src).test(c.textContent.replace(/\s+/g, ' ')); }, re.source, { timeout });

async function signInAs(page, t) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, t);
    await page.goto(`${base}/#home`);
    await signedIn(page);
}


// The device's Next step memory: Reports seen (and, for 5, a visit 15 days ago).
const NS = (o = {}) => JSON.stringify({ tried: 1, codeShown: 1, reportsSeen: Date.now() - 864e5, ...o });
async function bellPage(viewport, ns = NS()) {
    const ctx = await context(viewport);
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript((v) => { try { if (!sessionStorage.getItem('nx1_set')) { localStorage.setItem('aa_ns_v1', v); sessionStorage.setItem('nx1_set', '1'); } } catch (e) { /* */ } }, ns);
    await signInAs(page, BELL);
    return { ctx, page, errors };
}
const nxEvents = async () => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', BELL.uid).get()).docs.map((d) => d.data())
    .filter((e) => e.event === 't_action' && e.meta && e.meta.action === 'nx_card');
// The event is written in the background: wait until it is stored before leaving the page.
const nxStored = async (k) => { for (let i = 0; i < 40; i++) { if ((await nxEvents()).some((e) => e.meta.event === k)) return; await new Promise((r) => setTimeout(r, 250)); } assert.fail(`nx_card ${k} was recorded`); };
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, left: r.left, right: r.right }; }, sel);

test('NX1: Mr. Bell sees What\'s next (rule 1), Not now, See other options, Assign, and the card hides', { skip, timeout: 300000 }, async () => {
    const { ctx, page, errors } = await bellPage({ width: 1366, height: 768 });
    await waitCard(page, /What.s next Privacy & Security Next in Digital Decisions\./, 20000);
    const t = await cardText(page);
    assert.match(t, /Builds: /, 'it names the skills the lesson builds');
    // Under the buttons, the one-time invite ask (AA-186; its own walk is invite-walk).
    assert.match(t, /Assign to 3rd period\s*See other options\s*Not now\s*(Know another teacher who.d like this\?.*)?$/);
    for (const sel of ['[data-ns="nx-assign"]', '[data-ns="nx-other"]', '[data-ns="later"]']) {
        const b = await box(page, `#ns-card ${sel}`);
        assert.ok(b && b.h >= 44 && b.w >= 44, `${sel} is at least 44 px`);
    }
    await page.waitForFunction(() => /What.s next: Privacy & Security\. Next in Digital Decisions\./.test((document.getElementById('ns-live') || {}).textContent || ''), null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => document.getElementById('ns-live').getAttribute('aria-live')), 'polite');
    await shot(page, '1-whats-next');

    // Keyboard: Tab reaches Assign, Not now hides it.
    await page.focus('#ns-card [data-ns="later"]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => { const c = document.getElementById('ns-card'); return !c || c.hidden; }, null, { timeout: 5000 });
    await nxStored('later');
    // The next visit brings it back.
    await page.goto(`${base}/?visit=${Date.now()}#home`);
    await signedIn(page);
    await waitCard(page, /What.s next Privacy & Security/, 20000);

    // See other options opens Labs.
    await page.click('#ns-card [data-ns="nx-other"]');
    await page.waitForSelector('.sc-view[data-v="labs"]:not([hidden])', { timeout: 5000 });
    await nxStored('other');
    await page.goto(`${base}/?visit=${Date.now()}#home`);
    await signedIn(page);
    await waitCard(page, /What.s next Privacy & Security/, 20000);

    // Assign: the sheet, on that lesson, Whole class picked.
    await page.click('#ns-card [data-ns="nx-assign"]');
    await page.waitForSelector('#sc-assign[open]', { timeout: 5000 });
    const sheet = await page.evaluate(() => ({ item: document.querySelector('#sc-assign .sc-asitem b').textContent, whole: document.querySelector('#sc-assign [data-asmode="class"]').getAttribute('aria-pressed') }));
    assert.deepEqual(sheet, { item: 'Privacy & Security', whole: 'true' });
    await shot(page, '2-assign-sheet');
    await page.click('#sc-assign [data-asdone]');
    await page.waitForSelector('#sc-assign [data-assaved]', { timeout: 10000 });
    await page.click('#sc-assign [data-assaved]');
    await page.waitForFunction(() => { const c = document.getElementById('ns-card'); return !c || c.hidden; }, null, { timeout: 10000 });
    const cls = (await db.doc(`artifacts/${APP}/classrooms/${BELL.code}`).get()).data();
    assert.ok((cls.assignedModules || []).includes('privacy-security'), 'Privacy & Security is assigned to the class');
    await page.goto(`${base}/?visit=${Date.now()}#home`);
    await signedIn(page);
    await page.waitForTimeout(1500);
    assert.equal(await cardText(page), null, 'the new lesson is underway: no card after a reload');

    // The teacher stream: show, later, other, assign, each with rule 1 and the lesson.
    let ev = [];
    for (let i = 0; i < 20 && !['show', 'later', 'other', 'assign'].every((k) => ev.some((e) => e.meta.event === k)); i++) { await page.waitForTimeout(500); ev = await nxEvents(); }
    for (const k of ['show', 'later', 'other', 'assign']) {
        const e = ev.find((x) => x.meta.event === k);
        assert.ok(e, `nx_card ${k} was recorded`);
        assert.equal(e.stream, 'teacher');
        assert.equal(e.meta.rule, 1);
        assert.equal(e.meta.itemId, 'privacy-security');
    }
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('NX1: worked out on Reports first, the card is still announced when Home shows it', { skip, timeout: 300000 }, async () => {
    // Undo the first walk's assignment: nothing underway again.
    await db.doc(`artifacts/${APP}/classrooms/${BELL.code}`).set({ assignedModules: ['social-intelligence'] }, { merge: true });
    const { ctx, page, errors } = await bellPage({ width: 1366, height: 768 });
    await waitCard(page, /What.s next Privacy & Security/, 20000);
    await page.goto(`${base}/?visit=${Date.now()}#reports`);   // a new visit that starts on Reports
    await signedIn(page);
    await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelector('.sc-view[data-v="home"]').hidden, null, { timeout: 10000 });
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(() => ((document.getElementById('ns-live') || {}).textContent || '')), '', 'nothing said off Home');
    await page.click('.sc-tabs [data-sc-view="home"]');
    await page.waitForFunction(() => /What.s next: Privacy & Security\. Next in Digital Decisions\./.test((document.getElementById('ns-live') || {}).textContent || ''), null, { timeout: 5000 });
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('NX1: back after 14+ days, "Pick up where you left off"; it fits at 1366, 1024 and 390 wide', { skip, timeout: 300000 }, async () => {
    // Undo the walk above's assignment: nothing underway again.
    await db.doc(`artifacts/${APP}/classrooms/${BELL.code}`).set({ assignedModules: ['social-intelligence'] }, { merge: true });
    for (const vp of VIEWPORTS) {
        const { ctx, page, errors } = await bellPage(vp, NS({ seenAt: Date.now() - 15 * 864e5 }));
        await waitCard(page, /Pick up where you left off Privacy & Security Next in Digital Decisions\./, 20000);
        const c = await box(page, '#ns-card');
        assert.ok(c.left >= 0 && c.right <= vp.width + 0.5, `the card fits at ${vp.width} wide`);
        for (const sel of ['[data-ns="nx-assign"]', '[data-ns="nx-other"]', '[data-ns="later"]']) {
            const b = await box(page, `#ns-card ${sel}`);
            assert.ok(b.left >= 0 && b.right <= vp.width + 0.5 && b.h >= 44, `${sel} fits and is 44 px at ${vp.width} wide`);
        }
        await shot(page, `3-back-${vp.width}`);
        assert.deepEqual(errors, []);
        await ctx.close();
    }
});

test('NX1 rule 0: with a focus skill set, the card suggests the Lab that teaches it, ahead of the pack', { skip, timeout: 300000 }, async () => {
    // Know who can see it (dc.brand.audience) is taught by Professional Brand; rule 1 alone would say Privacy & Security.
    await db.doc(`artifacts/${APP}/classrooms/${BELL.code}`).set({ assignedModules: ['social-intelligence'], focus: { skills: ['dc.brand.audience'], packs: [], notSure: false } }, { merge: true });
    try {
        const { ctx, page, errors } = await bellPage({ width: 1366, height: 768 });
        await waitCard(page, /What.s next Professional Brand Teaches Know who can see it, one of your focus skills\./, 20000);
        await page.waitForFunction(() => /Teaches Know who can see it, one of your focus skills\./.test((document.getElementById('ns-live') || {}).textContent || ''), null, { timeout: 5000 });
        await shot(page, '5-rule-0');
        await page.click('#ns-card [data-ns="nx-assign"]');
        await page.waitForSelector('#sc-assign[open]', { timeout: 5000 });
        assert.equal(await page.evaluate(() => document.querySelector('#sc-assign .sc-asitem b').textContent), 'Professional Brand');
        let e;
        for (let i = 0; i < 20 && !e; i++) { e = (await nxEvents()).find((x) => x.meta.event === 'assign' && x.meta.itemId === 'professional-brand'); if (!e) await page.waitForTimeout(500); }
        assert.ok(e, 'nx_card assign was recorded');
        assert.equal(e.meta.rule, 0);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally {
        await db.doc(`artifacts/${APP}/classrooms/${BELL.code}`).set({ focus: null }, { merge: true });
    }
});
