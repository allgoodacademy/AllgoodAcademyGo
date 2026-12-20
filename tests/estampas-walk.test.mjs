// ESTAMPAS WALK (AA-115, ES1, 2026-12-18): every nivel of Estampas · Heredia, played start to end
// the way a student does, in headless Chromium against the LOCAL Firebase emulators.
//
//   npm run test:estampas-walk   (starts the auth + firestore emulators, runs this file)
//
// ES1b (AA-118): the dashboard's Español view is Juegos, Estampas, Historias, and Heredia is ONE
// Estampas tile ("Nivel 1 de 3"); no nivel is a card anywhere. axe (WCAG A/AA) finds nothing on the
// Español view or the Estampa's page, student and teacher, at 390 and 1366 px.
// 1. A student joins a class on /join/ and opens the dashboard's Español view. For each nivel, in
//    order, the student opens the Estampa tile and presses its Continuar (Empezar for the first),
//    which opens that nivel, presses Empezar and plays every scene with Siguiente. After Nivel 1
//    the student saves with a save code; ANOTHER browser context opens that save and its dashboard
//    reads "Nivel 2 de 3" and Continuar opens Nivel 2 (progress is on the account, not the
//    browser), and its level map shows ✓ on Nivel 1. A hint is opened on the first scene and its
//    English shown. The first check is answered wrong (the scene replays, no red X), then right;
//    the second check's question is replayed; every other check is answered right on the first
//    tap. The student takes a fork path and reaches ¡Pura vida!. The level map then shows ✓ on it.
//    The events written to Firestore must hold `choice` firstTry:false (with a category) then
//    firstTry:true for that item, `estampas_hint_open`, `estampas_hint_english`, `estampas_replay`,
//    `estampas_scene_replay`, `estampas_fork` and `module_complete`, and no meta key carries the
//    skills. Diana plays every line: each MP3 handed to the Audio element plays to its end, the
//    browser voice is never used, and each underline lights at its fraction of the clip's REAL
//    length (audio.duration), not of an estimate.
// 2. A teacher sees ONE card for the Estampa, its page (objective, the skills table) and Assign all
//    3 levels, and assigns it once through the dashboard's own Assign sheet: the class stores the
//    three nivel ids, and the open student dashboard lists exactly ONE item for it under
//    "From <teacher>" without a reload (the live-assignment path, AA-113), as does the student's
//    /join/ list (one item, opening at their next nivel). The teacher's Present
//    opens a nivel in class mode (Presentar): its hints show the picture only, never the English.
//
// auth-core.js is served pointed at the emulators (the rewrite rating-walk and
// live-assignments-walk use). Only this server, the Firebase SDK on www.gstatic.com and the two
// emulators are reachable. Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST.
// ESTAMPAS_SHOTS=<dir> saves screenshots at 390 and 1366 px.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:estampas-walk)' : false;
const SHOTS = process.env.ESTAMPAS_SHOTS || '';
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();
const AXE = AXE_PATH && existsSync(AXE_PATH) ? readFileSync(AXE_PATH, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'ESTQWR';
const TEACHER = { uid: 'es1_teacher', email: 'es1-teacher@example.com', password: 'es1-password-1', name: 'Mr. Vega' };
const REG = JSON.parse(readFileSync(join(ROOT, 'data/modules-registry.json'), 'utf8'));
const NIVELES = REG.modules.filter((m) => m.series && m.series.id === 'estampas' && m.series.place === 'heredia').sort((a, b) => a.series.level - b.series.level);
// ESTAMPAS_ONLY=2 walks one nivel (for debugging); CI walks them all.
const ONLY = Number(process.env.ESTAMPAS_ONLY || 0);
const LEVEL = (m) => JSON.parse(readFileSync(join(ROOT, m.url, 'level.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'estampas-walk');
    db = getFirestore(getApp('estampas-walk'));
    adminAuth = getAuth(getApp('estampas-walk'));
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
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, createdAt: new Date() });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// Runs before every page's own scripts: counts uses of the browser voice, and records each clip
// the Audio element plays (its real duration and when it started and ended) and each moment a
// verb in the caption is underlined, so the timing can be checked against the clip.
const SPY = () => {
    window.__voice = 0; window.__clips = []; window.__marks = [];
    try {
        if (window.speechSynthesis) window.speechSynthesis.speak = () => { window.__voice++; };
        if (window.SpeechSynthesisUtterance) { const U = window.SpeechSynthesisUtterance; window.SpeechSynthesisUtterance = function (...a) { window.__voice++; return new U(...a); }; }
    } catch (e) { /* ignore */ }
    const seen = new WeakSet();
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
        if (!seen.has(this)) {
            seen.add(this);
            // 'playing' fires again after a buffering stall: that is the same clip resuming, not a new one.
            this.addEventListener('playing', () => { const last = window.__clips[window.__clips.length - 1]; if (last && last.src === this.src && !last.ended) return; if (/\.mp3$/.test(this.src)) window.__clips.push({ src: this.src, cap: (document.getElementById('es-cap') || {}).textContent || '', dur: this.duration * 1000, at: performance.now(), ended: false }); });
            for (const ev of ['play', 'playing', 'pause', 'ended', 'emptied', 'abort', 'error', 'stalled', 'waiting', 'loadstart']) this.addEventListener(ev, () => { (window.__mev = window.__mev || []).push(`${Math.round(performance.now())} ${ev} ${this.src.slice(-12)} t=${this.currentTime.toFixed(2)}`); if (window.__mev.length > 40) window.__mev.shift(); });
            this.addEventListener('ended', () => { const c = window.__clips[window.__clips.length - 1]; if (c && c.src === this.src) { c.ended = true; c.endAt = performance.now(); } });
        }
        return play.call(this);
    };
    document.addEventListener('DOMContentLoaded', () => {
        const cap = document.getElementById('es-cap');
        if (!cap) return;
        new MutationObserver((ms) => {
            for (const m of ms) if (m.type === 'attributes' && m.target.classList.contains('v') && m.target.classList.contains('on') && !m.target.__marked) {
                m.target.__marked = true;
                window.__marks.push({ cap: cap.textContent, at: performance.now() });
            }
        }).observe(cap, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });
};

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
    await ctx.addInitScript(SPY);
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    // DIAGNOSTIC (temporary): name the request behind any 4xx/5xx and what the server said.
    page.on('request', (r) => {
        const u = r.url(); if (!/Firestore\/(Listen|Write)\/channel/.test(u)) return;
        const q = new URL(u).searchParams;
        console.log(`# CH ${new Date().toISOString()} ${page.url().replace(/^https?:\/\/[^/]+/, '')} ${u.includes('/Listen/') ? 'Listen' : 'Write'} ${r.method()} TYPE=${q.get('TYPE') || '-'} SID=${(q.get('SID') || 'new').slice(0, 8)} RID=${q.get('RID')} AID=${q.get('AID')}`);
    });
    page.on('requestfinished', async (r) => {
        const u = r.url(); if (!/Firestore\/Listen\/channel/.test(u) || r.method() !== 'GET') return;
        const res = await r.response().catch(() => null);
        console.log(`# CHDONE ${new Date().toISOString()} ${page.url().replace(/^https?:\/\/[^/]+/, '')} GET SID=${(new URL(u).searchParams.get('SID') || '').slice(0, 8)} status=${res ? res.status() : '?'} ms=${Math.round(r.timing().responseEnd)}`);
    });
    page.on('response', async (r) => {
        if (r.status() < 400) return;
        let body = '';
        try { body = (await r.text()).slice(0, 400); } catch (e) { body = `(no body: ${e.message})`; }
        console.log(`# HTTP ${r.status()} ${r.request().method()} ${r.url().slice(0, 400)} on ${page.url()} at ${new Date().toISOString()} :: ${body.replace(/\s+/g, ' ')}`);
    });
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource: net::ERR_FAILED/.test(t)) return;
        errors.push(`console.error: ${t} [${(m.location() || {}).url || '?'} on ${page.url()}]`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
// axe, WCAG 2.0/2.1/2.2 A and AA rules, on what is on screen now.
async function axe(page, label) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations
        .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
}
// The Español view and the Estampa's page, at 1366 and 390 px, axe-clean; screenshots of each.
async function axeEspanol(page, who) {
    for (const [w, h] of [[1366, 768], [390, 844]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.evaluate(() => { const d = document.getElementById('sc-detail'); if (d.open) d.close(); location.hash = '#espanol'; });
        await page.waitForSelector('#sc-es-estampas [data-id="estampas-heredia"]', { state: 'visible', timeout: 15000 });
        await page.evaluate(() => window.scrollTo(0, 0));
        // The tab bar's colours ease over 0.2 s when the layout switches: let them settle before axe.
        await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running'), null, { timeout: 5000 }).catch(() => {});
        await sleep(300);
        await shot(page, `${who}-espanol-${w}`);
        await axe(page, `${who}: the Español view at ${w}`);
        await page.click('#sc-es-estampas [data-id="estampas-heredia"]');
        await page.waitForSelector(who === 'teacher' ? '#sc-detail[open] .sc-table' : '#sc-detail[open] .sc-nvs', { timeout: 10000 });
        await sleep(300);
        await shot(page, `${who}-estampa-page-${w}`);
        await axe(page, `${who}: the Estampa's page at ${w}`);
        await page.keyboard.press('Escape');
    }
    await page.setViewportSize({ width: 1366, height: 768 });
}
const NIVEL_CARDS = '.sc-card[data-id^="estampas-heredia-n"]';
// The Estampa tile's badge on the dashboard's Español view, once progress has been read.
const tileBadge = (page) => page.evaluate(() => { const b = document.querySelector('#sc-es-estampas [data-id="estampas-heredia"] .sc-badge'); return b ? b.textContent : null; });
async function until(fn, ok, what, ms = 8000) {
    const t0 = Date.now();
    let last;
    while (Date.now() - t0 < ms) {
        last = await fn();
        if (ok(last)) return last;
        await sleep(150);
    }
    assert.fail(`${what} (within ${ms} ms). Last state: ${JSON.stringify(last)}`);
}
const plain = (t) => String(t).replace(/:#[0-9A-Fa-f]{6}/g, '').replace(/[[\]{}«»]/g, '').replace(/\s+/g, ' ').trim();
// Siguiente is enabled once a part has played to its end.
const waitNext = (page, ms = 90000) => page.waitForFunction(() => { const b = document.getElementById('es-next'); return b && !b.hidden && !b.disabled && b.getAttribute('aria-disabled') !== 'true'; }, null, { timeout: ms, polling: 200 });
const waitCards = (page) => page.waitForFunction(() => document.querySelectorAll('#es-stage .es-cards button').length > 1 && !document.getElementById('es-stage').dataset.lock, null, { timeout: 60000, polling: 150 });
// Waits until the clip of the caption on screen has played to its end (a student may tap sooner;
// this walk listens to every line, so the "every clip ends" check below means something).
const heard = (page, text) => page.waitForFunction((t) => window.__clips.some((c) => c.cap === t && c.ended && c.at > (window.__heardAfter || 0)), text, { timeout: 30000, polling: 100 });
const capText = (page) => page.evaluate(() => document.getElementById('es-cap').textContent.replace(/\s+/g, ' ').trim());

async function playNivel(page, m, uid) {
    const L = LEVEL(m);
    await page.waitForSelector('#es-begin', { timeout: 15000 });
    await shot(page, `${m.id}-start-1366`);
    await page.click('#es-begin');
    let hinted = false;
    // Every scene, to its end. On the first scene, open a hint and its English while it plays.
    for (let s = 0; s < L.scenes.length; s++) {
        if (!hinted) {
            const g = await page.waitForSelector('#es-cap .g', { timeout: 60000 });
            await g.click();
            await page.waitForSelector('#es-gloss:not([hidden]) #es-gl-eb', { timeout: 5000 });
            await page.click('#es-gl-eb');
            assert.equal(await page.evaluate(() => !document.getElementById('es-gl-en').hidden), true, 'the English shows on the second tap');
            if (s === 0) await shot(page, `${m.id}-hint-1366`);
            await page.click('#es-gl-x');
            hinted = true;
        }
        await waitNext(page);
        if (s === 0) await shot(page, `${m.id}-scene-1366`);
        await page.click('#es-next');
    }
    // The checks: the first one wrong, then right; the second one's question replayed.
    for (let k = 0; k < L.items.length; k++) {
        const it = L.items[k];
        await waitCards(page);
        assert.equal(await capText(page), plain(it.q), `check ${it.id} asks its question`);
        await heard(page, plain(it.q));
        await page.evaluate(() => { window.__heardAfter = performance.now(); });
        assert.equal(await page.locator('#es-cap .g').count(), 0, 'no hints during checks');
        if (k === 0) {
            await shot(page, `${m.id}-check-1366`);
            const wrong = it.options.find((o) => o.id !== it.answer);
            await page.click(`#es-stage .es-cards button[data-o="${wrong.id}"]`);
            // No red X: the scene the answer is in plays again, then the same question comes back.
            await until(() => capText(page), (t) => t === plain(it.replay.line.t), `a wrong pick on ${it.id} replays its scene line`, 15000);
            assert.equal(await page.locator('#es-stage .es-cards').count(), 0, 'the options are gone while the scene replays');
            await waitCards(page);
            await heard(page, plain(it.q));
            await page.evaluate(() => { window.__heardAfter = performance.now(); });
        }
        if (k === 1) {
            await page.waitForSelector('#es-again:not([hidden])', { timeout: 5000 });
            await page.click('#es-again');
            await heard(page, plain(it.q));
            await page.evaluate(() => { window.__heardAfter = performance.now(); });
        }
        await page.click(`#es-stage .es-cards button[data-o="${CSS_ESC(it.answer)}"]`);
        // One tap locks the answer.
        assert.equal(await page.evaluate(() => document.getElementById('es-stage').dataset.lock), '1');
    }
    await waitNext(page);
    await page.click('#es-next');
    // The fork: its lines, then the cards; take the last path.
    await waitCards(page);
    assert.equal(await page.locator('#es-stage .es-cards button').count(), L.fork.options.length);
    await heard(page, plain(L.fork.lines[L.fork.lines.length - 1].t));
    await shot(page, `${m.id}-fork-1366`);
    const pick = L.fork.options[L.fork.options.length - 1];
    await page.click(`#es-stage .es-cards button[data-o="${CSS_ESC(pick.id)}"]`);
    await waitNext(page);
    // The end line can be the same clip as the fork path's last line (Nivel 1: "¡Pura vida!"), so
    // wait for a clip that starts after Siguiente, and for every clip to have ended.
    const before = await page.evaluate(() => window.__clips.length);
    await page.click('#es-next');
    await page.waitForSelector('#es-stage .es-end', { timeout: 15000 });
    assert.match(await page.locator('#es-stage h2').textContent(), /¡Pura vida!/);
    await until(() => page.evaluate((n) => window.__clips.length > n && window.__clips.every((c) => c.ended) && window.__clips[window.__clips.length - 1].cap === document.getElementById('es-cap').textContent, before), Boolean, 'the closing line plays to its end', 15000);
    await shot(page, `${m.id}-end-1366`);
    return { L, pick };
}
const CSS_ESC = (s) => String(s).replace(/(["\\#:])/g, '\\$1');

async function eventsFor(uid, module, want, ms = 15000) {
    const t0 = Date.now();
    let ev = [];
    while (Date.now() - t0 < ms) {
        const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get();
        ev = snap.docs.map((d) => d.data()).filter((e) => e.module === module).sort((a, b) => (a.clientTs || 0) - (b.clientTs || 0));
        if (want(ev)) return ev;
        await sleep(500);
    }
    return ev;
}

test('ES1b: one Estampas tile; each nivel opened from Continuar and played to ✓; progress saved to the account', { skip, timeout: 900000 }, async () => {
    assert.equal(NIVELES.length, 3, 'three Heredia niveles in the registry');
    const ctx = await context();
    const join = await ctx.newPage();
    const errors = watchErrors(join);
    await join.goto(`${base}/join/?c=${CODE}`);
    await join.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await answerNew(join);
    await join.fill('#nickname', 'Ana');
    await join.click('#join-btn');
    await join.waitForFunction(() => !document.getElementById('step-joined').hidden, null, { timeout: 15000 });
    const uid = await join.evaluate(() => window.AuthCore.auth.currentUser.uid);

    const dash = await ctx.newPage();
    errors.push(...watchErrors(dash));
    await dash.goto(`${base}/#espanol`);
    await dash.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
    await dash.waitForSelector('#sc-es-estampas [data-id="estampas-heredia"]', { timeout: 15000 });
    // Juegos, Estampas, Historias, in that order; ONE Estampas tile, "Nivel 1 de 3"; no nivel card anywhere.
    assert.deepEqual(await dash.$$eval('[data-v="espanol"] .sc-shelf-h h2', (hs) => hs.map((h) => h.textContent)), ['Juegos', 'Estampas', 'Historias']);
    assert.equal(await dash.locator('#sc-es-estampas .sc-card').count(), 1, 'one Estampas tile');
    assert.equal(await dash.$eval('#sc-es-estampas .sc-kind', (k) => k.textContent), 'Estampa');
    assert.equal(await tileBadge(dash), 'Nivel 1 de 3');
    assert.equal(await dash.locator(NIVEL_CARDS).count(), 0, 'no nivel is a card of its own, in any tab');
    await axeEspanol(dash, 'student');

    for (const m of NIVELES.filter((x) => !ONLY || x.series.level === ONLY)) {
        // From the dashboard's Español view: the Estampa tile, then its Continuar (Empezar first).
        await dash.goto(`${base}/#espanol`);
        await dash.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
        await until(() => tileBadge(dash), (b) => b === `Nivel ${m.series.level} de 3`, `the tile reads Nivel ${m.series.level} de 3`, 15000);
        await dash.click('#sc-es-estampas [data-id="estampas-heredia"]');
        const start = dash.locator('#sc-detail[open] a.sc-btn.go');
        await start.waitFor({ state: 'visible', timeout: 10000 });
        assert.equal(await start.getAttribute('href'), m.url, `the Estampa page starts Nivel ${m.series.level}`);
        assert.match(await start.textContent(), new RegExp(`${m.series.level === 1 ? 'Empezar' : 'Continuar'} · Nivel ${m.series.level}`));
        await Promise.all([dash.waitForURL(`**${m.url}`), start.click()]);
        await dash.evaluate(() => { window.__clips = []; window.__marks = []; });
        const { L, pick } = await playNivel(dash, m, uid);

        // Diana played every line, each to its end, and never the browser voice.
        const { clips, marks, voice } = await dash.evaluate(() => ({ clips: window.__clips, marks: window.__marks, voice: window.__voice }));
        assert.equal(voice, 0, 'the browser voice was used');
        const notEnded = clips.filter((c) => !c.ended);
        assert.ok(clips.length >= 15, `${m.id}: only ${clips.length} clips played`);
        for (const c of clips) assert.match(c.src, /\/assets\/audio\/espanol\/estampas-heredia\/eh-narradora-[0-9a-f]{8}\.mp3$/);
        assert.equal(notEnded.length, 0, `${m.id}: clips that did not play to their end: ${JSON.stringify(notEnded.map((c) => c.cap))}; events: ${JSON.stringify(await dash.evaluate(() => window.__mev))}; last clips: ${JSON.stringify(clips.slice(-4).map((c) => ({ cap: c.cap, src: c.src.slice(-14), at: Math.round(c.at), dur: Math.round(c.dur), ended: c.ended, endAt: Math.round(c.endAt || 0) })))}`);
        // The underline follows the clip's real length: for each scene line with verbs, the first
        // underline lands at its fraction of audio.duration (first act, else 45%).
        const want = new Map();
        for (const sc of [...L.scenes, ...L.fork.options.filter((o) => o.id === pick.id)]) {
            for (const l of sc.lines) if ((l.verbs || []).length) {
                const f = (l.acts || []).filter((a) => a[2] === undefined || a[2] === 0).map((a) => a[0])[0];
                want.set(plain(l.t), l.acts && l.acts.length ? (f !== undefined ? f : null) : 0.45);
            }
        }
        let checked = 0;
        const off = [];
        for (const c of clips) {
            const f = want.get(c.cap);
            if (f == null) continue;
            const mk = marks.find((x) => x.cap === c.cap && x.at >= c.at - 50);
            if (!mk) { off.push(`${c.cap}: never underlined`); continue; }
            const late = mk.at - c.at, exp = f * c.dur;
            if (Math.abs(late - exp) > 400) off.push(`${c.cap}: underlined at ${Math.round(late)} ms, the clip says ${Math.round(exp)} ms (${f} of ${Math.round(c.dur)} ms)`);
            checked++;
        }
        assert.deepEqual(off, [], `${m.id}: underlines out of step with the clips`);
        assert.ok(checked >= 5, `${m.id}: only ${checked} underlines were timed`);
        console.log(`# ${m.id}: ${clips.length} clips played to their end, ${checked} underlines within 400 ms of their fraction of the real clip length`);

        // The events this student wrote.
        const ev = await eventsFor(uid, m.id, (e) => e.some((x) => x.event === 'module_complete'));
        const names = new Set(ev.map((e) => e.event));
        for (const n of ['module_open', 'step', 'choice', 'estampas_hint_open', 'estampas_hint_english', 'estampas_replay', 'estampas_scene_replay', 'estampas_fork', 'module_complete']) assert.ok(names.has(n), `${m.id}: no ${n} event (got ${[...names].join(', ')})`);
        const it0 = L.items[0];
        const c0 = ev.filter((e) => e.event === 'choice' && e.meta.itemId === it0.id);
        assert.equal(c0.length, 2, `${m.id}: two choices on ${it0.id}`);
        assert.equal(c0[0].meta.firstTry, true, 'the first tap is the first try');
        assert.equal(c0[0].meta.correct, false);
        assert.ok(c0[0].meta.category && c0[0].meta.category === m.items[it0.id].distractors[c0[0].meta.choiceId], `the wrong pick carries its distractor category (${JSON.stringify(c0[0].meta)})`);
        assert.equal(c0[1].meta.firstTry, false);
        assert.equal(c0[1].meta.correct, true);
        assert.equal(c0[1].meta.attempt, 2);
        for (const c of ev.filter((e) => e.event === 'choice')) {
            assert.equal(typeof c.meta.msToAnswer, 'number');
            assert.ok(c.meta.pos >= 0 && c.meta.pos < 4);
            assert.ok(!('skills' in c.meta), 'an event never carries the skills');
        }
        assert.ok(ev.some((e) => e.event === 'estampas_scene_replay' && e.meta.itemId === it0.id));
        assert.ok(ev.some((e) => e.event === 'estampas_replay' && e.meta.itemId === L.items[1].id));
        assert.ok(ev.some((e) => e.event === 'estampas_fork' && e.meta.forkId === L.fork.id && e.meta.choiceId === pick.id));
        assert.ok(ev.some((e) => e.event === 'estampas_hint_open' && e.meta.word && /-l\d+$/.test(e.meta.lineId)));
        const done = ev.find((e) => e.event === 'module_complete');
        assert.equal(done.meta.maxScore, L.items.length);
        assert.equal(done.meta.finalScore, L.items.length - 1, 'every check but the first was right first time');
        // The finish record on the account: what the dashboard, the level map and Mission Control read.
        await until(async () => (await db.collection(`artifacts/${APP}/users/${uid}/game_scores`).where('gameName', '==', m.name).get()).docs.some((d) => d.data().completed === true), Boolean, `${m.id}: a completed game_scores record`, 15000);
        // Progress lives on the account: a student with an account gets nothing in localStorage.
        assert.equal(await dash.evaluate(() => localStorage.getItem('ag_estampas_done')), null, 'no guest list for a student with an account');

        // The level map stamps ✓ on it (from the account).
        await dash.click('#es-stage .es-ghost');
        await dash.waitForURL('**/espanol/estampas/heredia/');
        await dash.waitForFunction(() => document.body.dataset.progress === 'ready', null, { timeout: 15000 });
        const stamped = await dash.evaluate((id) => !!document.querySelector(`.es-lvl[data-mod="${id}"] .es-stamp`), m.id);
        assert.ok(stamped, `${m.id}: the level map shows ✓`);

        if (m.series.level === 1) {
            // Saved to the ACCOUNT: save with a code, open it in another browser context (no shared
            // storage), and the dashboard there reads Nivel 2 de 3, with Continuar opening Nivel 2.
            await dash.goto(`${base}/#espanol`);
            await dash.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
            await shot(dash, 'student-after-n1-1366');
            const { code } = await dash.evaluate(async () => (await import('/js/student-save.js')).saveWithCode('Ana'));
            assert.match(code, /^[A-Z]+-[A-Z]+-[A-Z]+-\d{4}$/);
            const ctx2 = await context();
            const other = await ctx2.newPage();
            const oErr = watchErrors(other);
            await other.addInitScript(() => { try { localStorage.setItem('ag_role', 'student'); } catch (e) { /* */ } });
            await other.goto(`${base}/`);
            await other.waitForFunction(() => window.AuthCore && window.agDash && window.agDash.settled, null, { timeout: 20000 });
            const opened = await other.evaluate(async (c) => (await import('/js/student-save.js')).openWithCode(c), code);
            assert.deepEqual(opened, { ok: true });
            assert.equal(await other.evaluate(() => window.AuthCore.auth.currentUser.uid), uid, 'the same account');
            // A real reload (a hash change alone would keep the page from before the sign-in).
            await other.goto(`${base}/#espanol`);
            await other.reload();
            await other.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
            await until(() => tileBadge(other), (b) => b === 'Nivel 2 de 3', 'another browser shows Nivel 2 de 3', 15000);
            assert.equal(await other.evaluate(() => localStorage.getItem('ag_estampas_done')), null, 'nothing came from this browser');
            await shot(other, 'student-other-browser-1366');
            await other.click('#sc-es-estampas [data-id="estampas-heredia"]');
            const cont = other.locator('#sc-detail[open] a.sc-btn.go');
            await cont.waitFor({ state: 'visible', timeout: 10000 });
            assert.match(await cont.textContent(), /Continuar · Nivel 2/);
            await shot(other, 'student-other-browser-estampa-1366');
            await Promise.all([other.waitForURL(`**${NIVELES[1].url}`), cont.click()]);
            await other.waitForSelector('#es-begin', { timeout: 15000 });
            // Its level map: ✓ on Nivel 1, from the account.
            await other.goto(`${base}/espanol/estampas/heredia/`);
            await other.waitForFunction(() => document.body.dataset.progress === 'ready', null, { timeout: 15000 });
            assert.ok(await other.evaluate(() => !!document.querySelector('.es-lvl[data-mod="estampas-heredia-n1"] .es-stamp')), 'the other browser\'s level map shows ✓ on Nivel 1');
            assert.ok(await other.evaluate(() => document.querySelector('.es-lvl.sug').dataset.mod === 'estampas-heredia-n2'), 'and suggests Nivel 2');
            assert.deepEqual(oErr, [], 'the other browser logged no console errors');
            await ctx2.close();
            await dash.reload(); // closes the save modal the code opened
        }
    }
    await shot(dash, 'level-map-done-1366');
    if (!ONLY) {
        await dash.goto(`${base}/#espanol`);
        await dash.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
        await until(() => tileBadge(dash), (b) => b === '✓ Done', 'the tile reads ✓ Done once all three are finished', 15000);
        await shot(dash, 'student-all-done-1366');
    }
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

test('ES1b: a teacher sees one Estampa, assigns all 3 levels once, and the student sees exactly one assigned item, live', { skip, timeout: 240000 }, async () => {
    const sctx = await context();
    const join = await sctx.newPage();
    const jErr = watchErrors(join);
    await join.goto(`${base}/join/?c=${CODE}`);
    await join.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await answerNew(join);
    await join.fill('#nickname', 'Luis');
    await join.click('#join-btn');
    await join.waitForFunction(() => !document.getElementById('step-joined').hidden, null, { timeout: 15000 });
    const dash = await sctx.newPage();
    const sErr = watchErrors(dash);
    await dash.goto(`${base}/`);
    await dash.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });

    const tctx = await context();
    const t = await tctx.newPage();
    const tErr = watchErrors(t);
    await t.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await t.goto(`${base}/mission-control/`);
    await t.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await t.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await t.goto(`${base}/#espanol`);
    await t.waitForSelector('#sc-es-estampas [data-id="estampas-heredia"]', { timeout: 20000 });
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 20000 });
    assert.equal(await t.locator(NIVEL_CARDS).count(), 0, 'no nivel card anywhere the teacher browses');
    await axeEspanol(t, 'teacher');
    // The teacher's page: the objective, the level and grades line, the skills table, Assign all 3 levels.
    await t.click('#sc-es-estampas [data-id="estampas-heredia"]');
    const assign = t.locator('#sc-detail [data-t="assign"][data-tid="estampas-heredia"]');
    await assign.waitFor({ state: 'visible', timeout: 15000 });
    assert.match(await assign.textContent(), /^Assign all 3 levels/);
    assert.match(await t.$eval('#sc-detail .sc-tobj', (p) => p.textContent), /^Objective: students understand/);
    assert.match(await t.$eval('#sc-detail .sc-tmeta', (p) => p.textContent), /Grades 4–8/);
    const skills = await t.$$eval('#sc-detail .sc-table tbody tr', (rs) => rs.map((r) => [...r.children].map((c) => c.textContent)));
    assert.ok(skills.length >= 6, `the skills table lists the skills (${skills.length})`);
    assert.deepEqual(skills[0], ['Farm animal words', '1 · 2 · 3', 'I can recognize the names of farm animals when I hear them (el gallo, la vaca, los bueyes).']);
    assert.ok(await t.locator('#sc-detail a.sc-btn[href*="mode=presentar"]').count(), 'Presentar en clase');
    await shot(t, 'teacher-estampa-1366');
    await assign.click();
    await t.waitForSelector('#sc-assign[open] [data-asdone]', { timeout: 5000 });
    await shot(t, 'teacher-assign-sheet-1366');
    await t.click('#sc-assign [data-asdone]');
    await t.waitForSelector('#sc-detail [data-t="assign"][data-tid="estampas-heredia"].on', { timeout: 15000 });
    // The class stores the three niveles (each still reports as its own module).
    await until(async () => ((await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data().assignedSims || []).slice().sort().join(' '), (x) => x === NIVELES.map((m) => m.id).sort().join(' '), 'the class stores the three niveles', 15000);

    // The student: exactly ONE item for the Estampa under "From <teacher>", live, and one on /join/.
    const fromRow = () => dash.evaluate(() => {
        const sh = [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => /^From /.test((x.querySelector('.sc-shelf-h h2') || {}).textContent || ''));
        return sh ? [...sh.querySelectorAll('.sc-card')].map((c) => c.dataset.id) : null;
    });
    const ids = await until(fromRow, (r) => r && r.includes('estampas-heredia'), 'the Estampa reaches the student dashboard without a reload', 15000);
    assert.deepEqual(ids.filter((id) => /^estampas-heredia/.test(id)), ['estampas-heredia'], 'exactly one item for the Estampa');
    assert.equal(await dash.evaluate(() => performance.getEntriesByType('navigation').length), 1);
    assert.equal(await dash.locator(NIVEL_CARDS).count(), 0, 'no nivel card on the student dashboard');
    await until(() => dash.evaluate(() => document.getElementById('sc-class-new').textContent), (x) => x === 'New from your teacher: Estampas · Heredia.', 'the live line names the Estampa once', 10000);
    await shot(dash, 'student-assigned-1366');
    await dash.setViewportSize({ width: 390, height: 844 });
    await dash.evaluate(() => { const sh = [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => /^From /.test(x.querySelector('h2').textContent)); sh.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
    await shot(dash, 'student-assigned-390');
    await dash.setViewportSize({ width: 1366, height: 768 });
    // /join/'s list (the student's assigned items): one item, which opens at their next nivel.
    const joined = await until(() => join.$$eval('#joined-items .item', (as) => as.map((a) => ({ id: a.dataset.id, href: a.getAttribute('href'), name: a.querySelector('.name').textContent, meta: a.querySelector('.meta').textContent }))), (r) => r.some((x) => x.id === 'estampas-heredia'), 'the /join/ list shows the Estampa', 15000);
    assert.deepEqual(joined.filter((x) => /^estampas-heredia/.test(x.id)), [{ id: 'estampas-heredia', href: '/espanol/estampas/heredia/?next=1', name: 'Estampas · Heredia', meta: 'Estampa · 3 levels' }]);
    await shot(join, 'student-join-list-1366');
    await Promise.all([join.waitForURL(`**${NIVELES[0].url}`), join.click('#joined-items .item[data-id="estampas-heredia"]')]);

    // Present (Presentar): opens Nivel 1 in class mode; hints show the picture only, never the English.
    const presentHref = await t.locator('#sc-detail a.sc-btn[href*="mode=presentar"]').first().getAttribute('href');
    assert.match(presentHref, /^\/espanol\/estampas\/heredia\/n1\/\?mode=presentar&class=/, 'Presentar opens Nivel 1 in Presentar mode');
    await t.goto(`${base}${presentHref}`);
    await t.waitForSelector('#es-begin', { timeout: 15000 });
    await t.waitForFunction(() => window.StoryTrack && window.StoryTrack.presentar, null, { timeout: 15000 });
    assert.equal(await t.evaluate(() => window.StoryTrack.presentar), true, 'a signed-in teacher gets class mode');
    await t.click('#es-begin');
    const g = await t.waitForSelector('#es-cap .g', { timeout: 60000 });
    await g.click();
    await t.waitForSelector('#es-gloss:not([hidden])', { timeout: 5000 });
    assert.equal(await t.locator('#es-gl-eb').count(), 0, 'no English in class mode: pictures only');
    await shot(t, 'presentar-hint-1366');
    const tev = await eventsFor(TEACHER.uid, 'estampas-heredia-n1', (e) => e.some((x) => x.event === 'estampas_hint_open'));
    assert.ok(tev.find((e) => e.event === 'estampas_hint_open'), 'the class-mode hint was recorded');
    assert.ok(!tev.some((e) => e.event === 'estampas_hint_english'), 'no English hint in class mode');

    // Removing it removes the one item.
    await t.goto(`${base}/#espanol`);
    await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 20000 });
    await t.click('#sc-es-estampas [data-id="estampas-heredia"]');
    await t.click('#sc-detail [data-t="assign"][data-tid="estampas-heredia"]');
    await t.waitForSelector('#sc-assign[open] [data-asremove]', { timeout: 5000 });
    await t.click('#sc-assign [data-asremove]');
    await until(fromRow, (r) => !r || !r.includes('estampas-heredia'), 'removing the Estampa removes it from the student dashboard', 15000);
    assert.deepEqual(((await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data().assignedSims || []), []);

    assert.deepEqual(sErr, [], 'the student dashboard logged no console errors');
    assert.deepEqual(jErr, [], 'the /join/ page logged no console errors');
    assert.deepEqual(tErr, [], 'the teacher pages logged no console errors');
    await tctx.close();
    await sctx.close();
});
