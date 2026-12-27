// THE NAV NEVER LEAVES (NV1, AA-219, William 2026-12-25): "the site nav is visible on every screen of
// every lesson, simulation, game, story and Challenge, first screen to last." Every page that carries the
// nav is opened, played (tests/helpers/nav-walk.mjs presses its start control and keeps going) and read to
// the bottom, at a laptop, a short laptop and a phone. On every screen the wordmark and My dashboard must
// be on screen, uncovered and pressable; at the end My dashboard is pressed and has to land on /.
// A page with the app bar (AA-261) is held to the same rule by its wordmark and Home tab.
//
//   npm run test:nav-walk              NAV_ONLY=the-dig npm run test:nav-walk     (one page)
//   NAV_SHOTS=<dir> saves each page's last screen
//
// The list is nav/nav.js PAGES, and the registry is held to it, so a new module is covered the day it
// ships with nothing to add here. A page the walk can't play is in CANNOT_PLAY with the reason: it still
// gets the first-screen, scroll and My dashboard checks. No emulator, no network. Skips without Playwright.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { mkdirSync } from 'node:fs';
import { serve, student, navProblem, stroll } from './helpers/nav-walk.mjs';

const require = createRequire(import.meta.url);
const { PAGES } = require('../nav/nav.js');
const MODULES = require('../public/data/modules-registry.json').modules;
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';

const SIZES = [{ width: 1366, height: 650 }, { width: 1000, height: 560 }, { width: 390, height: 844 }];
const SCREENS = 3;   // the start control, then two more screens in
const only = process.env.NAV_ONLY || '', SHOTS = process.env.NAV_SHOTS || '';
const urlOf = (p) => (p.slug === 'dashboard' ? '/' : `/${p.file.replace(/^public\//, '').replace(/index\.html$/, '')}`);

// Nothing to play, or nothing that plays here. Keep this short; every line needs its reason.
const MENU = 'a menu of links to the lessons, which are played themselves';
const CANNOT_PLAY = {
    '/jsh/digital-decisions-lab/': MENU,
    '/jsh/real-world-ready-lab/': MENU,
    '/jsh/room-to-think-lab/': MENU,
    '/jsh/ai-decisions-lab/': MENU,
    '/espanol/estampas/heredia/': MENU,
    '/videos/why-your-brain/why-you-cant-make-yourself-start/': 'the player waits for the database, so this only reads the page (tests/video-walk.test.mjs plays it)',
    '/videos/why-your-brain/why-you-forget-what-you-studied/': 'the player waits for the database, so this only reads the page (tests/video-walk.test.mjs plays it)',
};
// The dashboard is where the button goes, and teacher sign-in is where a teacher starts: neither is a
// student's activity, and both change what the bar offers once someone is signed in.
const NOT_WALKED = { '/': 'the dashboard itself', '/mission-control/': 'teacher sign-in' };

test('every module in the registry carries the site nav, as an activity', () => {
    const have = new Map(PAGES.map((p) => [urlOf(p), p]));
    const missing = MODULES.filter((m) => !m.retired && !(have.get(m.url) || {}).activity).map((m) => m.url);
    assert.deepEqual(missing, [], 'add these to nav/nav.js PAGES (activity: true), then npm run build:nav');
    const stale = [...Object.keys(CANNOT_PLAY), ...Object.keys(NOT_WALKED)].filter((u) => !have.has(u));
    assert.deepEqual(stale, [], 'these exceptions name pages that no longer carry the nav');
});

describe('the nav stays on every screen', { skip, concurrency: Math.max(2, Math.min(6, availableParallelism())) }, () => {
    let srv, base, browser;
    before(async () => { ({ srv, base } = await serve()); browser = await chromium.launch(); if (SHOTS) mkdirSync(SHOTS, { recursive: true }); });
    after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

    for (const p of PAGES) {
        const url = urlOf(p);
        if (NOT_WALKED[url] || !url.includes(only)) continue;
        const play = p.activity && !CANNOT_PLAY[url];
        for (const size of SIZES) {
            test(`${url} at ${size.width}x${size.height}`, { timeout: 150000 }, async () => {
                const { ctx, page } = await student(browser, base, size);
                try {
                    await page.goto(base + url);
                    await page.waitForTimeout(500);
                    const look = async (where) => assert.equal(await navProblem(page), '', where);
                    if (play) {
                        const { screens, taps } = await stroll(page, { screens: SCREENS, ms: 90000, look });
                        assert.ok(screens >= SCREENS, `only ${screens} screens in. If the lesson can't be played by tapping, teach tests/helpers/nav-walk.mjs; it pressed: ${taps.slice(-12).join(' | ')}`);
                    } else await look('the first screen');
                    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${url.replace(/\W+/g, '_')}${size.width}.png` });
                    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
                    await page.waitForTimeout(250);
                    if (p.activity) await look('scrolled to the bottom');
                    await page.locator('.nav-shell .nav-cta, .ab .ab-tab[href="/"]').click({ timeout: 5000 });
                    await page.waitForURL(`${base}/`, { timeout: 15000 });
                } finally { await ctx.close(); }
            });
        }
    }
});
