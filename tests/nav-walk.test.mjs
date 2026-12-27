// THE NAV NEVER LEAVES (NV1, AA-219, William 2026-12-25): "the site nav is visible on every screen of
// every lesson, simulation, game, story and Challenge, first screen to last." Every page that carries the
// nav is opened, played (tests/helpers/nav-walk.mjs presses its start control and keeps going) and read to
// the bottom, at a laptop, a tablet, a short laptop and a phone. On every screen the site menu's name and Home (and
// Menu, on a phone) must be on screen, uncovered and pressable; at the end Home is pressed and has to land on /.
// It also holds every page to ONE LOOK (AA-264): the bar's computed styles must be the same on every page at a
// size, so a page whose own CSS restyles the menu fails, and so does one that makes it taller than MAX_HEIGHT.
//
//   npm run test:nav-walk              NAV_ONLY=the-dig npm run test:nav-walk     (one page)
//   NAV_SHOTS=<dir> saves each page's last screen
//
// The list is nav/nav.js PAGES, and the registry is held to it, so a new module is covered the day it
// ships with nothing to add here. A page the walk can't play is in CANNOT_PLAY with the reason: it still
// gets the first-screen, scroll and Home checks. No emulator, no network. Skips without Playwright.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { mkdirSync } from 'node:fs';
import { serve, student, navProblem, barLook, stroll } from './helpers/nav-walk.mjs';

const require = createRequire(import.meta.url);
const { PAGES, renderNav } = require('../nav/nav.js');
const MODULES = require('../public/data/modules-registry.json').modules;
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';

const SIZES = [{ width: 1366, height: 650 }, { width: 1024, height: 768 }, { width: 1000, height: 560 }, { width: 390, height: 844 }];
const MAX_HEIGHT = { '1366x650': 48, '1024x768': 57, '1000x560': 56, '390x844': 62 };   // what a lesson gave the old bar at its slimmest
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
    // What the bar looks like with no page around it: the generated markup alone, with the site's tokens and fonts.
    const looks = {};
    const plain = (kind, activity, size) => (looks[kind] ||= (async () => {
        const { ctx, page } = await student(browser, base, size);
        await page.route(`${base}/__plain`, (r) => r.fulfill({ contentType: 'text/html', body: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/assets/css/fonts.css"></head><body style="margin:0">${renderNav({ slug: 'plain', activity })}<main style="height:3000px"></main></body></html>` }));
        await page.goto(`${base}/__plain`); await page.waitForTimeout(300);
        await page.evaluate(() => window.scrollTo(0, 500)); await page.waitForTimeout(100);
        const look = await barLook(page); await ctx.close(); return look;
    })());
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
                    const at = `${size.width}x${size.height}`, kind = `${p.activity ? 'lesson' : 'site'} ${at}`, bar = await page.locator('.ab-bar').boundingBox();
                    assert.ok(bar.x === 0 && bar.width >= size.width - 16, `the menu goes edge to edge (${bar.x}, ${bar.width})`);
                    if (p.activity) assert.ok(bar.height <= MAX_HEIGHT[at], `the menu is ${bar.height}px high; a lesson gives it ${MAX_HEIGHT[at]}`);
                    await page.mouse.move(size.width / 2, size.height - 5);
                    const look1 = await barLook(page), like = await plain(kind, p.activity, size), off = [];
                    for (const [part, cs] of Object.entries(like)) for (const [k, v] of Object.entries(cs)) if (!look1[part] || look1[part][k] !== v) off.push(`${part} ${k}: ${look1[part] && look1[part][k]} (should be ${v})`);
                    assert.deepEqual(off.slice(0, 12), [], "the page's own CSS restyles the site menu");
                    await page.locator(p.activity && size.width <= 960 ? '.ab-bar .ab-home' : '.ab-bar .ab-tab[href="/"]').click({ timeout: 5000 });
                    await page.waitForURL(`${base}/`, { timeout: 15000 });
                } finally { await ctx.close(); }
            });
        }
    }
});
