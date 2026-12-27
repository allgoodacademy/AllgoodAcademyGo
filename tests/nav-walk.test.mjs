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
import { mkdirSync, readFileSync } from 'node:fs';
import { serve, student, navProblem, barLook, stroll } from './helpers/nav-walk.mjs';

const require = createRequire(import.meta.url);
const { PAGES, renderNav } = require('../nav/nav.js');
const { renderRow } = require('../nav/lesson-bar.js');
const MODULES = require('../public/data/modules-registry.json').modules;
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';

const SIZES = [{ width: 1366, height: 650 }, { width: 1024, height: 768 }, { width: 1000, height: 560 }, { width: 390, height: 844 }];
const MAX_HEIGHT = { '1366x650': 48, '1024x768': 57, '1000x560': 56, '390x844': 62 };   // what a lesson gave the old bar at its slimmest
const SCREENS = 3;   // the start control, then two more screens in
const AXE = (() => { try { return readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { return ''; } })();
const [part, parts] = (process.env.NAV_PART || '1/1').split('/').map(Number);   // CI splits the pages: NAV_PART=2/3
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
const HUB = 'the dashboard on one of its tabs, with the menu it draws itself: tests/hubs-walk.test.mjs walks it, Home and all';
const NOT_WALKED = { '/': 'the dashboard itself', '/mission-control/': 'teacher sign-in', '/jsh/': HUB, '/educational-games/': HUB, '/simulations/': HUB };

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

    // The shared row 2 (nav/lesson-bar.js) on a page of its own, driven as a lesson would drive it, and the rule that a made-up
    // top fails: the same page with a Home link of its own, then with its own CSS on the menu.
    const row = { name: 'A Made-Up Lesson With a Long Name', step: 'Case', sound: true, present: true, jump: true };
    const lesson = (own = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Made up</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/assets/css/fonts.css"></head><body style="margin:0">
${renderNav({ slug: 'activity', activity: true, tab: 'sims' })}
${own}${renderRow(row)}
<main style="height:2000px"><h1>Hi</h1></main></body></html>`;
    if (part === 1 && (!only || only === 'row')) for (const size of SIZES) test(`the shared row 2 at ${size.width}x${size.height}`, { timeout: 60000 }, async () => {
        const { ctx, page } = await student(browser, base, size);
        try {
            let own = '';
            await page.route(`${base}/__lesson`, (r) => r.fulfill({ contentType: 'text/html', body: lesson(own) }));
            await page.goto(`${base}/__lesson`);
            assert.equal(await page.locator('.lr-row button:visible').count(), 0, 'a button shows once the lesson says so');
            await page.evaluate(() => { window.heard = []; LessonBar.progress(2, 7); LessonBar.sound(false, (on) => heard.push(['sound', on])); LessonBar.present(false, (on) => { heard.push(['present', on]); document.body.classList.toggle('present', on); });
                LessonBar.jump([{ name: 'One' }, { name: 'Two', here: true }, { name: 'Three', open: false }], (i) => heard.push(['jump', i])); });
            await page.waitForTimeout(500);
            const box = await page.locator('.lr-row').boundingBox(), bar = await page.locator('.ab-bar').boundingBox();
            assert.equal(box.y, bar.y + bar.height, 'right under the site menu'); assert.ok(box.x === 0 && box.width >= size.width - 16 && box.height <= 64, JSON.stringify(box));
            for (const b of await page.locator('.lr-row button:visible').all()) { const r = await b.boundingBox(); assert.ok(r.width >= 44 && r.height >= 44 && r.x + r.width <= size.width, JSON.stringify(r)); }
            assert.match(await page.locator('.lr-step').innerText(), /Case\s*2 \/ 7/);
            await page.locator('.lr-sound').focus(); await page.keyboard.press('Enter'); assert.equal(await page.getAttribute('.lr-sound', 'aria-pressed'), 'true');
            await page.locator('.lr-jump').focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Tab');
            assert.equal(await page.evaluate(() => document.activeElement.textContent), 'One');
            await page.keyboard.press('Escape'); assert.ok(await page.locator('.lr-list').isHidden()); assert.ok(await page.evaluate(() => document.activeElement.matches('.lr-jump')), 'Escape goes back to the button');
            await page.click('.lr-jump'); assert.ok(await page.locator('.lr-list button', { hasText: 'Three' }).isDisabled());
            if (AXE) for (const open of [true, false]) { if (!open) await page.keyboard.press('Escape');
                await page.evaluate(AXE); const found = await page.evaluate(() => axe.run('.lr-row', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })); assert.deepEqual(found.violations.map((v) => `${v.id}: ${v.nodes[0].html}`), []); }
            if (SHOTS) await page.screenshot({ path: `${SHOTS}/_row${size.width}.png` });
            await page.click('.lr-jump').catch(() => {}); await page.locator('.lr-list button', { hasText: 'One' }).click();
            await page.evaluate(() => window.scrollTo(0, 900)); assert.equal((await page.locator('.lr-row').boundingBox()).y, bar.height, 'it stays as you scroll');
            await page.click('.lr-present'); assert.ok(await page.locator('.ab-bar').isHidden(), 'Present puts the site menu away'); await page.waitForTimeout(100);
            assert.equal((await page.locator('.lr-row').boundingBox()).y, 0, 'and the row takes its place, so Present can be turned off');
            await page.click('.lr-present'); assert.ok(await page.locator('.ab-bar').isVisible());
            assert.deepEqual(await page.evaluate(() => heard), [['sound', true], ['jump', 0], ['present', true], ['present', false]]);
            assert.equal(await navProblem(page), '');
            own = '<a href="/" style="display:block;padding:20px">Home</a>'; await page.goto(`${base}/__lesson`);
            assert.match(await navProblem(page), /its own Home link/);
            own = '<style>div{letter-spacing:2px}nav{display:none}</style>'; await page.goto(`${base}/__lesson`); await page.waitForTimeout(200);
            assert.equal(await navProblem(page), '', "a page's plain rules can't reach the menu");
            own = '<style>html body .ab-bar.ab-bar a.ab-brand{letter-spacing:2px}</style>'; await page.goto(`${base}/__lesson`); await page.waitForTimeout(200);
            assert.equal((await barLook(page))['ab-brand 1']['letter-spacing'], '2px', 'and one aimed at it shows in its look, which the walk compares');
        } finally { await ctx.close(); }
    });

    // Who sees which tabs, settled before the page's own content is drawn, on a lesson and on a site page; at each size, and at
    // 683x384 (a 1366 laptop at 200% zoom): nothing runs off the side, every target is big enough, axe is clean, keys work.
    const SIGNED_OUT = ['Home', 'For teachers', 'Labs', 'Games', 'Simulations', 'Español', 'Videos'];
    const FACES = {
        'signed out': [{}, SIGNED_OUT, 'Teacher sign in'],
        student: [{ ag_role: 'student' }, SIGNED_OUT.filter((t) => t !== 'For teachers'), 'Teacher sign in'],
        teacher: [{ ag_account: '1' }, ['Home', 'Class', ...SIGNED_OUT.slice(1)], 'Account menu'],
    };
    if (part === parts && (!only || only === 'faces')) for (const [face, [stored, tabs, button]] of Object.entries(FACES)) for (const url of ['/simulations/seasons/', '/about/']) test(`the menu for ${face} on ${url}`, { timeout: 120000 }, async () => {
        for (const size of [...SIZES, { width: 1100, height: 768 }, { width: 961, height: 700 }, { width: 683, height: 384 }, { width: 320, height: 640 }]) {
            const at = `${size.width}x${size.height}`, { ctx, page } = await student(browser, base, size), slim = url !== '/about/' && size.width <= 960;
            try {
                await ctx.addInitScript((kv) => { for (const k in kv) localStorage.setItem(k, kv[k]); document.addEventListener('DOMContentLoaded', () => { window.first = document.documentElement.className; }); }, stored);
                await page.goto(base + url); await page.waitForTimeout(300);
                if (slim) { await page.locator('.ab-more').focus(); await page.keyboard.press('Enter'); assert.equal(await page.getAttribute('.ab-more', 'aria-expanded'), 'true'); }
                const seen = () => page.evaluate(() => [...document.querySelectorAll('.ab-bar .ab-tab')].filter((e) => e.checkVisibility()).map((e) => e.querySelector('.l').textContent));
                assert.deepEqual(await seen(), tabs, at);
                assert.equal(/ab-(teacher|student)/.exec(await page.evaluate(() => window.first))?.[1] || 'signed out', face, 'known before the page is drawn');
                assert.equal(await page.getByRole('link', { name: 'Teacher sign in' }).or(page.getByRole('button', { name: 'Account menu' })).or(page.getByRole('button', { name: 'Sign out on this device' })).first().isVisible(), true, `${button} at ${at}`);
                const small = await page.evaluate(() => [...document.querySelectorAll('.ab-bar a, .ab-bar button')].filter((e) => e.checkVisibility()).map((e) => [e.textContent.trim() || e.getAttribute('aria-label'), e.getBoundingClientRect()]).filter(([, r]) => r.width < 24 || r.height < 24 || r.left < 0 || r.right > innerWidth + 0.5).map(([t, r]) => `${t} ${JSON.stringify(r)}`));
                assert.deepEqual(small, [], at);
                const bar = await page.evaluate(() => { const r = [...document.querySelectorAll('.ab-bar > *, .ab-bar .ab-tabs, .ab-bar .ab-me')].filter((e) => e.checkVisibility() && getComputedStyle(e).display !== 'contents' && getComputedStyle(e).position !== 'fixed').map((e) => [e.className, e.getBoundingClientRect()]); const hit = []; r.forEach(([a, x], i) => r.slice(i + 1).forEach(([b, y]) => { if (!document.querySelector(`.${a.split(' ')[0]}`).contains(document.querySelector(`.${b.split(' ')[0]}`)) && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) hit.push(`${a} over ${b}`); })); return hit; });
                assert.deepEqual(bar, [], `nothing in the menu overlaps at ${at}`);
                if (AXE) { await page.evaluate(AXE); assert.deepEqual(await page.evaluate(async () => (await axe.run('.ab-bar', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)), [], at); }
                if (SHOTS) await page.screenshot({ path: `${SHOTS}/_face_${face}${url.replace(/\W+/g, '_')}${size.width}.png` });
                if (slim) { await page.keyboard.press('Escape'); assert.deepEqual(await seen(), []); assert.ok(await page.evaluate(() => document.activeElement.matches('.ab-more')), 'Escape goes back to Menu'); }
                else if (face === 'teacher') { await page.locator('.ab-av').focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'My class'); await page.keyboard.press('Escape'); assert.ok(await page.evaluate(() => document.activeElement.matches('.ab-av'))); }
            } finally { await ctx.close(); }
        }
    });

    for (const [i, p] of PAGES.entries()) {
        const url = urlOf(p);
        if (i % parts !== part - 1) continue;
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
