// START A NEW SEMESTER WALK (AA-185, RK1, 2026-12-23), on the real dashboard against the LOCAL
// Firebase emulators, with the page's clock set to January 5, 2027.
//
//   npm run test:restart-kit   (starts the auth + firestore emulators, runs this file)
//
//   1. At 1366x650 and 390x780, a free teacher: What's next first, then the card (one at a time);
//      Start fresh; the file (its rows, accents and formula guard); the old class replaced with
//      its code typed; The Dig assigned and posted to Google Classroom with the new code; the
//      code on screen; a student joins with it.
//   2. At both sizes, a Pro teacher from the class menu: both classes stay, focus skills carried.
//   3. The create fails after the delete: Home, "Make your free class", and she can make one.
//   4. Keep my class: gone for the window on another device, back in August. A failed file, a
//      failed delete and a Pro create that fails each leave everything as it was.
//   5. Free with several classes (Pro ended): no card, and the menu's sheet says what she can do.
//
// teacherDeleteClass is answered by the real handler (functions/admin-users.js) on the emulators.
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. RK1_SHOTS=<dir> saves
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:restart-kit)' : false;
const SHOTS = process.env.RK1_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy', PW = 'rk1-password-1', DAY = 864e5;
// The clock every teacher page runs on: a January morning inside the window, and her fall class.
const NOW = new Date(2027, 0, 5, 9).getTime(), FALL = new Date(2026, 8, 2).getTime();
const D = (p) => db.doc(`artifacts/${APP}/${p}`);

let FAIL_DELETE = false, AFTER_DELETE = null;   // what the stand-in function does next
let srv, base, browser, db, adminAuth, authCore, admin, AXE;

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app');
    const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const app = initializeApp({ projectId: APP }, 'restart-kit-walk');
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

async function context(viewport, now = NOW) {
    const ctx = await browser.newContext({ viewport, acceptDownloads: true, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    if (now) await ctx.clock.setFixedTime(now);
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
            const body = JSON.parse(rq.postData()).data;
            if (FAIL_DELETE && body.dryRun === false) throw Object.assign(new Error('down'), { code: 'internal' });
            const result = await admin.teacherDeleteClass({ auth: { uid: token.uid, token }, data: body });
            if (AFTER_DELETE && body.dryRun === false) await AFTER_DELETE();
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
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}

// A teacher with consent, and her classes: the first is the free one and the one open.
async function teacher(uid, name, classes, plan = null) {
    const email = `${uid}@example.com`;
    await adminAuth.createUser({ uid, email, password: PW, displayName: name, emailVerified: true });
    for (const [i, { code, ...c }] of classes.entries()) await D(`classrooms/${code}`).set({ teacherUid: uid, teacherName: name, createdAt: new Date(FALL + i * DAY), ...c });
    await D(`teacher_free_class/${uid}`).set({ firstClassCode: classes[0].code, createdAt: new Date() });
    await D(`users/${uid}`).set({ role: 'teacher', displayName: name, email, classroomCode: classes[0].code, teacherConsent: { acceptedAt: new Date(), version: 'v1' }, productUpdates: { optedIn: true } });
    if (plan) await D(`teacher_plans/${uid}`).set({ plan: 'pro', proUntil: new Date(NOW + plan * DAY) });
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

const cardText = (page) => page.evaluate(() => { const c = document.getElementById('ns-card'); return c && !c.hidden && c.getClientRects().length ? c.textContent.replace(/\s+/g, ' ').trim() : ''; });
const waitCard = (page, re) => page.waitForFunction((src) => { const c = document.getElementById('ns-card'); return !!c && !c.hidden && new RegExp(src).test(c.textContent.replace(/\s+/g, ' ')); }, re.source, { timeout: 15000 });
const noCard = (page) => page.waitForFunction(() => { const c = document.getElementById('ns-card'); return !c || c.hidden; }, null, { timeout: 8000 });
const sheet = async (page) => (await page.textContent('#rk-sheet')).replace(/\s+/g, ' ');
const step = async (page, title) => { await page.waitForFunction((t) => { const h = document.getElementById('rk-h'); return h && h.textContent === t && document.activeElement === h; }, title, { timeout: 20000 }); if (process.env.RK1_DEBUG) console.log(await sheet(page)); };
const fromMenu = async (page) => { await page.click('#sc-cls-btn'); await page.click('#sc-clsmenu [data-t="restart"]'); await step(page, 'Save your results'); };
const mine = async (uid) => (await db.collection(`artifacts/${APP}/classrooms`).where('teacherUid', '==', uid).get()).docs.map((d) => ({ code: d.id, ...d.data() }));
const actions = async (uid) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => d.data()).filter((e) => e.event === 't_action' && e.meta && e.meta.action === 'restart_kit').map((e) => e.meta.event);
async function acted(uid, want) { let got = []; for (let i = 0; i < 40; i++) { got = await actions(uid); if (want.every((w) => got.includes(w))) return; await new Promise((r) => setTimeout(r, 250)); } assert.fail(`restart_kit ${want} (got ${got})`); }
// Students of a fall class. Each finished Social Intelligence in October, the first with one right
// and one wrong first try, so the file has to reach past this term.
async function kids(code, names) {
    const oct = new Date(2026, 9, 12, 10).getTime();
    for (const [i, name] of names.entries()) {
        const uid = `${code.toLowerCase()}_kid${i}`;
        await D(`users/${uid}`).set({ role: 'student', displayName: name, classroomCode: code, isGuest: true });
        await D(`classroom_members/${code}_${uid}`).set({ uid, classroomCode: code, nickname: name, joinedAt: new Date(oct - DAY) });
        await D(`sessions/${uid}`).set({ uid, role: 'student', isGuest: true, module: 'social-intelligence', gameName: 'Social Intelligence', stream: 'core', classroomCode: code, maxStep: 7, stepsTotal: 7, completed: true, activeMs: 6e5, startedAt: new Date(oct), lastSeenAt: new Date(oct + 9e5) });
        await D(`users/${uid}/module_progress/social-intelligence`).set({ highestUnlocked: 6, lastUpdated: new Date(oct) });
        await D(`users/${uid}/game_scores/social-intelligence`).set({ gameName: 'Social Intelligence', completed: true, percentage: 80, lastUpdated: new Date(oct) });
        if (!i) for (const [k, score] of [[1, 3], [2, 0]]) await D(`events/${uid}_${k}`).set({ uid, role: 'student', module: 'social-intelligence', stream: 'core', event: 'choice', classroomCode: code, meta: { scenarioIndex: k, choiceIndex: 0, score, labVersion: 2 }, ts: new Date(oct + k * 1000), clientTs: oct + k * 1000 });
    }
    return names.map((_, i) => `${code.toLowerCase()}_kid${i}`);
}
const FOCUS = { skills: ['dc.brand.audience'], packs: [], notSure: false };
async function big(page, sel) { const b = await page.locator(sel).first().boundingBox(); assert.ok(b && b.height >= 44 && b.width >= 44, `${sel} is at least 44 px`); }
const noSideScroll = async (page) => { const w = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, (document.querySelector('#rk-sheet .sc-sheet-b') || { scrollWidth: 0, clientWidth: 0 }).scrollWidth - (document.querySelector('#rk-sheet .sc-sheet-b') || { clientWidth: 0 }).clientWidth)); assert.ok(w <= 0, `no sideways scroll (${w})`); };
// Google's window, as the walk sees it (it never reaches Google): what was opened, and whether the
// call ran in the click's own task, which is what keeps the browser from blocking it.
const stubOpen = (page) => page.addInitScript(() => {
    window.__opens = []; let inClick = false;
    window.addEventListener('click', () => { inClick = true; const c = new MessageChannel(); c.port1.onmessage = () => { inClick = false; }; c.port2.postMessage(0); }, true);
    window.open = (url) => { window.__opens.push({ url: String(url), inClick }); return { closed: false, focus() {}, close() {} }; };
});
async function shared(page, sel, code) {
    await page.evaluate(() => { window.__opens = []; });
    await page.click(`${sel} [data-gc="share"]`);
    const o = await page.evaluate(() => window.__opens);
    assert.equal(o.length, 1);
    assert.equal(o[0].inClick, true, 'opened in the same tap');
    const u = new URL(o[0].url), link = new URL(u.searchParams.get('url'));
    assert.equal(u.origin + u.pathname, 'https://classroom.google.com/share');
    assert.deepEqual([link.pathname, link.searchParams.get('c'), link.searchParams.get('go')], ['/join/', code, 'the-dig'], 'the new code');
    assert.match(await page.textContent(`${sel} .sc-gcstat`), /Google Classroom opened in a new window/);
}
async function assignDig(page, code) {
    await page.click('#rk-sheet [data-tid="the-dig"]');
    await page.waitForSelector('#sc-assign[open]');
    await page.click('#sc-assign [data-asdone]');
    await page.waitForSelector('#sc-assign [data-gc="share"]', { timeout: 10000 });
    assert.match(await page.textContent('#sc-assign'), /Also post it in Google Classroom/);
    await shared(page, '#sc-assign', code);
    await page.click('#sc-assign [data-assaved]');
    await page.waitForFunction(() => document.activeElement && document.activeElement.dataset.rk === 'end', null, { timeout: 8000 });
    assert.match(await sheet(page), /The Dig.{0,80}✓ Assigned/);
}

for (const vp of [{ width: 1366, height: 650 }, { width: 390, height: 780 }]) {
    const w = vp.width;
    test(`RK1: Free: save, replace, assign, and a student joins with the new code (${w}x${vp.height})`, { skip, timeout: 180000 }, async () => {
        const uid = `rk1_free_${w}`, OLD = `RKF${w}`;
        const email = await teacher(uid, 'Ms. Free', [{ code: OLD, name: 'Period 3', assignedModules: ['social-intelligence'], focus: FOCUS }]);
        await D(`users/${uid}`).set({ teaching: { [OLD]: { subject: 'ELA', grades: ['6'], gap: 'typing' } } }, { merge: true });
        const uids = await kids(OLD, ['Sofía Núñez', '=1+1', 'Leo']);
        const ctx = await context(vp);
        const page = await ctx.newPage();
        await stubOpen(page);
        const errors = watchErrors(page);
        await signIn(page, email);

        // Everything is finished, so What's next has the place; the new semester card waits.
        await waitCard(page, /What’s next/);
        assert.ok(!/new semester/i.test(await cardText(page)), 'one card at a time');
        await page.click('#ns-card [data-ns="later"]');
        await waitCard(page, /Starting a new semester\?/);
        assert.equal(await page.locator('.ns-card:visible').count(), 1);
        assert.match(await cardText(page), /Save your results, get a fresh class and code, and pick a first lesson\. ?Start fresh ?Keep my class$/);
        await axe(page, '#ns-card', 'the card');
        for (const k of ['rk-start', 'rk-keep']) await big(page, `[data-ns="${k}"]`);
        await noSideScroll(page);
        await shot(page, `${w}-1-card`);

        // 1. The file. No way on until it is down (or she says she doesn't need it).
        await page.click('[data-ns="rk-start"]');
        await step(page, 'Save your results');
        assert.equal(await page.locator('#rk-sheet [data-rk="to2"]').count(), 0);
        await axe(page, '#rk-sheet', 'step 1');
        await shot(page, `${w}-2-save`);
        const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-rk="save"]')]);
        assert.equal(dl.suggestedFilename(), 'allgood-results-period-3-2027-01-05.csv');
        const csv = await readFile(await dl.path(), 'utf8');
        if (SHOTS) await dl.saveAs(join(SHOTS, `${w}-results.csv`));
        assert.equal(csv, '\ufeff' + [['Student', 'Lesson', 'Status', 'Right on the first try'], ["'=1+1", 'Social Intelligence', 'Finished', ''], ['Leo', 'Social Intelligence', 'Finished', ''], ['Sofía Núñez', 'Social Intelligence', 'Finished', '1 of 2']]
            .map((r) => r.map((c) => `"${c}"`).join(',')).join('\r\n') + '\r\n');
        await page.waitForSelector('[data-rk="to2"]');
        assert.match(await sheet(page), /Downloaded: 3 students/);
        assert.equal(await page.evaluate(() => document.activeElement.dataset.rk), 'to2');
        await shot(page, `${w}-3-saved`);

        // 2. What goes, in plain words; nothing until the code is typed.
        await page.click('[data-rk="to2"]');
        await step(page, 'Get a fresh class');
        await page.waitForFunction(() => /3 students on the roster/.test(document.querySelector('.rk-prev').textContent), null, { timeout: 15000 });
        const words = await sheet(page);
        for (const re of [/This replaces Period 3\./, /Its reports will be deleted\./, /Your students keep their own work/, new RegExp(`The old code, ${OLD}, stops working`), /Used Google Classroom\? Your old posts have the old code, so share your lessons again\./, /Pro keeps both classes\./, /Students are never moved/]) assert.match(words, re);
        assert.equal(await page.inputValue('#rk-name'), 'Period 3');
        assert.equal(await page.isDisabled('[data-rk="fresh"]'), true);
        await page.fill('#rk-typed', 'NOPE12');
        assert.equal(await page.isDisabled('[data-rk="fresh"]'), true, 'the wrong code');
        await page.fill('#rk-typed', OLD.toLowerCase());
        await axe(page, '#rk-sheet', 'step 2');
        await noSideScroll(page);
        await shot(page, `${w}-4-replace`);
        await page.click('[data-rk="fresh"]');

        // 3. The new class, with her focus skills and class type, and no students.
        await step(page, 'Pick a first lesson');
        const [cls, ...rest] = await mine(uid);
        assert.equal(rest.length, 0, 'one class');
        assert.notEqual(cls.code, OLD);
        assert.equal(cls.name, 'Period 3');
        assert.deepEqual(cls.focus.skills, FOCUS.skills);
        const me = (await D(`users/${uid}`).get()).data();
        assert.equal(me.teaching[cls.code].subject, 'ELA');
        assert.ok(!me.teaching[cls.code].gap, 'what she wrote to us once is not sent again');
        assert.ok(!me.teaching[OLD]);
        assert.deepEqual([me.restartKit.window, me.restartKit.choice], ['2027-january', 'done']);
        assert.equal((await db.collection(`artifacts/${APP}/classroom_members`).where('classroomCode', '==', cls.code).get()).size, 0);
        for (const k of uids) assert.ok((await D(`users/${k}/game_scores/social-intelligence`).get()).exists, 'students keep their work');
        assert.deepEqual(await page.$$eval('#rk-sheet [data-tid]', (a) => a.map((b) => b.dataset.tid)), ['the-dig', 'start-it', 'professional-brand']);
        await axe(page, '#rk-sheet', 'step 3');
        await shot(page, `${w}-5-lessons`);
        await assignDig(page, cls.code);
        await shot(page, `${w}-6-assigned`);
        assert.deepEqual((await mine(uid))[0].assignedSims, ['the-dig']);
        await page.click('[data-rk="end"]');
        await step(page, 'Get your students in');
        assert.match(await sheet(page), new RegExp(`${cls.code}.*Assigned: The Dig`));
        await shared(page, '#rk-sheet', cls.code);
        await axe(page, '#rk-sheet', 'the end');
        await noSideScroll(page);
        await shot(page, `${w}-7-code`);
        await page.click('[data-rk="wall"]');
        await page.waitForSelector('#wall:not([hidden])');
        assert.equal((await page.textContent('#wall-code')).trim(), cls.code);
        await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'btn-hide-wall');
        await shot(page, `${w}-8-wall`);
        await page.click('#btn-hide-wall');
        await acted(uid, ['show', 'start', 'saved', 'fresh', 'assign', 'wall']);
        await page.goto(`${base}/?v=2#home`);
        await ready(page, cls.code);
        await page.waitForTimeout(1200);
        assert.ok(!/new semester/i.test(await cardText(page)), 'done for this window');
        assert.deepEqual(errors, []);
        await ctx.close();

        const sctx = await context(vp, 0);
        const sp = await sctx.newPage();
        await sp.goto(`${base}/join/?c=${cls.code}`);
        await sp.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
        await sp.waitForTimeout(600);
        const ask = sp.locator('#ask [data-ans="new"]');
        if (await ask.isVisible().catch(() => false)) await ask.click();
        await sp.fill('#nickname', 'Ana');
        await sp.click('#join-btn');
        let joined = [];
        for (let i = 0; i < 60 && !joined.length; i++) {
            await new Promise((r) => setTimeout(r, 250));
            joined = (await db.collection(`artifacts/${APP}/classroom_members`).where('classroomCode', '==', cls.code).get()).docs;
        }
        assert.deepEqual(joined.map((d) => d.data().nickname), ['Ana'], 'on the new roster');
        await sctx.close();
    });

    test(`RK1: Pro: from the class menu, a second class, and the first one stays (${w}x${vp.height})`, { skip, timeout: 120000 }, async () => {
        const uid = `rk1_pro_${w}`, OLD = `RKP${w}`;
        const email = await teacher(uid, 'Mr. Pro', [{ code: OLD, name: 'Period 1', assignedModules: ['social-intelligence'], focus: FOCUS }], 60);
        await kids(OLD, ['Mia']);
        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await signIn(page, email);
        await fromMenu(page);
        await page.click('[data-rk="skip"]');
        await step(page, 'Get a fresh class');
        const words = await sheet(page);
        assert.match(words, /Period 1 stays, with its students and reports\./);
        assert.ok(!/deleted|Type the old class code|Pro keeps|Google Classroom/.test(words), 'nothing goes on Pro');
        assert.equal(await page.inputValue('#rk-name'), 'Period 1 · Spring 2027');
        await axe(page, '#rk-sheet', 'step 2 on Pro');
        await shot(page, `${w}-pro-1-class`);
        await page.uncheck('#rk-carry');
        await page.click('[data-rk="fresh"]');
        await step(page, 'Pick a first lesson');
        const all = await mine(uid);
        assert.deepEqual(all.map((c) => c.name).sort(), ['Period 1', 'Period 1 · Spring 2027']);
        const made = all.find((c) => c.code !== OLD);
        assert.ok(!made.focus, 'she said not to bring them');
        assert.equal((await D(`classroom_members/${OLD}_rkp${w}_kid0`).get()).exists, true);
        assert.equal((await D(`teacher_free_class/${uid}`).get()).data().firstClassCode, OLD);
        await page.click('[data-rk="end"]');
        await step(page, 'Get your students in');
        await page.click('#rk-sheet .sc-sheet-f [data-rk="close"]');
        await page.waitForFunction(() => !document.getElementById('rk-sheet').open);
        await page.click('#sc-cls-btn');
        assert.equal(await page.locator('#sc-clsmenu [data-t="switch"]').count(), 2);
        await page.click(`#sc-clsmenu [data-code="${OLD}"]`);
        await ready(page, OLD);
        assert.deepEqual(await page.evaluate(() => window.agTeacher.students.map((s) => s.name)), ['Mia']);
        await acted(uid, ['menu', 'skip_save', 'fresh']);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

// Her account after the delete: the rules refuse a free teacher a new class while a marker stands,
// so a stray one makes the create fail the way a refused write does.
test('RK1: the create fails after the delete: Home and "Make my free class", never a dead end', { skip, timeout: 120000 }, async () => {
    const uid = 'rk1_fails';
    const email = await teacher(uid, 'Ms. Fails', [{ code: 'RKFAIL', name: 'Period 5', assignedModules: ['social-intelligence'] }]);
    await kids('RKFAIL', ['Max']);
    const ctx = await context({ width: 1366, height: 650 });
    const page = await ctx.newPage();
    await signIn(page, email);
    await fromMenu(page);
    await page.click('[data-rk="skip"]');
    await step(page, 'Get a fresh class');
    await page.fill('#rk-typed', 'RKFAIL');
    await page.waitForFunction(() => !document.querySelector('[data-rk="fresh"]').disabled, null, { timeout: 15000 });
    AFTER_DELETE = () => D(`teacher_free_class/${uid}`).set({ firstClassCode: 'ZZZZZZ' });
    await page.click('[data-rk="fresh"]');
    await page.waitForFunction(() => window.agDash && window.agDash.settled && window.agDash.noClass && document.querySelector('#ns-card:not([hidden])'), null, { timeout: 30000 });
    AFTER_DELETE = null;
    assert.match(await cardText(page), /Make your free class You don’t have a class right now\./);
    assert.equal((await mine(uid)).length, 0);
    await shot(page, 'fails-1-home');
    // The stray marker now names a class of hers that her profile doesn't open (a create cut off
    // between its two writes): Make my free class opens it instead of being refused.
    await D('classrooms/RKHELD').set({ teacherUid: uid, teacherName: 'Ms. Fails', name: '', createdAt: new Date(NOW) });
    await D(`teacher_free_class/${uid}`).set({ firstClassCode: 'RKHELD' });
    await page.click('#sc-mkclass');
    await page.waitForSelector('#screen-setup', { state: 'visible', timeout: 20000 });
    await page.fill('#setup-class-name', 'Period 6');
    await page.click('#btn-create-class');
    await ready(page, 'RKHELD');
    assert.deepEqual((await mine(uid)).map((c) => c.name), ['Period 6']);
    await ctx.close();
});

test('RK1: Keep my class holds for the window on every device, and the card is back in August', { skip, timeout: 120000 }, async () => {
    const uid = 'rk1_keep';
    // Nothing assigned is finished by everyone, so What's next has nothing to say and this card is up.
    const email = await teacher(uid, 'Ms. Keep', [{ code: 'RKKEEP', name: 'Period 2', assignedModules: ['social-intelligence', 'privacy-security'] }]);
    await kids('RKKEEP', ['Ada']);
    const visit = async (now) => { const ctx = await context({ width: 390, height: 780 }, now); const page = await ctx.newPage(); await signIn(page, email); return { ctx, page }; };
    let { ctx, page } = await visit(new Date(2026, 11, 23, 9).getTime());
    await page.waitForTimeout(1500);
    assert.ok(!/new semester/i.test(await cardText(page)), 'not before January 4');
    await ctx.close();
    ({ ctx, page } = await visit(NOW));
    await waitCard(page, /Starting a new semester\?/);
    await page.click('[data-ns="rk-keep"]');
    await noCard(page);
    await acted(uid, ['show', 'keep']);
    assert.deepEqual([(await D(`users/${uid}`).get()).data().restartKit.window, (await mine(uid)).length], ['2027-january', 1]);
    await ctx.close();
    ({ ctx, page } = await visit(new Date(2027, 1, 12, 20).getTime()));
    await page.waitForTimeout(1500);
    assert.ok(!/new semester/i.test(await cardText(page)), 'still hidden, on another device');
    await ctx.close();
    ({ ctx, page } = await visit(new Date(2027, 7, 3, 9).getTime()));
    await waitCard(page, /Starting a new semester\?/);
    await ctx.close();
});

test('RK1: a file, a delete or a Pro create that fails leaves everything as it was', { skip, timeout: 120000 }, async () => {
    const uid = 'rk1_retry';
    const email = await teacher(uid, 'Ms. Retry', [{ code: 'RKRTRY', name: 'Period 7', assignedModules: ['social-intelligence'] }]);
    await kids('RKRTRY', ['Bea']);
    const ctx = await context({ width: 1366, height: 650 });
    const page = await ctx.newPage();
    await signIn(page, email);
    await fromMenu(page);
    await page.evaluate(() => { window.agTeacher.real = window.agTeacher.saveResults; window.agTeacher.saveResults = () => Promise.reject(new Error('offline')); });
    await page.click('[data-rk="save"]');
    await page.waitForSelector('#rk-sheet [role="alert"]');
    assert.match(await sheet(page), /The file did not download, so nothing was saved\./);
    assert.equal(await page.locator('[data-rk="to2"]').count(), 0, 'still no way on');
    await page.evaluate(() => { window.agTeacher.saveResults = window.agTeacher.real; });
    await Promise.all([page.waitForEvent('download'), page.click('[data-rk="save"]')]);
    await page.click('[data-rk="to2"]');
    await step(page, 'Get a fresh class');
    await page.fill('#rk-typed', 'RKRTRY');
    await page.waitForFunction(() => !document.querySelector('[data-rk="fresh"]').disabled, null, { timeout: 15000 });
    FAIL_DELETE = true;
    await page.click('[data-rk="fresh"]');
    await page.waitForSelector('#rk-sheet [role="alert"]', { timeout: 20000 });
    FAIL_DELETE = false;
    assert.match(await sheet(page), /We couldn’t replace the class\./);
    assert.deepEqual((await mine(uid)).map((c) => c.code), ['RKRTRY']);
    assert.equal(await page.inputValue('#rk-typed'), 'RKRTRY', 'what she typed is still there');
    // Escape closes it and focus goes back to the page.
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('rk-sheet').open);
    assert.notEqual(await page.evaluate(() => document.activeElement.tagName), 'BODY');
    // On Pro, a create the rules refuse (her Pro ended in another tab) stays in the sheet.
    await D(`teacher_plans/${uid}`).set({ plan: 'pro', proUntil: new Date(NOW + 60 * DAY) });
    await page.goto(`${base}/?v=3#home`);
    await ready(page);
    await fromMenu(page);
    await page.click('[data-rk="skip"]');
    await step(page, 'Get a fresh class');
    await D(`teacher_plans/${uid}`).delete();
    await page.click('[data-rk="fresh"]');
    await page.waitForSelector('#rk-sheet [role="alert"]', { timeout: 20000 });
    assert.match(await sheet(page), /We couldn’t make the class\. Nothing changed\./);
    assert.deepEqual((await mine(uid)).map((c) => c.code), ['RKRTRY']);
    await ctx.close();
});

test('RK1: Free with two classes from Pro: no card, and the sheet says what she can do', { skip, timeout: 120000 }, async () => {
    const uid = 'rk1_ended';
    const email = await teacher(uid, 'Mr. Ended', [{ code: 'RKEND1', name: 'Period 1', assignedModules: ['social-intelligence', 'privacy-security'] }, { code: 'RKEND2', name: 'Period 2' }], -9);
    await kids('RKEND1', ['Cy']);
    const ctx = await context({ width: 390, height: 780 });
    const page = await ctx.newPage();
    await signIn(page, email);
    await page.waitForTimeout(1500);
    assert.ok(!/new semester/i.test(await cardText(page)));
    await fromMenu(page);
    await page.click('[data-rk="skip"]');
    await step(page, 'Get a fresh class');
    assert.match(await sheet(page), /Free has one class at a time, and you have 2 from when you had Pro\./);
    assert.equal(await page.locator('[data-rk="fresh"]').count(), 0);
    await page.click('[data-rk="pro"]');
    await page.waitForSelector('#pro-panel:not([hidden])');
    await ctx.close();
});
