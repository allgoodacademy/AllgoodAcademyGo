// THE LIVE KIT'S WALKS, the shared part (AA-189, TL2; the code is AA-188's): a server for public/, the
// real pages against the LOCAL auth + Firestore emulators, a teacher, students on their own devices,
// axe on every screen. tests/teach-live-walk.test.mjs (The Dig), tests/privacy-live-walk.test.mjs
// and tests/rwr-live-walk.test.mjs use it. LIVE_SHOTS=<dir> saves screenshots.
//
//   before(async () => { if (!skip) await setUp(); }); after(tearDown);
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
export const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run it with its npm script)' : false;
export const SHOTS = process.env.LIVE_SHOTS || '';
const ROOT = fileURLToPath(new URL('../../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
export const APP = 'allgood-academy', PW = 'tl1-password-1';
export const LAPTOP = { width: 1366, height: 650 }, PHONE = { width: 390, height: 780 };
export const D = (p) => db.doc(`artifacts/${APP}/${p}`);
export let srv, base, browser, db, adminAuth, authCore, AXE;
const gstatic = new Map();

export async function setUp() {
    if (skip) return;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMU;
    const app = require('firebase-admin/app').initializeApp({ projectId: APP }, 'live-walk');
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
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'content-length': body.length });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
}
export async function tearDown() { if (browser) await browser.close(); if (srv) srv.close(); }

export async function device(size, { role = 'student', light = false } = {}) {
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
    await ctx.addInitScript((r) => { try { localStorage.setItem('ag_role', r); localStorage.setItem('ag_space_seen', '1'); if (!localStorage.getItem('walk-quiet')) { localStorage.setItem('walk-quiet', '1'); localStorage.setItem('aa_jodi_voice', 'read'); } if (r === 'teacher') localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } }, role);
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'warning') warned.push(m.text()); });
    return { ctx, page, errors, warnings: () => warned };
}
// Jodi is off in these walks unless a test asks for her.
export const listening = (d) => d.ctx.addInitScript(() => { try { if (localStorage.getItem('walk-quiet') === '1') { localStorage.setItem('walk-quiet', '0'); localStorage.removeItem('aa_jodi_voice'); } } catch (e) { /* about:blank */ } });
export const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
export async function axe(page, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    // The pages' reduced-motion rule gives everything a .01ms transition, so a colour that is inherited
    // takes a few frames to settle when the board changes between light and dark. Wait for it.
    await page.evaluate(async () => { for (let i = 0, still = 0; i < 60 && still < 3; i++) { await new Promise((r) => requestAnimationFrame(r)); still = document.getAnimations().some((a) => a.playState === 'running' && a instanceof CSSTransition) ? 0 : still + 1; } });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
    const wide = await page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth <= w ? [] : [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 6).map((e) => `${e.tagName}#${e.id}.${e.className}`); });
    assert.deepEqual(wide, [], `${label} scrolls sideways`);
}
export const until = async (fn, what) => { for (let i = 0; i < 300; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(what); };
export const uidOf = async (page) => { await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser, null, { timeout: 30000 }); return page.evaluate(() => window.AuthCore.auth.currentUser.uid); };
// The board moves the moment she presses; the record follows on the wire, so a check waits for it.
export const counted = async (code, stop, round) => { await until(async () => (((await live(code)) || {}).counts || {})[stop]?.[round], `${stop} ${round} is saved`); return live(code); };
export const live = async (code) => (await D(`classrooms/${code}/live/now`).get()).data();
export const ballots = async (code) => (await db.collection(`artifacts/${APP}/classrooms/${code}/live_ballots`).get()).docs;

// A fresh uid each run, so the walk can run again on emulators that are still up.
export const RUN = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
export async function teacher(name, codes, size = LAPTOP, assigned = { assignedSims: ['the-dig'] }) {
    const uid = `${name}${name.startsWith('uat-test') ? '-' : '_'}${RUN}`;   // a UAT-TEST address holds no underscore (site-config.js isUatTeacher)
    const email = `${uid}@example.com`;
    await adminAuth.createUser({ uid, email, password: PW, emailVerified: true });
    for (const [i, c] of codes.entries()) await D(`classrooms/${c}`).set({ teacherUid: uid, teacherName: 'Ms. Rivera', name: `Period ${i + 2} · Digital Citizenship`, createdAt: new Date(Date.now() - 864e5 * (9 - i)), ...assigned });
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
let nicks = 0;
export async function member(code, size, opts) {
    const name = `Nick-${String(++nicks).padStart(3, '0')}`;
    const d = await device(size, opts);
    await d.page.goto(`${base}/privacy/`);
    await d.page.addScriptTag({ url: `${base}/js/auth-core.js`, type: 'module' });
    await d.page.waitForFunction(() => window.AuthCore);
    await d.page.evaluate(() => window.AuthCore.anonymousSessionOnly());
    const uid = await uidOf(d.page);
    await D(`users/${uid}`).set({ role: 'student', classroomCode: code }, { merge: true });
    await D(`classroom_members/${code}_${uid}`).set({ classroomCode: code, uid, nickname: name, joinedAt: new Date() });
    return { ...d, uid, name };
}
export const tap = async (d, letter) => { await d.page.click(`.lk-opts [data-l="${letter}"]`); };
// The site nav is put away on a seat, so "Leave class" has to be there, on screen and uncovered, whatever the seat says (NV1).
export const canLeave = async (d) => {
    const why = await d.page.evaluate(() => {
        const a = document.querySelector('.lk-seat .lk-leave'); if (!a) return 'no Leave class link';
        // On their own, the seat steps aside for the lesson and the site nav is back.
        if (a.closest('.lk-seat').hidden) return [...document.querySelectorAll('.ab-bar a[href="/"]')].some((e) => e.checkVisibility()) ? '' : 'the seat is put away and the site nav is not back';
        const r = a.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.height < 44 || r.top < 0 || r.right > innerWidth ? `Leave class is cut off or small: ${JSON.stringify(r)}` : top !== a ? 'Leave class is covered' : a.getAttribute('href') === '/' ? '' : 'Leave class goes somewhere else';
    });
    if (why) throw new Error(`a seat screen with no way out: ${why}`);
};
export const seatSays = async (d, re) => { await d.page.waitForFunction((s) => new RegExp(s).test((document.querySelector('#lk-scr') || {}).textContent || ''), re.source, { timeout: 30000 }); await canLeave(d); };
export const boardSays = (page, sel, text, ms = 30000) => page.waitForFunction(([s, t]) => ((document.querySelector(s) || {}).textContent || '').includes(t), [sel, text], { timeout: ms });

// ---- MISSION CONTROL (AA-217) ------------------------------------------------------------------------
// The board never shows a student's name: every nickname in these walks is Nick-<n>.
export const nameless = async (page, label) => assert.doesNotMatch(await page.evaluate(() => document.documentElement.outerHTML), /Nick-\d/, `no name on the board: ${label}`);
// The board's last screen, for the students: the takeaway, no report, no word about skills.
export async function boardEnd(page) {
    await page.waitForSelector('.mc-end');
    const says = await page.evaluate(() => document.querySelector('.mc-end').textContent);
    assert.match(says, /^Mission complete/); assert.match(says, /your report is in Mission Control/);
    assert.doesNotMatch(says, /skill|Look again|First vote|Only you see/i); assert.equal(await page.locator('.lk-rep, .lk-sum').count(), 0, 'no report on the board');
    await nameless(page, 'the end');
}
// The teacher's private view, a second page of the same sign-in (her phone), at Mission Control's #live.
export async function privateView(T, size = PHONE) {
    const page = await T.ctx.newPage(); page.setDefaultTimeout(30000); await page.setViewportSize(size);
    page.on('pageerror', (e) => T.errors.push(`private view: ${e}`));
    await page.goto(`${base}/#live`); await page.waitForSelector('#pane-live .lv');
    const says = (sel, text, ms) => boardSays(page, `#pane-live ${sel}`, text, ms);
    const rows = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#pane-live .lv-t:not(.lv-r) tbody tr')].map((r) => [r.querySelector('th').textContent, [...r.querySelectorAll('td')].map((d) => d.textContent)])));
    // Whether, never what: none of the choices on the board, and no letter, is anywhere in it.
    const secret = async (board) => {
        const html = await page.evaluate(() => document.querySelector('#pane-live').innerHTML);
        for (const w of (board ? await board.locator('.lk-big li > span').allTextContents() : []).filter((x) => x.trim().length > 3)) assert.ok(!html.includes(w.trim()), `the private view never says a choice: ${w}`);
        assert.doesNotMatch(html, /picked|pick=|data-pick|>\s*[A-F]\s*</);
    };
    return { page, says, rows, secret, axe: (label) => axe(page, `the private view, ${label}`), shot: (name) => shot(page, name) };
}
