// RATING WALK (RT1, AA-101, 2026-12-11): every module type finishes and rates in the real
// page, against the LOCAL Firebase emulators, and exactly one course_feedback row lands.
//
// Why: from 2026-11-28 to 2026-12-11 the games and simulations wrote no rating at all and the
// Español stories never one since 2026-12-07, and nothing said so. A rating failure now
// reports itself (AuthCore.submitCourseFeedback); this proves the happy path end to end,
// per module type, so a page that stops writing fails CI instead of going quiet.
//
//   npm run test:rating-walk      (starts the auth + firestore emulators, runs this file)
//
// Each walk is a fresh anonymous student in a fresh browser context at 1366×768 (a
// Chromebook): not Presentar, not class mode, no teacher. The modules:
//   - story  El Mundial: the Continue after Puerta 5 (the story's own finish), then the
//            end-of-story box: a star, Send.
//   - game   Take the Bait: Telemetry.complete({ level: 5 }), exactly the call its Level 5
//            win makes, then the corner card's star.
//   - sim    Where rain comes from (water-cycle): Telemetry.complete({ summary }), the call its
//            step 6 makes through its telemetry bridge, then the corner card's star.
//   - labs   the four v2 Digital Decisions labs, played Case 1 to Case 7 with real clicks,
//            then Case 7's box; Ten Voices, One Source (the older chassis) through each
//            Case's Continue call (advanceFromPage), then Case 6's box.
// Plus: with no session possible, submitCourseFeedback reports an `error` event and a console
// error instead of returning quietly.
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added (the same rewrite as scripts/uat/). Only this server, the
// Firebase SDK on www.gstatic.com and the two emulators are reachable; everything else is
// blocked. Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// RT1_SHOTS=<dir> also saves a screenshot of each rating UI (docs/pr-assets/rt1/).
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:rating-walk)' : false;
const SHOTS = process.env.RT1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const VIEW = { width: 1366, height: 768 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, authCore;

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

async function open(path, { manifest404 } = {}) {
    const ctx = await browser.newContext({ viewport: VIEW, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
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
    await page.mouse.click(4, VIEW.height - 4);   // the first interaction: telemetry opens its session
    return { ctx, page, uid, errors, logs };
}

// Where the rating UI is the moment it appears, before anyone scrolls.
const place = (page, sel) => page.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight, inView: r.bottom <= window.innerHeight && r.top >= 0, below: Math.max(0, Math.round(r.bottom - window.innerHeight)) };
});

async function rows(uid) {
    const s = await db.collection('artifacts/allgood-academy/course_feedback').where('uid', '==', uid).get();
    return s.docs.map((d) => d.data());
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
async function shot(page, name, sel) {
    if (!SHOTS) return;
    if (sel) await page.$eval(sel, (el) => el.scrollIntoView({ block: 'center' }));
    await sleep(300);
    await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}
const report = (name, p) => console.log(`# ${name}: stars ${p.inView ? 'in view' : `end ${p.below}px below the fold`} when they appeared (${p.top}–${p.bottom} of a ${p.vh}px window)`);
const noRatingErrors = (logs) => assert.deepEqual(logs.filter((l) => /rating not saved|not asked/.test(l)), [], 'no rating failure reported');

// ---- the corner card (games, simulations) ----
async function corner(page, name) {
    await page.waitForSelector('#ag-rating', { timeout: 15000 });
    const p = await place(page, '#ag-rating');
    report(name, p);
    await shot(page, name);
    await page.click('#ag-rating [data-star="4"]');
    await page.waitForFunction(() => /Thanks/.test(document.getElementById('ag-rating-q').textContent));
    return p;
}

test('story: El Mundial writes one rating from the end-of-story box', { skip }, async () => {
    const { ctx, page, uid, errors, logs } = await open('/espanol/el-mundial/');
    await page.evaluate(() => document.querySelector('[data-unlock="g5"]').click());   // the Continue after Puerta 5
    await page.waitForSelector('.story-rating .sr-stars', { timeout: 15000 });
    await sleep(1500);   // the end screen's own scroll lands
    const p = await place(page, '.story-rating .sr-stars');
    report('el-mundial', p);
    await shot(page, 'story-el-mundial-on-arrival');
    await page.$eval('.story-rating', (el) => el.scrollIntoView({ block: 'center' }));
    await page.click('.story-rating [data-star="4"]');
    await page.click('.story-rating .sr-send');
    await page.waitForSelector('.story-rating .sr-thanks:not([hidden])');
    await shot(page, 'story-el-mundial', '.story-rating');
    await expectOneRow(uid, 'El Mundial', 4, 'lesson');
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('game: Take the Bait writes one rating from the corner card', { skip }, async () => {
    const { ctx, page, uid, errors, logs } = await open('/educational-games/takethebait/');
    await page.evaluate(() => window.Telemetry.complete({ level: 5, summary: { ttb: { level: 5, won: true } } }));   // what a Level 5 win calls
    await corner(page, 'game-take-the-bait');
    await expectOneRow(uid, 'Take the Bait', 4, 'end-prompt');
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('sim: Where rain comes from writes one rating from the corner card', { skip }, async () => {
    const { ctx, page, uid, errors, logs } = await open('/simulations/watercycle/');
    await page.waitForFunction(() => window.Telemetry && window.Telemetry.sessionId !== undefined);
    // Reaching step 6 sends send('complete', …), which its bridge passes straight to this call.
    await page.evaluate(() => window.Telemetry.complete({ summary: { predictionsMatched: 2, hintsUsed: 0, attemptsStep3: 1, explanationBest: true, transferBest: true } }));
    await corner(page, 'sim-water-cycle');
    await expectOneRow(uid, 'Water Cycle', 4, 'end-prompt');
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

// ---- the v2 labs: real clicks, Case 1 to Case 7 ----
const nextCase = async (page, n) => {
    await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 15000 });
    await page.click(`#page-${n} [data-from]`);
    await page.waitForSelector(`#page-${n + 1}:not([hidden])`);
};
async function pick(page, q, v) {
    const btn = v ? await page.$(`[data-q="${q}"] [data-v="${v}"]`) : (await page.$$(`[data-q="${q}"] button[data-v]`))[0];
    await btn.click();
}
const LABS = {
    'social-intelligence': {
        gameName: 'Social Intelligence',
        async play(page) {
            await pick(page, 'c1', 'yep'); await nextCase(page, 1);
            await pick(page, 'c2', 'dm'); await nextCase(page, 2);
            await pick(page, 'c3', 'dm'); await nextCase(page, 3);
            await pick(page, 'c4', 'clean'); await page.waitForSelector('#c4-try:not([hidden])'); await pick(page, 'c4b', 'good'); await nextCase(page, 4);
            await pick(page, 'c5', 'quiet'); await nextCase(page, 5);
            await pick(page, 'c6', 'wait'); await page.waitForSelector('[data-q="c6b"] [data-v="calm"]', { timeout: 15000 }); await pick(page, 'c6b', 'calm'); await nextCase(page, 6);
        },
    },
    'privacy-security': {
        gameName: 'Privacy & Security',
        async play(page) {
            await pick(page, 'c1'); await nextCase(page, 1);
            for (let i = 0; i < 5; i++) { await page.click('#sort-btns [data-call="scam"]'); if (i < 4) await page.click('[data-sort-next]'); }
            await nextCase(page, 2);
            for (const [k, a] of Object.entries({ camera: 'deny', torch: 'allow', contacts: 'deny', location: 'deny', mic: 'deny' })) await page.click(`#perms .prow[data-p="${k}"] [data-a="${a}"]`);
            await page.click('#perm-check'); await nextCase(page, 3);
            await pick(page, 'c4'); await page.waitForSelector('#c4-more:not([hidden])'); await pick(page, 'c4b'); await nextCase(page, 4);
            for (const f of ['school', 'alone', 'where']) await page.click(`#fish [data-f="${f}"]`);
            await page.click('#fish-check'); await page.waitForSelector('#c5-more:not([hidden])'); await pick(page, 'c5b'); await nextCase(page, 5);
            await pick(page, 'c6'); await nextCase(page, 6);
        },
    },
    'digital-citizenship': {
        gameName: 'Digital Citizenship',
        async play(page) {
            await pick(page, 'c1', 'check'); await nextCase(page, 1);
            await pick(page, 'c2a', 'newtab'); await page.waitForSelector('#c2-more:not([hidden])'); await pick(page, 'c2b', 'district'); await nextCase(page, 2);
            await pick(page, 'c3', 'cant');
            for (const k of ['real', 'other', 'fake']) { await page.click(`#srcs [data-look="${k}"]`); await page.waitForSelector(`#srcs [data-s="${k}"] .res`); }
            await nextCase(page, 3);
            await pick(page, 'c4a', 'no');
            for (let i = 1; i <= 3; i++) { await page.click('#trace-back'); await page.waitForFunction((n) => document.querySelectorAll('#trace2 .hop').length === n, i); }
            await page.waitForSelector('#c4-more:not([hidden])'); await pick(page, 'c4b', 'share');
            await page.waitForSelector('#c4-slide:not([hidden])'); await pick(page, 'c4c', 'filter'); await nextCase(page, 4);
            await pick(page, 'c5a', 'cant');
            for (const k of ['ask', 'irs', 'img']) { await page.click(`#checks [data-run="${k}"]`); await page.waitForSelector(`#checks [data-c="${k}"] .res`); }
            await page.waitForSelector('#c5-more:not([hidden])'); await pick(page, 'c5b', 'private'); await nextCase(page, 5);
            await pick(page, 'c6a', 'report'); await page.waitForSelector('#c6-more:not([hidden])'); await pick(page, 'c6b', 'block'); await nextCase(page, 6);
        },
    },
    'professional-brand': {
        gameName: 'Professional Brand',
        async play(page) {
            await pick(page, 'c1', 'unsure'); await nextCase(page, 1);
            await pick(page, 'c2a', 'rant'); await page.waitForSelector('#c2-more:not([hidden])'); await pick(page, 'c2b', 'review'); await nextCase(page, 2);
            await pick(page, 'c3a', 'anyone'); await page.waitForSelector('#c3-more:not([hidden])'); await pick(page, 'c3b', 'bug'); await nextCase(page, 3);
            await pick(page, 'c4a', 'credit'); await page.waitForSelector('#c4-more:not([hidden])'); await pick(page, 'c4b', 'offer'); await nextCase(page, 4);
            await pick(page, 'c5a', 'everyone'); await page.waitForSelector('#c5-steps:not([hidden])');
            await page.click('#msg-theo'); await page.waitForSelector('#c5b-out .take'); await nextCase(page, 5);
            await pick(page, 'c6a', 'tag'); await page.waitForSelector('#c6-more:not([hidden])'); await pick(page, 'c6b', 'both');
            await page.waitForSelector('#c6-del:not([hidden])'); await pick(page, 'c6c', 'no'); await nextCase(page, 6);
        },
    },
};
for (const [lab, L] of Object.entries(LABS)) {
    test(`lab (v2): ${L.gameName} writes one rating from Case 7`, { skip }, async () => {
        const { ctx, page, uid, errors, logs } = await open(`/jsh/digital-decisions-lab/${lab}/`, { manifest404: lab });
        await page.waitForSelector('#page-1 [data-q]');
        await L.play(page);
        await page.waitForSelector('#page-7:not([hidden]) #case7-rating');
        await sleep(1500);   // Case 7's own scroll lands
        const p = await place(page, '#case7-rating #stars');
        report(lab, p);
        await shot(page, `lab-${lab}-on-arrival`);
        await page.$eval('#case7-rating', (el) => el.scrollIntoView({ block: 'center' }));
        await page.click('#stars [data-star="4"]');
        await page.click('#case7-submit-btn');
        await page.waitForSelector('#case7-thanks:not([hidden])');
        await shot(page, `lab-${lab}`, '#case7-thanks');
        await expectOneRow(uid, L.gameName, 4, 'lesson');
        noRatingErrors(logs);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('lab (older chassis): Ten Voices, One Source writes one rating from Case 6', { skip }, async () => {
    const { ctx, page, uid, errors, logs } = await open('/jsh/room-to-think-lab/ten-voices-one-source/');
    await page.waitForFunction(() => typeof window.advanceFromPage === 'function');
    for (let n = 1; n <= 5; n++) { await page.evaluate((k) => window.advanceFromPage(k), n); await sleep(400); }   // each Case's Continue
    await sleep(1500);
    const p = await place(page, '#case6-rating .star-btn');
    report('ten-voices-one-source', p);
    await shot(page, 'lab-ten-voices-one-source-on-arrival');
    await page.$eval('#case6-rating', (el) => el.scrollIntoView({ block: 'center' }));
    await page.click('#case6-rating [data-star="4"]');
    await page.click('#case6-submit-btn');
    await page.waitForSelector('#case6-reveal:not(.hidden)');
    await shot(page, 'lab-ten-voices-one-source', '#case6-reveal');
    await expectOneRow(uid, 'Ten Voices, One Source', 4, 'lesson');
    noRatingErrors(logs);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('no silent failure: with no session possible, the rating reports an error event and a console error', { skip }, async () => {
    const { ctx, page, uid, logs } = await open('/espanol/el-mundial/');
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
