// ACTIVITY OFF WALK (AA-192, PO1, 2026-12-24): a parent says no to activity tracking, and the
// child keeps learning. The real pages, rules and admin function, on the LOCAL Firebase emulators.
//
//   npm run test:activity-off-walk   (starts the auth + firestore emulators, runs this file)
//
//   P-07, at home (1366x768 and 390x844): on /privacy.html a parent turns tracking off by keyboard.
//     A new visitor then plays a lab, a simulation and an Español nivel to the end: no session,
//     event, launch or rating is written, the place is saved, and all three show as finished on
//     Home. Back on: new records start, and nothing old comes back.
//   P-08, child in a class: /privacy.html shows how to email us instead of the button. An admin
//     previews and switches the account off in Insider; what is deleted matches the preview and
//     progress stays. The student then plays on TWO browsers with no new record. The teacher sees
//     the finish and "Activity details are off", with no Quiet or Needs support label.
//   P-07 then a class: the parent's choice stands, and the teacher gets the same note.
//
// Control: the same student play with tracking ON does write a session and events, so a zero here
// means the switch worked, not that telemetry never ran.
//
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. PO1_SHOTS=<dir> saves
// screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { playLab } from './helpers/lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:activity-off-walk)' : false;
const SHOTS = process.env.PO1_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy', PW = 'po1-password-1', DAY = 864e5;
const LAB = 'privacy-security', SIM = 'water-cycle', NIVEL = 'estampas-heredia-n1';
const ACTIVITY = ['sessions', 'events', 'launches', 'scenario_attempts', 'course_feedback'];
const NOTE = 'Activity details are off';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const D = (p) => db.doc(`artifacts/${APP}/${p}`);

let srv, base, browser, db, adminAuth, authCore, admin, AXE;

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app');
    const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const app = initializeApp({ projectId: APP }, 'activity-off-walk');
    db = getFirestore(app);
    adminAuth = getAuth(app);
    admin = require('../functions/admin-users.js').createAdminUsers({ db, auth: adminAuth, appId: APP, FieldValue, Timestamp, log: { info() {}, warn() {}, error() {} }, from: 'x', sendMail: async () => {} });
    AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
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

async function context(viewport = { width: 1366, height: 768 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        return r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU ? r.continue() : r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route(`**/assets/audio/${LAB}/manifest.json`, (r) => r.fulfill({ status: 404, body: '' }));   // read mode
    // Insider's call to the admin function is answered by the real handler.
    await ctx.route('**/adminSetActivityOff', async (r) => {
        const rq = r.request();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type', 'content-type': 'application/json' };
        if (rq.method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
        try {
            const token = await adminAuth.verifyIdToken(String(rq.headers().authorization || '').replace(/^Bearer /, ''));
            const result = await admin.setActivityOff({ auth: { uid: token.uid, token }, data: JSON.parse(rq.postData()).data });
            return r.fulfill({ status: 200, headers, body: JSON.stringify({ result }) });
        } catch (e) {
            return r.fulfill({ status: 400, headers, body: JSON.stringify({ error: { status: String(e.code || 'internal').toUpperCase().replace(/-/g, '_'), message: e.message } }) });
        }
    });
    return ctx;
}
async function newPage(ctx) {
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(String(e)));
    return page;
}
const shot = async (page, name, sel) => { if (SHOTS) await (sel ? page.locator(sel) : page).screenshot({ path: join(SHOTS, `${name}.png`) }); };
async function axe(page, selector, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE);
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel || document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}
// Every activity record this person has, wherever it is kept.
async function activity(uid) {
    const n = {};
    for (const c of ['sessions', 'events', 'course_feedback']) n[c] = (await db.collection(`artifacts/${APP}/${c}`).where('uid', '==', uid).get()).size;
    n.launches = (await db.collection(`artifacts/${APP}/users/${uid}/launches`).get()).size;
    n.scenario_attempts = 0;   // listDocuments: an answer can sit under a score that was never written
    for (const d of await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).listDocuments()) n.scenario_attempts += (await d.collection('scenario_attempts').get()).size;
    return n;
}
const total = (n) => ACTIVITY.reduce((a, k) => a + n[k], 0);
const NONE = Object.fromEntries(ACTIVITY.map((k) => [k, 0]));
const same = (a, b, why) => assert.deepEqual(ACTIVITY.map((k) => [k, a[k]]), ACTIVITY.map((k) => [k, b[k]]), why);
async function until(fn, what, tries = 60) { for (let i = 0; i < tries; i++) { const v = await fn(); if (v) return v; await sleep(250); } assert.fail(`timed out: ${what}`); return null; }
const uidOf = (page) => page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid, null, { timeout: 25000 }).then((h) => h.jsonValue());

// ---- the three lessons, each to its end ----
async function heredia1(page) {
    const L = require('../public/espanol/estampas/heredia/n1/level.json');
    const answers = L.items.map((it) => it.answer), forkPick = L.fork.options[0].id;
    await page.waitForSelector('#es-begin', { timeout: 15000 });
    await page.click('#es-begin');
    const t0 = Date.now();
    while (!(await page.$('#es-stage .es-end'))) {
        assert.ok(Date.now() - t0 < 240000, 'the nivel finishes within 4 minutes');
        const step = await page.evaluate(([ans, fork]) => {
            const st = document.getElementById('es-stage'), cards = [...document.querySelectorAll('#es-stage .es-cards button')];
            if (cards.length > 1 && !st.dataset.lock) { (cards.find((c) => ans.includes(c.dataset.o)) || cards.find((c) => c.dataset.o === fork) || cards[0]).click(); return true; }
            const n = document.getElementById('es-next');
            if (n && !n.hidden && !n.disabled && n.getAttribute('aria-disabled') !== 'true') { n.click(); return true; }
            return false;
        }, [answers, forkPick]);
        await sleep(step ? 400 : 250);
    }
}
const PLAY = {
    [LAB]: async (page) => {
        await page.goto(`${base}/jsh/digital-decisions-lab/${LAB}/`);
        await page.waitForSelector('#page-1 [data-q]');
        await uidOf(page);
        await playLab(page, LAB);
        await page.waitForSelector('#page-7:not([hidden])');
    },
    [SIM]: async (page) => {
        await page.goto(`${base}/simulations/watercycle/`);
        await uidOf(page);
        await page.waitForFunction(() => window.Telemetry && window.Telemetry.sessionId !== undefined);
        await page.mouse.click(4, page.viewportSize().height - 4);
        await sleep(1500);   // a session would open here
        // Step 6 sends send('complete', …), which its bridge passes straight to this call.
        await page.evaluate(() => window.Telemetry.complete({ summary: { predictionsMatched: 2, hintsUsed: 0, attemptsStep3: 1, explanationBest: true, transferBest: true } }));
    },
    [NIVEL]: async (page) => {
        await page.goto(`${base}/espanol/estampas/heredia/n1/`);
        await uidOf(page);
        await heredia1(page);
    },
};
const progress = async (uid, id) => (await D(`users/${uid}/module_progress/${id}`).get()).data();
// Plays them all, then waits until each one's place is on the server.
async function playAll(page, ids = Object.keys(PLAY)) {
    for (const id of ids) { await PLAY[id](page); await sleep(1200); }
    const uid = await uidOf(page);
    for (const id of ids) await until(() => progress(uid, id), `${id}: the place is saved`);
    return uid;
}
// Their own cards, each in its view: Done on the simulation and the lab; one level done moves the
// estampa on to Nivel 2.
async function finishedOnHome(page, views = VIEWS) {
    for (const [view, id, words] of views) {
        await page.goto(`${base}/#${view}`);
        await page.reload();
        await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 25000 });
        const card = `[data-v="${view}"] [data-id${id[0] === '*' ? '*' : ''}="${id.replace('*', '')}"]`;
        await page.waitForFunction(([c, w]) => [...document.querySelectorAll(c)].some((x) => x.checkVisibility() && new RegExp(w).test(x.textContent)), [card, words], { timeout: 10000 })
            .catch(async () => assert.fail(`#${view} shows ${id} as "${words}": ${JSON.stringify(await page.$$eval(card, (l) => l.map((x) => x.textContent.trim().slice(0, 90))))}`));
    }
}
const VIEWS = [['home', LAB, 'Done'], ['sims', SIM, 'Done'], ['espanol', '*heredia', 'Nivel 2 de 3']];
async function teacher(uid, name, code, className, extra = {}) {
    const email = `${uid}@example.com`;
    await adminAuth.createUser({ uid, email, password: PW, displayName: name, emailVerified: true });
    await D(`classrooms/${code}`).set({ teacherUid: uid, teacherName: name, name: className, createdAt: new Date(Date.now() - 30 * DAY), ...extra });
    await D(`teacher_free_class/${uid}`).set({ firstClassCode: code, createdAt: new Date() });
    await D(`users/${uid}`).set({ role: 'teacher', displayName: name, email, classroomCode: code, teacherConsent: { acceptedAt: new Date(), version: 'v1' } });
    return email;
}
async function signIn(page, email, password = PW) {
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ e, p }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, e, p);
    }, { e: email, p: password });
}
// Home starts an anonymous session as it loads (startSession). Signing in before that has landed is a
// race no person can run, and the anonymous one can win: wait for it first.
async function signInAtHome(page, email) {
    await page.goto(`${base}/`);
    await uidOf(page);
    await signIn(page, email);
}
async function openStudents(page, email) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await signIn(page, email);
    await page.goto(`${base}/#students`);
    await page.waitForFunction(() => window.agTeacher && window.agTeacher.ready && document.querySelector('#pane-students tr.r'), null, { timeout: 25000 });
}
async function joinPage(page, code, nickname) {
    await page.goto(`${base}/join/?c=${code}`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    const ask = page.locator('#ask [data-ans="new"]');
    try { await ask.waitFor({ state: 'visible', timeout: 4000 }); await ask.click(); } catch { /* not asked */ }
    await page.fill('#nickname', nickname);
    await page.click('#join-btn');
    await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
    return uidOf(page);
}
async function privacy(page) {
    await page.goto(`${base}/privacy.html?emu=1#activity`);   // emu: the page counter's own hook (pageview.js)
    await page.waitForFunction(() => document.getElementById('activity-box').dataset.ready, null, { timeout: 15000 });
}
const seen = (page) => page.evaluate(() => {
    const words = (id) => { const e = document.getElementById(id); return e.checkVisibility() ? e.textContent.trim() : ''; };
    return { status: words('activity-status'), btn: words('activity-btn'), each: words('activity-each'), email: words('activity-email') };
});
const EACH = 'Press it on each browser your child uses.';
const EMAIL = "In a teacher's class, or want old records deleted? Email us your child's nickname, the class code and the teacher's name.";
const START = { status: '', btn: 'Turn off activity tracking on this device', each: EACH, email: EMAIL };
const ON = 'Activity tracking is on in this browser.', OFF = /^Activity tracking is off in this browser\.$/;
// A resize lands over a frame or two, so this waits for the layout to settle; an overflow that stays fails.
const noOverflow = (page) => page.waitForFunction(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth, null, { timeout: 3000 }).then(() => true, () => false);

for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    test(`P-07 at ${vp.width}px: a parent turns it off; lessons finish and record nothing; back on starts fresh`, { skip, timeout: 420000 }, async () => {
        const ctx = await context(vp), page = await newPage(ctx);
        await privacy(page);
        assert.deepEqual(await seen(page), START);
        assert.equal(await page.getAttribute('#activity-status', 'role'), 'status');
        assert.ok((await page.locator('#activity-btn').boundingBox()).height >= 44);
        assert.ok(await noOverflow(page), 'no sideways scroll');
        await shot(page, `privacy-on-${vp.width}`);
        // It comes after "Turn off visit counts", and Tab reaches it.
        assert.ok(await page.evaluate(() => !!(document.getElementById('turn-off').compareDocumentPosition(document.getElementById('activity')) & Node.DOCUMENT_POSITION_FOLLOWING)));
        let there = false;
        await page.focus('#counts-btn');
        for (let i = 0; i < 8 && !there; i++) { await page.keyboard.press('Tab'); there = await page.evaluate(() => document.activeElement.id === 'activity-btn'); }
        assert.ok(there, 'Tab reaches the button');
        await page.keyboard.press('Enter');
        const off = await seen(page);
        assert.match(off.status, OFF);
        assert.equal(off.btn, 'Turn activity tracking back on');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'activity-btn', 'focus stays');
        await axe(page, null, `the privacy page, ${vp.width}`);
        await shot(page, `privacy-off-${vp.width}`);

        // The count: a plain total for the day, nothing about who.
        const day = await until(async () => (await db.collection(`artifacts/${APP}/pageviews_daily`).get()).docs.map((d) => d.data()).find((d) => JSON.stringify(d).includes('activity-off')), 'the daily count');
        assert.ok(!/uid|nickname|displayName/.test(JSON.stringify(day)));

        const ids = vp.width === 390 ? [SIM] : Object.keys(PLAY);   // the full play once; the phone plays one
        const uid = await playAll(page, ids);
        await sleep(1500);
        same(await activity(uid), NONE, 'nothing recorded after the finished lessons');
        await finishedOnHome(page, VIEWS.filter(([v]) => ids.length > 1 || v === 'sims'));
        await sleep(1000);
        same(await activity(uid), NONE, 'nor from Home');

        // Back on: the next lesson records; nothing old appears.
        await privacy(page);
        await page.click('#activity-btn');
        assert.equal((await seen(page)).status, ON);
        await page.reload();
        await page.waitForFunction(() => document.getElementById('activity-box').dataset.ready);
        assert.deepEqual(await seen(page), START, 'as it was');
        await PLAY[SIM](page);
        const now = await until(async () => { const n = await activity(uid); return n.sessions && n.events ? n : null; }, 'a session and events once it is back on');
        assert.equal(now.sessions, 1, 'only the new visit');
        assert.deepEqual(page.errors, []);
        await ctx.close();
    });
}

test('P-08: a child in a class: email instead of the button, the admin switches it off, two browsers record nothing, the teacher sees the finish and the note', { skip, timeout: 420000 }, async () => {
    const CODE = 'POCLASS';
    const email = await teacher('po1_t', 'Ms. Rivera', CODE, 'Period 3', { assignedModules: [LAB], assignedSims: [SIM] });
    // Ana has a save code's sign-in so a second browser is really her.
    await adminAuth.createUser({ uid: 'po1_ana', email: 'po1_ana@example.com', password: PW });
    await D('users/po1_ana').set({ role: 'student', displayName: 'Ana', classroomCode: CODE });
    await D('users/po1_ben').set({ role: 'student', displayName: 'Ben', classroomCode: CODE });
    for (const [u, n] of [['po1_ana', 'Ana'], ['po1_ben', 'Ben']]) await D(`classroom_members/${CODE}_${u}`).set({ uid: u, classroomCode: CODE, nickname: n, joinedAt: new Date(Date.now() - 12 * DAY) });

    // Control: tracking on, the simulation writes a session and events.
    const actx = await context(), ana = await newPage(actx);
    await signInAtHome(ana, 'po1_ana@example.com');
    await PLAY[SIM](ana);
    await until(async () => { const n = await activity('po1_ana'); return n.sessions && n.events; }, 'with tracking on, records are written');
    // Older records of every kind, long enough ago that she would read as Quiet.
    const old = new Date(Date.now() - 11 * DAY);
    await D('users/po1_ana/launches/po1_l1').set({ moduleId: LAB, timestamp: old });
    await D('course_feedback/po1_ana_water-cycle').set({ uid: 'po1_ana', gameName: 'Water Cycle', rating: 4, feedback: 'nice', timestamp: old });
    await D(`users/po1_ana/module_progress/${LAB}`).set({ highestUnlocked: 2, pageCompletion: { 0: true, 1: false }, lastUpdated: old });
    await D('users/po1_ana/game_scores/po1_g1').set({ gameName: 'Privacy & Security', lastUpdated: old });
    await D('users/po1_ana/game_scores/po1_g1/scenario_attempts/1').set({ scenarioId: 'c1', timestamp: old });

    // The parent's view of this browser.
    await privacy(ana);
    assert.deepEqual(await seen(ana), { status: '', btn: '', each: '', email: EMAIL }, 'the email line stands in for the button');
    await axe(ana, null, 'the privacy page, in a class');
    await shot(ana, 'privacy-class-1366');
    await ana.setViewportSize({ width: 390, height: 844 });
    assert.ok(await noOverflow(ana));
    await axe(ana, null, 'the privacy page, in a class, 390');
    await shot(ana, 'privacy-class-390');
    await ana.setViewportSize({ width: 1366, height: 768 });
    await ana.goto('about:blank');   // she is out of the lesson when we act
    await sleep(1500);
    const before = await activity('po1_ana');

    // Insider: preview, typed phrase, delete.
    const ictx = await context({ width: 1366, height: 900 }), ins = await newPage(ictx);
    await ictx.unroute('**/js/auth-core.js');
    await ins.goto(`${base}/insider/?emu=1#/students/po1_ana`);
    await ins.waitForFunction(() => typeof window.__insiderSignIn === 'function', null, { timeout: 20000 });
    await ins.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
    await ins.waitForSelector('#acct-activity-btn', { state: 'attached', timeout: 60000 });
    const openAccount = () => ins.evaluate(() => { document.getElementById('acct-activity').closest('details').open = true; });
    await openAccount();
    await ins.locator('#acct-activity-btn').scrollIntoViewIfNeeded();
    await axe(ins, '#acct-activity', 'the switch in Insider');
    await shot(ins, 'insider-switch', '#acct-activity');
    await ins.click('#acct-activity-btn');
    await ins.waitForSelector('#ao-total');
    const promised = Number((await ins.textContent('#ao-total')).replace(/\D/g, ''));
    assert.equal(promised, total(before), 'the preview counts what is there');
    same(await activity('po1_ana'), before, 'a preview deletes nothing');
    assert.equal(await ins.isDisabled('#ao-go'), true, 'the phrase comes first');
    await shot(ins, 'insider-preview');
    await ins.fill('#ao-phrase', 'DELETE ACTIVITY');
    await ins.click('#ao-go');
    await ins.waitForFunction(() => /^Off/.test((document.getElementById('acct-activity-state') || {}).textContent || ''), null, { timeout: 20000 });
    same(await activity('po1_ana'), NONE, 'all of it deleted');
    assert.equal((await D('users/po1_ana').get()).data().activityOff, true);
    assert.equal((await progress('po1_ana', LAB)).highestUnlocked, 2, 'her place stays');
    assert.ok(await progress('po1_ana', SIM), 'her finished simulation stays');
    if (SHOTS) { await openAccount(); await ins.locator('#acct-activity').scrollIntoViewIfNeeded(); await shot(ins, 'insider-off'); }
    const log = (await db.collection(`artifacts/${APP}/admin_audit`).where('action', '==', 'adminSetActivityOff').get()).docs.map((d) => d.data());
    const real = log.find((l) => (l.details || l).dryRun === false);
    assert.ok(real, 'audited');
    assert.equal((real.details || real).documents, promised, 'the audit row has the same count');
    assert.deepEqual(ins.errors, []);
    await ictx.close();

    // Two browsers, each a different lesson, then the whole lab.
    await playAll(ana, [LAB]);
    const bctx = await context({ width: 390, height: 844 }), second = await newPage(bctx);
    await signInAtHome(second, 'po1_ana@example.com');
    assert.equal(await playAll(second, [SIM, NIVEL]), 'po1_ana');
    await sleep(1500);
    same(await activity('po1_ana'), NONE, 'two browsers, no records');
    await finishedOnHome(second);
    await privacy(second);
    assert.deepEqual(await seen(second), { status: 'Activity tracking is off for this student, on every device.', btn: '', each: '', email: EMAIL });
    assert.deepEqual([...ana.errors, ...second.errors], []);

    // Her teacher.
    const tctx = await context(), t = await newPage(tctx);
    await openStudents(t, email);
    const row = t.locator('#pane-students tr.r', { hasText: 'Ana' });
    const text = (await row.innerText()).replace(/\s+/g, ' ');
    assert.match(text, new RegExp(NOTE));
    assert.doesNotMatch(text, /Quiet|Needs support|Not started/i);
    await axe(t, '#pane-students', 'the student list with the note');
    await shot(t, 'teacher-list');
    await t.click('#pane-students [data-open]:has-text("Ana")');
    await t.waitForFunction((n) => (document.getElementById('drawer') || {}).textContent.includes(n), NOTE);
    const drawer = await t.textContent('#drawer');
    assert.match(drawer, /Finished|Done|Completed/i, 'the finish shows');
    assert.doesNotMatch(drawer, /parent|Quiet|Needs support/i, 'never who asked, never a flag');
    await axe(t, '#drawer', 'the drill-down with the note');
    await shot(t, 'teacher-drilldown');
    assert.deepEqual(t.errors, []);
    await tctx.close();

    // On again from the server: new records, and none of the old ones.
    await admin.setActivityOff({ auth: { uid: 'adm', token: { email: 'learning@allgoodacademy.com', email_verified: true } }, data: { uid: 'po1_ana', off: false } });
    same(await activity('po1_ana'), NONE, 'nothing is restored');
    await PLAY[SIM](second);
    await until(async () => { const n = await activity('po1_ana'); return n.sessions === 1 && n.events; }, 'new records start');
    await actx.close(); await bctx.close();
});

test('P-07 then a class: the choice stands on that browser, and the teacher gets the note', { skip, timeout: 240000 }, async () => {
    const CODE = 'POLATER';
    const email = await teacher('po1_t2', 'Mr. Park', CODE, 'Period 5', { assignedSims: [SIM] });
    const ctx = await context(), page = await newPage(ctx);
    await privacy(page);
    await page.click('#activity-btn');
    assert.match((await seen(page)).status, OFF);
    const uid = await joinPage(page, CODE, 'Leo');
    await playAll(page, [SIM]);
    await sleep(1500);
    same(await activity(uid), NONE, 'still nothing after joining');
    const profile = (await D(`users/${uid}`).get()).data();
    assert.equal(profile.activityOffDevice, true, 'a true/false note for the teacher');
    assert.equal(profile.activityOff, undefined, 'the account flag is the admin\'s alone');
    const tctx = await context(), t = await newPage(tctx);
    await openStudents(t, email);
    const text = (await t.locator('#pane-students tr.r', { hasText: 'Leo' }).innerText()).replace(/\s+/g, ' ');
    assert.match(text, new RegExp(NOTE));
    assert.doesNotMatch(text, /Quiet|Needs support|Not started/i);
    await tctx.close();

    // Still off here, with a way back on; that clears the note.
    await privacy(page);
    const s = await seen(page);
    assert.match(s.status, OFF);
    assert.equal(s.btn, 'Turn activity tracking back on');
    await page.click('#activity-btn');
    await until(async () => !(await D(`users/${uid}`).get()).data().activityOffDevice, 'the note is cleared');
    assert.deepEqual(page.errors, []);
    await ctx.close();
});
