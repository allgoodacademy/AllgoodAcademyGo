// DRILL-DOWN WALK (AA-116, PP1, 2026-12-18): every name in Insider opens a full profile page.
//   People → teacher name → teacher profile → class → student name → student profile → a module
//   they opened → back to the profile → back via the breadcrumb to People.
//   People → student name → student profile.
// Plus every other way in (Teachers, New users, Today, a class page, a module's learner list,
// the Inbox, old #/people/<uid> and #/users/<uid> links). Against the LOCAL Firebase emulators.
// BI1 (AA-121, 2026-12-19): a module tile → its list → a student's side panel → their profile →
// Back, for The Dig and a historia (La Habana), on a second class (BIWALK) that played both; and
// every Insider tab opens with no console error.
//
//   npm run test:drilldown   (starts the auth + firestore emulators, runs this file)
//
// Seeded like L7TKWQ on Dec 18: a teacher whose profile name is a generated nickname ("Brave
// Hawk 62") and whose own profile carries the class code; a class with no name and The Dig
// assigned (due date set); three students active this week on something else, nobody has opened
// The Dig. The real rollup (functions/rollups.js) then writes insider_people, so the teacher's
// steps are all done, which is how L7TKWQ read "All set".
//
// The New users panel needs the adminNewUsers callable: this file starts the local stand-in
// (scripts/uat/serve-admin-functions.cjs, real handlers) on 127.0.0.1:5001 when functions/ has
// its dependencies, and skips only that check otherwise.
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// PP_SHOTS=<dir> saves screenshots; PP_AXE=<path to axe.min.js> runs axe (WCAG 2.1 AA).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:drilldown)' : false;
const SHOTS = process.env.PP_SHOTS || '';
const AXE = process.env.PP_AXE ? readFileSync(process.env.PP_AXE, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const FN_DEPS = existsSync(fileURLToPath(new URL('../functions/node_modules/firebase-admin', import.meta.url)));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'L7TKWQ';
const DAY = 864e5;
const NOW = Date.now();
const DUE = new Date(NOW + 2 * DAY).toISOString().slice(0, 10);
const TEACHER = { uid: 'pp1_teacher', email: 'kbelcher@example.com', nick: 'Brave Hawk 62' };
const STUDENTS = [
    { uid: 'pp1_s0', name: 'Jonathan' },
    { uid: 'pp1_s1', name: 'Maya' },
    { uid: 'pp1_s2', name: 'Leo' },
];
const LAB = 'social-intelligence';
const GAME = 'read-the-signal';
// No class name and no real teacher name: "Class L7TKWQ", never "<email>'s class" (AA-116b).
const NAME = `Class ${CODE}`;
// AA-116b: a teacher whose profile holds a nickname but whose Google account has a real name,
// with a class whose long name once ran under the student header's Joined column (RILEIGH).
const GTEACHER = { uid: 'pp1_gteacher', email: 'krivera@example.com', nick: 'Swift Owl 10', google: 'Kate Rivera' };
const GCODE = 'RIV3RA';
const LONG = 'Period 7 AdvancedDigitalCitizenshipAndMediaLiteracySeminarSpringCohort'; // one unbreakable word, as on RILEIGH's class
const RILEIGH = { uid: 'pp1_riley', name: 'RILEIGH' };
// BI1: a class that played The Dig (3 of 5 finished, 2 stopped at step 5) and La Habana (2 of 5).
const BI = { code: 'BIWALK', teacher: 'bi_teacher', students: ['Ana Ruiz', 'Ben Cole', 'Cara Diaz', 'Dev Shah', 'Eli Moss'].map((name, i) => ({ uid: `bi_s${i}`, name })) };

let srv, base, browser, fnShell = null, fnUp = false, daysCheck = null;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'pp1-walk');
    const db = getFirestore(getApp('pp1-walk'));
    const auth = getAuth(getApp('pp1-walk'));
    const T = (ms) => Timestamp.fromMillis(ms);
    const root = db.collection('artifacts').doc(APP);

    // Auth: the teacher (no Auth display name, like a teacher who signed up by email) and the
    // students' anonymous accounts are not needed: the rollup reads Joined from Auth for the teacher.
    await auth.deleteUsers([TEACHER.uid, GTEACHER.uid]).catch(() => {});
    const res = await auth.importUsers([
        { uid: TEACHER.uid, email: TEACHER.email, emailVerified: true, metadata: { creationTime: new Date(NOW - 6 * DAY).toUTCString(), lastSignInTime: new Date(NOW - DAY).toUTCString() } },
        { uid: GTEACHER.uid, email: GTEACHER.email, emailVerified: true, displayName: GTEACHER.google, providerData: [{ providerId: 'google.com', uid: 'g-krivera', email: GTEACHER.email, displayName: GTEACHER.google }], metadata: { creationTime: new Date(NOW - 30 * DAY).toUTCString(), lastSignInTime: new Date(NOW - DAY).toUTCString() } },
    ]);
    assert.equal(res.failureCount, 0, 'importUsers');

    const w = db.bulkWriter();
    w.set(root.collection('users').doc(TEACHER.uid), { role: 'teacher', displayName: TEACHER.nick, email: TEACHER.email, classroomCode: CODE, recruitCode: 'HAWK62', lastLogin: T(NOW - DAY), teacherConsent: { acceptedAt: T(NOW - 6 * DAY + 600e3) } });
    w.set(root.collection('classrooms').doc(CODE), {
        teacherUid: TEACHER.uid, teacherName: TEACHER.nick, createdAt: T(NOW - 6 * DAY + 900e3),
        assignedModules: [], assignedGames: [], assignedSims: ['the-dig'], assignedDue: { 'the-dig': DUE },
        firstAssignedAt: T(NOW - 5 * DAY),
    });
    w.set(root.collection('users').doc(GTEACHER.uid), { role: 'teacher', displayName: GTEACHER.nick, email: GTEACHER.email, classroomCode: GCODE, lastLogin: T(NOW - DAY) });
    w.set(root.collection('classrooms').doc(GCODE), { teacherUid: GTEACHER.uid, teacherName: GTEACHER.nick, name: LONG, createdAt: T(NOW - 20 * DAY), assignedModules: [], assignedGames: [], assignedSims: [] });
    w.set(root.collection('users').doc(RILEIGH.uid), { role: 'student', displayName: RILEIGH.name, classroomCode: GCODE, isGuest: true, lastLogin: T(NOW - DAY) });
    w.set(root.collection('classroom_members').doc(`${GCODE}_${RILEIGH.uid}`), { classroomCode: GCODE, uid: RILEIGH.uid, joinedAt: T(NOW - 10 * DAY) });
    const sess = (id, uid, module, stream, startMs, extra = {}) => w.set(root.collection('sessions').doc(id), {
        sessionId: id, uid, module, stream, schema: 1, startedAt: T(startMs), lastSeenAt: T(startMs + 9 * 60e3), lastActionAt: T(startMs + 8 * 60e3),
        maxStep: 3, stepsTotal: 7, activeMs: 8 * 60e3, completed: false, classroomCode: CODE, entry: 'dashboard', device: 'desktop', ...extra,
    });
    STUDENTS.forEach((s, i) => {
        w.set(root.collection('users').doc(s.uid), { role: 'student', displayName: s.name, classroomCode: CODE, isGuest: true, lastLogin: T(NOW - (i + 1) * DAY), ...(i === 2 ? { deletionRequestedAt: T(NOW - 2 * DAY) } : {}) });
        w.set(root.collection('classroom_members').doc(`${CODE}_${s.uid}`), { classroomCode: CODE, uid: s.uid, joinedAt: T(NOW - 5.5 * DAY + i * 3600e3) });
        // Active this week, on something other than The Dig.
        sess(`pp1_${s.uid}_lab`, s.uid, LAB, 'core', NOW - (i + 1) * DAY, { maxStep: 4 });
    });
    // Jonathan: a busy day of short game rounds three days ago (more than 10: one line), a
    // finished game_scores record, and a Help Center read yesterday.
    for (let k = 0; k < 12; k++) sess(`pp1_s0_game${k}`, 'pp1_s0', GAME, 'core', NOW - 3 * DAY + k * 600e3, { maxStep: 10, stepsTotal: 10, activeMs: 4 * 60e3, ...(k === 11 ? { completed: true } : {}) });
    w.set(root.collection('users').doc('pp1_s0').collection('game_scores').doc('pp1_s0_game11'), { gameName: 'Read the Signal', percentage: 90, completed: true, lastUpdated: T(NOW - 3 * DAY + 11 * 600e3 + 300e3) });
    w.set(root.collection('events').doc('pp1_help1'), { uid: 'pp1_s0', module: 'help', stream: 'help', event: 'help_open', meta: { from: 'dashboard' }, ts: T(NOW - DAY + 3600e3) });
    // AA-300: the world on Home. Two students and a test account; Fiji opened twice, finished once.
    [['pp1_s0', 'world_open'], ['pp1_s0', 'world_story_open', 'fiji'], ['pp1_s0', 'world_story_finish', 'fiji'], ['pp1_s0', 'world_lesson_open', 'fiji'], ['pp1_s1', 'world_open'], ['pp1_s1', 'world_story_open', 'fiji'], ['pp1_s1', 'world_story_open', 'bus'], ['pp1_w_test', 'world_story_open', 'bus', true]]
        .forEach(([uid, event, item, isTest], i) => w.set(root.collection('events').doc(`pp1_world${i}`), { uid, role: 'student', module: 'world', stream: 'world', event, meta: item ? { item } : {}, ts: T(NOW - DAY + i * 60e3), ...(isTest ? { isTest: true } : {}) }));
    // What students thought of Español, Level 1, Unit 1 (docs/ratings.md): two students, and a test account's row that is left out.
    [['pp1_s0', { v1: 1, e1: 0 }, 5, 'best', ['games']], ['pp1_s1', { v1: 1 }, 3, 'fix', ['hard', 'long']], ['pp1_op_test', { v1: 0 }, 1, 'fix', ['broken']]].forEach(([uid, thumbs, rating, kind, why], i) => {
        const x = { uid, timestamp: T(NOW - DAY + i * 60e3), updatedAt: T(NOW - DAY + i * 60e3), ...(i === 2 ? { isTest: true } : {}) };
        w.set(root.collection('course_feedback').doc(`${uid}_espanol-n1-u1-thumbs`), { ...x, unit: 'espanol-n1-u1', thumbs });
        w.set(root.collection('course_feedback').doc(`${uid}_espanol-level-1-unidad-1-hola`), { ...x, name: 'Anonymous', gameName: 'Español, Level 1 · Unidad 1: ¡Hola!', rating, feedback: '', source: 'lesson', kind, why });
    });
    // The teacher's own preview of The Dig (a teacher session: never learner activity).
    sess('pp1_t_preview', TEACHER.uid, 'the-dig', 'dig', NOW - 4 * DAY, { classroomCode: null });
    // A message the teacher sent (the Inbox), under the nickname the portal stamped on it.
    w.set(root.collection('messages').doc('pp1_msg'), { senderUid: TEACHER.uid, senderName: TEACHER.nick, senderEmail: TEACHER.email, source: 'Teacher portal', message: 'Is The Dig ready for Friday?', timestamp: T(NOW - 2 * DAY) });
    // BI1: a second class that played The Dig and La Habana (the drill-down walk's data).
    w.set(root.collection('users').doc(BI.teacher), { role: 'teacher', displayName: 'Calm Fox 3', email: 'bi-teacher@example.com', classroomCode: BI.code });
    w.set(root.collection('classrooms').doc(BI.code), { teacherUid: BI.teacher, teacherName: 'Calm Fox 3', createdAt: T(NOW - 20 * DAY), assignedModules: [], assignedGames: [], assignedSims: ['the-dig'], assignedStories: ['la-habana'] });
    BI.students.forEach((st, i) => {
        w.set(root.collection('users').doc(st.uid), { role: 'student', displayName: st.name, classroomCode: BI.code, isGuest: true, lastLogin: T(NOW - DAY) });
        w.set(root.collection('classroom_members').doc(`${BI.code}_${st.uid}`), { classroomCode: BI.code, uid: st.uid, joinedAt: T(NOW - 15 * DAY) });
        const digDone = i < 3, habDone = i < 2;
        sess(`bi_${st.uid}_dig`, st.uid, 'the-dig', 'dig', NOW - (i + 2) * DAY, { classroomCode: BI.code, maxStep: digDone ? 7 : 5, stepsTotal: 7, activeMs: (12 + i) * 60e3, completed: digDone, gameName: 'The Dig' });
        for (let k = 1; k <= (digDone ? 4 : 4); k++) w.set(root.collection('events').doc(`bi_${st.uid}_rev${k}`), { uid: st.uid, sessionId: `bi_${st.uid}_dig`, module: 'the-dig', stream: 'dig', event: 'dig_reveal', meta: { step: k, matched: (i + k) % 2 === 0 }, ts: T(NOW - (i + 2) * DAY + k * 60e3) });
        if (i === 0) w.set(root.collection('course_feedback').doc(`bi_${st.uid}_fb`), { uid: st.uid, gameName: 'The Dig', rating: 5, timestamp: T(NOW - (i + 2) * DAY + 20 * 60e3) });
        sess(`bi_${st.uid}_hab`, st.uid, 'la-habana', 'espanol', NOW - (i + 1) * DAY, { classroomCode: BI.code, maxStep: habDone ? 14 : 6 + i, stepsTotal: 14, activeMs: (20 + i) * 60e3, completed: habDone, gameName: 'La Habana' });
        if (habDone) w.set(root.collection('users').doc(st.uid).collection('game_scores').doc(`bi_${st.uid}_hab`), { gameName: 'La Habana', completed: true, lastUpdated: T(NOW - (i + 1) * DAY + 21 * 60e3), firstTryPuertas: 3 });
    });
    await w.close();

    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    // DR1 (AA-124): the [days] invariant on the emulator's data. A run at the next UTC midnight
    // (so 7 / 30 / 90 days are whole days), its per-day figures folded with range.js, must give
    // its own fixed-range figures. The walk's own run below then overwrites it.
    {
        const MID = Math.ceil(Date.now() / DAY) * DAY;
        await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth, now: () => MID, log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'dr1-days' });
        const got = async (n) => (await root.collection('insider_summary').doc(n).get()).data() || null;
        const { checkDays } = await import('../scripts/lib/days-check.mjs');
        daysCheck = checkDays({ today: await got('today'), growth: await got('growth'), modules: await got('modules'), days: await Promise.all([0, 1, 2, 3].map((i) => got(`days_${i}`))) }, MID);
    }
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth, log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'pp1-walk' });

    // The callables (New users) on 127.0.0.1:5001, the real handlers in a local shell.
    if (FN_DEPS) {
        fnShell = spawn(process.execPath, [fileURLToPath(new URL('../scripts/uat/serve-admin-functions.cjs', import.meta.url))], { env: { ...process.env, FIRESTORE_EMULATOR_HOST: EMU, FIREBASE_AUTH_EMULATOR_HOST: AUTH_EMU }, stdio: ['ignore', 'pipe', 'inherit'] });
        fnUp = await new Promise((r) => { const t = setTimeout(() => r(false), 15000); fnShell.stdout.on('data', (d) => { if (/127\.0\.0\.1:5001/.test(String(d))) { clearTimeout(t); r(true); } }); fnShell.on('exit', () => { clearTimeout(t); r(false); }); });
    }

    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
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
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); if (fnShell) fnShell.kill(); });

async function insider(hash) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    await page.goto(`${base}/insider/?emu=1${hash}`);
    await page.waitForFunction(() => typeof window.__insiderSignIn === 'function', null, { timeout: 20000 });
    await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
    await settle(page);
    return { ctx, page, errors };
}
async function settle(page) {
    await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); const p = document.getElementById('page'); return s && s.classList.contains('hidden') && p && p.children.length && !p.querySelector('.skeleton'); }, null, { timeout: 60000 });
    await page.waitForTimeout(400);
}
const text = (page, sel) => page.$eval(sel, (el) => el.innerText.replace(/\s+/g, ' ').trim());
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }); };
async function axe(page, label) {
    if (!AXE) return;
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
}
// DR1 (AA-124): Today, Learning, Growth and People write their range into the hash (?range=…);
// the route is what is compared.
const hashIs = (page, h, sel) => page.waitForFunction(([want, s]) => location.hash.replace(/[?&]range=[^&]*$/, '') === want && (!s || document.querySelector(s)), [h, sel], { timeout: 20000 });
const crumbsOf = (page) => page.$$eval('#crumbs li', (lis) => lis.map((li) => li.innerText.replace(/\s+/g, ' ').trim()));

test('DR1: on the emulator data, every 7 / 30 / 90-day figure is the sum of its days', { skip }, () => {
    assert.ok(daysCheck && daysCheck.checked > 0, 'the [days] check compared figures');
    assert.deepEqual(daysCheck.breaks, []);
});

test('PP1: People → teacher → class → student → a module → back to People by the breadcrumb', { skip, timeout: 300000 }, async () => {
    const { ctx, page, errors } = await insider('#/people');

    // People: the teacher is their email (no real name on the account), never the nickname;
    // the email under it; the Class column names the class with its code.
    const tLink = page.locator(`a[data-open="u:${TEACHER.uid}"]`);
    assert.equal(await tLink.innerText(), TEACHER.email);
    assert.equal(await tLink.getAttribute('href'), `#/teachers/${TEACHER.uid}`);
    const tRow = page.locator(`tr:has(a[data-open="u:${TEACHER.uid}"])`);
    // AA-116b: the name above is already the email, so the line under it says how they sign in.
    assert.equal((await tRow.locator('.pname').innerText()).replace(/\s+/g, ' ').trim(), `${TEACHER.email} Signed in with email`, 'the email once');
    assert.equal((await tRow.locator('[data-label="Class"]').innerText()).replace(/\s+/g, ' ').trim(), NAME);
    assert.doesNotMatch(await text(page, '#page'), /Brave Hawk/, 'the nickname is nowhere on People');
    const sLink = page.locator(`a[data-open="u:${STUDENTS[0].uid}"]`);
    assert.equal(await sLink.getAttribute('href'), `#/students/${STUDENTS[0].uid}`);
    await axe(page, 'People');
    await shot(page, 'people');

    // → the teacher's profile.
    await tLink.click();
    await hashIs(page, `#/teachers/${TEACHER.uid}`, '#tp-where');
    await settle(page);
    assert.equal(await text(page, '#tp-name'), TEACHER.email);
    assert.equal(await text(page, '#tp-email'), 'Signed in with email', 'the email once (AA-116b)');
    assert.deepEqual(await crumbsOf(page), ['People', TEACHER.email]);
    assert.equal(await text(page, '#tp-where'), 'Students joined · nobody has opened The Dig yet', 'not "All set"');
    assert.equal(await page.locator('ol.tp-steps > li.done').count(), 6, 'the rollup has every step done (that is why it read All set)');
    assert.match(await text(page, `#tc-${CODE}`), new RegExp(NAME));
    // AA-117: a teacher's Activity is by visit; an older visit is one line (collapsed) that names it.
    assert.match(await text(page, '#tp-act'), /previewed The Dig/, "their own preview is in the Activity timeline");
    assert.match(await page.$eval('#tp-act', (el) => el.textContent.replace(/\s+/g, ' ')), /Preview\s*The Dig/, 'its step, inside the visit');
    assert.ok(!(await page.$('#drawer:not(.closed)')), 'no drawer');
    // Account (collapsed): UID, nickname (auto), plan, delete; Message this teacher still works.
    assert.equal(await page.$eval('#tp-account', (d) => d.open), false);
    await page.focus('#tp-account > summary');
    await page.keyboard.press('Enter');
    assert.equal(await page.$eval('#tp-account', (d) => d.open), true, 'opens by keyboard');
    assert.equal(await text(page, '[data-acct="uid"] dd'), TEACHER.uid);
    assert.equal(await text(page, '[data-acct="nickname"] dd'), TEACHER.nick);
    assert.equal(await text(page, '[data-acct="plan"] dd'), 'Free plan');
    assert.equal(await text(page, '[data-acct="recruit"] dd'), 'HAWK62');
    assert.ok(await page.isVisible('#acct-delete'), 'the deletion tool');
    assert.ok(await page.isVisible('#plan-save'), 'the plan control');
    await axe(page, 'teacher profile');
    await shot(page, 'teacher-profile');
    await page.click('#btn-msg-teacher');
    await page.waitForSelector('#modal:not(.hidden)', { timeout: 10000 });
    assert.match(await text(page, '#modal'), new RegExp(TEACHER.email));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#modal.hidden', { timeout: 10000 }).catch(async () => { await page.evaluate(() => document.querySelector('#modal [data-close]') && document.querySelector('#modal [data-close]').click()); });

    // → the class.
    await page.click(`a[data-open-class="${CODE}"]`);
    await hashIs(page, `#/classrooms/${CODE}`, '#cl-table');
    await settle(page);
    assert.deepEqual(await crumbsOf(page), ['People', TEACHER.email, NAME]);
    assert.equal(await text(page, '#cl-h'), NAME);
    assert.equal(await page.locator('#cl-table tbody tr').count(), 3);
    await axe(page, 'class page');
    await shot(page, 'class-page');

    // → a student, by keyboard.
    const name = page.locator(`#cl-table a[data-student="${STUDENTS[0].uid}"]`);
    await name.focus();
    await page.keyboard.press('Enter');
    await hashIs(page, `#/students/${STUDENTS[0].uid}`, '#sp-name');
    await settle(page);
    assert.equal(await text(page, '#sp-name'), STUDENTS[0].name);
    assert.deepEqual(await crumbsOf(page), ['People', TEACHER.email, NAME, STUDENTS[0].name]);
    assert.equal(await page.getAttribute('#crumbs li:last-child span', 'aria-current'), 'page');
    // Header, the stepper (five steps), their class with The Dig Not started and its due day.
    assert.match(await text(page, 'section[aria-labelledby="sp-name"]'), new RegExp(`Student .*Class ${NAME} Joined`));
    assert.equal(await page.locator('ol.tp-steps > li').count(), 5);
    assert.ok((await text(page, '#sp-where')).length > 0);
    const dig = await text(page, `#sw-${CODE}-items [data-item="the-dig"]`);
    const dueWords = new Date(`${DUE}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    assert.equal(dig, `The Dig Not started due ${dueWords}`);
    // Only the modules they opened (two), never a 25-row Not started table.
    const mods = await page.$$eval('#sp-modules tbody tr', (trs) => trs.map((tr) => tr.dataset.module));
    assert.deepEqual(mods.sort(), [GAME, LAB].sort());
    assert.doesNotMatch(await text(page, '#page'), /Course progress/);
    assert.match(await text(page, `#sp-modules tr[data-module="${GAME}"]`), /Finished 90%/);
    // Activity: newest first; the busy day (12 rounds) is one line until opened; Help is there.
    const days = await page.$$eval('#sp-act .act-day', (ds) => ds.map((d) => d.tagName + ':' + d.querySelector('.act-head').innerText.replace(/\s+/g, ' ').trim()));
    assert.equal(days.length, 2, days.join(' | '));
    assert.match(days[0], /^SECTION:/, 'yesterday (2 entries) is open');
    const busy = page.locator('#sp-act details.act-day');
    assert.equal(await busy.count(), 1, 'one collapsed day');
    assert.match(await busy.locator('summary').innerText(), /13 entries[\s\S]*12 sessions, 1 finish/);
    assert.match(await text(page, '#sp-act'), /Help Opened Help/);
    // Account: every field and tool the old drawer had, edit and delete included.
    await page.click('#sp-account > summary');
    for (const k of ['uid', 'nickname', 'email', 'signin', 'recruit', 'type', 'login', 'seen', 'time', 'launches', 'sent']) assert.ok(await page.isVisible(`[data-acct="${k}"]`), k);
    assert.equal(await text(page, '[data-acct="uid"] dd'), STUDENTS[0].uid);
    assert.ok(await page.isVisible('#acct-delete'));
    await page.click('#acct-edit');
    assert.ok(await page.isVisible('#ed-name'), 'the edit form');
    assert.equal(await page.inputValue('#ed-name'), STUDENTS[0].name);
    await page.click('#ed-cancel');
    await busy.locator('summary').click();
    await axe(page, 'student profile');
    await shot(page, 'student-profile');
    if (SHOTS) await page.locator('#crumbs').screenshot({ path: join(SHOTS, 'breadcrumb.png') });

    // → a module they opened (the module page), and back.
    await page.click(`a[data-open-module="${LAB}"]`);
    await hashIs(page, `#/module/${LAB}`);
    await settle(page);
    await page.goBack();
    await hashIs(page, `#/students/${STUDENTS[0].uid}`, '#sp-name');
    await settle(page);

    // Back up the breadcrumb, by keyboard: class → teacher → People.
    for (const [label, want, sel] of [[NAME, `#/classrooms/${CODE}`, '#cl-table'], [TEACHER.email, `#/teachers/${TEACHER.uid}`, '#tp-where'], ['People', '#/people', `a[data-open="u:${TEACHER.uid}"]`]]) {
        const a = page.locator('#crumbs a', { hasText: label }).first();
        await a.focus();
        await page.keyboard.press('Enter');
        await hashIs(page, want, sel);
        await settle(page);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
});

test("AA-116b: a Google account's name shows (not the nickname), and a long class name wraps in the student header", { skip, timeout: 180000 }, async () => {
    const { ctx, page, errors } = await insider('#/people');
    // The rollup carried the Google name: the real name, the email under it, the class by its name.
    const g = page.locator(`a[data-open="u:${GTEACHER.uid}"]`);
    assert.equal(await g.innerText(), GTEACHER.google);
    const gRow = page.locator(`tr:has(a[data-open="u:${GTEACHER.uid}"])`);
    assert.equal((await gRow.locator('.pname').innerText()).replace(/\s+/g, ' ').trim(), `${GTEACHER.google} ${GTEACHER.email}`);
    assert.doesNotMatch(await text(page, '#page'), new RegExp(GTEACHER.nick), 'the nickname is nowhere on People');
    assert.doesNotMatch(await text(page, '#page'), /@[\w.]+'s class/, 'no class is named after an email');
    await g.click();
    await hashIs(page, `#/teachers/${GTEACHER.uid}`, '#tp-where');
    await settle(page);
    assert.equal(await text(page, '#tp-name'), GTEACHER.google);
    assert.equal(await text(page, '#tp-email'), GTEACHER.email);

    // RILEIGH: the long class name stays inside its own column, with the full name as a tooltip.
    await page.evaluate((h) => { location.hash = h; }, `#/students/${RILEIGH.uid}`);
    await hashIs(page, `#/students/${RILEIGH.uid}`, '#sp-name');
    await settle(page);
    const facts = page.locator('section[aria-labelledby="sp-name"] dl > div');
    const [cls, joined] = [await facts.nth(0).boundingBox(), await facts.nth(1).boundingBox()];
    const link = page.locator('section[aria-labelledby="sp-name"] dl > div').first().locator('a');
    const lb = await link.boundingBox();
    assert.ok(lb.x + lb.width <= joined.x + 1, `the class name (${Math.round(lb.x + lb.width)}px) ends before Joined starts (${Math.round(joined.x)}px)`);
    assert.ok(cls.x + cls.width <= joined.x + 1, 'the class column does not run under Joined');
    assert.equal(await link.getAttribute('title'), `${LONG} · ${GCODE}`);
    await axe(page, 'student profile, long class name');
    await shot(page, 'student-long-class');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('PP1: People → a student name → their profile', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await insider('#/people');
    await page.click(`a[data-open="u:${STUDENTS[1].uid}"]`);
    await hashIs(page, `#/students/${STUDENTS[1].uid}`, '#sp-name');
    await settle(page);
    assert.equal(await text(page, '#sp-name'), STUDENTS[1].name);
    assert.deepEqual(await page.$$eval('#sp-modules tbody tr', (trs) => trs.map((tr) => tr.dataset.module)), [LAB]);
    assert.ok(!(await page.$('#drawer:not(.closed)')));
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('PP1: every other way in opens a profile; old links redirect by role', { skip, timeout: 240000 }, async (t) => {
    const { ctx, page, errors } = await insider(`#/people/${STUDENTS[0].uid}`);
    await hashIs(page, `#/students/${STUDENTS[0].uid}`, '#sp-name');
    const go = async (h, want, sel) => { await page.evaluate((x) => { location.hash = x; }, h); await hashIs(page, want, sel); await settle(page); };
    await go(`#/users/${TEACHER.uid}`, `#/teachers/${TEACHER.uid}`, '#tp-where');
    await go(`#/people/${TEACHER.uid}`, `#/teachers/${TEACHER.uid}`, '#tp-where');
    await go(`#/users/${STUDENTS[1].uid}`, `#/students/${STUDENTS[1].uid}`, '#sp-name');
    await go(`#/teachers/${STUDENTS[1].uid}`, `#/students/${STUDENTS[1].uid}`, '#sp-name');
    await go(`#/students/${TEACHER.uid}`, `#/teachers/${TEACHER.uid}`, '#tp-where');

    // Teachers (People with Teachers selected).
    await go('#/teachers', '#/people', `a[data-open="u:${TEACHER.uid}"]`);
    assert.equal(await page.getAttribute(`a[data-open="u:${TEACHER.uid}"]`, 'href'), `#/teachers/${TEACHER.uid}`);
    // Today: the deletion request's "Open profile".
    await go('#/today', '#/today', '#page');
    assert.ok(await page.locator(`#page a[href="#/students/${STUDENTS[2].uid}"]`).count() > 0, "Today's deletion request opens the student's profile");
    // New users (the adminNewUsers callable): the teacher is their email, linked to the profile.
    if (fnUp) {
        await page.waitForSelector('#nu-h ~ div table, section[aria-labelledby="nu-h"] table', { timeout: 30000 });
        const a = page.locator(`section[aria-labelledby="nu-h"] a[data-person="${TEACHER.uid}"]`);
        assert.equal(await a.getAttribute('href'), `#/teachers/${TEACHER.uid}`);
        assert.equal(await a.innerText(), TEACHER.email);
        assert.doesNotMatch(await text(page, 'section[aria-labelledby="nu-h"]'), /Brave Hawk/);
    } else t.diagnostic('New users not walked: functions/ has no node_modules, so the local callable shell did not start');
    // The Inbox: the sender's name is their account's (the email), and it opens their profile.
    await go('#/inbox', '#/inbox', '#page');
    const sender = page.locator(`#page a[data-person="${TEACHER.uid}"]`).first();
    assert.equal(await sender.getAttribute('href'), `#/teachers/${TEACHER.uid}`);
    assert.equal(await sender.innerText(), TEACHER.email);
    // A module's learner list (the older module page, #/old/courses/<id>, linked from the drill-down).
    await go(`#/old/courses/${LAB}`, `#/old/courses/${LAB}`, `#page a[data-person="${STUDENTS[0].uid}"]`);
    assert.equal(await page.getAttribute(`#page a[data-person="${STUDENTS[0].uid}"]`, 'href'), `#/students/${STUDENTS[0].uid}`);
    await page.click(`#page a[data-person="${STUDENTS[0].uid}"]`);
    await hashIs(page, `#/students/${STUDENTS[0].uid}`, '#sp-name');
    // No person name anywhere opens the drawer.
    assert.equal(await page.locator('[data-open-user][aria-haspopup], [data-student][aria-haspopup]').count(), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
});

// ---- BI1 (AA-121): tile → list → side panel → profile → Back, for The Dig and a historia ----
for (const [id, name, tile, finished] of [['dig', 'The Dig', 'learners', 3], ['la-habana', 'La Habana', 'finished', 2]]) {
    test(`BI1: ${name} tile → ${tile} list → student panel → profile → Back`, { skip, timeout: 180000 }, async () => {
        const { ctx, page, errors } = await insider(`#/module/${id}`);
        await page.waitForSelector('#module-tiles', { timeout: 20000 });
        const fin = await text(page, '#module-tiles .tile-card:has([data-tile="finished"])');
        assert.match(fin, new RegExp(`${finished} of 5`), `the Finished tile: ${fin}`);
        await page.click(`#module-tiles a[href="#/module/${id}/${tile}"]`);
        await hashIs(page, `#/module/${id}/${tile}`, '#adds-up');
        await settle(page);
        assert.match(await text(page, '#adds-up'), tile === 'learners' ? /^5 here = 5 on the Learners tile/ : new RegExp(`^${finished} here = ${finished} on the Finished tile`));
        assert.ok(await page.$(`#crumbs a[href="#/module/${id}"]`), 'a breadcrumb back to the module');
        // Initials until Show names; no full name on the page.
        const rows = page.locator(`[data-learner][data-mod="${id}"]`);
        assert.ok((await rows.count()) >= finished);
        assert.match(await rows.first().innerText(), /^([A-Z]\.)+$/);
        for (const st of BI.students) assert.doesNotMatch(await text(page, '#page'), new RegExp(st.name), 'names stay behind Show names');
        await axe(page, `${name} ${tile} list`);
        await shot(page, `bi-${id}-${tile}`);
        // → the side panel, by keyboard.
        const uid = await rows.first().getAttribute('data-learner');
        await rows.first().focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => /step by step/.test(document.querySelector('#drawer')?.innerText || ''), null, { timeout: 10000 });
        assert.match(await text(page, '#drawer'), /This module, step by step[\s\S]*Their other modules/);
        await axe(page, `${name} student panel`);
        // → their profile, then Back to the list.
        await page.click('#drawer #lp-profile');
        await hashIs(page, `#/students/${uid}`, '#sp-name');
        await settle(page);
        assert.equal(await text(page, '#sp-name'), BI.students.find((st) => st.uid === uid).name);
        await page.goBack();
        await hashIs(page, `#/module/${id}/${tile}`, '#adds-up');
        await settle(page);
        // Back to the module page.
        await page.click(`a[href="#/module/${id}"]:has-text("Back to")`);
        await hashIs(page, `#/module/${id}`, '#module-tiles');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('BI1: every Insider tab and the new pages open with no console error', { skip, timeout: 300000 }, async () => {
    const html = readFileSync(fileURLToPath(new URL('../public/insider/index.html', import.meta.url)), 'utf8');
    const cut = (a, b) => { const i = html.indexOf(a); return html.slice(i, html.indexOf(b, i)); };
    const { SECTIONS } = new Function(`${cut('const TITLES = {', '\n')}\n${cut('const SECTIONS = [', 'const tabHref')}\nreturn { SECTIONS };`)();
    const hashes = [...new Set([...SECTIONS.flatMap((x) => x.tabs.map(([r]) => `#/${r}`)), '#/module/dig', '#/module/dig/time', '#/module/dig/rating', '#/module/la-habana/mastered', `#/classrooms/${BI.code}`, '#/numbers'])];
    const { ctx, page, errors } = await insider('#/today');
    const consoleErrors = [];
    // The New users callable answers only when the local shell is up; without it that one read
    // fails by design (functions/ has no node_modules), so it is not this check's business.
    page.on('console', (m) => { if (m.type() === 'error' && !(!fnUp && /5001|adminNewUsers|functions/i.test(m.text()))) consoleErrors.push(m.text()); });
    for (const h of hashes) {
        const before = consoleErrors.length + errors.length;
        await page.evaluate((x) => { location.hash = x; }, h);
        await settle(page);
        assert.equal(consoleErrors.length + errors.length, before, `${h}: ${[...consoleErrors, ...errors].slice(-3).join(' | ')}`);
    }
    await page.evaluate((x) => { location.hash = x; }, `#/classrooms/${BI.code}`);
    await settle(page);
    await page.waitForSelector('#class-grid');
    assert.match(await text(page, '#class-grid'), /The Dig[\s\S]*La Habana/);
    await ctx.close();
});

test('AA-300: Learning shows how often each story of the world was opened, finished and led to a lesson', { skip, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await insider('#/modules');
    await page.waitForSelector('#world-table', { timeout: 30000 });
    assert.equal(await page.textContent('#world-opens'), '2');
    const row = (id) => page.$$eval(`#world-table tr[data-story="${id}"] td`, (t) => t.map((x) => x.textContent));
    assert.deepEqual(await row('fiji'), ['2', '1', '1']);
    assert.deepEqual(await row('bus'), ['1', '0', '0'], 'a test account is left out');
    assert.doesNotMatch(await page.textContent('#world-table'), /\(off\)/, 'every story is on');
    assert.deepEqual(await row('cuba'), ['0', '0', '0']);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Feedback shows what students thought of Español, Level 1, with the count beside each percent', { skip, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await insider('#/feedback');
    await page.waitForSelector('[data-opina="espanol-n1-u1"] tbody tr');
    const u1 = '[data-opina="espanol-n1-u1"]', rows = await page.$$eval(`${u1} tbody tr`, (L) => L.map((r) => [...r.children].map((c) => c.innerText.replace(/\s+/g, ' ').trim())));
    assert.equal(rows.length, 24, 'every activity but the checkpoint');
    assert.deepEqual(rows.slice(0, 3).map((r) => r.slice(2)), [['2', '2', '100% (2 of 2)'], ['0', '1', '0% (0 of 1)'], ['0', '0', '—']], 'in path order, without the test account');
    const said = await text(page, u1); assert.match(said, /4\.0★ from 2 students/); assert.match(said, /The games \(1\)/); assert.match(said, /Too hard \(1\) · Too long \(1\)/); assert.match(said, /Something didn’t work \(0\)/);
    assert.equal((await text(page, '#page')).match(/Comments · (\d+)/)[1], '3', 'a row of thumbs is not a rating: two of these and The Dig\'s');
    await axe(page, 'Feedback'); await page.locator('#opina').scrollIntoViewIfNeeded(); await shot(page, 'opina');
    assert.deepEqual(errors, []); await ctx.close();
});

test('AA-169: a test account is not in People or New users until Show test data or the Test filter', { skip, timeout: 120000 }, async () => {
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const { getApp } = require('firebase-admin/app');
    const db = getFirestore(getApp('pp1-walk'));
    const auth = getAuth(getApp('pp1-walk'));
    const uid = 'uat_walk_student';
    await auth.deleteUser(uid).catch(() => {});
    await auth.createUser({ uid, email: 'uat-test-walk@example.com', password: 'walk-password-1' });
    await db.collection('artifacts').doc(APP).collection('users').doc(uid).set({ role: 'student', displayName: 'UAT-TEST Walker', isGuest: true, isTest: true, lastLogin: new Date() });
    try {
        const { ctx, page, errors } = await insider('#/users');
        const listed = () => page.evaluate(() => document.querySelector('.ptable').innerText.includes('UAT-TEST Walker'));
        assert.equal(await listed(), false, 'hidden under All');
        await shot(page, 'aa169-people-all');
        await page.click('[data-pfilter="students"]'); await settle(page);
        assert.equal(await listed(), false, 'hidden under Students');
        await page.click('[data-pfilter="test"]'); await settle(page);
        assert.equal(await listed(), true, 'listed under Test');
        await shot(page, 'aa169-people-test');
        await page.click('[data-pfilter="all"]'); await settle(page);
        await page.check('#show-test'); await settle(page);
        assert.equal(await listed(), true, 'listed with Show test data on');
        if (fnUp) {
            await page.evaluate(() => { location.hash = '#/today'; });
            // An email account with a student profile reads as a guest here: list guests too.
            await page.waitForSelector('#nu-guests');
            await page.check('#nu-guests'); await settle(page);
            assert.match(await text(page, '[aria-labelledby="nu-h"]'), /UAT-TEST Walker/);
            await page.uncheck('#show-test'); await settle(page);
            assert.doesNotMatch(await text(page, '[aria-labelledby="nu-h"]'), /UAT-TEST Walker/);
        }
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally {
        await auth.deleteUser(uid).catch(() => {});
        await db.collection('artifacts').doc(APP).collection('users').doc(uid).delete();
    }
});
