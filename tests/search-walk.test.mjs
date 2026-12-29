// SEARCH WALK (AA-160, SR1, 2026-12-21): the dashboard's search box, as students and teachers use
// it, in headless Chromium against the LOCAL Firebase emulators.
//
//   npm run test:search-walk   (starts the auth + firestore emulators, runs this file)
//
// 1. A student (anonymous, as every student starts), at 1366 px: "/" opens the box with
//    "Suggested for you" (1 to 4, for a new student: where to start); "scam texts" lists Lessons
//    first; ↑ ↓ move the marked option (aria-activedescendant, aria-selected), Enter opens the
//    lesson, Esc closes; "zzqx" says No match with three example searches and no "Tell us". Every
//    search event the page sent carries no query text and nothing typed (the invariant), and axe
//    (WCAG 2.1 + 2.2 AA) finds nothing in the box and its list, with the OS in light and in dark.
// 2. The same at 320 px: the bar fits (nothing off the screen); the search is a button; pressing
//    it opens the box across the top, fully on screen, with no sideways scroll; Close search
//    puts focus back on the button.
// 3. A new teacher (the preview), at 1366 px: the suggestions are the preview's (Try a lesson,
//    Make your free class); "delete a class" ranks "Run more than one class (switch, rename or
//    delete)" first; "teacher tour" → Enter starts the tour (Help's tour card); No match offers
//    "Tell us what you were looking for".
// 4. A signed-in teacher with a class and no students: "Get your students in" is suggested first;
//    the class's name finds it under Your classes, with Copy code. A no-match search's event
//    carries the query (a teacher's may), cut to nothing past 80 characters.
// 5. A signed-in teacher whose students have started: "See how your class did" and "Assign your
//    second lesson" are suggested.
// No page errors anywhere.
//
// auth-core.js is served pointed at the emulators (the rewrite next-step-walk uses). Only this
// server, the Firebase SDK on www.gstatic.com and the two emulators are reachable. Skips (does
// not fail) without Playwright or FIRESTORE_EMULATOR_HOST. SR1_SHOTS=<dir> saves screenshots.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:search-walk)' : false;
const SHOTS = process.env.SR1_SHOTS || '';
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const EMPTY = { uid: 'sr1_empty', email: 'sr1-empty@example.com', password: 'sr1-password-1', name: 'Ms. Ortiz', code: 'SREMPT', className: 'Period 4 Robotics' };
const BUSY = { uid: 'sr1_busy', email: 'sr1-busy@example.com', password: 'sr1-password-1', name: 'Mr. Busy', code: 'SRBUSY', className: 'Period 2' };
const SEARCH_EVENTS = ['search_open', 'search_result_click', 'search_no_results', 'suggest_click'];
let Timestamp;
let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const fsAdmin = require('firebase-admin/firestore');
    Timestamp = fsAdmin.Timestamp;
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'search-walk');
    db = fsAdmin.getFirestore(getApp('search-walk'));
    adminAuth = getAuth(getApp('search-walk'));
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

    // Ms. Ortiz: a class, no students. Mr. Busy: one lesson assigned, and a student started it today.
    for (const t of [EMPTY, BUSY]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: t.password, displayName: t.name, emailVerified: true })
            .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
        await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, className: t.className, name: t.className, createdAt: new Date(), assignedModules: t === BUSY ? ['social-intelligence'] : [] });
    }
    const kid = 'sr1_busy_kid', at = Timestamp.fromMillis(Date.now() - 3600e3);
    await db.doc(`artifacts/${APP}/users/${kid}`).set({ role: 'student', displayName: 'Ana', classroomCode: BUSY.code });
    await db.doc(`artifacts/${APP}/classroom_members/${BUSY.code}_${kid}`).set({ uid: kid, classroomCode: BUSY.code, displayName: 'Ana', joinedAt: new Date(Date.now() - 7200e3) });
    await db.doc(`artifacts/${APP}/sessions/${kid}_social-intelligence`).set({ uid: kid, module: 'social-intelligence', classroomCode: BUSY.code, maxStep: 2, completed: false, startedAt: at, lastSeenAt: at });
    await db.doc(`artifacts/${APP}/users/${kid}/module_progress/social-intelligence`).set({ maxStep: 2, completed: false, updatedAt: at, lastStep: 2 });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context(viewport = { width: 1366, height: 768 }, colorScheme = 'dark') {
    const ctx = await browser.newContext({ viewport, colorScheme, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    // Every event a page hands to Telemetry, as it was handed (the invariant is checked on these).
    await ctx.addInitScript(() => {
        window.__sr1 = [];
        let T;
        Object.defineProperty(window, 'Telemetry', {
            configurable: true,
            get() { return T; },
            set(v) {
                if (v && typeof v.track === 'function' && !v.track.__sr1) {
                    const orig = v.track;
                    v.track = function (n, m) { window.__sr1.push([n, JSON.parse(JSON.stringify(m || {}))]); return orig.apply(this, arguments); };
                    v.track.__sr1 = true;
                }
                T = v;
            },
        });
    });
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
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled && document.getElementById('sc-srch-q') && document.getElementById('sc-srch').dataset.fit, null, { timeout: 20000 });
const signedIn = (page) => page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled && window.agTeacher && window.agTeacher.ready && document.getElementById('sc-srch-q') && document.getElementById('sc-srch').dataset.fit, null, { timeout: 25000 });

async function asStudent(page) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_space_seen', '1'); } catch (e) { /* */ } });   // no opening from space (AA-300) over what this walk presses
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="student"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="student"]');
    await settled(page);
}
async function asPreviewTeacher(page) {
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });
    await page.click('#welcome [data-role="teacher"]');
    await settled(page);
}
async function asTeacher(page, t) {
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, t);
    await page.goto(`${base}/#home`);
    await signedIn(page);
}

// The list as a screen reader gets it: the combobox's state, the groups and every option.
const panel = (page) => page.evaluate(() => {
    const q = document.getElementById('sc-srch-q'), pop = document.getElementById('sc-srch-pop'), list = document.getElementById('sc-srch-list');
    const opts = [...list.querySelectorAll('[role="option"]')].map((o) => ({ ...o.dataset, el: o.id, text: o.textContent.replace(/\s+/g, ' ').trim(), label: o.getAttribute('aria-label') || '', selected: o.getAttribute('aria-selected') }));
    const groups = [...list.querySelectorAll('[role="group"]')].map((g) => (g.getAttribute('aria-labelledby') ? document.getElementById(g.getAttribute('aria-labelledby')).textContent : g.getAttribute('aria-label')));
    return {
        role: q.getAttribute('role'), expanded: q.getAttribute('aria-expanded'), controls: q.getAttribute('aria-controls'), active: q.getAttribute('aria-activedescendant') || '',
        label: q.labels && q.labels[0] ? q.labels[0].textContent : '', listRole: list.getAttribute('role'), open: !pop.hidden, focused: document.activeElement === q,
        heading: (list.querySelector('#sc-srch-lh') || {}).textContent || '', groups, opts,
    };
});
const results = (page, q) => page.fill('#sc-srch-q', q).then(() => page.waitForFunction(() => /Search results|No match/.test((document.getElementById('sc-srch-lh') || {}).textContent || '')
    && !/Looking/.test(document.getElementById('sc-srch-list').textContent), null, { timeout: 10000 }));
// Help's stream adds its own mode, view and role to every event (help.js track()); the search's
// own keys are the rest.
const own = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => !['mode', 'view', 'role'].includes(k)));
const events = (page) => page.evaluate(() => window.__sr1.filter(([n]) => ['search_open', 'search_result_click', 'search_no_results', 'suggest_click'].includes(n)));
async function axe(page, where) {
    if (!AXE_PATH) return;
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: AXE_PATH });
    const r = await page.evaluate(() => window.axe.run({ include: [['#sc-srch']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    assert.deepEqual(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), [], `${where}: axe finds nothing in the search`);
}
// Nothing in the top bar off the screen (the measure tours-walk's TR1 uses), and no sideways scroll.
const barFits = (page) => page.waitForTimeout(300).then(() => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))).then(() => page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.sc-top a, .sc-top button, .sc-top input').forEach((el) => {
        if (el.closest('[hidden]') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return;
        if (el.closest('.sc-srch.open')) return;   // the open box sits across the top, measured on its own
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > innerWidth + 0.5 || r.left < -0.5)) out.push(`${el.id || el.className} ${Math.round(r.left)}–${Math.round(r.right)}`);
    });
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways scroll ${document.documentElement.scrollWidth}`);
    return out;
}));

/* ================= 1 + 2: a student, at 1366 and at 320 ================= */
test('SR1: a student searches (1366 px): "/", suggestions, results, keyboard, no match, no query text sent', { skip, timeout: 240000 }, async () => {
    for (const scheme of ['dark', 'light']) {
        const ctx = await context({ width: 1366, height: 768 }, scheme);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await asStudent(page);
        assert.deepEqual(await barFits(page), [], 'the bar fits');
        assert.equal(await page.isVisible('#sc-srch-box'), true, 'a box in the bar at 1366');

        // "/" opens it on the suggestions.
        await page.keyboard.press('/');
        await page.waitForSelector('#sc-srch-pop:not([hidden])', { timeout: 8000 });
        let p = await panel(page);
        assert.equal(p.focused, true, '"/" puts focus in the box');
        assert.equal(p.role, 'combobox');
        assert.equal(p.expanded, 'true');
        assert.equal(p.controls, 'sc-srch-list');
        assert.equal(p.listRole, 'listbox');
        assert.equal(p.label, 'Search lessons, badges and help');
        assert.deepEqual(p.groups, ['Suggested for you']);
        assert.ok(p.opts.length >= 1 && p.opts.length <= 4, `1 to 4 suggestions (${p.opts.length})`);
        assert.ok(p.opts.some((o) => o.sugg === 'start-here' || o.sugg === 'join-class'), `a new student is pointed where to start: ${p.opts.map((o) => o.sugg)}`);
        assert.match(await page.textContent('#sc-srch-foot'), /What you type stays on this device\./);
        if (scheme === 'dark') await shot(page, 'student-1366-suggested');
        await axe(page, `student suggestions (${scheme})`);

        // Results, Lessons first; the keyboard moves the marked option.
        await results(page, 'scam texts');
        p = await panel(page);
        assert.equal(p.groups[0], 'Lessons', `Lessons first: ${p.groups}`);
        assert.ok(p.opts.filter((o) => o.g === 'lesson').length >= 1);
        await page.keyboard.press('ArrowDown');
        p = await panel(page);
        assert.equal(p.active, p.opts[0].el, '↓ marks the first option');
        assert.equal(p.opts[0].selected, 'true');
        await page.keyboard.press('ArrowDown');
        p = await panel(page);
        assert.equal(p.active, p.opts[1].el, '↓ again marks the second');
        assert.equal(p.opts[0].selected, 'false');
        await page.keyboard.press('ArrowUp');
        assert.equal((await panel(page)).active, p.opts[0].el, '↑ goes back');
        if (scheme === 'dark') await shot(page, 'student-1366-results');
        await axe(page, `student results (${scheme})`);

        // Esc closes; the text stays.
        await page.keyboard.press('Escape');
        p = await panel(page);
        assert.equal(p.open, false, 'Esc closes the list');
        assert.equal(p.expanded, 'false');

        // No match: three example searches, no "Tell us" for a student; an example searches.
        await page.focus('#sc-srch-q');
        await results(page, 'zzqx');
        p = await panel(page);
        assert.match(p.heading, /No match/);
        assert.equal(p.opts.filter((o) => o.example).length, 3, 'three example searches');
        assert.equal(p.opts.some((o) => /Tell us/.test(o.text)), false, 'no "Tell us" for a student');
        // Sent once typing stops. Wait for the event itself: a late redraw (badges, a class) starts its clock again.
        await page.waitForFunction(() => window.__sr1.some(([n]) => n === 'search_no_results'), null, { timeout: 10000 });
        await page.click('#sc-srch-list [data-example="save my progress"]');
        await page.waitForFunction(() => document.getElementById('sc-srch-q').value === 'save my progress', null, { timeout: 5000 });
        p = await panel(page);
        assert.ok(p.opts.some((o) => o.g === 'help' && o.id === 'save'), 'the example finds "Save your progress"');

        // Enter on a lesson opens it.
        await results(page, 'scam texts');
        await page.keyboard.press('ArrowDown');
        const first = (await panel(page)).opts[0];
        assert.equal(first.g, 'lesson');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.getElementById('sc-detail') && document.getElementById('sc-detail').open, null, { timeout: 8000 });
        const click = (await events(page)).filter(([n]) => n === 'search_result_click').at(-1);
        assert.deepEqual(own(click[1]), { itemType: 'lesson', id: first.id, rank: 1, action: 'open' }, 'Enter opened the marked lesson');

        // THE INVARIANT: a student's search events never carry what was typed.
        const ev = await events(page);
        const names = ev.map(([n]) => n);
        for (const n of ['search_open', 'search_result_click', 'search_no_results']) assert.ok(names.includes(n), `${n} was sent (${names})`);
        for (const [n, m] of ev) {
            assert.equal('q' in m, false, `${n} carries no q`);
            const s = JSON.stringify(m);
            for (const typed of ['scam', 'zzqx', 'save my progress']) assert.equal(s.includes(typed), false, `${n} carries nothing typed: ${s}`);
        }
        assert.deepEqual(errors, [], 'no page errors');
        await ctx.close();
    }
});

test('SR1: a student at 320 px: the bar fits, the button opens the box across the top', { skip, timeout: 120000 }, async () => {
    const ctx = await context({ width: 320, height: 640 });
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await asStudent(page);
    assert.deepEqual(await barFits(page), [], 'the bar fits at 320');
    assert.equal(await page.isVisible('#sc-srch-box'), false, 'no box in the bar at 320');
    assert.equal(await page.isVisible('#sc-srch-btn'), true, 'the magnifying-glass button instead');
    assert.equal(await page.getAttribute('#sc-srch-btn', 'aria-label'), 'Search');
    await shot(page, 'student-320-bar');
    await page.click('#sc-srch-btn');
    await page.waitForSelector('#sc-srch-pop:not([hidden])', { timeout: 8000 });
    assert.equal(await page.getAttribute('#sc-srch-btn', 'aria-expanded'), 'true');
    const geo = await page.evaluate(() => {
        const b = document.getElementById('sc-srch-box').getBoundingClientRect(), l = document.getElementById('sc-srch-pop').getBoundingClientRect();
        return { box: [b.left, b.right, b.top], pop: [l.left, l.right, l.top, l.bottom], vw: innerWidth, vh: innerHeight, focused: document.activeElement.id, scroll: document.documentElement.scrollWidth };
    });
    assert.equal(geo.focused, 'sc-srch-q', 'the box has focus');
    assert.ok(geo.box[0] >= 0 && geo.box[1] <= geo.vw && geo.box[2] >= 0, `the box is on screen: ${geo.box}`);
    assert.ok(geo.pop[0] >= 0 && geo.pop[1] <= geo.vw && geo.pop[3] <= geo.vh + 0.5 && geo.pop[2] >= geo.box[2], `the list is on screen, under the box: ${geo.pop}`);
    assert.ok(geo.scroll <= geo.vw + 1, 'no sideways scroll');
    await results(page, 'badges');
    await shot(page, 'student-320-results');
    await axe(page, 'student at 320');
    await page.click('#sc-srch-done');
    await page.waitForFunction(() => document.activeElement && document.activeElement.id === 'sc-srch-btn', null, { timeout: 5000 });
    assert.equal(await page.getAttribute('#sc-srch-btn', 'aria-expanded'), 'false');
    assert.deepEqual(await barFits(page), [], 'the bar fits again after closing');
    assert.deepEqual(errors, [], 'no page errors');
    await ctx.close();
});

/* ================= 3: a new teacher (the preview) ================= */
test('SR1: a new teacher (preview): its suggestions, "delete a class" first, Show me starts a tour, Tell us', { skip, timeout: 180000 }, async () => {
    for (const vp of [{ width: 1366, height: 768 }, { width: 320, height: 640 }]) {
        const ctx = await context(vp);
        const page = await ctx.newPage();
        const errors = watchErrors(page);
        await asPreviewTeacher(page);
        assert.deepEqual(await barFits(page), [], `the bar fits at ${vp.width}`);
        if (vp.width > 420) await page.keyboard.press('/'); else await page.click('#sc-srch-btn');
        await page.waitForSelector('#sc-srch-pop:not([hidden])', { timeout: 8000 });
        let p = await panel(page);
        assert.equal(p.label, 'Search help, lessons and your classes');
        assert.deepEqual(p.opts.map((o) => o.sugg).slice(0, 2), ['try-lesson', 'make-class'], 'a new teacher: try a lesson, make the free class');
        assert.ok(p.opts.length <= 4);
        await shot(page, `teacher-preview-${vp.width}-suggested`);

        await results(page, 'delete a class');
        p = await panel(page);
        assert.equal(p.groups[0], 'Help and tours');
        assert.equal(p.opts[0].id, 'more-classes', `"delete a class" ranks its article first: ${p.opts.slice(0, 3).map((o) => o.id)}`);
        await shot(page, `teacher-preview-${vp.width}-delete-a-class`);
        await axe(page, `teacher preview at ${vp.width}`);

        // No match: "Tell us what you were looking for".
        await results(page, 'zzqx');
        p = await panel(page);
        assert.ok(p.opts.some((o) => /Tell us what you were looking for/.test(o.text)), 'a teacher can tell us');
        assert.equal(p.opts.filter((o) => o.example).length, 3);
        await page.waitForTimeout(1200);
        const nr = (await events(page)).filter(([n]) => n === 'search_no_results');
        assert.equal(nr.length, 1, 'one no-results event');
        assert.equal(nr[0][1].q, 'zzqx', "a teacher's no-results event carries the query");

        // Show me starts the tour in place.
        await results(page, 'teacher tour');
        p = await panel(page);
        const tour = p.opts.find((o) => o.action === 'tour');
        assert.ok(tour && tour.id === 'teacher-tour', `the tour is a result: ${p.opts.map((o) => o.id)}`);
        assert.match(tour.label, /^Show me: /);
        await page.click('#sc-srch-list [data-action="tour"]');
        await page.waitForSelector('.agh-tcard', { state: 'visible', timeout: 10000 });
        assert.equal(await page.isVisible('#sc-srch-pop'), false, 'the list closes for the tour');
        await shot(page, `teacher-preview-${vp.width}-tour`);
        const clicks = (await events(page)).filter(([n]) => n === 'search_result_click');
        assert.deepEqual(own(clicks.at(-1)[1]), { itemType: 'help', id: 'teacher-tour', rank: 1, action: 'tour' }, 'the click says what was pressed, not what was typed');
        assert.deepEqual(errors, [], 'no page errors');
        await ctx.close();
    }
});

/* ================= 4 + 5: signed-in teachers ================= */
test('SR1: a signed-in teacher with no students: "Get your students in" first; the class under Your classes', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await asTeacher(page, EMPTY);
    assert.deepEqual(await barFits(page), [], 'the bar fits');
    await page.keyboard.press('/');
    await page.waitForSelector('#sc-srch-pop:not([hidden])', { timeout: 8000 });
    let p = await panel(page);
    assert.equal(p.opts[0].sugg, 'students-in', `first: Get your students in (${p.opts.map((o) => o.sugg)})`);
    assert.match(p.opts[0].text, /Get your students in/);
    await shot(page, 'teacher-empty-suggested');
    await results(page, 'robotics');
    p = await panel(page);
    assert.ok(p.groups.includes('Your classes'), `Your classes: ${p.groups}`);
    const cls = p.opts.filter((o) => o.g === 'class');
    assert.equal(cls[0].id, EMPTY.code);
    assert.ok(cls.some((o) => o.action === 'copy' && /Copy class code/.test(o.label)), 'Copy code beside the class');
    // A long no-match query is not sent with its text.
    await results(page, `zzqx ${'q'.repeat(90)}`);
    await page.waitForTimeout(1200);
    const nr = (await events(page)).filter(([n]) => n === 'search_no_results');
    assert.equal(nr.length, 1);
    assert.equal('q' in nr[0][1], false, 'a query over 80 characters is dropped');
    // Suggest click: the suggestion's id, nothing else.
    await page.fill('#sc-srch-q', '');
    await page.waitForFunction(() => /Suggested for you/.test(document.getElementById('sc-srch-lh').textContent), null, { timeout: 5000 });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.agp-pop', { timeout: 8000 });
    const sc = (await events(page)).filter(([n]) => n === 'suggest_click');
    assert.deepEqual(own(sc.at(-1)[1]), { id: 'students-in', rank: 1 });
    assert.deepEqual(errors, [], 'no page errors');
    await ctx.close();
});

test('SR1: a signed-in teacher whose students started: See how your class did, Assign your second lesson', { skip, timeout: 120000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await asTeacher(page, BUSY);
    await page.waitForFunction(() => window.agTeacher.students.length > 0, null, { timeout: 15000 });
    await page.keyboard.press('/');
    await page.waitForSelector('#sc-srch-pop:not([hidden])', { timeout: 8000 });
    const p = await panel(page);
    const ids = p.opts.map((o) => o.sugg);
    assert.ok(ids.includes('see-results'), `See how your class did: ${ids}`);
    assert.ok(ids.includes('assign-next'), `Assign your second lesson: ${ids}`);
    assert.equal(ids.includes('students-in'), false);
    await shot(page, 'teacher-busy-suggested');
    assert.deepEqual(errors, [], 'no page errors');
    await ctx.close();
});
