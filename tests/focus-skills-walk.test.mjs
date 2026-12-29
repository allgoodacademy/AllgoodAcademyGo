// CLASS FOCUS SKILLS WALK (AA-134, FS1, 2026-12-19): the work item's "Done means", in a real
// browser on the real dashboard and Mission Control, against the LOCAL Firebase emulators.
//
//   npm run test:focus-skills   (starts the auth + firestore emulators, runs this file)
//
//   2. Card step 3 "What should they work on?" -> Pick skills -> class type chips (Advisory / SEL,
//      6–8) -> Spot a scam + Pause before replying (a 4th pick is refused with the message) ->
//      Save -> users/{uid}.teaching.{code} holds the class type, classrooms/{code}.focus the ids
//      -> screen 2 shows Social Intelligence and Privacy & Security with Assign -> Assign opens
//      today's sheet and assigns -> the card moves to step 4 -> the Home strip shows both skills.
//   3. A teacher with an assignment and no focus gets the Comms dot and the focusask item ->
//      opening it opens the sheet -> after saving, the item is gone. A teacher shown a check-in
//      this week gets no focus ask; two "Not now"s stop it.
//   4. A student in that class sees "<Teacher> wants you to work on" first on Home, with the two
//      pills in student wording and those two Labs, every other shelf still there; a student in
//      a class with no focus sees today's Home.
//   5. A student account never receives a focusask item, even when the page offers one.
//   6. 1366×768, 1024×768, 390×844: the sheet scrolls inside itself with its footer in view,
//      every target is 44 px, keyboard only works, the sheet is announced (a modal dialog named
//      by its heading), focus returns to the opener, axe (WCAG 2.1 A/AA) finds nothing.
// Class creation is unchanged (1): tests/next-step-walk.test.mjs signs up and makes a class.
//
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST. FS1_SHOTS=<dir> saves
// screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:focus-skills)' : false;
const SHOTS = process.env.FS1_SHOTS || '';
let AXE = '';
try { AXE = require('node:fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = ''; }

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const PW = 'fs1-password-1';
const T = (k, name, code) => ({ uid: `fs1_${k}`, email: `fs1-${k}@example.com`, name, code });
const FOC = T('foc', 'Ms. Grant', 'FSFOC1');      // empty class: the card walk (2), then students (4)
const ASK = T('ask', 'Mr. Ames', 'FSASK1');       // assigned, no focus: the Comms ask (3)
const CHK = T('chk', 'Ms. Cho', 'FSCHK1');        // shown a check-in yesterday: no focus ask
const STP = T('stp', 'Mr. Stop', 'FSSTP1');       // two Not nows: stopped
const GEO = T('geo', 'Ms. Geo', 'FSGEO1');        // the geometry walk (6)
const NOF = T('nof', 'Mr. Plain', 'FSNOF1');      // a class with no focus (4)
const KID = { uid: 'fs1_kid', email: 'fs1-kid@example.com', name: 'Rosa' };
const KID2 = { uid: 'fs1_kid2', email: 'fs1-kid2@example.com', name: 'Theo' };
const VIEWPORTS = [{ width: 1366, height: 768 }, { width: 1024, height: 768 }, { width: 390, height: 844 }];

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'focus-skills-walk');
    db = getFirestore(getApp('focus-skills-walk'));
    adminAuth = getAuth(getApp('focus-skills-walk'));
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
            if (p === '/') p = '/dashboard/index.html';
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(await readFile(file));
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });

    const day = 864e5;
    const classes = {
        [FOC.code]: {},
        [ASK.code]: { assignedModules: ['digital-citizenship'] },
        [CHK.code]: { assignedModules: ['digital-citizenship'], asks: { checkinAt: Date.now() - day } },
        [STP.code]: { assignedModules: ['digital-citizenship'], asks: { focusLater: 2, focusStopIds: ['digital-citizenship'] } },
        [GEO.code]: {},
        [NOF.code]: { assignedModules: ['social-intelligence'] },
    };
    for (const t of [FOC, ASK, CHK, STP, GEO, NOF]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: PW, displayName: t.name, emailVerified: true }).catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
        await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, name: `${t.name.split(' ')[1]}'s 2nd period`, createdAt: new Date(), assignedModules: [], assignedGames: [], assignedSims: [], ...classes[t.code] });
    }
    for (const [k, code] of [[KID, FOC.code], [KID2, NOF.code]]) {
        await adminAuth.createUser({ uid: k.uid, email: k.email, password: PW }).catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${k.uid}`).set({ role: 'student', displayName: k.name, classroomCode: code });
        await db.doc(`artifacts/${APP}/classroom_members/${code}_${k.uid}`).set({ uid: k.uid, classroomCode: code, displayName: k.name, joinedAt: new Date() });
    }
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(viewport = { width: 1366, height: 768 }) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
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
const signedIn = (page) => page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready && window.AAFocus && window.AAFocus.ready(), null, { timeout: 25000 });
const waitCard = (page, re, timeout = 10000) => page.waitForFunction((src) => { const c = document.getElementById('ns-card'); return !!c && !c.hidden && new RegExp(src).test(c.textContent.replace(/\s+/g, ' ')); }, re.source, { timeout });
const sheetText = (page) => page.evaluate(() => { const d = document.getElementById('fx-sheet'); return d && d.open ? d.textContent.replace(/\s+/g, ' ').trim() : null; });
const waitSheet = (page, re, timeout = 10000) => page.waitForFunction((src) => { const d = document.getElementById('fx-sheet'); return !!d && d.open && new RegExp(src).test(d.textContent.replace(/\s+/g, ' ')); }, re.source, { timeout });
async function axe(page, selector, label) {
    assert.ok(AXE, 'axe-core is installed (npm ci)');
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), selector);
    assert.deepEqual(v, [], `axe on ${label}`);
}

async function signInAs(page, who, { role = 'teacher', ns = null } = {}) {
    await page.addInitScript(({ role, ns }) => {
        try {
            localStorage.setItem('ag_role', role); localStorage.setItem('ag_space_seen', '1');
            if (role === 'teacher') localStorage.setItem('ag_account', '1');
            if (ns) localStorage.setItem('aa_ns_v1', JSON.stringify(ns));
        } catch (e) { /* */ }
    }, { role, ns });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, 'fs1-password-1');
    }, who);
    await page.goto(`${base}/#home`);
    if (role === 'teacher') await signedIn(page);
    else await page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-home-rows .sc-shelf'), null, { timeout: 25000 });
}
// The Comms list as the teacher sees it: open the drawer, read the items, close it.
async function commsItems(page) {
    await page.click('#sc-comms');
    await page.waitForSelector('#comms-drawer[open] #comms-body', { timeout: 8000 });
    await page.waitForTimeout(300);
    const items = await page.evaluate(() => [...document.querySelectorAll('#comms-body [data-comms-item]')].map((b) => b.dataset.commsItem));
    return items;
}

/* ================= 2: card step 3 -> pick -> save -> assign -> step 4 -> the strip ================= */
test('FS1: step 3 asks what they should work on, suggests the Lab, and assigns it', { skip, timeout: 240000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await signInAs(page, FOC, { ns: { codeShown: Date.now() } });
    await waitCard(page, /3 of 4 What should they work on\? Pick 1–3 skills, like “Spot a scam” or “Pause before replying\.” We’ll suggest the lesson that teaches them, and it shows first on their Home\./);
    assert.equal(await page.textContent('#ns-card [data-ns="go"]'), 'Pick skills');
    await shot(page, '1-card-3-pick-skills');
    await page.click('#ns-card [data-ns="go"]');
    await waitSheet(page, /What should Grant's 2nd period work on\?/);
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'fx-h', 'focus moves to the sheet\'s heading');
    assert.match(await sheetText(page), /What’s this class\? Optional · helps us build what you need/);
    assert.equal(await page.isDisabled('#fx-sheet [data-fx="save"]'), true, 'Save waits for a pick');
    await page.click('#fx-sheet [data-fx-subj="Advisory / SEL"]');
    await page.click('#fx-sheet [data-fx-grade="6–8"]');
    await page.click('#fx-sheet [data-fx-skill="dc.safety.spot-scam"]');
    await page.click('#fx-sheet [data-fx-skill="sel.self.pause-reply"]');
    await page.click('#fx-sheet [data-fx-skill="dc.info.check-source"]');
    assert.equal((await page.textContent('#fx-sheet .fx-count')).trim(), '3 of 3 skills picked');
    await page.click('#fx-sheet [data-fx-skill="dc.brand.audience"]', { force: true });   // aria-disabled: still tappable
    assert.equal((await page.textContent('#fx-sheet .fx-count')).trim(), 'That’s 3. Unpick one to swap it.', 'a 4th pick is refused with the message');
    assert.equal(await page.getAttribute('#fx-sheet [data-fx-skill="dc.brand.audience"]', 'aria-pressed'), 'false', 'and adds nothing');
    await page.click('#fx-sheet [data-fx-skill="dc.info.check-source"]');
    assert.equal((await page.textContent('#fx-sheet .fx-count')).trim(), '2 of 3 skills picked');
    await shot(page, '2-sheet-picked');
    await page.click('#fx-sheet [data-fx="save"]');
    await waitSheet(page, /Here’s where to start/);
    const prof = (await db.doc(`artifacts/${APP}/users/${FOC.uid}`).get()).data();
    assert.deepEqual({ subject: prof.teaching[FOC.code].subject, grades: prof.teaching[FOC.code].grades }, { subject: 'Advisory / SEL', grades: ['6–8'] }, 'the class type is on the teacher\'s profile');
    const cls = (await db.doc(`artifacts/${APP}/classrooms/${FOC.code}`).get()).data();
    assert.deepEqual(cls.focus.skills, ['dc.safety.spot-scam', 'sel.self.pause-reply'], 'the focus ids are on the class');
    assert.equal(cls.focus.notSure, false);
    assert.ok(!('subject' in cls.focus) && !('teaching' in cls), 'nothing about the teacher on the class');
    const sug = await page.evaluate(() => [...document.querySelectorAll('#fx-sheet .fx-sug')].map((r) => ({ name: r.querySelector('.fx-sug-t b').textContent, why: r.querySelector('.fx-sug-t small').textContent, assign: !!r.querySelector('[data-t="assign"]'), lead: (r.querySelector('.fx-best') || {}).textContent || '' })));
    assert.deepEqual(sug.map((s) => s.name), ['Social Intelligence', 'Privacy & Security']);
    assert.ok(sug.every((s) => s.assign), 'each has the real Assign button');
    assert.equal(sug[0].lead, 'Start here', 'a tie reads Start here');
    assert.equal(sug[0].why, 'Teaches ‘Pause before replying’.');
    assert.match(await sheetText(page), /What your students will see at the top of Home ?Ms\. Grant wants you to work on ?Spot a scam ?Three seconds first/);
    await shot(page, '3-sheet-suggestions');
    // Assign opens today's Assign sheet, on top.
    await page.click('#fx-sheet .fx-sug.top [data-t="assign"]');
    await page.waitForSelector('#sc-assign[open]', { timeout: 8000 });
    assert.equal(await page.isDisabled('#sc-assign [data-asdone]'), false, 'assignable with 0 students');
    await page.click('#sc-assign [data-asdone]');
    // AA-136: the sheet stays open on "Assigned" (with Also post it in Google Classroom); Done closes it.
    await page.waitForSelector('#sc-assign [data-assaved]', { timeout: 15000 });
    await page.click('#sc-assign [data-assaved]');
    await page.waitForFunction(() => !document.querySelector('#sc-assign[open]'), null, { timeout: 15000 });
    await waitSheet(page, /✓ Assigned/);
    const after = (await db.doc(`artifacts/${APP}/classrooms/${FOC.code}`).get()).data();
    assert.deepEqual(after.assignedModules, ['social-intelligence']);
    await page.click('#fx-sheet .sc-sheet-f [data-fx="close"]');
    await page.waitForFunction(() => !document.querySelector('#fx-sheet[open]'), null, { timeout: 5000 });
    await waitCard(page, /4 of 4 Waiting on your students/);
    const strip = await page.evaluate(() => { const s = document.getElementById('fx-home'); return s && { text: s.innerText.replace(/\s+/g, ' ').trim(), titles: [...s.querySelectorAll('.fx-pill')].map((p) => p.title), before: s.nextElementSibling && s.nextElementSibling.textContent.includes('Assigned to') }; });
    assert.ok(strip, 'the Home strip shows');
    assert.match(strip.text, /^Grant's 2nd period is working on Spot a scam Pause before replying Students see these first on their Home\. Reports will lead with them too\. Change/);
    assert.ok(strip.titles[0].startsWith('I can'), 'each pill\'s title is its Can-Do line');
    assert.ok(strip.before, 'above "Assigned to <class>"');
    await shot(page, '4-home-strip');
    // Suggested lessons opens screen 2 again; Change opens screen 1 with the class type as a line.
    await page.click('#fx-home [data-fx-open="pick"]');
    await waitSheet(page, /Advisory \/ SEL · Grades 6–8 ?Change/);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement && document.activeElement.matches('#fx-home [data-fx-open="pick"]'), null, { timeout: 5000 });
    assert.deepEqual(errors, [], 'no console errors');
    // focus_* actions and the mc:focus view on the teacher stream.
    let acts = [];
    for (let i = 0; i < 20; i++) {
        const snap = await db.collection(`artifacts/${APP}/events`).where('uid', '==', FOC.uid).where('stream', '==', 'teacher').get();
        acts = snap.docs.map((d) => d.data()).map((e) => (e.event === 't_action' ? `${e.meta.action}:${e.meta.source || ''}` : e.event === 't_view' ? `view:${e.meta.view}` : ''));
        if (acts.includes('focus_assign:nextstep')) break;
        await new Promise((r) => setTimeout(r, 500));
    }
    for (const want of ['focus_open:nextstep', 'focus_save:nextstep', 'focus_assign:nextstep', 'focus_open:home', 'view:mc:focus']) assert.ok(acts.includes(want), `${want} was written (${acts.filter(Boolean).join(', ')})`);
    await ctx.close();
});

/* ================= 3: the Comms fallback ================= */
test('FS1: the Comms ask: shown, opens the sheet, gone once saved; held by a check-in; stopped by two Not nows', { skip, timeout: 240000 }, async () => {
    let ctx = await context();
    let page = await ctx.newPage();
    const errors = watchErrors(page);
    await signInAs(page, ASK);
    await page.waitForFunction(() => !document.getElementById('sc-ndot').hidden, null, { timeout: 15000 });
    let items = await commsItems(page);
    assert.ok(items.includes(`focus-ask-${ASK.code}`), `the focus ask is in Comms (${items.join(', ')})`);
    assert.match(await page.textContent(`#comms-body [data-comms-item="focus-ask-${ASK.code}"]`), /What is Ames's 2nd period working on this term\?\s*Pick 1–3 skills in about a minute\./);
    await shot(page, '5-comms-ask');
    const asks = (await db.doc(`artifacts/${APP}/classrooms/${ASK.code}`).get()).data().asks;
    assert.ok(asks && asks.focusAt > 0, 'this week\'s ask is recorded on the class');
    await page.click(`#comms-body [data-comms-item="focus-ask-${ASK.code}"]`);
    await waitSheet(page, /What should Ames's 2nd period work on\?/);
    assert.equal(await page.evaluate(() => !!document.querySelector('#comms-drawer[open]')), false, 'Comms closed');
    await page.click('#fx-sheet [data-fx="unsure"]');
    await page.click('#fx-sheet [data-fx="save"]');
    await waitSheet(page, /Here’s where to start.*Saved for Ames's 2nd period\. Most teachers start with this Lab\. .*Most teachers start here Social Intelligence ?Where most teachers start/);
    await page.click('#fx-sheet .sc-sheet-f [data-fx="close"]');
    await page.waitForFunction((id) => !(window.AAFocus.commsAsk() || {}).id, `focus-ask-${ASK.code}`, { timeout: 8000 });
    items = await commsItems(page);
    assert.ok(!items.some((x) => x.startsWith('focus-ask-')), 'the ask is gone once a focus is saved');
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();

    // Ms. Cho was shown a check-in yesterday: no focus ask this week.
    ctx = await context();
    page = await ctx.newPage();
    await signInAs(page, CHK);
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.AAFocus.commsAsk()), null);
    assert.ok(!(await commsItems(page)).some((x) => x.startsWith('focus-ask-')), 'held by this week\'s check-in');
    await ctx.close();

    // Mr. Stop pressed Not now twice: stopped, until he assigns a new module.
    ctx = await context();
    page = await ctx.newPage();
    await signInAs(page, STP);
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.AAFocus.commsAsk()), null, 'stopped after two Not nows');
    await page.evaluate(() => window.agTeacher.assign('privacy-security', { whole: true }));
    await page.waitForFunction(() => !!window.AAFocus.commsAsk(), null, { timeout: 10000 });
    await ctx.close();
});

test('FS1: "Not now" on the sheet counts; the second stops the ask', { skip, timeout: 120000 }, async () => {
    await db.doc(`artifacts/${APP}/classrooms/${STP.code}`).set({ asks: { focusLater: 0, focusStopIds: [], focusAt: 0 } }, { merge: true });
    const ctx = await context();
    const page = await ctx.newPage();
    await signInAs(page, STP);
    for (const n of [1, 2]) {
        await page.evaluate(() => window.AAFocus.open('pick', 'comms'));
        await waitSheet(page, /work on\?/);
        await page.click('#fx-sheet [data-fx="later"]');
        await page.waitForFunction(() => !document.querySelector('#fx-sheet[open]'), null, { timeout: 5000 });
        await page.waitForFunction((k) => (window.agTeacher.asks.focusLater || 0) === k, n, { timeout: 8000 });
    }
    assert.equal(await page.evaluate(() => window.AAFocus.commsAsk()), null);
    let a = {};
    for (let i = 0; i < 20 && a.focusLater !== 2; i++) { a = (await db.doc(`artifacts/${APP}/classrooms/${STP.code}`).get()).data().asks; await new Promise((r) => setTimeout(r, 300)); }
    assert.equal(a.focusLater, 2);
    assert.deepEqual([...a.focusStopIds].sort(), ['digital-citizenship', 'privacy-security']);
    await ctx.close();
});

/* ================= 4 + 5: students ================= */
test('FS1: a student sees "<Teacher> wants you to work on:" in Up next\'s heading; a class with no focus sees no pills', { skip, timeout: 180000 }, async () => {
    await db.doc(`artifacts/${APP}/classrooms/${FOC.code}`).set({ focus: { skills: ['dc.safety.spot-scam', 'sel.self.pause-reply'], packs: [], notSure: false }, assignedModules: ['social-intelligence'] }, { merge: true });
    let ctx = await context();
    let page = await ctx.newPage();
    const errors = watchErrors(page);
    await signInAs(page, KID, { role: 'student' });
    await page.waitForSelector('#fx-stu-h', { timeout: 15000 });
    const home = await page.evaluate(() => {
        const shelves = [...document.querySelectorAll('#sc-home-rows > .sc-shelf')].map((s) => s.querySelector('h2').textContent);
        const s = document.querySelector('#sc-home-rows > .sc-shelf');
        return { shelves, lead: s.querySelector('.fx-stu p').textContent, pills: [...s.querySelectorAll('.fx-stu .fx-pill')].map((p) => p.textContent),
            cards: [...s.querySelectorAll('.sc-card')].map((c) => [c.querySelector('.w').textContent, c.querySelector('.t').textContent]), note: s.querySelector('.note').textContent };
    });
    assert.equal(home.shelves[0], 'Up next', 'first on Home (AA-206: one row)');
    assert.equal(home.lead, 'Ms. Grant wants you to work on:');
    assert.deepEqual(home.pills, ['Spot a scam', 'Three seconds first'], 'student wording');
    assert.deepEqual(home.cards.slice(0, 2), [['From Ms. Grant', 'Social Intelligence'], ['Something new', 'Privacy & Security']], 'her assignment, then a Lab that teaches a focus skill');
    assert.equal(new Set(home.cards.map((c) => c[1])).size, home.cards.length, 'each lesson once');
    assert.equal(home.note, 'Your class: Grant\'s 2nd period');
    for (const s of ['Digital Decisions', 'Quick games', 'Simulations']) {
        assert.ok(home.shelves.includes(s), `"${s}" is still on Home`);
    }
    assert.ok(!/required|must/i.test(await page.textContent('.fx-stu')), 'no "required" wording');
    await shot(page, '6-student-shelf');
    await axe(page, '#sc-home-rows > .sc-shelf', 'the student row');

    // 5. A student never gets the focus ask, even when the page offers one.
    await page.evaluate(() => window.Comms.setTeacherAsk({ get: () => ({ id: 'focus-ask-FSFOC1', title: 'What is X working on this term?', body: 'b' }), open() {} }));
    assert.equal(await page.evaluate(() => window.AAFocus.commsAsk()), null);
    assert.equal(await page.locator('#sc-comms').isVisible(), false, 'a student has no Comms (AA-193)');
    assert.deepEqual(errors, [], 'no console errors');
    await ctx.close();

    ctx = await context();
    page = await ctx.newPage();
    await signInAs(page, KID2, { role: 'student' });
    await page.waitForFunction(() => [...document.querySelectorAll('#sc-home-rows .sc-cap .w')].some((w) => w.textContent === 'From Mr. Plain'), null, { timeout: 15000 });
    const first = await page.evaluate(() => document.querySelector('#sc-home-rows > .sc-shelf h2').textContent);
    assert.equal(first, 'Up next', 'no focus: the same row, no pills');
    assert.equal(await page.locator('.fx-stu').count(), 0);
    await ctx.close();
});

/* ================= 6: the sheet fits, keyboard, 44 px, axe ================= */
for (const vp of VIEWPORTS) {
    test(`FS1: the sheet at ${vp.width}×${vp.height}`, { skip, timeout: 120000 }, async () => {
        await db.doc(`artifacts/${APP}/classrooms/${GEO.code}`).set({ focus: null }, { merge: true });
        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await signInAs(page, GEO, { ns: { codeShown: Date.now() } });
        await waitCard(page, /What should they work on\?/);
        // Keyboard only: focus the card's button and press Enter.
        await page.focus('#ns-card [data-ns="go"]');
        await page.keyboard.press('Enter');
        await waitSheet(page, /work on\?/);
        const g = await page.evaluate(() => {
            const d = document.getElementById('fx-sheet');
            const r = d.getBoundingClientRect(), f = d.querySelector('.sc-sheet-f').getBoundingClientRect(), b = d.querySelector('.sc-sheet-b');
            const small = [...d.querySelectorAll('button, input')].filter((x) => x.getClientRects().length).map((x) => { const q = x.getBoundingClientRect(); return { t: (x.textContent || x.placeholder || '').trim().slice(0, 30), w: q.width, h: q.height }; }).filter((q) => q.w < 44 || q.h < 44);
            return { inView: r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.left >= 0 && r.right <= innerWidth + 0.5, footer: f.bottom <= innerHeight + 0.5 && f.top >= 0, scrolls: b.scrollHeight > b.clientHeight && getComputedStyle(b).overflowY === 'auto', modal: d.matches(':modal'), named: d.getAttribute('aria-labelledby') === 'fx-h' && !!document.getElementById('fx-h'), small };
        });
        assert.ok(g.inView, 'the sheet is inside the viewport');
        assert.ok(g.footer, 'its footer is in view');
        assert.ok(g.scrolls, 'it scrolls inside itself');
        assert.ok(g.modal && g.named, 'a modal dialog, named by its heading');
        assert.deepEqual(g.small, [], 'every target is at least 44 px');
        // Tab reaches a skill; Space picks it; the count is announced.
        await page.keyboard.press('Tab');
        let guard = 0;
        while (!(await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-fx-skill]'))) && guard++ < 30) await page.keyboard.press('Tab');
        await page.keyboard.press('Space');
        assert.match(await page.textContent('#fx-sheet .fx-count'), /1 of 3 skills picked/);
        assert.equal(await page.getAttribute('#fx-sheet .fx-count', 'aria-live'), 'polite');
        await shot(page, `geo-${vp.width}-sheet`);
        await axe(page, '#fx-sheet', `the sheet at ${vp.width}`);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('#fx-sheet[open]'), null, { timeout: 5000 });
        assert.ok(await page.evaluate(() => document.activeElement && document.activeElement.matches('#ns-card [data-ns="go"]')), 'focus returns to the opener');
        assert.deepEqual(errors, [], 'no console errors');
        await ctx.close();
    });
}
