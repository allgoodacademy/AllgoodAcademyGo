// TOTALS WALK (AA-193): the AI tool's account signs in at /insider/ with an email and password,
// sees Totals and Channels and nothing else, and saves a Channels week. LOCAL emulators only.
//   npm run test:totals-walk
// The totals documents come from the real rollup over made-up students. TOTALS_SHOTS=<dir> saves
// screenshots. Skips without Playwright or without the emulators.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './helpers/ai-lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const skip = !chromium ? 'Playwright with Chromium is not installed' : !/^(127\.0\.0\.1|localhost):8080$/.test(EMU) ? 'no local emulators (run: npm run test:totals-walk)' : false;
const SHOTS = process.env.TOTALS_SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const AXE = (() => { try { return readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { return ''; } })();
const APP = 'allgood-academy', EMAIL = 'totals@example.com', PASSWORD = 'made-up-only-here';
let srv, base, browser, db;

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
    const { getAuth } = require('firebase-admin/auth');
    const app = initializeApp({ projectId: APP }, 'totals-walk');
    db = getFirestore(app);
    const auth = getAuth(app), root = db.collection('artifacts').doc(APP);
    const { switchTotals } = require('../scripts/totals-account.js');
    await auth.createUser({ uid: 'totals_bot', email: EMAIL, password: PASSWORD });
    await auth.createUser({ uid: 'plain_user', email: 'plain@example.com', password: PASSWORD });
    await switchTotals({ auth, db, email: EMAIL, on: true });
    const w = db.bulkWriter(), at = Timestamp.fromMillis(Date.now() - 864e5);
    for (let i = 0; i < 12; i++) {
        w.set(root.collection('users').doc(`tw_${i}`), { role: 'student', isGuest: true, displayName: `Made Up ${i}` });
        w.set(root.collection('sessions').doc(`tw_s${i}`), { uid: `tw_${i}`, module: 'social-intelligence', gameName: 'Social Intelligence', stream: 'core', sessionId: `tw_s${i}`, startedAt: at, lastSeenAt: at, activeMs: 6e4, completed: i < 3 });
    }
    await w.close();
    const { createRollups } = require('../functions/rollups.js');
    const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
    const ran = await createRollups({ db, appId: APP, FieldValue, loadCatalog, log: { info() {}, warn() {}, error: console.error } }).run({ by: 'walk' });
    assert.equal(ran.totalsError, undefined);
    ({ srv, base } = await serve());
    browser = await chromium.launch();
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function open(width, email) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.denied = [];
    page.on('console', (m) => { if (/permission/i.test(m.text())) page.denied.push(m.text()); });
    page.on('pageerror', (e) => page.denied.push(String(e)));
    await page.route('**/*', (r) => (/^(http:\/\/(127\.0\.0\.1|localhost)|https:\/\/www\.gstatic\.com|data:|blob:)/.test(r.request().url()) ? r.continue() : r.abort()));
    await page.goto(`${base}/insider/?emu=1`);
    await page.locator('#signin-screen summary').click();
    await page.fill('#totals-email', email); await page.fill('#totals-password', PASSWORD);
    await page.click('#totals-signin button');
    return { ctx, page };
}
const axe = async (page, label) => {
    if (!AXE) return;
    await page.evaluate(AXE);
    const v = await page.evaluate(async () => (await window.axe.run('#page', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
};

for (const width of [1366, 390]) test(`the totals account at ${width}: Totals and Channels, and nothing else`, { skip, timeout: 90000 }, async () => {
    const { ctx, page } = await open(width, EMAIL);
    await page.waitForSelector('[data-total="learners"]', { timeout: 20000 });
    assert.deepEqual((await page.locator('#nav a').allTextContents()).map((t) => t.trim()), ['Totals', 'Channels']);
    assert.match(await page.locator('[data-total="learners"]').textContent(), /10/, '12 students show as 10');
    assert.match(await page.locator('[data-total="finished"]').textContent(), /Too few to show/, '3 finishers are never shown');
    assert.ok(!/Made Up|tw_/.test(await page.locator('#page').textContent()));
    await axe(page, 'Totals');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/totals-${width}.png`, fullPage: true });
    // Every other page of Insider lands on Totals, and asks the database for nothing it would refuse.
    for (const h of ['#/people', '#/today', '#/inbox', '#/students/tw_1', '#/health', '#/old/courses', '#/tpt']) {
        await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(150);
        assert.equal(await page.locator('#page').getAttribute('data-page'), 'totals', h);
    }
    await page.evaluate(() => { location.hash = '#/channels'; });
    await page.waitForSelector('#social-form');
    for (const id of ['#ga-form', '#btn-pull-now', '#tpt-see-listings']) assert.equal(await page.locator(id).count(), 0, id);
    assert.ok(!/Stripe|Tagged sessions/i.test(await page.locator('#page').textContent()));
    await page.fill('#social-form [data-p="facebook"][data-m="posts"]', '4');
    await page.click('#social-form button[type="submit"]');
    await page.waitForFunction(() => { const i = document.querySelector('#social-form [data-p="facebook"][data-m="posts"]'); return i && i.getAttribute('value') === '4'; });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/channels-${width}.png`, fullPage: true });
    const saved = await db.collection('artifacts').doc(APP).collection('social_weekly').get();
    assert.equal(saved.docs[0].data().platforms.facebook.posts, 4);
    assert.deepEqual(page.denied, [], 'the page never asked for something the rules refuse');
    await ctx.close();
});

test('signing in before the page is ready waits for it, and never reloads', { skip, timeout: 90000 }, async () => {
    const ctx = await browser.newContext(), page = await ctx.newPage(); let loads = 0; page.on('domcontentloaded', () => { loads += 1; });
    await page.route('**/insider/math.js*', async (r) => { await new Promise((x) => setTimeout(x, 2000)); await r.continue(); });
    await page.goto(`${base}/insider/?emu=1`, { waitUntil: 'commit' });
    await page.locator('#signin-screen summary').click(); await page.fill('#totals-email', EMAIL); await page.fill('#totals-password', PASSWORD);
    assert.equal(await page.locator('#totals-signin button').isDisabled(), true); assert.equal(await page.locator('#btn-google-signin').isDisabled(), true);
    await page.click('#totals-signin button'); await page.waitForSelector('[data-total="learners"]', { timeout: 20000 });
    assert.equal(loads, 1); await ctx.close();
});

test('the same kind of login without the switch opens nothing', { skip, timeout: 60000 }, async () => {
    const { ctx, page } = await open(1366, 'plain@example.com');
    await page.waitForSelector('#denied-screen:not(.hidden)', { timeout: 20000 });
    assert.equal(await page.locator('#page').innerHTML(), '', 'no page is drawn');
    await ctx.close();
});
