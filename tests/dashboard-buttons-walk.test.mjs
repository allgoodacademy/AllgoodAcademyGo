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
//   - (AA-171) the class button, the search box or its button, and the shelf arrows are at least
//     44px (the icon buttons 44px wide too);
//   - (AA-171) both menus grow from the corner by their button in under 200ms, take a click right
//     away, don't replay when redrawn, and don't move at all with less motion;
//   - the top bar's controls stay on screen without overlapping, and nothing scrolls sideways
//     (also at 1280, 1180, 1090, 920 and 900);
//   - the account menu and Comms open and close by mouse and by keyboard;
//   - (AA-172) search's Clear and Close are at least 44px each way, stay inside the box and don't
//     overlap each other or the typed text;
//   - (AA-172) the Free teacher's "Pro" badge in the class menu is at least 4.5:1.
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
const FIT = [[1366, 768], [1280, 800], [1180, 800], [1090, 800], [1024, 768], [920, 800], [900, 800], [390, 844]];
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

async function start(id, width, height, reducedMotion = 'reduce') {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion });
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
            // AA-171. A teacher's class button arrives with the teacher's code, after the rows.
            if (id === 't-pro') {
                await page.locator('#sc-cls-btn').waitFor({ state: 'visible', timeout: WAIT });
                await atLeast44(page, '#sc-cls-btn', where, { wide: true });
            }
            await atLeast44(page, '.sc-srch-btn, .sc-srch-box', where, { wide: true });
            await atLeast44(page, '.sc-scroll', where, { wide: true });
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
    test(`${id}: the account menu${id === 't-pro' ? ' and Comms open and close' : ' opens and closes, and there is no Comms,'} by mouse and keyboard`, { skip }, async () => {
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
        if (id === 's-return') {   // AA-193: students can't message us, so they have no Comms
            assert.equal(await page.locator('#sc-comms').isVisible(), false);
            await ctx.close();
            return;
        }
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

// AA-171: the menus. [button, menu, the corner it grows from]
const MENUS = [['#sc-av', '#sc-acct', 'right'], ['#sc-cls-btn', '#sc-clsmenu', 'left']];
/* Presses the button and reads, in the same task, what is animating the menu it opened. */
const pressAndRead = (page, button, menu) => page.evaluate(([b, m]) => {
    document.querySelector(b).click();
    const el = document.querySelector(m);
    getComputedStyle(el).opacity;   // make the browser notice the menu, so its transition exists
    const origin = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat);
    return {
        runs: el.getAnimations().map((a) => ({ name: a.transitionProperty, ms: a.effect.getTiming().duration })),
        side: origin[0] < el.offsetWidth / 2 ? 'left' : 'right', top: origin[1],
        focused: el.contains(document.activeElement),
    };
}, [button, menu]);
const running = (page, menu) => page.locator(menu).evaluate((el) => el.getAnimations().length);

for (const [width, height] of SIZES) {
    test(`t-pro at ${width}x${height}: the menus grow from their button, once, and take a click at once`, { skip }, async () => {
        const { ctx, page } = await start('t-pro', width, height, 'no-preference');
        await page.locator('#sc-cls-btn').waitFor({ state: 'visible', timeout: WAIT });
        for (const [button, menu, side] of MENUS) {
            const r = await pressAndRead(page, button, menu);
            assert.deepEqual(r.runs.map((a) => a.name).sort(), ['opacity', 'transform'], `${menu}: what moves`);
            for (const a of r.runs) assert.ok(a.ms > 0 && a.ms < 200, `${menu}: ${a.ms}ms`);
            assert.equal(r.side, side, `${menu}: grows from the wrong side`);
            assert.equal(r.top, 0, `${menu}: grows from the top`);
            assert.ok(r.focused, `${menu}: focus moves into the menu`);
            // Its button is on that side of it.
            const b = await page.locator(button).boundingBox(), m = await page.locator(menu).boundingBox();
            assert.equal(b.x + b.width / 2 < m.x + m.width / 2 ? 'left' : 'right', side, `${menu}: where its button is`);
            await page.waitForTimeout(300);
            // Redrawn while open: nothing replays.
            await page.locator(menu).evaluate((el) => { el.innerHTML = el.innerHTML; });
            assert.equal(await running(page, menu), 0, `${menu}: a redraw replayed the motion`);
            await page.keyboard.press('Escape');
            await page.locator(menu).waitFor({ state: 'hidden', timeout: WAIT });
        }
        // A click in the same task as the opening one works, and clicking outside still closes.
        const open = await page.evaluate(() => {
            document.querySelector('#sc-cls-btn').click();
            document.querySelector('#sc-clsmenu [data-t="wall"]').click();
            return !document.querySelector('#sc-clsmenu').hidden;
        });
        assert.equal(open, false, 'the class menu item did nothing');
        await ctx.close();
    });
}

test('less motion: the menus do not animate at all, chosen or from the device', { skip }, async () => {
    for (const [reducedMotion, choice] of [['reduce', null], ['no-preference', 'less']]) {
        const { ctx, page } = await start('t-pro', 1024, 768, reducedMotion);
        if (choice) await page.evaluate((c) => window.AG_MOTION.set(c), choice);
        await page.locator('#sc-cls-btn').waitFor({ state: 'visible', timeout: WAIT });
        for (const [button, menu] of MENUS) {
            const r = await pressAndRead(page, button, menu);
            assert.deepEqual(r.runs, [], `${reducedMotion} ${choice}: ${menu}`);
            await page.keyboard.press('Escape');
        }
        // Choosing Full in the open account menu doesn't start the motion under the person.
        await page.locator('#sc-av').click();
        await page.locator('#sc-acct [data-set="motion"][data-val="full"]').click();
        assert.equal(await running(page, '#sc-acct'), 0, 'switching Motion replayed the menu');
        await ctx.close();
    }
});

// AA-172: Clear and Close in the search box. Close shows only where the box opens from its button.
for (const id of ['s-return', 't-pro']) {
    for (const [width, height] of SIZES) {
        test(`${id} at ${width}x${height}: search's Clear and Close are 44px and clear of each other`, { skip }, async () => {
            const { ctx, page } = await start(id, width, height);
            // The bar can swap the box for its button seconds after the cards show (a slow machine), so press whichever is
            // there at that moment, and read which it was after: search.js never changes the layout while the box is in use.
            await page.locator('#sc-srch-btn:visible, #sc-srch-q:visible').first().click();
            const fromButton = await page.locator('#sc-srch-btn').isVisible();
            await page.locator('#sc-srch-q').fill('badges');
            await atLeast44(page, '#sc-srch-x', `${id} ${width}`, { wide: true });
            if (fromButton) await atLeast44(page, '#sc-srch-done', `${id} ${width}`, { wide: true });
            const r = await page.evaluate(() => {
                const at = (s) => document.querySelector(s).getBoundingClientRect();
                const q = at('#sc-srch-q'), x = at('#sc-srch-x'), done = at('#sc-srch-done'), box = at('#sc-srch-box');
                return { textToClear: x.left - q.right, clearToClose: done.width ? done.left - x.right : 0, past: Math.max(x.right, done.right) - box.right };
            });
            assert.ok(r.textToClear >= 0, `Clear covers the typed text by ${-r.textToClear}px`);
            assert.ok(r.clearToClose >= 0, `Clear and Close overlap by ${-r.clearToClose}px`);
            assert.ok(r.past <= 0, `past the box by ${r.past}px`);
            await ctx.close();
        });
    }
}

test('the Pro badge in the Free teacher\'s class menu is at least 4.5:1', { skip }, async () => {
    for (const [width, height] of SIZES) {
        const { ctx, page } = await start('t-free', width, height);
        await page.locator('#sc-cls-btn').click();
        const pro = await paint(page, '#sc-clsmenu em.sc-pro');
        assert.ok(pro.ratio >= 4.5, `${width}: ${pro.color} is ${pro.ratio.toFixed(2)}:1`);
        await ctx.close();
    }
});
