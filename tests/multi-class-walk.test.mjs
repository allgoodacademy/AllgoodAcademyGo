// ONE STUDENT, SEVERAL CLASSES WALK (AA-151, MC1): William's case, end to end, on the real
// /join/, dashboard and Mission Control, against the LOCAL Firebase emulators.
//
//   npm run test:multi-class   (starts the auth + firestore emulators, runs this file)
//
// A student's math teacher (Ms. Rivera, Math) shares a simulation through Google Classroom;
// later their advisory teacher (Mr. Okafor, Advisory) shares a Digital Decisions Lab with a
// different class code. The walk (the work item's "Done means"):
//   1. A fresh student opens Ms. Rivera's link, types "Mia T." and lands in The Snowball.
//   2. The same browser opens Mr. Okafor's Lab link, types "Mia", and sees the one plain line
//      "You're now in 2 classes. Your work shows up for both teachers." on the way into the Lab.
//      Each membership keeps its own nickname; the profile's classroomCode is the newest class.
//   3. Home: "From Ms. Rivera · Math" (The Snowball only) and "From Mr. Okafor · Advisory"
//      (Privacy & Security only), and each teacher's focus skills under that teacher, never
//      mixed. Profile: a card per class with the name each teacher sees. axe finds nothing.
//   4. Re-opening Ms. Rivera's link goes straight into The Snowball (no nickname).
//   5. Each teacher's roster shows the right nickname, and each report counts only its own
//      lesson (Privacy & Security is finished: Mr. Okafor's report counts it, Ms. Rivera's
//      class neither assigns nor counts it).
//   6. An older student (membership with no nickname, from before MC1) who joins a 2nd class
//      under a new name is not renamed in the first class: the first membership is given the
//      old name before the profile changes. A student from before the join table (profile
//      classroomCode only) stays on the first teacher's roster.
//
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST. MC1_SHOTS=<dir>
// saves screenshots.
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
let AXE = '';
try { AXE = require('node:fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = ''; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:multi-class)' : false;
const SHOTS = process.env.MC1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const PW = 'mc1-password-1';
const MATH = { uid: 'mc1_math', email: 'mc1-math@example.com', name: 'Ms. Rivera', code: 'MC1MTH', className: 'Math', sim: 'snowball', focus: ['sel.self.pause-reply'] };
const ADV = { uid: 'mc1_adv', email: 'mc1-adv@example.com', name: 'Mr. Okafor', code: 'MC1ADV', className: 'Advisory', lab: 'privacy-security', focus: ['dc.safety.spot-scam'] };
const OLD = { uid: 'mc1_old', email: 'mc1-old@example.com', name: 'Ms. Older', code: 'MC1OLD', className: 'Homeroom' };
const LINK_A = `/join/?c=${MATH.code}&go=${MATH.sim}&src=gc`;
const LINK_B = `/join/?c=${ADV.code}&go=${ADV.lab}&src=gc`;
const TWO = "You're now in 2 classes. Your work shows up for both teachers.";

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'multi-class-walk');
    db = getFirestore(getApp('multi-class-walk'));
    adminAuth = getAuth(getApp('multi-class-walk'));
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
    for (const t of [MATH, ADV, OLD]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: PW, displayName: t.name, emailVerified: true })
            .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
    }
    await db.doc(`artifacts/${APP}/classrooms/${MATH.code}`).set({ teacherUid: MATH.uid, teacherName: MATH.name, name: MATH.className, createdAt: new Date(),
        assignedModules: [], assignedGames: [], assignedSims: [MATH.sim], firstAssignedAt: new Date(), focus: { skills: MATH.focus, packs: [], notSure: false } });
    await db.doc(`artifacts/${APP}/classrooms/${ADV.code}`).set({ teacherUid: ADV.uid, teacherName: ADV.name, name: ADV.className, createdAt: new Date(),
        assignedModules: [ADV.lab], assignedGames: [], assignedSims: [], firstAssignedAt: new Date(), focus: { skills: ADV.focus, packs: [], notSure: false } });
    await db.doc(`artifacts/${APP}/classrooms/${OLD.code}`).set({ teacherUid: OLD.uid, teacherName: OLD.name, name: OLD.className, createdAt: new Date(),
        assignedModules: ['social-intelligence'], assignedGames: [], assignedSims: [] });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(name) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host) || u.protocol === 'about:') return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    // The one-line count is shown on the way into the lesson, which then loads: remember every
    // text it shows, across that navigation (same tab, same origin).
    await ctx.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
            const el = document.getElementById('joined-count');
            if (!el) return;
            new MutationObserver(() => {
                if (!el.textContent) return;
                const seen = JSON.parse(sessionStorage.getItem('mc1_seen') || '[]');
                seen.push({ text: el.textContent, hidden: el.hidden });
                sessionStorage.setItem('mc1_seen', JSON.stringify(seen));
            }).observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
        });
    });
    ctx.label = name;
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: false }); };
async function axe(page, selector, label) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}
// AA-140 (if it has landed) asks a fresh device "Have you used Allgood Academy before?" first.
async function newHereIfAsked(page) {
    const ask = page.locator('#ask [data-ans="new"]');
    if (await ask.count() && await ask.isVisible().catch(() => false)) await ask.click();
}
async function joinFromLink(page, link, nickname, lessonPath) {
    await page.goto(base + link);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    await newHereIfAsked(page);
    await page.fill('#nickname', nickname);
    await Promise.all([page.waitForURL(lessonPath, { timeout: 25000 }), page.click('#join-btn')]);
}
const member = async (code, uid) => (await db.doc(`artifacts/${APP}/classroom_members/${code}_${uid}`).get());
async function signInTeacher(page, t) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); localStorage.setItem('aa_ns_v1', JSON.stringify({ hidden: Date.now() })); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, pw }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, pw);
    }, { email: t.email, pw: PW });
    await page.goto(`${base}/#home`);
    await page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready, null, { timeout: 25000 });
}

let kid = '';
let kidCtx = null;

/* ================= 1 + 2: two classes, two links ================= */
test('MC1: a student joins Math from a sim link, then Advisory from a Lab link; one plain line, a nickname per class', { skip, timeout: 180000 }, async () => {
    kidCtx = await context('student');
    const page = await kidCtx.newPage();
    const errors = watchErrors(page);

    await joinFromLink(page, LINK_A, 'Mia T.', /\/simulations\/snowball\/$/);
    kid = await page.evaluate(async () => { const u = await window.AuthCore.waitForAuthReady(); return u && u.uid; });
    assert.ok(kid, 'the student has a session');
    let seen = await page.evaluate(() => JSON.parse(sessionStorage.getItem('mc1_seen') || '[]'));
    assert.deepEqual(seen, [], 'a first class gets no count line');
    let a = await member(MATH.code, kid);
    assert.equal(a.data().nickname, 'Mia T.');
    // The Classroom link also tags this class's row as a Classroom join (AA-150, MH2).
    assert.deepEqual(Object.keys(a.data()).sort(), ['classroomCode', 'joinSource', 'joinedAt', 'nickname', 'uid']);
    assert.equal(a.data().joinSource, 'gc');

    await joinFromLink(page, LINK_B, 'Mia', /\/jsh\/digital-decisions-lab\/privacy-security\/$/);
    seen = await page.evaluate(() => JSON.parse(sessionStorage.getItem('mc1_seen') || '[]'));
    assert.deepEqual(seen.map((x) => x.text), [TWO], 'the one plain line, once');
    assert.equal(seen[0].hidden, false, 'and it was shown');
    a = await member(MATH.code, kid);
    const b = await member(ADV.code, kid);
    assert.equal(a.data().nickname, 'Mia T.', 'joining Advisory did not rename them in Math');
    assert.equal(b.data().nickname, 'Mia');
    assert.equal(b.data().joinSource, 'gc', 'each Classroom join is tied to its own class');
    assert.equal(a.data().joinSource, 'gc', 'and the Math row keeps its own');
    const me = (await db.doc(`artifacts/${APP}/users/${kid}`).get()).data();
    assert.equal(me.classroomCode, ADV.code, 'classroomCode is the class joined most recently');
    assert.equal(me.displayName, 'Mia', "the student's own name is the newest nickname");
    assert.deepEqual(errors, []);
});

/* ================= 3: Home and Profile ================= */
test('MC1: Home shows both teachers\' assignments, each under its teacher, with each focus shelf under its own teacher', { skip: skip, timeout: 180000 }, async () => {
    assert.ok(kid, 'step 1 ran');
    const page = await kidCtx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}/#home`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled && (window.agDash.classes || []).length === 2, null, { timeout: 25000 });
    await page.waitForSelector('#fx-stu-h-2', { timeout: 15000 });
    const shelves = await page.evaluate(() => [...document.querySelectorAll('#sc-home-rows > .sc-shelf')].map((s) => ({
        h: s.querySelector('h2').textContent,
        note: (s.querySelector('.note') || {}).textContent || '',
        ids: [...s.querySelectorAll('.sc-card[data-id]')].map((c) => c.dataset.id),
        pills: [...s.querySelectorAll('.fx-pill')].map((p) => p.textContent),
    })));
    const heads = shelves.map((s) => s.h);
    // AA-206: each teacher's focus skills sit in the heading of that teacher's own row.
    assert.deepEqual(heads.slice(0, 2), ['From Ms. Rivera · Math', 'From Mr. Okafor · Advisory'], `grouped by teacher, oldest class first (${heads.join(' / ')})`);
    assert.deepEqual(shelves[0].ids, [MATH.sim], "Ms. Rivera's row holds her simulation only");
    assert.deepEqual(shelves[1].ids, [ADV.lab], "Mr. Okafor's row holds his Lab only");
    assert.deepEqual(shelves[0].pills, ['Three seconds first'], "Ms. Rivera's focus skills under her");
    assert.deepEqual(shelves[1].pills, ['Spot a scam'], "Mr. Okafor's under him: never mixed");
    assert.equal(shelves[0].note, 'Your class: Math');
    assert.equal(shelves[1].note, 'Your class: Advisory');
    assert.equal(await page.textContent('#sc-class-new'), '', 'no "New from" line on a first look');
    await page.evaluate(() => document.querySelector('#sc-home-rows').scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(300);
    await shot(page, '1-home-two-classes');
    await axe(page, '#sc-home-rows', 'Home with two classes');

    // A teacher assigns something new while Home is open: the line names that teacher.
    await db.doc(`artifacts/${APP}/classrooms/${ADV.code}`).set({ assignedModules: [ADV.lab, 'digital-citizenship'] }, { merge: true });
    await page.waitForFunction(() => /^New from Mr\. Okafor: Digital Citizenship\.$/.test(document.getElementById('sc-class-new').textContent), null, { timeout: 15000 });
    await db.doc(`artifacts/${APP}/classrooms/${ADV.code}`).set({ assignedModules: [ADV.lab] }, { merge: true });

    // Profile: one card per class, the name each teacher sees, and a way to join another.
    await page.click('#sc-av');
    await page.click('[data-acct="profile"]');
    await page.waitForSelector('#sc-profile .sc-pc [data-prof="leave"]', { timeout: 10000 });
    const cards = await page.evaluate(() => [...document.querySelectorAll('#sc-profile .sc-pc')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
    assert.ok(cards.some((t) => /^Math /.test(t) && /Ms\. Rivera sees what you finish, not what you type, under the name Mia T\. Leave/.test(t)), cards.join(' | '));
    assert.ok(cards.some((t) => /^Advisory /.test(t) && /Mr\. Okafor sees .* under the name Mia\./.test(t)), cards.join(' | '));
    assert.ok(cards.some((t) => /^Join another class /.test(t)));
    assert.match(await page.textContent('#sc-profile .sc-prof-h p'), /In 2 classes/);
    assert.equal(await page.locator('#sc-profile [data-prof="leave"]').count(), 2, 'a Leave per class');
    await shot(page, '2-profile-two-classes');
    await axe(page, '#sc-profile', 'Profile with two classes');
    assert.deepEqual(errors, []);
    await page.close();
});

/* ================= 4: class A's link again ================= */
test('MC1: re-opening Ms. Rivera\'s link goes straight into The Snowball', { skip, timeout: 120000 }, async () => {
    assert.ok(kid, 'step 1 ran');
    const page = await kidCtx.newPage();
    await page.goto(base + LINK_A);
    await page.waitForURL(/\/simulations\/snowball\/$/, { timeout: 20000 });
    const a = await member(MATH.code, kid);
    assert.equal(a.data().nickname, 'Mia T.', 'not asked again, not renamed');
    await page.close();
});

/* ================= 5: each teacher ================= */
test('MC1: each roster shows the nickname typed for that class; each report counts only its own lesson', { skip, timeout: 180000 }, async () => {
    assert.ok(kid, 'step 1 ran');
    // Mia finishes Privacy & Security (Mr. Okafor's Lab).
    await db.doc(`artifacts/${APP}/users/${kid}/game_scores/ps1`).set({ gameName: 'Privacy & Security', completed: true, lastUpdated: new Date() });
    for (const [t, nick, mine, other] of [[MATH, 'Mia T.', MATH.sim, ADV.lab], [ADV, 'Mia', ADV.lab, MATH.sim]]) {
        const ctx = await context(`teacher-${t.uid}`);
        const page = await ctx.newPage();
        await signInTeacher(page, t);
        await page.waitForFunction(({ uid }) => window.agTeacher.students.some((s) => s.uid === uid), { uid: kid }, { timeout: 15000 });
        const row = await page.evaluate((uid) => window.agTeacher.students.find((s) => s.uid === uid), kid);
        assert.equal(row.name, nick, `${t.name}'s roster: ${nick}`);
        const assigned = await page.evaluate(() => window.agTeacher.assignedIds());
        assert.deepEqual(assigned, [mine], `${t.name} assigned only ${mine}`);
        const pMine = await page.evaluate((id) => window.agTeacher.progress(id), mine);
        const pOther = await page.evaluate((id) => window.agTeacher.progress(id), other);
        assert.equal(pMine.n, 1, `${t.name}'s report counts Mia on ${mine}`);
        assert.equal(pOther.n, 0, `${t.name}'s report does not count the other teacher's ${other}`);
        if (t === ADV) assert.equal(pMine.done, 1, "Mr. Okafor's report: Mia finished his Lab");
        if (SHOTS) {
            await page.evaluate(() => window.agTeacher.setTab('students'));
            await page.waitForTimeout(1200);
            await shot(page, `3-roster-${t.uid}`);
        }
        await ctx.close();
    }
});

/* ================= 6: students from before MC1 ================= */
test('MC1: an older student joining a 2nd class under a new name is not renamed, or dropped, in the first', { skip, timeout: 180000 }, async () => {
    const ctx = await context('older');
    const page = await ctx.newPage();
    await page.goto(`${base}/join/`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    const uid = await page.evaluate(async () => (await window.AuthCore.startSession()).uid);
    // Joined Homeroom before MC1: a membership with no nickname, the name on the profile.
    await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', isGuest: true, displayName: 'Old Name', classroomCode: OLD.code });
    await db.doc(`artifacts/${APP}/classroom_members/${OLD.code}_${uid}`).set({ classroomCode: OLD.code, uid, joinedAt: new Date() });
    await page.reload();
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    await newHereIfAsked(page);
    await page.fill('#code', MATH.code);
    await page.fill('#nickname', 'New Name');
    await page.click('#join-btn');
    await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
    assert.equal(await page.textContent('#joined-count'), TWO);
    assert.equal(await page.isVisible('#joined-count'), true);
    assert.match(await page.textContent('#joined-you'), /Your teacher sees you as New Name\./);
    await shot(page, '4-joined-second-class');
    assert.equal((await member(OLD.code, uid)).data().nickname, 'Old Name', 'Homeroom keeps the name its teacher knew');
    assert.equal((await member(MATH.code, uid)).data().nickname, 'New Name');

    // From before the join table: only a profile classroomCode. Joining another class keeps them
    // on the first teacher's roster (a membership is made for it, with the old name).
    const p2 = await (await context('legacy')).newPage();
    await p2.goto(`${base}/join/`);
    await p2.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    const uid2 = await p2.evaluate(async () => (await window.AuthCore.startSession()).uid);
    await db.doc(`artifacts/${APP}/users/${uid2}`).set({ role: 'student', isGuest: true, displayName: 'Legacy Kid', classroomCode: OLD.code });
    await p2.reload();
    await p2.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await p2.waitForTimeout(600);
    await newHereIfAsked(p2);
    await p2.fill('#code', ADV.code);
    await p2.fill('#nickname', 'Legacy');
    await p2.click('#join-btn');
    await p2.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
    assert.equal(await p2.textContent('#joined-count'), TWO);
    const kept = await member(OLD.code, uid2);
    assert.ok(kept.exists, 'a Homeroom membership was made, so Ms. Older still sees them');
    assert.equal(kept.data().nickname, 'Legacy Kid');

    const tctx = await context('teacher-old');
    const tpage = await tctx.newPage();
    await signInTeacher(tpage, OLD);
    await tpage.waitForFunction(({ a, b }) => {
        const s = window.agTeacher.students;
        return s.some((x) => x.uid === a && x.name === 'Old Name') && s.some((x) => x.uid === b && x.name === 'Legacy Kid');
    }, { a: uid, b: uid2 }, { timeout: 15000 });
    await tctx.close();
    await ctx.close();
});

/* ================= Leave one class ================= */
test('MC1: leaving one class leaves only that one; Home keeps the other teacher\'s row', { skip, timeout: 120000 }, async () => {
    assert.ok(kid, 'step 1 ran');
    const page = await kidCtx.newPage();
    page.on('dialog', (d) => d.accept());
    await page.goto(`${base}/#profile`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled && (window.agDash.classes || []).length === 2, null, { timeout: 25000 });
    await page.waitForSelector(`#sc-profile [data-prof="leave"][data-code="${ADV.code}"]`, { timeout: 10000 });
    const logs = [];
    page.on('console', (m) => logs.push(m.text()));
    // Mia finished a Lab in step 5, so the one-time "save your progress" nudge may be up: close it.
    await page.waitForTimeout(1200);
    if (await page.isVisible('#save-modal')) {
        await page.keyboard.press('Escape');
        await page.waitForSelector('#save-modal', { state: 'hidden', timeout: 5000 });
    }
    await page.click(`#sc-profile [data-prof="leave"][data-code="${ADV.code}"]`);
    let gone = false;
    for (let i = 0; i < 40 && !gone; i++) { gone = !(await member(ADV.code, kid)).exists; if (!gone) await new Promise((r) => setTimeout(r, 300)); }
    assert.equal(gone, true, `Advisory left (${logs.join(' | ')})`);
    assert.equal((await member(MATH.code, kid)).exists, true, 'Math kept');
    const me = (await db.doc(`artifacts/${APP}/users/${kid}`).get()).data();
    assert.equal(me.classroomCode, MATH.code, 'the profile now names the class still joined');
    await page.goto(`${base}/#home`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled && (window.agDash.classes || []).length === 1, null, { timeout: 25000 });
    const heads = await page.evaluate(() => [...document.querySelectorAll('#sc-home-rows > .sc-shelf h2')].map((h) => h.textContent));
    assert.equal(heads[0], 'Up next', 'one class: one row (AA-206)');
    assert.match(await page.textContent('#sc-home-rows > .sc-shelf .sc-cap .w'), /^From Ms\. Rivera/, 'and her lesson first in it');
    assert.ok(!heads.some((h) => /Okafor/.test(h)));
    await kidCtx.close();
});
