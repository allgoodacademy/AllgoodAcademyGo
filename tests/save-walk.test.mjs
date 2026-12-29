// SAVE WALK (IW1, AA-162): a student saves their progress and is told it worked, on the real
// dashboard, against the LOCAL Firebase emulators.
//
//   npm run test:save-walk   (starts the auth + firestore emulators, runs this file)
//
//   - Save code, at 390, 1024 and 1366 wide: "Your progress is saved." on screen and announced,
//     the screenshot reminder still there, and the code opens the same student on a new device.
//   - A failed save never says "saved"; a slow one says "Still working" after 8 seconds.
//   - AA-167: the name step refused or stalled still shows the code; a dropped reply is found
//     on the next press; pressing again when already saved shows the same code. Each code opens
//     the same student, with their progress, on a new device.
//   - AA-197: a nickname write that reaches the server just after the link, or a session that ends
//     at that moment, never costs the student the code (nor signs out a teacher making an account);
//     nor does a sign-in check that takes longer than the page waits for it.
//   - Google, with a STAND-IN for the Google window (the popup call in auth-core.js is
//     replaced; the link itself is a real one against the Auth emulator): waiting label, window
//     closed, failure, slow, first save's confirmation, and an account that already has a save.
//   - AA-200: Google again, for a student and a teacher, with a nickname write that crosses the link,
//     whether or not the link ends older sign-in tokens, and an account that already has a save.
//   - The checkmark's fade is off under reduced motion and Motion: Less; new buttons are 44px.
//
// auth-core.js is served pointed at the emulators (as in tours-walk). Skips (does not fail)
// without Playwright or without FIRESTORE_EMULATOR_HOST. SAVE_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:save-walk)' : false;
const SHOTS = process.env.SAVE_SHOTS || '';
const WAIT = 30000;
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SIZES = [{ width: 390, height: 844 }, { width: 1024, height: 768 }, { width: 1366, height: 768 }];
const SAVED = 'Your progress is saved.';
const SAVED_GOOGLE = 'Your progress is saved to your Google account.';
const STILL = 'Still working. Keep this window open.';
const AUTH_CALLS = /identitytoolkit\.googleapis\.com/;

let srv, base, browser, authCore, studentSave;

before(async () => {
    if (skip) return;
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/);
    assert.match(authCore, /connectFirestoreEmulator\(db/);
    // The stand-in: window.__google() is "the Google window" (resolve = the student picked an
    // account, reject = closed or failed). Everything else is the real code.
    const standIn = (src) => {
        assert.match(src, /\blinkWithPopup,/);
        return src.replace(/\blinkWithPopup,/, '') + `\nasync function linkWithPopup(user) {
            const who = await window.__google();
            const idToken = JSON.stringify({ sub: who, email: who + '@example.com', email_verified: true });
            try {
                return await linkWithCredential(user, GoogleAuthProvider.credential(idToken));
            } catch (e) {
                // A real popup's error carries the Google credential (credentialFromError reads it).
                e.customData = { ...e.customData, _tokenResponse: { oauthIdToken: idToken } };
                throw e;
            }
        }\n`;
    };
    authCore = standIn(authCore);
    studentSave = await readFile(join(ROOT, 'js/student-save.js'), 'utf8');
    assert.doesNotMatch(studentSave, /linkWithPopup/, 'a Google link goes through AuthCore.linkGoogle (AA-200)');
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
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// A student on a new device, past the welcome card, with the dashboard settled.
async function student({ width = 1366, height = 768, reducedMotion = 'reduce' } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion, deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        return r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host) ? r.continue() : r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/student-save.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: studentSave }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    await ctx.addInitScript(() => { try { (localStorage.setItem('ag_role', 'student'), localStorage.setItem('ag_space_seen', '1')); } catch (e) { /* about:blank */ } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${base}/`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: WAIT });
    return { ctx, page, errors };
}
async function openSheet(page, age) {
    await page.evaluate(() => window.agDash.openSave('save'));
    await page.locator(`[data-a="${age}"]`).click();
}
async function askForCode(page, name = 'Uat-Test') {
    await openSheet(page, 'u13');
    await page.fill('#save-name', name);
    await page.locator('[data-a="mkcode"]').click();
}
async function until(ok, ms = 10000) {
    const t0 = Date.now();
    while (!ok()) { assert.ok(Date.now() - t0 < ms, `not within ${ms}ms: ${ok}`); await new Promise((r) => setTimeout(r, 20)); }
}
const sheetText = (page) => page.locator('#save-modal .sheet').innerText();
const announced = (page, text) => page.waitForFunction((t) => document.getElementById('save-live').textContent === t, text, { timeout: 5000 });
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const uid = (page) => page.evaluate(() => window.AuthCore.auth.currentUser.uid);
// Tall enough, on screen, and the thing a tap there would hit (nothing covers it).
async function tappable(page, selector) {
    const b = page.locator(selector);
    await b.scrollIntoViewIfNeeded();
    const r = await b.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return { h: box.height, w: box.width, clear: el === hit || el.contains(hit), side: document.documentElement.scrollWidth - innerWidth };
    });
    assert.ok(r.h >= 43.99 && r.w >= 43.99, `${selector} is ${r.w}x${r.h}`);
    assert.ok(r.clear, `${selector} is covered`);
    assert.ok(r.side <= 0, `sideways scroll of ${r.side}px`);
}
// The stand-in holds until the test answers it, and notes whether it opened on the click.
const holdGoogle = (page) => page.evaluate(() => {
    window.__google = () => new Promise((resolve, reject) => {
        window.__onClick = navigator.userActivation.isActive;
        window.__pick = resolve;
        window.__fail = (code) => reject(Object.assign(new Error(code), { code }));
    });
});

for (const size of SIZES) {
    test(`save code at ${size.width}: says saved, and the code opens the same student elsewhere`, { skip }, async () => {
        const { ctx, page, errors } = await student(size);
        await openSheet(page, 'u13');
        await page.fill('#save-name', 'Uat-Test');
        await tappable(page, '[data-a="mkcode"]');
        await page.locator('[data-a="mkcode"]').click();
        await page.locator('#big-code').waitFor({ timeout: WAIT });
        assert.ok(await page.locator('#save-sheet .saved', { hasText: SAVED }).isVisible());
        await announced(page, SAVED);
        assert.match(await sheetText(page), /Take a screenshot or write this down/);
        const code = (await page.locator('#big-code').innerText()).trim();
        const me = await uid(page);
        await shot(page, `code-${size.width}`);
        await page.locator('#saved-it:not([disabled])').click({ timeout: 10000 });
        await page.waitForSelector('#save-modal', { state: 'hidden' });
        assert.deepEqual(errors, []);
        await ctx.close();

        const next = await student(size);
        await next.page.evaluate(() => window.agDash.openSave('have'));
        await next.page.fill('#have-code', code);
        await next.page.locator('[data-a="open"]').click();
        await next.page.waitForFunction((id) => window.agDash && window.agDash.saveState === 'code' && window.AuthCore.auth.currentUser.uid === id, me, { timeout: WAIT });
        await next.ctx.close();
    });
}

test('a failed save code never says saved, and the button comes back', { skip }, async () => {
    const { ctx, page } = await student();
    await page.route(AUTH_CALLS, (r) => r.abort());
    await askForCode(page);
    await page.locator('#save-msg', { hasText: 'Check your internet connection' }).waitFor({ timeout: WAIT });
    assert.equal(await page.locator('[data-a="mkcode"]').innerText(), 'Get my save code');
    assert.ok(await page.locator('[data-a="mkcode"]').isEnabled());
    assert.doesNotMatch(await sheetText(page), /saved/i);
    assert.equal(await page.locator('#save-live').textContent(), '');
    await ctx.close();
});

test('a slow save code says Still working after 8 seconds, then saved', { skip }, async () => {
    const { ctx, page } = await student();
    await page.route(AUTH_CALLS, async (r) => { await new Promise((ok) => setTimeout(ok, 10000)); await r.continue(); });
    await askForCode(page);
    await page.waitForTimeout(6000);
    assert.equal(await page.locator('#save-msg').innerText(), '', 'not before 8 seconds');
    await page.locator('#save-msg', { hasText: STILL }).waitFor({ timeout: 4000 });
    assert.doesNotMatch(await sheetText(page), /progress is saved/i);
    await shot(page, 'code-slow');
    await page.unroute(AUTH_CALLS);
    await page.locator('#big-code').waitFor({ timeout: WAIT });
    await announced(page, SAVED);
    assert.doesNotMatch(await sheetText(page), /Still working/);
    await ctx.close();
});

// --- AA-167: never lose a code --------------------------------------------------------------
const LINK = /accounts:signUp/;
// Something this student has finished, so "the same progress" is something to look at.
const finishSomething = (page) => page.evaluate(async () => {
    await window.AuthCore.saveModuleProgress('uat-test-walk', { done: 'yes' });
});
// The code on screen opens this student, and what they finished, on a second fresh browser.
async function opensElsewhere(code, me) {
    const next = await student();
    await next.page.evaluate(() => window.agDash.openSave('have'));
    await next.page.fill('#have-code', code);
    await next.page.locator('[data-a="open"]').click();
    await next.page.waitForFunction((id) => window.agDash && window.agDash.saveState === 'code' && window.AuthCore.auth.currentUser.uid === id, me, { timeout: WAIT });
    const progress = await next.page.evaluate(() => window.AuthCore.loadModuleProgress('uat-test-walk'));
    assert.equal(progress && progress.done, 'yes', 'progress came along');
    await next.ctx.close();
}
async function shownSaved(page) {
    await page.locator('#big-code').waitFor({ timeout: WAIT });
    assert.ok(await page.locator('#save-sheet .saved', { hasText: SAVED }).isVisible());
    await announced(page, SAVED);
    return (await page.locator('#big-code').innerText()).trim();
}

test('a refused name step still shows the code and says saved', { skip }, async () => {
    const { ctx, page, errors } = await student();
    await finishSomething(page);
    const me = await uid(page);
    await page.evaluate(() => { window.AuthCore.writeStudentProfile = async () => { throw new Error('uat: name refused'); }; });
    await askForCode(page);
    const code = await shownSaved(page);
    assert.deepEqual(errors, []);
    await ctx.close();
    await opensElsewhere(code, me);
});

test('a stalled name step shows the code within about 5 seconds', { skip }, async () => {
    const { ctx, page } = await student();
    await finishSomething(page);
    const me = await uid(page);
    // The database stops answering; sign-in still works.
    let held = 0;
    await page.route((u) => u.host === EMU, () => { held += 1; });
    const from = Date.now();
    await askForCode(page);
    const code = await shownSaved(page);
    assert.ok(Date.now() - from < 5000, `${Date.now() - from}ms`);
    assert.ok(held > 0, 'the name step really was stalled');
    await ctx.close();
    await opensElsewhere(code, me);
});

test('a reply lost after the server saved: the next press finds the same code and student', { skip }, async () => {
    const { ctx, page } = await student();
    await finishSomething(page);
    const me = await uid(page);
    let linked = 0;
    await page.route(LINK, async (r) => { const res = await r.fetch(); if (res.ok()) linked += 1; await r.abort('connectionreset'); });
    await askForCode(page);
    await page.locator('#save-msg', { hasText: 'Check your internet connection' }).waitFor({ timeout: WAIT });
    assert.equal(linked, 1, 'the server did save it');
    assert.equal(await page.locator('#big-code').count(), 0);
    assert.doesNotMatch(await sheetText(page), /saved/i);
    await page.unroute(LINK);
    await page.locator('[data-a="mkcode"]').click();
    const code = await shownSaved(page);
    assert.equal(await uid(page), me, 'the same account');
    assert.equal(await page.evaluate(() => window.StudentSave.shownCode()), code);
    await ctx.close();
    await opensElsewhere(code, me);
});

test('a link that never reached the server: the next press saves this student', { skip }, async () => {
    const { ctx, page } = await student();
    await finishSomething(page);
    const me = await uid(page);
    await page.route(LINK, (r) => r.abort());
    await askForCode(page);
    await page.locator('#save-msg', { hasText: 'Check your internet connection' }).waitFor({ timeout: WAIT });
    assert.equal(await page.locator('#big-code').count(), 0);
    assert.doesNotMatch(await sheetText(page), /saved/i);
    await page.unroute(LINK);
    await page.locator('[data-a="mkcode"]').click();
    const code = await shownSaved(page);
    assert.equal(await uid(page), me);
    await ctx.close();
    await opensElsewhere(code, me);
});

// --- AA-197: the first tap's nickname write and the save, at the same moment -------------------
// The first tap starts a nickname write to the student's account (auth-core.js, startSession). The
// link ends the old session's token, so a nickname write sent before it and read after it is refused
// (TOKEN_EXPIRED), and the Firebase SDK then signs the student out: saved, under a code nobody saw.
// Here the nickname write is held until the link has landed, or 2 seconds if the link waits for it.
async function nicknameArrivesLate(page) {
    const seen = { updates: 0 };
    let landed;
    const link = new Promise((ok) => { landed = ok; });
    await page.route(LINK, async (r) => {
        if (!(r.request().postDataJSON() || {}).idToken) { await r.continue(); return; }
        const res = await r.fetch();
        landed();
        await new Promise((ok) => setTimeout(ok, 400));
        await r.fulfill({ response: res });
    });
    await page.route(/accounts:update/, async (r) => {
        seen.updates += 1;
        await Promise.race([link, new Promise((ok) => setTimeout(ok, 2000))]);
        await r.continue();
    });
    // The server ends old tokens by the second: a student has been here longer than that.
    await page.waitForTimeout(1100);
    return seen;
}

test('a nickname write still on its way when the code is made never signs the student out', { skip }, async () => {
    const { ctx, page, errors } = await student();
    await finishSomething(page);
    const me = await uid(page);
    const seen = await nicknameArrivesLate(page);
    await openSheet(page, 'u13');
    await page.fill('#save-name', 'Uat-Test');
    await until(() => seen.updates > 0);
    await page.locator('[data-a="mkcode"]').click();
    const code = await shownSaved(page);
    assert.equal(await uid(page), me, 'still the same student');
    assert.deepEqual(errors, []);
    await ctx.close();
    await opensElsewhere(code, me);
});

test('a session that ends just as the code is made: the code still shows, for the same student', { skip }, async () => {
    const { ctx, page } = await student();
    await finishSomething(page);
    const me = await uid(page);
    await page.route(LINK, async (r) => {
        const res = await r.fetch();
        await page.evaluate(() => window.AuthCore.signOut(window.AuthCore.auth));
        await r.fulfill({ response: res });
    });
    await askForCode(page);
    const code = await shownSaved(page);
    assert.equal(await uid(page), me);
    await ctx.close();
    await opensElsewhere(code, me);
});

test('a teacher making an account with an email, with that same late write, stays signed in', { skip }, async () => {
    const { ctx, page } = await student();
    const me = await uid(page);
    const seen = await nicknameArrivesLate(page);
    await page.evaluate(() => window.AuthCore.markEngaged());
    await until(() => seen.updates > 0);
    await page.evaluate((e) => window.AuthCore.teacherEmailSignIn(e, 'uat-password-1', 'create'), `uat-test-late-${Date.now()}@example.com`);
    assert.equal(await page.evaluate(() => (window.AuthCore.auth.currentUser || {}).uid), me);
    await ctx.close();
});

// --- AA-200: the same late nickname write and a GOOGLE link ------------------------------------
// The Google window has to open on the click, so this link can't wait its turn. The Auth emulator
// does not end older tokens on a Google link. Firebase documents that an email change ends them, and
// a first Google link gives the account its email, so these run both ways: as the emulator does it,
// and `ends`: every older token ended as the link lands (the emulator's own admin call).
const IDP = /accounts:signInWithIdp/;
const isLink = (r) => !!(r.request().postDataJSON() || {}).idToken;
async function endOlderTokens({ localId, idToken }) {
    const { iat } = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url'));
    const res = await fetch(`http://${AUTH_EMU}/identitytoolkit.googleapis.com/v1/projects/allgood-academy/accounts:update`, {
        method: 'POST', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
        body: JSON.stringify({ localId, validSince: String(iat) }),
    });
    assert.ok(res.ok, await res.text());
}
// Holds each nickname write until Google's answer is in (`after`: the link, or for an account that
// already has a save, the sign-in that follows it). `refused` counts the ones the server turned away.
async function lateNickname(page, { ends, after = 'link' }) {
    const seen = { updates: 0, refused: 0, done: 0 };
    let landed;
    const google = new Promise((ok) => { landed = ok; });
    await page.route(IDP, async (r) => {
        const link = isLink(r);
        const res = await r.fetch();
        const body = await res.json();
        if (link && ends && body.idToken) await endOlderTokens(body);
        if (link === (after === 'link')) { landed(); await new Promise((ok) => setTimeout(ok, 300)); }
        await r.fulfill({ response: res });
    });
    await page.route(/accounts:update/, async (r) => {
        seen.updates += 1;
        await Promise.race([google, new Promise((ok) => setTimeout(ok, 3000))]);
        const res = await r.fetch();
        if (!res.ok()) seen.refused += 1;
        await r.fulfill({ response: res });
        seen.done += 1;
    });
    await page.waitForTimeout(1100);   // tokens are ended by the second
    return seen;
}
const rename = (page, name) => page.evaluate((n) => { window.AuthCore.writeStudentProfile(window.AuthCore.auth.currentUser, { displayName: n }); }, name);
const nameNow = (page) => page.evaluate(() => (window.AuthCore.auth.currentUser || {}).displayName);

for (const ends of [false, true]) {
    const how = ends ? 'older tokens ended' : 'as the emulator links';
    test(`Google save, a nickname write already on its way (${how}): saved, same student, no error`, { skip }, async () => {
        const { ctx, page, errors } = await student();
        await finishSomething(page);
        const me = await uid(page);
        const seen = await lateNickname(page, { ends });
        await openSheet(page, 'o13');   // the first tap starts the nickname write
        await until(() => seen.updates > 0);
        await holdGoogle(page);
        await page.locator('[data-a="gsave"]').click();
        assert.equal(await page.evaluate(() => window.__onClick), true, 'the window opens on the click itself');
        await page.evaluate((w) => window.__pick(w), `uat-test-late-${Date.now()}-${Math.random()}`);
        await page.locator('#save-title', { hasText: SAVED_GOOGLE }).waitFor({ timeout: WAIT });
        await until(() => seen.done === seen.updates);
        await page.waitForTimeout(300);
        assert.equal(seen.refused > 0, ends, 'the write really was refused only when the link ends tokens');
        assert.equal(await page.evaluate(() => (window.AuthCore.auth.currentUser || {}).uid), me, 'still the same student');
        assert.deepEqual(errors, []);
        assert.ok(await nameNow(page), 'and the nickname got there in the end');
        await page.reload();
        await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: WAIT });
        assert.equal(await uid(page), me, 'and after a reload');
        assert.equal(await page.evaluate(() => window.agDash.saveState), 'google');
        assert.equal(await page.evaluate(async () => (await window.AuthCore.loadModuleProgress('uat-test-walk')).done), 'yes');
        await ctx.close();
    });

    test(`Google save, a nickname write that starts while the window is open (${how}): saved, same student, name kept`, { skip }, async () => {
        const { ctx, page } = await student();
        await openSheet(page, 'o13');
        await page.waitForFunction(() => window.AuthCore.auth.currentUser.displayName, null, { timeout: WAIT });
        const me = await uid(page);
        const seen = await lateNickname(page, { ends });
        await holdGoogle(page);
        await page.locator('[data-a="gsave"]').click();
        await rename(page, 'Uat-Test-Late');
        await page.waitForTimeout(700);
        await page.evaluate((w) => window.__pick(w), `uat-test-open-${Date.now()}-${Math.random()}`);
        await page.locator('#save-title', { hasText: SAVED_GOOGLE }).waitFor({ timeout: WAIT });
        await until(() => seen.updates > 0 && seen.done === seen.updates);
        await page.waitForTimeout(300);
        assert.equal(await page.evaluate(() => (window.AuthCore.auth.currentUser || {}).uid), me);
        assert.equal(seen.refused > 0, ends);
        assert.equal(await nameNow(page), 'Uat-Test-Late');
        await ctx.close();
    });

    test(`teacher Google sign-in with that same late write (${how}): stays signed in, same account`, { skip }, async () => {
        const { ctx, page } = await student();
        const me = await uid(page);
        const seen = await lateNickname(page, { ends });
        await page.evaluate(() => window.AuthCore.markEngaged());
        await until(() => seen.updates > 0);
        const got = await page.evaluate(async (w) => { window.__google = async () => w; return (await window.AuthCore.teacherGoogleSignIn()).uid; }, `uat-test-teacher-${Date.now()}-${Math.random()}`);
        await until(() => seen.done === seen.updates);
        await page.waitForTimeout(300);
        assert.equal(got, me);
        assert.equal(seen.refused > 0, ends);
        assert.equal(await page.evaluate(() => (window.AuthCore.auth.currentUser || {}).uid), me);
        const profile = await page.evaluate((id) => window.AuthCore.getAccount(id), me);
        assert.equal(profile.isGuest, false, 'the teacher sign-in finished');
        await ctx.close();
    });
}

test('a Google window left open holds nothing else up: a nickname still lands, and closing it changes nothing', { skip }, async () => {
    const { ctx, page } = await student();
    const me = await uid(page);
    await openSheet(page, 'o13');
    await holdGoogle(page);
    await page.locator('[data-a="gsave"]').click();
    await rename(page, 'Uat-Test-Meanwhile');
    await page.waitForFunction(() => window.AuthCore.auth.currentUser.displayName === 'Uat-Test-Meanwhile', null, { timeout: 5000 });
    await page.evaluate(() => window.__fail('auth/popup-closed-by-user'));
    await page.waitForSelector('[data-a="gsave"]:not([disabled])');
    assert.equal(await uid(page), me);
    assert.equal(await page.evaluate(() => window.AuthCore.auth.currentUser.isAnonymous), true);
    await ctx.close();
});

for (const who of ['student', 'teacher']) {
    test(`a Google account that already has a save, with that late write (${who}): its own account opens`, { skip }, async () => {
        const id = `uat-test-has-${who}-${Date.now()}`;
        const first = await student();
        const go = (page) => page.evaluate(async ([w, t]) => {
            window.__google = async () => w;
            if (t) return { uid: (await window.AuthCore.teacherGoogleSignIn()).uid };
            const { existing } = await window.StudentSave.saveWithGoogle();
            return { existing, uid: window.AuthCore.auth.currentUser.uid };
        }, [id, who === 'teacher']);
        const { uid: owner } = await go(first.page);
        await first.ctx.close();

        const { ctx, page } = await student();
        assert.notEqual(await uid(page), owner);
        const seen = await lateNickname(page, { ends: true, after: 'sign-in' });
        await page.evaluate(() => window.AuthCore.markEngaged());
        await until(() => seen.updates > 0);
        const got = await go(page);
        assert.equal(got.uid, owner);
        if (who === 'student') assert.equal(got.existing, true);
        await until(() => seen.done === seen.updates);
        await page.waitForTimeout(300);
        assert.equal(await uid(page), owner, 'the late write touches only the student it was for');
        await ctx.close();
    });
}

test('a sign-in check slower than 8 seconds never swaps a saved student for a new one', { skip }, async () => {
    const { ctx, page } = await student();
    await askForCode(page);
    await shownSaved(page);
    const me = await uid(page);
    let slow = 0;
    await page.route(/accounts:lookup/, async (r) => {
        if (!slow++) await new Promise((ok) => setTimeout(ok, 9500));   // auth-core.js stops waiting at 8
        await r.continue();
    });
    await page.reload();
    await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: WAIT });
    assert.ok(slow > 0, 'the check really was slow');
    assert.equal(await uid(page), me, 'the same student');
    assert.equal(await page.evaluate(() => window.agDash.saveState), 'code');
    await ctx.close();
});

test('pressing again when this session is already saved shows the same code', { skip }, async () => {
    const { ctx, page } = await student();
    await askForCode(page);
    const code = await shownSaved(page);
    const again = () => page.evaluate(async () => (await (await import('/js/student-save.js')).saveWithCode('Uat-Test')).code);
    assert.equal(await again(), code, 'same page');
    await page.reload();
    await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: WAIT });
    assert.equal(await again(), code, 'after a reload, from the device');
    await ctx.close();
});

for (const size of SIZES) {
    test(`Google at ${size.width}: waiting, closed, failed, then confirmed`, { skip }, async () => {
        const { ctx, page, errors } = await student(size);
        await openSheet(page, 'o13');
        await holdGoogle(page);
        const go = page.locator('[data-a="gsave"]');
        await tappable(page, '[data-a="gsave"]');
        for (const [code, message] of [['auth/popup-closed-by-user', ''], ['auth/popup-blocked', 'Your browser blocked the Google window.']]) {
            await go.click();
            assert.equal(await go.innerText(), 'Waiting for Google…');
            assert.ok(await go.isDisabled());
            assert.equal(await page.evaluate(() => window.__onClick), true, 'the window opens on the click itself');
            await page.evaluate((c) => window.__fail(c), code);
            await page.waitForSelector('[data-a="gsave"]:not([disabled])');
            assert.equal((await go.innerText()).trim(), 'Continue with Google');
            assert.equal(await go.locator('svg').count(), 1, 'the logo is back');
            assert.ok((await page.locator('#save-msg').innerText()).startsWith(message));
            assert.equal(await page.locator('#save-msg').innerText() === '', message === '');
            assert.doesNotMatch(await sheetText(page), /is saved/i);
        }
        await go.click();
        assert.doesNotMatch(await sheetText(page), /is saved/i, 'nothing before Google answers');
        await page.evaluate((w) => window.__pick(`uat-test-${w}-${Date.now()}`), size.width);
        await page.locator('#save-title', { hasText: SAVED_GOOGLE }).waitFor({ timeout: WAIT });
        await announced(page, SAVED_GOOGLE);
        await tappable(page, '#save-sheet .btn.done');
        await shot(page, `google-${size.width}`);
        await page.locator('#save-sheet .btn.done').click();
        await page.waitForSelector('#save-modal', { state: 'hidden' });
        await page.waitForFunction(() => window.agDash.saveState === 'google', null, { timeout: WAIT });
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('a slow Google save says Still working after 8 seconds; an account with a save says so', { skip }, async () => {
    const who = `uat-test-twice-${Date.now()}`;
    const first = await student();
    await openSheet(first.page, 'o13');
    await holdGoogle(first.page);
    await first.page.locator('[data-a="gsave"]').click();
    await first.page.locator('#save-msg', { hasText: STILL }).waitFor({ timeout: 11000 });
    await shot(first.page, 'google-slow');
    await first.page.evaluate((w) => window.__pick(w), who);
    await first.page.locator('#save-title', { hasText: SAVED_GOOGLE }).waitFor({ timeout: WAIT });
    await first.ctx.close();

    const second = await student();
    await openSheet(second.page, 'o13');
    await second.page.evaluate((w) => { window.__google = async () => w; }, who);
    await second.page.locator('[data-a="gsave"]').click();
    await second.page.locator('#save-title', { hasText: 'Welcome back' }).waitFor({ timeout: WAIT });
    assert.match(await sheetText(second.page), /already had saved progress/);
    await announced(second.page, 'That Google account already had saved progress, so we opened it.');
    await second.ctx.close();
});

test('the checkmark fades in under 200ms, and not at all with less motion', { skip }, async () => {
    const tick = (page) => page.locator('#save-sheet .tick').evaluate((el) => {
        const s = getComputedStyle(el);
        return { name: s.animationName, ms: parseFloat(s.animationDuration) * 1000 };
    });
    for (const [reducedMotion, less, fades] of [['no-preference', false, true], ['reduce', false, false], ['no-preference', true, false]]) {
        const { ctx, page } = await student({ reducedMotion });
        if (less) await page.evaluate(() => window.AG_MOTION.set('less'));
        await askForCode(page);
        await page.locator('#big-code').waitFor({ timeout: WAIT });
        const t = await tick(page);
        if (fades) { assert.equal(t.name, 'tick-in'); assert.ok(t.ms > 0 && t.ms < 200, `${t.ms}ms`); }
        else assert.equal(t.name, 'none', `${reducedMotion}, less=${less}`);
        await ctx.close();
    }
});

// --- AA-170: a save code survives a reload --------------------------------------------------
const OFFLINE = (u) => u.host === EMU || u.host === AUTH_EMU;
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: WAIT });
const reload = async (page) => { await page.reload(); await settled(page); };
// What this tab is holding on to (null once there is nothing left to check).
const held = (page) => page.evaluate(() => { const k = Object.keys(sessionStorage).find((x) => x.includes('save_pending')); return k ? JSON.parse(sessionStorage.getItem(k)) : null; });
const FOUND = 'We found your saved progress. Open it?';
const LESSON = '/jsh/digital-decisions-lab/social-intelligence/';
// A student whose save reached the server and whose reply did not.
async function lostReply() {
    const s = await student();
    await finishSomething(s.page);
    const me = await uid(s.page);
    // The server ends the old session by the second: a student has been here longer than that.
    await s.page.waitForTimeout(1100);
    await s.page.route(LINK, async (r) => { await r.fetch(); await r.abort('connectionreset'); });
    await askForCode(s.page);
    await s.page.locator('#save-msg', { hasText: 'Check your internet connection' }).waitFor({ timeout: WAIT });
    await s.page.unroute(LINK);
    const left = await held(s.page);
    assert.equal(left.uid, me);
    return { ...s, me, code: left.code };
}
// A lesson in the same tab: the old session is dead, so it starts a new student.
async function lessonFirst(page, me) {
    await page.goto(`${base}${LESSON}`);
    await page.waitForFunction((id) => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid !== id, me, { timeout: WAIT });
    return uid(page);
}

test('a reply lost, then a reload: the same student and code come back, with their progress', { skip }, async () => {
    const { ctx, page, errors, me, code } = await lostReply();
    await reload(page);
    assert.equal(await shownSaved(page), code);
    assert.equal(await uid(page), me);
    assert.equal(await page.evaluate(() => window.StudentSave.shownCode()), code);
    assert.equal(await held(page), null, 'confirmed: nothing left in the tab');
    assert.equal(await page.evaluate(async () => (await window.AuthCore.loadModuleProgress('uat-test-walk')).done), 'yes');
    assert.equal(await page.evaluate(() => Object.values(localStorage).filter((v) => v.includes('"uid"') && v.includes('"code"')).length), 0, 'never localStorage');
    await shot(page, 'resume-code');
    await page.locator('#saved-it:not([disabled])').click({ timeout: 10000 });
    await reload(page);
    assert.ok(await page.locator('#save-modal').isHidden(), 'once only');
    assert.deepEqual(errors, []);
    await ctx.close();
    await opensElsewhere(code, me);
});

test('a request that never arrived, then a reload: the student carries on as they were', { skip }, async () => {
    const { ctx, page, errors } = await student();
    await finishSomething(page);
    const me = await uid(page);
    await page.route(LINK, (r) => r.abort());
    await askForCode(page);
    await page.locator('#save-msg', { hasText: 'Check your internet connection' }).waitFor({ timeout: WAIT });
    await page.unroute(LINK);
    assert.ok(await held(page));
    await reload(page);
    assert.equal(await uid(page), me);
    assert.equal(await held(page), null, 'forgotten');
    assert.ok(await page.locator('#save-modal').isHidden());
    assert.equal(await page.evaluate(() => window.agDash.saveState), null);
    assert.equal(await page.evaluate(async () => (await window.AuthCore.loadModuleProgress('uat-test-walk')).done), 'yes');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a reload while offline keeps the code; back online it comes back', { skip }, async () => {
    const { ctx, page, me, code } = await lostReply();
    await page.route(OFFLINE, (r) => r.abort('internetdisconnected'));
    await page.reload();
    await page.waitForFunction(() => window.agDash && window.agDash.ready, null, { timeout: WAIT });
    assert.equal((await held(page)).code, code, 'kept');
    assert.ok(await page.locator('#save-modal').isHidden());
    await page.unroute(OFFLINE);
    await reload(page);
    assert.equal(await shownSaved(page), code);
    assert.equal(await uid(page), me);
    await ctx.close();
});

test('a check that hangs holds the page about 5 seconds, and a late answer switches nothing', { skip }, async () => {
    const { ctx, page, code } = await lostReply();
    let late;
    await page.route(/accounts:signInWithPassword/, (r) => { late = r; });
    const from = Date.now();
    await reload(page);
    assert.ok(Date.now() - from < 12000, `${Date.now() - from}ms`);
    assert.equal((await held(page)).code, code, 'kept for the next load');
    const now = await page.evaluate(() => window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid);
    await late.continue();
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid), now);
    assert.ok(await page.locator('#save-modal').isHidden());
    await ctx.close();
});

for (const size of SIZES) {
    test(`a lesson first, then the dashboard at ${size.width}: asked; No keeps this session, Yes opens the save`, { skip }, async () => {
        const { ctx, page, errors, me, code } = await lostReply();
        await page.setViewportSize(size);
        const other = await lessonFirst(page, me);
        errors.length = 0;   // the lesson's own blocked hosts are not this test's business
        await page.goto(`${base}/`);
        await settled(page);
        await page.locator('#save-title', { hasText: FOUND }).waitFor({ timeout: WAIT });
        assert.equal(await uid(page), other, 'nothing switched before the answer');
        await tappable(page, '[data-a="foundopen"]');
        await tappable(page, '#save-sheet [data-a="close"]');
        await shot(page, `resume-ask-${size.width}`);
        await page.locator('#save-sheet [data-a="close"]').click();
        await page.waitForSelector('#save-modal', { state: 'hidden' });
        assert.equal(await uid(page), other, 'No keeps this session');
        assert.equal((await held(page)).code, code, 'and keeps the code for this tab');
        await reload(page);
        await page.locator('#save-title', { hasText: FOUND }).waitFor({ timeout: WAIT });
        await page.locator('[data-a="foundopen"]').click();
        assert.equal(await shownSaved(page), code);
        assert.equal(await uid(page), me);
        assert.equal(await held(page), null);
        assert.equal(await page.evaluate(async () => (await window.AuthCore.loadModuleProgress('uat-test-walk')).done), 'yes');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('pressing Get my save code in another session never switches back to the old one', { skip }, async () => {
    const { ctx, page, me, code } = await lostReply();
    const other = await lessonFirst(page, me);
    await page.goto(`${base}/`);
    await settled(page);
    await page.locator('#save-sheet [data-a="close"]').click();
    // The age answer holds for the tab, so this goes straight to the name.
    await page.evaluate(() => window.agDash.openSave('save'));
    await page.fill('#save-name', 'Uat-Test');
    await page.locator('[data-a="mkcode"]').click();
    const next = await shownSaved(page);
    assert.notEqual(next, code);
    assert.equal(await uid(page), other);
    assert.equal(await held(page), null, 'a confirmed save clears the old one');
    await ctx.close();
});

test('a new tab, or signing out, never brings the code back', { skip }, async () => {
    const { ctx, page, me } = await lostReply();
    const tab = await ctx.newPage();
    await tab.goto(`${base}/`);
    await settled(tab);
    assert.equal(await held(tab), null);
    assert.ok(await tab.locator('#save-modal').isHidden());
    assert.notEqual(await tab.evaluate(() => window.agDash.saveState), 'code');
    await tab.close();

    await page.evaluate(() => window.agDash.openSignOut());
    await Promise.all([page.waitForNavigation(), page.locator('[data-a="signout-go"]').click()]);
    await settled(page);
    assert.equal(await held(page), null);
    assert.notEqual(await uid(page), me);
    assert.ok(await page.locator('#save-modal').isHidden());
    await ctx.close();
});

test('opening another save forgets the unconfirmed one', { skip }, async () => {
    const first = await student();
    await askForCode(first.page);
    const theirs = await shownSaved(first.page);
    await first.ctx.close();
    const { ctx, page } = await lostReply();
    await page.evaluate(() => window.agDash.openSave('have'));
    await page.fill('#have-code', theirs);
    await Promise.all([page.waitForNavigation(), page.locator('[data-a="open"]').click()]);
    await settled(page);
    assert.equal(await held(page), null);
    assert.ok(await page.locator('#save-modal').isHidden());
    await ctx.close();
});

test('a signed-in account in the same tab is never offered the student’s save', { skip }, async () => {
    const { ctx, page, me } = await lostReply();
    await lessonFirst(page, me);
    // Someone signs in to an account of their own (a teacher, say).
    await page.evaluate(async () => {
        const { createUserWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await createUserWithEmailAndPassword(window.AuthCore.auth, `uat-test-${Date.now()}@example.com`, 'uat-password-1');
    });
    await page.goto(`${base}/`);
    await settled(page);
    assert.equal(await held(page), null, 'forgotten');
    assert.ok(await page.locator('#save-modal').isHidden());
    await ctx.close();
});
