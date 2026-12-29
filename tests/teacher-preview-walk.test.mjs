// TEACHER PREVIEW WALK (AA-122, TS1, 2026-12-19): a new teacher's first visit, end to end, on
// the real dashboard and the real Mission Control page. Against the LOCAL Firebase emulators.
//
//   npm run test:teacher-preview   (starts the auth + firestore emulators, runs this file)
//
// The walk:
//   1. A new visitor presses "I'm a teacher" (Show me around). Since AA-132 (NS1) no tour starts:
//      the Next step card shows step 1, "See what your students get". Its Show me rings the
//      hero's Try it with the words below it; once a lesson is tried, step 2 "Make your free
//      class" rings Make my free class. The Welcome tour (still in Help) has the TS1 words.
//   2. "See it as a student": no Assign button anywhere, the hero reads "Play"
//      and this device's landing lead (AA-174; both leads are walked in lead-walk), and the pill reads "Back to teacher view".
//   3. A reload stays in the student view. "Back to teacher view" brings back the Assign buttons
//      and "＋ Make my free class"; a reload stays in the teacher preview.
//   4. "Assign to a class" opens the sign-up in the dashboard look (the header back to the
//      dashboard, a white card, the old site nav gone). Continue with Google, then the consent
//      and a class name, lands on /#class with the new class code. Same as before TS1.
//   5. A signed-in teacher (free and Pro) and a student (with a class and without one) never get
//      the pill.
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added (the same rewrite as live-assignments-walk and rating-walk).
// Only this server, the Firebase SDK on www.gstatic.com and the two emulators are reachable;
// the page-view counter is blocked. Skips (does not fail) without Playwright or without
// FIRESTORE_EMULATOR_HOST. TS1_SHOTS=<dir> saves a screenshot at each step.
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
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teacher-preview)' : false;
const SHOTS = process.env.TS1_SHOTS || '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const FREE = { uid: 'ts1_free', email: 'ts1-free@example.com', password: 'ts1-password-1', name: 'Ms. Free', code: 'TSFREE' };
const PRO = { uid: 'ts1_pro', email: 'ts1-pro@example.com', password: 'ts1-password-1', name: 'Mr. Pro', code: 'TSPROO' };
const PILL = '#sc-asstu';

let srv, base, browser, db, adminAuth, authCore;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'teacher-preview-walk');
    db = getFirestore(getApp('teacher-preview-walk'));
    adminAuth = getAuth(getApp('teacher-preview-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`)
            // Google's popup needs apis.google.com, which the walk can't reach: the emulator
            // takes an unsigned Google credential instead, and the rest of teacherGoogleSignIn
            // (the link, finishTeacherSignIn) runs as it is.
            .replace('(await linkWithPopup(user, provider)).user', '(await linkWithCredential(user, ts1GoogleCredential())).user')
            + "\nfunction ts1GoogleCredential() { return GoogleAuthProvider.credential(JSON.stringify({ sub: 'ts1-google-' + Date.now(), email: 'ts1-new-' + Date.now() + '@example.com', email_verified: true, name: 'Ms. New' })); }\n";
    assert.match(authCore, /linkWithCredential\(user, ts1GoogleCredential\(\)\)/, 'auth-core.js still links a preview visitor with linkWithPopup(user, provider)');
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

    // Two signed-in teachers with a class each: one on the free plan, one on Pro.
    for (const t of [FREE, PRO]) {
        await adminAuth.createUser({ uid: t.uid, email: t.email, password: t.password, displayName: t.name, emailVerified: true })
            .catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
        await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, className: `${t.name}'s class`, createdAt: new Date() });
    }
    await db.doc(`artifacts/${APP}/teacher_plans/${PRO.uid}`).set({ plan: 'pro', proUntil: Timestamp.fromMillis(Date.now() + 30 * 864e5) });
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
    page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Failed to load resource: net::ERR_FAILED/.test(t)) return;
        errors.push(`console.error: ${t}`);
    });
    return errors;
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

// What the dashboard shows right now: the pill, the class pill, every visible Assign control,
// the hero's first button.
const dash = (page) => page.evaluate((sel) => {
    const vis = (el) => !!el && !el.hidden && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const pill = document.querySelector(sel);
    const assign = [...document.querySelectorAll('#sc a, #sc button')].filter((b) => vis(b) && /\bAssign\b/.test(b.textContent));
    // A student's hero (AA-300) has the lesson as its second button; a teacher's first button is hers.
    const heroBtn = document.getElementById('sc-hero-start') || [...document.querySelectorAll('#sc-hero-in .sc-slide:not([hidden]) .sc-btns a, #sc-hero-in .sc-slide:not([hidden]) .sc-btns button')].find(vis);
    return {
        pill: vis(pill) ? pill.textContent.trim() : null,
        pillTag: pill ? pill.tagName : '',
        pillH: pill && vis(pill) ? pill.getBoundingClientRect().height : 0,
        mkclass: vis(document.getElementById('sc-mkclass')),
        assign: assign.length,
        hero: heroBtn ? [...heroBtn.childNodes].filter((n) => !(n.classList && n.classList.contains('sr'))).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim() : '',
        live: document.getElementById('sc-live') ? document.getElementById('sc-live').textContent : '',
        role: localStorage.getItem('ag_role'),
        flag: sessionStorage.getItem('aa_asstu'),
        hash: location.hash,
    };
}, PILL);
// The pointer (AA-132): what its ring sits on, where its words are, and what they say.
const pointerAt = (page) => page.evaluate(() => {
    const ring = document.querySelector('.agp-ring'), pop = document.querySelector('.agp-pop');
    const rr = ring && !ring.hidden ? ring.getBoundingClientRect() : null, pr = pop.getBoundingClientRect();
    const el = rr && [...document.querySelectorAll('a, button')].find((e) => { const b = e.getBoundingClientRect(); return b.width && Math.abs(b.left - 6 - rr.left) < 2 && Math.abs(b.top - 6 - rr.top) < 2; });
    return { target: el ? el.textContent.replace(/\s+/g, ' ').trim() : null, targetId: el ? el.id : '', side: rr ? (pr.top >= rr.bottom - 1 ? 'below' : pr.bottom <= rr.top + 1 ? 'above' : 'over') : 'none', text: pop.querySelector('.agp-words').textContent };
});
const settled = (page) => page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 });

test('TS1: the teacher preview, "See it as a student" and back, and the sign-up in the dashboard look', { skip, timeout: 240000 }, async () => {
    const ctx = await context();
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await page.goto(`${base}/`);
    await page.waitForSelector('#welcome [data-role="teacher"]', { state: 'visible', timeout: 15000 });

    // 1. I'm a teacher (Show me around): the Next step card, not the tour (AA-132).
    await page.click('#welcome [data-role="teacher"]');
    await settled(page);
    const ns = page.locator('#ns-card');
    await ns.waitFor({ state: 'visible', timeout: 20000 });
    assert.match(await ns.textContent(), /Next step · 1 of 4\s*See what your students get/);
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('.agh-tcard').count(), 0, 'no Welcome tour card appears');
    await ns.locator('[data-ns="go"]').click();
    await page.waitForSelector('.agp-pop', { state: 'visible', timeout: 5000 });
    let p = await pointerAt(page);
    assert.ok(p.target && /Try it/.test(p.target), `Show me rings Try it (${p.target})`);
    assert.equal(p.side, 'below', 'the words sit below Try it');
    assert.match(p.text, /Press Try it\. You’ll play it as a student\./);
    await page.click('.agp-x');
    // Simulate "tried" (Try it leaves the page): the card moves on to step 2.
    await page.evaluate(() => { localStorage.setItem('aa_ns_v1', JSON.stringify({ tried: Date.now() })); });
    await page.waitForFunction(() => /2 of 4\s*Make your free class/.test(document.getElementById('ns-card').textContent), null, { timeout: 5000 });
    await ns.locator('[data-ns="go"]').click();
    await page.waitForSelector('.agp-pop', { state: 'visible', timeout: 5000 });
    p = await pointerAt(page);
    assert.equal(p.targetId, 'sc-mkclass', 'Show me rings Make my free class');
    await page.click('.agp-x');

    // The Welcome tour, from Help, still has the TS1 words.
    await page.evaluate(() => window.AgHelp.tour('teacher-welcome', 'article'));
    const card = page.locator('.agh-tcard');
    await card.waitFor({ state: 'visible', timeout: 20000 });
    await assert.doesNotReject(card.locator('.agh-tt b', { hasText: 'The same Labs and games your students see' }).waitFor({ timeout: 5000 }));
    const step1 = await card.textContent();
    assert.match(step1, /Step 1 of 3/);
    assert.match(step1, /Students get these same cards, just without the Assign buttons: those are yours\./);
    // AA-127: no "(top right)": the pill moves on narrow screens.
    assert.match(step1, /Tap “See it as a student” for their exact view\./);
    assert.doesNotMatch(step1, /exactly what your students see/);
    await shot(page, '1-tour-step-1');

    // 2. Exit tour, then See it as a student.
    await card.locator('[data-agh-t="exit"]').click();
    let s = await dash(page);
    assert.equal(s.pill, 'See it as a student', 'the teacher preview has the pill');
    assert.equal(s.pillTag, 'BUTTON');
    assert.ok(s.pillH >= 44, `the pill is at least 44 px tall (${s.pillH})`);
    assert.deepEqual(await page.evaluate((sel) => { const a = getComputedStyle(document.querySelector(sel)), m = getComputedStyle(document.getElementById('sc-mkclass')); return [a.color === m.color, a.fontWeight === m.fontWeight, a.backgroundColor === m.backgroundColor]; }, PILL), [true, true, true], 'the pill looks like Make my free class');
    assert.ok(s.mkclass && s.assign > 0, 'the preview has its Assign buttons and Make my free class');
    await page.focus('#sc-mkclass');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'sc-asstu', 'the pill comes next in the tab order');
    assert.equal(await page.evaluate((sel) => document.querySelector(sel).matches(':focus-visible'), PILL), true, 'keyboard focus shows on the pill');
    await page.keyboard.press('Enter');
    await page.waitForFunction((sel) => /Back to teacher view/.test(document.querySelector(sel).textContent), PILL, { timeout: 10000 });
    await page.waitForFunction(() => /^Start here: /.test((document.querySelector('#sc-hero-start') || {}).textContent || ''), null, { timeout: 10000 });
    s = await dash(page);
    assert.equal(s.assign, 0, 'no Assign button anywhere in the student view');
    assert.equal(s.mkclass, false);
    const lead = s.hero;
    assert.ok(['Start here: The Dig', 'Start here: Start It, Plan It, Finish It'].includes(lead), lead);
    assert.equal(s.pill, 'Back to teacher view');
    assert.equal(s.live, 'Showing exactly what a student sees.');
    assert.deepEqual([s.role, s.flag], ['student', '1']);
    await shot(page, '2-student-view');

    // 3. A reload stays in the student view; back to the teacher view; a reload stays there.
    await page.reload();
    await settled(page);
    s = await dash(page);
    assert.equal(s.pill, 'Back to teacher view', 'still the student view after a reload');
    assert.equal(s.assign, 0);
    assert.equal(s.hero, lead, 'the same lead after a reload');
    await page.click(PILL);
    await page.waitForFunction(() => { const m = document.getElementById('sc-mkclass'); return m && !m.hidden; }, null, { timeout: 10000 });
    s = await dash(page);
    assert.equal(s.pill, 'See it as a student');
    assert.ok(s.mkclass && s.assign > 0, 'the Assign buttons and Make my free class are back');
    assert.equal(s.live, 'Back to teacher preview.');
    assert.deepEqual([s.role, s.flag], ['teacher', null]);
    await page.reload();
    await settled(page);
    s = await dash(page);
    assert.equal(s.pill, 'See it as a student', 'still the teacher preview after a reload');
    assert.ok(s.mkclass && s.assign > 0);
    assert.equal(await page.locator('.agh-tcard').count(), 0, 'coming back never restarts the tour');
    await shot(page, '3-teacher-preview');

    // 4. Assign to a class: the sign-up in the dashboard look, then Google, consent, a class.
    await page.click('#sc-hero-in .sc-slide:not([hidden]) a.sc-btn.go');
    await page.waitForURL(/\/mission-control\/\?new=1$/, { timeout: 10000 });
    await page.waitForSelector('#screen-signin', { state: 'visible', timeout: 15000 });
    const look = await page.evaluate(() => {
        const cs = (el) => getComputedStyle(el);
        const top = document.querySelector('.ab-bar'), home = top && top.querySelector('.ab-tab[href="/"]');
        return {
            title: document.getElementById('signin-title').textContent,
            header: !!top && !document.querySelector('.mk-top') && top.getBoundingClientRect().top === 0,
            home: !!home && home.checkVisibility(),
            here: top && top.querySelector('.ab-pill[aria-current]').textContent,
            card: cs(document.getElementById('screen-signin')).backgroundColor,
            bg: cs(document.body).backgroundImage,
            proposed: /Proposed look/i.test(document.body.textContent),
        };
    });
    assert.equal(look.title, 'Create a teacher account', '?new=1 still opens in create mode');
    assert.ok(look.header, 'the site menu is at the top, and it is the only one');
    assert.ok(look.home, 'Home goes back to the dashboard');
    assert.equal(look.here, 'Teacher sign in', 'the menu marks where you are');
    assert.equal(look.card, 'rgb(255, 255, 255)', 'a white card');
    assert.match(look.bg, /orbit\.jpg/, 'over the orbit photo');
    assert.equal(look.proposed, false, 'no "Proposed look" tag');
    await shot(page, '4-sign-up');

    // Continue with Google (the emulator's credential in place of the popup, see before()).
    await page.click('#btn-teacher-google');
    await page.waitForSelector('#screen-setup', { state: 'visible', timeout: 20000 });
    assert.equal(await page.textContent('#setup-title'), 'Before you set up Mission Control', 'the consent screen, as before');
    await shot(page, '5-consent');
    assert.equal(await page.isDisabled('#btn-create-class'), true, 'nothing is created before the consent box is ticked');
    await page.check('#teacher-consent-checkbox');
    await page.fill('#setup-class-name', 'Period 3');
    await page.click('#btn-create-class');
    await page.waitForURL(/\/#class$/, { timeout: 25000 });
    await page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in', null, { timeout: 20000 });
    const uid = await page.evaluate(() => window.agDash.uid);
    const me = (await db.doc(`artifacts/${APP}/users/${uid}`).get()).data() || {};
    assert.equal(me.role, 'teacher');
    assert.match(me.classroomCode || '', /^[A-Z0-9-]{4,}$/, 'a new class code');
    assert.ok(me.teacherConsent, 'the consent is recorded');
    s = await dash(page);
    assert.equal(s.pill, null, 'the new signed-in teacher has no pill');
    assert.deepEqual(errors, [], 'no console errors on the way');
    await ctx.close();
});

test('TS1: signed-in teachers (free and Pro) and students (with a class or not) never see the pill', { skip, timeout: 180000 }, async () => {
    for (const t of [FREE, PRO]) {
        const ctx = await context();
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem('ag_role', 'teacher'); localStorage.setItem('ag_account', '1'); } catch (e) { /* */ } });
        await page.goto(`${base}/mission-control/`);
        await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth, null, { timeout: 15000 });
        await page.evaluate(async ({ email, password }) => {
            const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
            await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
        }, t);
        await page.goto(`${base}/#home`);
        await page.waitForFunction(() => window.agDash && window.agDash.teacherMode === 'signed-in' && window.agDash.settled, null, { timeout: 20000 })
            .catch(async (e) => { console.log(await page.evaluate(() => ({ m: window.agDash && window.agDash.teacherMode, s: window.agDash && window.agDash.settled, u: window.agDash && window.agDash.uid, url: location.href }))); throw e; });
        // Even with the flag left over from a preview in this tab.
        await page.evaluate(() => { sessionStorage.setItem('aa_asstu', '1'); window.dispatchEvent(new Event('ag:dash')); });
        await page.waitForTimeout(300);
        assert.equal((await dash(page)).pill, null, `${t.name} (${t === PRO ? 'Pro' : 'free'}) has no pill`);
        await ctx.close();
    }
    for (const withClass of [false, true]) {
        const ctx = await context();
        const page = await ctx.newPage();
        await page.goto(`${base}/`);
        await page.waitForSelector('#welcome [data-role="student"]', { state: 'visible', timeout: 15000 });
        if (withClass) {
            // AA-140: a fresh device asks "Have you used Allgood Academy before?" first.
            await page.click('#pu-ask [data-ask="new"]');
            await page.fill('#pu-code', FREE.code);
            await page.click('#pu-join button[type="submit"]');
            await page.fill('#join-name', 'Rosa');
            await page.click('[data-a="joinname"]');
            await page.waitForFunction(() => window.agDash && window.agDash.classInfo, null, { timeout: 20000 });
        } else {
            await page.click('#welcome [data-role="student"]');
        }
        await page.waitForFunction(() => window.agDash && window.agDash.settled && document.querySelector('#sc-hero-in .sc-slide'), null, { timeout: 20000 })
            .catch(async (e) => { console.log(await page.evaluate(() => ({ s: window.agDash && window.agDash.settled, h: document.getElementById('sc-hero-in') && document.getElementById('sc-hero-in').innerHTML.slice(0, 300), w: document.documentElement.className }))); throw e; });
        await page.waitForTimeout(300);
        assert.equal((await dash(page)).pill, null, `a student ${withClass ? 'with' : 'without'} a class has no pill`);
        await ctx.close();
    }
});
