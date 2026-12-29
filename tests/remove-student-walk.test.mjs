// REMOVE A STUDENT WALK (AA-187, RM1, 2026-12-23): a teacher takes a student off her class, on the
// real dashboard, against the LOCAL Firebase emulators.
//
//   npm run test:remove-student   (starts the auth + firestore emulators, runs this file)
//
//   1. At 1366x650 and 390x780: Ana joins on /join/ and finishes part of a lesson. Her teacher opens
//      her menu in Class → Students (mouse and keyboard), cancels once, then removes her: the list
//      and counts update. Ana's open Home drops the class by itself, with no message, and is still
//      clean after a reload, with her progress. She types the code again: same student, same work.
//   2. A student in two classes keeps the other class, its row on Home and its extras (S-04).
//   3. A removed student with a save code opens it on a new device and rejoins as herself (S-08).
//   4. Free plan, 31 students: removing one shows the 31st. A teacher on the roster has no menu.
//      A failure says so in the dialog; "already gone" counts as removed.
//
// The browser's call to teacherRemoveStudent is answered by the real handler
// (functions/admin-users.js) running here on the emulators; only the HTTP shell is a stand-in.
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. RM1_SHOTS=<dir> saves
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:remove-student)' : false;
const SHOTS = process.env.RM1_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy', PW = 'rm1-password-1', DAY = 864e5;
const LESSON = 'privacy-security', OTHER = 'snowball';
const D = (p) => db.doc(`artifacts/${APP}/${p}`);
const has = async (p) => (await D(p).get()).exists;

let srv, base, browser, db, adminAuth, authCore, admin, saveEmail, AXE;
let failNext = 0;   // the next N removals fail on the "server"

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app');
    const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const app = initializeApp({ projectId: APP }, 'remove-student-walk');
    db = getFirestore(app);
    adminAuth = getAuth(app);
    const mod = require('../functions/admin-users.js');
    saveEmail = mod.saveEmail;
    admin = mod.createAdminUsers({ db, auth: adminAuth, appId: APP, FieldValue, Timestamp, log: { info() {}, warn() {}, error() {} }, from: 'x', sendMail: async () => {} });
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

async function context(viewport = { width: 1366, height: 650 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    await ctx.route('https://us-central1-allgood-academy.cloudfunctions.net/teacherRemoveStudent', async (r) => {
        const rq = r.request();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type', 'content-type': 'application/json' };
        if (rq.method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
        try {
            if (failNext > 0) { failNext--; throw new Error('stopped'); }
            const token = await adminAuth.verifyIdToken(String(rq.headers().authorization || '').replace(/^Bearer /, ''));
            const result = await admin.teacherRemoveStudent({ auth: { uid: token.uid, token }, data: JSON.parse(rq.postData()).data });
            return r.fulfill({ status: 200, headers, body: JSON.stringify({ result }) });
        } catch (e) {
            return r.fulfill({ status: 400, headers, body: JSON.stringify({ error: { status: String(e.code || 'internal').toUpperCase().replace(/-/g, '_'), message: e.message, details: e.details } }) });
        }
    });
    return ctx;
}
const FIRESTORE_CHANNEL = /\/google\.firestore\.v1\.Firestore\/(Listen|Write)\/channel\?/;
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => {
        if (m.type() !== 'error' || /net::ERR_FAILED/.test(m.text())) return;
        const at = (m.location() || {}).url || '';
        // Firestore's own WebChannel: a connection the SDK dropped right after a page loads answers
        // its first long-poll with a 400 (PR #261; live-assignments-walk has the full story). Every
        // other failed request still counts, and names its URL.
        if (/status of 400\b/.test(m.text()) && FIRESTORE_CHANNEL.test(at)) return;
        errors.push(`console.error: ${m.text()}${at ? ` [${at}]` : ''}`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
async function axe(page, selector, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}
async function teacher(uid, name, code, className, extra = {}) {
    const email = `${uid}@example.com`;
    await adminAuth.createUser({ uid, email, password: PW, displayName: name, emailVerified: true });
    await D(`classrooms/${code}`).set({ teacherUid: uid, teacherName: name, name: className, createdAt: new Date(Date.now() - 30 * DAY), ...extra });
    await D(`teacher_free_class/${uid}`).set({ firstClassCode: code, createdAt: new Date() });
    await D(`users/${uid}`).set({ role: 'teacher', displayName: name, email, classroomCode: code, teacherConsent: { acceptedAt: new Date(), version: 'v1' } });
    return email;
}
const enrol = (code, uid, nickname, daysAgo = 5) => D(`classroom_members/${code}_${uid}`).set({ uid, classroomCode: code, nickname, joinedAt: new Date(Date.now() - daysAgo * DAY) });
async function signIn(page, email, pw = PW) {
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ e, p }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, e, p);
    }, { e: email, p: pw });
}
async function openStudents(page, email) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await signIn(page, email);
    await page.goto(`${base}/#students`);
    await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelector('#pane-students tr.r'), null, { timeout: 25000 });
}
const roster = (page) => page.$$eval('#pane-students tr.r .nm', (l) => l.map((x) => x.lastChild.textContent.trim()));
const more = (name) => `#pane-students [aria-label="Options for ${name}"]`;
async function askRemove(page, name) {
    await page.click(more(name));
    await page.click('#btn-stu-remove');
    await page.waitForSelector('#rm-dlg:not([hidden])');
}
const toastSays = (page, text) => page.waitForFunction((t) => { const el = document.getElementById('mc-toast'); return el && !el.hidden && el.textContent === t; }, text, { timeout: 10000 });
const homeReady = (page, n) => page.waitForFunction((k) => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide') && window.agDash.classes.length === k, n, { timeout: 25000 });
async function joinPage(page, code, nickname) {
    await page.goto(`${base}/join/?c=${code}`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    const ask = page.locator('#ask [data-ans="new"]');
    if (await ask.isVisible().catch(() => false)) await ask.click();
    await page.fill('#nickname', nickname);
    await page.click('#join-btn');
    // Join signs her in, and on a slow machine that is still on its way here: share that sign-in
    // (waitForAuthReady would answer "nobody yet").
    const uid = await page.evaluate(async () => (await window.AuthCore.anonymousSessionOnly()).uid);
    for (let i = 0; i < 60 && !(await has(`classroom_members/${code}_${uid}`)); i++) await new Promise((r) => setTimeout(r, 250));
    assert.ok(await has(`classroom_members/${code}_${uid}`), `${nickname} joined`);
    await page.waitForTimeout(400);   // the profile write that follows the membership
    return uid;
}
const words = (page) => page.evaluate(() => document.body.innerText);

for (const vp of [{ width: 1366, height: 650 }, { width: 390, height: 780 }]) {
    test(`RM1: removed, Home is clean, and she rejoins with her work (${vp.width}x${vp.height})`, { skip, timeout: 180000 }, async () => {
        const w = vp.width, CODE = `RMA${w}`;
        const email = await teacher(`rm1_t_${w}`, 'Ms. Rivera', CODE, 'Period 3', { assignedModules: [LESSON] });
        await D(`users/rm1_ben_${w}`).set({ role: 'student', displayName: 'Ben', classroomCode: CODE });
        await enrol(CODE, `rm1_ben_${w}`, 'Ben');

        // Ana joins, and has work.
        const actx = await context(vp);
        const ana = await actx.newPage();
        const aerr = watchErrors(ana);
        const uid = await joinPage(ana, CODE, 'Ana');
        await D(`users/${uid}/module_progress/${LESSON}`).set({ highestUnlocked: 3, pageCompletion: { 0: true, 1: true, 2: false }, lastUpdated: new Date() });
        await D(`users/${uid}/game_scores/g1`).set({ gameName: 'Take the Bait', completed: true, finalScore: 9, lastUpdated: new Date() });
        await D(`classroom_assignments/${CODE}_${uid}`).set({ uid, classroomCode: CODE, modules: [], games: [], sims: [OTHER] });
        await D(`classrooms/${CODE}/rubric_scores/${uid}_el-mundial`).set({ uid, story: 'el-mundial', classroomCode: CODE, teacherUid: `rm1_t_${w}`, levels: { 0: 2 } });
        await ana.goto(`${base}/#home`);
        await homeReady(ana, 1);
        assert.match(await words(ana), /Ms\. Rivera/);

        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await openStudents(page, email);
        assert.deepEqual(await roster(page), ['Ana', 'Ben']);
        assert.equal(await page.textContent('#cnt-students'), '2');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'no sideways scroll');

        if (SHOTS) {
            await page.evaluate(() => { const r = document.querySelectorAll('#pane-students tr.r')[1]; r.querySelector('.nm').lastChild.textContent = 'Maximiliana-Bartholomewa'; r.children[5].innerHTML = '<span class="tag flag quiet">Quiet</span> <span class="tag flag struggling">Needs support</span>'; r.scrollIntoView({ block: 'center' }); });
            await shot(page, `${w}-0-long`);
            await page.evaluate(() => document.querySelector('[data-filter-chip="all"]').click());
        }
        // The longest nickname with both labels still leaves the ⋯ inside the table, which clips.
        const fits = await page.evaluate(() => {
            const row = document.querySelectorAll('#pane-students tr.r')[1];
            const nm = row.querySelector('.nm').lastChild, was = nm.textContent, cell = row.children[5], tags = cell.innerHTML;
            nm.textContent = 'Maximiliana-Bartholomewa';
            cell.innerHTML = '<span class="tag flag quiet">Quiet</span> <span class="tag flag struggling">Needs support</span>';
            const b = row.querySelector('.more').getBoundingClientRect(), t = document.querySelector('#pane-students .tablewrap').getBoundingClientRect();
            nm.textContent = was; cell.innerHTML = tags;
            return Math.round(t.right - b.right);
        });
        assert.ok(fits >= 0, `the ⋯ button is ${-fits}px past the table's edge`);

        // The menu: 44px, on screen, opened by keyboard, Escape goes back to its button.
        const box = await page.locator(more('Ana')).boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44 && box.x + box.width <= w, `the ⋯ button: ${JSON.stringify(box)}`);
        await page.focus(more('Ana'));
        await page.keyboard.press('Enter');
        assert.equal(await page.getAttribute(more('Ana'), 'aria-expanded'), 'true');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'btn-stu-remove');
        const mb = await page.locator('#stu-menu').boundingBox();
        assert.ok(mb.x >= 0 && mb.x + mb.width <= w && mb.y >= 0 && mb.y + mb.height <= vp.height, `the menu is on screen: ${JSON.stringify(mb)}`);
        await axe(page, '#stu-menu', 'the menu');
        await axe(page, '#pane-students', 'the student list');
        await shot(page, `${w}-1-menu`);
        await page.keyboard.press('Escape');
        assert.equal(await page.isVisible('#stu-menu'), false);
        const onMore = () => page.evaluate(() => document.activeElement.getAttribute('aria-label'));
        assert.equal(await onMore(), 'Options for Ana');

        // The question, word for word; Cancel changes nothing.
        await askRemove(page, 'Ana');
        assert.equal(await page.textContent('#rm-title'), 'Remove Ana from Period 3?');
        assert.deepEqual(await page.$$eval('#rm-body p', (l) => l.map((x) => x.textContent)), ["They leave your list and reports. They keep their account and everything they've done.", 'They can join again with your class code.']);
        assert.deepEqual(await page.$$eval('#rm-dlg .btn', (l) => l.map((x) => x.textContent)), ['Remove', 'Cancel']);
        await axe(page, '#rm-dlg', 'the dialog');
        await shot(page, `${w}-2-dialog`);
        await page.click('#btn-rm-cancel');
        assert.equal(await onMore(), 'Options for Ana', 'focus comes back to the menu button');
        assert.ok(await has(`classroom_members/${CODE}_${uid}`));

        await askRemove(page, 'Ana');
        await page.click('#btn-rm-go');
        await toastSays(page, 'Ana was removed.');
        assert.equal(await page.isVisible('#rm-dlg'), false);
        assert.deepEqual(await roster(page), ['Ben']);
        assert.equal(await page.textContent('#cnt-students'), '1');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'stu-title');
        await shot(page, `${w}-3-removed`);
        for (const p of [`classroom_members/${CODE}_${uid}`, `classroom_assignments/${CODE}_${uid}`, `classrooms/${CODE}/rubric_scores/${uid}_el-mundial`]) assert.equal(await has(p), false, p);
        await page.reload();
        await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelector('#pane-students tr.r'), null, { timeout: 25000 });
        assert.deepEqual(await roster(page), ['Ben'], 'and after a reload');

        // Ana's Home, open all along: the class is gone by itself. Then after a reload.
        for (const when of ['live', 'reloaded']) {
            if (when === 'reloaded') await ana.reload();
            await homeReady(ana, 0);
            await ana.waitForFunction(() => !/Ms\. Rivera|Period 3/.test(document.body.innerText), null, { timeout: 8000 });
            assert.ok(!/removed|no longer in/i.test(await words(ana)), `${when}: nothing says she was removed`);
            await ana.click('#sc-av');
            assert.match(await ana.textContent('#sc-acct'), /Not in a class yet/, when);
            await ana.keyboard.press('Escape');
            assert.equal(await ana.evaluate(() => window.agDash.uid), uid);
        }
        assert.ok(await has(`users/${uid}/module_progress/${LESSON}`));
        assert.ok(await has(`users/${uid}/game_scores/g1`));
        await shot(ana, `${w}-4-student-home`);

        // She types the code again: the same student, with her work.
        assert.equal(await joinPage(ana, CODE, 'Ana'), uid, 'the same account');
        await ana.goto(`${base}/#home`);
        await homeReady(ana, 1);
        assert.match(await words(ana), /Ms\. Rivera/);
        await page.reload();
        await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelectorAll('#pane-students tr.r').length === 2, null, { timeout: 25000 });
        await page.click('#pane-students [data-open]:has-text("Ana")');
        assert.match(await page.textContent('#drawer'), /In progress/, 'her lesson is where she left it');
        await shot(page, `${w}-5-rejoined`);
        assert.deepEqual(errors, [], 'no console errors for the teacher');
        assert.deepEqual(aerr, [], 'none for the student');
        await ctx.close(); await actx.close();
    });
}

test('RM1: a student in two classes keeps the other one, live and after a reload (S-04)', { skip, timeout: 120000 }, async () => {
    const mathEmail = await teacher('rm1_math', 'Mr. Math', 'RMMATH', 'Math', { assignedModules: [LESSON] });
    await teacher('rm1_adv', 'Ms. Advisory', 'RMADV', 'Advisory', { assignedSims: [OTHER] });
    await adminAuth.createUser({ uid: 'rm1_both', email: 'rm1_both@example.com', password: PW });
    await D('users/rm1_both').set({ role: 'student', displayName: 'Mia', classroomCode: 'RMMATH' });
    await enrol('RMADV', 'rm1_both', 'Mia', 9); await enrol('RMMATH', 'rm1_both', 'Mia T.', 2);
    await D('classroom_assignments/RMADV_rm1_both').set({ uid: 'rm1_both', classroomCode: 'RMADV', modules: ['digital-citizenship'], games: [], sims: [] });
    const sctx = await context();
    const kid = await sctx.newPage();
    const kerr = watchErrors(kid);
    await kid.addInitScript(() => (localStorage.setItem('ag_role', 'student'), localStorage.setItem('ag_space_seen', '1')));
    await signIn(kid, 'rm1_both@example.com');
    await kid.goto(`${base}/#home`);
    await homeReady(kid, 2);

    const ctx = await context();
    const page = await ctx.newPage();
    await openStudents(page, mathEmail);
    await askRemove(page, 'Mia T.');
    await page.click('#btn-rm-go');
    await toastSays(page, 'Mia T. was removed.');
    await page.waitForSelector('#pane-students .empty');
    for (const when of ['live', 'reloaded']) {
        if (when === 'reloaded') await kid.reload();
        await homeReady(kid, 1);
        assert.deepEqual(await kid.evaluate(() => [window.agDash.classes[0].code, window.agDash.classInfo.code]), ['RMADV', 'RMADV'], when);
        await kid.waitForFunction(() => /Ms\. Advisory/.test(document.body.innerText) && !/Mr\. Math/.test(document.body.innerText), null, { timeout: 8000 });
    }
    assert.equal((await D('users/rm1_both').get()).data().classroomCode, 'RMADV');
    assert.ok(await has('classroom_assignments/RMADV_rm1_both'));
    assert.deepEqual(kerr, []);
    await ctx.close(); await sctx.close();
});

test('RM1: removed, then back on a new device with her save code: same student, one row (S-08)', { skip, timeout: 120000 }, async () => {
    const email = await teacher('rm1_dev', 'Ms. Device', 'RMDEV', 'Period 1', { assignedModules: [LESSON] });
    const SAVE = 'MAPLE-RIVER-COMET-4821';
    await adminAuth.createUser({ uid: 'rm1_saved', email: saveEmail(SAVE), password: SAVE });
    await D('users/rm1_saved').set({ role: 'student', displayName: 'Noor', classroomCode: 'RMDEV' });
    await D(`users/rm1_saved/module_progress/${LESSON}`).set({ highestUnlocked: 2, pageCompletion: { 0: true, 1: false }, lastUpdated: new Date() });
    await enrol('RMDEV', 'rm1_saved', 'Noor');
    const ctx = await context();
    const page = await ctx.newPage();
    await openStudents(page, email);
    await askRemove(page, 'Noor');
    await page.click('#btn-rm-go');
    await toastSays(page, 'Noor was removed.');
    await ctx.close();

    const nctx = await context();
    const dev = await nctx.newPage();
    const errors = watchErrors(dev);
    await dev.addInitScript(() => (localStorage.setItem('ag_role', 'student'), localStorage.setItem('ag_space_seen', '1')));
    await signIn(dev, saveEmail(SAVE), SAVE);   // what "I have a save code" does with the code
    await dev.goto(`${base}/#home`);
    await homeReady(dev, 0);
    assert.equal(await dev.evaluate(() => window.agDash.saveState), 'code', 'her save code still opens her');
    assert.equal(await joinPage(dev, 'RMDEV', 'Noor'), 'rm1_saved');
    const rows = await db.collection(`artifacts/${APP}/classroom_members`).where('classroomCode', '==', 'RMDEV').get();
    assert.deepEqual(rows.docs.map((d) => d.data().uid), ['rm1_saved']);
    assert.ok(await has(`users/rm1_saved/module_progress/${LESSON}`));
    assert.deepEqual(errors, []);
    await nctx.close();
});

test('RM1: free plan: removing one of 31 shows the 31st; a teacher has no menu; a failure says so; already gone is removed', { skip, timeout: 120000 }, async () => {
    const email = await teacher('rm1_full', 'Ms. Full', 'RMFULL', 'Period 6', { assignedModules: [LESSON] });
    for (let i = 1; i <= 31; i++) {
        const n = String(i).padStart(2, '0');
        await D(`users/rm1_f${n}`).set({ role: i === 2 ? 'teacher' : 'student', displayName: `Kid ${n}` });
        await enrol('RMFULL', `rm1_f${n}`, `Kid ${n}`, 40 - i);
    }
    const ctx = await context();
    const page = await ctx.newPage();
    await openStudents(page, email);
    assert.equal((await roster(page)).length, 30);
    assert.ok(!(await roster(page)).includes('Kid 31'));
    assert.match(await page.textContent('#pane-students .over'), /\+1 more student joined/);
    assert.equal(await page.locator(more('Kid 02')).count(), 0, 'a teacher on the roster has no Remove');

    // Ticked for extra work, then removed: the selection goes with them. The first try fails.
    await page.check('#pane-students [data-tick="rm1_f05"]');
    failNext = 1;
    await askRemove(page, 'Kid 05');
    await page.click('#btn-rm-go');
    await page.waitForSelector('#rm-error:not([hidden])');
    assert.equal(await page.textContent('#rm-error'), "Couldn't remove Kid 05. Please try again.");
    await axe(page, '#rm-dlg', 'the dialog with its error');
    assert.equal((await roster(page)).includes('Kid 05'), true);
    await page.click('#btn-rm-go');
    await toastSays(page, 'Kid 05 was removed.');
    const now = await roster(page);
    assert.equal(now.length, 30);
    assert.ok(now.includes('Kid 31') && !now.includes('Kid 05'), 'the place goes to the next student');
    assert.equal(await page.locator('#pane-students .over').count(), 0);
    assert.equal(await page.locator('#pane-students .bulk').count(), 0, 'nobody is still selected');
    assert.equal(await page.textContent('#cnt-students'), '30');

    // Kid 30's row is far down: the menu still opens on screen. They left a moment ago.
    await D('classroom_members/RMFULL_rm1_f30').delete();
    await page.locator(more('Kid 30')).scrollIntoViewIfNeeded();
    await page.click(more('Kid 30'));
    const mb = await page.locator('#stu-menu').boundingBox();
    assert.ok(mb && mb.y >= 0 && mb.y + mb.height <= 650, `on screen: ${JSON.stringify(mb)}`);
    await page.click('#btn-stu-remove');
    await page.click('#btn-rm-go');
    await toastSays(page, 'Kid 30 was removed.');
    assert.equal((await roster(page)).length, 29);
    await ctx.close();
});
