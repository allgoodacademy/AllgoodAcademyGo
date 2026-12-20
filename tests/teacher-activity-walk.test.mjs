// TEACHER ACTIVITY WALK (AA-117, TA1, 2026-12-18): a teacher's path through the product,
// recorded first-party and read back on their Insider profile. Against the LOCAL Firebase
// emulators only.
//
//   npm run test:teacher-activity   (starts the auth + firestore emulators, runs this file)
//
// The walk, in the real pages:
//   1. A teacher signs in on /mission-control/, accepts the terms and makes a class.
//   2. On the dashboard's Class tab: Assign several → The Dig → Save assignments.
//   3. Opens Help (the ? button) and searches "how do students join".
//   4. Previews The Dig (/simulations/the-dig/), and leaves.
//   Then: the events the emulator holds are that teacher's, on the teacher stream, with only
//   allowlisted meta, and well under 100 of them; and their Insider profile shows ONE visit
//   with those steps in order, with times, and the summary line.
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added (as live-assignments-walk does). Insider uses its own ?emu=1
// hook. Only this server, the Firebase SDK on www.gstatic.com and the two emulators are
// reachable. Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// TA_SHOTS=<dir> saves a screenshot of the teacher's Activity section.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teacher-activity)' : false;
const SHOTS = process.env.TA_SHOTS || '';
// axe-core (WCAG 2.1 AA) on the Activity section and the views table, when it is installed.
let AXE = '';
try { AXE = require('node:fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = ''; }
async function axe(page, selector, label) {
    if (!AXE) return;
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const TEACHER = { uid: 'ta1_teacher', email: 'ta1-teacher@example.com', password: 'ta1-password-1', name: 'Ms. Belcher' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, authCore, META_KEYS;

before(async () => {
    if (skip) return;
    ({ META: { keys: META_KEYS } } = await import('../public/js/event-meta.js'));
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'teacher-activity-walk');
    db = getFirestore(getApp('teacher-activity-walk'));
    const adminAuth = getAuth(getApp('teacher-activity-walk'));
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
    browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });
    if (SHOTS) await mkdir(SHOTS, { recursive: true });

    // A teacher with an account and nothing else: no profile, no class (sign-up makes them).
    await adminAuth.deleteUser(TEACHER.uid).catch(() => {});
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true });
    const old = await db.collection(`artifacts/${APP}/events`).where('uid', '==', TEACHER.uid).get();
    await Promise.all(old.docs.map((d) => d.ref.delete()));
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context() {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource|net::ERR_FAILED/.test(t)) return;
        errors.push(`console.error: ${t}`);
    });
    return errors;
}
const teacherEvents = async () => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', TEACHER.uid).get()).docs.map((d) => d.data())
    .sort((a, b) => ((a.clientTs || 0) - (b.clientTs || 0)) || ((a.stream === 'teacher' ? a.step : 0) - (b.stream === 'teacher' ? b.step : 0)));
async function until(fn, ok, what, ms = 10000) {
    const t0 = Date.now();
    let last;
    while (Date.now() - t0 < ms) { last = await fn(); if (ok(last)) return last; await sleep(250); }
    assert.fail(`${what} (within ${ms} ms). Last: ${JSON.stringify(last).slice(0, 800)}`);
}

test('TA1: a teacher signs up, assigns The Dig, asks Help, previews The Dig: recorded on the teacher stream', { skip, timeout: 240000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });

    // 1. Sign in on /mission-control/, accept the terms, make a class.
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth && window.Telemetry && window.Telemetry.teacher, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await page.reload();
    await page.waitForSelector('#teacher-consent-checkbox', { state: 'visible', timeout: 20000 });
    await page.check('#teacher-consent-checkbox');
    await page.fill('#setup-class-name', 'Period 3');
    await page.click('#btn-create-class');
    // Setup lands on the dashboard's Class tab.
    await page.waitForURL(/#class$/, { timeout: 30000 });
    await page.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 30000 });
    const code = (await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).get()).data().classroomCode;
    assert.match(code, /^[A-Z0-9]{6}$/);
    // The class has loaded (its overview is on screen, and reported) before the teacher goes on.
    await until(teacherEvents, (l) => l.some((e) => e.event === 't_view' && e.meta.view === `mc:class:${code}`), 'the Class overview is reported', 20000);
    await sleep(2000);   // a moment on the Class overview

    // 2. Assign several → The Dig → Save assignments.
    await page.click('#btn-assign-several');
    await page.waitForSelector('#pane-assign [data-item="the-dig"]', { state: 'visible', timeout: 10000 });
    await page.click('#pane-assign [data-item="the-dig"]');
    await sleep(1500);   // reading the list
    await page.click('#btn-save-assign');
    await page.waitForFunction(() => { const t = document.getElementById('mc-toast'); return !!t && /Assignments saved\./.test(t.textContent); }, null, { timeout: 10000 });

    // 3. Help: the ? button, then a search.
    await page.click('#sc-help');
    await page.waitForSelector('#agh-q', { state: 'visible', timeout: 10000 });
    // Typed (fill() sends no keys, and Help's session opens on the first real interaction).
    await page.locator('#agh-q').pressSequentially('how do students join', { delay: 20 });
    await sleep(1500);   // help.js records a search after a 900 ms pause
    await page.click('.agh-x');

    // 4. Preview The Dig, interact once (so its session opens), stay a few seconds, leave.
    await page.goto(`${base}/simulations/the-dig/`);
    await page.waitForFunction(() => window.Telemetry && window.Telemetry.sessionId !== undefined, null, { timeout: 20000 });
    await page.mouse.click(683, 450);
    await sleep(4000);
    await page.evaluate(() => window.Telemetry && window.Telemetry.flush && window.Telemetry.flush());
    await sleep(500);
    await page.goto('about:blank');
    await sleep(1000);

    const events = await until(teacherEvents, (l) => l.some((e) => e.event === 't_preview'), 'the preview is recorded');
    const tstream = events.filter((e) => e.stream === 'teacher');
    const seq = tstream.map((e) => `${e.event}:${(e.meta || {}).action || (e.meta || {}).view || e.module}`);
    console.log(`# ${tstream.length} teacher-stream events (+ ${events.length - tstream.length} help/learning events) for this walk:\n#   ${seq.join('\n#   ')}`);
    const expectOrder = ['t_action:class_created', 't_action:terms_accepted', `t_view:mc:class:${code}`, 't_view:mc:assign', 't_action:content_assigned', `t_view:mc:class:${code}`, 't_preview:the-dig'];
    let at = -1;
    for (const want of expectOrder) { const i = seq.indexOf(want, at + 1); assert.ok(i > at, `${want} after ${expectOrder[expectOrder.indexOf(want) - 1] || 'the start'} in: ${seq.join(', ')}`); at = i; }
    for (const e of tstream) {
        assert.equal(e.role, 'teacher'); assert.equal(e.isGuest, false);
        for (const k of Object.keys(e.meta || {})) assert.ok(META_KEYS.includes(k), `meta.${k} on the allowlist`);
    }
    const assigned = tstream.find((e) => (e.meta || {}).action === 'content_assigned');
    // classCode (AA-150, MH2): the class it was assigned in, for per-class counts.
    assert.deepEqual(assigned.meta, { action: 'content_assigned', scope: 'class', count: 1, items: ['the-dig'], classCode: code });
    assert.ok(events.some((e) => e.event === 'help_search' && (e.meta || {}).q === 'how do students join'), 'the Help search (help stream, as before)');
    assert.ok(tstream.length < 100, `well under 100 writes (${tstream.length})`);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('TA1: that teacher\'s Insider profile shows one visit, its steps in order, with times and the summary line', { skip, timeout: 240000 }, async () => {
    // Insider's People rows come from the rollup, as in production (TP1's walk does the same).
    const { getApp } = require('firebase-admin/app');
    const { FieldValue } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth: getAuth(getApp('teacher-activity-walk')), log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'ta1-walk' });

    const ctx = await context();
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    await page.goto(`${base}/insider/?emu=1#/teachers/${TEACHER.uid}`);
    await page.waitForFunction(() => typeof window.__insiderSignIn === 'function', null, { timeout: 20000 });
    await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
    await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); const a = document.getElementById('tp-act'); return s && s.classList.contains('hidden') && a; }, null, { timeout: 60000 })
        .catch(async (e) => { console.log('# page:', (await page.evaluate(() => document.body.innerText)).slice(0, 1500).replace(/\n/g, '\n# '), errors); throw e; });
    await sleep(400);

    const visits = await page.$$eval('#tp-act .act-visit', (els) => els.map((v) => ({
        open: v.open,
        summary: v.querySelector('summary').innerText.replace(/\s+/g, ' ').trim(),
        rows: [...v.querySelectorAll('.act-row')].map((r) => ({
            time: r.querySelector('.act-time').innerText.trim(),
            kind: r.querySelector('.act-kind').innerText.trim(),
            what: r.querySelector('.act-what').innerText.replace(/\s+/g, ' ').trim(),
        })),
    })));
    console.log(`# Insider: ${visits.length} visit(s)\n#   ${visits.map((v) => `${v.summary}\n#     ${v.rows.map((r) => `${r.time} | ${r.kind} | ${r.what}`).join('\n#     ')}`).join('\n#   ')}`);
    assert.equal(visits.length, 1, 'one visit');
    const [v] = visits;
    assert.ok(v.open, 'the newest visit starts open');
    // "Dec 18, 2:05–2:06 PM · 1 min · made a class, accepted the terms, assigned The Dig, previewed The Dig, opened Help once · 12 steps"
    assert.match(v.summary, /^[A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2}(–\d{1,2}:\d{2})? ?(AM|PM)?.* · \d+ min · made a class, accepted the terms, assigned The Dig, previewed The Dig, opened Help once · \d+ steps$/);
    for (const r of v.rows) assert.match(r.time, /^\d{1,2}:\d{2}\s?(AM|PM)$/i, `a time on every step (${r.what})`);
    const want = [
        /^Made a class$/, /^Accepted the teacher terms$/, /^Opened Class overview \([A-Z0-9]{6}\) · \d+(s|m) on screen$/,
        /^Opened Assign · \d+(s|m) on screen$/, /^Assigned The Dig to the class$/, /^Opened Class overview \([A-Z0-9]{6}\)/, /^Opened Help$/, /^Searched Help: 'how do students join'$/,
        /^Previewed The Dig/,
    ];
    let at = -1;
    for (const re of want) {
        const i = v.rows.findIndex((r, k) => k > at && re.test(r.what));
        assert.ok(i > at, `${re} after step ${at} in:\n${v.rows.map((r) => r.what).join('\n')}`);
        at = i;
    }
    assert.ok(!v.rows.some((r) => /Stopped here/.test(r.what)), 'no "Stopped here": nothing has been quiet for 3 days');
    await axe(page, 'section:has(#tp-act)', 'the Activity section');
    if (SHOTS) await page.locator('#tp-act').evaluate((el) => el.closest('section').scrollIntoView());
    if (SHOTS) await page.locator('#tp-act').evaluate((el) => el.closest('section')).then(() => page.locator('section:has(#tp-act)').screenshot({ path: join(SHOTS, 'teacher-activity.png') }));
    // People → Teachers: "Views and the next step", read only when asked for.
    await page.goto(`${base}/insider/?emu=1#/teachers`);
    await page.waitForSelector('#btn-teacher-views', { timeout: 30000 });
    await page.click('#btn-teacher-views');
    await page.waitForSelector('section[aria-labelledby="tvw-h"] table', { timeout: 30000 });
    const table = await page.$$eval('section[aria-labelledby="tvw-h"] tbody tr', (trs) => trs.map((tr) => tr.innerText.replace(/\s+/g, ' ').trim()));
    console.log(`# Teachers · views and the next step:\n#   ${table.join('\n#   ')}`);
    assert.ok(table.some((r) => /^Assign 1 1 \(100%\)/.test(r)), `Assign: 1 teacher opened it, 1 assigned something, in:\n${table.join('\n')}`);
    await axe(page, 'section[aria-labelledby="tvw-h"]', 'the views table');
    if (SHOTS) await page.locator('section[aria-labelledby="tvw-h"]').screenshot({ path: join(SHOTS, 'teachers-views.png') });
    assert.deepEqual(errors, []);
    await ctx.close();
});

// NO LEARNER FIGURE MOVES. The rollup's figures (Today, Learning, the module pages: every
// insider_summary doc and insider_people) are the same with this teacher's teacher-stream
// events and without them. Only run bookkeeping (when, by whom, how long) may differ.
test('TA1: no learner figure changes: the rollup is the same with and without the teacher stream', { skip, timeout: 240000 }, async () => {
    const { getApp } = require('firebase-admin/app');
    const { FieldValue } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    const run = () => createRollups({ db, appId: APP, FieldValue, loadCatalog, auth: getAuth(getApp('teacher-activity-walk')), log: { log() {}, info() {}, warn() {}, error: console.error } }).run({ by: 'ta1-walk' });
    const BOOKKEEPING = /^(asOf|at|ranAt|runAt|startedAt|finishedAt|updatedAt|generatedAt|by|ms|durationMs|tookMs|elapsedMs|reads|readCount|writes|run|runs|lastRun|version|docsRead)$/;
    // MH1 (AA-138): the Happy path is the one summary that reads the teacher stream on purpose
    // (Second assignment is a content_assigned t_action; the check-in counts are checkin_*), so
    // it is left out here. docsRead (run bookkeeping) counts those reads.
    const TEACHER_FIGURES = new Set(['insider_summary/path', 'insider_summary/test_path']);
    const strip = (v) => {
        if (Array.isArray(v)) return v.map(strip);
        if (v && typeof v === 'object') {
            if (typeof v.toMillis === 'function') return 'ts';
            return Object.fromEntries(Object.keys(v).sort().filter((k) => !BOOKKEEPING.test(k)).map((k) => [k, strip(v[k])]));
        }
        return v;
    };
    const figures = async () => {
        const out = {};
        for (const c of ['insider_summary', 'insider_people']) (await db.collection(`artifacts/${APP}/${c}`).get()).docs.forEach((d) => { if (!TEACHER_FIGURES.has(`${c}/${d.id}`)) out[`${c}/${d.id}`] = strip(d.data()); });
        return out;
    };
    // A learner in the teacher's class, with a played and finished session of The Dig, so the
    // figures compared below are real learner figures, not zeros.
    const { Timestamp } = require('firebase-admin/firestore');
    const code = (await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).get()).data().classroomCode;
    const now = Date.now(), S = 'ta1_student', sid = `session_${now}_ta1`;
    const root = db.doc(`artifacts/${APP}`);
    await root.collection('users').doc(S).set({ role: 'student', displayName: 'Brave Hawk 62', classroomCode: code, isGuest: true, lastLogin: Timestamp.fromMillis(now - 3600e3) });
    await root.collection('classroom_members').doc(`${code}_${S}`).set({ classroomCode: code, uid: S, joinedAt: Timestamp.fromMillis(now - 7200e3) });
    await root.collection('sessions').doc(sid).set({ schema: 1, uid: S, role: 'student', isGuest: true, module: 'the-dig', gameName: 'The Dig', stream: 'the-dig', sessionId: sid, stepsTotal: 5, startedAt: Timestamp.fromMillis(now - 3000e3), lastSeenAt: Timestamp.fromMillis(now - 2400e3), lastActionAt: Timestamp.fromMillis(now - 2400e3), activeMs: 540000, maxStep: 5, completed: true, device: 'desktop', entry: 'direct', source: 'class' });
    for (const [i, ev] of ['level_start', 'choice', 'level_end'].entries()) {
        await root.collection('events').add({ schema: 1, uid: S, role: 'student', isGuest: true, module: 'the-dig', gameName: 'The Dig', stream: 'the-dig', sessionId: sid, event: ev, step: i + 1, meta: ev === 'choice' ? { choice: 'a' } : {}, device: 'desktop', entry: 'direct', ts: Timestamp.fromMillis(now - 3000e3 + i * 60e3), clientTs: now - 3000e3 + i * 60e3 });
    }
    const tEvents = await db.collection(`artifacts/${APP}/events`).where('stream', '==', 'teacher').get();
    assert.ok(tEvents.size > 0, 'the walk left teacher-stream events');
    await run();
    const withTeacher = await figures();
    const saved = tEvents.docs.map((d) => [d.ref, d.data()]);
    await Promise.all(saved.map(([ref]) => ref.delete()));
    await run();
    const without = await figures();
    await Promise.all(saved.map(([ref, data]) => ref.set(data)));
    assert.ok(Object.keys(withTeacher).length > 0, 'the rollup wrote its documents');
    assert.ok(JSON.stringify(withTeacher).includes('the-dig'), 'the learner\'s The Dig session is in the figures');
    assert.deepEqual(Object.keys(without).sort(), Object.keys(withTeacher).sort());
    for (const k of Object.keys(withTeacher)) assert.deepEqual(without[k], withTeacher[k], `${k} is the same without the teacher stream`);
    console.log(`# rollup: ${Object.keys(withTeacher).length} documents, identical with and without ${saved.length} teacher-stream events`);
});
