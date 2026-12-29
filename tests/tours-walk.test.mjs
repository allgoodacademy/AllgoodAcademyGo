// TOURS WALK (AA-127, TR1, 2026-12-19): the "Show me" tours survive real use, on the real
// dashboard, against the LOCAL Firebase emulators.
//
//   npm run test:tours   (starts the auth + firestore emulators, runs this file)
//
// The walks:
//   1. Welcome, teacher (started from Help since AA-132): step 1 → "See it as a student" → the tour PAUSES (no ring, no "Can't
//      see it?", the card says how to get back) → "Back to teacher view" → step 1 again → Next →
//      step 2 rings Class → Next → step 3 → Keep looking. At 1366×768, 1024×768 and 390×844.
//      The pause and the resume are recorded as help_tour events.
//   2. Your first 5 minutes (a signed-in free teacher with a class): class pill → Copy → Labs →
//      a lesson → Assign… → the card is visible INSIDE the Assign sheet, ringing its main
//      button → Save → the card rings the lesson's × → close → Class → Done. Then again on an
//      item that's already assigned (its button reads "Save to the whole class").
//   3. Assign to a group (Pro) and Save your progress (a student) still pass.
//   4. The top bar: at 768, 1024, 1100, 1280 and 1366 wide, every .sc-top button's right edge is
//      inside the viewport, in all four faces (teacher preview, a teacher's student view, a
//      signed-in teacher, a student), with and without the return-visit strip.
//   5. Insider's Help funnel: the events a first-5 run writes put step 5 before Finished, and
//      the funnel (public/insider/help-funnel.js, the same code Insider runs) counts step 5.
//
// auth-core.js is served pointed at the emulators (as in teacher-preview-walk). Skips (does not
// fail) without Playwright or without FIRESTORE_EMULATOR_HOST. TR1_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tourFunnel } from '../public/insider/help-funnel.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:tours)' : false;
const SHOTS = process.env.TR1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const FREE = { uid: 'tr1_free', email: 'tr1-free@example.com', password: 'tr1-password-1', name: 'Ms. Free', code: 'TRFREE' };
const PRO = { uid: 'tr1_pro', email: 'tr1-pro@example.com', password: 'tr1-password-1', name: 'Mr. Pro', code: 'TRPROO' };
const KIDS = [{ uid: 'tr1_kid_a', name: 'Rosa', code: FREE.code }, { uid: 'tr1_kid_b', name: 'Tomás', code: PRO.code }];
const CARD = '.agh-tcard', RING = '.agh-ring';
const VIEWPORTS = [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 390, height: 844 }];

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'tours-walk');
    db = getFirestore(getApp('tours-walk'));
    adminAuth = getAuth(getApp('tours-walk'));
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

    // Two signed-in teachers with a class each (free and Pro), one student in each class.
    for (const t of [FREE, PRO]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: t.password, displayName: t.name, emailVerified: true })
            .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
        await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, className: `${t.name}'s class`, createdAt: new Date() });
    }
    for (const k of KIDS) {
        await db.doc(`artifacts/${APP}/users/${k.uid}`).set({ role: 'student', displayName: k.name, classroomCode: k.code });
        await db.doc(`artifacts/${APP}/classroom_members/${k.code}_${k.uid}`).set({ uid: k.uid, classroomCode: k.code, displayName: k.name, joinedAt: new Date() });
    }
    await db.doc(`artifacts/${APP}/teacher_plans/${PRO.uid}`).set({ plan: 'pro', proUntil: Timestamp.fromMillis(Date.now() + 30 * 864e5) });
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
// Every help_tour the page announces (help.js dispatches 'agh:tour' for each one it records).
const recordTours = (page) => page.addInitScript(() => { window.__tours = []; window.addEventListener('agh:tour', (e) => window.__tours.push(e.detail)); });
const tours = (page) => page.evaluate(() => window.__tours.slice());

// The tour as a person sees it: the card (visible? text, and is it inside an open dialog?), and
// what the ring sits on.
const tourState = (page) => page.evaluate(({ CARD, RING }) => {
    const vis = (el) => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const card = document.querySelector(CARD), ring = document.querySelector(RING);
    let rung = null;
    if (vis(ring)) {
        // What the ring is drawn around: the element whose box is the ring's, less its 6 px.
        const r = ring.getBoundingClientRect();
        const el = [...document.querySelectorAll('[id], [data-sc-view], [data-close], [data-asdone], button, a')].find((e) => {
            const b = e.getBoundingClientRect();
            return b.width > 0 && Math.abs(b.left - 6 - r.left) < 2 && Math.abs(b.top - 6 - r.top) < 2 && Math.abs(b.width + 12 - r.width) < 2 && Math.abs(b.height + 12 - r.height) < 2;
        });
        rung = el ? { id: el.id || '', view: el.dataset.scView || '', close: el.matches('[data-close]'), asdone: el.matches('[data-asdone]'), text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) } : null;
    }
    const inDialog = card ? card.closest('dialog') : null;
    let onScreen = false, coversControl = false;
    if (vis(card)) {
        const r = card.getBoundingClientRect();
        onScreen = r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
        // Does the card sit over a control of the dialog it's in? (centre and corners)
        if (inDialog) {
            const pts = [[r.left + 4, r.top + 4], [r.right - 4, r.top + 4], [r.left + 4, r.bottom - 4], [r.right - 4, r.bottom - 4], [r.left + r.width / 2, r.top + r.height / 2]];
            card.style.visibility = 'hidden';
            coversControl = pts.some(([x, y]) => { const el = document.elementFromPoint(x, y); return !!el && inDialog.contains(el) && !!el.closest('button, a, input, label, select'); });
            card.style.visibility = '';
        }
    }
    return {
        card: vis(card), text: card ? card.textContent.replace(/\s+/g, ' ').trim() : '', ring: vis(ring), rung,
        inDialog: inDialog ? inDialog.id : null, onScreen, coversControl,
        exit: !!(card && card.querySelector('[data-agh-t="exit"]')),
    };
}, { CARD, RING });
const waitText = (page, re, timeout = 8000) => page.waitForFunction(({ sel, src }) => { const c = document.querySelector(sel); return !!c && !c.hidden && new RegExp(src).test(c.textContent); }, { sel: CARD, src: re.source }, { timeout });

async function signIn(page, t) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, t);
    await page.goto(`${base}/#home`);
    await page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready, null, { timeout: 25000 });
}

// The "See it as a student" pill: where it is, and whether a tap at its centre reaches it.
const pillState = (page) => page.evaluate(() => {
    const p = document.getElementById('sc-asstu'); const r = p.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { left: r.left, right: r.right, w: innerWidth, text: p.textContent.trim(), free: !!hit && p.contains(hit) };
});

/* ================= 1. Welcome, teacher: pause and resume ================= */
for (const vp of VIEWPORTS) {
    test(`TR1: Welcome, teacher pauses in the student view and resumes (${vp.width}×${vp.height})`, { skip, timeout: 120000 }, async () => {
        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await recordTours(page);
        await page.goto(`${base}/`);
        await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });
        await page.click('#welcome [data-role="teacher"]');
        // AA-132: "I'm a teacher" shows the Next step card; the tour is started from Help.
        await settled(page);
        await page.evaluate(() => window.AgHelp.tour('teacher-welcome', 'article'));
        await waitText(page, /Step 1 of 3/, 20000);
        let s = await tourState(page);
        assert.match(s.text, /Tap “See it as a student” for their exact view\./, 'step 1 no longer says "(top right)"');
        assert.doesNotMatch(s.text, /top right/);
        // The tour is started by hand now (AA-132), so give its card a moment to land before checking.
        let p1 = await pillState(page);
        for (let i = 0; i < 30 && !p1.free; i++) { await page.waitForTimeout(100); p1 = await pillState(page); }
        assert.ok(p1.free, 'nothing (the card included) covers "See it as a student"');
        await shot(page, `w-${vp.width}-1-step1`);

        // Do what step 1 says.
        await page.click('#sc-asstu');
        await waitText(page, /You're seeing exactly what a student sees\./);
        await page.waitForTimeout(4600);   // longer than the 4 s "Can't see it?" wait
        s = await tourState(page);
        assert.ok(s.card && s.onScreen, 'the card stays, on screen');
        assert.equal(s.ring, false, 'no ring while paused');
        assert.match(s.text, /You're seeing exactly what a student sees\. Tap Back to teacher view to finish the tour \(step 1 of 3\)\./);
        assert.doesNotMatch(s.text, /Can't see it/);
        assert.ok(s.exit, 'Exit tour is there');
        await shot(page, `w-${vp.width}-2-paused`);
        // The way back is on screen.
        const pill = await pillState(page);
        assert.equal(pill.text, 'Back to teacher view');
        assert.ok(pill.left >= 0 && pill.right <= pill.w, `"Back to teacher view" is on screen (${pill.left}–${pill.right} of ${pill.w})`);
        assert.ok(pill.free, 'nothing (the card included) covers "Back to teacher view"');

        // Back to the teacher view: step 1 again.
        await page.click('#sc-asstu');
        await waitText(page, /Step 1 of 3/);
        s = await tourState(page);
        assert.ok(s.ring, 'the ring is back');
        assert.doesNotMatch(s.text, /seeing exactly what a student sees/);

        await page.click(`${CARD} [data-agh-t="next"]`);
        await waitText(page, /Step 2 of 3/);
        await page.waitForTimeout(400);
        s = await tourState(page);
        assert.ok(s.ring && s.rung && s.rung.view === 'class', `step 2 rings the Class tab (${JSON.stringify(s.rung)})`);
        await page.click(`${CARD} [data-agh-t="next"]`);
        await waitText(page, /Step 3 of 3/);
        await page.click(`${CARD} [data-agh-act="0"]`);   // Keep looking
        await page.waitForFunction((sel) => !document.querySelector(sel), CARD, { timeout: 5000 });

        const ev = (await tours(page)).filter((e) => e.tour === 'teacher-welcome').map((e) => `${e.event}:${e.step}`);
        assert.deepEqual(ev, ['start:1', 'pause:1', 'resume:1', 'step:2', 'step:3', 'done:3'], 'pause and resume are recorded, once each');
        assert.deepEqual(errors, [], 'no console errors');
        await ctx.close();
    });
}

/* ================= 2. Your first 5 minutes ================= */
// A clean class for each walk: nothing assigned yet, and no help events from earlier runs.
async function freshClass(t) {
    await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, className: `${t.name}'s class`, createdAt: new Date() });
    for (const name of ['classroom_assignments', 'events']) {
        const snap = await db.collection(`artifacts/${APP}/${name}`).where(name === 'events' ? 'uid' : 'classroomCode', '==', name === 'events' ? t.uid : t.code).get();
        await Promise.all(snap.docs.map((d) => d.ref.delete()));
    }
}
async function first5(page, { already, tag = '' }) {
    await page.evaluate(() => window.AgHelp.tour('first5', 'article'));
    await waitText(page, /Step 1 of 5/);
    await page.click('#sc-cls-btn');
    await page.click('#sc-clsmenu [data-t="copy"]');
    await waitText(page, /Step 2 of 5/);
    await page.click('.sc-tabs [data-sc-view="labs"]');
    await waitText(page, /Step 3 of 5/);
    await page.click('.sc-view[data-v="labs"] .sc-card');
    await waitText(page, /Step 4 of 5/);
    let s = await tourState(page);
    assert.ok(s.card && s.ring, 'step 4 rings Assign… in the lesson page');
    await page.click('#sc-detail [data-t="assign"]');
    await page.waitForSelector('#sc-assign[open]', { timeout: 8000 });
    await page.waitForTimeout(500);
    s = await tourState(page);
    assert.ok(s.card, 'the card stays visible while the Assign sheet is open');
    assert.equal(s.inDialog, 'sc-assign', 'the card is inside the Assign sheet');
    assert.ok(s.onScreen, 'the card is on screen');
    assert.equal(s.coversControl, false, 'the card covers no control in the sheet');
    assert.match(s.text, /Step 4 of 5/);
    assert.match(s.text, /Leave Whole class picked and press the button at the bottom, or choose students\. Add a due date if you like\./);
    assert.ok(s.ring && s.rung && s.rung.asdone, `the ring is on the sheet's main button (${JSON.stringify(s.rung)})`);
    const btn = await page.textContent('#sc-assign [data-asdone]');
    assert.match(btn, already ? /^Save to the whole class/ : /^Assign to the whole class/);
    await shot(page, `f5${tag}-${already ? 'again' : 'first'}-4-sheet`);
    await page.click('#sc-assign [data-asdone]');
    // AA-136: the sheet stays open on "Assigned" (with Also post it in Google Classroom). The tour
    // has moved on to step 5 (close this page) and rings the open sheet's ×: press that.
    await page.waitForSelector('#sc-assign [data-assaved]', { timeout: 15000 });
    await waitText(page, /Step 5 of 5[\s\S]*Close this page, then open Class\./);
    await page.click('#sc-assign .sc-sheet-h [data-asclose]');
    await page.waitForFunction(() => !document.querySelector('#sc-assign[open]'), null, { timeout: 15000 });
    await waitText(page, /Step 5 of 5/);
    await page.waitForTimeout(500);
    s = await tourState(page);
    assert.ok(s.card, 'step 5 shows while the lesson page is still open');
    assert.match(s.text, /Close this page, then open Class\./);
    assert.ok(s.ring && s.rung && s.rung.close, `step 5 rings the lesson page's × (${JSON.stringify(s.rung)})`);
    await shot(page, `f5${tag}-${already ? 'again' : 'first'}-5-close`);
    await page.click('#sc-detail [data-close]');
    await page.waitForFunction(() => !document.querySelector('#sc-detail[open]'), null, { timeout: 8000 });
    await page.waitForTimeout(500);
    s = await tourState(page);
    assert.ok(s.ring && s.rung && s.rung.view === 'class', `then step 5 rings the Class tab (${JSON.stringify(s.rung)})`);
    assert.doesNotMatch(s.text, /Close this page/);
    await page.click('.sc-tabs [data-sc-view="class"]');
    await waitText(page, /Done ✓/);
}
for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    test(`TR1: Your first 5 minutes stays with the teacher, first assign and again (${vp.width}×${vp.height})`, { skip, timeout: 180000 }, async () => {
        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await recordTours(page);
        await freshClass(FREE);
        await signIn(page, FREE);
        await first5(page, { already: false, tag: `-${vp.width}` });
        await page.click(`${CARD} [data-agh-t="close"]`);
        await page.goto(`${base}/#home`);
        await page.waitForFunction(() => window.agDash && window.agDash.settled && window.agTeacher && window.agTeacher.ready, null, { timeout: 25000 });
        await first5(page, { already: true, tag: `-${vp.width}` });
        const ev = (await tours(page)).filter((e) => e.tour === 'first5').map((e) => `${e.event}:${e.step}`);
        const run = ['start:1', 'step:2', 'step:3', 'step:4', 'step:5', 'done:5'];
        assert.deepEqual(ev, [...run, ...run], 'both runs: every step, then done');
        assert.deepEqual(errors, [], 'no console errors');

        // 5. Insider's funnel over what was written: step 5 counted, before Finished.
        if (vp.width === 1366) {
            // The page writes its events as it goes; wait (up to 15 s) for both runs' finishes to land.
            let rows = [];
            for (let i = 0; i < 30; i++) {
                const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', FREE.uid).where('module', '==', 'help').get();
                rows = snap.docs.map((d) => d.data()).filter((e) => e.event === 'help_tour' && e.meta && e.meta.tour === 'first5')
                    .map((e) => ({ ...e, ms: e.ts ? e.ts.toMillis() : e.clientTs }));
                if (rows.filter((e) => e.meta.event === 'done').length >= 2) break;
                await new Promise((r) => setTimeout(r, 500));
            }
            const order = rows.slice().sort((a, b) => a.ms - b.ms || a.clientTs - b.clientTs).map((e) => `${e.meta.event}:${e.meta.step}`);
            const iStep5 = order.lastIndexOf('step:5'), iDone = order.lastIndexOf('done:5');
            assert.ok(iStep5 !== -1 && iDone > iStep5, `step 5 is written before the finish (${order.join(', ')})`);
            const f = tourFunnel(rows, 5);
            assert.equal(f.started, 2);
            assert.deepEqual(f.reached, [2, 2, 2, 2, 2], `every run reached step 5 (${JSON.stringify(f)})`);
            assert.equal(f.done, 2);
        }
        await ctx.close();
    });
}

/* ================= 3. The tours that already worked still do ================= */
test('TR1: Assign to a group (Pro) still passes', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await signIn(page, PRO);
    await page.evaluate(() => window.AgHelp.tour('group', 'article'));
    await waitText(page, /Step 1 of 4/);
    await page.click('.sc-tabs [data-sc-view="class"]');
    await waitText(page, /Step 2 of 4/);
    await page.click('.sc-ctabs [data-sc-view="students"]');
    await waitText(page, /Step 3 of 4/);
    await page.waitForSelector('[data-tick]', { state: 'visible', timeout: 15000 });
    await page.click('[data-tick]');
    await waitText(page, /Step 4 of 4/);
    await page.click('#btn-assign-sel');
    await waitText(page, /Done ✓/);
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

test('TR1: Save your progress (a student) still passes', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { try { localStorage.setItem('ag_space_seen', '1'); } catch (e) { /* */ } });   // no opening from space (AA-300) over what this walk presses
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="student"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="student"]');
    await settled(page);
    // Something worth keeping, so the dashboard offers a save.
    await page.evaluate(() => window.AgHelp.tour('save', 'article'));
    await waitText(page, /Step 1 of 5/);
    await page.click('#sc-av');
    await waitText(page, /Step 2 of 5/);
    await page.click('#sc-acct [data-acct="save"]');
    await waitText(page, /Step 3 of 5/);
    await page.click('[data-a="u13"]');
    await waitText(page, /Step 4 of 5/);
    await page.fill('#save-name', 'Rosa');
    await page.click('[data-a="mkcode"]');
    await waitText(page, /Step 5 of 5/, 20000);
    await page.click('#saved-it');
    await waitText(page, /Done ✓/);
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

/* ================= 4. The top bar fits ================= */
// The widths the work item names, plus the edges of each collapse step (and a small tablet).
const WIDTHS = process.env.TR1_SWEEP ? [320, 360, 390, 414, 640, ...Array.from({ length: 129 }, (_, k) => 641 + k * 10)] : [320, 360, 390, 414, 640, 700, 768, 780, 781, 850, 900, 901, 960, 1000, 1001, 1024, 1041, 1091, 1100, 1181, 1200, 1201, 1280, 1300, 1341, 1366, 1440, 1441, 1920];   // TR1_SWEEP=1: every 10 px, 641 to 1921
// AA-129: six tabs since Videos. 780/781 and 900/901 are either side of the tabs' own row (now up
// to 900), and 1000/1001, 1200/1201 and 1440/1441 are where the tab pills tighten.
// Every button and link in .sc-top that is shown: its right edge (and left edge) in the viewport.
const overflow = (page) => page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.sc-top a, .sc-top button').forEach((el) => {
        if (el.closest('[hidden]') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return;
        if (el.closest('.sc-tabs') && getComputedStyle(el.closest('.sc-tabs')).position === 'fixed') { /* the phone's bottom bar */ }
        const r = el.getBoundingClientRect();
        if (r.width === 0) return;
        if (r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${el.id || el.className || el.tagName} ${Math.round(r.left)}–${Math.round(r.right)}`);
    });
    // Nothing overlaps: the avatar, Comms and the pills don't sit on each other or on the tabs.
    const box = (id) => { const e = document.getElementById(id); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; };
    const ids = ['sc-cls-btn', 'sc-mkclass', 'sc-asstu', 'sc-savepill', 'sc-srch-box', 'sc-srch-btn', 'sc-help', 'sc-comms', 'sc-av'];   // AA-160: the search box or its button
    const tabs = document.querySelector('.sc-tabs');
    const tb = tabs && getComputedStyle(tabs).position !== 'fixed' ? tabs.getBoundingClientRect() : null;
    const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    ids.forEach((a, i) => { ids.slice(i + 1).forEach((b) => { if (hit(box(a), box(b))) out.push(`${a} overlaps ${b}`); }); if (hit(box(a), tb)) out.push(`${a} overlaps the tabs`); });
    // AA-160: when something is off, say how the search box fitted itself and what the bar holds.
    if (out.length) out.push(`(search fit: ${(document.getElementById('sc-srch') || { dataset: {} }).dataset.fit}; ${[...document.querySelectorAll('.sc-brand, .sc-tabs, .sc-me > *')].filter((e) => e.getClientRects().length).map((e) => `${e.id || e.className.split(' ')[0]} ${Math.round(e.getBoundingClientRect().left)}+${Math.round(e.getBoundingClientRect().width)}`).join(', ')}; fonts ${document.fonts ? document.fonts.status : '?'})`);
    return out;
});
async function faces(ctx) {
    // Teacher preview, then its student view (same page), then a student; a signed-in teacher.
    const page = await ctx.newPage();
    return page;
}
test('TR1: the top bar fits at every width, in all four faces, with and without the strip', { skip, timeout: 300000 }, async () => {
    const problems = [];
    const check = async (page, face) => {
        // The bar this measures is the six-tab one (Videos is the newest tab, AA-129).
        assert.ok(await page.evaluate(() => [...document.querySelectorAll('.sc-tabs .sc-tab')].some((a) => /Videos/.test(a.textContent))), `${face}: the Videos tab is in the bar`);
        for (const strip of [false, true]) {
            await page.evaluate((on) => document.documentElement.classList.toggle('wl-strip-on', on), strip);
            for (const w of WIDTHS) {
                await page.setViewportSize({ width: w, height: 768 });
                if (face === 'student') await page.evaluate(() => { document.getElementById('sc-savepill').hidden = false; });   // the widest student bar
                await page.waitForTimeout(120);
                // AA-160: the search box fits itself to the bar within a frame or two of a change.
                await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
                const o = await overflow(page);
                if (o.length) problems.push(`${face}${strip ? ' + strip' : ''} @${w}: ${o.join('; ')}`);
                if (SHOTS && (w === 1024 || w === 768 || w === 700)) await shot(page, `top-${face.replace(/\W+/g, '-')}${strip ? '-strip' : ''}-${w}`);
            }
        }
        await page.evaluate(() => document.documentElement.classList.remove('wl-strip-on'));
    };
    // Teacher preview and a teacher's student view.
    let ctx = await context();
    let page = await faces(ctx);
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="teacher"]');
    await settled(page);   // AA-132: no tour starts on its own any more
    await check(page, 'teacher preview');
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.click('#sc-asstu');
    await page.waitForFunction(() => /Back to teacher view/.test(document.getElementById('sc-asstu').textContent), null, { timeout: 10000 });
    await check(page, "teacher's student view");
    await ctx.close();
    // A student.
    ctx = await context();
    page = await faces(ctx);
    await page.addInitScript(() => { try { localStorage.setItem('ag_space_seen', '1'); } catch (e) { /* */ } });   // no opening from space (AA-300) over what this walk presses
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="student"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="student"]');
    await settled(page);
    await check(page, 'student');
    await ctx.close();
    // A signed-in teacher, with a long class name (the class pill is the widest thing in the bar).
    await db.doc(`artifacts/${APP}/classrooms/${PRO.code}`).set({ name: 'Period 3 · Digital Citizenship and AI, room 214' }, { merge: true });
    ctx = await context();
    page = await faces(ctx);
    await signIn(page, PRO);
    assert.equal(await page.textContent('#sc-cls-btn .cn'), 'Period 3 · Digital Citizenship and AI, room 214', 'the class pill has the long name');
    await check(page, 'signed-in teacher');
    await ctx.close();
    assert.deepEqual(problems, [], 'nothing in the top bar runs off the screen or overlaps');
});
