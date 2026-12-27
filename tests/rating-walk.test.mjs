// RATING WALK (RT1, AA-101; RT2, AA-102, 2026-12-11): every module type finishes and rates in
// the real page, against the LOCAL Firebase emulators, and exactly one course_feedback row lands.
//
// Why: from 2026-11-28 to 2026-12-11 the games and simulations wrote no rating at all and the
// Español stories never one since 2026-12-07, and nothing said so (RT1). Then RT1 found that
// the ratings that do save are rarely asked where a student can see them: El Mundial's stars
// 519 px below the fold under an opening "Save your progress?" card, the v2 labs' 60–320 px
// below, the corner card gone after 45 s, Take the Bait asking only after a Level 5 win. RT2
// moved them; this proves, per path and at two sizes, that they stay where a student sees them.
//
//   npm run test:rating-walk      (starts the auth + firestore emulators, runs this file)
//
// Each walk is a fresh anonymous student in a fresh browser context, at 1366×768 (a
// Chromebook) and at 390×844 (a phone): not Presentar, not class mode, no teacher. Per path:
//   - the rating UI is IN THE VIEWPORT ON ARRIVAL, before anyone scrolls, and nothing covers
//     its stars (each star's centre hit-tests to that star: no navbar, no save card on top);
//   - the "Save your progress?" card does not open while the rating box is showing, and does
//     open once the rating is sent (the modules it is offered for: labs, stories, sims);
//   - axe (WCAG 2.0/2.1/2.2 A + AA): 0 violations on the end screen;
//   - a rating writes exactly one course_feedback row.
// The paths:
//   - labs   the four v2 Digital Decisions labs, played Case 1 to Case 7 with real clicks
//            (tests/helpers/lab-walk.mjs), then the shared end screen (public/jsh/shared/
//            lab-end.js); Ten Voices, One Source (the older chassis) through each Case's
//            Continue call (advanceFromPage), then Case 6's box.
//   - story  El Mundial and El Viaje: the Continue after Puerta 5 (the story's own finish),
//            then the end-of-story box (/js/story-rating.js).
//   - game   Take the Bait after a GAME OVER (a lost level), then the corner card, which must
//            not cover the result screen's main button.
//   - sim    Where rain comes from (water-cycle): Telemetry.complete({ summary }), the call its
//            step 6 makes through its telemetry bridge, then the corner card.
// Plus: with no session possible, submitCourseFeedback reports an `error` event and a console
// error instead of returning quietly.
//
// ONE OF EACH TYPE (AA-119, 2026-12-18): a lab (Ten Voices), a Challenge (AI Decisions), a
// historia (El Viaje), an Estampas nivel (Heredia 1, played through), a game (Read the Signal) and
// a sim (The Dig) each finish, take a 4, and after a rollup run against the emulator
// (functions/rollups.js) each module's Learning row has one more rating, one more rater, the
// student as a solo finisher, and numbers that add up. RATING_ONLY=each-type runs it alone;
// EACH_ONLY=<type> narrows it to one module. Also the real story finishes (Embarque, Aduana,
// then the box) for El Mundial and La Habana: story-real-*.
//
// SAVE ON TAP, LAST SAVE WINS (RT3, AA-105). For a v2 lab (all four), a story (El Mundial, El
// Viaje), Take the Bait and the sim, at both sizes:
//   - tap 4 then 5 quickly → exactly one course_feedback document, at {uid}_{slug}, rating 5,
//     written once (the debounce: its timestamp and updatedAt are the same save);
//   - "Saved. Change it anytime." appears in an aria-live="polite" region, set once however
//     many taps follow (a MutationObserver counts its text changes), focus stays on the star;
//   - the saved state is axe-clean;
//   - the tap is the whole rating: nowhere has a Send or a text box (AA-193); a separate walk
//     taps and leaves the page;
// RATING_SHOTS_MATCH=<regex> keeps only the screenshots whose name matches (RT3's saved state:
// RATING_SHOTS=docs/pr-assets/rt3 RATING_SHOTS_MATCH=saved).
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added (the same rewrite as scripts/uat/). Only this server, the
// Firebase SDK on www.gstatic.com and the two emulators are reachable; everything else is
// blocked. Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST; the axe
// check is skipped (with a note) only if axe-core is not installed.
// RATING_SHOTS=<dir> saves each end screen on arrival and once rated (docs/pr-assets/rt2/).
// RATING_ONLY=<substring> runs only the matching paths.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { playLab, LABS } from './helpers/lab-walk.mjs';
import { play as playHabana } from './helpers/la-habana-play.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
let AXE = null;
try { AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:rating-walk)' : false;
const SHOTS = process.env.RATING_SHOTS || process.env.RT1_SHOTS || '';
const ONLY = process.env.RATING_ONLY || '';
const SHOTS_MATCH = process.env.RATING_SHOTS_MATCH ? new RegExp(process.env.RATING_SHOTS_MATCH) : null;

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const SIZES = { desktop: { width: 1366, height: 768 }, phone: { width: 390, height: 844 } };
// Never hand Playwright handles to assert: printing one on a failure walks the whole client.
const has = (page, sel) => page.evaluate((s) => !!document.querySelector(s), sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, authCore;
const live = new Set();   // open contexts: closed after each test, pass or fail (memory)

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ projectId: 'allgood-academy' }, 'rating-walk');
    db = getFirestore(require('firebase-admin/app').getApp('rating-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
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
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });
afterEach(async () => { for (const c of live) await c.close().catch(() => {}); live.clear(); });

async function open(path, size, { manifest404 } = {}) {
    const viewport = SIZES[size];
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: size === 'phone' });
    live.add(ctx);
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    if (manifest404) await ctx.route(`**/assets/audio/${manifest404}/manifest.json`, (r) => r.fulfill({ status: 404, body: '' }));
    const page = await ctx.newPage();
    const errors = [];
    const logs = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
    await page.goto(base + path);
    let uid = null;
    for (let i = 0; i < 80 && !uid; i++) { uid = await page.evaluate(() => (window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid) || null); if (!uid) await sleep(250); }
    assert.ok(uid, 'the page started an anonymous session');
    await page.mouse.click(4, viewport.height - 4);   // the first interaction: telemetry opens its session
    return { ctx, page, uid, errors, logs };
}

// Where the rating UI is the moment it appears, before anyone scrolls, and whether anything
// sits on top of it: each target's centre must hit-test to the target itself.
const place = (page, sel, targets) => page.evaluate(([s, t]) => {
    const el = document.querySelector(s);
    const r = el.getBoundingClientRect();
    const covered = [...el.querySelectorAll(t)].filter((b) => {
        const q = b.getBoundingClientRect();
        const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
        return !(hit && (hit === b || b.contains(hit)));
    }).length;
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, inView: r.bottom <= window.innerHeight && r.top >= 0, below: Math.max(0, Math.round(r.bottom - window.innerHeight)), covered };
}, [sel, targets]);

async function rows(uid) {
    const s = await db.collection('artifacts/allgood-academy/course_feedback').where('uid', '==', uid).get();
    return s.docs.map((d) => ({ ...d.data(), id: d.id }));
}
const slugOf = (g) => g.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// RT3: one document, at {uid}_{slug}, with this rating (and comment). Waits for it to settle.
async function expectOneDoc(uid, gameName, want) {
    const id = `${uid}_${slugOf(gameName)}`;
    let got = [];
    for (let i = 0; i < 60; i++) {
        got = await rows(uid);
        if (got.length === 1 && got[0].rating === want.rating && (want.feedback === undefined || got[0].feedback === want.feedback)) break;
        await sleep(250);
    }
    await sleep(500);
    got = await rows(uid);
    assert.equal(got.length, 1, `exactly one course_feedback document for this student (got ${got.length})`);
    const [r] = got;
    assert.equal(r.id, id, 'one document per student per module: {uid}_{slug}');
    assert.equal(r.gameName, gameName);
    assert.equal(r.rating, want.rating, 'the last tap wins');
    if (want.source) assert.equal(r.source, want.source);
    if (want.feedback !== undefined) assert.equal(r.feedback, want.feedback, 'the comment is on the same document');
    if (want.once) assert.equal(r.updatedAt.toMillis(), r.timestamp.toMillis(), 'a quick 4 → 5 is one write (debounced)');
    return r;
}
// Tap 4 then 5 the way a student changes their mind, then wait for the "Saved" line: it must be
// in a polite live region, set once, and focus must stay on the star tapped.
async function tapFourThenFive(page, starSel, savedSel) {
    await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        window.__savedSets = 0;
        new MutationObserver(() => { window.__savedSets++; }).observe(el, { childList: true, characterData: true, subtree: true });
    }, savedSel);
    await page.click(`${starSel} [data-star="4"]`);
    await page.click(`${starSel} [data-star="5"]`);
    await page.waitForFunction((sel) => /Saved\. Change it anytime\./.test(document.querySelector(sel).textContent), savedSel, { timeout: 15000 });
    assert.equal(await page.$eval(savedSel, (el) => el.getAttribute('aria-live')), 'polite', 'the Saved line is a polite live region');
    assert.equal(await page.evaluate((sel) => document.activeElement && document.activeElement.matches(`${sel} [data-star="5"]`), starSel), true, 'focus stays on the star');
}
async function savedAnnouncedOnce(page, starSel) {
    await page.click(`${starSel} [data-star="5"]`);   // one more save: no second announcement
    await sleep(1500);
    assert.equal(await page.evaluate(() => window.__savedSets), 1, '"Saved. Change it anytime." is announced once');
}
async function expectOneRow(uid, gameName, rating, source) {
    let got = [];
    for (let i = 0; i < 40; i++) { got = await rows(uid); if (got.length) break; await sleep(250); }
    await sleep(500);
    got = await rows(uid);
    assert.equal(got.length, 1, `exactly one course_feedback row for this student (got ${got.length})`);
    assert.equal(got[0].gameName, gameName);
    assert.equal(got[0].rating, rating);
    assert.equal(got[0].source, source);
}
async function shot(page, name) {
    if (!SHOTS || (SHOTS_MATCH && !SHOTS_MATCH.test(name))) return;
    await sleep(300);
    await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}
const report = (name, p) => console.log(`# ${name}: stars ${p.inView ? 'in view' : `end ${p.below}px below the fold`}${p.covered ? `, ${p.covered} covered` : ''} on arrival (${p.top}–${p.bottom} of a ${p.vh}px window)`);
const noRatingErrors = (logs) => assert.deepEqual(logs.filter((l) => /rating not saved|not asked/.test(l)), [], 'no rating failure reported');

// `scope`: one selector or a list (an end screen and the corner card over it).
// The rating UI on arrival: in view, uncovered, axe-clean; saved as <name>-on-arrival.png.
async function onArrival(page, name, sel, targets, axeScope) {
    const p = await place(page, sel, targets);
    report(name, p);
    await shot(page, `${name}-on-arrival`);
    assert.ok(p.inView, `${name}: the rating UI is in the viewport on arrival (it ends ${p.below}px below the fold)`);
    assert.equal(p.covered, 0, `${name}: nothing covers the stars`);
    await axe(page, name, axeScope || sel);
    return p;
}
async function axe(page, name, scope) {
    if (!AXE) { console.log(`# ${name}: axe-core not installed, accessibility check skipped`); return; }
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (s) => {
        const r = await window.axe.run({ include: (Array.isArray(s) ? s : [s]).map((x) => [x]) }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        return r.violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    }, scope);
    assert.deepEqual(v, [], `${name}: axe finds no WCAG A/AA violation on the end screen`);
}
// The save card must not open while the rating box is showing. Its own delay is 1.2 s after
// completion; wait well past that.
async function noSaveCardYet(page, name) {
    await sleep(2800);
    assert.equal(await has(page, '#ag-save-offer'), false, `${name}: no "Save your progress?" card while the rating box is showing`);
}
async function saveCardAfter(page, name) {
    // The rated box stays on the page (AA-193: no Send puts it away) and holds the card only while
    // it is at the top of the screen, where the card opens: then the student reads on, and it comes.
    await page.waitForSelector('#ag-save-offer', { timeout: 4000 }).catch(() => null);
    if (!(await has(page, '#ag-save-offer'))) {
        const top = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-ag-rated]')].find((e) => e.getClientRects().length); return b ? b.getBoundingClientRect().top : null; });
        assert.ok(top !== null && top < 220, `${name}: only a rated box at the top of the screen holds the save card (top ${top})`);
        await page.evaluate(() => window.scrollBy(0, 700));
    }
    await page.waitForSelector('#ag-save-offer', { timeout: 10000 }).catch(() => null);
    assert.equal(await has(page, '#ag-save-offer'), true, `${name}: the save card opens once the student has rated`);
    const over = await page.evaluate(() => { const c = document.getElementById('ag-save-offer').getBoundingClientRect(); return [...document.querySelectorAll('[data-ag-rated] [data-star]')].filter((s) => { const r = s.getBoundingClientRect(); return s.getClientRects().length && r.top < c.bottom && c.top < r.bottom && r.left < c.right && c.left < r.right; }).length; });
    assert.equal(over, 0, `${name}: the save card covers no star`);
}

const paths = [];
const path = (name, fn) => paths.push({ name, fn });

// ---- the v2 labs: real clicks, Case 1 to Case 7, then the shared end screen ----
const LAB_NAMES = { 'social-intelligence': 'Social Intelligence', 'privacy-security': 'Privacy & Security', 'digital-citizenship': 'Digital Citizenship', 'professional-brand': 'Professional Brand' };
for (const lab of LABS) {
    path(`lab-${lab}`, async (size, name) => {
        const { ctx, page, uid, errors, logs } = await open(`/jsh/digital-decisions-lab/${lab}/`, size, { manifest404: lab });
        await page.waitForSelector('#page-1 [data-q]');
        await playLab(page, lab);
        await page.waitForSelector('#page-7:not([hidden]) #case7-rating');
        await sleep(1500);   // Case 7's own scroll lands
        await onArrival(page, name, '#case7-rating #stars', '[data-star]', '#page-7');
        await noSaveCardYet(page, name);
        await tapFourThenFive(page, '#stars', '#case7-saved');
        await expectOneDoc(uid, LAB_NAMES[lab], { rating: 5, source: 'lesson', feedback: '', once: true });   // the tap alone saves
        assert.equal(await page.locator('#case7-rating textarea, #case7-rating input').count(), 0, 'nothing to type in');
        await shot(page, `${name}-saved`);
        await axe(page, `${name} (saved)`, '#page-7');
        await savedAnnouncedOnce(page, '#stars');
        await saveCardAfter(page, name);
        await shot(page, `${name}-after-send`);
        noRatingErrors(logs);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

path('lab-ten-voices-one-source', async (size, name) => {
    const { ctx, page, uid, errors, logs } = await open('/jsh/room-to-think-lab/ten-voices-one-source/', size);
    await page.waitForFunction(() => typeof window.advanceFromPage === 'function');
    for (let n = 1; n <= 5; n++) { await page.evaluate((k) => window.advanceFromPage(k), n); await sleep(400); }   // each Case's Continue
    await sleep(1500);
    await onArrival(page, name, '#case6-rating', '.star-btn', '#case6-rating');
    await noSaveCardYet(page, name);
    await page.click('#case6-rating [data-star="4"]');
    await page.click('#case6-submit-btn');
    await page.waitForSelector('#case6-reveal:not(.hidden)');
    await expectOneRow(uid, 'Ten Voices, One Source', 4, 'lesson');
    await saveCardAfter(page, name);
    await shot(page, `${name}-after-send`);
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

// ---- the stories: the Continue after Puerta 5, then the end-of-story box ----
for (const [slug, gameName] of [['el-mundial', 'El Mundial'], ['el-viaje', 'El Viaje']]) {
    path(`story-${slug}`, async (size, name) => {
        const { ctx, page, uid, errors, logs } = await open(`/espanol/${slug}/`, size);
        await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());   // the Continue after Puerta 5
        await page.waitForSelector('.story-rating .sr-stars', { timeout: 15000 });
        await sleep(1500);   // the end screen's own scroll lands
        await onArrival(page, name, '.story-rating .sr-stars', '[data-star]', '.story-rating');
        await noSaveCardYet(page, name);
        // AA-120: the corner card opened beside the box (the box was still unanswered).
        await page.waitForSelector('#ag-rating', { timeout: 10000 });
        await tapFourThenFive(page, '.story-rating .sr-stars', '.story-rating .sr-saved');
        await expectOneDoc(uid, gameName, { rating: 5, source: 'lesson', feedback: '', once: true });   // the tap alone saves
        await cardShowsSaved(page, name, 5);
        assert.equal(await page.locator('.story-rating textarea, .story-rating input').count(), 0, 'nothing to type in');
        await shot(page, `${name}-saved`);
        await axe(page, `${name} (saved)`, '.story-rating');
        await savedAnnouncedOnce(page, '.story-rating .sr-stars');
        await noSaveCardYet(page, `${name} (corner card open)`);   // the save card waits for the card too
        await page.click('#ag-rating-x');
        await saveCardAfter(page, name);
        await shot(page, `${name}-after-send`);
        noRatingErrors(logs);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

// ---- AA-119: a REAL story finish. Embarque first (five taps, as every student does since the
// checks went on in production on 2026-11-27), then every Puerta's Continue, then the box. The
// walks above skip Embarque, so Aduana never ran in them; in production it always does. ----
async function embarque(page) {
    await page.waitForSelector('#embq .ea-op', { timeout: 15000 });
    for (let i = 0; i < 5; i++) {
        await page.waitForFunction((k) => { const p = document.querySelector('#embq .ea-lbl'); return p && p.textContent.includes(`${k} de 5`); }, i + 1);
        await page.click('#embq .ea-op');
    }
    await page.waitForSelector('#ea-ready');
}
for (const [slug, gameName] of [['el-mundial', 'El Mundial'], ['la-habana', 'La Habana'], ['la-selva', 'La selva']]) {
    path(`story-real-${slug}`, async (size, name) => {
        const { ctx, page, uid, errors, logs } = await open(`/espanol/${slug}/`, size);
        if (slug === 'el-mundial') {
            await embarque(page);
            // The story's own Continue buttons in order, ending with the one after Puerta 5.
            const keys = await page.$$eval('[data-unlock]', (bs) => bs.map((b) => b.dataset.unlock));
            for (const k of keys) await page.evaluate((x) => document.querySelector(`[data-unlock="${x}"]`).click(), k);
        } else {
            // La Habana V2 (AA-267), La selva V2 (AA-286): the whole story, every line skipped, to its last card.
            await page.click('#b-start'); await playHabana(page);
        }
        await page.waitForSelector('.story-rating .sr-stars', { timeout: 15000 });
        await sleep(1500);
        if (slug === 'el-mundial') assert.equal(await has(page, '#aduana'), true, `${name}: Aduana ran, as it does for every real student`);
        await page.click('.story-rating [data-star="4"]');
        await page.waitForFunction(() => /Saved\. Change it anytime\./.test(document.querySelector('.story-rating .sr-saved').textContent), null, { timeout: 15000 });
        await expectOneDoc(uid, gameName, { rating: 4, source: 'lesson' });
        noRatingErrors(logs);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

// ---- AA-120: the corner card on a story's end screen (El Mundial, an Estampas nivel) ----
// It shows, covers none of the end screen's buttons, is axe-clean with the page; a tap saves
// one rating; the in-page box then shows that star as saved.
async function cardShowsSaved(page, name, n) {
    await page.waitForFunction(() => /Saved\. Change it anytime\./.test((document.querySelector('#ag-rating-saved') || {}).textContent || ''), null, { timeout: 10000 });
    const pressed = await page.$$eval('#ag-rating [data-star]', (bs) => bs.filter((b) => b.getAttribute('aria-pressed') === 'true').length);
    assert.equal(pressed, n, `${name}: the corner card shows the box's ${n} as saved`);
}
async function boxShowsSaved(page, name, n) {
    await page.waitForFunction(() => /Saved\. Change it anytime\./.test((document.querySelector('.story-rating .sr-saved') || {}).textContent || ''), null, { timeout: 10000 });
    const st = await page.evaluate(() => ({
        pressed: [...document.querySelectorAll('.story-rating [data-star]')].filter((b) => b.getAttribute('aria-pressed') === 'true').length,
        answered: document.querySelector('.story-rating .sr-ask').hasAttribute('data-ag-rated'),
    }));
    assert.deepEqual(st, { pressed: n, answered: true }, `${name}: the in-page box shows the card's ${n} as saved`);
}
// Every visible button or link the card overlaps (none may be the end screen's).
const coveredByCard = (page) => page.evaluate(() => {
    const box = document.getElementById('ag-rating');
    const r = box.getBoundingClientRect();
    return [...document.querySelectorAll('button, a[href], [role="button"]')].filter((el) => {
        if (box.contains(el) || !el.getClientRects().length) return false;
        const q = el.getBoundingClientRect();
        if (!q.width || !q.height || getComputedStyle(el).visibility === 'hidden') return false;
        return r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom;
    }).map((el) => (el.id ? `#${el.id}` : el.tagName.toLowerCase() + (el.className ? `.${String(el.className).split(' ')[0]}` : '')) + ` "${(el.textContent || '').trim().slice(0, 24)}"`);
});
async function playHeredia1(page) {
    const L = require('../public/espanol/estampas/heredia/n1/level.json');
    const answers = new Set(L.items.map((it) => it.answer)), forkPick = L.fork.options[0].id;
    await page.waitForSelector('#es-begin', { timeout: 15000 });
    await page.click('#es-begin');
    const t0 = Date.now();
    while (!(await has(page, '#es-stage .es-end'))) {
        assert.ok(Date.now() - t0 < 240000, 'the nivel finishes within 4 minutes');
        const step = await page.evaluate(([ans, fork]) => {
            const st = document.getElementById('es-stage'), cards = [...document.querySelectorAll('#es-stage .es-cards button')];
            if (cards.length > 1 && !st.dataset.lock) { const b = cards.find((c) => ans.includes(c.dataset.o)) || cards.find((c) => c.dataset.o === fork) || cards[0]; b.click(); return 'card'; }
            const n = document.getElementById('es-next');
            if (n && !n.hidden && !n.disabled && n.getAttribute('aria-disabled') !== 'true') { n.click(); return 'next'; }
            return '';
        }, [[...answers], forkPick]);
        await sleep(step ? 400 : 250);
    }
}
const STORY_CARD = [
    // end: the end screen axe scans with the card over it (El Mundial: la carta, its last section;
    // an Estampas nivel is one screen, so the whole page).
    { key: 'el-mundial', gameName: 'El Mundial', url: '/espanol/el-mundial/', end: ['#carta', '#ag-rating'], finish: (page) => page.evaluate(() => document.querySelector('[data-unlock="g5"]').click()) },
    { key: 'estampas-heredia-n1', gameName: 'Estampas · Heredia, Nivel 1', url: '/espanol/estampas/heredia/n1/', end: ['body'], finish: playHeredia1 },
];
for (const sc of STORY_CARD) {
    path(`story-card-${sc.key}`, async (size, name) => {
        const { ctx, page, uid, errors, logs } = await open(sc.url, size);
        await sc.finish(page);
        await page.waitForSelector('.story-rating .sr-stars', { timeout: 15000 });
        await page.waitForSelector('#ag-rating', { timeout: 15000 });
        await sleep(1200);   // the card's placement settles (it re-checks every second)
        assert.equal(await has(page, '#ag-save-offer'), false, `${name}: the save card waits for the corner card`);
        const p = await place(page, '#ag-rating', '[data-star]');
        report(name, p);
        await shot(page, `${name}-card-open`);
        assert.ok(p.inView, `${name}: the corner card is in view`);
        assert.equal(p.covered, 0, `${name}: nothing covers the card's stars`);
        assert.deepEqual(await coveredByCard(page), [], `${name}: the card covers none of the end screen's buttons`);
        if (page.viewportSize().width <= 480) {
            const dock = await page.$eval('#ag-rating', (el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(window.innerWidth - r.right) }; });
            assert.ok(dock.left <= 12 && dock.right <= 12, `${name}: on a phone the card docks full width (${JSON.stringify(dock)})`);
        }
        await axe(page, `${name} (end screen, card open)`, sc.end);
        await page.click('#ag-rating [data-star="4"]');
        await page.waitForFunction(() => /Saved\. Change it anytime\./.test(document.querySelector('#ag-rating-saved').textContent), null, { timeout: 15000 });
        await expectOneDoc(uid, sc.gameName, { rating: 4, source: 'end-prompt' });
        await boxShowsSaved(page, name, 4);
        // The box's progress mark, as a tap in the box would set it: the student is not asked again.
        let rated = null;
        for (let i = 0; i < 40 && rated !== true; i++) { rated = ((await db.doc(`artifacts/allgood-academy/users/${uid}/module_progress/${sc.key}`).get()).data() || {}).rated; if (rated !== true) await sleep(250); }
        assert.equal(rated, true, `${name}: module_progress says rated`);
        await shot(page, `${name}-card-saved`);
        await axe(page, `${name} (end screen, saved)`, sc.end);
        assert.equal(await has(page, '#ag-save-offer'), false, `${name}: no save card while the corner card is open`);
        await page.click('#ag-rating-x');
        await saveCardAfter(page, name);
        noRatingErrors(logs);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

// ---- the corner card (games, simulations) ----
const overlaps = (page, a, b) => page.evaluate(([x, y]) => {
    const r = document.querySelector(x).getBoundingClientRect();
    return [...document.querySelectorAll(y)].filter((e) => e.getClientRects().length).some((e) => {
        const q = e.getBoundingClientRect();
        return r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom;
    });
}, [a, b]);
async function corner(page, name, mainButtons, uid, gameName) {
    await page.waitForSelector('#ag-rating', { timeout: 15000 }).catch(() => null);
    if (!(await has(page, '#ag-rating'))) { await shot(page, `${name}-on-arrival`); assert.fail(`${name}: no rating card appeared`); }
    await sleep(400);
    await onArrival(page, name, '#ag-rating', '[data-star]', '#ag-rating');
    if (mainButtons) assert.equal(await overlaps(page, '#ag-rating', mainButtons), false, `${name}: the card covers none of the result screen's buttons`);
    if (page.viewportSize().width <= 480) {
        const dock = await page.$eval('#ag-rating', (el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(window.innerWidth - r.right) }; });
        assert.ok(dock.left <= 12 && dock.right <= 12, `${name}: on a narrow screen the card docks full width (${JSON.stringify(dock)})`);
    }
    await tapFourThenFive(page, '#ag-rating', '#ag-rating-saved');
    await expectOneDoc(uid, gameName, { rating: 5, source: 'end-prompt', once: true });   // before the extra tap below
    await shot(page, `${name}-saved`);
    await axe(page, `${name} (saved)`, '#ag-rating');
    if (mainButtons) assert.equal(await overlaps(page, '#ag-rating', mainButtons), false, `${name}: with the Saved line the card still covers none of the result screen's buttons`);
    await savedAnnouncedOnce(page, '#ag-rating');
    assert.equal(await has(page, '#ag-rating'), true, 'the card stays open after a tap, so the star can still change');
}

path('game-take-the-bait-game-over', async (size, name) => {
    const { ctx, page, uid, errors, logs } = await open('/educational-games/takethebait/', size);
    // A real game over: Play, and never fire. The spam bots reach the cannon (about 17 s).
    await page.waitForFunction(() => window.Telemetry);
    await page.click('#play');
    await page.waitForSelector('#quiz:not(.hide)', { timeout: 60000 });
    for (let i = 0; i < 40 && !(await page.$('#result:not(.hide)')); i++) {
        if (await page.$('#qReal')) await page.click('#qReal');
        else if (await page.$('#qNext')) await page.click('#qNext');
        await sleep(100);
    }
    await page.waitForSelector('#result:not(.hide)');
    assert.match(await page.textContent('#resCard h2'), /held on/, 'the level was lost');
    await corner(page, name, '#resCard .row .btn', uid, 'Take the Bait');
    await expectOneDoc(uid, 'Take the Bait', { rating: 5, source: 'end-prompt' });
    await page.click('#ag-rating-x');
    assert.equal(await has(page, '#ag-rating'), false, 'closed with ×');
    assert.equal(await has(page, '#ag-save-offer'), false, 'no save card for a game');
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

path('sim-water-cycle', async (size, name) => {
    const { ctx, page, uid, errors, logs } = await open('/simulations/watercycle/', size);
    await page.waitForFunction(() => window.Telemetry && window.Telemetry.sessionId !== undefined);
    // Reaching step 6 sends send('complete', …), which its bridge passes straight to this call.
    await page.evaluate(() => window.Telemetry.complete({ summary: { predictionsMatched: 2, hintsUsed: 0, attemptsStep3: 1, explanationBest: true, transferBest: true } }));
    await page.waitForSelector('#ag-rating', { timeout: 15000 });
    const saveFirst = await has(page, '#ag-save-offer');
    await corner(page, name, null, uid, 'Water Cycle');
    assert.equal(saveFirst, false, `${name}: the save card waits for the corner card`);
    await expectOneDoc(uid, 'Water Cycle', { rating: 5, source: 'end-prompt' });
    assert.equal(await has(page, '#ag-save-offer'), false, `${name}: the save card waits while the corner card is open`);
    await page.click('#ag-rating-x');
    await saveCardAfter(page, name);
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

for (const { name, fn } of paths) {
    for (const size of Object.keys(SIZES)) {
        const full = `${name}-${size}`;
        test(`${full}: the rating is in view on arrival and writes one course_feedback row`, { skip: skip || (ONLY && !full.includes(ONLY) ? 'RATING_ONLY' : false) }, () => fn(size, full));
    }
}

// ---- AA-119: one module of EACH TYPE (lab, Challenge, historia, Estampas nivel, game, sim):
// a fresh student finishes it, taps a star, and after a rollup run (functions/rollups.js, the
// code the scheduled job runs, here against the emulator) that rating is in the module's row
// on Insider's Learning table: one more rating, one more rater, and its numbers add up. ----
// The page's telemetry session is open (Telemetry.init ran and the first interaction opened it):
// a finish before that is dropped, as it would be for a student who finished in the first second.
async function telemetryOpen(page) {
    for (let i = 0; i < 60; i++) {
        if (await page.evaluate(() => !!(window.Telemetry && window.Telemetry.sessionId))) return;
        await page.mouse.click(4, page.viewportSize().height - 4);
        await sleep(250);
    }
    assert.fail('the telemetry session never opened');
}
const EACH_TYPE = [
    { type: 'lab', row: 'ten-voices-one-source', gameName: 'Ten Voices, One Source', url: '/jsh/room-to-think-lab/ten-voices-one-source/', finish: async (page) => {
        // Telemetry first: a finish before Telemetry.init is dropped (a student takes minutes; this takes ms).
        await page.waitForFunction(() => typeof window.advanceFromPage === 'function');
        await telemetryOpen(page);
        for (let n = 1; n <= 5; n++) { await page.evaluate((k) => window.advanceFromPage(k), n); await sleep(400); }
    }, star: '#case6-rating [data-star="4"]' },
    { type: 'challenge', row: 'aic', gameName: 'AI Decisions Challenge', url: '/educational-games/ai-decisions/', finish: async (page) => {
        await page.waitForFunction(() => typeof final === 'function' && typeof fresh === 'function');
        await telemetryOpen(page);
        await page.evaluate(() => { fresh(); final(); });   // eslint-disable-line no-undef
    }, star: '#aic-rating .aic-star[data-v="4"]', saved: '#aic-rate-thanks' },
    // AA-120: the historia and the Estampas nivel are rated on the corner card; the box then shows it.
    { type: 'story', row: 'el-mundial', gameName: 'El Mundial', url: '/espanol/el-mundial/', finish: async (page) => {
        await telemetryOpen(page);
        await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());
    }, star: '#ag-rating [data-star="4"]', saved: '#ag-rating-saved', after: (page) => boxShowsSaved(page, 'El Mundial', 4) },
    { type: 'estampa', row: 'estampas-heredia-n1', gameName: 'Estampas · Heredia, Nivel 1', url: '/espanol/estampas/heredia/n1/', finish: async (page) => {
        // Played as a student plays it: every scene's Siguiente, each check's right answer, a fork path.
        await playHeredia1(page);
    }, star: '#ag-rating [data-star="4"]', saved: '#ag-rating-saved', after: (page) => boxShowsSaved(page, 'Estampas · Heredia, Nivel 1', 4) },
    { type: 'game', row: 'read-the-signal', gameName: 'Read the Signal', url: '/educational-games/read-the-signal/', finish: async (page) => {
        await telemetryOpen(page);
        await page.evaluate(() => window.Telemetry.complete({ finalScore: 5, maxScore: 5 }));
    }, star: '#ag-rating [data-star="4"]', saved: '#ag-rating-saved' },
    { type: 'sim', row: 'dig', gameName: 'The Dig', url: '/simulations/the-dig/', finish: async (page) => {
        await telemetryOpen(page);
        await page.evaluate(() => window.Telemetry.complete({ summary: { checks: 1 } }));
    }, star: '#ag-rating [data-star="4"]', saved: '#ag-rating-saved' },
];
async function runRollup() {
    const { FieldValue } = require('firebase-admin/firestore');
    const { createRollups } = require('../functions/rollups.js');
    const reg = require('../functions/shared/modules-registry.json');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(reg);
    const rollups = createRollups({ db, appId: 'allgood-academy', FieldValue, loadCatalog, loadArticles: async () => [], auth: { async listUsers() { return { users: [] }; } }, log: { info() {}, error() {} } });
    await rollups.run({ by: 'rating-walk' });
    return (await db.doc('artifacts/allgood-academy/insider_summary/modules').get()).data();
}
test('AA-119: a lab, a Challenge, a historia, an Estampas nivel, a game and a sim each finish, take a star, and show it in their Learning row after a rollup run', { skip: skip || (ONLY && !'each-type'.includes(ONLY) ? 'RATING_ONLY' : false), timeout: 300000 }, async () => {
    const rowOf = (doc, id) => { const r = doc.rows.find((x) => x.id === id); assert.ok(r, `the rollup has a row for ${id}`); return r.ranges['0']; };
    const before = await runRollup();
    for (const m of EACH_TYPE.filter((x) => !process.env.EACH_ONLY || x.type === process.env.EACH_ONLY)) {
        const { ctx, page, uid, errors, logs } = await open(m.url, 'desktop');
        await m.finish(page);
        await page.waitForSelector(m.star, { state: 'visible', timeout: 20000 });
        await sleep(800);
        await page.click(m.star);
        if (m.saved) await page.waitForFunction((sel) => /Saved\. Change it anytime\./.test((document.querySelector(sel) || {}).textContent || ''), m.saved, { timeout: 15000 });
        await expectOneDoc(uid, m.gameName, { rating: 4 });
        if (m.after) await m.after(page);
        noRatingErrors(logs);
        assert.deepEqual(errors, [], `${m.type}: no page errors`);
        // The finish is on the session doc before the student leaves (what the rollup counts).
        let ss = [];
        for (let i = 0; i < 40; i++) {
            ss = (await db.collection('artifacts/allgood-academy/sessions').where('uid', '==', uid).get()).docs.map((x) => x.data());
            if (ss.some((x) => x.completed === true)) break;
            await page.evaluate(() => window.Telemetry && window.Telemetry.flush()).catch(() => {});
            await sleep(500);
        }
        assert.ok(ss.some((x) => x.completed === true), `${m.type}: the finish reached its session doc (${JSON.stringify(ss.map((x) => ({ module: x.module, completed: x.completed })))})`);
        await ctx.close();
        console.log(`# ${m.type} (${m.row}): finished and rated 4`);
    }
    const after = await runRollup();
    for (const m of EACH_TYPE.filter((x) => !process.env.EACH_ONLY || x.type === process.env.EACH_ONLY)) {
        const a = rowOf(before, m.row), b = rowOf(after, m.row);
        assert.equal(b.ratingCount, a.ratingCount + 1, `${m.type} (${m.row}): one more rating in its row (${a.ratingCount} → ${b.ratingCount})`);
        assert.equal(b.ratingDist[4], a.ratingDist[4] + 1, `${m.type}: the new rating is a 4`);
        assert.ok(b.soloFinishers >= a.soloFinishers + 1, `${m.type}: the student is a solo finisher (${a.soloFinishers} → ${b.soloFinishers})`);
        assert.equal(b.raters, a.raters + 1, `${m.type}: and a rater of the rate (${a.raters} → ${b.raters})`);
        assert.ok(b.raters <= b.soloFinishers && b.soloFinishers <= b.finished && b.finished <= b.learners, `${m.type}: ${b.raters} ≤ ${b.soloFinishers} ≤ ${b.finished} ≤ ${b.learners}`);
        assert.ok(b.rating >= 1 && b.rating <= 5);
    }
    assert.deepEqual(after.integrity.alarms.filter((x) => x.kind !== 'quiet'), [], 'no impossible numbers after the walk');
});

// RT3: a tap, then the student leaves (no Send, no ×): the rating is there. And a tap followed
// at once by pagehide is sent by the flush, before the ~600 ms debounce would have sent it.
test('RT3: tap a star and leave without Send: the document exists (story and sim)', { skip: skip || (ONLY && !'rt3-leave'.includes(ONLY) ? 'RATING_ONLY' : false) }, async () => {
    {
        const { ctx, page, uid } = await open('/espanol/el-mundial/', 'desktop');
        await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());
        await page.waitForSelector('.story-rating .sr-stars', { timeout: 15000 });
        await page.click('.story-rating [data-star="3"]');
        await sleep(1500);
        await page.goto('about:blank');   // leaves the story
        await expectOneDoc(uid, 'El Mundial', { rating: 3, feedback: '' });
        await ctx.close();
    }
    {
        const { ctx, page, uid } = await open('/simulations/watercycle/', 'phone');
        await page.waitForFunction(() => window.Telemetry && window.Telemetry.sessionId !== undefined);
        await page.evaluate(() => window.Telemetry.complete({ summary: { predictionsMatched: 1 } }));
        await page.waitForSelector('#ag-rating', { timeout: 15000 });
        await page.click('#ag-rating [data-star="2"]');
        await sleep(1500);
        await page.goto('about:blank');
        await expectOneDoc(uid, 'Water Cycle', { rating: 2, source: 'end-prompt' });
        await ctx.close();
    }
});

test('RT3: pagehide sends a pending tap at once (the final tap is never lost)', { skip: skip || (ONLY && !'rt3-pagehide'.includes(ONLY) ? 'RATING_ONLY' : false) }, async () => {
    const { ctx, page, uid } = await open('/espanol/el-viaje/', 'desktop');
    await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());
    await page.waitForSelector('.story-rating .sr-stars', { timeout: 15000 });
    // A long debounce, so only the flush can send it in time.
    await page.evaluate(() => { window.AuthCore.saveCourseRating({ gameName: 'El Viaje', rating: 4 }, { delayMs: 60000 }); });
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
    await expectOneDoc(uid, 'El Viaje', { rating: 4 });
    await ctx.close();
});

// AA-120: no corner card (and no box) on a story in Presentar, in the class vote, or for a
// signed-in teacher playing it solo. The same who-is-asked rule as every rating.
const RT4_TEACHER = { uid: 'rt4_teacher', email: 'rt4-teacher@example.com', password: 'rt4-password-1', name: 'Ms. Ruiz' };
async function rt4Teacher() {
    const { getAuth } = require('firebase-admin/auth');
    const adminAuth = getAuth(require('firebase-admin/app').getApp('rating-walk'));
    await adminAuth.createUser({ uid: RT4_TEACHER.uid, email: RT4_TEACHER.email, password: RT4_TEACHER.password, displayName: RT4_TEACHER.name, emailVerified: true }).catch((e) => { if (!/exists/.test(String(e && (e.code || e.message)))) throw e; });
    await db.doc(`artifacts/allgood-academy/users/${RT4_TEACHER.uid}`).set({ role: 'teacher', displayName: RT4_TEACHER.name, email: RT4_TEACHER.email, classroomCode: 'RT4CLS', teacherConsent: { acceptedAt: Date.now() } });
    await db.doc('artifacts/allgood-academy/classrooms/RT4CLS').set({ teacherUid: RT4_TEACHER.uid, teacherName: RT4_TEACHER.name, createdAt: new Date() });
}
async function signInTeacher(page) {
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, RT4_TEACHER);
}
async function noRatingAsked(page, name) {
    await sleep(6000);   // well past the box's load and the card's 2.5 s hold
    assert.equal(await has(page, '#ag-rating'), false, `${name}: no corner card`);
    assert.equal(await page.evaluate(() => { const b = document.querySelector('.story-rating .sr-ask'); return !!(b && b.getClientRects().length); }), false, `${name}: no in-page rating box`);
}
for (const size of Object.keys(SIZES)) {
    test(`AA-120: no story rating card in Presentar, in the class vote, or for a teacher (${size})`, { skip: skip || (ONLY && !`not-asked-${size}`.includes(ONLY) ? 'RATING_ONLY' : false), timeout: 180000 }, async () => {
        await rt4Teacher();
        {   // the class vote: a student's screen once the class vote was opened
            const { ctx, page } = await open('/espanol/el-mundial/', size);
            // Open the class vote as a teacher does (its link on a Puerta), then the finish.
            await page.evaluate(() => { document.querySelector('.cv .cv-link').click(); document.querySelector('[data-unlock="g5"]').click(); });
            await noRatingAsked(page, `class vote (${size})`);
            await ctx.close();
        }
        {   // Presentar: a signed-in teacher projecting the story
            const { ctx, page } = await open('/espanol/el-mundial/', size);
            await signInTeacher(page);
            await page.goto(`${base}/espanol/el-mundial/?mode=presentar`);
            await page.waitForFunction(() => window.StoryTrack && window.AuthCore && window.AuthCore.auth.currentUser && !window.AuthCore.auth.currentUser.isAnonymous, null, { timeout: 20000 });
            assert.equal(await page.evaluate(() => window.StoryTrack.presentar), true, 'Presentar is on for the teacher');
            await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());
            await noRatingAsked(page, `Presentar (${size})`);
            await shot(page, `not-asked-presentar-${size}`);
            await ctx.close();
        }
        {   // a teacher trying the story out on their own (no Presentar)
            const { ctx, page } = await open('/espanol/el-mundial/', size);
            await signInTeacher(page);
            await page.goto(`${base}/espanol/el-mundial/?mode=solo`);
            await page.waitForFunction(() => window.StoryTrack && window.AuthCore && window.AuthCore.auth.currentUser && !window.AuthCore.auth.currentUser.isAnonymous, null, { timeout: 20000 });
            await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());
            await noRatingAsked(page, `teacher (${size})`);
            await ctx.close();
        }
        const fb = await db.collection('artifacts/allgood-academy/course_feedback').where('uid', '==', RT4_TEACHER.uid).get();
        assert.equal(fb.size, 0, 'nothing rated for the teacher');
    });
}

test('corner card: stays until the student rates or closes it (no timeout)', { skip: skip || (ONLY && !'corner-card'.includes(ONLY) ? 'RATING_ONLY' : false) }, async () => {
    const { ctx, page } = await open('/simulations/watercycle/', 'desktop');
    await page.clock.install();
    await page.waitForFunction(() => window.Telemetry && window.Telemetry.sessionId !== undefined);
    await page.evaluate(() => window.Telemetry.complete({ summary: { predictionsMatched: 1 } }));
    for (let i = 0; i < 40 && !(await page.$('#ag-rating')); i++) { await page.clock.runFor(500); await sleep(100); }
    assert.equal(await has(page, '#ag-rating'), true, 'the card showed');
    await page.clock.runFor(120000);   // two minutes later
    assert.equal(await has(page, '#ag-rating'), true, 'still there two minutes later');
    await page.click('#ag-rating-x');
    assert.equal(await has(page, '#ag-rating'), false, 'closed with ×');
    await ctx.close();
});

test('no silent failure: with no session possible, the rating reports an error event and a console error', { skip: skip || (ONLY ? 'RATING_ONLY' : false) }, async () => {
    const { ctx, page, uid, logs } = await open('/espanol/el-mundial/', 'desktop');
    await page.evaluate(() => {
        window.__tracked = [];
        const real = window.Telemetry.error.bind(window.Telemetry);
        window.Telemetry.error = (meta) => { window.__tracked.push(['error', meta]); return real(meta); };
    });
    await ctx.route(`**/${AUTH_EMU}/**`, (r) => r.abort());   // no new session can start
    await page.evaluate(() => window.AuthCore.signOut(window.AuthCore.auth));
    const ok = await page.evaluate(() => window.AuthCore.submitCourseFeedback({ gameName: 'El Mundial', rating: 3, source: 'lesson' }));
    assert.equal(ok, false, 'submitCourseFeedback says it did not save');
    const tracked = await page.evaluate(() => window.__tracked);
    assert.deepEqual(tracked, [['error', { failReason: 'rating_no_session', source: 'lesson' }]], 'one error event, codes only');
    assert.ok(logs.some((l) => /^error: \[AuthCore\] rating not saved \(rating_no_session\)/.test(l)), 'a console error');
    assert.equal((await rows(uid)).length, 0, 'nothing written');
    await ctx.close();
});
