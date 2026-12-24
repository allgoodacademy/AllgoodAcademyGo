// SKILLS WALK (AA-130, SK1, 2026-12-19): Mission Control → Class → Reports opens with the Skills
// card, and its numbers are the per-question list's. Against the LOCAL Firebase emulators only.
//
//   npm run test:skills-walk   (starts the auth + firestore emulators, runs this file)
//
// The class: Social Intelligence assigned, seven students who played it (v2 answers, one replay).
//   Case 2 (step 1): 7 answered, 4 right first try.   Case 3 (step 2): 6 answered, 3 right.
//   Case 4 (step 3): 6 answered, 5 right.             Case 5 (step 4): 6 answered, all right.
//   Case 6 (step 5): 3 answered (fewer than 5 students: "Not enough yet").
// So "Raise it in the right room" (fed by Cases 2 and 3) is 7 of 13, 54%: the weakest skill,
// under 70%, and the card says to reteach it with Case 3, where the share is lowest (50%).
//
// The walk: the card's rows and percentages, Reteach first, Who needs it (opens By student),
// keyboard only, axe (WCAG 2.1/2.2 AA) on the card, both viewports (1366×768, 390×844); then
// Open that report: the per-question list's Case 2 and Case 3 rates equal the card's per-Case
// numbers. Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
//
// AA-142 (SK2): a second teacher whose class has AI Companions & Real Friends assigned. Six
// students; Case 5 (the hard-feelings question, class totals only) 1 of 6 right, so "Bring it to a
// person" is Reteach first. The card shows its class number but never a student: no "Who needs
// it", no column in By student, and its row says "class totals only".
// AA-143 (SK3): a third teacher whose class has the Real World Ready and Room to Think Challenges
// assigned. Six students answered all 48 scenarios, 1-based, as the pages write them (AA-204: the Real
// World Ready ones with labVersion 2). Its scenario 16 (the sandwich, "Ask about the price") 1 of 6
// right; everything else 5 of 6. So all 24 skills show, "Ask about the price" is Reteach first at
// 17%, and the reteach line names the Challenge scenario by the words the student saw.
// SKILLS_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { MODULE_DATA } from '../public/mission-control/module-data.js';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:skills-walk)' : false;
const SHOTS = process.env.SKILLS_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const CODE = 'SKWALK';
const TEACHER = { uid: 'sk1_teacher', email: 'sk1-teacher@example.com', password: 'sk1-password-1', name: 'Ms. Reyes' };
const SI = 'social-intelligence';
// [student, step, score] first tries, in order; replays are added below.
const NAMES = ['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Fay', 'Gus'];
const RIGHT = { 1: 4, 2: 3, 3: 5, 4: 6, 5: 3 };      // how many of the students who answered got it right
const ANSWERED = { 1: 7, 2: 6, 3: 6, 4: 6, 5: 3 };

// AA-142: the AI Companions class.
const TEACHER2 = { uid: 'sk2_teacher', email: 'sk2-teacher@example.com', password: 'sk2-password-1', name: 'Mr. Bell' };
const CODE2 = 'SKWAL2';
const AIC_LAB = 'ai-companions';
const AIC_NAMES = ['Hana', 'Ivo', 'Jo', 'Kai', 'Lia', 'Max'];
// step -> how many of the six got it right on the first try (step 4 = Case 5, class only).
const AIC_RIGHT = { 1: 6, 2: 5, 3: 6, 4: 1 };

// AA-143: the Real World Ready + Room to Think Challenges class.
const TEACHER3 = { uid: 'sk3_teacher', email: 'sk3-teacher@example.com', password: 'sk3-password-1', name: 'Ms. Okoro' };
const CODE3 = 'SKWAL3';
const CH3 = [['rwr-challenge', 'Real World Ready Challenge'], ['rtt-challenge', 'Room to Think Challenge']];
const CH3_NAMES = ['Nia', 'Omar', 'Pia', 'Quin', 'Rae', 'Sol'];

let srv, base, browser, db, adminAuth, authCore, axeSource;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'skills-walk');
    db = getFirestore(getApp('skills-walk'));
    adminAuth = getAuth(getApp('skills-walk'));
    axeSource = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/, 'auth-core.js still has `const auth = getAuth(app);` to hook');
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

    // The teacher, the class and seven students who played Social Intelligence (v2).
    await adminAuth.createUser({ uid: TEACHER.uid, email: TEACHER.email, password: TEACHER.password, displayName: TEACHER.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER.uid}`).set({ role: 'teacher', displayName: TEACHER.name, email: TEACHER.email, classroomCode: CODE, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE}`).set({ teacherUid: TEACHER.uid, teacherName: TEACHER.name, name: 'Period 2', createdAt: new Date(), assignedModules: [SI] });
    const now = Date.now();
    let n = 0;
    for (const [i, name] of NAMES.entries()) {
        const uid = `sk1_s${i}`;
        await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', isGuest: true, displayName: name, classroomCode: CODE });
        await db.doc(`artifacts/${APP}/classroom_members/${CODE}_${uid}`).set({ classroomCode: CODE, uid, joinedAt: Timestamp.fromMillis(now - 5 * 86400000) });
        let t = now - 2 * 86400000 + i * 60000;
        let maxStep = 1;
        const gs = db.doc(`artifacts/${APP}/users/${uid}/game_scores/sk1_${uid}`);
        await gs.set({ gameName: 'Social Intelligence', lastUpdated: Timestamp.fromMillis(t) });
        for (const step of [1, 2, 3, 4, 5]) {
            if (i >= ANSWERED[step]) continue;
            const right = i < RIGHT[step];
            const meta = { scenarioIndex: step, choiceIndex: right ? 2 : 0, score: right ? 3 : 0, labVersion: 2 };
            t += 30000;
            maxStep = step + 1;
            n += 1;
            await db.doc(`artifacts/${APP}/events/sk1_e${n}`).set({ uid, role: 'student', isGuest: true, module: SI, gameName: 'Social Intelligence', stream: 'core', sessionId: `s_${uid}`, event: 'choice', step: null, meta, ts: Timestamp.fromMillis(t), clientTs: t });
            await gs.collection('scenario_attempts').doc(`scenario_${step}`).set({ ...meta, timestamp: Timestamp.fromMillis(t) });
            // Fay replays Case 2 and gets it right: a replay never changes a first try.
            if (step === 1 && i === 5) {
                n += 1; t += 30000;
                await db.doc(`artifacts/${APP}/events/sk1_e${n}`).set({ uid, role: 'student', isGuest: true, module: SI, gameName: 'Social Intelligence', stream: 'core', sessionId: `s_${uid}`, event: 'choice', step: null, meta: { ...meta, choiceIndex: 2, score: 3, replay: true }, ts: Timestamp.fromMillis(t), clientTs: t });
            }
        }
        await db.doc(`artifacts/${APP}/sessions/s_${uid}`).set({ uid, role: 'student', isGuest: true, module: SI, gameName: 'Social Intelligence', stream: 'core', maxStep, stepsTotal: 7, completed: false, activeMs: 6 * 60000, startedAt: Timestamp.fromMillis(now - 2 * 86400000), lastSeenAt: Timestamp.fromMillis(t), lastActionAt: Timestamp.fromMillis(t) });
        await db.doc(`artifacts/${APP}/users/${uid}/module_progress/${SI}`).set({ highestUnlocked: maxStep - 1, lastUpdated: Timestamp.fromMillis(t) });
    }

    // AA-142: Mr. Bell's class, AI Companions & Real Friends (no labVersion: v1).
    await adminAuth.createUser({ uid: TEACHER2.uid, email: TEACHER2.email, password: TEACHER2.password, displayName: TEACHER2.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER2.uid}`).set({ role: 'teacher', displayName: TEACHER2.name, email: TEACHER2.email, classroomCode: CODE2, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE2}`).set({ teacherUid: TEACHER2.uid, teacherName: TEACHER2.name, name: 'Period 4', createdAt: new Date(), assignedModules: [AIC_LAB] });
    for (const [i, name] of AIC_NAMES.entries()) {
        const uid = `sk2_s${i}`;
        await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', isGuest: true, displayName: name, classroomCode: CODE2 });
        await db.doc(`artifacts/${APP}/classroom_members/${CODE2}_${uid}`).set({ classroomCode: CODE2, uid, joinedAt: Timestamp.fromMillis(now - 5 * 86400000) });
        let t = now - 86400000 + i * 60000;
        const gs = db.doc(`artifacts/${APP}/users/${uid}/game_scores/sk2_${uid}`);
        await gs.set({ gameName: 'AI Companions & Real Friends', lastUpdated: Timestamp.fromMillis(t) });
        for (const step of [1, 2, 3, 4]) {
            const right = i < AIC_RIGHT[step];
            const meta = { scenarioIndex: step, choiceIndex: right ? 0 : 1, score: right ? 3 : 0, ...(step === 4 ? { teacherView: 'class-only' } : {}) };
            t += 30000; n += 1;
            await db.doc(`artifacts/${APP}/events/sk2_e${n}`).set({ uid, role: 'student', isGuest: true, module: AIC_LAB, gameName: 'AI Companions & Real Friends', stream: 'core', sessionId: `s2_${uid}`, event: 'choice', step: null, meta, ts: Timestamp.fromMillis(t), clientTs: t });
            await gs.collection('scenario_attempts').doc(`scenario_${step}`).set({ ...meta, timestamp: Timestamp.fromMillis(t) });
        }
        await db.doc(`artifacts/${APP}/sessions/s2_${uid}`).set({ uid, role: 'student', isGuest: true, module: AIC_LAB, gameName: 'AI Companions & Real Friends', stream: 'core', maxStep: 5, stepsTotal: 6, completed: false, activeMs: 6 * 60000, startedAt: Timestamp.fromMillis(now - 86400000), lastSeenAt: Timestamp.fromMillis(t), lastActionAt: Timestamp.fromMillis(t) });
        await db.doc(`artifacts/${APP}/users/${uid}/module_progress/${AIC_LAB}`).set({ highestUnlocked: 4, lastUpdated: Timestamp.fromMillis(t) });
    }

    // AA-143: Ms. Okoro's class, both Challenges, every scenario answered (scenarioIndex 1-based).
    await adminAuth.createUser({ uid: TEACHER3.uid, email: TEACHER3.email, password: TEACHER3.password, displayName: TEACHER3.name, emailVerified: true })
        .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
    await db.doc(`artifacts/${APP}/users/${TEACHER3.uid}`).set({ role: 'teacher', displayName: TEACHER3.name, email: TEACHER3.email, classroomCode: CODE3, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${CODE3}`).set({ teacherUid: TEACHER3.uid, teacherName: TEACHER3.name, name: 'Advisory', createdAt: new Date(), assignedModules: CH3.map(([id]) => id) });
    for (const [i, name] of CH3_NAMES.entries()) {
        const uid = `sk3_s${i}`;
        await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'student', isGuest: true, displayName: name, classroomCode: CODE3 });
        await db.doc(`artifacts/${APP}/classroom_members/${CODE3}_${uid}`).set({ classroomCode: CODE3, uid, joinedAt: Timestamp.fromMillis(now - 5 * 86400000) });
        for (const [id, game] of CH3) {
            let t = now - 86400000 + i * 60000;
            const gs = db.doc(`artifacts/${APP}/users/${uid}/game_scores/sk3_${id}_${uid}`);
            let total = 0;
            for (let sc = 1; sc <= 24; sc++) {
                const right = id === 'rwr-challenge' && sc === 16 ? i < 1 : i < 5;
                // The best answer's position in the authored choices (as module-data has them).
                const best = MODULE_DATA[id].steps[sc - 1].choices.findIndex((c) => c.score === 3);
                const worst = MODULE_DATA[id].steps[sc - 1].choices.findIndex((c) => c.score !== 3);
                const meta = { scenarioIndex: sc, choiceIndex: right ? best : worst, score: right ? 3 : MODULE_DATA[id].steps[sc - 1].choices[worst].score, ...(MODULE_DATA[id].labVersion ? { labVersion: MODULE_DATA[id].labVersion } : {}) };
                total += meta.score;
                t += 20000; n += 1;
                await db.doc(`artifacts/${APP}/events/sk3_e${n}`).set({ uid, role: 'student', isGuest: true, module: id, gameName: game, stream: 'core', sessionId: `s3_${id}_${uid}`, event: 'choice', step: null, meta, ts: Timestamp.fromMillis(t), clientTs: t });
                await gs.collection('scenario_attempts').doc(`scenario_${sc}`).set({ ...meta, timestamp: Timestamp.fromMillis(t) });
            }
            await gs.set({ gameName: game, finalScore: total, completed: true, lastUpdated: Timestamp.fromMillis(t) });
            await db.doc(`artifacts/${APP}/sessions/s3_${id}_${uid}`).set({ uid, role: 'student', isGuest: true, module: id, gameName: game, stream: 'core', maxStep: 24, stepsTotal: 24, completed: true, activeMs: 15 * 60000, startedAt: Timestamp.fromMillis(now - 86400000), lastSeenAt: Timestamp.fromMillis(t), lastActionAt: Timestamp.fromMillis(t) });
        }
    }
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function teacherPage(viewport, who = TEACHER) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
    await page.goto(`${base}/mission-control/`);
    await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
    await page.evaluate(async ({ email, password }) => {
        const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
    }, who);
    await page.goto(`${base}/#reports`);
    await page.waitForSelector('#sk-h', { state: 'visible', timeout: 30000 });
    return { ctx, page, errors };
}
const cardState = (page) => page.evaluate(() => ({
    rows: [...document.querySelectorAll('.sk-row')].map((r) => ({
        name: r.querySelector('.sk-n b').textContent,
        pct: (r.querySelector('.sk-p') || {}).firstChild ? r.querySelector('.sk-p').firstChild.textContent : null,
        few: !!r.querySelector('.sk-few'),
        meta: r.querySelector('.sk-v small').textContent,
    })),
    reteach: (document.querySelector('.sk-re') || {}).innerText || '',
    footer: [...document.querySelectorAll('.sk-card > .note')].map((p) => p.textContent).join(' '),
    gridOpen: !!(document.getElementById('sk-grid') || {}).open,
}));
const shot = async (page, name, sel) => {
    if (!SHOTS) return;
    if (sel) await (await page.$(sel)).screenshot({ path: join(SHOTS, `${name}.png`) });
    else await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: false });
};

for (const [label, viewport] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
    test(`SK1 (${label}): Reports opens with the Skills card; the numbers are the per-question list's`, { skip, timeout: 180000 }, async () => {
        const { ctx, page, errors } = await teacherPage(viewport);
        const s = await cardState(page);
        // Weakest first; "Not enough yet" last.
        assert.deepEqual(s.rows.map((r) => r.name), ['Raise it in the right room', 'Make a clear ask', "Help someone who's targeted", 'Pause before replying']);
        assert.deepEqual(s.rows[0], { name: 'Raise it in the right room', pct: '54%', few: false, meta: '7 students · 13 checks' });
        assert.equal(s.rows[1].pct, '83%');
        assert.equal(s.rows[2].pct, '100%');
        assert.equal(s.rows[3].few, true);
        assert.equal(s.rows[3].meta, '3 students · 3 checks');
        assert.match(s.reteach, /Reteach first/i);
        assert.match(s.reteach, /Raise it in the right room\s+54% right on the first try/);
        assert.match(s.reteach, /Use Social Intelligence, Case 3: Same words, two rooms\. That's where most of them missed it\./);
        assert.match(s.footer, /It's a first try, not a grade\./);
        assert.match(s.footer, /Some Cases have several items; skills count each one\./);
        const text = await page.locator('.sk-card').innerText();
        assert.doesNotMatch(text, /master/i, 'never "mastery"');
        assert.equal(s.gridOpen, false, 'By student starts collapsed');
        await shot(page, `skills-card-${label}`, '.sk-card');

        // Keyboard only: Tab reaches "Open that report", then "Who needs it", which opens By student.
        // Start just above the card (its heading is not a tab stop of its own).
        await page.evaluate(() => { const h = document.getElementById('sk-h'); h.setAttribute('tabindex', '-1'); h.focus(); h.scrollIntoView(); });
        const seen = [];
        for (let k = 0; k < 8 && !seen.includes('Who needs it'); k++) {
            await page.keyboard.press('Tab');
            seen.push(await page.evaluate(() => (document.activeElement && document.activeElement.textContent || '').trim()));
        }
        assert.ok(seen.includes('Open that report'), `Tab order: ${JSON.stringify(seen)}`);
        assert.equal(seen[seen.length - 1], 'Who needs it');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.getElementById('sk-grid').open);
        assert.equal(await page.evaluate(() => document.activeElement.tagName), 'SUMMARY');
        // Each cell has a text label; Ana (all right) ✓, Gus (wrong on Case 2, no Case 3) ✗.
        const cells = await page.evaluate(() => [...document.querySelectorAll('#sk-grid tbody tr')].map((tr) => [tr.querySelector('th').textContent, tr.querySelector('td [aria-hidden]').textContent]));
        assert.deepEqual(cells.find((c) => c[0] === 'Ana'), ['Ana', '✓']);
        assert.deepEqual(cells.find((c) => c[0] === 'Gus'), ['Gus', '✗']);
        const labels = await page.evaluate(() => [...document.querySelectorAll('#sk-grid tbody td .sr')].map((x) => x.textContent));
        assert.ok(labels.includes('Pick the right room: 2 of 2 right on the first try'), labels.slice(0, 4).join(' | '));
        assert.equal(await page.evaluate(() => document.querySelectorAll('#sk-grid th.hl').length), 1, 'the skill\'s column is marked');
        await shot(page, `skills-by-student-${label}`, '.sk-card');

        // Accessibility: axe on the card, WCAG 2.0/2.1/2.2 A and AA.
        await page.addScriptTag({ content: axeSource });
        const axe = await page.evaluate(async () => {
            const r = await window.axe.run('.sk-card', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
            return r.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0].html.slice(0, 120)})`);
        });
        assert.deepEqual(axe, []);
        // No horizontal scroll on the page itself (the grid scrolls in its own region).
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'the page does not scroll sideways');

        // Open that report: the per-question list says the same for Cases 2 and 3.
        await page.click('[data-sk-open]');
        await page.waitForSelector('.rate', { timeout: 10000 });
        const rates = await page.evaluate(() => [...document.querySelectorAll('.rate')].map((r) => [r.querySelector('b').textContent, r.querySelector('.p').textContent, r.querySelector('.muted').textContent]));
        assert.deepEqual(rates.find((r) => r[0] === 'The group chat'), ['The group chat', '57%', '(7 answered)']);   // 4 of 7, as the card counts Case 2
        assert.deepEqual(rates.find((r) => r[0] === 'Same words, two rooms'), ['Same words, two rooms', '50%', '(6 answered)']); // 3 of 6
        await shot(page, `skills-open-report-${label}`);
        // Back: the card is there again.
        await page.click('[data-back]');
        await page.waitForSelector('#sk-h', { state: 'visible' });
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

for (const [label, viewport] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
    test(`SK2 (${label}): AI Companions on the Skills card; "Bring it to a person" is class totals only`, { skip, timeout: 180000 }, async () => {
        const { ctx, page, errors } = await teacherPage(viewport, TEACHER2);
        const s = await cardState(page);
        assert.deepEqual(s.rows.map((r) => r.name), ['Bring it to a person', 'Built to keep you chatting', "Agreeing isn't helping", 'Keep details out of chatbots']);
        assert.deepEqual(s.rows[0], { name: 'Bring it to a person', pct: '17%', few: false, meta: '6 students · 6 checks · class totals only' });
        assert.equal(s.rows[1].pct, '83%');
        assert.match(s.reteach, /Bring it to a person\s+17% right on the first try/);
        assert.match(s.reteach, /Use AI Companions & Real Friends, Case 5: Your rough night\./);
        assert.match(s.reteach, /Shown as class totals only\./);
        assert.equal(await page.locator('.sk-card [data-sk-who]').count(), 0, 'no Who needs it for a class-totals-only skill');
        assert.match(await page.locator('.sk-card .sub').innerText(), /^From AI Companions & Real Friends\. Each Case practices a skill\./);
        // By student: the other three skills, never "Bring it to a person".
        await page.click('#sk-grid summary');
        const heads = await page.evaluate(() => [...document.querySelectorAll('#sk-grid thead th')].map((th) => th.textContent));
        assert.deepEqual(heads, ['Student', 'Built to keep you chatting', "Agreeing isn't helping", 'Keep details out of bots']);
        const grid = await page.locator('#sk-grid').innerText();
        assert.doesNotMatch(grid, /Bring it to a person/);
        assert.equal(await page.evaluate(() => document.querySelectorAll('#sk-grid [data-sk-col="sel.self.trusted-adult"]').length), 0);
        await shot(page, `skills-ai-companions-${label}`, '.sk-card');
        await page.addScriptTag({ content: axeSource });
        const axe = await page.evaluate(async () => {
            const r = await window.axe.run('.sk-card', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
            return r.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0].html.slice(0, 120)})`);
        });
        assert.deepEqual(axe, []);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

for (const [label, viewport] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
    test(`SK3 (${label}): the Real World Ready and Room to Think Challenges fill the Skills card`, { skip, timeout: 180000 }, async () => {
        const { ctx, page, errors } = await teacherPage(viewport, TEACHER3);
        const s = await cardState(page);
        assert.equal(s.rows.length, 24, '16 Real World Ready skills and 8 Room to Think skills (Raise it in the right room is one of them)');
        assert.deepEqual(s.rows[0], { name: 'Ask about the price', pct: '17%', few: false, meta: '6 students · 6 checks' });
        for (const name of ['Split costs by use', 'Find the option for both', 'Check the read first', 'Count the sources, not the repeats', 'Raise it in the right room', 'Leave room for other people']) {
            const r = s.rows.find((x) => x.name === name);
            assert.ok(r, `${name} has a row`);
            assert.equal(r.pct, '83%', name);
        }
        assert.deepEqual(s.rows.find((x) => x.name === 'Check the read first').meta, '6 students · 24 checks', 'R-1, R-4, R-7 and R-8');
        assert.match(s.reteach, /Ask about the price\s+17% right on the first try/);
        // The scenario's words as the student saw them, ending in one period.
        assert.match(s.reteach, /Use Real World Ready Challenge, Scenario 16: You order a sandwich with no tomato[^]*can’t stand it\. That's where most of them missed it\./);
        assert.doesNotMatch(s.reteach, /Question:|\.\./);
        assert.match(await page.locator('.sk-card .sub').innerText(), /^From Real World Ready Challenge and Room to Think Challenge\. Each scenario practices a skill\./);
        await shot(page, `skills-rwr-rtt-${label}`, '.sk-card');
        await page.addScriptTag({ content: axeSource });
        const axe = await page.evaluate(async () => {
            const r = await window.axe.run('.sk-card', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
            return r.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0].html.slice(0, 120)})`);
        });
        assert.deepEqual(axe, []);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'the page does not scroll sideways');
        // Open that report: the Challenge's own report, now with its scenarios (it had none before AA-143).
        await page.click('[data-sk-open]');
        await page.waitForSelector('[data-back]', { timeout: 10000 });
        const report = await page.locator('main, body').first().innerText();
        assert.match(report, /Real World Ready Challenge/);
        assert.doesNotMatch(report, /Step-by-step detail for this one isn't available yet/);
        await shot(page, `skills-rwr-report-${label}`);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
