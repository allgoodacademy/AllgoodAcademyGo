// TEACH IT LIVE WALK (AA-188, TL1, 2026-12-23): the real board, the real student pages, the real
// Home and /join/, against the LOCAL Firebase emulators.
//
//   npm run test:teach-live
//
//   1. THIRTY STUDENTS AT ONCE: 28 in the lobby, everyone votes twice, three drop off and come back,
//      two join late, everyone finishes alone. The board's counts equal what was tapped, every time.
//   2. At 1366x650 and 390x780: a teacher with two classes picks one; a student joins with the code
//      and lands in the lesson, another uses the card on Home; the teacher reloads mid-vote; Count
//      hands; their own pace, back together, End class; the report, the ballots gone, the counts
//      kept; Keep going on Home; axe on every screen.
//   3. A class that never presses End: over after 3 hours, on every screen.
//   4. Who sees the button: not a visitor, a student, or a teacher with no class; Present as before.
// Skips (does not fail) without Playwright or the emulator. LIVE_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teach-live)' : false;
const SHOTS = process.env.LIVE_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy', PW = 'tl1-password-1', DIG = '/simulations/the-dig/';
const LAPTOP = { width: 1366, height: 650 }, PHONE = { width: 390, height: 780 };
const D = (p) => db.doc(`artifacts/${APP}/${p}`);
let srv, base, browser, db, adminAuth, authCore, AXE;
const gstatic = new Map();

before(async () => {
    if (skip) return;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMU;
    const app = require('firebase-admin/app').initializeApp({ projectId: APP }, 'teach-live-walk');
    db = require('firebase-admin/firestore').getFirestore(app);
    adminAuth = require('firebase-admin/auth').getAuth(app);
    AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator, signInWithEmailAndPassword as walkSignIn } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`)
        + '\nwindow.__signIn = (e, p) => walkSignIn(auth, e, p).then((c) => c.user.uid);\n';
    assert.match(authCore, /connectAuthEmulator\(auth/); assert.match(authCore, /connectFirestoreEmulator\(db/);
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

async function device(size, { role = 'student', light = false } = {}) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce', deviceScaleFactor: SHOTS && !light ? 2 : 1 });
    const errors = [], warned = [];
    await ctx.route('**/*', async (r) => {
        const rq = r.request(), url = rq.url(), u = new URL(url);
        if (light && ['image', 'media', 'font'].includes(rq.resourceType())) return r.abort();
        if (u.host === 'www.gstatic.com') {   // the SDK, fetched once for all the devices
            if (!gstatic.has(url)) gstatic.set(url, r.fetch().then(async (x) => ({ status: x.status(), contentType: 'text/javascript', body: await x.body() })));
            return r.fulfill(await gstatic.get(url));
        }
        if (url.startsWith(base) || u.host === EMU || u.host === AUTH_EMU) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.addInitScript((r) => { try { localStorage.setItem('ag_role', r); localStorage.setItem('aa_jodi_voice', 'read'); if (r === 'teacher') localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } }, role);
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'warning') warned.push(m.text()); });
    return { ctx, page, errors, warnings: () => warned };
}
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
async function axe(page, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
    const wide = await page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth <= w ? [] : [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 6).map((e) => `${e.tagName}#${e.id}.${e.className}`); });
    assert.deepEqual(wide, [], `${label} scrolls sideways`);
}
const until = async (fn, what) => { for (let i = 0; i < 300; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(what); };
const uidOf = async (page) => { await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser, null, { timeout: 30000 }); return page.evaluate(() => window.AuthCore.auth.currentUser.uid); };
// The board moves the moment she presses; the record follows on the wire, so a check waits for it.
const counted = async (code, stop, round) => { await until(async () => (((await live(code)) || {}).counts || {})[stop]?.[round], `${stop} ${round} is saved`); return live(code); };
const live = async (code) => (await D(`classrooms/${code}/live/now`).get()).data();
const ballots = async (code) => (await db.collection(`artifacts/${APP}/classrooms/${code}/live_ballots`).get()).docs;

// A fresh uid each run, so the walk can run again on emulators that are still up.
const RUN = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
async function teacher(name, codes, size = LAPTOP) {
    const uid = `${name}_${RUN}`;
    const email = `${uid}@example.com`;
    await adminAuth.createUser({ uid, email, password: PW, emailVerified: true });
    for (const [i, c] of codes.entries()) await D(`classrooms/${c}`).set({ teacherUid: uid, teacherName: 'Ms. Rivera', name: `Period ${i + 2}`, createdAt: new Date(Date.now() - 864e5 * (9 - i)), assignedSims: ['the-dig'] });
    if (codes.length) await D(`teacher_free_class/${uid}`).set({ firstClassCode: codes[0], createdAt: new Date() });
    if (codes.length > 1) await D(`teacher_plans/${uid}`).set({ plan: 'pro', proUntil: new Date(Date.now() + 30 * 864e5) });
    await D(`users/${uid}`).set({ role: 'teacher', displayName: 'Ms. Rivera', email, ...(codes[0] ? { classroomCode: codes[0] } : {}), teacherConsent: { acceptedAt: new Date(), version: 'v1' } });
    const d = await device(size, { role: 'teacher' });
    await d.page.goto(`${base}/404.html`).catch(() => {});
    await d.page.goto(`${base}/privacy/`);
    await d.page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await d.page.waitForFunction(() => window.__signIn);
    await d.page.evaluate(([e, p]) => window.__signIn(e, p), [email, PW]);
    return { ...d, uid };
}
// A signed-in student on their own device, already in the class.
async function member(code, size, opts) {
    const d = await device(size, opts);
    await d.page.goto(`${base}/privacy/`);
    await d.page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await d.page.waitForFunction(() => window.AuthCore);
    await d.page.evaluate(() => window.AuthCore.anonymousSessionOnly());
    const uid = await uidOf(d.page);
    await D(`users/${uid}`).set({ role: 'student', classroomCode: code }, { merge: true });
    await D(`classroom_members/${code}_${uid}`).set({ classroomCode: code, uid, nickname: 'Student', joinedAt: new Date() });
    return { ...d, uid };
}
const sit = (d, code) => d.page.goto(`${base}${DIG}#live=${code}`);
const tap = async (d, letter) => { await d.page.click(`.lk-opts [data-l="${letter}"]`); };
const seatSays = (d, re) => d.page.waitForFunction((s) => new RegExp(s).test((document.querySelector('#lk-scr') || {}).textContent || ''), re.source, { timeout: 30000 });
const boardSays = (page, sel, text, ms = 30000) => page.waitForFunction(([s, t]) => ((document.querySelector(s) || {}).textContent || '').includes(t), [sel, text], { timeout: ms });
const startLive = async (page) => { await page.goto(`${base}${DIG}`); await page.waitForSelector('#teach', { timeout: 30000 }); };
const redMesa = async (page) => {
    for (const n of [1, 2, 3, 4]) await page.click(`.ord button[data-n="${n}"]`);
    await page.click('#cn');
    for (const [n, v] of [[1, 'water'], [2, 'land'], [3, 'water']]) await page.click(`.env button[data-n="${n}"][data-v="${v}"]`);
    await page.click('#cn');
    await page.check('input[name=g][value="layers"]', { force: true });
    await page.click('#cn');
    await page.waitForSelector('#fin');
};

// A vote lands, the connection drops before the student's device hears so, and the device sends it
// again after voting has closed. That one is refused; the screen must still show the vote that counted.
test('a vote that landed as the connection dropped still shows as theirs', { skip, timeout: 120000 }, async () => {
    const CODE = `ACK${RUN}`;
    const T = await teacher('tl_ack', [CODE]);
    const kids = await Promise.all(Array.from({ length: 5 }, () => member(CODE, { width: 390, height: 780 }, { light: true })));
    await startLive(T.page); await T.page.click('#teach'); await T.page.waitForSelector('#lk-go');
    await Promise.all(kids.map((k) => sit(k, CODE)));
    await boardSays(T.page, '#lk-here', '5 students are here');
    await T.page.click('#lk-go'); await T.page.click('#filmgo');
    await Promise.all(kids.map(async (k) => { await k.page.waitForSelector('.lk-opts'); await tap(k, 'A'); }));
    await boardSays(T.page, '#lk-n', '5 of 5 answered');
    const k = kids[0], ballot = D(`classrooms/${CODE}/live_ballots/${k.uid}`);
    await until(async () => (await ballot.get()).data().pick === 'A', 'the first letter is in');
    await k.page.waitForTimeout(500);
    let blocked = 0;
    await k.page.route(/Write\/channel/, (r) => { blocked += 1; return r.abort(); });
    await tap(k, 'C');
    await until(async () => blocked > 0, 'the second letter is held on the device');
    await ballot.update({ pick: 'C' });   // what the server has once the vote has landed
    await T.page.click('#lk-show'); await T.page.waitForSelector('#lk-talk');
    await k.page.unroute(/Write\/channel/);
    await until(async () => k.warnings().some((w) => /vote not counted/.test(w)), 'the repeat is refused');
    await k.page.waitForTimeout(500);
    await seatSays(k, /You picked C/);
    await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});
test('thirty students at once: two votes, three drop and come back, two join late, all finish alone, every count right', { skip, timeout: 420000 }, async () => {
    const CODE = `LOAD${RUN}`, N = 30;
    const T = await teacher('tl_load', [CODE]);
    const kids = [];
    for (let i = 0; i < N; i += 6) kids.push(...await Promise.all(Array.from({ length: Math.min(6, N - i) }, () => member(CODE, { width: 390, height: 780 }, { light: true }))));
    await startLive(T.page);
    await T.page.click('#teach');
    await T.page.waitForSelector('#lk-go');
    await Promise.all(kids.slice(0, 28).map((k) => sit(k, CODE)));
    await boardSays(T.page, '#lk-here', '28 students are here');
    await T.page.click('#lk-go');
    await T.page.waitForSelector('#filmgo'); await T.page.click('#filmgo');
    await T.page.waitForSelector('#lk-show');
    // Case 1, first vote: everyone taps at once, and a third of them change their minds.
    const want = async (r, letters) => { const o = r.order[r.stopId], out = Object.fromEntries(o.map((c) => [c, 0])); letters.forEach((l) => { out[o['ABCD'.indexOf(l)]] += 1; }); return out; };
    const p1 = kids.slice(0, 28).map((k, i) => 'ABCD'[i % 4]);
    await Promise.all(kids.slice(0, 28).map(async (k, i) => { await k.page.waitForSelector('.lk-opts'); if (i % 3 === 0) await tap(k, 'ABCD'[(i + 1) % 4]); await tap(k, p1[i]); }));
    await boardSays(T.page, '#lk-n', '28 of 28 answered');
    // "Answered" is true from a first tap: wait for the changed minds to arrive too, or the count below
    // would rightly be of the letters that did.
    const landed = (ks, letters, round) => until(async () => { const b = new Map((await ballots(CODE)).map((x) => [x.id, x.data()])); return ks.every((k, i) => { const x = b.get(k.uid); return x && x.round === round && x.pick === letters[i]; }); }, `every last letter of vote ${round} is in`);
    await landed(kids.slice(0, 28), p1, 1);
    // Three drop off with their votes in; two join late.
    const dropped = [2, 9, 17];
    for (const i of dropped) { await kids[i].ctx.setOffline(true); await seatSays(kids[i], /Reconnecting/); }
    await Promise.all(kids.slice(28).map((k) => sit(k, CODE)));
    await boardSays(T.page, '#lk-n', '28 of 30 answered');
    await Promise.all(kids.slice(28).map((k) => k.page.waitForSelector('.lk-opts')));
    await tap(kids[28], 'A'); p1.push('A');
    await boardSays(T.page, '#lk-n', '29 of 30 answered');
    await T.page.click('#lk-show'); await T.page.waitForSelector('#lk-talk');
    let r = await counted(CODE, 'meet', 'r1');
    assert.deepEqual(r.counts.meet.r1, await want(r, p1), 'first vote: the counts are the taps, dropped students included');
    assert.match(await T.page.textContent('#lk-talk'), /Talk it over, 1 minute/);
    await T.page.click('#lk-talk'); await T.page.waitForSelector('#lk-again');
    for (const i of dropped) { await kids[i].ctx.setOffline(false); await seatSays(kids[i], new RegExp(`Talk it over.*You picked ${p1[i]}`)); }
    // Second vote: most land on one answer.
    await T.page.click('#lk-again');
    const p2 = kids.map((k, i) => (i % 5 === 0 ? 'B' : 'A'));
    await Promise.all(kids.map(async (k, i) => { await seatSays(k, /Vote again/); await tap(k, p2[i]); }));
    await boardSays(T.page, '#lk-n', '30 of 30 answered');
    await landed(kids, p2, 2);
    await T.page.click('#lk-show'); await T.page.waitForSelector('#lk-check');
    r = await counted(CODE, 'meet', 'r2');
    assert.deepEqual(r.counts.meet.r2, await want(r, p2), 'second vote'); assert.deepEqual(r.counts.meet.r1, await want(r, p1), 'the first vote is kept beside it');
    const kept = (await D(`classrooms/${CODE}/live_results/${r.run}`).get()).data();
    assert.deepEqual([kept.counts, kept.here], [r.counts, 30]);
    assert.doesNotMatch(JSON.stringify(kept), new RegExp(kids.map((k) => k.uid).join('|')), 'no student id in what is kept');
    await T.page.click('#lk-check');
    await Promise.all(kids.map((k) => seatSays(k, /Jodi's take/)));
    // On their own, from Case 2: all 30 finish.
    await T.page.click('[data-lk="own"]');
    await boardSays(T.page, '#lk-pace', 'Still on the cases30');
    const RIGHT = { first: 'bottom', log: 'stone', sea: 'sea', gone: 'ext', cut: 'younger' };
    const solo = async (k) => {
        await k.page.waitForSelector('#lock', { timeout: 30000 });
        assert.match(await k.page.textContent('#pbody .tag'), /^Case 2 of/);
        for (const id of Object.keys(RIGHT)) { await k.page.check(`input[name=g][value="${RIGHT[id]}"]`, { force: true }); await k.page.click('#lock'); await k.page.click('#next'); }
        await redMesa(k.page);
    };
    for (let i = 0; i < N; i += 10) await Promise.all(kids.slice(i, i + 10).map(solo));
    await boardSays(T.page, '#lk-pace', 'Finished30', 150000);   // 30 whole lessons' saves, one emulator
    await T.page.click('#lk-end');
    await T.page.waitForSelector('.lk-rep');
    await until(async () => (await ballots(CODE)).length === 0, 'every ballot is deleted at the end');
    for (const k of kids) {
        const d = (await D(`users/${k.uid}/module_progress/the-dig`).get()).data();
        assert.equal(d.completed, true); assert.deepEqual(JSON.parse(d.state).live, ['meet'], 'the class\'s Case is a place, not a guess');
        assert.equal(JSON.parse(d.state).picks.meet, undefined);
    }
    const scores = await db.collectionGroup('game_scores').get();
    scores.docs.filter((d) => kids.some((k) => d.ref.path.includes(k.uid))).forEach((d) => assert.ok(!JSON.stringify(d.data()).includes('live'), 'no live vote in a score'));
    assert.deepEqual([T, ...kids].flatMap((x) => x.errors), []);
    await Promise.all([T, ...kids].map((x) => x.ctx.close()));
});

for (const size of [LAPTOP, PHONE]) {
    const at = size === LAPTOP ? '1366' : '390';
    test(`at ${at}: two classes, join by code and from Home, reload mid-vote, Count hands, own pace, End class`, { skip, timeout: 240000 }, async () => {
        const [A, B] = [`WA${at[0]}${RUN}`, `WB${at[0]}${RUN}`];
        const T = await teacher(`tl_walk_${at}`, [A, B], size), t = T.page;
        const said = [];
        await t.exposeFunction('walkEvent', (a, m) => said.push([a, m]));
        await t.addInitScript(() => { let v; Object.defineProperty(window, 'Telemetry', { configurable: true, get: () => v, set: (x) => { v = x; const go = () => { if (!x.teacher || x.teacher.walk) return; const f = x.teacher.action; x.teacher.action = (a, m) => { window.walkEvent(a, m); return f.call(x.teacher, a, m); }; x.teacher.walk = 1; }; go(); setTimeout(go, 0); } }); });
        // A student already in class B has Home open before anything starts.
        const homer = await member(B, size), h = homer.page;
        await h.goto(`${base}/`);
        await h.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
        assert.equal(await h.locator('.sc-livecard').count(), 0);
        // The dashboard's lesson page has the button too, and it asks which class and who is digging.
        await t.goto(`${base}/#home`);
        await t.waitForFunction(() => window.agTeacher && window.agTeacher.ready, null, { timeout: 30000 });
        await t.locator('.sc-card[data-id="the-dig"]').first().click();
        const dash = t.locator('#sc-detail a:has-text("Teach it live")');
        await dash.waitFor(); assert.equal(await dash.getAttribute('class'), 'sc-btn go'); assert.equal(await t.locator('#sc-detail .sc-btn.go').count(), 1, 'one main button');
        await axe(t, `the lesson page at ${at}`); await shot(t, `${at}-0-lesson-page`);
        await dash.click(); await t.waitForURL(/the-dig\/#teach$/); await t.waitForSelector('input[name="lk-group"]'); await t.waitForSelector('input[name="lk-class"]');
        await axe(t, `from the dashboard at ${at}`); await t.click('#lk-back'); await t.waitForSelector('#teach');
        await startLive(t);
        await axe(t, `the start screen at ${at}`); await shot(t, `${at}-1-start`);
        assert.equal(await t.evaluate(() => document.querySelector('#teach').className), 'cta');
        await t.click('#teach');
        await t.waitForSelector('input[name="lk-class"]');
        await axe(t, `pick a class at ${at}`); await shot(t, `${at}-2-class`);
        await t.check(`input[name="lk-class"][value="${B}"]`); await t.click('#lk-open');
        await t.waitForSelector('#lk-go');
        assert.match(await t.textContent('.lk-code'), new RegExp(B));
        assert.equal(await live(A), undefined, 'the other class is not live');
        // Home: the card arrives on its own, at the top.
        await h.waitForSelector('.sc-livecard a', { timeout: 30000 });
        assert.match(await h.textContent('.sc-livecard'), /Your class is live.*The Dig.*Join now/s);
        await axe(h, `Home with the card at ${at}`); await shot(h, `${at}-3-home-card`);
        await h.click('.sc-livecard a'); await seatSays(homer, /You're in\./); await axe(h, `the seat in the lobby at ${at}`);
        // /join/: the code and a nickname, straight into the lesson.
        const joiner = await device(size), j = joiner.page;
        await j.goto(`${base}/join/?c=${B}`);
        await j.click('button[data-ans="new"]');   // a device with nothing on it is asked first (AA-140)
        await j.fill('#nickname', 'Mia'); await j.click('#join-btn');
        await j.waitForURL(/the-dig\/#live=/, { timeout: 30000 }); await seatSays(joiner, /You're in\./);
        // Four more in the room.
        const more = []; for (let i = 0; i < 4; i++) { const m = await member(B, PHONE, { light: true }); await sit(m, B); more.push(m); }
        await boardSays(t, '#lk-here', '6 students are here');
        await axe(t, `the lobby at ${at}`); await shot(t, `${at}-4-lobby`);
        await t.click('#lk-go'); await seatSays(joiner, /Eyes on the board/);
        await t.waitForSelector('#filmgo'); await shot(t, `${at}-5-film`); await t.click('#filmgo');
        await t.waitForSelector('#lk-show');
        const six = [homer, joiner, ...more];
        await Promise.all(six.map((s) => s.page.waitForSelector('.lk-opts')));
        await axe(j, `the question at ${at}`);
        await j.focus('.lk-opts [data-l="A"]'); await j.keyboard.press('b');
        assert.equal(await j.getAttribute('.lk-opts [data-l="B"]', 'aria-pressed'), 'true', 'B on the keyboard');
        await shot(j, `${at}-6-seat-vote`);
        assert.equal(await t.isDisabled('#lk-show'), true);
        await tap(homer, 'A'); await tap(more[0], 'C');
        await boardSays(t, '#lk-n', '3 of 6 answered');
        // The board reloads mid-vote, and the vote is still going.
        await t.reload(); await boardSays(t, '#lk-n', '3 of 6 answered');
        assert.equal((await live(B)).phase, 'vote');
        await tap(more[1], 'C'); assert.equal(await t.isDisabled('#lk-show'), true, 'four is not five');
        await tap(more[2], 'D'); await tap(more[3], 'D');
        await boardSays(t, '#lk-n', '6 of 6 answered');
        await axe(t, `the vote at ${at}`); await shot(t, `${at}-7-vote`);
        // A student's phone reloads: their pick is still theirs.
        await j.reload(); await j.waitForSelector('.lk-opts [data-l="B"][aria-pressed="true"]');
        await t.click('#lk-show'); await t.waitForSelector('#lk-talk'); await axe(t, `the answers at ${at}`); await shot(t, `${at}-8-answers`);
        assert.equal(await t.getAttribute('#lk-talk', 'class'), 'lk-cta'); assert.equal(await t.getAttribute('#lk-check', 'class'), 'lk-ghost');
        await seatSays(joiner, /Look at the board.*You picked B/); await shot(j, `${at}-9-seat-look`);
        await t.click('#lk-talk'); await t.waitForSelector('#lk-clock'); await axe(t, `talk it over at ${at}`); await shot(t, `${at}-10-talk`);
        const before30 = (await live(B)).until; await t.click('#lk-more'); await until(async () => (await live(B)).until === before30 + 30000, '30 more seconds');
        await t.click('#lk-again'); await seatSays(joiner, /Vote again/); await shot(j, `${at}-11-seat-again`);
        await Promise.all(six.map((s) => tap(s, 'A'))); await boardSays(t, '#lk-n', '6 of 6 answered');
        await t.click('#lk-show'); await t.waitForFunction(() => /First vote on the left/.test(document.querySelector('.lk-nudge')?.textContent || ''));
        await axe(t, `both votes at ${at}`); await shot(t, `${at}-12-both`);
        await t.click('#lk-check'); await t.waitForSelector('#lk-next'); await axe(t, `the rock at ${at}`); await shot(t, `${at}-13-rock`);
        await seatSays(joiner, /Jodi's take/); await axe(j, `the reveal at ${at}`); await shot(j, `${at}-14-seat-rock`);
        // Case 2 with hands: everyone agrees, so Check the rock is the main button.
        await t.click('#lk-next'); await t.waitForSelector('#lk-count'); await t.click('#lk-count');
        const right = (await live(B)).order.first.indexOf('bottom');
        await t.locator('.lk-hands input').nth(right).fill('9'); await t.locator('.lk-hands input').nth((right + 1) % 4).fill('1');
        await boardSays(t, '#lk-n', '10 hands'); await axe(t, `Count hands at ${at}`); await shot(t, `${at}-15-hands`);
        await t.reload(); await boardSays(t, '#lk-n', '10 hands');
        await t.click('#lk-show'); await t.waitForSelector('#lk-check'); assert.equal(await t.getAttribute('#lk-check', 'class'), 'lk-cta');
        await seatSays(joiner, /Your teacher counted hands/);
        await t.click('#lk-check'); await t.waitForSelector('#lk-next');
        // Their own pace, back together, and the end.
        await t.click('[data-lk="own"]'); await t.waitForSelector('#lk-pace'); await axe(t, `their own pace at ${at}`); await shot(t, `${at}-16-own`);
        await j.waitForSelector('#lock'); assert.match(await j.textContent('#pbody'), /Your turn, on your own.*Case 3 of/s); await axe(j, `on their own at ${at}`); await shot(j, `${at}-17-seat-own`);
        await t.click('#lk-bring'); await seatSays(joiner, /Jodi's take/);
        await t.click('#lk-next'); await j.waitForSelector('.lk-opts');
        await t.click('[data-lk="end"]'); await t.waitForSelector('.lk-rep'); await axe(t, `the report at ${at}`); await shot(t, `${at}-18-report`);
        const rows = await t.locator('.lk-sum tbody tr').allTextContents();
        assert.equal(rows.length, 2); assert.match(rows[1], /9 of 10No second vote/);
        await seatSays(joiner, /That's a wrap/); await axe(j, `the wrap at ${at}`); await shot(j, `${at}-19-seat-wrap`);
        await until(async () => (await ballots(B)).length === 0, 'the ballots are gone');
        assert.equal((await db.collection(`artifacts/${APP}/classrooms/${B}/live_results`).get()).size, 1);
        await j.click('[data-keep]'); await j.waitForSelector('#lock'); assert.match(await j.textContent('#pbody .tag'), /^Case 3 of/);
        // Home: no card, and The Dig at Case 3.
        await h.goto(`${base}/`); await h.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 30000 });
        await h.waitForTimeout(500); assert.equal(await h.locator('.sc-livecard').count(), 0);
        assert.match(await h.textContent('.sc-shelf:has(h2:text("Keep going"))').catch(() => h.textContent('#sc-hero-in')), /The Dig/); await shot(h, `${at}-20-home-after`);
        // What was sent: counts of the class only.
        assert.deepEqual(said.filter(([a]) => /^live_/.test(a)), [['live_start', { itemId: 'the-dig', count: 6 }], ['live_own_pace', { itemId: 'the-dig', stopsAnswered: 2, count: 6 }], ['live_end', { itemId: 'the-dig', stopsAnswered: 2, count: 6, rounds: 1 }]]);
        // Her class report has the counts.
        await D(`users/${T.uid}`).set({ classroomCode: B }, { merge: true });
        await t.goto(`${base}/#home`); await t.waitForFunction((c) => window.agTeacher && window.agTeacher.ready && window.agTeacher.code === c, B, { timeout: 30000 });
        await t.evaluate(() => window.agTeacher.openReport('the-dig'));
        await t.waitForSelector('[data-live-class]', { timeout: 20000 });
        assert.match(await t.textContent('[data-live-class]'), /Could they have met.*of 6.*of 6.*No second vote/s);
        await t.locator('[data-live-class]').scrollIntoViewIfNeeded(); await shot(t, `${at}-21-class-report`);
        assert.deepEqual([T, ...six].flatMap((x) => x.errors), []);
        await Promise.all([T, ...six].map((x) => x.ctx.close()));
    });
}

test('a class that never presses End is over after 3 hours, on every screen', { skip, timeout: 120000 }, async () => {
    const CODE = `NOEN${RUN}`, T = await teacher('tl_noend', [CODE]), s = await member(CODE, PHONE);
    await startLive(T.page); await T.page.click('#teach'); await T.page.waitForSelector('#lk-go');
    await sit(s, CODE); await seatSays(s, /You're in\./);
    await T.page.goto('about:blank'); await s.page.goto('about:blank');
    await D(`classrooms/${CODE}/live/now`).update({ changedAt: new Date(Date.now() - 3 * 3600e3 - 60000) });
    await sit(s, CODE); await seatSays(s, /Your class isn't live right now/);
    await s.page.goto(`${base}/`); await s.page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
    await s.page.waitForTimeout(600); assert.equal(await s.page.locator('.sc-livecard').count(), 0);
    await startLive(T.page); assert.equal(await T.page.textContent('#teach'), 'Teach it live');
    await T.page.click('#teach'); await T.page.waitForSelector('#lk-go');
    await until(async () => (await ballots(CODE)).length === 0, 'a new class clears what the old one left');
    // Not in this class: told to join, and nothing is written.
    const out = await device(PHONE); await sit(out, CODE); await seatSays(out, /Join the class first/); assert.equal((await ballots(CODE)).length, 0);
    assert.deepEqual([T, s, out].flatMap((x) => x.errors), []);
    await Promise.all([T, s, out].map((x) => x.ctx.close()));
});

test('who sees the button: a teacher with a class; not a visitor, a student or a teacher with none; Present is as before', { skip, timeout: 120000 }, async () => {
    const none = await teacher('tl_none', []), T = await teacher('tl_present', [`PRES${RUN}`]), s = await member(`PRES${RUN}`, LAPTOP), v = await device(LAPTOP);
    for (const x of [none, s, v]) { await x.page.goto(`${base}${DIG}`); await x.page.waitForSelector('#go'); await x.page.waitForTimeout(2500); assert.equal(await x.page.locator('#teach').count(), 0); assert.equal(await x.page.getAttribute('#go', 'class'), 'cta'); }
    await startLive(T.page);
    await T.page.click('#present'); assert.equal(await T.page.evaluate(() => document.body.classList.contains('present') && !document.documentElement.classList.contains('lk-live')), true);
    assert.equal(await live(`PRES${RUN}`), undefined, 'Present starts nothing live');
    // 200% zoom is the page at half the width: the lobby and a vote still fit and scroll.
    await T.page.click('#present'); await T.page.setViewportSize({ width: 683, height: 384 });
    await startLive(T.page); await T.page.click('#teach'); await T.page.waitForSelector('#lk-go'); await axe(T.page, 'the lobby at 200%');
    await T.page.locator('#lk-go').click(); await T.page.waitForSelector('#filmgo'); await T.page.click('#filmgo'); await T.page.waitForSelector('#lk-count'); await axe(T.page, 'the vote at 200%');
    await T.page.locator('#lk-count').click(); assert.ok(await T.page.locator('.lk-hands input').first().isVisible());
    assert.deepEqual([none, T, s, v].flatMap((x) => x.errors), []);
    await Promise.all([none, T, s, v].map((x) => x.ctx.close()));
});
