// MATH WITH JODI (AA-227), every lesson: its first page, all of its parts, its board, a practice set all right and one all wrong, at
// 1366 x 650, 1000 x 560 and 390 x 844. Nothing broken, nothing cut off, no sideways scroll, the site nav on every screen but the
// board, and on both laptop sizes the whole question fits. No sign-in and no emulator: npm run test:math-with-jodi-sweep
// (about 8 minutes on one machine; MJ_SIZE=laptop|small|phone and MJ_PART=1/4 split it). Skips without Playwright.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { player, problems, SIZES } from './helpers/math-play.mjs';

const require = createRequire(import.meta.url), { MODS } = require('../scripts/lib/math-with-jodi.js');
let chromium; try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const ROOT = fileURLToPath(new URL('../public/', import.meta.url)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const skip = chromium ? false : 'Playwright with Chromium is not installed', [part, of] = (process.env.MJ_PART || '1/1').split('/').map(Number), only = process.env.MJ_SIZE || '';
let srv, browser, base;
const up = async () => {
    if (base) return; srv = createServer(async (q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; try { const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT)) throw new Error('outside'); const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}/jsh/math-with-jodi/`; browser = await chromium.launch();
};
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

for (const [size, viewport] of Object.entries(SIZES).filter(([k]) => !only || only === k)) test(`every lesson opens and plays, right and wrong (${size}, part ${part} of ${of})`, { skip, timeout: 1500000 }, async () => {
    await up(); const mine = MODS.filter((m, i) => i % of === part - 1).map((m) => m.id), bad = [];
    const walk = async () => {
        const page = await browser.newPage({ viewport, reducedMotion: 'reduce' }); page.setDefaultTimeout(10000); page.on('pageerror', (e) => bad.push(`page error: ${e.message}`));
        await page.route('**/*', (r) => (r.request().url().startsWith(base.slice(0, 20)) && !/auth-core|telemetry/.test(r.request().url()) ? r.continue() : r.abort()));
        const look = async (n) => { for (const x of await problems(page, { fits: size !== 'phone' })) bad.push(`${n}: ${x}`); }, P = player(page, { look });
        for (let m; (m = mine.shift());) for (const [k, f] of [['', () => look(`${m} first page`)], ['-learn', () => P.lesson(m)], ['-teach', () => look(`${m} board`)], ['-practice', () => P.set()], ['-practice', () => P.set({ miss: true })]]) {
            await page.goto('about:blank'); await page.goto(base); await page.evaluate(() => localStorage.clear()); await page.goto(`${base}#${m}${k}`); await page.waitForTimeout(40);
            try { await f(); } catch (e) { bad.push(`${m}${k}: ${e.message.slice(0, 300)}`); }
        }
        await page.close();
    };
    await Promise.all(Array.from({ length: of > 1 ? 1 : 4 }, walk)); assert.deepEqual([...new Set(bad)], []);
});
