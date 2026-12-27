// NO STUDENT MESSAGES WALK (TO1, AA-193). Against the LOCAL Firebase emulators only.
//
//   npm run test:no-student-messages   (starts the auth + firestore emulators, runs this file)
//
//   1. A student's dashboard, a lab, a game, a simulation, a story and the Español hub show no
//      message button and nothing to type in; ?help-do=open-comms can't open one either; a write
//      straight to `messages` from that student's session is refused.
//   2. A teacher's dashboard still has Comms, and Write to the team saves a message.
//   3. The public form (For teachers) still sends on a browser a student uses: from a separate
//      visitor session, so neither the message nor the student's session names the other.
//
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './helpers/ai-lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:no-student-messages)' : false;
const APP = 'allgood-academy';
const TEACHER = { uid: 'to1_teacher', email: 'to1-teacher@example.org', password: 'to1-password-1', name: 'UAT-TEST Teacher' };

const DASH = fileURLToPath(new URL('../public/dashboard/index.html', import.meta.url));
let srv, base, browser, db, root, messages;
before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'to1-walk');
    db = getFirestore(getApp('to1-walk'));
    const adminAuth = getAuth(getApp('to1-walk'));
    root = db.doc(`artifacts/${APP}`);
    messages = async () => (await root.collection('messages').get()).docs.map((d) => d.data());
    for (const d of (await root.collection('messages').get()).docs) await d.ref.delete();
    await adminAuth.deleteUser(TEACHER.uid).catch(() => {});
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true });
    await root.collection('users').doc(TEACHER.uid).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, isGuest: false, classroomCode: 'TX1CLS', teacherConsent: { acceptedAt: Timestamp.now(), version: 'v1' } });
    await root.collection('classrooms').doc('TX1CLS').set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, name: 'Period 1', createdAt: Timestamp.now() });
    ({ srv, base } = await serve());
    browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context() {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
    const [fh, fp] = EMU.split(':');
    const js = await readFile(new URL('../public/js/auth-core.js', import.meta.url), 'utf8');
    const hooked = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + `const emuA = (a) => { connectAuthEmulator(a, 'http://${AUTH_EMU}', { disableWarnings: true }); return a; }, emuD = (d) => { connectFirestoreEmulator(d, '${fh}', ${Number(fp)}); return d; };\n`
        + js.replace('const auth = getAuth(app);', 'const auth = emuA(getAuth(app));')
            .replace('const db = getFirestore(app);', 'const db = emuD(getFirestore(app));')
            .replace('auth: initializeAuth(own, { persistence: inMemoryPersistence }), db: getFirestore(own)', 'auth: emuA(initializeAuth(own, { persistence: inMemoryPersistence })), db: emuD(getFirestore(own))');
    assert.equal((hooked.match(/emu[AD]\((getAuth|getFirestore|initializeAuth)/g) || []).length, 4, 'auth-core.js still has the four lines this walk points at the emulators');
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.pathname === '/js/auth-core.js') return r.fulfill({ status: 200, contentType: 'text/javascript', body: hooked });
        if (/pageview/.test(u.pathname)) return r.abort();
        if (u.pathname === '/' && r.request().url().startsWith(base)) return r.fulfill({ status: 200, contentType: 'text/html', path: DASH });   // firebase.json's rewrite
        return r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU ? r.continue() : r.abort();
    });
    return ctx;
}
const uidOf = async (page) => { await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser, null, { timeout: 30000 }); return page.evaluate(() => window.AuthCore.auth.currentUser.uid); };
// Anything on the page that opens a message box, or a box to write in. Case filters and code
// boxes are one-line inputs with other jobs, so a message box is a <textarea> or Comms itself.
const ways = (page) => page.evaluate(() => [...document.querySelectorAll('textarea, [contenteditable="true"], #message-modal, #comms-compose-btn, #sc-comms, #commsBtn, [onclick*="Message"], [onclick*="Comms"]')]
    .filter((el) => el.checkVisibility()).map((el) => el.id || el.outerHTML.slice(0, 80)));

test('a student has no way to write to us, and the database refuses one', { skip, timeout: 180000 }, async () => {
    const ctx = await context(), page = await ctx.newPage();
    for (const url of ['/dashboard/', '/jsh/digital-decisions-lab/social-intelligence/', '/jsh/room-to-think-lab/ten-voices-one-source/', '/educational-games/digital-decisions/', '/educational-games/takethebait/', '/simulations/wolves-and-deer/', '/simulations/watercycle/', '/espanol/el-mundial/', '/espanol/']) {
        await page.goto(base + url);
        await page.waitForLoadState('load');
        if (url === '/dashboard/') {
            await page.evaluate(() => window.AuthCore.startSession());
            await page.waitForSelector('#sc-comms', { state: 'attached', timeout: 30000 });
        }
        await page.waitForTimeout(800);
        assert.deepEqual(await ways(page), [], `${url}: nothing to write to us with`);
    }
    await page.goto(`${base}/dashboard/?help-do=open-comms`);
    const uid = await uidOf(page);
    await page.evaluate(() => window.AuthCore.markEngaged());   // the first tap writes the student's profile
    for (let i = 0; i < 60 && !(await root.collection('users').doc(uid).get()).exists; i++) await page.waitForTimeout(250);
    await page.waitForTimeout(1500);
    assert.deepEqual(await ways(page), [], 'the old Help link opens nothing for a student');
    const tries = await page.evaluate(async () => {
        const { collection, addDoc, doc, setDoc } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
        const A = window.AuthCore, uid = A.auth.currentUser.uid, out = [];
        const go = async (f) => { try { await f(); out.push('written'); } catch (e) { out.push(e.code); } };
        await go(() => A.sendMessage({ text: 'hi', source: 'Dashboard' }));
        for (const source of ['About', 'For teachers', 'Allgood OS landing page']) await go(() => addDoc(collection(A.db, 'artifacts', A.appId, 'messages'), { senderUid: uid, message: 'hi', source }));
        await go(() => setDoc(doc(A.db, 'artifacts', A.appId, 'course_feedback', `${uid}_the-dig`), { uid, name: 'x', gameName: 'The Dig', rating: 5, feedback: 'hi', source: 'lesson' }));
        return out;
    });
    assert.deepEqual(tries, Array(5).fill('permission-denied'));
    assert.deepEqual(await messages(), [], 'no message was written');
    assert.ok((await root.collection('users').doc(uid).get()).exists, 'that session was a student with a profile');
    await ctx.close();
});

test('a teacher can still write to the team from Comms', { skip, timeout: 120000 }, async () => {
    const ctx = await context(), page = await ctx.newPage();
    await page.goto(`${base}/mission-control/`);
    await page.waitForSelector('#teacher-email', { state: 'visible', timeout: 30000 });
    await page.fill('#teacher-email', TEACHER.email);
    await page.fill('#teacher-password', TEACHER.password);
    await page.click('#btn-email-submit');
    await page.waitForFunction(() => document.documentElement.classList.contains('ag-sc-teacher'), null, { timeout: 30000 });
    await page.locator('#sc-comms').click({ timeout: 30000 });
    await page.click('#comms-compose-btn');
    await page.fill('#message-input', 'UAT-TEST: the reports page is slow');
    await page.click('#btn-send-message');
    let got = [];
    for (let i = 0; i < 40 && !got.length; i++) { got = await messages(); if (!got.length) await page.waitForTimeout(250); }
    assert.equal(got.length, 1);
    assert.equal(got[0].senderUid, TEACHER.uid);
    assert.equal(got[0].message, 'UAT-TEST: the reports page is slow');
    await ctx.close();
});

test('the For teachers form still sends, never from the student session in that browser', { skip, timeout: 120000 }, async () => {
    const ctx = await context(), page = await ctx.newPage();
    await page.goto(`${base}/dashboard/`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 30000 });
    await page.evaluate(() => window.AuthCore.startSession());
    const student = await uidOf(page);
    const before = (await messages()).length;
    await page.goto(`${base}/for-teachers/#message`);
    await page.waitForSelector('.cf textarea');
    await page.waitForTimeout(2700);   // form-guard.js's minimum fill time
    await page.fill('.cf textarea', 'UAT-TEST: can we pilot this?');
    await page.click('.cf button[type=submit]');
    await page.waitForSelector('.cf-thanks', { timeout: 30000 });
    const got = (await messages()).filter((m) => m.source === 'For teachers');
    assert.equal((await messages()).length, before + 1);
    assert.equal(got.length, 1);
    assert.notEqual(got[0].senderUid, student, 'not the student session');
    assert.ok(!(await root.collection('users').doc(got[0].senderUid).get()).exists, 'a visitor has no profile');
    assert.equal(await uidOf(page), student, 'the browser is still the same student');
    await ctx.close();
});
