// TEACHER DEMAND WALK (FS2, AA-135, 2026-12-20): Insider → People → Teachers → "Teacher demand →"
// → the page's counts → Mark built → the notice appears in that teacher's Comms. Against the
// LOCAL Firebase emulators only.
//
//   npm run test:teacher-demand   (starts the auth + firestore emulators, runs this file)
//
// The seed is the work item's (the same one tests/insider-teacher-demand.test.mjs runs through
// the pure functions): 6 classes, 4 with a class type, 3 with focus skills, 2 with gap texts
// and 1 test class, which must appear nowhere.
//   1. The counts are exactly those, in All time and in This school year; the test class and
//      its teacher are nowhere on the page; #/teachers/<uid> still opens a teacher.
//   2. Said vs. did: "Spot a scam" picked by a class that assigned Privacy & Security (did) and
//      one that assigned only Social Intelligence (did not): "1 of 2 assigned it". Right on the
//      first try is the class's own first tries (3 of 6 students right: 50%), "Not enough yet"
//      where fewer than 5 students tried.
//   3. Mark built: the form needs a module, the preview shows the recipient count and sends
//      nothing, the send writes exactly one teacher notice to the teacher who asked and none to
//      anyone else, the audit log has the row, the ask leaves the list.
//   4. That teacher signs in: Comms shows "You asked. We built it." with the module's name and
//      an Open link. The other teacher's Comms has no notice.
//   5. Keyboard only (the link, the chips, a bar's tooltip on focus, the whole Mark built form),
//      axe (WCAG 2.1 A/AA) on the page and the form, and 1366 and 390 wide with no sideways scroll.
//
// The callables run in scripts/uat/serve-admin-functions.cjs (the real handlers in a local HTTP
// shell on 127.0.0.1:5001). Skips (does not fail) without Playwright, FIRESTORE_EMULATOR_HOST or
// functions/node_modules. TD_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FN_DEPS = existsSync(fileURLToPath(new URL('../functions/node_modules/firebase-admin', import.meta.url)));
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teacher-demand)'
        : !FN_DEPS ? 'functions/node_modules is missing (run: cd functions && npm ci)' : false;
const SHOTS = process.env.TD_SHOTS || '';
let AXE = '';
try { AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = ''; }

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const PW = 'fs2-password-1';
const DAY = 864e5, NOW = Date.now();
const SCAM = 'dc.safety.spot-scam', PAUSE = 'sel.self.pause-reply';
const T = (k, name, extra = {}) => ({ uid: `fs2_${k}`, email: `fs2-${k}@example.com`, name, ...extra });
const RIVERA = T('rivera', 'Ms. Rivera'), OKAFOR = T('okafor', 'Mr. Okafor'), CHEN = T('chen', 'Mx. Chen'), QA = T('qa', 'QA Teacher', { isTest: true });
// A class made before this school year began (August 1), whatever day the walk runs.
const yearStart = (() => { const d = new Date(NOW); return Date.UTC(d.getUTCMonth() >= 7 ? d.getUTCFullYear() : d.getUTCFullYear() - 1, 7, 1); })();
const CLASSES = [
    { code: 'FS2DMA', t: RIVERA, at: NOW - 5 * DAY, focus: { skills: [SCAM, PAUSE], packs: [], notSure: false }, assignedModules: ['privacy-security'], teaching: { subject: 'Advisory / SEL', grades: ['6\u20138'], gap: 'How to email a teacher.' } },
    { code: 'FS2DMB', t: OKAFOR, at: NOW - 10 * DAY, focus: { skills: [SCAM], packs: [], notSure: false }, assignedModules: ['social-intelligence'], teaching: { subject: 'ELA', grades: ['6\u20138', '9\u201312'], gap: 'Test anxiety before state testing.' } },
    { code: 'FS2DMC', t: OKAFOR, at: NOW - 20 * DAY, focus: { skills: [PAUSE], packs: ['ai-decisions'], notSure: false }, assignedModules: ['social-intelligence', 'thinking-with-ai'], teaching: { subject: 'Science', grades: [], gap: '' } },
    { code: 'FS2DMD', t: CHEN, at: yearStart - 30 * DAY, focus: { skills: [], packs: [], notSure: true }, assignedModules: [], teaching: { subject: '', grades: ['3\u20135'], gap: '' } },
    { code: 'FS2DME', t: CHEN, at: Math.max(yearStart + DAY, NOW - 60 * DAY), assignedModules: [] },
    { code: 'FS2DMT', t: QA, at: NOW - 3 * DAY, focus: { skills: [SCAM, PAUSE, 'dc.security.passwords'], packs: ['room-to-think'], notSure: false }, assignedModules: ['privacy-security'], teaching: { subject: 'Math', grades: ['9\u201312'], gap: 'A test ask that must never show.' } },
];
const KIDS = Array.from({ length: 6 }, (_, i) => ({ uid: `fs2_kid${i}`, name: `Student ${String.fromCharCode(65 + i)}`, right: i < 3 }));

let srv, base, browser, db, adminAuth, authCore, fnShell;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'fs2-walk');
    db = getFirestore(getApp('fs2-walk'));
    adminAuth = getAuth(getApp('fs2-walk'));
    const TS = (ms) => Timestamp.fromMillis(ms);
    const root = db.collection('artifacts').doc(APP);
    const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
    const PS = MODULE_DATA['privacy-security'];

    for (const t of [RIVERA, OKAFOR, CHEN, QA]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: PW, displayName: t.name, emailVerified: true }).catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        const mine = CLASSES.filter((c) => c.t === t);
        await root.collection('users').doc(t.uid).set({
            role: 'teacher', displayName: t.name, email: t.email, classroomCode: mine[0].code, teacherConsent: { acceptedAt: NOW - 70 * DAY }, lastLogin: TS(NOW - DAY),
            ...(t.isTest ? { isTest: true } : {}),
            teaching: Object.fromEntries(mine.filter((c) => c.teaching).map((c) => [c.code, { ...c.teaching, at: TS(c.at) }])),
        });
    }
    for (const c of CLASSES) {
        await root.collection('classrooms').doc(c.code).set({
            teacherUid: c.t.uid, teacherName: c.t.name, name: `${c.t.name.split(' ')[1]}'s class`, createdAt: TS(c.at),
            assignedModules: c.assignedModules, assignedGames: [], assignedSims: [], ...(c.focus ? { focus: { ...c.focus, setAt: TS(c.at) } } : {}),
        });
    }
    // Ms. Rivera's class: six students, each with one first try on Privacy & Security's
    // "Spot a scam" step (three right). Nobody tried Social Intelligence.
    for (const k of KIDS) {
        await root.collection('users').doc(k.uid).set({ role: 'student', displayName: k.name, classroomCode: 'FS2DMA', isGuest: true, lastLogin: TS(NOW - DAY) });
        await root.collection('classroom_members').doc(`FS2DMA_${k.uid}`).set({ classroomCode: 'FS2DMA', uid: k.uid, joinedAt: TS(NOW - 4 * DAY) });
        const play = root.collection('users').doc(k.uid).collection('game_scores').doc(`s_${k.uid}`);
        await play.set({ gameName: PS.gameNames[0], lastUpdated: TS(NOW - 2 * DAY) });
        await play.collection('scenario_attempts').doc('a1').set({ scenarioIndex: 1 + PS.indexBase, choiceIndex: k.right ? 1 : 0, score: k.right ? 3 : 0, ...(PS.labVersion ? { labVersion: PS.labVersion } : {}), timestamp: TS(NOW - 2 * DAY) });
    }
    // The focus sheet's own events (FS1), on the teacher stream.
    const ev = (n, uid, action, source) => root.collection('events').doc(`fs2_e${n}`).set({ uid, role: 'teacher', stream: 'teacher', module: 'mission-control', event: 't_action', meta: { action, source }, ts: TS(NOW - 2 * DAY + n * 1000), clientTs: NOW - 2 * DAY + n * 1000 });
    await Promise.all([
        ev(1, RIVERA.uid, 'focus_open', 'nextstep'), ev(2, RIVERA.uid, 'focus_save', 'nextstep'),
        ev(3, OKAFOR.uid, 'focus_open', 'nextstep'), ev(4, OKAFOR.uid, 'focus_later', 'nextstep'),
        ev(5, CHEN.uid, 'focus_open', 'nextstep'), ev(6, CHEN.uid, 'focus_save', 'nextstep'),
        ev(7, OKAFOR.uid, 'focus_open', 'comms'), ev(8, OKAFOR.uid, 'focus_save', 'comms'),
        ev(9, QA.uid, 'focus_open', 'comms'), ev(10, QA.uid, 'focus_save', 'nextstep'),
    ]);
    // People → Teachers reads the rollup's insider_people, as production does.
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth: adminAuth, log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'fs2-walk' });

    // The callables on 127.0.0.1:5001: the real handlers in a local shell.
    fnShell = spawn(process.execPath, [fileURLToPath(new URL('../scripts/uat/serve-admin-functions.cjs', import.meta.url))], { env: { ...process.env, FIRESTORE_EMULATOR_HOST: EMU, FIREBASE_AUTH_EMULATOR_HOST: AUTH_EMU }, stdio: ['ignore', 'pipe', 'inherit'] });
    const up = await new Promise((r) => { const t = setTimeout(() => r(false), 20000); fnShell.stdout.on('data', (d) => { if (/127\.0\.0\.1:5001/.test(String(d))) { clearTimeout(t); r(true); } }); fnShell.on('exit', () => { clearTimeout(t); r(false); }); });
    assert.ok(up, 'the local function shell started on 127.0.0.1:5001');

    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/);
    assert.match(authCore, /connectFirestoreEmulator\(db/);
    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p === '/') p = '/dashboard/index.html';
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(await readFile(file));
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); if (fnShell) fnShell.kill(); });

async function context(viewport = { width: 1366, height: 900 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    return ctx;
}
async function insider(hash, viewport) {
    const ctx = await context(viewport);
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
    await page.waitForTimeout(300);
}
const text = (page, sel) => page.$eval(sel, (el) => el.innerText.replace(/\s+/g, ' ').trim());
const shot = async (page, name, opts = {}) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true, ...opts }); };
async function axe(page, selector, label) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}
const tile = (page, id) => text(page, `#td-tile-${id}`);
const pickRange = async (page, k) => { await page.click(`[data-rc="${k}"]`); await page.waitForFunction((kk) => document.querySelector(`[data-rc="${kk}"]`)?.getAttribute('aria-pressed') === 'true', k); await settle(page); };
const notices = async () => (await db.collection(`artifacts/${APP}/teacher_notices`).get()).docs.map((d) => d.data()).filter((n) => String(n.toUid).startsWith('fs2_'));

test('FS2: Teachers → Teacher demand: the seed\'s counts exactly, the test class nowhere, said vs. did and first tries', { skip, timeout: 240000 }, async () => {
    const { ctx, page, errors } = await insider('#/teachers');
    // The Teachers view's header links to it.
    await page.waitForSelector('#link-teacher-demand');
    assert.equal(await text(page, '#link-teacher-demand'), 'Teacher demand →');
    await page.click('#link-teacher-demand');
    await page.waitForSelector('#td-tile-classes');
    await settle(page);
    assert.match(await page.evaluate(() => location.hash), /^#\/teachers\/demand\?range=year$/, 'its own hash, with the default range');
    assert.equal((await page.textContent('#page-title')).trim(), 'Teacher demand');
    assert.equal(await text(page, '#crumbs'), 'People Teachers Teacher demand');
    assert.match(await text(page, '#td-lede'), /Teacher data only\. Nothing here is about a student\./);
    assert.deepEqual(await page.$$eval('[data-rc]', (b) => b.map((x) => `${x.textContent}:${x.getAttribute('aria-pressed')}`)), ['Last 30 days:false', 'This school year:true', 'All time:false']);

    // This school year: the class made before August 1 is out. 4 classes, 3 with a class type.
    assert.match(await tile(page, 'classes'), /^4 Classes made by 3 teachers$/);
    assert.match(await tile(page, 'told'), /^3 Told us what the class is 75% of classes/);

    // All time: the work item's counts.
    await pickRange(page, 'all');
    assert.match(await tile(page, 'classes'), /^5 Classes made by 3 teachers$/, '6 seeded, the test class left out');
    assert.match(await tile(page, 'told'), /^4 Told us what the class is 80% of classes/);
    assert.match(await tile(page, 'picked'), /^3 Picked focus skills 60% · 1\.3 skills on average · 1 “Not sure yet”$/);
    assert.match(await tile(page, 'asked'), /^2 Asked for something we don’t have the roadmap list below$/);
    const bars = (id) => page.$$eval(`#${id} .td-bar`, (els) => els.map((el) => el.innerText.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(await bars('td-subj'), ['Advisory / SEL 1 class', 'ELA 1 class', 'Science 1 class']);
    assert.deepEqual(await bars('td-grade'), ['6–8 2 classes', '3–5 1 class', '9–12 1 class']);
    assert.deepEqual(await bars('td-topic'), ['Using AI well 1 class']);
    assert.deepEqual(await page.$$eval('#td-gaps tbody tr', (trs) => trs.map((tr) => [...tr.cells].slice(0, 3).map((c) => c.innerText.replace(/\s+/g, ' ').trim()))), [
        ['How to email a teacher.', 'Advisory / SEL · 6–8 Ms. Rivera', '1'],
        ['Test anxiety before state testing.', 'ELA · 6–8, 9–12 Mr. Okafor', '1'],
    ]);
    // The test class and its teacher appear nowhere.
    const all = await text(page, '#page');
    for (const never of ['FS2DMT', 'QA Teacher', 'A test ask', 'Math', 'Make a strong password', 'Thinking it through']) assert.ok(!all.includes(never), `"${never}" is not on the page`);
    assert.ok(!(await page.evaluate(() => window.__insiderStore.keys().includes('attempts@class=FS2DMT'))), 'and its students\' answers were never read');

    // Said vs. did and first tries.
    const row = (id) => page.$eval(`#td-skills tr[data-skill="${id}"]`, (tr) => [...tr.cells].map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(await row(SCAM), ['Spot a scam', '2', 'Privacy & Security', '50% of first tries, 6 students', '1 of 2 assigned it'], 'Privacy & Security counts as did; only Social Intelligence does not');
    assert.deepEqual(await row(PAUSE), ['Pause before replying', '2', 'Social Intelligence', 'Not enough yet', '1 of 2 assigned it']);
    assert.equal(await page.$eval(`#td-skills tr[data-skill="${SCAM}"] [data-said]`, (el) => el.classList.contains('td-warn')), false, 'half is not under half');
    assert.deepEqual(await page.evaluate(() => window.__insiderStore.keys().filter((k) => k.startsWith('attempts@class=')).sort()), ['attempts@class=FS2DMA', 'attempts@class=FS2DMB', 'attempts@class=FS2DMC'], 'only the classes that picked a skill and assigned a tagged Lab');

    // Where teachers answer.
    assert.match(await text(page, '#td-f-type'), /4 of 5 classes answered · 1 skipped/);
    assert.match(await text(page, '#td-f-next'), /2 of 3 teachers saved after opening it · 1 “Not now” · 1 “Not sure yet”/);
    assert.match(await text(page, '#td-f-comms'), /1 of 1 teachers picked after opening the ask · 0 “Not now”/);
    assert.match(all, /live · /, 'freshness is labelled');
    await shot(page, '1-teacher-demand-1366');
    await axe(page, '#page', 'Teacher demand at 1366');

    // Last 30 days: the three newest classes.
    await pickRange(page, '30');
    assert.match(await tile(page, 'classes'), /^3 Classes made by 2 teachers$/);
    assert.match(await page.evaluate(() => location.hash), /\?range=30$/);

    // A teacher's uid under #/teachers/ still opens that teacher.
    await page.evaluate((uid) => { location.hash = `#/teachers/${uid}`; }, RIVERA.uid);
    await page.waitForSelector('#tp-name');
    assert.equal(await text(page, '#tp-name'), 'Ms. Rivera');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('FS2: Mark built sends exactly one notice to the teacher who asked, audited, and it appears in her Comms', { skip, timeout: 240000 }, async () => {
    const { ctx, page, errors } = await insider('#/teachers/demand?range=all');
    await page.waitForSelector('#td-gaps');
    const before = await notices();
    assert.equal(before.length, 0);

    // Keyboard only from here: focus the row's button, Enter opens the form on its select.
    await page.focus('[data-mark-built="0"]');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Mark built: How to email a teacher.');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#mb-form');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'mb-module', 'focus lands on "Built as"');
    assert.match(await text(page, '#modal-body'), /^Mark built How to email a teacher\. 1 ask from 1 teacher: Ms\. Rivera\./i);
    assert.equal(await page.$$eval('#modal-body textarea, #modal-body input[type="text"]', (x) => x.length), 0, 'nothing can be typed');
    await axe(page, '#modal-body', 'the Mark built form');
    await shot(page, '2-mark-built-form', { fullPage: false });
    // No module picked: it says so and sends nothing.
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'mb-preview');
    await page.keyboard.press('Enter');
    assert.equal(await text(page, '#mb-error'), 'Pick the module it was built as.');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'mb-module');
    await page.selectOption('#mb-module', 'social-intelligence');
    await page.focus('#mb-preview'); await page.keyboard.press('Enter');

    // The preview: the recipient count, the note as she will see it, nothing written.
    await page.waitForSelector('#mb-count');
    assert.match(await text(page, '#mb-count'), /^This sends 1 notice to 1 teacher: Ms\. Rivera\. No email\. No student can see it\.$/);
    assert.match(await text(page, '#mb-sample'), /A NOTE FROM ALLGOOD ACADEMY You asked\. We built it\. You asked for: “How to email a teacher\.” It’s here: Social Intelligence\. .* \[ Open Social Intelligence \]/i);
    assert.equal((await notices()).length, 0, 'a preview writes no notice');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'mb-send');
    await axe(page, '#modal-body', 'the Mark built preview');
    await shot(page, '3-mark-built-preview', { fullPage: false });
    await page.keyboard.press('Enter');

    // Sent: the ask leaves the list, the page says so.
    await page.waitForFunction(() => document.getElementById('modal').classList.contains('hidden') && /Marked built as Social Intelligence/.test(document.getElementById('td-built')?.textContent || ''), null, { timeout: 30000 });
    assert.equal(await text(page, '#td-built'), 'Marked built as Social Intelligence. 1 notice sent: “You asked. We built it.”');
    assert.deepEqual(await page.$$eval('#td-gaps tbody tr th', (x) => x.map((c) => c.innerText.trim())), ['Test anxiety before state testing.']);
    assert.match(await tile(page, 'asked'), /^2 Asked for something we don’t have the roadmap list below · 1 marked built$/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'td-gap-h', 'focus returns to the list\'s heading');
    await shot(page, '4-after-mark-built');

    // Exactly one notice, to the teacher who asked, none to anyone else.
    const ns = await notices();
    assert.equal(ns.length, 1, 'exactly one teacher notice');
    assert.equal(ns[0].toUid, RIVERA.uid);
    assert.deepEqual([ns[0].subject, ns[0].kind, ns[0].moduleId, ns[0].open], ['You asked. We built it.', 'gap_built', 'social-intelligence', '/jsh/digital-decisions-lab/social-intelligence/']);
    const tch = (await db.doc(`artifacts/${APP}/users/${RIVERA.uid}`).get()).data().teaching.FS2DMA;
    assert.deepEqual([tch.gapBuiltAs, tch.gapBuiltFor, tch.gap], ['social-intelligence', 'How to email a teacher.', 'How to email a teacher.']);
    assert.equal((await db.doc(`artifacts/${APP}/users/${OKAFOR.uid}`).get()).data().teaching.FS2DMB.gapBuiltAs, undefined);
    // The audit log has the row (and the preview's).
    const audit = (await db.collection(`artifacts/${APP}/admin_audit`).where('action', '==', 'adminMessageTeachers').get()).docs.map((d) => d.data()).filter((r) => r.template === 'gap_built' && r.targetUids.includes(RIVERA.uid));
    const sentRow = audit.find((r) => r.dryRun === false);
    assert.ok(sentRow, 'the send is in the audit log');
    assert.deepEqual([sentRow.by, sentRow.moduleId, sentRow.codes, sentRow.inApp, sentRow.targetUids, sentRow.sendId], ['learning@allgoodacademy.com', 'social-intelligence', ['FS2DMA'], 1, [RIVERA.uid], ns[0].sendId]);
    assert.ok(audit.some((r) => r.dryRun === true), 'so is the preview');
    await page.evaluate(() => { location.hash = '#/audit'; });
    await page.waitForFunction(() => /MessageTeachers/.test(document.getElementById('page').textContent), null, { timeout: 20000 });
    assert.deepEqual(errors, []);
    await ctx.close();

    // She signs in: the notice is in her Comms, with the module's name and an Open link.
    const comms = async (who) => {
        const c = await context({ width: 1366, height: 768 });
        await c.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
        await c.route('**/js/pageview*.js', (r) => r.abort());
        const p = await c.newPage();
        await p.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
        await p.goto(`${base}/mission-control/`);
        await p.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
        await p.evaluate(async ({ email, pw }) => {
            const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
            await signInWithEmailAndPassword(window.AuthCore.auth, email, pw);
        }, { email: who.email, pw: PW });
        await p.goto(`${base}/#home`);
        await p.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready, null, { timeout: 25000 });
        await p.click('#sc-comms');
        await p.waitForSelector('#comms-drawer[open] #comms-body', { timeout: 8000 });
        return { c, p };
    };
    const hers = await comms(RIVERA);
    await hers.p.waitForSelector('#comms-body [data-comms-item^="notice-"]', { timeout: 10000 });
    assert.equal(await hers.p.$$eval('#comms-body [data-comms-item^="notice-"]', (x) => x.length), 1);
    assert.match(await hers.p.textContent('#comms-body [data-comms-item^="notice-"]'), /A note from Allgood Academy\s*You asked\. We built it\./);
    await shot(hers.p, '5-comms-list', { fullPage: false });
    await hers.p.click('#comms-body [data-comms-item^="notice-"]');
    await hers.p.waitForSelector('#comms-body [data-notice-open]');
    const body = (await hers.p.textContent('#comms-body')).replace(/\s+/g, ' ');
    assert.match(body, /You asked\. We built it\..*You asked for: “How to email a teacher\.”.*It’s here: Social Intelligence\./);
    assert.deepEqual(await hers.p.$eval('#comms-body [data-notice-open]', (a) => [a.textContent.trim(), a.getAttribute('href')]), ['Open Social Intelligence', '/jsh/digital-decisions-lab/social-intelligence/']);
    await axe(hers.p, '#comms-drawer', 'the notice in Comms');
    await shot(hers.p, '6-comms-notice', { fullPage: false });
    await hers.c.close();
    // Nobody else got one.
    const his = await comms(OKAFOR);
    await his.p.waitForTimeout(1500);
    assert.equal(await his.p.$$eval('#comms-body [data-comms-item^="notice-"]', (x) => x.length), 0, 'the other teacher has no notice');
    await his.c.close();
});

test('FS2: keyboard, the tooltip on focus, and 390 wide', { skip, timeout: 240000 }, async () => {
    // Keyboard at 1366: the chips, then a bar shows its tooltip on focus.
    const wide = await insider('#/teachers/demand?range=all');
    await wide.page.waitForSelector('#td-tile-classes');
    await wide.page.focus('[data-rc="year"]');
    await wide.page.keyboard.press('Enter');
    await wide.page.waitForFunction(() => document.querySelector('[data-rc="year"]')?.getAttribute('aria-pressed') === 'true');
    await settle(wide.page);
    assert.equal(await wide.page.evaluate(() => document.activeElement.dataset.rc), 'year', 'focus stays on the chosen chip');
    await wide.page.focus('#td-subj .td-bar');
    await wide.page.waitForFunction(() => !document.getElementById('tooltip').classList.contains('hidden'));
    assert.equal(await text(wide.page, '#tooltip'), 'Advisory / SEL: 1 class');
    await wide.page.keyboard.press('Tab');
    assert.equal(await text(wide.page, '#tooltip'), 'ELA: 1 class', 'Tab moves bar to bar');
    const outline = await wide.page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.notEqual(outline, 'none', 'a focused bar has a visible focus ring');
    await wide.ctx.close();

    // 390 wide: everything is there, nothing scrolls sideways, targets are 44 px.
    const { ctx, page, errors } = await insider('#/teachers/demand?range=all', { width: 390, height: 844 });
    await page.waitForSelector('#td-tile-classes');
    assert.match(await tile(page, 'classes'), /^5 Classes made by 3 teachers$/);
    const m = await page.evaluate(() => ({
        over: document.documentElement.scrollWidth - window.innerWidth,
        small: [...document.querySelectorAll('#page [data-rc], #page [data-mark-built]')].filter((b) => b.getBoundingClientRect().height < 44).length,
        cards: [...document.querySelectorAll('#page section.v2-card')].filter((s) => s.getBoundingClientRect().right > window.innerWidth + 1).length,
    }));
    assert.deepEqual(m, { over: 0, small: 0, cards: 0 }, 'no sideways scroll, 44 px targets, every card inside the screen');
    await axe(page, '#page', 'Teacher demand at 390');
    await shot(page, '7-teacher-demand-390');
    await page.click('[data-mark-built="0"]');
    await page.waitForSelector('#mb-form');
    assert.ok(await page.evaluate(() => { const r = document.getElementById('mb-preview').getBoundingClientRect(); return r.right <= window.innerWidth && r.height >= 44; }), 'the form fits');
    await shot(page, '8-mark-built-390', { fullPage: false });
    assert.deepEqual(errors, []);
    await ctx.close();
});
