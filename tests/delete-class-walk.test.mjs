// DELETE A CLASS WALK (AA-181, DL1, 2026-12-23): any class can be deleted, the first and the only
// one included, on the real dashboard and Mission Control, against the LOCAL Firebase emulators.
//
//   npm run test:delete-class   (starts the auth + firestore emulators, runs this file)
//
//   1. At 1366x650 and 390x780: a free teacher deletes her only class (class menu -> Delete this
//      class -> the code typed), lands on Home with no class and the Next step card says to make
//      one; Make my free class opens the setup screen without asking for the terms again; the new
//      class opens; New class then opens Pro (one class at a time); a student joins it with the
//      new code on /join/. The old class's student sees a normal Home.
//   2. A teacher whose Pro ended deletes her free class: the dialog says which class becomes free,
//      and that one opens and can be changed. A read-only class can be deleted too.
//   3. A Pro teacher switches classes, then deletes the free one: no word about free classes.
//   4. The class is deleted but the next one doesn't load (its reads never answer, or fail): she is
//      told it was deleted and Reload opens the next class. If it was only late, it opens by itself.
//
// The browser's call to the teacherDeleteClass function is answered by the real handler
// (functions/admin-users.js) running here on the emulators; only the HTTP shell is a stand-in.
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. DL1_SHOTS=<dir> saves
// screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:delete-class)' : false;
const SHOTS = process.env.DL1_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy', PW = 'dl1-password-1', DAY = 864e5;
const D = (p) => db.doc(`artifacts/${APP}/${p}`);

let srv, base, browser, db, adminAuth, authCore, admin, AXE;

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app');
    const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const app = initializeApp({ projectId: APP }, 'delete-class-walk');
    db = getFirestore(app);
    adminAuth = getAuth(app);
    const { createAdminUsers } = require('../functions/admin-users.js');
    admin = createAdminUsers({ db, auth: adminAuth, appId: APP, FieldValue, Timestamp, log: { info() {}, warn() {}, error() {} }, from: 'x', sendMail: async () => {} });
    AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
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
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(viewport) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    await ctx.route('https://us-central1-allgood-academy.cloudfunctions.net/teacherDeleteClass', async (r) => {
        const rq = r.request();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type', 'content-type': 'application/json' };
        if (rq.method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
        try {
            const token = await adminAuth.verifyIdToken(String(rq.headers().authorization || '').replace(/^Bearer /, ''));
            const result = await admin.teacherDeleteClass({ auth: { uid: token.uid, token }, data: JSON.parse(rq.postData()).data });
            return r.fulfill({ status: 200, headers, body: JSON.stringify({ result }) });
        } catch (e) {
            return r.fulfill({ status: 400, headers, body: JSON.stringify({ error: { status: String(e.code || 'internal').toUpperCase().replace(/-/g, '_'), message: e.message } }) });
        }
    });
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR_FAILED/.test(m.text())) errors.push(`console.error: ${m.text()}`); });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
async function axe(page, selector, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    // With reduced motion every change is a 0.01 ms transition (design-tokens.css), so for one frame a
    // button just enabled still reads as faded. Scan what is on screen once they have finished.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((x) => x.effect && x.effect.getComputedTiming().endTime !== Infinity).map((x) => x.finished)));
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}

// A teacher with consent, and her classes: the first is the free one and the one open.
async function teacher(uid, name, classes, plan = null) {
    const email = `${uid}@example.com`;
    await adminAuth.createUser({ uid, email, password: PW, displayName: name, emailVerified: true });
    for (const [i, c] of classes.entries()) await D(`classrooms/${c.code}`).set({ teacherUid: uid, teacherName: name, name: c.name, createdAt: new Date(Date.now() - (30 - i) * DAY) });
    await D(`teacher_free_class/${uid}`).set({ firstClassCode: classes[0].code, createdAt: new Date() });
    await D(`users/${uid}`).set({ role: 'teacher', displayName: name, email, classroomCode: classes[0].code, teacherConsent: { acceptedAt: new Date(), version: 'v1' }, productUpdates: { optedIn: true } });
    if (plan) await D(`teacher_plans/${uid}`).set({ plan: 'pro', proUntil: new Date(Date.now() + plan * DAY) });
    return email;
}
const ready = (page, code) => page.waitForFunction((c) => window.agDash && window.agDash.settled && window.agTeacher && window.agTeacher.ready && (!c || window.agTeacher.code === c), code || '', { timeout: 25000 });
async function signIn(page, email) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email: e, pw }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, e, pw);
    }, { email, pw: PW });
    await page.goto(`${base}/#home`);
    await ready(page);
}
const menu = async (page, what) => { await page.click('#sc-cls-btn'); await page.click(`#sc-clsmenu [data-t="${what}"]`); };
// Class menu -> Delete this class -> what the dialog says once the server has counted.
async function openDelete(page) {
    await menu(page, 'delete');
    await page.waitForFunction(() => { const p = document.getElementById('del-preview'); return p && !/Counting/.test(p.textContent); }, null, { timeout: 15000 });
    assert.equal(await page.isVisible('#del-error'), false);
    return (await page.textContent('#del-body')).replace(/\s+/g, ' ');
}

for (const vp of [{ width: 1366, height: 650 }, { width: 390, height: 780 }]) {
    test(`DL1: a free teacher deletes her only class, makes a new one, and a student joins it (${vp.width}x${vp.height})`, { skip, timeout: 180000 }, async () => {
        const uid = `dl1_only_${vp.width}`, OLD = `DLO${vp.width}`, kid = `dl1_kid_${vp.width}`;
        const email = await teacher(uid, 'Ms. Only', [{ code: OLD, name: 'Period 1' }]);
        await adminAuth.createUser({ uid: kid, email: `${kid}@example.com`, password: PW });
        await D(`users/${kid}`).set({ role: 'student', displayName: 'Rosa', classroomCode: OLD });
        await D(`classroom_members/${OLD}_${kid}`).set({ uid: kid, classroomCode: OLD, nickname: 'Rosa', joinedAt: new Date() });

        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await signIn(page, email);
        // She hid the card and showed the code for the old class: neither gets in the new one's way.
        await page.evaluate(() => localStorage.setItem('aa_ns_v1', JSON.stringify({ codeShown: 1, reportsSeen: 1 })));

        const words = await openDelete(page);
        assert.match(words, /1 student on the roster/);
        assert.match(words, /This can't be undone\./);
        assert.ok(!/free class/.test(words), 'no other class, so nothing about a free one');
        assert.equal(await page.isDisabled('[data-del="go"]'), true);
        await page.fill('#del-confirm', 'WRONG1');
        assert.equal(await page.isDisabled('[data-del="go"]'), true, 'the wrong code');
        await page.fill('#del-confirm', OLD.toLowerCase());
        await axe(page, '#del-dlg', 'the delete dialog');
        await shot(page, `${vp.width}-1-dialog`);
        await page.click('[data-del="go"]');

        // Home, no class: the card, the pill, no loading, no "sign in", no student switch.
        await page.waitForFunction(() => window.agDash && window.agDash.settled && window.agDash.noClass && document.querySelector('#ns-card:not([hidden])'), null, { timeout: 25000 });
        assert.equal(new URL(page.url()).pathname + new URL(page.url()).hash, '/#home');
        const card = (await page.textContent('#ns-card')).replace(/\s+/g, ' ');
        assert.match(card, /Next step · 2 of 4 ?Make your free class You don’t have a class right now\./);
        assert.equal(await page.isVisible('#sc-mkclass'), true);
        for (const sel of ['#sc-asstu', '#sc-clsw', '#wl-strip', '#screen-loading']) assert.equal(await page.isVisible(sel), false, `${sel} is not shown`);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(wide <= 0, `no sideways scroll (${wide})`);
        await axe(page, '#ns-card', 'the Next step card');
        await shot(page, `${vp.width}-2-home-no-class`);
        await page.click('#sc-av');
        assert.match(await page.textContent('#sc-acct'), /No class yet/);
        assert.ok(!/switch|Not signed in/.test(await page.textContent('#sc-acct')));
        await page.keyboard.press('Escape');
        await page.click('.sc-tabs [data-sc-view="class"]');
        const tab = await page.textContent('#sc-class-host');
        assert.match(tab, /Make a free class to see this/);
        assert.ok(!/Loading|Sign in/.test(tab), 'the Class tab is not a dead end');

        // Make my free class: straight to the name, no terms again.
        await page.click('#sc-mkclass');
        await page.waitForSelector('#screen-setup', { state: 'visible', timeout: 20000 });
        assert.equal(await page.isVisible('#setup-consent'), false, 'the terms are not asked again');
        assert.equal(await page.isChecked('#updates-checkbox'), true, 'her product-updates choice is kept');
        await shot(page, `${vp.width}-3-setup`);
        await page.fill('#setup-class-name', 'Period 2');
        await page.click('#btn-create-class');
        await page.waitForURL(/\/#class$/, { timeout: 25000 });
        await ready(page);
        const code = await page.evaluate(() => window.agTeacher.code);
        assert.notEqual(code, OLD);
        assert.equal((await D(`teacher_free_class/${uid}`).get()).data().firstClassCode, code);
        assert.equal((await D(`users/${uid}`).get()).data().productUpdates.optedIn, true);
        await page.goto(`${base}/#home`);
        await ready(page);
        await page.waitForFunction((c) => { const n = document.getElementById('ns-card'); return n && !n.hidden && n.textContent.includes(`Put your class code ${c}`); }, code, { timeout: 10000 });
        await shot(page, `${vp.width}-4-new-class`);
        // T-10: still one class at a time.
        await menu(page, 'newclass');
        await page.waitForSelector('#pro-panel:not([hidden])', { timeout: 8000 });
        assert.equal((await db.collection(`artifacts/${APP}/classrooms`).where('teacherUid', '==', uid).get()).size, 1);
        assert.deepEqual(errors, [], 'no console errors for the teacher');
        await ctx.close();

        // A student joins with the new code.
        const sctx = await context(vp);
        const sp = await sctx.newPage();
        await sp.goto(`${base}/join/?c=${code}`);
        await sp.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
        await sp.waitForTimeout(600);
        const ask = sp.locator('#ask [data-ans="new"]');
        if (await ask.isVisible().catch(() => false)) await ask.click();
        await sp.fill('#nickname', 'Leo');
        await sp.click('#join-btn');
        let joined = [];
        for (let i = 0; i < 60 && !joined.length; i++) {
            await new Promise((r) => setTimeout(r, 250));
            joined = (await db.collection(`artifacts/${APP}/classroom_members`).where('classroomCode', '==', code).get()).docs;
        }
        assert.deepEqual(joined.map((d) => d.data().nickname), ['Leo'], 'the student is on the new roster');
        await sctx.close();

        // Rosa, whose only class was deleted: her account, and a normal Home.
        const kctx = await context(vp);
        const kp = await kctx.newPage();
        const kerr = watchErrors(kp);
        await kp.addInitScript(() => (localStorage.setItem('ag_role', 'student'), localStorage.setItem('ag_space_seen', '1')));
        await kp.goto(`${base}/join/`);
        await kp.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
        await kp.evaluate(async ({ e, pw }) => {
            const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
            await signInWithEmailAndPassword(window.AuthCore.auth, e, pw);
        }, { e: `${kid}@example.com`, pw: PW });
        await kp.goto(`${base}/#home`);
        await kp.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 });
        assert.deepEqual(await kp.evaluate(() => [window.agDash.uid, window.agDash.teacher, window.agDash.classes.length]), [kid, false, 0]);
        assert.deepEqual(kerr, [], 'no errors on her Home');
        await shot(kp, `${vp.width}-5-student-home`);
        await kctx.close();
    });
}

test('DL1: Pro ended: the dialog names the class that becomes free, and it opens and can be changed', { skip, timeout: 120000 }, async () => {
    const uid = 'dl1_ended';
    const email = await teacher(uid, 'Mr. Ended', [{ code: 'DLEND1', name: 'Period 1' }, { code: 'DLEND2', name: 'Period 2' }, { code: 'DLEND3', name: 'Period 3' }], -5);
    const ctx = await context({ width: 1366, height: 650 });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await signIn(page, email);
    assert.match(await openDelete(page), /Period 2 \(DLEND2\) becomes your free class, the one you can change\./);
    await page.fill('#del-confirm', 'DLEND1');
    await shot(page, 'ended-1-dialog');
    await page.click('[data-del="go"]');
    await ready(page, 'DLEND2');
    assert.equal(await page.evaluate(() => window.agTeacher.readOnly), false);
    assert.equal((await D(`teacher_free_class/${uid}`).get()).data().firstClassCode, 'DLEND2');
    // The other one is read-only, and can still be deleted.
    await page.click('#sc-cls-btn');
    await page.click('#sc-clsmenu [data-code="DLEND3"]');
    await ready(page, 'DLEND3');
    assert.equal(await page.evaluate(() => window.agTeacher.readOnly), true);
    assert.ok(!/becomes your free class/.test(await openDelete(page)));
    await page.fill('#del-confirm', 'DLEND3');
    await page.click('[data-del="go"]');
    await ready(page, 'DLEND2');
    assert.deepEqual(await page.evaluate(() => window.agTeacher.classes.map((c) => c.code)), ['DLEND2']);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('DL1: on Pro, she switches classes (T-12) and deletes the free one without hearing about it', { skip, timeout: 120000 }, async () => {
    const uid = 'dl1_pro';
    const email = await teacher(uid, 'Ms. Pro', [{ code: 'DLPRO1', name: 'Period 1' }, { code: 'DLPRO2', name: 'Period 2' }], 30);
    const ctx = await context({ width: 1366, height: 650 });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await signIn(page, email);
    for (const code of ['DLPRO2', 'DLPRO1']) {
        await page.click('#sc-cls-btn');
        await page.click(`#sc-clsmenu [data-code="${code}"]`);
        await ready(page, code);
    }
    assert.ok(!/free class/.test(await openDelete(page)), 'nothing about a free class on Pro');
    await page.fill('#del-confirm', 'DLPRO1');
    await page.click('[data-del="go"]');
    await ready(page, 'DLPRO2');
    assert.equal((await D(`teacher_free_class/${uid}`).get()).data().firstClassCode, 'DLPRO2');
    assert.deepEqual(errors, []);
    await ctx.close();
});

/* The delete works, then the next class's reads are held: `release` lets them go. This is the page
   that stayed on "Deleting the class…" for good. */
async function deleteWithReadsHeld(page, code) {
    let held = [], holding = true;
    await openDelete(page);
    await page.fill('#del-confirm', code);
    await page.route('**/google.firestore.v1.Firestore/Listen/**', (r) => { if (holding) held.push(r); else r.continue(); });
    await page.click('[data-del="go"]');
    return () => { holding = false; const h = held; held = []; return Promise.all(h.map((r) => r.continue().catch(() => {}))); };
}
const said = async (page) => (await page.textContent('#del-dlg')).replace(/\s+/g, ' ');

for (const vp of [{ width: 1366, height: 650 }, { width: 390, height: 780 }]) {
    test(`Delete: the next class never loads, so she is told it was deleted, and Reload opens it (${vp.width}x${vp.height})`, { skip, timeout: 120000 }, async () => {
        const A = `DSA${vp.width}`, B = `DSB${vp.width}`;
        const email = await teacher(`dl_stuck_${vp.width}`, 'Ms. Stuck', [{ code: A, name: 'Period 1' }, { code: B, name: 'Period 2' }], 30);
        const ctx = await context(vp);
        const page = await ctx.newPage();
        await signIn(page, email);
        const release = await deleteWithReadsHeld(page, A);
        await page.waitForSelector('#del-dlg [data-del="reload"]', { state: 'visible', timeout: 40000 });
        const words = await said(page);
        assert.match(words, /The class was deleted/);
        assert.match(words, /Your next class hasn't loaded yet\. Reload to go on\./);
        assert.equal(await page.isVisible('#screen-loading'), false, 'no longer says it is deleting');
        assert.equal(await page.evaluate(() => document.activeElement.dataset.del), 'reload', 'Reload has the focus');
        assert.equal((await D(`classrooms/${A}`).get()).exists, false, 'the class really is gone');
        await axe(page, '#del-dlg', 'the class was deleted');
        await shot(page, `stuck-${vp.width}`);
        await release();
        await page.unroute('**/google.firestore.v1.Firestore/Listen/**');
        // Every way out reloads: there is no class to go back to. The phone run leaves by Escape.
        const reloaded = page.waitForEvent('load', { timeout: 20000 });
        if (vp.width > 400) await page.click('[data-del="reload"]'); else await page.keyboard.press('Escape');
        await reloaded;
        await ready(page, B);
        assert.equal(await page.isVisible('#del-dlg'), false);
        await ctx.close();
    });
}

test('Delete: the next class fails to load, so she is told at once', { skip, timeout: 90000 }, async () => {
    const email = await teacher('dl_fail', 'Ms. Fail', [{ code: 'DLFAIL1', name: 'Period 1' }, { code: 'DLFAIL2', name: 'Period 2' }], 30);
    const ctx = await context({ width: 1366, height: 650 });
    const page = await ctx.newPage();
    await signIn(page, email);
    await openDelete(page);
    await page.fill('#del-confirm', 'DLFAIL1');
    await page.evaluate(() => { window.AG_CONFIG = { ...window.AG_CONFIG, espanolChecksFor() { throw new Error('no class for you'); } }; });
    await page.click('[data-del="go"]');
    await page.waitForSelector('#del-dlg [data-del="reload"]', { state: 'visible', timeout: 10000 });
    assert.match(await said(page), /The class was deleted/);
    assert.equal(await page.isVisible('#del-error'), false, 'never "Couldn\'t delete the class": it was deleted');
    await page.click('#btn-del-close');
    await ready(page, 'DLFAIL2');
    await ctx.close();
});

test('Delete: the next class was only late, so it opens by itself', { skip, timeout: 120000 }, async () => {
    const email = await teacher('dl_late', 'Ms. Late', [{ code: 'DLLATE1', name: 'Period 1' }, { code: 'DLLATE2', name: 'Period 2' }], 30);
    const ctx = await context({ width: 1366, height: 650 });
    const page = await ctx.newPage();
    await signIn(page, email);
    await page.evaluate(() => { window.__same = true; });
    const release = await deleteWithReadsHeld(page, 'DLLATE1');
    await page.waitForSelector('#del-dlg [data-del="reload"]', { state: 'visible', timeout: 40000 });
    await release();
    await page.waitForSelector('#del-dlg', { state: 'hidden', timeout: 40000 });
    await ready(page, 'DLLATE2');
    assert.equal(await page.evaluate(() => window.__same), true, 'no reload was needed');
    assert.match(await page.textContent('#mc-toast'), /Period 1 was deleted\. Now showing Period 2\./);
    await openDelete(page);
    await page.click('#btn-del-close');   // the dialog is an ordinary one again
    assert.equal(await page.isVisible('#del-dlg'), false);
    assert.equal(await page.evaluate(() => window.__same), true);
    await ctx.close();
});
