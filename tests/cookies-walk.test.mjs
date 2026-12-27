// COOKIES WALK (CK1, AA-190): path P-06, and the promises in /privacy.html#cookies.
//
//   npm run test:cookies-walk   (starts the auth + firestore emulators, runs this file)
//
//   1. Every public page, three ways: normal, visit counts turned off, Global Privacy Control.
//      Google Analytics loads only in the first.
//   2. The student Home and one lesson of each type: no analytics request and no cookie at all.
//   3. A signed-in teacher's dashboard and the teacher sign-in page follow the same two rules.
//   4. The "Turn off visit counts" button, by keyboard, at 1366 and 390 px: says what it did,
//      is remembered, clears the cookies, turns back on; axe (WCAG 2.2 AA) is clean.
//
// Google's library is a STAND-IN that sets the cookies the real one sets and sends one hit, so no
// run is ever counted. Skips without Playwright; 2 and 3 also need the emulators.
// COOKIES_SHOTS=<dir> saves screenshots.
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
const skip = chromium ? false : 'Playwright with Chromium is not installed';
const skipEmu = skip || (!/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:cookies-walk)' : false);
const SHOTS = process.env.COOKIES_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const AXE = skip ? '' : await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const APP = 'allgood-academy';
const PUBLIC_GA = 'G-P6DZJ685W6', PRODUCT_GA = 'G-EN4M7T3BLQ';

const ARTICLES = JSON.parse(readFileSync(new URL('../content/articles.json', import.meta.url), 'utf8')).articles;
const PUBLIC_PAGES = ['/for-teachers/', '/about/', '/how-i-build/', ...ARTICLES.map((a) => `/how-i-build/${a.slug}/`)];
// Public, but with no analytics in any of the three.
const NO_GA_PAGES = ['/for-schools/', '/privacy.html', '/terms.html', '/help/', '/join/'];
const STUDENT_PAGES = {
    Home: '/', Lab: '/jsh/digital-decisions-lab/privacy-security/', 'Skills Lab': '/jsh/skills-labs/make-the-call/',
    Challenge: '/educational-games/digital-decisions/', Game: '/educational-games/read-the-signal/', Simulation: '/simulations/snowball/',
    Historia: '/espanol/la-selva/', Estampa: '/espanol/estampas/heredia/n1/', Práctica: '/espanol/ser-o-estar/', Video: '/videos/why-your-brain/why-you-cant-make-yourself-start/',
};
const WAYS = { normal: {}, off: { off: true }, gpc: { gpc: true } };
const GOOGLE_COUNTING = /googletagmanager\.com|google-analytics\.com|doubleclick\.net|^https:\/\/www\.google\.com\/(?!images\/cleardot\.gif\?)/;
// Not counting: when a connection to the database fails, Google's Firestore library fetches this one
// blank image to see whether the network is up. A slow CI machine sets it off. Every other
// www.google.com address still counts (/g/collect is Analytics' fallback, /pagead and /ccm are ads).
const NETWORK_PROBE = 'https://www.google.com/images/cleardot.gif';
const STAND_IN = `(function () {
  var id = new URL(document.currentScript.src).searchParams.get('id');
  document.cookie = '_ga=GA1.1.1.1; path=/; max-age=63072000';
  document.cookie = '_ga_' + id.slice(2) + '=GS1.1; path=/; max-age=63072000';
  fetch('https://www.google-analytics.com/g/collect?tid=' + id, { method: 'POST', mode: 'no-cors' }).catch(function () {});
})();`;

let srv, base, browser, authCore, db, adminAuth;
before(async () => {
    if (skip) return;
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
    if (skipEmu) return;
    process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMU;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    initializeApp({ projectId: APP }, 'cookies-walk');
    db = getFirestore(getApp('cookies-walk'));
    adminAuth = getAuth(getApp('cookies-walk'));
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator, signInWithEmailAndPassword as walkSignIn } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\n"
        + "import { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(join(ROOT, 'js/auth-core.js'), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`)
        + '\nwindow.__walkSignIn = (e, p) => walkSignIn(auth, e, p);\n';
    assert.match(authCore, /connectAuthEmulator\(auth/);
    assert.match(authCore, /connectFirestoreEmulator\(db/);
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// A clean browser. `google` collects every request to Google's counting and advertising addresses.
async function visitor({ off = false, gpc = false, dbDown = false, width = 1366, height = 768 } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const google = [], errors = [], probes = [];
    const emu = new Set([EMU, AUTH_EMU]);
    await ctx.route('**/*', (r) => {
        const url = r.request().url(), u = new URL(url);
        if (url.startsWith(NETWORK_PROBE)) probes.push(url);
        if (dbDown && u.host === EMU) return r.abort();
        if (GOOGLE_COUNTING.test(url)) {
            google.push(url);
            return u.host === 'www.googletagmanager.com' ? r.fulfill({ status: 200, contentType: 'text/javascript', body: STAND_IN }) : r.fulfill({ status: 204, body: '' });
        }
        return url.startsWith(base) || (authCore && (u.host === 'www.gstatic.com' || emu.has(u.host))) ? r.continue() : r.abort();
    });
    if (authCore) await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    await ctx.addInitScript(({ off, gpc }) => {
        if (gpc) Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { configurable: true, get: () => true });
        try { if (off) localStorage.setItem('ag_no_counts', '1'); } catch (e) { /* about:blank */ }
    }, { off, gpc });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    return { ctx, page, google, errors, probes };
}
const gaCookies = async (ctx) => (await ctx.cookies()).map((c) => c.name).filter((n) => n.startsWith('_g')).sort();
const ids = (google) => google.filter((u) => u.includes('googletagmanager')).map((u) => new URL(u).searchParams.get('id'));
// A few at a time.
async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); }

test('every public page: analytics loads normally, and never when turned off or with Global Privacy Control', { skip, timeout: 90000 }, async () => {
    const jobs = [...PUBLIC_PAGES, ...NO_GA_PAGES].flatMap((path) => Object.keys(WAYS).map((way) => ({ path, way })));
    await pool(jobs, 4, async ({ path, way }) => {
        const { ctx, page, google, errors } = await visitor(WAYS[way]);
        await page.goto(base + path, { waitUntil: 'load' });
        const label = `${path} (${way})`;
        if (PUBLIC_PAGES.includes(path) && way === 'normal') {
            await page.waitForFunction(() => document.cookie.includes('_ga='), null, { timeout: 10000 });
            assert.deepEqual(ids(google), [PUBLIC_GA], label);
            assert.deepEqual(await gaCookies(ctx), ['_ga', '_ga_P6DZJ685W6'], label);
            const cfg = await page.evaluate(() => [...window.dataLayer].map((a) => [...a]).filter((a) => a[0] === 'config'));
            assert.deepEqual(cfg, [['config', PUBLIC_GA, { allow_google_signals: false, allow_ad_personalization_signals: false }]], label);
        } else {
            await page.waitForTimeout(700);
            assert.deepEqual(google, [], label);
            assert.deepEqual(await gaCookies(ctx), [], label);
            if (PUBLIC_PAGES.includes(path)) assert.deepEqual(errors, [], label);
        }
        await ctx.close();
    });
});

test('turned off: the video and the links on the public pages still work, with no error', { skip, timeout: 60000 }, async () => {
    const { ctx, page, google, errors } = await visitor({ off: true });
    await page.goto(`${base}/for-teachers/`);
    await page.locator('[data-welcome-video]').first().click();
    await page.keyboard.press('Escape');
    await page.locator('footer.site-footer a', { hasText: 'About us' }).click();
    await page.waitForURL('**/about/');
    await page.locator('footer.site-footer a', { hasText: 'For teachers' }).click();
    await page.waitForURL('**/for-teachers/');
    assert.deepEqual(errors, []);
    assert.deepEqual(google, []);
    await ctx.close();
});

test('a student: Home and one lesson of each type ask Google Analytics for nothing and get no cookie', { skip: skipEmu, timeout: 120000 }, async () => {
    await pool(Object.entries(STUDENT_PAGES), 4, async ([name, path]) => {
        const { ctx, page, google } = await visitor();
        await page.goto(base + path, { waitUntil: 'load' });
        // The page really ran: the anonymous student is signed in (and the dashboard has settled).
        await page.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.isAnonymous, null, { timeout: 30000 });
        if (path === '/') await page.waitForFunction(() => window.agDash && window.agDash.settled, null, { timeout: 30000 });
        await page.waitForTimeout(1500);
        assert.deepEqual(google, [], name);
        assert.deepEqual((await ctx.cookies()).map((c) => c.name), [], name);
        assert.equal(await page.evaluate(() => typeof window.gtag), 'undefined', name);
        await ctx.close();
    });
});

test('a student whose database connection fails: only the network probe, still nothing to Google Analytics', { skip: skipEmu, timeout: 60000 }, async () => {
    const { ctx, page, google, probes } = await visitor({ dbDown: true });
    await page.goto(base + STUDENT_PAGES.Simulation, { waitUntil: 'load' });
    for (let i = 0; i < 80 && !probes.length; i++) await page.waitForTimeout(500);
    assert.ok(probes.length, 'the probe was set off');
    assert.deepEqual(google, []);
    assert.deepEqual((await ctx.cookies()).map((c) => c.name), []);
    assert.equal(await page.evaluate(() => typeof window.gtag), 'undefined');
    await ctx.close();
});

test('a signed-in teacher: the dashboard and the sign-in page count, unless turned off or Global Privacy Control', { skip: skipEmu, timeout: 120000 }, async () => {
    const email = 'cookies-walk@example.com', password = 'walk-password-1', uid = 'cookies-walk-teacher', code = 'CKWALK';
    await adminAuth.createUser({ uid, email, password, displayName: 'Walk Teacher', emailVerified: true }).catch((e) => { if (e.code !== 'auth/uid-already-exists') throw e; });
    await db.doc(`artifacts/${APP}/users/${uid}`).set({ role: 'teacher', displayName: 'Walk Teacher', email, classroomCode: code, teacherConsent: { acceptedAt: Date.now() } });
    await db.doc(`artifacts/${APP}/classrooms/${code}`).set({ teacherUid: uid, teacherName: 'Walk Teacher', className: 'Walk class', createdAt: new Date() });
    await pool(Object.keys(WAYS), 3, async (way) => {
        const { ctx, page, google } = await visitor(WAYS[way]);
        await page.goto(`${base}/privacy.html`);
        await page.addScriptTag({ url: '/js/auth-core.js', type: 'module' });
        await page.waitForFunction(() => window.__walkSignIn);
        await page.evaluate(async ([e, p]) => { await window.__walkSignIn(e, p); window.AuthCore.markAccount(); }, [email, password]);
        assert.deepEqual(google, [], `${way}: signing in alone counts nothing`);
        await page.goto(`${base}/`);
        await page.waitForFunction(() => window.agTeacher, null, { timeout: 30000 });
        assert.deepEqual(ids(google), way === 'normal' ? [PRODUCT_GA] : [], `dashboard (${way})`);
        if (way === 'normal') {
            const cfg = await page.evaluate(() => [...window.dataLayer].map((a) => [...a]).filter((a) => a[0] === 'config').map((a) => [a[1], a[2].allow_google_signals, a[2].allow_ad_personalization_signals, a[2].send_page_view]));
            assert.deepEqual(cfg, [[PRODUCT_GA, false, false, undefined], [PUBLIC_GA, false, false, false]], 'both properties, advertising features off');
        } else assert.equal(await page.evaluate(() => typeof window.gtag), 'undefined', way);
        google.length = 0;
        await page.goto(`${base}/mission-control/`);
        await page.waitForURL((u) => u.pathname === '/', { timeout: 30000 });   // it hands a teacher with a class to the dashboard
        assert.deepEqual(ids(google).filter((i) => i === PUBLIC_GA), way === 'normal' ? [PUBLIC_GA] : [], `sign-in page (${way})`);
        if (way !== 'normal') { assert.deepEqual(google, [], way); assert.deepEqual(await gaCookies(ctx), [], way); }
        await ctx.close();
    });
});

for (const [width, height] of [[1366, 768], [390, 780]]) {
    test(`P-06 at ${width}px: footer to Privacy to Cookies, turn off by keyboard, remembered, back on, axe`, { skip, timeout: 60000 }, async () => {
        const { ctx, page, google } = await visitor({ width, height });
        const status = page.locator('#counts-status'), btn = page.locator('#counts-btn');
        await page.goto(`${base}/about/`);
        await page.waitForFunction(() => document.cookie.includes('_ga='));
        // AA-191: Cookies is a section of Privacy, not a footer link. Other pages link to #cookies.
        await page.locator('footer.site-footer a', { hasText: 'Privacy' }).click();
        await page.waitForURL('**/privacy.html');
        await page.evaluate(() => { location.hash = 'cookies'; });
        await page.waitForURL('**/privacy.html#cookies');
        const gap = await page.evaluate(() => document.getElementById('cookies').getBoundingClientRect().top - document.querySelector('.nav-shell').getBoundingClientRect().bottom);
        assert.ok(gap >= -20 && gap < height / 2, `the heading is not under the bar (${gap}px)`);
        assert.equal(await status.innerText(), 'Visit counts are on in this browser.');
        assert.equal(await status.getAttribute('role'), 'status');
        assert.ok((await btn.boundingBox()).height >= 44);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scroll');

        let there = false;
        for (let i = 0; i < 40 && !there; i++) { await page.keyboard.press('Tab'); there = await page.evaluate(() => document.activeElement.id === 'counts-btn'); }
        assert.ok(there, 'Tab reaches the button');
        assert.notEqual(await btn.evaluate((e) => getComputedStyle(e).outlineStyle), 'none', 'the focus ring shows');
        if (SHOTS) { await page.evaluate(() => document.getElementById('cookies').scrollIntoView()); await page.screenshot({ path: join(SHOTS, `cookies-on-${width}.png`) }); }
        await page.keyboard.press('Enter');
        assert.match(await status.innerText(), /^Visit counts are off in this browser\./);
        assert.equal(await btn.innerText(), 'Turn visit counts back on');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'counts-btn', 'focus stays');
        assert.deepEqual(await gaCookies(ctx), [], 'its cookies are gone');
        if (SHOTS) { await page.evaluate(() => document.getElementById('turn-off').scrollIntoView()); await page.screenshot({ path: join(SHOTS, `cookies-off-${width}.png`) }); }
        await page.addScriptTag({ content: AXE });
        const axe = () => page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
        assert.deepEqual(await axe(), []);

        google.length = 0;
        await page.goto(`${base}/about/`);
        await page.waitForTimeout(700);
        assert.deepEqual(google, [], 'remembered on the next page');
        await page.goto(`${base}/privacy.html#turn-off`);
        assert.match(await status.innerText(), /^Visit counts are off/);
        await btn.focus();
        await page.keyboard.press('Space');
        assert.equal(await status.innerText(), 'Visit counts are on in this browser.');
        await page.goto(`${base}/about/`);
        await page.waitForFunction(() => document.cookie.includes('_ga='));
        assert.deepEqual(ids(google), [PUBLIC_GA], 'back on');
        await ctx.close();
    });
}

test('P-06 with Global Privacy Control: says it is already off, and asks for nothing', { skip, timeout: 60000 }, async () => {
    const { ctx, page, google } = await visitor({ gpc: true });
    await page.goto(`${base}/privacy.html#cookies`);
    assert.match(await page.locator('#counts-status').innerText(), /^Your browser sends Global Privacy Control, so Google Analytics is off here\./);
    assert.equal(await page.locator('#counts-btn').isVisible(), false);
    assert.deepEqual(google, []);
    if (SHOTS) await page.locator('#counts').screenshot({ path: join(SHOTS, 'cookies-gpc.png') });
    await ctx.close();
});
