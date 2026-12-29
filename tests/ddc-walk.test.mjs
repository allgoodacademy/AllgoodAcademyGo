// DIGITAL DECISIONS CHALLENGE WALK (AA-176, DC1): the Challenge one topic at a time, the way a student
// plays it, in headless Chromium against the LOCAL Firebase emulators (the real rules).
//
//   npm run test:ddc-walk
//
// 1. At 1366x650 and 390x780: from the tile on Home, a new student is in a topic's first situation in two
//    taps. The start screen shows all four topics (no scrolling on the laptop). One topic, then Stop;
//    the teacher's report names it and doesn't say finished. Back on the same device: "Pick up where you
//    left off" and Done on the card. All 28: the result, and the report says finished.
// 2. A place saved before this change opens where it was, from the start screen and from a ?topic= link,
//    and an answer given before the saved place has loaded never replaces it.
// 3. Keyboard only, and at 200% zoom.
//
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. DDC_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:ddc-walk)' : false;
const SHOTS = process.env.DDC_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const URL_ = '/educational-games/digital-decisions/';
const CODE = 'DDCWRT';
const TEACHER = { uid: 'ddc_teacher', email: 'ddc-teacher@example.com', password: 'ddc-password-1', name: 'Ms. Reed' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, authCore, axeSrc;
before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ projectId: APP }, 'ddc-walk');
    db = getFirestore(getApp('ddc-walk'));
    const { getAuth } = require('firebase-admin/auth');
    await getAuth(getApp('ddc-walk')).createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, createdAt: new Date() });
    axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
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

async function open(width, height, role = 'student') {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const ok = new Set([EMU, AUTH_EMU, 'www.gstatic.com']);
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) || ok.has(new URL(r.request().url()).host) ? r.continue() : r.abort()));
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    await ctx.addInitScript((r) => { localStorage.setItem('ag_role', r); localStorage.setItem('ag_space_seen', '1'); if (r === 'teacher') localStorage.setItem('ag_account', '1'); localStorage.setItem('aa_jodi_voice', 'read'); }, role);
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(String(e)));
    return page;
}
const shot = (page, name) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}.png`) }) : null);
const uidOf = (page) => page.evaluate(() => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid);
const U = (uid) => `artifacts/${APP}/users/${uid}`;
const progressDoc = (uid) => db.doc(`${U(uid)}/module_progress/digital-decisions`);
const answeredOf = async (uid) => Object.keys(((await progressDoc(uid).get()).data() || {}).answeredScenarioScores || {}).map(Number).sort((a, b) => a - b);
async function until(fn, what) { for (let i = 0; i < 50; i++) { const v = await fn(); if (v) return v; await new Promise((r) => setTimeout(r, 200)); } assert.fail(`timed out: ${what}`); return null; }

// The teacher's Mission Control, in the dashboard's Class tab.
async function teacherPage() {
    const page = await open(1366, 768, 'teacher');
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, TEACHER);
    await page.goto(`${base}/#class`);
    await page.waitForSelector('#btn-assign-several', { state: 'visible', timeout: 20000 });
    return page;
}
async function joinClass(page, name) {
    await page.goto(`${base}/join/?c=${CODE}`);
    await page.waitForFunction(() => window.AuthCore, null, { timeout: 15000 });
    const isNew = page.locator('#ask [data-ans="new"]');
    try { await isNew.waitFor({ state: 'visible', timeout: 5000 }); await isNew.click(); } catch { /* not asked */ }
    await page.fill('#nickname', name);
    await page.click('#join-btn');
    await page.waitForSelector('#step-joined:not([hidden])', { timeout: 15000 });
}
const TOPICS = ['Social Intelligence', 'Privacy & Security', 'Digital Citizenship', 'Professional Brand'];
const screen = (page) => page.evaluate(() => document.querySelector('.screen.on').id);
const cards = (page) => page.$$eval('#tcards .tcard', (els) => els.map((e) => [e.querySelector('.tname').textContent, (e.querySelector('.tstat') || {}).textContent || '']));
const card = (page, name) => page.locator(`#tcards .tcard:has-text("${name}")`);
async function axe(page, where, inside = null) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: axeSrc });
    const bad = await page.evaluate(async (sel) => (await window.axe.run(sel || document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), inside);
    assert.deepEqual(bad, [], `axe on ${where}`);
}
async function noSideScroll(page, where) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${where} scrolls sideways`);
}
// Answers `count` situations from the one on screen, the best move unless `miss` says otherwise.
async function play(page, count, { miss = () => false, keyboard = false } = {}) {
    const press = async (sel) => { if (keyboard) { await page.focus(sel); await page.keyboard.press('Enter'); } else await page.click(sel); };
    for (let i = 0; i < count; i++) {
        assert.equal(await screen(page), 's-scen', `situation ${i + 1}`);
        const ci = await page.evaluate((m) => scen(viewing).choices.findIndex((c) => c.score === (m ? 1 : 3)), miss(i));   // eslint-disable-line no-undef
        await press(`#choices button.choice[data-ci="${ci}"]`);
        await page.waitForSelector('#nextbtn:not([hidden])');
        await press('#nextbtn');
    }
}
async function home(page) {
    await page.goto(`${base}/`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-home-rows [data-id="ddc"]'), null, { timeout: 20000 });
    for (const t of ['Start learning', 'Maybe later']) {
        const b = page.locator(`button:has-text("${t}"):visible`);
        try { await b.first().waitFor({ timeout: 1500 }); await b.first().click(); } catch { /* not shown */ }
    }
}
const report = async (t, want, name) => {
    await t.goto(`${base}/#reports`); await t.reload();
    await t.locator('[data-rtab="challenges"]').click({ timeout: 20000 });
    await t.click('#rpanel [data-drill="ddc"]');
    await until(async () => { const x = await t.evaluate((n) => { const r = [...document.querySelectorAll('.rtable tbody tr')].find((e) => e.textContent.includes(n)); return r ? r.innerText.replace(/\s+/g, ' ') : ''; }, name); return want.test(x); }, `the report's row for ${name} reads ${want}`);
};

for (const [w, h] of [[1366, 650], [390, 780]]) {
    test(`a topic, a stop, back again, and all 28 (${w}x${h})`, { skip, timeout: 300000 }, async () => {
        await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ assignedModules: ['ddc'] }, { merge: true });
        const page = await open(w, h);
        const name = w > 1000 ? 'Maya' : 'Theo';
        await joinClass(page, name);
        await until(async () => /Digital Decisions Challenge[\s\S]*about 8 min a topic[\s\S]*Times are our estimates\./i.test(await page.locator('#step-joined').innerText()), 'the assignment on the joined screen');

        // Home -> tile -> topic: two taps to the first situation.
        await home(page);
        const tile = page.locator('#sc-home-rows [data-id="ddc"]').first();
        assert.match(await tile.innerText(), /Digital Decisions Challenge/);
        await tile.scrollIntoViewIfNeeded(); await shot(page, `${w}-home-tile`);
        await tile.click();
        await page.waitForSelector('#sc-detail[open]');
        assert.match(await page.locator('#sc-detail').innerText(), /About 8 min a topic \(our estimate\)/);
        assert.deepEqual(await page.$$eval('.sc-topics a', (els) => els.map((e) => e.textContent)), TOPICS);
        await axe(page, 'the pop-up', '#sc-detail');
        await shot(page, `${w}-popup`);
        await page.click('.sc-topics a:has-text("Privacy & Security")');
        await page.waitForURL('**/digital-decisions/?topic=privacy-security');
        await page.waitForSelector('#s-scen.on .choice');
        assert.equal(await page.textContent('#pillmod'), 'Privacy & Security');
        assert.equal(await page.textContent('#pillnum'), '1 / 7');
        const uid = await until(() => uidOf(page), 'the student is signed in');

        // The start screen.
        await page.goto(base + URL_);
        await page.waitForSelector('#s-start.on .tcard');
        assert.equal(await page.textContent('#start-h'), 'What would you actually do?');
        assert.equal(await page.textContent('#startlede'), 'Pick a topic. 7 real situations, about 8 minutes (our estimate).');
        assert.match(await page.innerText('#startmeta'), /Want all four\?\s+28 situations\.\s+Your place is saved\./);
        assert.equal(await page.isVisible('#startbtn'), false, 'no main button for a new student');
        assert.deepEqual(await cards(page), TOPICS.map((t) => [t, '']));
        const low = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.tcard')].map((e) => e.getBoundingClientRect().bottom)));
        if (w > 1000) assert.ok(low <= h, `all four topics without scrolling: the lowest ends at ${low} of ${h}`);
        else assert.equal(await page.evaluate(() => new Set([...document.querySelectorAll('.tcard')].map((e) => Math.round(e.getBoundingClientRect().left))).size), 1, 'one column');
        await noSideScroll(page, 'the start screen'); await axe(page, 'the start screen'); await shot(page, `${w}-start-new`);

        // One topic, two of its seven not the best move, then stop.
        await card(page, 'Privacy & Security').click();
        assert.equal(await screen(page), 's-scen', 'a card opens the first situation');
        await play(page, 7, { miss: (i) => i < 2 });
        assert.equal(await screen(page), 's-check');
        assert.equal(await page.textContent('#checkh'), 'Privacy & Security: done');
        assert.equal(await page.textContent('#checkp'), '5 best moves out of 7.');
        assert.equal(await page.textContent('#keepbtn'), 'Next topic: Digital Citizenship');
        assert.match(await page.innerText('#s-check'), /Stopping here is fine\. Your place is saved\./);
        await noSideScroll(page, 'the topic screen'); await axe(page, 'the topic screen'); await shot(page, `${w}-topic-done`);
        await until(async () => (await answeredOf(uid)).length === 7, 'seven answers saved');
        await page.click('#stopbtn');
        await page.waitForURL(`${base}/`);

        // The teacher: which topic, and not finished.
        const t = await teacherPage();
        await report(t, new RegExp(`^${name} Not yet Finished Privacy & Security`), name);
        assert.match(await t.innerText('main'), /How many students finished each topic\. \d of \d finished all 28 scenarios\./);
        await shot(t, `${w}-report-one-topic`);
        await t.locator(`.rtable button:has-text("${name}")`).click();
        await t.locator('#drawer summary:has-text("Digital Decisions Challenge")').click();
        assert.deepEqual(await t.$$eval('#drawer .ptopic', (els) => els.map((e) => e.lastElementChild.textContent)), ['Not started', 'Finished', 'Not started', 'Not started']);
        await shot(t, `${w}-report-student`);

        // Back on the same device.
        await page.goto(base + URL_);
        await until(() => page.isVisible('#startbtn'), 'the main button for a returning student');
        assert.match(await page.textContent('#startbtn'), /Pick up where you left off/);
        assert.deepEqual(await cards(page), TOPICS.map((x) => [x, x === 'Privacy & Security' ? 'Done' : '']));
        assert.equal(await page.isVisible('#startmeta'), false);
        await card(page, 'Privacy & Security').click();
        assert.equal(await page.textContent('#checkh'), 'Privacy & Security: done', 'a finished topic shows how it went');
        await page.click('#breakbtn');
        await card(page, 'Social Intelligence').click();
        await play(page, 3);
        await page.click('#home-toggle:visible, #menu-toggle:visible');
        if (w > 1000) await page.click('#home-modal [data-act="topics"]');
        else { await page.click('#topic-modal [data-close]'); await page.goto(base + URL_); await until(() => page.isVisible('#startbtn'), 'the start screen'); }
        assert.deepEqual(await cards(page), [['Social Intelligence', '3 of 7'], ['Privacy & Security', 'Done'], ['Digital Citizenship', ''], ['Professional Brand', '']]);
        assert.equal(await page.textContent('#startlede'), 'Social Intelligence, 3 of 7 done. Your place is saved.');
        if (w > 1000) { const b = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.tcard')].map((e) => e.getBoundingClientRect().bottom))); assert.ok(b <= h, `returning: the lowest topic ends at ${b} of ${h}`); }
        await axe(page, 'the start screen, returning'); await shot(page, `${w}-start-returning`);

        // All 28.
        await page.click('#startbtn');
        assert.equal(await page.textContent('#pillnum'), '4 / 7');
        await play(page, 4);
        await page.click('#keepbtn'); await play(page, 7);
        assert.equal(await page.textContent('#keepbtn'), 'Next topic: Professional Brand');
        await page.click('#keepbtn'); await play(page, 7);
        assert.equal(await screen(page), 's-res');
        assert.equal(await page.textContent('#resscore'), '80 of 84 points · 28 situations');
        assert.match(await page.textContent('#resbadge'), /passed with distinction/);
        await shot(page, `${w}-results`);
        await until(async () => (await db.collection(`${U(uid)}/game_scores`).where('completed', '==', true).get()).size === 1, 'one finished record');
        await report(t, new RegExp(`^${name} Yes Finished`), name);
        await shot(t, `${w}-report-finished`);
        assert.deepEqual([...page.errors, ...t.errors], []);
        await page.context().close(); await t.context().close();
    });
}

test('a place saved before this change still opens, and a fast start never loses it', { skip, timeout: 120000 }, async () => {
    const page = await open(1366, 650);
    await page.goto(base + URL_);
    const uid = await until(() => uidOf(page), 'signed in');
    // What the page before AA-176 wrote: 3 of 7 in Social Intelligence, all of Digital Citizenship.
    const deal = await page.evaluate(() => { newDeal(); return { dealOrder, optionOrder }; });   // eslint-disable-line no-undef
    const si = deal.dealOrder.social_intelligence, dc = deal.dealOrder.digital_citizenship;
    const answeredScenarioScores = Object.fromEntries([...si.slice(0, 3), ...dc].map((n) => [n, 3]));
    await progressDoc(uid).set({ challengeVersion: 'dd-v3', answeredScenarioScores, totalChallengeScore: 30, ...deal, lastUpdated: new Date() });
    await page.goto(base + URL_);
    await until(() => page.isVisible('#startbtn'), 'restored');
    assert.deepEqual((await cards(page)).map((c) => c[1]), ['3 of 7', '', 'Done', '']);
    await page.click('#startbtn');
    assert.equal(await page.evaluate(() => viewing), si[3], 'the fourth situation, in the saved order');   // eslint-disable-line no-undef

    // A link straight into that topic, and into the finished one.
    await page.goto(`${base}${URL_}?topic=social_intelligence`);
    await until(async () => (await page.textContent('#pillnum')) === '4 / 7', 'the link opens the saved place');
    assert.equal(await page.evaluate(() => viewing), si[3]);   // eslint-disable-line no-undef
    await page.goto(`${base}${URL_}?topic=digital-citizenship`);
    await until(async () => (await screen(page)) === 's-check', 'a finished topic says so');
    await page.goto(`${base}${URL_}?topic=nonsense`);
    await until(() => page.isVisible('#startbtn'), 'an unknown topic shows the start screen');

    // An answer before the saved place has loaded: hold the read back, answer, then let it through.
    await page.route('**/js/auth-core.js*', async (r) => { await r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore.replace('async function loadModuleProgress(moduleSlug) {', 'async function loadModuleProgress(moduleSlug) { await new Promise((ok) => { window.__letGo = ok; });') }); });
    await page.goto(`${base}${URL_}?topic=social-intelligence`);
    await page.waitForFunction(() => window.__letGo, null, { timeout: 15000 });
    const first = await page.evaluate(() => viewing);   // eslint-disable-line no-undef
    await page.click('#choices button.choice');
    await sleep(600);
    assert.equal((await answeredOf(uid)).length, 10, 'nothing saved over the older answers');
    await page.evaluate(() => window.__letGo());
    const want = [...new Set([...si.slice(0, 3), ...dc, first])].length;
    await until(async () => (await answeredOf(uid)).length === want, 'both sets of answers are kept');
    await page.click('#nextbtn');
    assert.ok(!si.slice(0, 3).includes(await page.evaluate(() => viewing)), 'the next one is new');   // eslint-disable-line no-undef
    assert.deepEqual(page.errors, []);
    await page.context().close();
});

test('keyboard only, and 200% zoom', { skip, timeout: 120000 }, async () => {
    const page = await open(1366, 650);
    await page.goto(base + URL_);
    await page.waitForSelector('#s-start.on .tcard');
    await page.focus('#menu-toggle');
    const order = [];
    for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => document.activeElement.dataset.k || document.activeElement.id)); }
    assert.deepEqual(order, ['social_intelligence', 'privacy_security', 'digital_citizenship', 'professional_brand', 'fullbtn']);
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#pillmod'), 'Social Intelligence', 'all four starts with the first topic');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'qh', 'the question has focus');
    await play(page, 7, { keyboard: true });
    assert.equal(await page.evaluate(() => document.activeElement.id), 'checkh', 'the topic screen is read out first');
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#pillmod'), 'Privacy & Security');
    // 200% zoom on a 1366x650 window is 683x325 CSS pixels.
    await page.setViewportSize({ width: 683, height: 325 });
    await noSideScroll(page, 'a situation at 200%');
    await page.goto(base + URL_); await until(() => page.isVisible('#startbtn'), 'returning');
    await noSideScroll(page, 'the start screen at 200%');
    await shot(page, 'zoom-start');
    for (const t of TOPICS) { const b = await card(page, t).boundingBox(); assert.ok(b.width > 200 && b.height > 44, `${t} at 200%`); }
    await card(page, 'Social Intelligence').click();
    await noSideScroll(page, 'the topic screen at 200%'); await shot(page, 'zoom-topic');
    assert.deepEqual(page.errors, []);
    await page.context().close();
});
