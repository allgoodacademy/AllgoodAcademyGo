// TEACHER CHECK-IN WALK (TF1, AA-123, 2026-12-19). Against the LOCAL Firebase emulators only.
//
//   npm run test:checkin   (starts the auth + firestore emulators, runs this file)
//
// The walk, in the real pages:
//   1. A teacher signs in on /mission-control/, accepts the terms, makes a class and assigns
//      The Dig and Where rain comes from (Assign several → Save assignments). No card yet.
//   2. Four students join; two finish The Dig and two finish Where rain comes from.
//   3. The card asks "How did The Dig go with Period 3?"; the teacher taps Too long / About right /
//      I'd assign it again, writes a comment and sends: "Thanks, this goes straight to ...".
//      One teacher_checkins document, one Inbox message (kind 'checkin'), the class says 'sent'.
//   4. The next visit asks about Where rain comes from: Not now; the visit after reads "Don't ask
//      about this one again": dismissed again, it never comes back ('never').
//   5. A second class with 1 of 4 finished shows no card.
//   6. Insider: the Inbox's Teacher check-ins filter shows it, linked to the teacher and The Dig's
//      Teacher pulse, which counts it (Too long 1 of 1, the comment).
//   axe (WCAG 2.1 A/AA) on the card at 390 and 1366 and on the Teacher pulse: 0 violations.
//
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// CHECKIN_SHOTS=<dir> saves the card (390, 1366), the Inbox row and the Teacher pulse.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:checkin)' : false;
const SHOTS = process.env.CHECKIN_SHOTS || '';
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
const TEACHER = { uid: 'tf1_teacher', email: 'tf1-teacher@example.com', password: 'tf1-password-1', name: 'Ms. Okafor' };
const COMMENT = 'The kids loved the layers, but it took two periods, not one.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, adminAuth, root, FieldValue, Timestamp, code;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    ({ FieldValue, Timestamp } = require('firebase-admin/firestore'));
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'checkin-walk');
    db = getFirestore(getApp('checkin-walk'));
    adminAuth = getAuth(getApp('checkin-walk'));
    root = db.doc(`artifacts/${APP}`);
    await adminAuth.deleteUser(TEACHER.uid).catch(() => {});
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true });
    for (const c of ['teacher_checkins', 'messages']) {
        const old = await root.collection(c).get();
        await Promise.all(old.docs.map((d) => d.ref.delete()));
    }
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
const shot = async (page, name, el) => { if (!SHOTS) return; if (el) await page.locator(el).screenshot({ path: join(SHOTS, `${name}.png`) }); else await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

// Students in a class, `done` of them finished each module (a finished session, as telemetry writes).
const FOCUS = { skills: ['dc.safety.spot-scam'], packs: [], notSure: false };
async function seedStudents(klass, prefix, finished) {
    const now = Date.now();
    const w = db.bulkWriter();
    for (let i = 0; i < 4; i++) {
        const uid = `${prefix}_s${i}`;
        w.set(root.collection('users').doc(uid), { role: 'student', displayName: `Test Student ${prefix} ${i}`, classroomCode: klass, isGuest: true, lastLogin: Timestamp.fromMillis(now - 3600e3) });
        w.set(root.collection('classroom_members').doc(`${klass}_${uid}`), { classroomCode: klass, uid, joinedAt: Timestamp.fromMillis(now - 7200e3) });
        for (const [moduleId, stream, steps, n] of finished) {
            if (i >= n) continue;
            const sid = `${prefix}_${uid}_${moduleId}`;
            w.set(root.collection('sessions').doc(sid), { schema: 1, uid, role: 'student', isGuest: true, module: moduleId, stream, sessionId: sid, classroomCode: klass, stepsTotal: steps, maxStep: steps, completed: true, activeMs: 900000, startedAt: Timestamp.fromMillis(now - 3000e3), lastSeenAt: Timestamp.fromMillis(now - 2000e3), lastActionAt: Timestamp.fromMillis(now - 2000e3), device: 'desktop', entry: 'direct' });
        }
    }
    await w.close();
}
async function openClass(page) {
    await page.goto(`${base}/?visit=${Date.now()}#class`);   // a new visit (a hash alone would not reload)
    await page.waitForSelector('#pane-overview .stats, #pane-overview .box', { state: 'visible', timeout: 30000 });
    await sleep(600);
}
const classDoc = async (c = code) => (await root.collection('classrooms').doc(c).get()).data();

test('TF1: the check-in asks once half the class finished, lands in Insider, and stays away when told', { skip, timeout: 300000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });

    // 1. Sign in, accept the terms, make a class, assign The Dig and Where rain comes from.
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await page.reload();
    await page.waitForSelector('#teacher-consent-checkbox', { state: 'visible', timeout: 20000 });
    await page.check('#teacher-consent-checkbox');
    await page.fill('#setup-class-name', 'Period 3');
    await page.click('#btn-create-class');
    await page.waitForURL(/#class$/, { timeout: 30000 });
    await page.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 30000 });
    code = (await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).get()).data().classroomCode;
    await page.click('#btn-assign-several');
    for (const id of ['the-dig', 'water-cycle']) {
        await page.waitForSelector(`#pane-assign [data-item="${id}"]`, { state: 'visible', timeout: 10000 });
        await page.click(`#pane-assign [data-item="${id}"]`);
    }
    await page.click('#btn-save-assign');
    await page.waitForFunction(() => { const t = document.getElementById('mc-toast'); return !!t && /Assignments saved\./.test(t.textContent); }, null, { timeout: 10000 });
    assert.deepEqual((await classDoc()).assignedSims.sort(), ['the-dig', 'water-cycle']);
    assert.equal(await page.locator('#ckin').count(), 0, 'never at the moment of assigning');
    // This teacher picked a focus (AA-134), so the walk below sees only the check-in. Without one,
    // the Comms focus ask (shown once something is assigned) shares the one-ask-a-week cap and
    // holds this week; tests/focus-skills-walk.test.mjs covers that.
    for (let i = 0; i < 25 && !((await classDoc()).asks || {}).focusAt; i++) await sleep(200);   // this page's own note of the ask lands first
    await root.collection('classrooms').doc(code).set({ focus: FOCUS, asks: FieldValue.delete() }, { merge: true });

    // 2. Four students join; two finish The Dig, two finish Where rain comes from.
    await seedStudents(code, 'tf1a', [['the-dig', 'dig', 7, 2], ['water-cycle', 'water-cycle', 5, 2]]);

    // 3. The card asks about The Dig (first in Assigned work).
    await openClass(page);
    await page.waitForSelector('#ckin', { state: 'visible', timeout: 20000 });
    assert.equal(await page.locator('#ckin-h').innerText(), 'How did The Dig go with Period 3?');
    assert.match(await page.locator('#ckin .sub').innerText(), /2 of 4 students finished it/);
    await axe(page, '#ckin', 'the check-in card at 1366');
    await shot(page, 'checkin-card-1366', '#ckin');
    // Send with a row missing: it says which, and nothing is written.
    await page.click('label.ckopt:has(#ck-time-long)');   // a tap on the chip
    await page.click('#ckin-send');
    assert.match(await page.locator('#ckin-status').innerText(), /Pick one answer for Level, Again\?/);
    await page.click('label.ckopt:has(#ck-level-right)');
    await page.click('label.ckopt:has(#ck-again-yes)');
    await page.fill('#ckin-comment', COMMENT);
    assert.match(await page.locator('#ckin-count').innerText(), new RegExp(`^${COMMENT.length} of 500 characters$`));
    await page.click('#ckin-send');
    await page.waitForSelector('#ckin .ckin-thanks', { timeout: 10000 });
    assert.match(await page.locator('#ckin .ckin-thanks').innerText(), /Thanks, this goes straight to the person who builds these\./);
    const ck = (await root.collection('teacher_checkins').doc(`${code}_the-dig`).get()).data();
    assert.ok(ck, 'one teacher_checkins document');
    assert.deepEqual({ t: ck.teacherUid, c: ck.classCode, m: ck.moduleId, time: ck.time, level: ck.level, again: ck.again, comment: ck.comment }, { t: TEACHER.uid, c: code, m: 'the-dig', time: 'long', level: 'right', again: 'yes', comment: COMMENT });
    const msgs = (await root.collection('messages').where('senderUid', '==', TEACHER.uid).get()).docs.map((d) => d.data());
    assert.equal(msgs.length, 1, 'one Inbox message');
    assert.equal(msgs[0].kind, 'checkin');
    assert.equal(msgs[0].checkinId, `${code}_the-dig`);
    assert.equal((await classDoc()).checkins['the-dig'], 'sent');

    // 4. Next visit: Where rain comes from. Not now, then "Don't ask about this one again".
    await openClass(page);
    await page.waitForSelector('#ckin', { state: 'visible', timeout: 20000 });
    assert.equal(await page.locator('#ckin-h').innerText(), 'How did Where rain comes from go with Period 3?');
    await page.click('#ckin [data-ckin-act="later"]');
    assert.equal(await page.locator('#ckin').count(), 0, 'Not now hides it for this visit');
    await until(async () => ((await classDoc()).checkins || {})['water-cycle'], (v) => v === 'later', "the class stores 'later'");
    await openClass(page);
    await page.waitForSelector('#ckin', { state: 'visible', timeout: 20000 });
    assert.equal((await page.locator('#ckin [data-ckin-act="later"]').innerText()).trim(), "Don't ask about this one again");
    await page.click('#ckin [data-ckin-act="later"]');
    await until(async () => ((await classDoc()).checkins || {})['water-cycle'], (v) => v === 'never', "the class stores 'never'");
    await openClass(page);
    assert.equal(await page.locator('#ckin').count(), 0, 'dismissed twice: gone for good');

    // 5. A second class (Pro, so it is writable) with 1 of 4 finished: no card.
    await root.collection('teacher_plans').doc(TEACHER.uid).set({ plan: 'pro', proUntil: Timestamp.fromMillis(Date.now() + 30 * 864e5), updatedAt: Date.now() });
    const B = 'TF1BBB';
    await root.collection('classrooms').doc(B).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, name: 'Period 5', createdAt: Timestamp.now(), assignedSims: ['the-dig'], focus: FOCUS });
    await seedStudents(B, 'tf1b', [['the-dig', 'dig', 7, 1]]);
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ classroomCode: B }, { merge: true });
    await openClass(page);
    await page.waitForFunction(() => /1 of 4 played|1 of 4 finished/.test((document.getElementById('pane-overview') || {}).innerText || ''), null, { timeout: 20000 });
    assert.equal(await page.locator('#ckin').count(), 0, '1 of 4 finished: no card');
    assert.deepEqual(errors, [], 'no page errors in Mission Control');
    await ctx.close();
});

test('TF1: the card at 390 is axe-clean', { skip, timeout: 180000 }, async () => {
    // A third class, still to be asked about, for the phone screenshot.
    const C = 'TF1CCC';
    await root.collection('classrooms').doc(C).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, name: 'Period 6', createdAt: Timestamp.now(), assignedSims: ['the-dig'], focus: FOCUS });
    await seedStudents(C, 'tf1c', [['the-dig', 'dig', 7, 3]]);
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ classroomCode: C }, { merge: true });
    const ctx = await context({ width: 390, height: 844 });
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await openClass(page);
    await page.waitForSelector('#ckin', { state: 'visible', timeout: 20000 });
    assert.equal(await page.locator('#ckin-h').innerText(), 'How did The Dig go with Period 6?');
    await page.click('label.ckopt:has(#ck-time-right)');
    await axe(page, '#ckin', 'the check-in card at 390');
    const overflow = await page.evaluate(() => { const r = document.getElementById('ckin').getBoundingClientRect(); return r.right > window.innerWidth + 1; });
    assert.equal(overflow, false, 'the card fits a 390 px screen');
    await shot(page, 'checkin-card-390', '#ckin');
    await ctx.close();
});

test('TF1: Insider shows the check-in in the Inbox and The Dig\'s Teacher pulse', { skip, timeout: 240000 }, async () => {
    // The rollup, so the module page has its tiles (the pulse itself is read live).
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth: adminAuth, log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'tf1-walk' });

    for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
        const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
        const emuHosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
        await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); return (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) ? r.continue() : r.abort(); });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
        await page.goto(`${base}/insider/?emu=1#/inbox`);
        await page.waitForFunction(() => typeof window.__insiderSignIn === 'function', null, { timeout: 20000 });
        await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
        await settle(page);
        await page.selectOption('#inbox-kind', 'checkin');
        await settle(page);
        const rows = page.locator('ul[aria-label="Messages"] > li');
        assert.equal(await rows.count(), 1, 'one teacher check-in in the Inbox');
        assert.match(await rows.first().innerText(), /Check-in/);
        await rows.first().locator('[data-open]').click();
        await page.waitForSelector('[data-checkin-links]', { timeout: 10000 });
        const links = await page.locator('[data-checkin-links] a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
        assert.ok(links.some((h) => /^#\/teachers\//.test(h)), 'links to the teacher');
        assert.ok(links.includes('#/module/the-dig'), "links to The Dig's Teacher pulse");
        assert.match(await rows.first().innerText(), /Time: Too long/);
        if (viewport.width === 1366) await shot(page, 'insider-inbox-checkin', 'ul[aria-label="Messages"] > li');

        await page.goto(`${base}/insider/?emu=1#/module/the-dig?range=30`);
        await settle(page);
        await page.waitForSelector('#teacher-pulse', { timeout: 20000 });
        const pulse = (await page.locator('#teacher-pulse').innerText()).replace(/\s+/g, ' ');
        assert.match(pulse, /1 check-in from teachers/);
        assert.match(pulse, /Too long 1 of 1/);
        assert.match(pulse, /About right 1 of 1/);
        assert.match(pulse, /I'd assign it again 1 of 1/);
        assert.ok(pulse.includes(COMMENT), 'the comment');
        await page.locator('#teacher-pulse').scrollIntoViewIfNeeded();
        await axe(page, '#teacher-pulse', `the Teacher pulse at ${viewport.width}`);
        if (viewport.width === 1366) await shot(page, 'insider-teacher-pulse', '#teacher-pulse');
        assert.deepEqual(errors, [], 'no page errors in Insider');
        await ctx.close();
    }
});

async function settle(page) {
    await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); const p = document.getElementById('page'); return s && s.classList.contains('hidden') && p && p.children.length && !p.querySelector('.skeleton'); }, null, { timeout: 60000 });
    await page.waitForTimeout(400);
}
async function until(fn, ok, what, ms = 10000) {
    const t0 = Date.now();
    let last;
    while (Date.now() - t0 < ms) { last = await fn(); if (ok(last)) return last; await sleep(250); }
    assert.fail(`${what} (within ${ms} ms). Last: ${JSON.stringify(last)}`);
}
