// VIDEO WALK (AA-129, WA1, 2026-12-19): Watch + Answer videos, walked the way students and a
// teacher use them, in headless Chromium against the LOCAL Firebase emulators.
//
//   npm run test:video-walk   (starts the auth + firestore emulators, runs this file)
//
// 1. A student with no class opens Episode 2: the start card offers Just watch and Watch + think.
//    Watch + think: they answer stop 1 (the class box waits: "Your class's answers will show
//    here."), skip stop 2, answer the rest and finish. No text field anywhere, ever. Their
//    module_progress and events hold option ids only.
// 2. A teacher assigns Episode 2 through the dashboard's Assign sheet with "Answer to finish". A
//    student in the class gets the Answer-to-finish start card, cannot drag or key past stop 1,
//    answers all 5 (lock in → the right answer, the why and the class's bars, seeded to 5+), and
//    finishes. Mission Control's video report shows them finished, the per-stop bars (with the
//    seeded classmates) and each stop's "Talk about it tomorrow".
// 3. Episode 1 assigned as "Just watch": no stops open, no pins show, and it finishes at 95%.
// 4. Present to class (?clase=1) as the teacher: full screen, big controls, the question goes up
//    big, Show the answer on a check, Continue the video. Nothing is written for a student: no
//    progress, no tally, no student-stream event; only the teacher-stream video_present.
// 5. The player: keys (K, arrows, M, C), the speed menu, captions on by default and remembered
//    across a reload, 44 px targets and no sideways scroll, at 1366×768 and 390×844.
// 6. AA-197: the teacher's Class tab comes up even when the database can't be reached at first,
//    or the sign-in check is slow; closing the Assign sheet while it saves breaks nothing.
// axe (WCAG 2.0–2.2 A/AA) finds nothing on the video page (player, start card, stop card, the
// transcript) or the dashboard's Videos tab, at 1366 and 390 px.
//
// To keep the walk short the video plays at 8× (the page counts a second as watched only when
// playback reaches it by playing, so it is never seeked through). auth-core.js is served pointed
// at the emulators; only this server, the Firebase SDK and the emulators are reachable. Skips (does
// not fail) without Playwright or FIRESTORE_EMULATOR_HOST. VIDEO_SHOTS=<dir> saves screenshots
// (docs/pr-assets/wa1/ in the PR).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { readFileSync, existsSync, createReadStream } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// AA-140: a fresh device is asked "Have you used Allgood Academy before?" before the class
// code box; these walks are new students, so they answer "No, I'm new".
const answerNew = async (p) => {
    const btn = p.locator('#ask [data-ans="new"]');
    try { await btn.waitFor({ state: 'visible', timeout: 5000 }); } catch { return; }
    await btn.click();
};

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:video-walk)' : false;
const SHOTS = process.env.VIDEO_SHOTS || '';
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();
const AXE = AXE_PATH && existsSync(AXE_PATH) ? readFileSync(AXE_PATH, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'VIDWA1';
// Test identities: obviously test names, example.com email (AA-129 prompt).
const TEACHER = { uid: 'wa1_teacher', email: 'uat-test-2026-12-19-teacher@example.com', password: 'wa1-password-1', name: 'UAT Test Teacher' };
const REG = JSON.parse(readFileSync(join(ROOT, 'data/modules-registry.json'), 'utf8')).modules;
const EP1 = REG.find((m) => m.id === 'wybdt-ep1');
const EP2 = REG.find((m) => m.id === 'wybdt-ep2');
const WATCH = (m) => JSON.parse(readFileSync(join(ROOT, m.url, 'watch.json'), 'utf8'));
const W2 = WATCH(EP2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RATE = 8;
// Five classmates who already answered Episode 2 (so the class bars and Mission Control have data).
const CLASSMATES = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ uid: `wa1_seed_${k}`, name: `UAT Test Student ${k.toUpperCase()}` }));

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'video-walk');
    db = getFirestore(getApp('video-walk'));
    adminAuth = getAuth(getApp('video-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/, 'auth-core.js still has `const auth = getAuth(app);` to hook');
    // A static server with byte ranges, as Firebase Hosting serves the mp4 (seeking needs them).
    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p === '/') p = '/dashboard/index.html';   // firebase.json's rewrite
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const type = TYPES[extname(file)] || 'application/octet-stream';
            const range = req.headers.range;
            if (range && extname(file) === '.mp4') {
                const size = (await stat(file)).size;
                const m = /bytes=(\d*)-(\d*)/.exec(range);
                const start = m[1] ? Number(m[1]) : 0;
                const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
                res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
                createReadStream(file, { start, end }).pipe(res);
                return;
            }
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'content-length': body.length });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, teacherConsent: { acceptedAt: Date.now() }, isTest: true });
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, createdAt: new Date() });
    // The classmates: members of the class with Episode 2 finished, and the class tally they made.
    const pick = (s, i) => (s.kind === 'check' ? (i < 3 ? s.answer : [s.options.find((o) => !s.answer.includes(o.id)).id]) : Array.from({ length: s.choose }, (_, j) => s.options[(i + j) % s.options.length].id));
    const counts = {};
    for (const [i, c] of CLASSMATES.entries()) {
        await db.doc(`artifacts/${APP}/users/${c.uid}`).set({ role: 'student', displayName: c.name, nickname: c.name, classroomCode: CODE, isTest: true });
        await db.doc(`artifacts/${APP}/classroom_members/${CODE}_${c.uid}`).set({ classroomCode: CODE, uid: c.uid, joinedAt: new Date() });
        const answers = Object.fromEntries(W2.stops.map((s) => [s.id, pick(s, i)]));
        await db.doc(`artifacts/${APP}/users/${c.uid}/module_progress/${EP2.id}`).set({ video: true, pct: 100, mode: 'answer', answers, skipped: {}, stopsAnswered: W2.stops.length, completed: true, tallied: Object.fromEntries(W2.stops.map((s) => [s.id, true])), lastUpdated: new Date() });
        for (const s of W2.stops) for (const id of answers[s.id]) { counts[s.id] = counts[s.id] || {}; counts[s.id][id] = (counts[s.id][id] || 0) + 1; }
    }
    for (const s of W2.stops) await db.doc(`artifacts/${APP}/classrooms/${CODE}/video_tallies/${EP2.id}_${s.id}`).set({ video: EP2.id, stop: s.id, n: CLASSMATES.length, counts: counts[s.id], updatedAt: new Date() });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(width = 1366, height = 768) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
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
        if (/Failed to load resource: net::ERR_FAILED/.test(t)) return;
        errors.push(`console.error: ${t}`);
    });
    return errors;
}
const shot = async (page, name, opts = {}) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), ...opts }); };
async function axe(page, label, include = null) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running'), null, { timeout: 5000 }).catch(() => {});
    const v = await page.evaluate(async (inc) => (await window.axe.run(inc ? { include: [[inc]] } : document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations
        .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), include);
    assert.deepEqual(v, [], `axe on ${label}`);
}
async function until(fn, ok, what, ms = 10000) {
    const t0 = Date.now();
    let last;
    while (Date.now() - t0 < ms) {
        last = await fn();
        if (ok(last)) return last;
        await sleep(200);
    }
    assert.fail(`${what} (within ${ms} ms). Last state: ${JSON.stringify(last)}`);
}
async function eventsFor(uid, module, want = () => true, ms = 15000) {
    const t0 = Date.now();
    let ev = [];
    while (Date.now() - t0 < ms) {
        const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get();
        ev = snap.docs.map((d) => d.data()).filter((e) => !module || e.module === module).sort((a, b) => (a.clientTs || 0) - (b.clientTs || 0));
        if (want(ev)) return ev;
        await sleep(500);
    }
    return ev;
}
const progressOf = async (uid, id) => { const s = await db.doc(`artifacts/${APP}/users/${uid}/module_progress/${id}`).get(); return s.exists ? s.data() : null; };
const noTextFields = (page) => page.evaluate(() => [...document.querySelectorAll('textarea, [contenteditable="true"], input:not([type="range"]):not([type="hidden"])')].map((x) => x.outerHTML.slice(0, 80)));

async function joinClass(ctx, nickname) {
    const join = await ctx.newPage();
    const errors = watchErrors(join);
    await join.goto(`${base}/join/?c=${CODE}`);
    await join.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await answerNew(join);
    await join.fill('#nickname', nickname);
    await join.click('#join-btn');
    await join.waitForFunction(() => !document.getElementById('step-joined').hidden, null, { timeout: 15000 });
    const uid = await join.evaluate(() => window.AuthCore.auth.currentUser.uid);
    await join.close();
    return { uid, errors };
}
async function openVideo(page, m, q = '') {
    await page.goto(`${base}${m.url}${q}`);
    await page.waitForFunction(() => document.getElementById('wa').dataset.ready === '1', null, { timeout: 20000 });
    await page.waitForFunction(() => window.__wa.player.cardOpen && document.querySelector('.vp-card .wa-start'), null, { timeout: 10000 });
}
const card = (page) => page.evaluate(() => {
    const S = window.__wa;
    const c = document.querySelector('.vp-layer:not([hidden]) .vp-card');
    if (!S.player.cardOpen || !c) return null;
    const kick = (c.querySelector('.wa-kick') || {}).textContent || '';
    if (c.querySelector('.wa-start')) return { kind: 'start', kick };
    if (c.querySelector('[data-wa="lock"]')) return { kind: 'stop', id: S.openStop && S.openStop.id, kick };
    if (S.playMode === 'present' && S.openStop && c.querySelector('[data-wa="cont"]')) return { kind: 'present', id: S.openStop.id, kick };
    if (c.querySelector('[data-wa="cont"]')) return { kind: 'locked', id: S.openStop && S.openStop.id, kick };
    if (/^Done/.test(kick)) return { kind: 'end', kick };
    return { kind: 'other', kick };
});
// Waits for the next card: a stop that is not `prev`, or the end card.
const nextCard = (page, prev, ms = 120000) => until(() => card(page), (c) => c && (c.kind === 'end' || ((c.kind === 'stop' || c.kind === 'present') && c.id !== prev)), `the next card after ${prev || 'the start'}`, ms);
const speedUp = (page) => page.evaluate((r) => { window.__wa.player.video.playbackRate = r; }, RATE);
async function lock(page, s, ids) {
    for (const id of ids) await page.click(`.vp-card .wa-opt[data-oid="${id}"]`);
    await page.click('.vp-card [data-wa="lock"]');
    await page.waitForSelector('.vp-card [data-wa="cont"]', { timeout: 5000 });
    await page.waitForFunction(() => { const b = document.querySelector('.vp-card .wa-clsb'); return b && !b.querySelector('.wa-wait:only-child') || (b && !/Loading/.test(b.textContent)); }, null, { timeout: 10000 });
}
async function cont(page) {
    await page.click('.vp-card [data-wa="cont"]');
    await page.waitForFunction(() => !window.__wa.player.cardOpen || document.querySelector('.vp-card .wa-kick') && /^Done/.test(document.querySelector('.vp-card .wa-kick').textContent), null, { timeout: 5000 });
    await speedUp(page);
}

test('1: a student with no class watches Episode 2 with Watch + think: answers stop 1, skips stop 2, finishes', { skip, timeout: 300000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await openVideo(page, EP2);
    const start = await card(page);
    assert.equal(start.kind, 'start');
    assert.deepEqual(await page.$$eval('.vp-card .wa-start [data-wa]', (bs) => bs.map((b) => b.textContent)), ['Just watch', 'Watch + think']);
    await shot(page, 'start-card-1366');
    await axe(page, 'the start card at 1366');
    assert.deepEqual(await noTextFields(page), [], 'no text field on the page');
    await page.click('.vp-card [data-wa="think"]');
    const uid = await page.evaluate(() => window.__wa.uid);
    assert.ok(uid, 'an anonymous session');
    await speedUp(page);
    let prev = null;
    for (let k = 0; k < W2.stops.length; k++) {
        const s = W2.stops[k];
        const c = await nextCard(page, prev);
        assert.equal(c.kind, 'stop', `stop ${k + 1} opens`);
        assert.equal(c.id, s.id);
        assert.ok(await page.locator('.vp-card [data-wa="skip"]').count(), 'Watch + think: every stop has Skip');
        await until(() => page.evaluate(() => !!document.activeElement && document.activeElement.classList.contains('wa-opt')), Boolean, 'focus moves into the stop card', 3000);
        assert.equal(await page.$eval('.vp-card', (x) => x.getAttribute('aria-modal')), 'true');
        assert.deepEqual(await noTextFields(page), [], 'no text field on a stop card');
        if (k === 0) {
            await shot(page, 'stop-card-before-1366');
            await axe(page, 'a stop card at 1366');
            await lock(page, s, [s.options[1].id]);
            const box = await page.$eval('.vp-card .wa-clsb', (b) => b.textContent);
            assert.match(box, /Your class's answers will show here\./, 'no class: the class box waits');
            await cont(page);
            await until(() => page.evaluate(() => !!document.activeElement && document.activeElement.classList.contains('vp-play')), Boolean, 'Continue returns focus to the player', 3000);
        } else if (k === 1) {
            await page.click('.vp-card [data-wa="skip"]');
            await page.waitForFunction(() => !window.__wa.player.cardOpen, null, { timeout: 5000 });
            await speedUp(page);
        } else {
            await lock(page, s, s.answer || s.options.slice(0, s.choose).map((o) => o.id));
            await cont(page);
        }
        prev = s.id;
    }
    const end = await nextCard(page, prev);
    assert.equal(end.kind, 'end');
    assert.match(await page.$eval('.vp-card', (x) => x.textContent), /You answered 4 of 5 stops/);
    const p = await until(() => progressOf(uid, EP2.id), (x) => x && x.completed === true, 'the progress document says finished', 15000);
    assert.equal(p.mode, 'think');
    assert.deepEqual(p.answers[W2.stops[0].id], [W2.stops[0].options[1].id]);
    assert.equal(p.skipped[W2.stops[1].id], true);
    for (const a of Object.values(p.answers)) assert.ok(a.every((x) => /^[a-z0-9-]+$/.test(x)), 'answers are option ids only');
    const ev = await eventsFor(uid, EP2.id, (e) => e.some((x) => x.event === 'video_complete'));
    const names = ev.map((e) => e.event);
    assert.ok(ev.some((e) => e.event === 'video_start' && e.meta.mode === 'think'));
    assert.ok(ev.some((e) => e.event === 'video_stop_answer' && e.meta.stop === W2.stops[0].id && Array.isArray(e.meta.choices)));
    assert.ok(ev.some((e) => e.event === 'video_stop_skip' && e.meta.stop === W2.stops[1].id));
    assert.deepEqual(ev.filter((e) => e.event === 'video_progress').map((e) => e.meta.pct).sort((a, b) => a - b), [25, 50, 75, 95], 'each quarter once');
    assert.ok(ev.some((e) => e.event === 'video_complete' && e.meta.mode === 'think' && e.meta.stopsAnswered === 4), names.join(' '));
    assert.ok(names.includes('module_complete'));
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

// The teacher, signed in, on the dashboard.
async function teacherPage() {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    return { ctx, page, errors };
}
async function assignVideo(t, m, use) {
    await t.goto(`${base}/#videos`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 20000 });
    await t.waitForSelector(`#sc-videos-rows [data-id="${m.id}"]`, { state: 'visible', timeout: 15000 });
    await t.click(`#sc-videos-rows [data-id="${m.id}"]`);
    const btn = t.locator(`#sc-detail [data-t="assign"][data-tid="${m.id}"]`);
    await btn.waitFor({ state: 'visible', timeout: 15000 });
    await btn.click();
    await t.waitForSelector('#sc-assign[open] [data-asuse]', { timeout: 5000 });
    assert.equal(await t.$eval('#sc-assign [data-asuse][aria-pressed="true"]', (b) => b.dataset.asuse), 'answer', 'Answer to finish is the default');
    await t.click(`#sc-assign [data-asuse="${use}"]`);
    assert.equal(await t.$eval(`#sc-assign [data-asuse="${use}"]`, (b) => b.getAttribute('aria-pressed')), 'true');
    if (use === 'answer') await shot(t, 'assign-sheet-1366');
    await t.click('#sc-assign [data-asdone]');
    await until(async () => (await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data() || {}, (d) => (d.assignedSims || []).includes(m.id) && d.assignedMode && d.assignedMode[m.id] === use, `the class stores ${m.id} with mode ${use}`, 15000);
    await t.keyboard.press('Escape');
}

test('2: Answer to finish: no dragging past a stop, all 5 answered, Mission Control shows it with the class bars', { skip, timeout: 360000 }, async () => {
    const T = await teacherPage();
    await assignVideo(T.page, EP2, 'answer');

    const ctx = await context();
    const { uid, errors: jErr } = await joinClass(ctx, 'UAT Test Student Walk');
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await openVideo(page, EP2);
    assert.match((await card(page)).kick, /From your teacher · answer to finish/);
    await page.click('.vp-card [data-wa="answer"]');
    await page.waitForFunction(() => !window.__wa.player.cardOpen, null, { timeout: 5000 });
    // The gate: End on the scrubber, a drag to the far right, and a chapter past stop 1 all stop short of it.
    await page.evaluate(() => window.__wa.player.pause());
    const s1 = W2.stops[0];
    await page.focus('.vp-scrub');
    await page.keyboard.press('End');
    assert.ok(await page.evaluate(() => window.__wa.player.time) <= s1.t, 'End on the scrubber stops at stop 1');
    const box = await page.locator('.vp-scrub').boundingBox();
    await page.mouse.move(box.x + 5, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    assert.ok(await page.evaluate(() => window.__wa.player.time) <= s1.t, 'a drag cannot pass stop 1');
    assert.equal(await page.evaluate(() => !document.querySelector('.vp-lock').hidden), true, 'the lock mark shows where the gate is');
    await page.evaluate(() => { window.__wa.player.seek(0); window.__wa.player.play(); });
    await speedUp(page);
    let prev = null;
    for (let k = 0; k < W2.stops.length; k++) {
        const s = W2.stops[k];
        const c = await nextCard(page, prev);
        assert.equal(c.id, s.id, `stop ${k + 1}`);
        assert.equal(await page.locator('.vp-card [data-wa="skip"]').count(), 0, 'Answer to finish: no Skip');
        const ids = s.kind === 'check' ? s.answer : s.options.slice(0, s.choose).map((o) => o.id);
        if (k === 1) {
            await shot(page, 'stop-card-check-before-1366');
            await lock(page, s, ids);
            // A check: the right answer marked, the why, and the class's bars (5 seeded + this student).
            assert.match(await page.$eval('.vp-card .wa-verdict', (x) => x.textContent), /You got it\./);
            assert.ok(await page.locator('.vp-card .wa-opt.right').count() >= 1);
            assert.equal(await page.$eval('.vp-card .wa-why', (x) => x.textContent), s.why);
            await page.waitForSelector('.vp-card .wa-bar', { timeout: 10000 });
            assert.equal(await page.locator('.vp-card .wa-bar').count(), s.options.length);
            assert.match(await page.$eval('.vp-card .wa-clsb', (x) => x.textContent), /6 answers so far\. No names, just counts\./);
            await shot(page, 'stop-card-after-1366');
            await axe(page, 'a stop card after lock-in at 1366');
            await page.setViewportSize({ width: 390, height: 844 });
            await sleep(300);
            await shot(page, 'stop-card-after-390');
            await axe(page, 'a stop card after lock-in at 390');
            await page.setViewportSize({ width: 1366, height: 768 });
        } else {
            await lock(page, s, ids);
        }
        await cont(page);
        prev = s.id;
    }
    const end = await nextCard(page, prev);
    assert.equal(end.kind, 'end');
    assert.match(await page.$eval('.vp-card', (x) => x.textContent), /Your answers went to your teacher\./);
    const p = await until(() => progressOf(uid, EP2.id), (x) => x && x.completed === true, 'finished', 15000);
    assert.equal(p.stopsAnswered, 5);
    assert.equal(p.mode, 'answer');
    const tally = (await db.doc(`artifacts/${APP}/classrooms/${CODE}/video_tallies/${EP2.id}_${W2.stops[1].id}`).get()).data();
    assert.equal(tally.n, 6, 'one more answer in the class tally');
    assert.deepEqual(errors, [], 'no console errors on the video page');
    assert.deepEqual(jErr, [], 'no console errors on /join/');

    // Mission Control: the video report.
    const t = T.page;
    await t.goto(`${base}/#class`);
    await t.reload();   // a hash change alone keeps the roster read before the student joined
    await t.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 20000 }).catch(async (e) => {
        // Stuck once in CI (2026-12-24) with nothing in the log to say why: report the page's state.
        const at = await t.evaluate(() => ({ url: location.pathname + location.hash, signedIn: !!(window.AuthCore && window.AuthCore.auth.currentUser), role: window.agDash && window.agDash.profile.role, showcase: !!window.agShowcase, teacher: !!window.agTeacher, ready: !!(window.agTeacher && window.agTeacher.ready), mounted: !!document.getElementById('btn-assign-several') }));
        throw new Error(`Mission Control's Class tab never showed: ${JSON.stringify(at)}; console: ${JSON.stringify(T.errors)}; ${e.message}`);
    });
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 20000 });
    await t.evaluate((id) => window.agTeacher.openReport(id), EP2.id);
    await t.waitForSelector('#pane-reports .eblank .eo', { timeout: 20000 });
    const rep = await t.$eval('#pane-reports', (x) => x.textContent.replace(/\s+/g, ' '));
    assert.match(rep, /6 of 6 finished/, rep.slice(0, 400));
    assert.match(rep, /How the class answered/);
    assert.equal(await t.locator('#pane-reports .eblank').count(), W2.stops.length, 'one block per stop');
    assert.equal(await t.locator('#pane-reports .talk').count(), W2.stops.filter((s) => s.talk).length, 'each stop\'s Talk about it tomorrow');
    assert.match(rep, /Talk about it tomorrow:/);
    // The check at stop 2: 3 seeded right + this student = 4 of 6, 67%.
    assert.match(rep, /6 answers · 67% picked the right answer/);
    assert.match(rep, /UAT Test Student Walk/);
    await t.evaluate(() => document.getElementById('pane-reports').scrollIntoView());
    await shot(t, 'mc-video-report-1366', { fullPage: true });
    await axe(t, 'Mission Control\'s video report', '#pane-reports');
    assert.deepEqual(T.errors, [], 'no console errors for the teacher');
    await T.ctx.close();
    await ctx.close();
});

test('3: Episode 1 assigned as Just watch: no stops, finished at 95%', { skip, timeout: 300000 }, async () => {
    const T = await teacherPage();
    await assignVideo(T.page, EP1, 'watch');
    await T.ctx.close();
    const ctx = await context();
    const { uid } = await joinClass(ctx, 'UAT Test Student Watch');
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await openVideo(page, EP1);
    assert.match((await card(page)).kick, /From your teacher · just watch/);
    await page.click('.vp-card [data-wa="watch"]');
    await speedUp(page);
    assert.equal(await page.locator('.vp-pin:not([hidden])').count(), 0, 'no stop pins in Just watch');
    const d = await page.evaluate(() => window.__wa.player.duration);
    // Finished at 95%: before the video's end.
    const at = await until(() => page.evaluate(() => (window.__wa.finished ? window.__wa.player.time : null)), (x) => x != null, 'finished', 120000);
    assert.ok(at >= d * 0.95 - 0.5, `finished at ${at} of ${d}`);
    assert.equal(await page.evaluate(() => !!window.__wa.openStop), false, 'no stop ever opened');
    const p = await until(() => progressOf(uid, EP1.id), (x) => x && x.completed === true, 'finished saved', 15000);
    assert.equal(p.mode, 'watch');
    const ev = await eventsFor(uid, EP1.id, (e) => e.some((x) => x.event === 'video_complete'));
    assert.ok(ev.some((e) => e.event === 'video_complete' && e.meta.mode === 'watch'));
    assert.ok(!ev.some((e) => e.event === 'video_stop_answer' || e.event === 'video_stop_skip'));
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

test('4: Present to class: full screen, Show the answer, nothing written for students', { skip, timeout: 300000 }, async () => {
    const since = Date.now();
    const tally0 = (await db.doc(`artifacts/${APP}/classrooms/${CODE}/video_tallies/${EP2.id}_${W2.stops[1].id}`).get()).data().n;
    const T = await teacherPage();
    const t = T.page;
    // The dashboard's Present to class opens ?clase=1.
    await t.goto(`${base}/#videos`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 20000 });
    await t.click(`#sc-videos-rows [data-id="${EP2.id}"]`);
    const pres = t.locator('#sc-detail a.sc-btn', { hasText: 'Present to class' });
    await pres.waitFor({ state: 'visible', timeout: 10000 });
    assert.equal(await pres.getAttribute('href'), `${EP2.url}?clase=1`);
    await openVideo(t, EP2, '?clase=1');
    assert.match((await card(t)).kick, /Present to class/);
    await t.click('.vp-card [data-wa="present"]');
    await until(() => t.evaluate(() => document.fullscreenElement === document.querySelector('.vp')), Boolean, 'full screen', 5000);
    assert.ok(await t.evaluate(() => document.documentElement.classList.contains('wa-presenting')), 'big controls');
    await speedUp(t);
    let prev = null;
    for (let k = 0; k < W2.stops.length; k++) {
        const s = W2.stops[k];
        const c = await nextCard(t, prev);
        assert.equal(c.kind, 'present', `stop ${k + 1} goes up for the room`);
        assert.equal(await t.locator('.vp-card button.wa-opt').count(), 0, 'nothing to tap: the room answers out loud');
        if (s.kind === 'check') {
            await t.click('.vp-card [data-wa="show"]');
            await t.waitForSelector('.vp-card .wa-opt.right', { timeout: 5000 });
            assert.equal(await t.$eval('.vp-card .wa-why', (x) => x.textContent), s.why);
            if (k === 1) { await shot(t, 'present-mode-1366'); await axe(t, 'Present to class with the answer shown'); }
        }
        await t.click('.vp-card [data-wa="cont"]');
        await speedUp(t);
        prev = s.id;
    }
    const end = await nextCard(t, prev);
    assert.equal(end.kind, 'end');
    // Nothing for a student: no progress, no tally change, no student-stream video event.
    assert.equal(await progressOf(TEACHER.uid, EP2.id), null, 'no progress document');
    assert.equal((await db.doc(`artifacts/${APP}/classrooms/${CODE}/video_tallies/${EP2.id}_${W2.stops[1].id}`).get()).data().n, tally0, 'the class tally is unchanged');
    const ev = (await eventsFor(TEACHER.uid, null, (e) => e.some((x) => x.event === 'video_present' && (x.clientTs || 0) >= since))).filter((e) => (e.clientTs || 0) >= since);
    assert.ok(ev.some((e) => e.event === 'video_present' && e.stream === 'teacher'), 'one teacher-stream video_present');
    assert.equal(ev.filter((e) => e.event === 'video_present').length, 1);
    assert.ok(!ev.some((e) => e.stream === 'video'), 'no student-stream video event');
    assert.deepEqual(T.errors, [], 'no console errors');
    await T.ctx.close();
});

test('5: the player: keys, speed, captions remembered, 44 px targets, axe at 1366 and 390; the Videos tab', { skip, timeout: 240000 }, async () => {
    for (const [w, h] of [[1366, 768], [390, 844]]) {
        const ctx = await context(w, h);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        // The dashboard's Videos tab: one row per series.
        await page.goto(`${base}/#videos`);
        await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
        await page.waitForSelector(`#sc-videos-rows [data-id="${EP1.id}"]`, { state: 'visible', timeout: 15000 });
        assert.match(await page.$eval('#sc-videos-rows', (x) => x.textContent), /Why Your Brain Does That/);
        assert.equal(await page.locator('#sc-videos-rows .sc-card').count(), 2);
        await shot(page, `videos-tab-${w}`);
        await axe(page, `the Videos tab at ${w}`);

        await openVideo(page, EP1);
        await page.click('.vp-card [data-wa="watch"]');
        await page.waitForFunction(() => !window.__wa.player.cardOpen, null, { timeout: 5000 });
        // Captions are on by default.
        assert.equal(await page.$eval('[data-vp="cc"]', (b) => b.getAttribute('aria-pressed')), 'true', 'captions on by default');
        await until(() => page.evaluate(() => { const c = document.querySelector('.vp-cap'); return c && !c.hidden && c.textContent; }), Boolean, 'a caption shows', 15000);
        // Keys on the player.
        await page.focus('.vp-play');
        await page.keyboard.press('k');
        await until(() => page.evaluate(() => window.__wa.player.paused), Boolean, 'K pauses');
        const t0 = await page.evaluate(() => window.__wa.player.time);
        await page.focus('.vp-scrub');
        await page.keyboard.press('ArrowRight');
        await until(() => page.evaluate(() => window.__wa.player.time), (x) => Math.abs(x - (t0 + 5)) < 1.5, 'the right arrow on the scrubber moves on');
        await page.focus('.vp-play');
        await page.keyboard.press('m');
        assert.equal(await page.$eval('[data-vp="mute"]', (b) => b.getAttribute('aria-pressed')), 'true', 'M mutes');
        await page.keyboard.press('m');
        await page.keyboard.press('c');
        assert.equal(await page.$eval('[data-vp="cc"]', (b) => b.getAttribute('aria-pressed')), 'false', 'C turns captions off');
        await page.click('[data-vp="speed"]');
        await page.click('[data-rate="1.5"]');
        assert.equal(await page.evaluate(() => window.__wa.player.video.playbackRate), 1.5);
        assert.equal(await page.evaluate(() => document.activeElement.dataset.vp), 'speed', 'focus returns to the speed button');
        // 44 px targets and no sideways scroll.
        const small = await page.$$eval('.vp-bar button, .vp-bar [role="slider"], .vp-bar input', (els) => els.filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { c: e.className || e.dataset.vp, w: Math.round(r.width), h: Math.round(r.height) }; }).filter((r) => r.h < 44 || (r.w < 44 && !/range|scrub/.test(r.c))));
        assert.deepEqual(small, [], `every control is a 44 px target at ${w}`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `no sideways scroll at ${w}`);
        await axe(page, `the player at ${w}`);
        // The transcript.
        await page.click('a[href="#transcript"]');
        assert.ok(await page.locator('#transcript h3').count() >= 3, 'the transcript has a heading per chapter');
        await axe(page, `the transcript at ${w}`, '#transcript');
        // Remembered: captions stay off after a reload.
        await page.reload();
        await page.waitForFunction(() => document.getElementById('wa').dataset.ready === '1', null, { timeout: 20000 });
        assert.equal(await page.$eval('[data-vp="cc"]', (b) => b.getAttribute('aria-pressed')), 'false', 'the captions choice is remembered');
        await page.evaluate(() => localStorage.removeItem('ag_video_cc'));
        assert.deepEqual(errors, [], `no console errors at ${w}`);
        await ctx.close();
    }
});

// AA-197: this walk stuck in CI waiting for the Class tab (2026-12-24). Both of these leave a page
// in that state on the old code: the teacher's profile, read once, refused after one dropped
// connection; and a new anonymous student made over her sign-in when checking it took over 8 seconds.
for (const [what, fault] of [
    ['the database can\'t be reached at first', async (page) => {
        // Every call is dropped until the profile read has failed, whichever call goes first.
        let back = false;
        await page.route((u) => u.host === EMU && u.pathname.includes('Listen'), (r) => (back ? r.continue() : r.abort('connectionreset')));
        return () => page.waitForEvent('console', { predicate: (m) => m.text().includes('[Dashboard] profile'), timeout: 20000 }).then(() => { back = true; });
    }],
    ['the sign-in check takes over 8 seconds', async (page) => {
        let slow = 0;
        await page.route(/accounts:lookup/, async (r) => { if (!slow++) await sleep(9500); await r.continue(); });
        return () => page.waitForEvent('console', { predicate: (m) => m.text().includes('auth state did not resolve in time'), timeout: 20000 });
    }],
]) {
    test(`6: the Class tab still comes up when ${what}`, { skip, timeout: 120000 }, async () => {
        const T = await teacherPage();
        const t = T.page;
        // Away from the site first, so the fault meets the new page and not the old one's calls.
        await t.goto('about:blank');
        const happened = (await fault(t))();
        await t.goto(`${base}/#class`);
        await happened;
        await t.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 20000 });
        assert.equal(await t.evaluate(() => window.AuthCore.auth.currentUser.uid), TEACHER.uid);
        await T.ctx.close();
    });
}

test('6: closing the Assign sheet while it saves: no error, and she is told it worked', { skip, timeout: 120000 }, async () => {
    const T = await teacherPage();
    const t = T.page;
    await t.goto(`${base}/#videos`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 20000 });
    await t.click(`#sc-videos-rows [data-id="${EP1.id}"]`);
    await t.click(`#sc-detail [data-t="assign"][data-tid="${EP1.id}"]`);
    await t.waitForSelector('#sc-assign[open] [data-asdone]', { timeout: 5000 });
    await t.route((u) => u.host === EMU, async (r) => { await sleep(1000); await r.continue(); });
    await t.click('#sc-assign [data-asdone]');
    await t.keyboard.press('Escape');
    assert.equal(await t.locator('#sc-assign[open]').count(), 0, 'closed while saving');
    await t.getByText(`${EP1.name} assigned to the whole class`).first().waitFor({ state: 'attached', timeout: 20000 });
    assert.deepEqual(T.errors, []);
    await T.ctx.close();
});
