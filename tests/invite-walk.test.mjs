// INVITE A COLLEAGUE WALK (AA-186, IC1, 2026-12-23), end to end on the real dashboard, a lesson
// page and teacher sign-up, against the LOCAL Firebase emulators.
//
//   npm run test:invite-walk   (starts the auth + firestore emulators, runs this file)
//
//   1. Mr. Bell (Social Intelligence finished by 3 of 4) sees the one-time ask on What's next;
//      Copy a message to send opens the sheet with the exact words and his class's lesson; Copy
//      message puts the whole link on the clipboard and only then says so. A colleague opens the
//      pasted link signed out, signs up from that page and makes a class: signupSource is
//      invite:social-intelligence, and the real rollup counts her and her class as Teacher invite.
//   2. The ask: once only (Not now, and after a reload); never beside "Next step".
//   3. The avatar menu, by keyboard, at 1366 and 390 wide: 44 px targets, axe, focus comes back;
//      her edits are copied; Ctrl+C by hand copies a working link; Share only on a phone; a copy
//      that fails never says Copied; signed out (the preview), the landing lead's lesson.
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST. IC1_SHOTS=<dir>
// saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:invite-walk)' : false;
const SHOTS = process.env.IC1_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const BELL = { uid: 'ic1_bell', email: 'ic1-bell@school.test', password: 'ic1-password-1', name: 'Mr. Bell', code: 'CBELLX', className: '3rd period' };
const WORDS = "I've been using Allgood Academy with my students and thought of you. It's free, and students don't need an account. Here's one to try: ";
const SI = '/jsh/digital-decisions-lab/social-intelligence/';
const TAGS = (id) => `?utm_source=teacher&utm_medium=invite&utm_campaign=${id}`;
const FULL = `${WORDS}Social Intelligence https://allgoodacademy.com${SI}${TAGS('social-intelligence')}`;
const COPIED = 'Copied. Paste it into an email or a message.';
let srv, base, browser, db, FieldValue, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const fsAdmin = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    ({ FieldValue } = fsAdmin);
    initializeApp({ projectId: APP }, 'invite-walk');
    db = fsAdmin.getFirestore(getApp('invite-walk'));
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

    const root = db.doc(`artifacts/${APP}`);
    await getAuth(getApp('invite-walk')).createUser({ uid: BELL.uid, email: BELL.email, password: BELL.password, displayName: BELL.name, emailVerified: true });
    await root.collection('users').doc(BELL.uid).set({ role: 'teacher', displayName: BELL.name, email: BELL.email, isGuest: false, classroomCode: BELL.code, teacherConsent: { acceptedAt: Date.now() - 20 * 864e5 } });
    await root.collection('classrooms').doc(BELL.code).set({ teacherUid: BELL.uid, teacherName: BELL.name, name: BELL.className, createdAt: new Date(Date.now() - 20 * 864e5), assignedModules: ['social-intelligence'] });
    const at = Date.now() - 2 * 864e5;
    for (let i = 0; i < 4; i++) {
        const uid = `ic1_kid${i}`, done = i < 3, ts = fsAdmin.Timestamp.fromMillis(at + i * 60000);
        await root.collection('users').doc(uid).set({ role: 'student', displayName: `Student ${i}`, classroomCode: BELL.code, isGuest: true });
        await root.collection('classroom_members').doc(`${BELL.code}_${uid}`).set({ uid, classroomCode: BELL.code, displayName: `Student ${i}`, joinedAt: new Date(at - 3600e3) });
        await root.collection('sessions').doc(`ic1_${uid}`).set({ uid, role: 'student', isGuest: true, module: 'social-intelligence', gameName: 'Social Intelligence', stream: 'core', classroomCode: BELL.code, maxStep: done ? 7 : 3, stepsTotal: 7, completed: done, activeMs: 600000, startedAt: ts, lastSeenAt: ts, lastActionAt: ts });
        await db.doc(`artifacts/${APP}/users/${uid}/module_progress/social-intelligence`).set({ highestUnlocked: done ? 6 : 2, lastUpdated: ts });
        if (done) await db.doc(`artifacts/${APP}/users/${uid}/game_scores/social-intelligence`).set({ gameName: 'Social Intelligence', completed: true, percentage: 80, lastUpdated: ts });
    }
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(viewport = { width: 1366, height: 768 }, extra = {}) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1, permissions: ['clipboard-read', 'clipboard-write'], ...extra });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        return r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host) ? r.continue() : r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    return ctx;
}
function watchErrors(page) {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource: net::ERR_FAILED/.test(m.text())) errors.push(`console.error: ${m.text()}`); });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const signedIn = (page) => page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready && window.AAInvite, null, { timeout: 25000 });
const clip = (page) => page.evaluate(() => navigator.clipboard.readText());
const status = (page) => page.evaluate(() => document.getElementById('inv-stat').textContent);
const said = (page, text) => page.waitForFunction((t) => document.getElementById('inv-stat').textContent === t, text, { timeout: 5000 });
const NS = (o = {}) => ({ tried: 1, codeShown: 1, reportsSeen: Date.now() - 864e5, ...o });
async function bell(viewport, ns = NS(), extra = {}) {
    const ctx = await context(viewport, extra);
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript((v) => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); if (!localStorage.getItem('aa_ns_v1')) localStorage.setItem('aa_ns_v1', v); } catch (e) { /* */ } }, JSON.stringify(ns));
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, BELL);
    await page.goto(`${base}/#home`);
    await signedIn(page);
    return { ctx, page, errors };
}
const again = async (page) => { await page.goto(`${base}/?visit=${Date.now()}#home`); await signedIn(page); };
const nxCard = (page) => page.waitForFunction(() => { const c = document.getElementById('ns-card'); return c && !c.hidden && c.querySelector('[data-ns="nx-assign"]'); }, null, { timeout: 20000 });
async function targets(page, sels, width) {
    for (const s of sels) {
        const b = await page.locator(s).boundingBox();
        assert.ok(b && b.height >= 44 && b.width >= 44, `${s} is at least 44 px (${JSON.stringify(b)})`);
        assert.ok(b.x >= 0 && b.x + b.width <= width + 0.5, `${s} fits at ${width} wide`);
    }
}
async function axe(page, sel) {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    // With reduced motion every change is a 0.01 ms transition (design-tokens.css), so for one frame a
    // button just enabled still reads as faded. Scan what is on screen once they have finished.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((x) => x.effect && x.effect.getComputedTiming().endTime !== Infinity).map((x) => x.finished)));
    const v = await page.evaluate(async (s) => (await window.axe.run(s, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`), sel);
    assert.deepEqual(v, [], `axe on ${sel}`);
}
const events = async (action) => (await db.collection(`artifacts/${APP}/events`).where('uid', '==', BELL.uid).get()).docs.map((d) => d.data()).filter((e) => e.event === 't_action' && e.meta.action === action);
async function stored(action, source) {
    for (let i = 0; i < 40; i++) { const e = (await events(action)).find((x) => x.meta.source === source); if (e) return e; await new Promise((r) => setTimeout(r, 250)); }
    assert.fail(`${action} (${source}) was recorded`);
}

test('IC1: copy from the ask, a colleague opens the link signed out and signs up, and counts as Teacher invite', { skip, timeout: 300000 }, async () => {
    const { ctx, page, errors } = await bell();
    await nxCard(page);
    assert.match(await page.locator('.ns-inv').innerText(), /^Know another teacher who\u2019d like this\?\s*Copy a message to send\s*Not now/);
    await targets(page, ['[data-ns="inv-go"]', '[data-ns="inv-later"]'], 1366);
    await axe(page, '#ns-card');
    await shot(page, '1-ask-1366');
    await page.click('[data-ns="inv-go"]');
    await page.waitForSelector('#inv-sheet[open]');
    assert.equal(await page.inputValue('#inv-msg'), `${WORDS}Social Intelligence allgoodacademy.com${SI}`, 'the exact words, the lesson his class finished, a short link');
    assert.equal(await status(page), '');
    await page.click('[data-inv="copy"]');
    await said(page, COPIED);
    const text = await clip(page);
    assert.equal(text, FULL);
    await shot(page, '2-sheet-copied-1366');
    for (const s of ['invite_open', 'invite_copied']) {
        const e = await stored(s, 'next');
        assert.equal(e.stream, 'teacher');
        assert.deepEqual(e.meta, { action: s, source: 'next', itemId: 'social-intelligence' });
    }
    // The ask is answered: it goes, and focus lands on the card.
    await page.keyboard.press('Escape');
    await page.waitForSelector('.ns-inv', { state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement.dataset.ns), 'nx-assign');
    assert.deepEqual(errors, []);
    await ctx.close();

    // The colleague: another browser, signed out, the link as it was pasted.
    const link = new URL(text.match(/https:\S+$/)[0]);
    const ctx2 = await context();
    const p2 = await ctx2.newPage();
    await p2.goto(`${base}${link.pathname}${link.search}`);
    assert.ok(await p2.title(), 'the lesson opens');
    await p2.click('#start [data-mode="read"]');   // the Lab's own first question
    await p2.locator('.ab-bar .t-out:visible').first().click();
    await p2.waitForSelector('#btn-email-mode', { state: 'visible', timeout: 20000 });
    await p2.click('#btn-email-mode');
    await p2.fill('#teacher-email', 'ic1-new@school.test');
    await p2.fill('#teacher-password', 'ic1-password-2');
    await p2.click('#btn-email-submit');
    await p2.waitForSelector('#btn-create-class', { state: 'visible', timeout: 20000 });
    await p2.check('#teacher-consent-checkbox');
    await p2.fill('#setup-class-name', 'Period 1');
    await p2.click('#btn-create-class');
    await signedIn(p2);
    const u = (await db.collection(`artifacts/${APP}/users`).where('email', '==', 'ic1-new@school.test').get()).docs[0].data();
    assert.equal(u.signupSource, 'invite:social-intelligence');
    assert.ok(!JSON.stringify(u).includes(BELL.uid) && !JSON.stringify(u).includes(BELL.code), 'nothing says who sent it');
    await ctx2.close();

    // Insider's own rollup.
    const { createRollups } = require('../functions/rollups.js');
    const { buildCatalog } = await import('../functions/shared/insider-registry.mjs');
    await createRollups({ db, appId: APP, FieldValue, loadCatalog: async () => buildCatalog(require('../functions/shared/modules-registry.json')), log: { info() {}, error() {} } }).run({ by: 'test' });
    const g = (await db.doc(`artifacts/${APP}/insider_summary/growth`).get()).data();
    const inv = g.ranges['7'].sources.find((x) => x.group === 'invite');
    assert.deepEqual([inv.label, inv.teacherSignups, inv.classes], ['Teacher invite', 1, 1]);
});

test('IC1: the ask is once only, and never beside the Next step card', { skip, timeout: 300000 }, async () => {
    const { ctx, page, errors } = await bell({ width: 390, height: 844 });
    await nxCard(page);
    await targets(page, ['[data-ns="inv-go"]', '[data-ns="inv-later"]'], 390);
    await page.locator('.ns-inv').scrollIntoViewIfNeeded();
    await shot(page, '3-ask-390');
    await page.focus('[data-ns="inv-later"]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.ns-inv', { state: 'detached' });
    assert.ok(await page.locator('#ns-card').isVisible(), 'the What\'s next card itself stays');
    assert.ok(await page.evaluate(() => document.querySelector('#ns-card').contains(document.activeElement)), 'focus stays on the card');
    await again(page);
    await nxCard(page);
    assert.equal(await page.locator('.ns-inv').count(), 0, 'not on the next visit');
    // Shown once and left alone: also not again.
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('aa_ns_v1')); delete s.inviteAsked; localStorage.setItem('aa_ns_v1', JSON.stringify(s)); });
    await again(page);
    await page.waitForSelector('.ns-inv');
    await again(page);
    await nxCard(page);
    assert.equal(await page.locator('.ns-inv').count(), 0);
    // Getting started still waiting (Reports not opened yet): that card, and no ask.
    await page.evaluate(() => localStorage.setItem('aa_ns_v1', JSON.stringify({ tried: 1, codeShown: 1 })));
    await again(page);
    await page.waitForFunction(() => { const c = document.getElementById('ns-card'); return c && !c.hidden && /Next step/.test(c.textContent); }, null, { timeout: 10000 });
    assert.equal(await page.locator('.ns-inv').count(), 0);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('aa_ns_v1')).inviteAsked), undefined, 'and it isn\'t used up');
    assert.deepEqual(errors, []);
    await ctx.close();
});

for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    test(`IC1: from the avatar menu by keyboard, edited, at ${vp.width} wide`, { skip, timeout: 300000 }, async () => {
        const phone = vp.width === 390;
        const { ctx, page, errors } = await bell(vp, NS({ inviteAsked: 1 }), phone ? { hasTouch: true, isMobile: true } : {});
        if (phone) await page.evaluate(() => { navigator.share = async (d) => { window.__shared = d; }; });
        await page.focus('#sc-av');
        await page.keyboard.press('Enter');
        await page.waitForSelector('#sc-acct [data-t="invite"]');
        await targets(page, ['#sc-acct [data-t="invite"]'], vp.width);
        await shot(page, `4-menu-${vp.width}`);
        for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement.dataset.t === 'invite')); i++) await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await page.waitForSelector('#inv-sheet[open]');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'inv-h');
        await targets(page, ['[data-inv="close"]', '[data-inv="copy"]', '#inv-msg', ...(phone ? ['[data-inv="share"]'] : [])], vp.width);
        await axe(page, '#inv-sheet');
        assert.equal(await page.locator('[data-inv="share"]').isVisible(), phone, 'Share only on a phone');
        await shot(page, `5-sheet-${vp.width}`);
        // Her own words, then Copy message.
        await page.fill('#inv-msg', `Hi Sam! Try allgoodacademy.com${SI}. See you Monday`);
        await page.focus('#inv-msg');
        await page.keyboard.press('Tab');
        if (phone) await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await said(page, COPIED);
        const edited = `Hi Sam! Try https://allgoodacademy.com${SI}${TAGS('social-intelligence')}. See you Monday`;
        assert.equal(await clip(page), edited);
        assert.equal((await stored('invite_copied', 'menu')).meta.itemId, 'social-intelligence');
        // Changed since: no longer "Copied".
        await page.focus('#inv-msg');
        await page.keyboard.type('!');
        assert.equal(await status(page), '');
        // Copied by hand: still a link that works.
        await page.fill('#inv-msg', `allgoodacademy.com${SI}`);
        await page.focus('#inv-msg');
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Control+C');
        assert.equal(await clip(page), `https://allgoodacademy.com${SI}${TAGS('social-intelligence')}`);
        if (phone) {
            await page.click('[data-inv="share"]');
            assert.deepEqual(await page.evaluate(() => window.__shared), { text: `https://allgoodacademy.com${SI}${TAGS('social-intelligence')}` });
        }
        // The clipboard API refused: the old way still works; both refused, it never says Copied.
        const before = (await events('invite_copied')).length;
        await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); });
        await page.fill('#inv-msg', 'By the old way');
        await page.click('[data-inv="copy"]');
        await said(page, COPIED);
        assert.equal(await clip(page), 'By the old way');
        await page.evaluate(() => { document.execCommand = () => false; });
        await page.click('[data-inv="copy"]');
        await said(page, 'That didn\u2019t copy. Select the message and copy it yourself.');
        await page.waitForTimeout(1000);
        assert.equal((await events('invite_copied')).length, before + 1, 'only the one that copied is counted');
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.activeElement.id === 'sc-av');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('IC1: signed out, in the teacher preview: the landing lead\'s lesson', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); } catch (e) { /* */ } });
    await page.goto(`${base}/#home`);
    await page.waitForFunction(() => window.agDash && window.agDash.settled && window.AAInvite && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 });
    await page.click('#sc-av');
    await page.click('#sc-acct [data-t="invite"]');
    await page.waitForSelector('#inv-sheet[open]');
    const want = await page.evaluate(() => { const r = window.agDash.registry.find((m) => m.id === window.agDash.start.lead); return `${r.name} allgoodacademy.com${r.url}`; });
    assert.equal(await page.inputValue('#inv-msg'), WORDS + want);
    assert.deepEqual(errors, []);
    await ctx.close();
});
