// DASHBOARD BUTTONS WALK (AA-161, CB1): tap sizes and button contrast, on the BUILT /demo/
// (sample data only, no emulators, no network off the local server):
//
//   node scripts/build-demo.mjs && npm run test:buttons-walk
//
// For a student and teachers at 1366x768, 1024x768 and 390x844 it checks that
//   - every top tab, filter chip, settings switch button and round top-bar button is at least
//     44px tall (the round ones 44px wide too);
//   - the Next step card's orange button is white, bold and at least 4.5:1, and so is the
//     account circle's letter against its orange (white, at least 4.5:1);
//   - the top bar's controls stay on screen without overlapping, and nothing scrolls sideways
//     (also at 1280 and 900);
//   - the account menu and Comms open and close by mouse and by keyboard.
// Skips (does not fail) without Playwright or without a built demo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { serve } from '../scripts/demo-seed/serve.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const built = existsSync(join(PUBLIC, 'demo/mock/boot.js'));
const skip = !chromium ? 'Playwright with Chromium is not installed' : !built ? 'no built demo (run: node scripts/build-demo.mjs)' : false;
const SHOTS = process.env.BUTTON_SHOTS || '';
const WAIT = 30000;
const SIZES = [[1366, 768], [1024, 768], [390, 844]];
const FIT = [[1366, 768], [1280, 800], [1024, 768], [900, 800], [390, 844]];
// s-return: a student. t-pro: a teacher with classes. t-preview: the widest teacher bar.
const WHO = ['s-return', 't-pro', 't-preview'];

let srv, browser;
before(async () => {
    if (skip) return;
    srv = await serve(PUBLIC);
    browser = await chromium.launch();
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) await srv.close(); });

async function start(id, width, height) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => {
        const u = r.request().url();
        return u.startsWith(srv.base) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort();
    });
    const page = await ctx.newPage();
    await page.goto(`${srv.base}/demo/?persona=${id}`);
    await page.waitForSelector('.sc-card', { state: 'attached', timeout: WAIT });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);   // the card, the strip and search's fit() settle after the rows
    // A returning student may be offered "Keep your progress": close it, as a student would.
    const offer = page.locator('#save-modal [data-a="close"]').first();
    if (await offer.isVisible().catch(() => false)) await offer.click();
    return { ctx, page };
}
/* Switch views the way the tab does, without caring what else is over the page. */
const view = async (page, v) => { await page.locator(`.sc-tab[data-sc-view="${v}"]`).evaluate((e) => e.click()); await page.waitForTimeout(250); };

const sizes = (page, selector) => page.evaluate((sel) => [...document.querySelectorAll(sel)]
    .filter((e) => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0)
    .map((e) => { const r = e.getBoundingClientRect(); return { name: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30), w: r.width, h: r.height }; }), selector);

async function atLeast44(page, selector, where, { wide = false } = {}) {
    const found = await sizes(page, selector);
    assert.ok(found.length, `${where}: nothing matches ${selector}`);
    for (const f of found) {
        assert.ok(f.h >= 43.99, `${where}: ${selector} "${f.name}" is ${f.h}px tall`);
        if (wide) assert.ok(f.w >= 43.99, `${where}: ${selector} "${f.name}" is ${f.w}px wide`);
    }
}

const paint = (page, selector) => page.locator(selector).first().evaluate((el) => {
    const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const s = getComputedStyle(el);
    const [hi, lo] = [lum(rgb(s.color)), lum(rgb(s.backgroundColor))].sort((a, b) => b - a);
    return { color: s.color, weight: Number(s.fontWeight), ratio: (hi + 0.05) / (lo + 0.05) };
});

for (const id of WHO) {
    for (const [width, height] of SIZES) {
        test(`${id} at ${width}x${height}: 44px controls`, { skip }, async () => {
            const { ctx, page } = await start(id, width, height);
            const where = `${id} ${width}`;
            await atLeast44(page, '.sc-tab', where);
            await atLeast44(page, '.sc-top .sc-iconbtn, .sc-top .sc-av', where, { wide: true });
            for (const v of ['sims', 'espanol']) {
                await view(page, v);
                await atLeast44(page, '.sc-chip', `${where} ${v}`);
            }
            await page.locator('#sc-av').click();
            await atLeast44(page, '#sc-acct .sc-seg button', `${where} account menu`);
            await ctx.close();
        });
    }
    for (const [width, height] of FIT) {
        test(`${id} at ${width}x${height}: the top bar fits`, { skip }, async () => {
            const { ctx, page } = await start(id, width, height);
            const r = await page.evaluate(() => {
                const els = [...document.querySelectorAll('.sc-top a, .sc-top button, .sc-srch-box')]
                    .filter((e) => e.checkVisibility({ checkVisibilityCSS: true }) && !e.closest('[role="listbox"], .sc-srch-box > *') && e.getBoundingClientRect().width > 2)
                    .map((e) => ({ name: e.id || (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20) || e.className, r: e.getBoundingClientRect() }));
                const off = els.filter((e) => e.r.left < -0.5 || e.r.right > innerWidth + 0.5).map((e) => e.name);
                const over = [];
                els.forEach((a, i) => els.slice(i + 1).forEach((b) => {
                    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
                    const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
                    if (x > 1 && y > 1) over.push(`${a.name} / ${b.name}`);
                }));
                return { off, over, scroll: document.documentElement.scrollWidth - innerWidth };
            });
            assert.deepEqual(r.off, [], 'off screen');
            assert.deepEqual(r.over, [], 'overlapping');
            assert.ok(r.scroll <= 0, `sideways scroll of ${r.scroll}px`);
            if (SHOTS) await page.screenshot({ path: join(SHOTS, `${id}-${width}.png`) });
            await ctx.close();
        });
    }
}

test('the Next step button and the account letter are white on orange, at least 4.5:1', { skip }, async () => {
    for (const id of ['t-free', 't-wait']) {
        const { ctx, page } = await start(id, 1024, 768);
        const go = await paint(page, '.ns-go');
        assert.equal(go.color, 'rgb(255, 255, 255)', `${id}: .ns-go color`);
        assert.ok(go.weight >= 700, `${id}: .ns-go weight ${go.weight}`);
        assert.ok(go.ratio >= 4.5, `${id}: .ns-go ${go.ratio.toFixed(2)}:1`);
        const av = await paint(page, '#sc-av');
        assert.equal(av.color, 'rgb(255, 255, 255)', `${id}: .sc-av color`);
        assert.ok(av.ratio >= 4.5, `${id}: .sc-av ${av.ratio.toFixed(2)}:1`);
        await ctx.close();
    }
});

for (const id of ['s-return', 't-pro']) {
    test(`${id}: the account menu and Comms open and close by mouse and keyboard`, { skip }, async () => {
        const { ctx, page } = await start(id, 1024, 768);
        const menu = page.locator('#sc-acct'), comms = page.locator('dialog.sc-drawer');
        await page.locator('#sc-av').click();
        await menu.waitFor({ state: 'visible', timeout: WAIT });
        await page.locator('#sc-av').click();
        await menu.waitFor({ state: 'hidden', timeout: WAIT });
        await page.locator('#sc-av').focus();
        await page.keyboard.press('Enter');
        await menu.waitFor({ state: 'visible', timeout: WAIT });
        await page.keyboard.press('Escape');
        await menu.waitFor({ state: 'hidden', timeout: WAIT });
        await page.locator('#sc-comms').click();
        await comms.waitFor({ state: 'visible', timeout: WAIT });
        await comms.locator('.comms-dx').click();
        await comms.waitFor({ state: 'hidden', timeout: WAIT });
        await page.locator('#sc-comms').focus();
        await page.keyboard.press('Enter');
        await comms.waitFor({ state: 'visible', timeout: WAIT });
        await page.keyboard.press('Escape');
        await comms.waitFor({ state: 'hidden', timeout: WAIT });
        await ctx.close();
    });
}
