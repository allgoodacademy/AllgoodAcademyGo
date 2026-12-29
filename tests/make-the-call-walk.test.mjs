// MAKE THE CALL WALK (AA-168, SL3): Level 1 the way a student plays it, in headless Chromium
// against the LOCAL Firebase emulators (the real rules).
//
//   npm run test:make-the-call-walk
//
// 1. The whole loop, at 1366x650 and 390x780: a teacher assigns it; the student opens it from its tile in
//    the Skills Labs row, plays Level 1 with one miss in Jordan's story, sees Done on the dashboard,
//    reloads, comes back and plays again. The miss becomes "Got it on a second try", never "Showed it",
//    and the record and the teacher's report keep the first result. "Clear my badges" clears this screen,
//    not the record; an empty browser gets the badges back; the next student on the device starts empty.
//    No playing screen scrolls, and the 7:15 line reads as recorded.
// 2. Once through with the keyboard only.
// 3. Present mode: a teacher plays it and nothing is saved.
//
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. MTC_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:make-the-call-walk)' : false;
const SHOTS = process.env.MTC_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const URL_ = '/jsh/skills-labs/make-the-call/';
const CODE = 'MTCWRT';
const TEACHER = { uid: 'mtc_teacher', email: 'mtc-teacher@example.com', password: 'mtc-password-1', name: 'Ms. Reed' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let srv, base, browser, db, authCore, axeSrc;
before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ projectId: APP }, 'mtc-walk');
    db = getFirestore(getApp('mtc-walk'));
    const { getAuth } = require('firebase-admin/auth');
    await getAuth(getApp('mtc-walk')).createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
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
const ready = (page) => page.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('mtc-rec')).uid; } catch { return false; } }, null, { timeout: 20000 });
const recordOf = async (uid) => (await db.doc(`artifacts/${APP}/users/${uid}/module_progress/make-the-call`).get()).data();
const badges = (page) => page.$$eval('#sk .cell .st0', (els) => els.map((e) => e.textContent).filter((t) => t !== 'Not open yet'));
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
async function assign(page) {
    await page.click('#btn-assign-several');
    const box = '#pane-assign [data-item="make-the-call"]';
    await page.waitForSelector(box, { state: 'visible', timeout: 10000 });
    await page.click(box);
    await page.click('#btn-save-assign');
    await page.waitForFunction(() => /Assignments saved\./.test((document.getElementById('mc-toast') || {}).textContent || ''), null, { timeout: 10000 });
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
const tile = (page) => page.evaluate(() => {
    const rows = [...document.querySelectorAll('#sc-home-rows .sc-shelf')].map((sh) => ({ h: (sh.querySelector('h2') || {}).textContent || '', ids: [...sh.querySelectorAll('[data-id]')].map((x) => x.dataset.id), el: sh }));
    const at = rows.findIndex((r) => r.h === 'Skills Labs');
    const card = at < 0 ? null : rows[at].el.querySelector('[data-id="make-the-call"]');
    return { ids: at < 0 ? [] : [...new Set(rows[at].ids)], before: at > 0 ? rows[at - 1].h : '', sims: (rows.find((r) => r.h === 'Simulations') || { ids: [] }).ids, text: card ? card.textContent : '' };
});
async function dashboard(page) {
    await page.goto(`${base}/`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-home-rows [data-id="make-the-call"]'), null, { timeout: 20000 });
    const hello = page.locator('button:has-text("Start learning"):visible');
    if (await hello.count()) await hello.first().click();
}
async function showRow(page, name) {
    await page.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-shelf')].find((x) => (x.querySelector('h2') || {}).textContent === 'Skills Labs').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await sleep(500); await shot(page, name);
}

/* One screen at a time. `press` is how a button is used: a click, or focus and Enter. */
function player(page, { keyboard = false, fits = true } = {}) {
    const seen = [];
    const press = async (sel) => { if (keyboard) { await page.focus(sel); await page.keyboard.press('Enter'); } else await page.click(sel); };
    const look = async (label) => {
        seen.push(await page.textContent('#msg'));
        if (!fits) return;
        const over = await page.evaluate(() => [document.documentElement.scrollHeight - window.innerHeight, document.documentElement.scrollWidth - window.innerWidth]);
        assert.ok(over[0] <= 0 && over[1] <= 0, `${label} scrolls by ${over}`);
    };
    const go = async (label) => { await page.waitForSelector('#act .go'); await page.waitForTimeout(400); await look(label); await press('#act .go'); };
    const pick = async (k, label) => { const s = `#cards [data-k=${k}]`; await page.waitForSelector(s, { timeout: 15000 }).catch(async (e) => { await shot(page, 'stuck'); throw new Error(`${label}: no answer cards; the page says "${await page.textContent('#msg')}" (${e.name})`); }); await page.waitForTimeout(700); await look(label); await press(s); };
    return { seen, press, go, pick };
}
async function flight(p, { warm = true } = {}) {
    await p.go('school'); await p.go('barn');
    if (warm) { await p.pick('low', 'warm up'); await p.go('warm up, right'); }   // the page skips it once Know it is right
    await p.go('reports');
    await p.pick('high', 'know'); await p.go('know, right'); await p.pick('mid', 'call'); await p.go('call, right'); await p.pick('haul', 'cost'); await p.go('cost, right');
    await p.pick('turn', 'change'); await p.go('change, right'); await p.pick('low', 'new call'); await p.go('landed');
}
async function jordan(p, know) {
    await p.go('Jordan 1'); await p.go('Jordan 2'); await p.pick(know, 'his know'); await p.go('his know, answered'); await p.go('the bus');
    await p.pick('mom', 'his call'); await p.go('his call, right'); await p.pick('amp', 'his cost'); await p.go('his cost, right');
    await p.pick('car', 'his change'); await p.go('his change, right'); await p.pick('bro', 'his new plan'); await p.go('festival');
}
const firsts = (rec) => Object.fromEntries(Object.entries(JSON.parse(rec.state).first).map(([k, v]) => [k, v[0]]));
const results = (page) => page.$$eval('#res b', (els) => els.map((e) => e.textContent));

for (const [w, h] of [[1366, 650], [390, 780]]) {
    test(`a student plays Level 1, comes back and tries again (${w}x${h})`, { skip, timeout: 300000 }, async () => {
        const page = await open(w, h);
        const name = w > 1000 ? 'Maya' : 'Theo';
        await joinClass(page, name);
        const t = await teacherPage();
        if (!((await db.doc(`artifacts/${APP}/classrooms/${CODE}`).get()).data().assignedSims || []).includes('make-the-call')) await assign(t);
        await dashboard(page);
        const row = await tile(page);
        assert.deepEqual(row.ids, ['start-it', 'make-the-call'], 'second on the Skills Labs shelf');
        assert.equal(row.before, 'AI Decisions', 'the shelf comes right after the Lab Packs');
        assert.ok(!row.sims.includes('make-the-call'), 'not among the Simulations');
        await showRow(page, `${w}-row-new`);
        await page.goto(`${base}/#labs`);
        await page.locator('#sc-labs-rows [data-id="make-the-call"]').first().click();
        await page.waitForSelector('#sc-detail[open]');
        assert.match(await page.locator('#sc-detail').innerText(), /What you know and what you're only guessing/);
        await shot(page, `${w}-popup`);
        await page.click('#sc-detail .sc-btn.go');
        await page.waitForURL(`**${URL_}**`);
        await ready(page);
        const uid = await uidOf(page);
        await page.addScriptTag({ content: axeSrc });
        const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
        assert.deepEqual(bad, [], 'axe on the levels screen');
        const p = player(page);
        await page.click('#home [data-play]'); await page.waitForSelector('#act [data-s]'); await page.click('#act [data-s]');
        assert.equal(await page.isVisible('.ab-bar .ab-brand'), true, 'the site nav stays during play (NV1)');
        assert.equal(await page.isVisible('.ab-bar a[href="/"] >> visible=true'), true, 'Home is there during play, in the site menu');
        await flight(p);
        assert.ok(p.seen.some((t) => t.includes('It’s 7:15. You’re halfway there, and the horses are behind you. Three messages come in.')), 'the 7:15 line, as recorded');
        await jordan(p, 'mom');                                            // one miss: "who said they'd drive" is known, the bus is the guess
        await page.waitForSelector('#res b');
        assert.deepEqual(await results(page), ['Not yet', '✓ Showed it', '✓ Showed it']);
        await shot(page, `${w}-results`);
        const rec = await until(async () => { const d = await recordOf(uid); return d && d.completed ? d : null; }, 'the finished record');
        assert.deepEqual([rec.step, rec.stepsTotal], [6, 6]);
        assert.deepEqual(firsts(rec), { 'l1-know': 0, 'l1-call': 1, 'l1-change': 1 });
        await until(() => page.evaluate(() => /On its way/.test((document.querySelector('[data-skill-finish]') || {}).innerText || '')), 'the skill line on the finish');
        await page.waitForSelector('#ag-rating', { timeout: 15000 });
        await shot(page, `${w}-finish`);
        const ev = await page.evaluate(() => window.__events);
        assert.equal(ev.filter((e) => e.ev === 'sim_start').length, 1);
        assert.deepEqual(ev.filter((e) => e.ev === 'sim_check').map((e) => [e.meta.item, e.meta.match, e.meta.paired_item, e.meta.first_try_match, e.meta.firstTry]),
            [['l1-know', 0, 'l1-know-practice', 1, true], ['l1-call', 1, 'l1-call-practice', 1, true], ['l1-change', 1, 'l1-change-practice', 1, true]]);

        // To the end, and back to the dashboard.
        await sleep(400); await page.click('#act .go');
        await page.waitForSelector('#act .txt:has-text("Back to my dashboard")');
        await page.click('#act .txt:has-text("Back to my dashboard")');
        await page.waitForURL(`${base}/`);
        await dashboard(page);
        await until(async () => /Done/i.test((await tile(page)).text), 'the tile says Done');
        const later = page.locator('button:has-text("Maybe later"):visible');   // the save offer
        try { await later.waitFor({ timeout: 4000 }); await later.click(); } catch { /* not offered */ }
        await showRow(page, `${w}-row-done`);
        await page.goto(base + URL_); await ready(page);

        await page.reload(); await ready(page);
        assert.deepEqual(await badges(page), ['Not yet on your own', 'Showed it', 'Showed it'].map((t, i) => (i ? t : 'Right in practice. Not yet on your own.')));

        // Again, all right this time.
        await page.click('#home [data-play]'); await page.waitForSelector('#act [data-s]'); await page.click('#act [data-s]');
        await flight(p, { warm: false }); await jordan(p, 'bus');
        await page.waitForSelector('#res b');
        assert.deepEqual(await results(page), ['Got it on a second try', '✓ Showed it', '✓ Showed it']);
        const again = await page.evaluate(() => window.__events.filter((e) => e.ev === 'sim_check').map((e) => e.meta.firstTry));
        assert.deepEqual(again, [false, false, false], 'a replay is never sent as a first try');
        await page.waitForTimeout(400);   // the double-tap guard
        await page.click('#act .go'); await page.waitForSelector('#act .go:has-text("See your badges")');
        await page.waitForTimeout(400); await page.click('#act .go');
        assert.deepEqual(await badges(page), ['Got it on a second try', 'Showed it', 'Showed it']);
        await shot(page, `${w}-badges`);
        await page.waitForTimeout(800);
        assert.deepEqual(firsts(await recordOf(uid)), { 'l1-know': 0, 'l1-call': 1, 'l1-change': 1 });

        // The teacher sees the first result, not the second.
        await t.goto(`${base}/#reports`); await t.reload();
        await t.locator('button:has-text("Skills Labs"):visible').first().click({ timeout: 20000 });
        await t.locator('main button:has-text("Make the Call"):visible').first().click();
        const n = (await db.collection(`artifacts/${APP}/classroom_members`).where('classroomCode', '==', CODE).get()).size;
        await until(async () => { const x = await t.evaluate(() => document.querySelector('main').innerText); return new RegExp(`Know it\\s*\\(0 of ${n} right\\)`).test(x) && new RegExp(`Call it\\s*\\(${n} of ${n} right\\)`).test(x); }, 'the report shows the first tries');
        await shot(t, `${w}-report`);
        await t.context().close();

        // Clear my badges: this screen only.
        await page.click('#rv');
        await page.reload(); await ready(page); await page.waitForTimeout(500);
        assert.deepEqual(await badges(page), ['Not yet', 'Not yet', 'Not yet']);
        const kept = await recordOf(uid);
        assert.equal(kept.completed, true);
        assert.equal(JSON.parse(kept.state).got.call, 2);

        // Another device: the same record, an empty browser store.
        await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('mtc-')) localStorage.removeItem(k); });
        await page.reload(); await ready(page);
        await until(async () => (await badges(page))[1] === 'Showed it', 'the badges come back from the record');
        assert.deepEqual(await badges(page), ['Got it on a second try', 'Showed it', 'Showed it']);

        // The next student on this device.
        await page.evaluate(() => window.AuthCore.auth.signOut());
        await page.reload();
        await until(async () => { const u = await uidOf(page); return u && u !== uid; }, 'a new student');
        await until(async () => (await badges(page)).every((t) => t === 'Not yet'), 'an empty start');
        await page.waitForTimeout(800);
        assert.equal(await recordOf(await uidOf(page)), undefined, 'nothing of the last student is saved to the next');
        assert.deepEqual(page.errors, []);
        await page.context().close();
    });
}

test('Level 1 with the keyboard only', { skip, timeout: 120000 }, async () => {
    const page = await open(1366, 650);
    await page.goto(base + URL_); await ready(page);
    const p = player(page, { keyboard: true });
    await p.press('#home [data-play]'); await page.waitForSelector('#act [data-s]'); await p.press('#act [data-s]');
    await flight(p); await jordan(p, 'bus');
    await page.waitForSelector('#res b');
    assert.deepEqual(await results(page), ['✓ Showed it', '✓ Showed it', '✓ Showed it']);
    assert.deepEqual(page.errors, []);
    await page.context().close();
});

test('Present mode saves nothing', { skip, timeout: 120000 }, async () => {
    const page = await teacherPage();
    await page.goto(`${base}${URL_}#present`);
    await page.waitForSelector('#present[aria-pressed="true"]', { timeout: 15000 });
    const p = player(page, { fits: false });
    await page.click('#home [data-play]'); await page.waitForSelector('#act [data-s]'); await page.click('#act [data-s]');
    await flight(p); await jordan(p, 'bus');
    await page.waitForSelector('#res b');
    await shot(page, 'present');
    await sleep(2500);
    assert.equal(await recordOf(TEACHER.uid), undefined, 'no progress saved');
    assert.deepEqual(await page.evaluate(() => window.__events.map((e) => e.ev)), ['present_mode']);
    assert.equal(await page.locator('#ag-rating').count(), 0, 'no rating card');
    await page.click('#nav [data-home]');
    await page.click('#present');
    assert.deepEqual(await badges(page), ['Not yet', 'Not yet', 'Not yet'], 'the class\'s badges go when it is off');
    assert.deepEqual(page.errors, []);
    await page.context().close();
});
