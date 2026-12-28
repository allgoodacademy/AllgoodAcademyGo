// THE DIG KEEPS HER PLACE (AA-180, LD2): the real dashboard and the real sim in a browser, at
// 1366x650 and 390x780, against the LOCAL Firebase emulators.
//
//   npm run test:dig-walk
//
//   a student        leaves The Dig after Case 2; Home shows it first under Keep going, "2 of 7
//                    steps done"; Resume opens Case 3 (no intro, and opening it counts no step);
//                    another device with the same save reads the same place; she finishes; Home
//                    reads Done and "Start here" is back; a later visit starts at the beginning.
//   start over       takes her to the first screen, and her place moves only once she guesses again.
//   Red Mesa         a skipped Challenge resumes at Red Mesa, not at the Challenge.
//   a slow read      a place that arrives after she began digging is kept, not written over.
//   unreadable       another version, broken text or an unknown answer: the beginning.
//   a teacher        signed in, presenting or not, and a preview visitor: nothing saved or resumed.
//   the warm-up      (AA-221) the wall shows once after the intro, survives a reload, is skipped with
//                    Skip to Case 1, and only her own dig report reads it back.
//   other sims       a saved step on another simulation changes nothing on Home.
// DIG_SHOTS=<dir> saves screenshots. Skips without Playwright or the emulator.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:dig-walk)' : false;
const SHOTS = process.env.DIG_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const APP = 'allgood-academy';
const DIG = '/simulations/the-dig/';
const SIZES = [{ width: 1366, height: 650 }, { width: 390, height: 780 }];
const opts = { skip, timeout: 120000 };

let srv, base, browser, db, adminAuth, authCore;
before(async () => {
    if (skip) return;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMU;
    const { initializeApp, getApp } = require('firebase-admin/app');
    initializeApp({ projectId: APP }, 'dig-walk');
    db = require('firebase-admin/firestore').getFirestore(getApp('dig-walk'));
    adminAuth = require('firebase-admin/auth').getAuth(getApp('dig-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator, signInWithEmailAndPassword as walkSignIn } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`)
        + '\nwindow.__signIn = (e, p) => walkSignIn(auth, e, p).then((c) => c.user.uid);\n';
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

async function device(size = SIZES[0], { role = 'student', lead = 'the-dig' } = {}) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const errors = [];
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.addInitScript(([r, l]) => { try {
        if (r && !localStorage.getItem('ag_role')) localStorage.setItem('ag_role', r);
        localStorage.setItem('aa_lead_v1', l); localStorage.setItem('aa_jodi_voice', 'read');
    } catch (e) { /* */ } }, [role, lead]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    return { ctx, page, errors };
}
const uidOf = async (page) => { await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser, null, { timeout: 20000 }); return page.evaluate(() => window.AuthCore.auth.currentUser.uid); };
const ref = (uid, id = 'the-dig') => db.doc(`artifacts/${APP}/users/${uid}/module_progress/${id}`);
const placeOf = async (uid) => { const d = (await ref(uid).get()).data(); return d && { v: d.v, step: d.step, stepsTotal: d.stepsTotal, state: d.state && JSON.parse(d.state), completed: d.completed, keys: Object.keys(d).sort() }; };
const until = async (fn, what) => { for (let i = 0; i < 100; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(what); };
const sessionsOf = async (uid) => (await db.collection(`artifacts/${APP}/sessions`).where('uid', '==', uid).get()).docs.map((d) => d.data()).filter((s) => s.module === 'the-dig');
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 });
const home = async (page) => {
    await page.goto(`${base}/`);
    await settled(page);
    return page.evaluate(() => {
        const s = document.querySelector('#sc-hero-in .sc-slide');
        const txt = (q) => ((s.querySelector(q) || {}).textContent || '').trim();
        const going = [...document.querySelectorAll('#sc-home-rows .sc-card')].filter((c) => (c.querySelector('.w') || {}).textContent === 'Keep going');   // in Up next (AA-206)
        const tile = document.querySelector('.sc-card[data-id="the-dig"]');
        return { eyebrow: txt('.sc-eyebrow'), title: txt('h1'), prog: txt('.sc-hprog'), btn: txt('.sc-btns a.go span:not(.sr)'),
            shelf: going.map((c) => c.dataset.id),
            tile: tile ? ((tile.querySelector('.sc-badge') || {}).textContent || '') : null, tileLine: tile ? (tile.querySelector('.sc-cap .s') || {}).textContent : '',
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    });
};
const RIGHT = { meet: 'no', first: 'bottom', log: 'stone', sea: 'sea', gone: 'ext', cut: 'younger' };
const onCase = (page, n) => page.waitForFunction((k) => new RegExp(`^Case ${k} of`).test((document.querySelector('#pbody .tag') || {}).textContent || '') && document.querySelector('#lock'), n, { timeout: 20000 });
const guess = async (page, id, v = RIGHT[id]) => { await page.check(`input[name=g][value="${v}"]`, { force: true }); await page.click('#lock'); await page.waitForSelector('#next'); };
const redMesa = async (page) => {
    for (const n of [1, 2, 3, 4]) await page.click(`.ord button[data-n="${n}"]`);
    await page.click('#cn');
    for (const [n, v] of [[1, 'water'], [2, 'land'], [3, 'water']]) await page.click(`.env button[data-n="${n}"][data-v="${v}"]`);
    await page.click('#cn');
    await page.check('input[name=g][value="layers"]', { force: true });
    await page.click('#cn');
    await page.waitForSelector('#fin');
};
// The start screen, with her record read (or known not to be): long enough for a resume to have happened.
const stillAtStart = async (page) => { await page.waitForSelector('#skip'); await uidOf(page); await page.waitForTimeout(2500); assert.equal(await page.evaluate(() => document.documentElement.dataset.mode), 'start'); };
// A student with a place already saved.
async function saved(doc, size) {
    const d = await device(size);
    await d.page.goto(`${base}/`);
    await settled(d.page);
    const uid = await uidOf(d.page);
    await ref(uid).set({ lastUpdated: new Date(), ...doc });
    return { ...d, uid };
}
const place = (picks, more = {}) => ({ v: '1', step: Object.keys(picks).length + (more.sat ? 1 : 0), stepsTotal: 7, state: JSON.stringify({ level: 'mixed', picks, sat: 0, ...more }) });

for (const size of SIZES) test(`${size.width}: leave after Case 2, Keep going, Resume at Case 3, finish, Done`, opts, async () => {
    const { ctx, page, errors } = await device(size);
    let h = await home(page);
    assert.equal(h.eyebrow, 'Start here');
    await page.click('#sc-hero-in .sc-slide:not([hidden]) a.sc-btn.go');
    await page.waitForURL(`**${DIG}`);
    await page.click('#skip');
    const uid = await uidOf(page);
    await onCase(page, 1);
    await guess(page, 'meet', 'same');
    await page.click('#next');
    await onCase(page, 2);
    await guess(page, 'first');
    await until(async () => ((await placeOf(uid)) || {}).step === 2, 'Case 2 is saved');
    assert.deepEqual(await placeOf(uid), { v: '1', step: 2, stepsTotal: 7, state: { level: 'mixed', picks: { meet: 'same', first: 'bottom' }, sat: 0 }, completed: undefined, keys: ['lastUpdated', 'state', 'step', 'stepsTotal', 'v'] });

    h = await home(page);
    assert.deepEqual([h.eyebrow, h.title, h.prog, h.btn], ['Keep going', 'The Dig', '2 of 7 steps done', 'Resume']);
    assert.equal(h.shelf[0], 'the-dig');
    assert.equal(h.tileLine, '2 of 7 steps done');
    assert.equal(h.overflow, false);
    await shot(page, `home-keep-going-${size.width}`);

    // Resume: Case 3, not the intro. Opening it is not a step; the first thing she does is.
    await page.click('#sc-hero-in .sc-slide:not([hidden]) a.sc-btn.go');
    await page.waitForURL(`**${DIG}`);
    await onCase(page, 3);
    assert.match(await page.textContent('.pickup'), /Welcome back\. You finished 2 of 6 cases\./);
    assert.ok((await page.locator('#over').boundingBox()).height >= 44, 'Start over is 44px tall');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
    await shot(page, `resume-case-3-${size.width}`);
    await page.waitForTimeout(1500);
    const steps = (await sessionsOf(uid)).map((s) => Number(s.maxStep) || 0).sort();
    assert.ok(steps.every((s) => s <= 2), `opening it again counts no step: ${steps}`);
    // Case 2's reveal is still there behind Back, with her own guess.
    await page.click('#back');
    await page.waitForSelector('#next');
    await page.click('#next');
    for (const [k, id] of [[3, 'log'], [4, 'sea'], [5, 'gone'], [6, 'cut']]) { await onCase(page, k); await guess(page, id); await page.click('#next'); }
    await redMesa(page);
    await until(async () => ((await placeOf(uid)) || {}).completed === true, 'the finish is saved');
    assert.equal((await placeOf(uid)).step, 7);
    await until(async () => (await sessionsOf(uid)).some((s) => s.completed === true && s.summary && s.summary.cases === 6 && s.summary.predictionsMatched === 5), 'the session finishes with both visits\' guesses');

    h = await home(page);
    assert.equal(h.eyebrow, 'Start here');
    assert.equal(h.title, 'The Dig');
    assert.ok(!h.shelf.includes('the-dig'));
    assert.match(h.tile, /Done/);
    await shot(page, `home-done-${size.width}`);
    // A finished dig starts at the beginning, and a second one never takes Done away.
    await page.goto(base + DIG);
    await stillAtStart(page);
    await page.click('#skip');
    await onCase(page, 1);
    await guess(page, 'meet');
    await page.waitForTimeout(800);
    assert.deepEqual([(await placeOf(uid)).step, (await placeOf(uid)).completed], [7, true]);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('another device signed in as the same student opens at the same Case', opts, async () => {
    // A save code is an email and password on the same uid (/js/student-save.js); so is this.
    const email = `dig-${Date.now()}@example.com`;
    const { uid } = await adminAuth.createUser({ email, password: 'walk-password-1' });
    await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', isGuest: true, displayName: 'Rae' });
    await ref(uid).set({ lastUpdated: new Date(), ...place({ meet: 'no', first: 'bottom' }) });
    const { ctx, page, errors } = await device();
    await page.goto(`${base}/`);
    await uidOf(page);
    assert.equal(await page.evaluate((e) => window.__signIn(e, 'walk-password-1'), email), uid);
    const h = await home(page);
    assert.deepEqual([h.eyebrow, h.title, h.prog], ['Keep going, Rae', 'The Dig', '2 of 7 steps done']);
    await page.goto(base + DIG);
    await onCase(page, 3);
    await guess(page, 'log');
    await until(async () => (await placeOf(uid)).step === 3, 'and it saves there');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Start over: the first screen, and her place moves only with a new guess', opts, async () => {
    const { ctx, page, uid, errors } = await saved(place({ meet: 'no', first: 'bottom' }));
    await page.goto(base + DIG);
    await onCase(page, 3);
    await page.click('#over');
    await page.waitForSelector('#skip');
    assert.equal((await placeOf(uid)).step, 2, 'nothing is lost by the press itself');
    await page.check('input[name=lv][value="explorer"]', { force: true });
    await page.click('#skip');
    await onCase(page, 1);
    await guess(page, 'meet');
    await until(async () => (await placeOf(uid)).step === 1, 'the new dig is saved');
    assert.deepEqual((await placeOf(uid)).state, { level: 'explorer', picks: { meet: 'no' }, sat: 0 });
    assert.equal((await placeOf(uid)).stepsTotal, 6, 'Grades 3 to 5: five Cases and Red Mesa');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('the Challenge skipped: back at Red Mesa', opts, async () => {
    const five = { meet: 'no', first: 'bottom', log: 'stone', sea: 'sea' };
    const { ctx, page, uid, errors } = await saved(place(five));
    await page.goto(base + DIG);
    await onCase(page, 5);
    await guess(page, 'gone');
    await page.click('#next');
    await page.click('#sit');
    await until(async () => (await placeOf(uid)).step === 6, 'the skip is saved');
    await page.goto(base + DIG);
    await page.waitForSelector('.pickup');
    assert.match(await page.textContent('#pbody'), /You finished the cases\..*Red Mesa/s);
    await redMesa(page);
    await until(async () => (await placeOf(uid)).completed === true, 'finished');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a place that arrives late is kept, not written over', opts, async () => {
    const { ctx, page, uid, errors } = await saved(place({ meet: 'same', first: 'top', log: 'wood' }));
    let open;
    const gate = new Promise((r) => { open = r; });
    await ctx.route('**/js/auth-core.js*', async (r) => { await gate; await r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }); });
    await page.goto(base + DIG, { waitUntil: 'commit' });
    await page.click('#skip');
    await onCase(page, 1);
    await guess(page, 'meet');
    open();
    await until(async () => (await placeOf(uid)).state.picks.meet === 'no', 'her new guess is saved');
    assert.deepEqual((await placeOf(uid)).state.picks, { meet: 'no', first: 'top', log: 'wood' });
    assert.equal((await placeOf(uid)).step, 3);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a place it cannot read, or from another version, starts at the beginning', opts, async () => {
    const good = place({ meet: 'no', first: 'bottom' });
    const { ctx, page, uid, errors } = await saved(good);
    for (const bad of [{ ...good, v: '0' }, { ...good, state: '{oops' }, { step: 2, stepsTotal: 7 }, place({ meet: 'purple' }), place({ nope: 'no' }), place({ meet: 'no' }, { level: 'expert' }), { ...good, state: 'null' }]) {
        await ref(uid).set({ lastUpdated: new Date(), ...bad });
        await page.goto(base + DIG);
        await stillAtStart(page);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a teacher, presenting or not, and a teacher preview: nothing saved, nothing resumed', opts, async () => {
    const email = `dig-teacher-${Date.now()}@example.com`;
    const { uid } = await adminAuth.createUser({ email, password: 'walk-password-1' });
    await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'teacher', displayName: 'Ms. Walk' });
    const t = await device(SIZES[0], { role: '' });
    await t.page.goto(base + DIG);
    await uidOf(t.page);
    await t.page.evaluate((e) => window.__signIn(e, 'walk-password-1'), email);
    for (const url of [`${DIG}?mode=solo`, `${DIG}#present`]) {
        await t.page.goto('about:blank');
        await t.page.goto(base + url);
        await t.page.waitForSelector('#present', { state: 'visible', timeout: 20000 });
        assert.equal(await t.page.evaluate(() => document.body.classList.contains('present')), url.endsWith('#present'));
        await t.page.waitForTimeout(1500);
        await t.page.click('#skip');
        await onCase(t.page, 1);
        await guess(t.page, 'meet');
        await t.page.click('#next');
        await onCase(t.page, 2);
        await guess(t.page, 'first');
        await t.page.waitForTimeout(1500);
        assert.equal(await placeOf(uid), undefined, `${url} saves nothing`);
        if (!url.endsWith('#present')) continue;
        // On a board there is no before-and-after box, so Jodi's older Red Mesa line is still hers to say (AA-221).
        await t.page.click('#next'); for (const id of ['log', 'sea', 'gone', 'cut']) { await guess(t.page, id); await t.page.click('#next'); }
        await redMesa(t.page);
        assert.equal(await t.page.locator('.ba').count(), 0); assert.match(await t.page.textContent('#pbody'), /top to bottom, with no help/);
    }
    assert.deepEqual(t.errors, []);
    await t.ctx.close();

    const p = await device(SIZES[0], { role: 'teacher' });
    await p.page.goto(base + DIG);
    const guest = await uidOf(p.page);
    await ref(guest).set({ lastUpdated: new Date(), ...place({ meet: 'no', first: 'bottom' }) });
    await p.page.reload();
    await stillAtStart(p.page);
    await p.page.click('#skip');
    await onCase(p.page, 1);
    await guess(p.page, 'meet', 'cliff');
    await p.page.waitForTimeout(1500);
    assert.deepEqual((await placeOf(guest)).state.picks, { meet: 'no', first: 'bottom' }, 'a preview writes nothing');
    await p.ctx.close();
});

// The warm-up wall (AA-221), playing alone: once, after the intro and before Case 1.
const line = (page) => page.$$eval('.ba>p', (ps) => ps.map((p) => p.textContent));
const toMesa = async (page) => { for (const id of Object.keys(RIGHT)) { await guess(page, id); await page.click('#next'); } };
for (const size of SIZES) test(`${size.width}: the warm-up wall shows once before Case 1, not again after a reload, and only the dig report reads it back`, opts, async () => {
    const { ctx, page, errors } = await device(size);
    await page.goto(base + DIG);
    await page.click('#go'); await page.click('#filmgo');
    await page.waitForSelector('.wwall');
    const uid = await uidOf(page);
    const names = () => page.$$eval('.wwall button', (bs) => bs.map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
    const n = () => page.$$eval('.wwall .n', (b) => b.map((x) => x.textContent));
    assert.match((await names()).join(' / '), /Tan rock.*footprint \/ Green rock.*fern \/ Gray rock.*trilobite/);
    const h = await page.$$eval('.wwall button', (bs) => bs.map((b) => b.getBoundingClientRect().height));
    assert.ok(Math.min(...h) >= 44 && h[1] > h[0] * 1.5 && h[1] > h[2] * 1.5, `green is clearly the thickest: ${h}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
    // By keyboard: pick, undo the first (and every pick after it), pick again.
    await page.focus('[data-w="gray"]'); await page.keyboard.press('Enter');
    assert.match(await page.textContent('[data-w="gray"]'), /^\s*Gray rock with a trilobite, picked 1/);
    assert.match(await page.textContent('.warmup [data-st]'), /^1 of 3 tapped\. Tap again to undo\.$/);
    await page.click('[data-w="tan"]'); assert.deepEqual(await n(), ['2', '', '1']);
    await page.click('[data-w="gray"]'); assert.deepEqual(await n(), ['', '', '']);
    assert.equal(await page.isDisabled('#warmgo'), true);
    await page.waitForTimeout(600); assert.equal(await placeOf(uid), undefined, 'an unfinished wall saves nothing');
    for (const w of ['green', 'gray', 'tan']) await page.click(`[data-w="${w}"]`);
    assert.equal(await page.textContent('.warmup [data-st]'), "No right or wrong shown yet. You'll find out at Red Mesa.");
    await until(async () => ((await placeOf(uid)) || {}).state, 'the finished wall is saved');
    assert.deepEqual([(await placeOf(uid)).step, (await placeOf(uid)).state], [0, { level: 'mixed', picks: {}, sat: 0, warm: ['green', 'gray', 'tan'] }]);
    await shot(page, `warm-up-${size.width}`);
    // A reload: the start screen, and the intro goes straight to Case 1.
    await page.reload(); await stillAtStart(page);
    await page.click('#go'); await page.click('#filmgo'); await onCase(page, 1);
    await toMesa(page); await redMesa(page);
    assert.deepEqual(await line(page), ["At the start, on the warm-up wall: you picked the thickest layer as the oldest. Thick doesn't mean old.", 'On Red Mesa: you started at the bottom and got all four in order.']);
    await until(async () => (await placeOf(uid)).completed === true, 'finished');
    assert.deepEqual((await placeOf(uid)).state.warm, ['green', 'gray', 'tan']);
    // One Jodi's take, the box's own. Her older line ("top to bottom") is not shown and not played, even with her voice on.
    const played = []; page.on('request', (r) => { const m = /the-dig\/((?:mesa|warm)-[a-z]+)-/.exec(r.url()); if (m) played.push(m[1]); });
    const takes = () => page.$$eval('#pbody .jodi p', (p) => p.map((x) => x.textContent));
    assert.deepEqual([(await takes()).length, /top to bottom, with no help/.test(await page.textContent('#pbody'))], [1, false]);
    await page.click('#voice'); assert.equal(await page.getAttribute('#voice', 'aria-pressed'), 'true');
    await until(async () => played.length, 'the box\'s own line plays'); await page.waitForTimeout(600); assert.deepEqual([...new Set(played)], ['warm-switch']);
    assert.deepEqual(await page.$$eval('#pbody .hear', (b) => b.map((x) => x.dataset.line)), ['warm.switch']);
    // Kept to herself: no event and no session says it.
    const evs = (await db.collection(`artifacts/${APP}/events`).where('uid', '==', uid).get()).docs.map((d) => JSON.stringify(d.data())).join('');
    assert.doesNotMatch(evs + JSON.stringify(await sessionsOf(uid)), /warm|"tan"|"gray"/);
    // Try Red Mesa again, top first: not yet.
    await page.click('#again');
    for (const k of [4, 3, 2, 1]) await page.click(`.ord button[data-n="${k}"]`);
    await page.click('#cn');
    for (const [k, v] of [[1, 'water'], [2, 'land'], [3, 'water']]) await page.click(`.env button[data-n="${k}"][data-v="${v}"]`);
    await page.click('#cn'); await page.check('input[name=g][value="layers"]', { force: true }); await page.click('#cn');
    await page.waitForSelector('#fin');
    assert.equal((await line(page))[1], 'On Red Mesa: not yet. Try it again, starting at the bottom.');
    // Not a perfect read: her other line has no clash, so it stays, and plays.
    assert.equal((await takes()).length, 2); await until(async () => played.includes('warm-notyet'), 'the box\'s line plays by itself');
    assert.deepEqual(await page.$$eval('#pbody .hear', (b) => b.map((x) => x.dataset.line)), ['warm.notyet', 'mesa.some']);
    await page.click('.hear[data-line="mesa.some"]'); await until(async () => played.includes('mesa-some'), 'her other line plays'); assert.ok(!played.includes('mesa-all'));
    // Back to Read: the same screen says nothing by itself.
    await page.click('#voice'); played.length = 0; await page.click('#again'); await redMesa(page); await page.waitForTimeout(600); assert.deepEqual(played, []);
    // A finished dig opened again: the wall is not asked twice.
    await page.goto(base + DIG); await stillAtStart(page);
    await page.click('#go'); await page.click('#filmgo'); await onCase(page, 1);
    assert.deepEqual(errors, []);
    await ctx.close();
});
test('Skip to Case 1 skips the wall too; an old saved place loads; starting over never loses a place to the wall', opts, async () => {
    const a = await device();
    await a.page.goto(base + DIG); await a.page.click('#skip'); await onCase(a.page, 1);
    assert.equal(await a.page.locator('.wwall').count(), 0);
    await toMesa(a.page); await redMesa(a.page);
    assert.equal((await line(a.page))[0], "You didn't get to the warm-up today.");
    assert.deepEqual(a.errors, []); await a.ctx.close();

    const b = await saved(place({ meet: 'no', first: 'bottom' }));   // saved before AA-221: no `warm`
    await b.page.goto(base + DIG); await onCase(b.page, 3);
    await b.page.click('#over'); await b.page.click('#go'); await b.page.click('#filmgo'); await b.page.waitForSelector('.wwall');
    for (const w of ['gray', 'green', 'tan']) await b.page.click(`[data-w="${w}"]`);
    await b.page.waitForTimeout(800);
    assert.deepEqual([(await placeOf(b.uid)).step, (await placeOf(b.uid)).state.picks], [2, { meet: 'no', first: 'bottom' }], 'her old place stays until a new guess');
    await b.page.click('#warmgo'); await onCase(b.page, 1); await guess(b.page, 'meet');
    await until(async () => (await placeOf(b.uid)).step === 1, 'the new dig is saved');
    assert.deepEqual((await placeOf(b.uid)).state, { level: 'mixed', picks: { meet: 'no' }, sat: 0, warm: ['gray', 'green', 'tan'] });
    assert.deepEqual(b.errors, []); await b.ctx.close();
});

test('another simulation with a saved step looks the same as before', opts, async () => {
    const { ctx, page, uid } = await saved(place({ meet: 'no' }));
    await ref(uid).delete();
    await ref(uid, 'water-cycle').set({ step: 2, stepsTotal: 6, lastUpdated: new Date() });
    const h = await home(page);
    assert.equal(h.eyebrow, 'Start here');
    assert.deepEqual(h.shelf, []);
    await ctx.close();
});
