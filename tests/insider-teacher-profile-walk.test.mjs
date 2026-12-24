// TEACHER PROFILE WALK (AA-114, TP1, 2026-12-18): Insider → People → a teacher's name → their
// profile (#/teachers/<uid>) → Open class → a student's name → their profile (#/students/<uid>,
// PP1; the drawer before AA-116). Against the
// LOCAL Firebase emulators only.
//
//   npm run test:teacher-profile   (starts the auth + firestore emulators, runs this file)
//
// Why: on Dec 17, 2026 William clicked a teacher and got a learner's drawer: a 25-module
// "Course progress" table, every row Not started. A class page did the same for every student,
// and listed the teacher's own account as a student ("Brave Hawk 62" in L7TKWQ).
//
// Seeded like that class: a teacher whose own profile carries the class code, a class with 17
// students who joined over a week and The Dig assigned (due date set) after they had all
// joined, nobody has opened it; and a second teacher who accepted the terms and made no class.
// The real rollup (functions/rollups.js) then writes insider_people, as it does in production.
//
// Insider's own emulator hook (?emu=1, public/insider/dev-emulator.js) signs in as the admin.
// Only this server, the Firebase SDK on www.gstatic.com and the two emulators are reachable.
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// TP_SHOTS=<dir> saves screenshots of the profile, the no-class profile and the class page.
// TP_AXE=<path to axe.min.js> also runs axe (WCAG 2.1 AA) on each page.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teacher-profile)' : false;
const SHOTS = process.env.TP_SHOTS || '';
const AXE = process.env.TP_AXE ? readFileSync(process.env.TP_AXE, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'TPDIG7';
const DAY = 864e5;
const NOW = Date.now();
const TEACHER = { uid: 'tp1_teacher', email: 'tp1-teacher@example.com', name: 'Ms. Rivera' };
const NOCLASS = { uid: 'tp1_noclass', email: 'tp1-noclass@example.com', name: 'Mr. Okafor' };
const N = 17;
const STUDENTS = Array.from({ length: N }, (_, i) => ({ uid: `tp1_s${String(i).padStart(2, '0')}`, name: `Student ${String.fromCharCode(65 + i)}`, joinedMs: NOW - 7 * DAY + i * 3 * 3600e3 }));

let srv, base, browser;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'tp1-walk');
    const db = getFirestore(getApp('tp1-walk'));
    const auth = getAuth(getApp('tp1-walk'));
    const T = (ms) => Timestamp.fromMillis(ms);
    const root = db.collection('artifacts').doc(APP);

    // Auth accounts (the rollup's Joined dates come from Auth): the two teachers, the admin.
    const accounts = [
        { uid: TEACHER.uid, email: TEACHER.email, createdMs: NOW - 10 * DAY },
        { uid: NOCLASS.uid, email: NOCLASS.email, createdMs: NOW - 5 * DAY },
    ];
    await auth.deleteUsers(accounts.map((a) => a.uid)).catch(() => {});
    const res = await auth.importUsers(accounts.map((a) => ({ uid: a.uid, email: a.email, emailVerified: true, metadata: { creationTime: new Date(a.createdMs).toUTCString(), lastSignInTime: new Date(NOW - DAY).toUTCString() } })));
    assert.equal(res.failureCount, 0, 'importUsers');

    const w = db.bulkWriter();
    // The teacher's own profile carries the class code (that is how "Brave Hawk 62" got listed).
    w.set(root.collection('users').doc(TEACHER.uid), { role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, lastLogin: T(NOW - DAY), teacherConsent: { acceptedAt: T(NOW - 10 * DAY + 600e3) }, signupSource: 'article:the-dig' });
    w.set(root.collection('users').doc(NOCLASS.uid), { role: 'teacher', displayName: NOCLASS.name, email: NOCLASS.email, lastLogin: T(NOW - 4 * DAY), teacherConsent: { acceptedAt: T(NOW - 4 * DAY) } });
    w.set(root.collection('classrooms').doc(CODE), {
        teacherUid: TEACHER.uid, teacherName: TEACHER.name, name: 'Period 3 Science', createdAt: T(NOW - 9 * DAY),
        assignedModules: [], assignedGames: [], assignedSims: ['the-dig'], assignedDue: { 'the-dig': new Date(NOW + 2 * DAY).toISOString().slice(0, 10) },
        firstAssignedAt: T(NOW - 12 * 3600e3),
    });
    STUDENTS.forEach((s) => {
        w.set(root.collection('users').doc(s.uid), { role: 'student', displayName: s.name, classroomCode: CODE, isGuest: true, lastLogin: T(s.joinedMs) });
        w.set(root.collection('classroom_members').doc(`${CODE}_${s.uid}`), { classroomCode: CODE, uid: s.uid, joinedAt: T(s.joinedMs) });
    });
    await w.close();

    // The real rollup writes insider_people (each step's date), as production does.
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth, log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'tp1-walk' });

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
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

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

test('TP1: People → teacher → profile → Open class → student → profile', { skip, timeout: 240000 }, async () => {
    const { ctx, page, errors } = await insider('#/people');

    // People: the teacher's name links to the profile, not the learner drawer.
    const link = page.locator(`a[data-open="u:${TEACHER.uid}"]`);
    assert.equal(await link.getAttribute('href'), `#/teachers/${TEACHER.uid}`);
    await link.click();
    await page.waitForFunction((uid) => location.hash === `#/teachers/${uid}` && document.getElementById('tp-where'), TEACHER.uid, { timeout: 20000 });
    await settle(page);

    // Header and where they are.
    assert.equal(await text(page, '#tp-name'), TEACHER.name);
    assert.match(await text(page, '#page'), /tp1-teacher@example\.com/);
    assert.match(await text(page, '#page'), /Where they came from Blog How I Build: the-dig/);
    // PP1: Message this teacher sits in the collapsed Account section.
    assert.equal(await page.$eval('#tp-account', (d) => d.open), false);
    await page.click('#tp-account > summary');
    assert.ok(await page.isVisible('#btn-msg-teacher'), 'Message this teacher');
    const where = await text(page, '#tp-where');
    assert.match(where, /^Stuck at: assigned, students quiet this week( · \d+ days?| · since (today|yesterday))?$/, where);

    // The six steps, an ordered list, each saying its date or "Not yet" in words.
    const steps = await page.$$eval('ol.tp-steps > li', (lis) => lis.map((li) => li.innerText.replace(/\s+/g, ' ').trim()));
    assert.equal(steps.length, 6, steps.join(' | '));
    ['Joined', 'Accepted the teacher terms', 'Made a class', 'First student joined', 'First assignment'].forEach((l, i) => assert.match(steps[i], new RegExp(`${l}.*\\d{4}`), steps[i]));
    assert.match(steps[5], /Students active in the last 7 days.*Not yet/, steps[5]);
    assert.equal(await page.$eval('ol.tp-steps > li[aria-current="step"]', (li) => li.querySelector('.tp-label').textContent), 'Students active in the last 7 days');

    // One class card: 17 joined, The Dig with its due date, started 0 of 17, the warning.
    const cards = page.locator('article[data-class]');
    assert.equal(await cards.count(), 1);
    assert.match(await text(page, `#tc-${CODE}-joined`), /^17 students joined first .* · last /);
    const dig = await text(page, `#tc-${CODE}-items [data-item="the-dig"]`);
    assert.match(dig, /^The Dig · Due \w+ · started 0 of 17 · finished 0 of 17$/, dig);
    assert.equal(await text(page, `#tc-${CODE}-warn`), 'Warning: Assigned after 17 students joined. None have opened it yet.');

    // No learner tables anywhere on a teacher's profile.
    const all = await text(page, '#page');
    assert.doesNotMatch(all, /Course progress|Score history|NOT STARTED/i);
    assert.equal(await page.locator('#page .bg-slate-100:has-text("Not started")').count(), 0);
    // PP1: their own activity is the Activity timeline (previews and Present mode only).
    assert.ok(await page.isVisible('#tp-act-h'));
    await axe(page, 'teacher profile');
    await shot(page, 'teacher-profile');

    // Open class → the class page: one assignment column, 17 rows (not 18), the same summary.
    await page.click(`a[data-open-class="${CODE}"]`);
    await page.waitForFunction((c) => location.hash === `#/classrooms/${c}` && document.getElementById('cl-table'), CODE, { timeout: 20000 });
    await settle(page);
    const cols = await page.$$eval('#cl-table thead th', (ths) => ths.map((th) => th.childNodes[0].textContent.trim()));
    assert.deepEqual(cols, ['Student', 'Joined', 'The Dig', 'Last active']);
    assert.equal(await page.locator('#cl-table tbody tr').count(), 17);
    assert.equal(await page.locator(`#cl-table [data-student="${TEACHER.uid}"]`).count(), 0, "the teacher's own account is not a student");
    assert.match(await text(page, '#cl-items [data-item="the-dig"]'), /started 0 of 17 · finished 0 of 17/);
    assert.match(await text(page, '#cl-warn'), /Assigned after 17 students joined/);
    const firstJoined = await text(page, '#cl-table tbody tr:first-child td:nth-of-type(1)');
    assert.match(firstJoined, /\d{4}/, 'each row shows when the student joined');
    await axe(page, 'class page');
    await shot(page, 'class-page');

    // Show all modules keeps the old full grid; pressing it again goes back.
    await page.click('#cl-all');
    await settle(page);
    assert.equal(await page.getAttribute('#cl-all', 'aria-pressed'), 'true');
    assert.ok((await page.locator('#page table thead th').count()) > 10, 'the full grid has a column per module');
    assert.equal(await page.locator(`#page [data-student="${TEACHER.uid}"]`).count(), 0, 'not in the full grid either');
    await page.click('#cl-all');
    await settle(page);
    assert.equal(await page.getAttribute('#cl-all', 'aria-pressed'), 'false');

    // PP1: a student's name is a link to their profile (no drawer), by keyboard.
    const name = page.locator(`#cl-table [data-student="${STUDENTS[0].uid}"]`);
    assert.equal(await name.getAttribute('href'), `#/students/${STUDENTS[0].uid}`);
    await name.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction((uid) => location.hash === `#/students/${uid}` && document.getElementById('sp-name'), STUDENTS[0].uid, { timeout: 20000 });
    assert.equal(await text(page, '#sp-name'), STUDENTS[0].name);
    assert.ok(await page.$('#drawer.closed'), 'the drawer stays closed');
    await page.goBack();
    await page.waitForFunction((c) => location.hash === `#/classrooms/${c}` && document.getElementById('cl-table'), CODE, { timeout: 20000 });

    // The class header's teacher name goes back to the profile.
    await page.click(`section[aria-labelledby="cl-h"] > p a[href="#/teachers/${TEACHER.uid}"].tlink`);
    await page.waitForFunction(() => document.getElementById('tp-where'), null, { timeout: 20000 });
    assert.deepEqual(errors, []);
    await ctx.close();
});
const location = (page) => page.url();

test('TP1: a teacher with no class: "No class yet", stepper stopped at "Made a class"', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await insider(`#/teachers/${NOCLASS.uid}`);
    await page.waitForFunction(() => document.getElementById('tp-where'), null, { timeout: 20000 });
    assert.equal(await text(page, '#tp-name'), NOCLASS.name);
    assert.match(await text(page, '#tp-where'), /^Stuck at: no class yet · \d+ days?$/);
    assert.equal(await text(page, '#tp-noclass'), 'No class yet.');
    const current = await page.$eval('ol.tp-steps > li[aria-current="step"]', (li) => li.innerText.replace(/\s+/g, ' ').trim());
    assert.match(current, /^3 Made a class Not done: Not yet · \d+ days since the last step$/, current);
    assert.equal(await page.locator('ol.tp-steps > li.done').count(), 2);
    assert.doesNotMatch(await text(page, '#page'), /Course progress|Score history/);
    await axe(page, 'no-class teacher');
    await shot(page, 'teacher-no-class');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('TP1: the other entry points open #/teachers/<uid>, and the step filters still work', { skip, timeout: 120000 }, async () => {
    // An old #/people/<teacher uid> link (Inbox, a bookmark) lands on the profile.
    const { ctx, page, errors } = await insider(`#/people/${TEACHER.uid}`);
    await page.waitForFunction((uid) => location.hash === `#/teachers/${uid}` && document.getElementById('tp-where'), TEACHER.uid, { timeout: 20000 });
    // #/teachers/stuck and #/teachers/class stay People's Teachers filter.
    for (const step of ['stuck', 'class']) {
        await page.evaluate((s) => { location.hash = `#/teachers/${s}`; }, step);
        // DR1 (AA-124): People writes its range into the hash (#/people?range=7).
        await page.waitForFunction(() => location.hash.replace(/\?range=[^&]*$/, '') === '#/people' && document.querySelector('[data-pfilter="teachers"][aria-pressed="true"]'), null, { timeout: 20000 });
        await settle(page);
    }
    // With "No class yet" chosen, the no-class teacher's name links to their profile.
    assert.equal(await page.getAttribute(`a[data-open="u:${NOCLASS.uid}"]`, 'href'), `#/teachers/${NOCLASS.uid}`);
    assert.deepEqual(errors, []);
    await ctx.close();
});
