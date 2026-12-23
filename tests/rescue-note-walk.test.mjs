// RESCUE NOTE WALK (RN1, AA-182). Against the LOCAL Firebase emulators only.
//
//   npm run test:rescue-note   (starts the auth + firestore emulators, runs this file)
//
// The note itself is written by the real functions/rescue-notes.js with a fake sender, then:
//   1. Signed out, the email's button (/mission-control/?wall=CODE&via=email) asks her to sign in,
//      then opens that class's code full screen. The code leaves the address at once, before GA.
//   2. Comms shows the note, with its button and its two lessons as links; the button switches to
//      the class it is about and opens its code. axe on the note and the switch, 390 and 1366.
//      "Open a lesson", from the email and from Comms, opens The Dig's page in her dashboard with
//      that class open and Share to Google Classroom on it.
//   3. A link naming a class that isn't hers opens nothing.
//   4. The switch under Emails from us turns the notes off, and it stays off.
//   5. Both opens are rescue_open on the teacher stream, and Insider's Happy path says the line.
//
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// RESCUE_SHOTS=<dir> saves the email, the note, the switch and the Insider line.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:rescue-note)' : false;
const SHOTS = process.env.RESCUE_SHOTS || '';
let AXE = '';
try { AXE = require('node:fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = ''; }
async function axe(page, selector, label) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const TEACHER = { uid: 'rn1_teacher', email: 'rn1-teacher@example.org', password: 'rn1-password-1', name: 'Maria Okafor' };
const CODE = 'RN1NEW', OTHER = 'RN1OLD', FOREIGN = 'RN1XXX';
const DAY = 86400000;
const NOW = Date.parse('2027-01-13T12:30:00Z');   // the function's clock: a Wednesday, 7:30 AM in New York

let srv, base, browser, db, adminAuth, root, FieldValue, email;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp } = require('firebase-admin/firestore');
    ({ FieldValue } = require('firebase-admin/firestore'));
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'rescue-walk');
    db = getFirestore(getApp('rescue-walk'));
    adminAuth = getAuth(getApp('rescue-walk'));
    root = db.doc(`artifacts/${APP}`);
    await adminAuth.deleteUser(TEACHER.uid).catch(() => {});
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true });
    await root.collection('users').doc(TEACHER.uid).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, isGuest: false, classroomCode: OTHER, teacherConsent: { acceptedAt: Timestamp.now(), version: 'v1' } });
    await root.collection('teacher_plans').doc(TEACHER.uid).set({ plan: 'pro', proUntil: Timestamp.fromMillis(Date.now() + 90 * DAY) });
    const cls = (code, uid, name, ms) => root.collection('classrooms').doc(code).set({ teacherUid: uid, teacherName: TEACHER.name, name, createdAt: Timestamp.fromMillis(ms) });
    await cls(CODE, TEACHER.uid, 'Period 3', NOW - 6 * DAY);
    await cls(OTHER, TEACHER.uid, 'Period 1', NOW - 60 * DAY);
    await cls(FOREIGN, 'someone_else', 'Not hers', NOW - 60 * DAY);
    const { createRescueNotes } = require('../functions/rescue-notes.js');
    const out = await createRescueNotes({ db, auth: adminAuth, appId: APP, send: async (m) => { email = m; }, offUrl: 'https://example.org/off', getLinkKey: () => 'k', FieldValue, now: () => NOW, log: { info() {}, warn() {}, error: console.error } }).run();
    assert.equal(out.sent, 1, 'the function wrote the note this walk reads');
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
    browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function authCoreBody() {
    const [fh, fp] = EMU.split(':');
    return "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
}
async function context(viewport = { width: 1366, height: 900 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    const body = await authCoreBody();
    assert.match(body, /connectFirestoreEmulator\(db/, 'auth-core.js still has `const db = getFirestore(app);` to hook');
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) errors.push(`console.error: ${m.text()}`); });
    return errors;
}
const shot = async (page, name, el) => { if (!SHOTS) return; if (el) await page.locator(el).first().screenshot({ path: join(SHOTS, `${name}.png`) }); else await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
// The wall is up with this code, and no address the page ever had after loading names it.
async function wallShows(page, code) {
    await page.waitForSelector('#wall', { state: 'visible', timeout: 30000 });
    assert.ok((await page.locator('#wall').innerText()).replace(/\s/g, '').includes(code), `the code on screen is ${code}`);
    assert.ok(!page.url().includes(code), `the address no longer names the class: ${page.url()}`);
}

test('RN1: the button in the note opens her code, from the email and from Comms; the switch turns the notes off', { skip, timeout: 240000 }, async () => {
    const wall = email.html.match(/href="https:\/\/allgoodacademy\.com(\/mission-control\/[^"]+)"/)[1].replace(/&amp;/g, '&');
    assert.equal(wall, `/mission-control/?wall=${CODE}&via=email`);
    const ctx = await context();
    const gaSaw = [];
    ctx.on('request', (r) => { if (/google/.test(new URL(r.url()).host)) gaSaw.push(r.url()); });
    const page = await ctx.newPage();
    const errors = watchErrors(page);

    // 1. Signed out: the email's button, the sign-in form, then her code.
    await page.goto(base + wall);
    await page.waitForSelector('#teacher-email', { state: 'visible', timeout: 30000 });
    assert.equal(new URL(page.url()).search, '', 'the class code left the address before she signed in');
    await page.fill('#teacher-email', TEACHER.email);
    await page.fill('#teacher-password', TEACHER.password);
    await page.click('#btn-email-submit');
    await wallShows(page, CODE);
    await page.click('#btn-hide-wall');
    await page.reload();
    await page.waitForSelector('#help-notes-toggle', { state: 'visible', timeout: 30000 });
    assert.equal(await page.locator('#wall').isVisible(), false, 'once: a reload does not open it again');

    // 2. Comms, with the other class open.
    for (const width of [390, 1366]) {
        await root.collection('users').doc(TEACHER.uid).set({ classroomCode: OTHER }, { merge: true });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${base}/#class`); await page.reload();
        await page.waitForSelector('#help-notes-toggle', { state: 'visible', timeout: 30000 });
        await page.evaluate(() => window.openComms());
        const item = page.getByText('Your class code is ready when you are').first();
        await item.waitFor({ state: 'visible', timeout: 15000 });
        if (!(await page.locator('[data-notice-open]').isVisible())) await item.click();
        const open = page.locator('[data-notice-open]');
        await open.waitFor({ state: 'visible', timeout: 10000 });
        assert.equal((await open.textContent()).trim(), 'Show my code on screen');
        const dialog = page.locator('dialog[open]');
        const text = (await dialog.innerText()).replace(/\s+/g, ' ');
        assert.ok(text.includes("Your class Period 3 is set up, and no one has joined yet. That's an easy fix whenever you're ready. Your class code: RN1NEW 1. Put the code on your screen."), text);
        for (const [name, href] of [['The Dig', '/simulations/the-dig/'], ['Start It, Plan It, Finish It', '/jsh/skills-labs/start-it-plan-it-finish-it/']]) assert.equal(await dialog.getByRole('link', { name, exact: true }).getAttribute('href'), href);
        await shot(page, `comms-${width}`);
        await axe(page, 'dialog[open]', `the note at ${width}`);
        await open.click();
        await wallShows(page, CODE);
        if (width === 1366) await shot(page, 'wall-1366');
        await page.click('#btn-hide-wall');
    }

    // "Open a lesson": The Dig's page, with the note's class open, so the post carries its code.
    const lesson = email.html.match(/href="https:\/\/allgoodacademy\.com(\/mission-control\/[^"]+lesson=[^"]+)"/)[1].replace(/&amp;/g, '&');
    for (const from of ['email', 'comms']) {
        await root.collection('users').doc(TEACHER.uid).set({ classroomCode: OTHER }, { merge: true });
        if (from === 'email') await page.goto(base + lesson);
        else {
            await page.goto(`${base}/#class`); await page.reload();
            await page.waitForSelector('#help-notes-toggle', { state: 'visible', timeout: 30000 });
            await page.evaluate(() => window.openComms());
            const item = page.getByText('Your class code is ready when you are').first();
            await item.waitFor({ state: 'visible', timeout: 15000 });
            if (!(await page.locator('[data-notice-open]').isVisible())) await item.click();
            await page.getByRole('link', { name: 'Open a lesson' }).click();
        }
        const share = page.locator('#sc-detail [data-gc="share"]');
        await share.waitFor({ state: 'visible', timeout: 30000 });
        assert.match(await page.locator('#sc-d-title').innerText(), /The Dig/);
        assert.match((await share.textContent()), /^Share to Google Classroom/);
        assert.equal(await page.evaluate(() => window.agTeacher.code), CODE, 'the class the note is about');
        assert.ok(!page.url().includes(CODE) && !page.url().includes('lesson='));
        assert.equal(await page.locator('#wall').isVisible(), false);
        if (from === 'email') await shot(page, 'lesson-1366');
    }

    // 3. A class that isn't hers: nothing opens.
    await page.goto(`${base}/?wall=${FOREIGN}&via=email#class`);
    await page.waitForSelector('#help-notes-toggle', { state: 'visible', timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('#wall').isVisible(), false);

    // 4. The switch.
    const box = page.locator('#help-notes-toggle');
    assert.equal(await box.isChecked(), true, 'on unless turned off');
    await box.uncheck();
    await page.waitForFunction(() => /Saved/.test(document.getElementById('help-notes-saved').textContent), null, { timeout: 10000 });
    assert.equal((await root.collection('users').doc(TEACHER.uid).get()).data().helpNotes, false);
    for (const width of [390, 1366]) {
        await page.setViewportSize({ width, height: 900 });
        await axe(page, '.sc-emails', `Emails from us at ${width}`);
        await page.locator('.sc-emails').scrollIntoViewIfNeeded();
        await shot(page, `switch-${width}`, '.sc-emails');
    }
    await page.reload();
    await page.waitForSelector('#help-notes-toggle', { state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => !document.getElementById('help-notes-toggle').checked, null, { timeout: 10000 });

    assert.ok(gaSaw.length, 'GA was asked for (and blocked), so the next line means something');
    assert.ok(!gaSaw.some((u) => u.includes(CODE)), 'GA never sees the class code');
    assert.ok(!(await page.evaluate(() => JSON.stringify([...(window.dataLayer || [])].map((a) => [...a])))).includes(CODE));
    assert.deepEqual(errors, []);
    if (SHOTS) {
        for (const width of [390, 700]) { const m = await ctx.newPage(); await m.setViewportSize({ width, height: 760 }); await m.setContent(email.html); await m.screenshot({ path: join(SHOTS, `email-${width}.png`), fullPage: true }); await m.close(); }
    }
    await ctx.close();
});

test('RN1: the opens are on the teacher stream, and the Happy path has the line', { skip, timeout: 120000 }, async () => {
    const opens = (await root.collection('events').where('uid', '==', TEACHER.uid).get()).docs.map((d) => d.data()).filter((e) => e.meta && e.meta.action === 'rescue_open');
    assert.deepEqual(opens.map((e) => [e.meta.via, e.meta.classCode, e.meta.itemId || '']).sort(), [['comms', CODE, ''], ['comms', CODE, ''], ['comms', CODE, 'the-dig'], ['email', CODE, ''], ['email', CODE, 'the-dig']]);
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth: adminAuth, log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'rn1-walk' });
    assert.deepEqual((await root.collection('insider_summary').doc('path').get()).data().rescue, { sent: 1, opened: 1, gotStudent: 0 });
    // This walk's class is dated 2027, so give the funnel one ordinary day for the line to sit in.
    await root.collection('insider_summary').doc('path').set({ teachers: JSON.stringify({ [new Date(Date.now() - DAY).toISOString().slice(0, 10)]: { n: [12, 7, 5, 3, 1], a: [12, 7, 5, 3, 1], g: {} } }) }, { merge: true });
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
    const hosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
    await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); return (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || hosts.has(u.host)) ? r.continue() : r.abort(); });
    const page = await ctx.newPage();
    await page.goto(`${base}/insider/?emu=1#/path?range=30`);
    await page.waitForFunction(() => typeof window.__insiderSignIn === 'function', null, { timeout: 20000 });
    await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
    await settle(page);
    await page.waitForSelector('#path-teachers [data-rescue]', { timeout: 20000 });
    assert.equal(await page.locator('#path-teachers [data-stage="in"] [data-rescue]').innerText(), 'Rescue notes: 1 sent, 0 classes got a student within 14 days.');
    await axe(page, '#path-teachers', 'the Happy path');
    await shot(page, 'insider-path', '#path-teachers');
    await ctx.close();
});

async function settle(page) {
    await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); const p = document.getElementById('page'); return s && s.classList.contains('hidden') && p && p.children.length && !p.querySelector('.skeleton'); }, null, { timeout: 60000 });
    await page.waitForTimeout(400);
}
