// MATH WITH JODI (AA-227), every lesson: its first page, all of its parts, a practice set all right and one all wrong, at
// 1366 x 650, 1000 x 560 and 390 x 844. Nothing broken, nothing cut off, no sideways scroll, the site nav on every screen, and on
// both laptop sizes the whole question fits. Then every lesson on the live board with raised hands and no class (AA-282). No sign-in and no emulator: npm run test:math-with-jodi-sweep
// (about 8 minutes on one machine; MJ_SIZE=laptop|small|phone and MJ_PART=1/4 split it). Skips without Playwright.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { player, problems, liveProblems, SIZES } from './helpers/math-play.mjs';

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
        for (let m; (m = mine.shift());) for (const [k, f] of [['', () => look(`${m} first page`)], ['-learn', () => P.lesson(m)], ['-practice', () => P.set()], ['-practice', () => P.set({ miss: true })]]) {
            await page.goto('about:blank'); await page.goto(base); await page.evaluate(() => localStorage.clear()); await page.goto(`${base}#${m}${k}`); await page.waitForTimeout(40);
            try { await f(); } catch (e) { bad.push(`${m}${k}: ${e.message.slice(0, 300)}`); }
        }
        await page.close();
    };
    await Promise.all(Array.from({ length: of > 1 ? 1 : 4 }, walk)); assert.deepEqual([...new Set(bad)], []);
});

// Teach it live with no class: every screen of all 73, at the two board sizes and on a phone. The classes are in
// tests/math-with-jodi-live-walk.test.mjs.
const SDK = ['getDoc', ...(await readFile(join(ROOT, 'js/live-board.js'), 'utf8')).match(/import \{([^}]*)\} from 'https/)[1].split(',').map((x) => x.trim()).filter(Boolean)].filter((x, i, a) => a.indexOf(x) === i);
const BOARDS = { laptop: { width: 1366, height: 650 }, small: { width: 1024, height: 768 }, phone: SIZES.phone };
const noClass = (page) => page.route('**/*', (r) => { const u = r.request().url(); return /firebase-firestore/.test(u) ? r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: `const no = () => { throw new Error('nothing is read or written with no class'); }; export { ${SDK.map((n) => `no as ${n}`).join(', ')} };` }) : /auth-core/.test(u) ? r.fulfill({ contentType: 'text/javascript', body: 'window.AuthCore = { auth: {} };' }) : u.startsWith(base.slice(0, 20)) && !/telemetry/.test(u) ? r.continue() : r.abort(); });
for (const [size, viewport] of Object.entries(BOARDS).filter(([k]) => !only || only === k)) test(`every lesson on the board with raised hands (${viewport.width} x ${viewport.height}, part ${part} of ${of})`, { skip, timeout: 1500000 }, async () => {
    await up(); const mine = MODS.filter((m, i) => i % of === part - 1).map((m) => m.id), bad = [];
    const walk = async () => {
        const page = await browser.newPage({ viewport, reducedMotion: 'reduce' }), P = player(page); page.setDefaultTimeout(10000); page.on('pageerror', (e) => bad.push(`page error: ${e.message}`));
        await noClass(page);
        for (let m; (m = mine.shift());) try {
            const look = async (n) => { await page.waitForTimeout(30); for (const x of await liveProblems(page, { tall: size === 'phone' })) bad.push(`${m} ${n}: ${x}`); };
            await page.goto('about:blank'); await page.goto(`${base}#${m}-teach`);
            const beats = await page.evaluate((id) => { const b = window.mod2(id).beats, d = b[3]; return { steps: b[1].steps.length, asks: [b[0], b[4]].map((x) => ({ n: x.opts.length, vis: !!x.vis })), d: { I: { ...d.input, opts: undefined }, k: d.input.kind, ans: d.ans, rc: d.rc, form: d.form, opts: (d.input.opts || []).map((o) => !!o.ok) } }; }, m);
            for (const i of [0, 1]) {
                await page.waitForSelector('#lk-show'); assert.equal(await page.locator('.lk-big li').count(), beats.asks[i].n); assert.equal(await page.locator('#ll-scene .mj-pic').count() > 0, beats.asks[i].vis, `${m}: the picture of question ${i + 1}`); await look(`vote ${i + 1}`);
                await page.locator('.lk-hands input').first().fill('9'); await page.locator('.lk-hands input').nth(1).fill('8'); await page.click('#lk-show'); await page.waitForSelector('#lk-talk'); await look(`split ${i + 1}`);
                await page.click('#lk-check'); await page.waitForSelector('.mc-answers .yes'); await look(`answer ${i + 1}`); await page.click('#lk-next'); if (i) break;
                for (let k = 0; k < beats.steps; k++) { await look(`step ${k + 1}`); await page.click('#mj-next'); } await look('words'); await page.click('#lk-vote'); await page.waitForSelector('.mj-try'); await look('their turn');
                await P.right(beats.d); await page.click('.mj-say .btn'); await page.waitForSelector('.mj-try.ok'); await look('their turn, right'); await page.click('#lk-vote');
            }
            await page.waitForSelector('.mj-paper'); await look('practice'); await page.click('#lk-end'); await page.waitForSelector('.mc-end'); await look('the end');
        } catch (e) { bad.push(`${m}: ${e.message.slice(0, 300)}`); }
        await page.close();
    };
    await Promise.all(Array.from({ length: of > 1 ? 1 : 4 }, walk)); assert.deepEqual([...new Set(bad)], []);
});

// On slow Wi-Fi the board picks the size of its words before the fonts are in. When they arrive it measures again (AA-268).
test('slow fonts: a question on the board is not cut off once they arrive', { skip: skip || (part !== 1 || (only && only !== 'laptop') ? 'runs once, with the laptop' : false), timeout: 60000 }, async () => {
    await up(); const page = await browser.newPage({ viewport: BOARDS.laptop, reducedMotion: 'reduce' }); let late = 0;
    await noClass(page); await page.route('**/*.woff2', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); late++; await r.fallback(); });
    await page.goto(`${base}#multfrac-teach`); await page.waitForSelector('#lk-show'); await page.waitForTimeout(2500); assert.ok(late, 'the fonts came late');
    assert.deepEqual(await liveProblems(page, { tall: false }), []); await page.unrouteAll({ behavior: 'wait' }); await page.close();
});
