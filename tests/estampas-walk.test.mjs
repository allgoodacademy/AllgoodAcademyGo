// ESTAMPAS WALK (AA-115, ES1, 2026-12-18): every nivel of Estampas · Heredia, played start to end
// the way a student does, in headless Chromium against the LOCAL Firebase emulators.
//
//   npm run test:estampas-walk   (starts the auth + firestore emulators, runs this file)
//
// 1. A student joins a class on /join/ and opens the dashboard's Español view: three Estampas cards,
//    each marked New. For each nivel the student opens its card, presses its start link, presses
//    Empezar and plays every scene with Siguiente. A hint is opened on the first scene and its
//    English shown. The first check is answered wrong (the scene replays, no red X), then right;
//    the second check's question is replayed; every other check is answered right on the first
//    tap. The student takes a fork path and reaches ¡Pura vida!. The level map then shows ✓ on it.
//    The events written to Firestore must hold `choice` firstTry:false (with a category) then
//    firstTry:true for that item, `estampas_hint_open`, `estampas_hint_english`, `estampas_replay`,
//    `estampas_scene_replay`, `estampas_fork` and `module_complete`, and no meta key carries the
//    skills. Diana plays every line: each MP3 handed to the Audio element plays to its end, the
//    browser voice is never used, and each underline lights at its fraction of the clip's REAL
//    length (audio.duration), not of an estimate.
// 2. A teacher sees Assign… on each nivel's product page and assigns Nivel 2 to the whole class
//    through the dashboard's own Assign sheet; the open student dashboard lists it under
//    "From <teacher>" without a reload (the live-assignment path, AA-113). The teacher's Present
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:estampas-walk)' : false;
const SHOTS = process.env.ESTAMPAS_SHOTS || '';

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
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource: net::ERR_FAILED/.test(t)) return;
        errors.push(`console.error: ${t}`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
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

test('ES1: every Estampas · Heredia nivel, opened from the dashboard and played to ✓ on the level map', { skip, timeout: 900000 }, async () => {
    assert.equal(NIVELES.length, 3, 'three Heredia niveles in the registry');
    const ctx = await context();
    const join = await ctx.newPage();
    const errors = watchErrors(join);
    await join.goto(`${base}/join/?c=${CODE}`);
    await join.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    await join.fill('#nickname', 'Ana');
    await join.click('#join-btn');
    await join.waitForFunction(() => !document.getElementById('step-joined').hidden, null, { timeout: 15000 });
    const uid = await join.evaluate(() => window.AuthCore.auth.currentUser.uid);

    const dash = await ctx.newPage();
    errors.push(...watchErrors(dash));
    await dash.goto(`${base}/#espanol`);
    await dash.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 20000 });
    await dash.waitForSelector('#sc-es-grid [data-id="estampas-heredia-n1"]', { timeout: 15000 });
    const cards = await dash.evaluate((ids) => ids.map((id) => { const c = document.querySelector(`#sc-es-grid [data-id="${id}"]`); return { id, shown: !!c, isNew: !!(c && c.querySelector('.sc-badge.new')) }; }), NIVELES.map((m) => m.id));
    assert.deepEqual(cards.filter((c) => !c.shown || !c.isNew), [], `three Estampas cards marked New: ${JSON.stringify(cards)}`);
    await dash.evaluate(() => document.querySelector('#sc-es-grid [data-id="estampas-heredia-n2"]').scrollIntoView({ block: 'center' }));
    await shot(dash, 'dashboard-espanol-1366');

    for (const m of NIVELES.filter((x) => !ONLY || x.series.level === ONLY)) {
        // From the dashboard's Español view: the card, then its start link.
        await dash.goto(`${base}/#espanol`);
        await dash.waitForSelector(`#sc-es-grid [data-id="${m.id}"]`, { timeout: 15000 });
        await dash.click(`#sc-es-grid [data-id="${m.id}"]`);
        const start = dash.locator(`a.sc-btn[href="${m.url}"]`).first();
        await start.waitFor({ state: 'visible', timeout: 10000 });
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

        // The level map stamps ✓ on it.
        await dash.click('#es-stage .es-ghost');
        await dash.waitForURL('**/espanol/estampas/heredia/');
        const stamped = await dash.evaluate((id) => !!document.querySelector(`.es-lvl[data-mod="${id}"] .es-stamp`), m.id);
        assert.ok(stamped, `${m.id}: the level map shows ✓`);
    }
    await shot(dash, 'level-map-done-1366');
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();
});

test('ES1: a teacher sees Assign… on each nivel, Present opens class mode, and an assigned nivel reaches the student live', { skip, timeout: 180000 }, async () => {
    const sctx = await context();
    const join = await sctx.newPage();
    await join.goto(`${base}/join/?c=${CODE}`);
    await join.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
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
    for (const m of NIVELES) {
        await t.waitForSelector(`#sc-es-grid [data-id="${m.id}"]`, { timeout: 20000 });
        await t.click(`#sc-es-grid [data-id="${m.id}"]`);
        const assign = t.locator(`[data-t="assign"][data-tid="${m.id}"]`);
        await assign.waitFor({ state: 'visible', timeout: 15000 });
        assert.match(await assign.textContent(), /Assign…/);
        if (m.series.level === 2) {
            await shot(t, 'teacher-assign-n2-1366');
            await assign.click();
            await t.waitForSelector('#sc-assign[open] [data-asdone]', { timeout: 5000 });
            await t.click('#sc-assign [data-asdone]');
            await t.waitForSelector(`[data-t="assign"][data-tid="${m.id}"].on`, { timeout: 10000 });
        }
        await t.keyboard.press('Escape');
        await t.goto(`${base}/#espanol`);
    }
    // Present (Presentar): the product page's Present opens the nivel in class mode; hints show the
    // picture only (no English), and what it sends is marked as the class's, not a student's.
    await t.click('#sc-es-grid [data-id="estampas-heredia-n1"]');
    const presentHref = await t.locator('a.sc-btn[href*="mode=presentar"]').first().getAttribute('href');
    assert.match(presentHref, /^\/espanol\/estampas\/heredia\/n1\/\?mode=presentar&class=/, 'Present opens the nivel in Presentar mode');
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
    const hint = tev.find((e) => e.event === 'estampas_hint_open');
    assert.ok(hint, 'the class-mode hint was recorded');
    assert.ok(!tev.some((e) => e.event === 'estampas_hint_english'), 'no English hint in class mode');
    await t.goto(`${base}/#espanol`);

    const c = (await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data();
    assert.deepEqual(c.assignedSims, ['estampas-heredia-n2'], 'the class has Nivel 2 assigned (a story goes in assignedSims)');
    await until(() => dash.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-shelf')].some((sh) => { const h = sh.querySelector('.sc-shelf-h h2'); return h && /^From /.test(h.textContent) && !!sh.querySelector('[data-id="estampas-heredia-n2"]'); })), Boolean, 'Nivel 2 reaches the student dashboard without a reload', 10000);
    assert.equal(await dash.evaluate(() => performance.getEntriesByType('navigation').length), 1);
    await shot(dash, 'student-assigned-n2-1366');
    assert.deepEqual(sErr, [], 'the student dashboard logged no console errors');
    assert.deepEqual(tErr, [], 'the teacher pages logged no console errors');
    await tctx.close();
    await sctx.close();
});
