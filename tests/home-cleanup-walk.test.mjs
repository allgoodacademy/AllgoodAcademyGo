// HOME CLEANUP WALK (AA-177, HM1; search is AA-173), on the BUILT /demo/ (sample data only, no
// emulators, no network off the local server):
//
//   node scripts/build-demo.mjs && npm run test:buttons-walk
//
//   1. In a row of mixed kinds no card is taller than its neighbours (a title may wrap once), so
//      nothing leaves a gap under the row; the Estampas row still lists its niveles.
//   2. The slide arrows and dots never touch the lead art, on any slide, from 320 to 1920.
//   3. The logo and the menu keep clear space between them, and the bulb keeps its shape.
//   4. The four AI Decisions Labs show four different pictures, each with its lead medal.
//   5. An option marked with the arrow keys stays marked when the badges load late.
//   6. A crowded top bar settles on one layout, however wide the text renders.
//   7. The teacher's roster download gives a file with no email in it.
// Skips (does not fail) without Playwright or without a built demo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
const WAIT = 30000;
const SIZES = [[1920, 900], [1366, 650], [1280, 560], [1024, 650], [920, 700], [768, 800], [390, 780], [320, 640]];
const AI_LABS = ['thinking-with-ai', 'fact-checking-ai', 'ai-companions', 'creating-with-ai'];

let srv, browser;
before(async () => { if (skip) return; srv = await serve(PUBLIC); browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); if (srv) await srv.close(); });

async function start(id, width, height, hold = null) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => {
        const u = r.request().url();
        return u.startsWith(srv.base) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort();
    });
    if (hold) await ctx.route('**/data/skills.json*', async (r) => { await hold; await r.continue(); });
    const page = await ctx.newPage();
    await page.goto(`${srv.base}/demo/?persona=${id}`);
    await page.waitForSelector('.sc-card', { state: 'attached', timeout: WAIT });
    const welcome = page.locator('#welcome [data-role="student"]');
    if (await welcome.isVisible().catch(() => false)) await welcome.click();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    const offer = page.locator('#save-modal [data-a="close"]').first();
    if (await offer.isVisible().catch(() => false)) await offer.click();
    return { ctx, page };
}

for (const id of ['s-new', 's-return', 't-preview']) {
    test(`${id}: slide controls, logo and mixed rows at every size`, { skip, timeout: 180000 }, async () => {
        const { ctx, page } = await start(id, 1366, 650);
        for (const [width, height] of SIZES) {
            await page.setViewportSize({ width, height });
            await page.waitForTimeout(350);
            const where = `${id} ${width}x${height}`;
            const slides = await page.locator('.sc-dot').count();
            // A student's hero is the world (AA-300): one picture, no slides. A teacher's still has them.
            if (id[0] === 't') assert.ok(slides > 1, `${where}: Home has slides to move between`);
            else assert.equal(slides, 0, `${where}: a student's hero has no slides`);
            for (let k = 0; k < slides; k++) {
                await page.locator('.sc-dot').nth(k).evaluate((e) => e.click());
                const hit = await page.evaluate(() => {
                    const art = document.querySelector('.sc-slide:not([hidden]) .sc-hero-art');
                    if (!art || !art.getClientRects().length) return 0;
                    const a = art.getBoundingClientRect();
                    return [...document.querySelectorAll('#sc-hero-nav button')].map((b) => b.getBoundingClientRect())
                        .filter((r) => r.left < a.right && a.left < r.right && r.top < a.bottom && a.top < r.bottom).length;
                });
                assert.equal(hit, 0, `${where}: ${hit} slide controls sit on the art of slide ${k + 1}`);
            }
            const bar = await page.evaluate(() => {
                const R = (e) => e.getBoundingClientRect();
                const brand = document.querySelector('.sc-brand'), tabs = R(document.querySelector('.sc-tabs')), img = R(brand.querySelector('img')), word = R(brand.querySelector('span')), b = R(brand);
                return { right: Math.max(b.right, word.width > 2 ? word.right : 0), top: b.top, bottom: b.bottom, tabs: { left: tabs.left, top: tabs.top, bottom: tabs.bottom }, img: [img.width, img.height] };
            });
            assert.deepEqual(bar.img.map(Math.round), [26, 26], `${where}: the bulb keeps its shape`);
            if (bar.top < bar.tabs.bottom && bar.tabs.top < bar.bottom) assert.ok(bar.tabs.left - bar.right >= 8, `${where}: logo ends at ${bar.right}, menu starts at ${bar.tabs.left}`);
            const rows = await page.evaluate(() => [...document.querySelectorAll('#sc-home-rows .sc-row.mixed')].map((r) => ({
                title: r.closest('.sc-shelf').querySelector('h2').textContent,
                line: parseFloat(getComputedStyle(r.querySelector('.sc-cap .t')).lineHeight),
                heights: [...r.children].map((c) => c.querySelector('.sc-cap').getBoundingClientRect().bottom - c.getBoundingClientRect().top),
            })));
            // A Lab Pack's row is always mixed (Labs and a Challenge). Up next is mixed only while its new lessons are of two kinds, which
            // changes with the date (AA-237), so its cards are measured whenever it is and it isn't asked to be.
            assert.ok(rows.length > 0, `${where}: Home has a row of mixed kinds`);
            for (const r of rows) {
                const gap = Math.max(...r.heights) - Math.min(...r.heights);
                assert.ok(gap <= r.line + 1, `${where}: "${r.title}" has a card ${Math.round(gap)}px taller than its neighbours`);
            }
        }
        assert.ok(await page.locator('#sc-home-rows .sc-ecard .sc-nlist').count() > 0, 'the Estampas row still lists its niveles');
        await ctx.close();
    });
}

test('the four AI Decisions Labs show four different pictures, each with its medal', { skip, timeout: 60000 }, async () => {
    for (const id of ['s-new', 't-just']) {
        const { ctx, page } = await start(id, 1366, 650);
        await page.waitForSelector('.sc-card[data-medal]', { state: 'attached', timeout: WAIT });
        const tiles = await page.evaluate((ids) => ids.map((i) => {
            const c = document.querySelector(`#sc-home-rows .sc-card[data-id="${i}"]`);
            const img = c && c.querySelector('.sc-art > img');
            return { id: i, src: img && img.getAttribute('src'), drawn: !!img && c.querySelectorAll('.st-pin .sb-badge').length };
        }), AI_LABS);
        assert.deepEqual(tiles.map((t) => t.drawn), [1, 1, 1, 1], `${id}: a picture and one medal each: ${JSON.stringify(tiles)}`);
        assert.equal(new Set(tiles.map((t) => t.src)).size, 4, `${id}: four different pictures`);
        for (const t of tiles) assert.ok(t.src.includes(t.id), `${t.id} shows its own picture`);
        await ctx.close();
    }
});

test('AA-173: the marked search result stays marked when badges load late', { skip, timeout: 60000 }, async () => {
    for (const words of ['', 'ai']) {
        let release;
        const { ctx, page } = await start('s-two-classes', 1366, 650, new Promise((r) => { release = r; }));
        await page.keyboard.press('/');
        await page.waitForSelector('#sc-srch-pop:not([hidden])');
        if (words) await page.fill('#sc-srch-q', words);
        await page.waitForFunction(() => document.querySelectorAll('#sc-srch-list [role="option"]').length > 1);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('ArrowDown');
        const marked = () => page.evaluate(() => {
            const el = document.getElementById(document.getElementById('sc-srch-q').getAttribute('aria-activedescendant') || 'none');
            return { on: document.querySelectorAll('#sc-srch-list [aria-selected="true"]').length, what: el && el.getAttribute('aria-selected') === 'true' ? `${el.dataset.g || ''}|${el.dataset.id || ''}|${el.dataset.action || ''}|${el.dataset.sugg || ''}` : null };
        });
        const was = await marked();
        assert.ok(was.what, 'an option is marked');
        await page.evaluate(() => {
            window.redraws = 0;
            new MutationObserver(() => { window.redraws++; }).observe(document.getElementById('sc-srch-list'), { childList: true });
        });
        release();
        await page.waitForFunction(() => window.redraws > 0, null, { timeout: WAIT });
        await page.waitForTimeout(300);
        assert.deepEqual(await marked(), { on: 1, what: was.what }, `"${words}": the same option is still marked`);
        // New words start again with nothing marked, and so does a fresh opening.
        await page.fill('#sc-srch-q', 'scam');
        assert.equal((await marked()).what, null, 'new words, nothing marked');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Escape');
        await page.click('#sc-srch-q');
        assert.equal((await marked()).what, null, 'opened again, nothing marked');
        await ctx.close();
    }
});

test('a crowded top bar settles, however wide the text renders', { skip, timeout: 180000 }, async () => {
    const { ctx, page } = await start('t-just', 1024, 768);
    const style = await page.addStyleTag({ content: 'x{}' });
    for (let px = 0; px <= 2; px += 0.2) {
        await style.evaluate((e, n) => { e.textContent = `.sc-top *{letter-spacing:${n}px!important}`; }, px);
        // Settled: the same layout for 30 frames in a row, well inside 5 seconds.
        const settled = await page.evaluate(() => new Promise((done) => {
            const box = document.querySelector('#sc-srch'), t0 = performance.now();
            const seen = () => `${box.dataset.fit} ${Math.round(document.querySelector('#sc-cls-btn').getBoundingClientRect().left)}`;
            let last = '', same = 0;
            const step = () => {
                const now = seen();
                same = now === last ? same + 1 : 0;
                last = now;
                if (same >= 30) done(true); else if (performance.now() - t0 > 5000) done(false); else requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }));
        assert.ok(settled, `letter-spacing ${px.toFixed(1)}px: the bar never stops changing its layout`);
    }
    await ctx.close();
});

test('the roster download gives a file, and no email is in it', { skip, timeout: 120000 }, async () => {
    const { ctx, page } = await start('t-pro', 1366, 900);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.locator('.sc-tabs [data-sc-view="class"]').first().click();
    await page.locator('.sc-ctabs [data-sc-view="students"]').click();
    const button = page.locator('#btn-export-csv');
    await button.waitFor({ state: 'visible', timeout: WAIT });
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }).catch(() => null), button.click()]);
    assert.deepEqual(errors, [], 'the button raised no error');
    assert.ok(file, 'the button downloads a file');
    assert.match(file.suggestedFilename(), /-roster\.csv$/);
    const text = readFileSync(await file.path(), 'utf8');
    assert.match(text.split('\n')[0], /^"Name","Last Active"/);
    assert.ok(text.trim().split('\n').length > 1, 'one row per student');
    assert.ok(!/@|email/i.test(text), 'no email in the file');
    await ctx.close();
});
