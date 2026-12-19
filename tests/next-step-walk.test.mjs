// NEXT STEP WALK (AA-132, NS1, 2026-12-19): the teacher happy path, end to end, on the real
// dashboard and Mission Control, against the LOCAL Firebase emulators.
//
//   npm run test:next-step   (starts the auth + firestore emulators, runs this file)
//
// The walks (the work item's "Done means"):
//   2. Sign up (emulator Google) -> class made -> card 2b "Get your students in" -> Show me ->
//      class pill -> Show the code on screen -> card 3 "What should they work on?" -> Pick skills ->
//      the focus sheet (AA-134) -> Save -> card 3 reads "Give them one lesson" -> the suggested
//      Lab's Assign -> the Assign sheet's main button is enabled with 0 students -> save ->
//      card 4 "Waiting on your students".
//   3. A student joins with the code and starts the lesson -> card 4 "See your first results" ->
//      Class -> Reports -> ✓ -> Hide this -> no card after a reload. ns_step events were
//      written for the teacher, in order.
//   4. A teacher whose class has results from 10 days ago sees no card.
//   5. At 1366×768, 1024×768 and 390×844: the words are fully inside the viewport (or the
//      dialog) and never cover what they point at, at every sub-step.
//   6. Help → "Your first 5 minutes" in the teacher preview shows "Make your free class first".
// (1, the preview's card 1 and 2a, is in tests/teacher-preview-walk.test.mjs.)
//
// auth-core.js is served pointed at the emulators, with an unsigned Google credential in place
// of the popup (as in teacher-preview-walk). Skips (does not fail) without Playwright or without
// FIRESTORE_EMULATOR_HOST. NS1_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:next-step)' : false;
const SHOTS = process.env.NS1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const OLD = { uid: 'ns1_old', email: 'ns1-old@example.com', password: 'ns1-password-1', name: 'Ms. Rivera', code: 'NSOLDD' };
const GEO = { uid: 'ns1_geo', email: 'ns1-geo@example.com', password: 'ns1-password-1', name: 'Mr. Geo', code: 'NSGEOO' };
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
    initializeApp({ projectId: APP }, 'next-step-walk');
    db = getFirestore(getApp('next-step-walk'));
    adminAuth = getAuth(getApp('next-step-walk'));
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

    // Ms. Rivera: a teacher from before the card, whose class has results from 10 days ago.
    // Mr. Geo: a signed-in teacher with an empty class, for the geometry walk.
    for (const t of [OLD, GEO]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: t.password, displayName: t.name, emailVerified: true })
            .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
        await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, className: `${t.name}'s class`, createdAt: new Date(), assignedModules: t === OLD ? ['social-intelligence'] : [] });
    }
    await joinAndStart({ uid: 'ns1_old_kid', name: 'Ana', code: OLD.code, item: 'social-intelligence', at: Date.now() - 10 * 864e5 });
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

// A student who joined the class and started (maxStep 2) one item, `at` ms.
async function joinAndStart({ uid, name, code, item, at }) {
    await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', displayName: name, classroomCode: code });
    await db.doc(`artifacts/${APP}/classroom_members/${code}_${uid}`).set({ uid, classroomCode: code, displayName: name, joinedAt: new Date(at) });
    if (!item) return;
    const ts = Timestamp.fromMillis(at);
    await db.doc(`artifacts/${APP}/sessions/${uid}_${item}`).set({ uid, module: item, classroomCode: code, maxStep: 2, completed: false, startedAt: ts, lastSeenAt: ts });
    await db.doc(`artifacts/${APP}/users/${uid}/module_progress/${item}`).set({ maxStep: 2, completed: false, updatedAt: ts, lastStep: 2 });
}

// The pointer as a person sees it: its words, what the ring sits on, the box it must stay in
// (the viewport, or the open dialog it is in), and whether the words cover the target.
const pointer = (page) => page.evaluate(() => {
    const pop = document.querySelector('.agp-pop'), ring = document.querySelector('.agp-ring');
    if (!pop) return null;
    const pr = pop.getBoundingClientRect();
    const dlg = pop.closest('dialog');
    const vp = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    let box = vp;
    if (dlg) { const d = dlg.getBoundingClientRect(); box = { left: Math.max(0, d.left), top: Math.max(0, d.top), right: Math.min(innerWidth, d.right), bottom: Math.min(innerHeight, d.bottom) }; }
    const inside = pr.left >= box.left - 0.5 && pr.top >= box.top - 0.5 && pr.right <= box.right + 0.5 && pr.bottom <= box.bottom + 0.5;
    let target = null, covers = false, side = 'none';
    if (ring && !ring.hidden) {
        const rr = ring.getBoundingClientRect();
        const t = { left: rr.left + 6, top: rr.top + 6, right: rr.right - 6, bottom: rr.bottom - 6 };
        covers = pr.left < t.right - 1 && t.left < pr.right - 1 && pr.top < t.bottom - 1 && t.top < pr.bottom - 1;
        side = pr.top >= t.bottom ? 'below' : pr.bottom <= t.top ? 'above' : 'beside';
        const el = [...document.querySelectorAll('a, button')].find((e) => { const b = e.getBoundingClientRect(); return b.width && Math.abs(b.left - t.left) < 2 && Math.abs(b.top - t.top) < 2; });
        target = el ? { id: el.id, text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), asdone: el.matches('[data-asdone]'), disabled: !!el.disabled, h: el.getBoundingClientRect().height } : { id: '?', text: '' };
    }
    const x = pop.querySelector('.agp-x').getBoundingClientRect();
    return { text: pop.querySelector('.agp-words').textContent.replace(/\s+/g, ' ').trim(), inDialog: dlg ? dlg.id : null, inside, covers, side, target, x: [x.width, x.height], live: pop.querySelector('[aria-live]') ? pop.querySelector('[aria-live]').getAttribute('aria-live') : null };
});
const waitPointer = (page, re, timeout = 8000) => page.waitForFunction((src) => { const p = document.querySelector('.agp-pop'); return !!p && new RegExp(src).test(p.querySelector('.agp-words').textContent.replace(/\s+/g, ' ')); }, re.source, { timeout });
// Checks every sub-step must pass: the words in their box, off their target.
function placed(p, where) {
    assert.ok(p, `${where}: the pointer is up`);
    assert.ok(p.inside, `${where}: the words are fully inside the ${p.inDialog ? 'dialog' : 'viewport'}`);
    assert.equal(p.covers, false, `${where}: the words never cover what they point at`);
}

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

/* ================= 2 + 3: sign up -> code -> assign (0 students) -> results -> ✓ ================= */
test('NS1: the happy path, from sign-up to first results, and Hide this', { skip, timeout: 300000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="teacher"]');
    await settled(page);
    await waitCard(page, /1 of 4 See what your students get/);
    await shot(page, '1-card-1-try');

    // Sign up with Google (emulator), consent, a class name.
    await page.click('#sc-mkclass');
    await page.waitForSelector('#screen-signin', { state: 'visible', timeout: 15000 });
    await page.click('#btn-teacher-google');
    await page.waitForSelector('#screen-setup', { state: 'visible', timeout: 20000 });
    await page.check('#teacher-consent-checkbox');
    await page.fill('#setup-class-name', 'Period 3');
    await page.click('#btn-create-class');
    await page.waitForURL(/\/#class$/, { timeout: 25000 });
    await signedIn(page);
    const uid = await page.evaluate(() => window.agDash.uid);
    const code = await page.evaluate(() => window.agTeacher.code);
    await page.goto(`${base}/#home`);
    await signedIn(page);

    // Card 2b: Get your students in, with the class code; the hero drops its duplicate line.
    await waitCard(page, new RegExp(`2 of 4 Get your students in Put your class code ${code} on the projector`));
    const hero = await page.evaluate(() => {
        const vis = (el) => !!el && el.getClientRects().length > 0;
        return { blurb: vis(document.querySelector('#sc-hero-in .sc-blurb')), btns: vis(document.querySelector('#sc-hero-in .sc-btns')), meta: vis(document.querySelector('#sc-hero-in .sc-meta')) };
    });
    assert.deepEqual(hero, { blurb: false, btns: false, meta: true }, 'one message, not two: the hero keeps its stats, drops the instruction and buttons');
    await shot(page, '2-card-2b-code');
    await page.click('#ns-card [data-ns="go"]');
    await waitPointer(page, /1 of 2\s*Open your class\./);
    let p = await pointer(page);
    placed(p, 'code 1');
    assert.equal(p.target.id, 'sc-cls-btn');
    assert.equal(p.side, 'below');
    assert.equal(p.live, 'polite', 'the words are announced');
    assert.deepEqual(p.x, [44, 44], '× is 44 px');
    await shot(page, '3-pointer-class-pill');
    await page.click('#sc-cls-btn');
    await waitPointer(page, /2 of 2\s*Press Show the code on screen\./);
    p = await pointer(page);
    placed(p, 'code 2');
    await shot(page, '4-pointer-show-code');
    await page.click('#sc-clsmenu [data-t="wall"]');
    await page.waitForSelector('#wall:not([hidden])', { timeout: 8000 });
    await page.click('#btn-hide-wall');

    // Card 3 (AA-134 FS1): What should they work on? -> Pick skills -> the focus sheet -> Save ->
    // "Here's where to start" -> its Assign -> today's Assign sheet (0 students).
    await waitCard(page, /3 of 4 What should they work on\? Pick 1–3 skills, like “Spot a scam” or “Pause before replying\.”/);
    assert.equal(await page.textContent('#ns-card [data-ns="go"]'), 'Pick skills');
    await page.click('#ns-card [data-ns="go"]');
    await page.waitForSelector('#fx-sheet[open]', { timeout: 8000 });
    await shot(page, '5-focus-sheet');
    await page.click('#fx-sheet [data-fx-skill="sel.self.pause-reply"]');
    await page.click('#fx-sheet [data-fx="save"]');
    await page.waitForFunction(() => /Here’s where to start/.test((document.getElementById('fx-sheet') || {}).textContent || ''), null, { timeout: 10000 });
    await waitCard(page, /3 of 4 Give them one lesson You picked what they’ll work on\. Social Intelligence teaches it best\. Assign it and it shows first on their Home, under “From /);
    assert.equal(await page.textContent('#ns-card [data-ns="go"]'), 'See the lesson');
    await page.click('#fx-sheet .fx-sug.top [data-t="assign"]');
    await page.waitForSelector('#sc-assign[open]', { timeout: 8000 });
    assert.equal(await page.isDisabled('#sc-assign [data-asdone]'), false, 'the main button is enabled with 0 students');
    assert.match(await page.textContent('#sc-assign [data-asmode="class"] small'), /^Everyone who joins Period 3$/);
    await shot(page, '6-assign-sheet');
    const assigned = 'social-intelligence';
    await page.click('#sc-assign [data-asdone]');
    // AA-136: the sheet stays open on "Assigned" (with Also post it in Google Classroom); Done closes it.
    await page.waitForSelector('#sc-assign [data-assaved]', { timeout: 15000 });
    await page.click('#sc-assign [data-assaved]');
    await page.waitForFunction(() => !document.querySelector('#sc-assign[open]'), null, { timeout: 15000 });
    await page.waitForFunction(() => /✓ Assigned/.test((document.getElementById('fx-sheet') || {}).textContent || ''), null, { timeout: 10000 });
    await page.click('#fx-sheet .sc-sheet-f [data-fx="close"]');
    const cls = (await db.doc(`artifacts/${APP}/classrooms/${code}`).get()).data();
    const field = ['assignedModules', 'assignedGames', 'assignedSims'].find((f) => (cls[f] || []).length);
    assert.ok(field && cls[field].length === 1, `the whole-class assignment saved with an empty roster (${JSON.stringify(cls)})`);
    await page.goto(`${base}/#home`);
    await signedIn(page);
    await waitCard(page, /4 of 4 Waiting on your students Nobody has joined yet\. Their results show up here as soon as one starts\./);
    await shot(page, '7-card-4-waiting');

    // 3. A student joins and starts the lesson.
    await joinAndStart({ uid: 'ns1_kid_a', name: 'Rosa', code, item: cls[field][0], at: Date.now() });
    await page.reload();
    await signedIn(page);
    await page.waitForFunction((id) => window.agTeacher.progress(id).started > 0, assigned, { timeout: 15000 });
    await waitCard(page, /4 of 4 See your first results 1 student has started\. See who finished, and the question most of them missed\./);
    await shot(page, '8-card-4-results');
    await page.click('#ns-card [data-ns="go"]');
    await waitPointer(page, /1 of 2\s*Open Class\./);
    placed(await pointer(page), 'results 1');
    await page.click('.sc-tabs [data-sc-view="class"]');
    await waitPointer(page, /2 of 2\s*Open Reports\./);
    placed(await pointer(page), 'results 2');
    await page.click('.sc-ctabs [data-sc-view="reports"]');
    await page.waitForFunction(() => !document.querySelector('.agp-pop'), null, { timeout: 5000 });
    await page.click('.sc-tabs [data-sc-view="home"]');
    await waitCard(page, /You’re all set\. Your class is in, your first lesson is out, and you’ve seen what they did\./);
    await shot(page, '9-card-done');
    await page.click('#ns-card [data-ns="hide"]');
    await page.waitForFunction(() => { const c = document.getElementById('ns-card'); return !c || c.hidden; }, null, { timeout: 5000 });
    await page.reload();
    await signedIn(page);
    await page.waitForTimeout(1500);
    assert.equal(await cardText(page), null, 'no card after a reload');
    assert.equal(await page.locator('.agh-tcard').count(), 0, 'no tour started on the way');

    // ns_step: written for this teacher, step by step (Help's stream).
    let got = [];
    for (let i = 0; i < 30; i++) {
        const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).where('event', '==', 'ns_step').get();
        got = snap.docs.map((d) => d.data()).sort((a, b) => (a.clientTs || 0) - (b.clientTs || 0)).map((e) => `${e.meta.step}:${e.meta.event}`);
        if (got.includes('results:done')) break;
        await new Promise((r) => setTimeout(r, 500));
    }
    for (const want of ['code:show', 'code:go', 'code:done', 'assign:show', 'assign:go', 'assign:done', 'results:show', 'results:go', 'results:done']) assert.ok(got.includes(want), `ns_step ${want} was written (${got.join(', ')})`);
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

/* ================= 4: a teacher from before the card ================= */
test('NS1: a teacher whose class has results from 10 days ago sees no card', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    await signInAs(page, OLD);
    await page.waitForFunction(() => window.agTeacher.firstResultAt() > 0, null, { timeout: 15000 });
    await page.waitForTimeout(1200);
    assert.equal(await cardText(page), null, 'Ms. Rivera gets no card');
    assert.ok(JSON.parse(await page.evaluate(() => localStorage.getItem('aa_ns_v1'))).hidden, 'she starts at ✓, hidden');
    await ctx.close();
});

/* ================= 5: the words stay on screen and off their target ================= */
for (const vp of VIEWPORTS) {
    test(`NS1: the pointer fits at ${vp.width}×${vp.height}`, { skip, timeout: 180000 }, async () => {
        const ctx = await context(vp);
        let page = await ctx.newPage();
        const errors = watchErrors(page);
        // The preview: Try it, then Make my free class.
        await page.goto(`${base}/`);
        await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });
        await page.click('#welcome [data-role="teacher"]');
        await settled(page);
        await waitCard(page, /1 of 4/);
        await page.click('#ns-card [data-ns="go"]');
        await waitPointer(page, /Press Try it/);
        placed(await pointer(page), `${vp.width} try`);
        await shot(page, `geo-${vp.width}-try`);
        await page.click('.agp-x');
        await page.evaluate(() => localStorage.setItem('aa_ns_v1', JSON.stringify({ tried: Date.now() })));
        await waitCard(page, /2 of 4/);
        await page.click('#ns-card [data-ns="go"]');
        await waitPointer(page, /Press Make my free class/);
        placed(await pointer(page), `${vp.width} class`);
        await shot(page, `geo-${vp.width}-mkclass`);
        await ctx.close();

        // Signed in, empty class: the code, then the assign path into the sheet.
        await db.doc(`artifacts/${APP}/classrooms/${GEO.code}`).set({ teacherUid: GEO.uid, teacherName: GEO.name, className: `${GEO.name}'s class`, createdAt: new Date() });
        const ctx2 = await context(vp);
        page = await ctx2.newPage();
        await signInAs(page, GEO);
        await waitCard(page, /2 of 4 Get your students in/);
        await page.click('#ns-card [data-ns="go"]');
        await waitPointer(page, /Open your class/);
        placed(await pointer(page), `${vp.width} pill`);
        await page.click('#sc-cls-btn');
        await waitPointer(page, /Show the code on screen/);
        placed(await pointer(page), `${vp.width} wall`);
        await shot(page, `geo-${vp.width}-wall`);
        await page.click('.agp-x');
        await page.keyboard.press('Escape');
        await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('aa_ns_v1') || '{}'); s.codeShown = Date.now(); localStorage.setItem('aa_ns_v1', JSON.stringify(s)); });
        await waitCard(page, /3 of 4/);
        const btns = await page.evaluate(() => [...document.querySelectorAll('#ns-card [data-ns]')].map((b) => [b.getBoundingClientRect().width >= 44, b.getBoundingClientRect().height >= 44]));
        assert.deepEqual(btns, [[true, true], [true, true]], 'the card\'s buttons are at least 44 px');
        // Step 3 is the focus sheet (AA-134): it fits the viewport, and so does today's Assign sheet.
        await page.click('#ns-card [data-ns="go"]');
        await page.waitForSelector('#fx-sheet[open]', { timeout: 8000 });
        await page.waitForTimeout(300);
        const inside = (sel) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5; }, sel);
        assert.ok(await inside('#fx-sheet'), `${vp.width}: the focus sheet fits`);
        await shot(page, `geo-${vp.width}-focus`);
        await page.click('#fx-sheet [data-fx-skill="dc.safety.spot-scam"]');
        await page.click('#fx-sheet [data-fx="save"]');
        await page.waitForSelector('#fx-sheet .fx-sug.top [data-t="assign"]', { timeout: 10000 });
        await page.click('#fx-sheet .fx-sug.top [data-t="assign"]');
        await page.waitForSelector('#sc-assign[open]', { timeout: 8000 });
        await page.waitForTimeout(300);
        assert.ok(await inside('#sc-assign'), `${vp.width}: the Assign sheet fits`);
        await shot(page, `geo-${vp.width}-sheet`);
        assert.deepEqual(errors, [], 'no console errors');
        await ctx2.close();
    });
}

/* ================= 6: "Your first 5 minutes" in the preview ================= */
test('NS1: Help\'s "Your first 5 minutes" offers "Make your free class first" in the teacher preview', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="teacher"]');
    await settled(page);
    await page.click('#sc-help');
    await page.click('.agh-panel [data-agh-art="first-5-minutes"]');
    const acts = await page.evaluate(() => [...document.querySelectorAll('.agh-panel .agh-acts a, .agh-panel .agh-acts button')].map((b) => b.textContent.trim()));
    assert.ok(acts.includes('Make your free class first'), `"Make your free class first" is offered (${acts.join(' | ')})`);
    assert.ok(!acts.includes('Show me'), 'no Show me there');
    assert.equal(await page.getAttribute('.agh-panel .agh-acts a.agh-btn', 'href'), '/mission-control/?new=1');
    await shot(page, '10-help-first5-preview');
    await ctx.close();
});
