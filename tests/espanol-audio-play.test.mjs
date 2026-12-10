// ESPAÑOL AUDIO IN A BROWSER (AA-60, VS-1: no robot voice). Opens each recorded-voice story in
// headless Chromium at Chromebook size and asserts that:
//   - El Viaje asks for its manifest as the page opens, before any tap;
//   - a tapped line plays its MP3, and the browser voice (speechSynthesis) is never used;
//   - when play() is refused (as Safari does once a clip starts outside a tap) or a line has no
//     clip, the line's text shows instead (body.showtext on El Viaje and El Mundial; the blurred
//     line clears on La selva and La Habana), and say() still resolves so the story carries on.
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`). Skips without it. Run: npm run test:audio-play
// Everything is served locally; Firebase and other outside hosts are blocked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const STORIES = ['el-viaje', 'la-selva', 'el-mundial', 'la-habana'];
const CHROMEBOOK = { width: 1366, height: 768 };

function serve() {
    const srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// Runs before the page's own scripts: counts every use of the browser voice, records every
// clip handed to play(), and (refuse=true) makes play() fail as a locked iPhone does.
const SPY = (refuse) => {
    window.__voice = 0; window.__plays = [];
    try {
        if (window.speechSynthesis) {
            window.speechSynthesis.speak = () => { window.__voice++; };
            window.speechSynthesis.getVoices = () => { window.__voice++; return []; };
        }
        if (window.SpeechSynthesisUtterance) {
            const U = window.SpeechSynthesisUtterance;
            window.SpeechSynthesisUtterance = function (...a) { window.__voice++; return new U(...a); };
        }
    } catch (e) { /* ignore */ }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
        window.__plays.push(this.src);
        if (refuse) return Promise.reject(new DOMException('The request is not allowed by the user agent.', 'NotAllowedError'));
        return play.call(this);
    };
};

async function open(browser, base, slug, { refuse }) {
    const ctx = await browser.newContext({ viewport: CHROMEBOOK });
    const page = await ctx.newPage();
    const errors = [], requests = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => requests.push(new URL(r.url()).pathname));
    await page.route('**/*', (route) => (new URL(route.request().url()).host === new URL(base).host ? route.continue() : route.abort()));
    await page.addInitScript(SPY, refuse);
    // Each story fetches its manifest as it opens (the El Viaje check below relies on that too).
    const manifest = page.waitForResponse((r) => new URL(r.url()).pathname === `/assets/audio/espanol/${slug}/manifest.json`, { timeout: 10000 });
    await page.goto(`${base}/espanol/${slug}/`);
    await manifest;
    await page.waitForTimeout(200);
    return { ctx, page, errors, requests };
}

// The first three lines a student can tap at the start of each story (El Viaje: two questions and
// a phone message). Clicked in page so hidden scenes don't matter; a real mouse press goes first,
// as a student's tap does (it is what unlocks the Audio element).
const LINES = {
    'el-viaje': [['.prompt .say', 0], ['.phone .b', 0], ['.phone .b', 1]],
    'el-mundial': [['.prompt .say', 0], ['.prompt .say', 1], ['.prompt .say', 2]],
    'la-selva': [['.line .play', 0], ['.narr .play', 0], ['.line .play', 1]],
    'la-habana': [['.line .play', 0], ['.narr .play', 0], ['.line .play', 1]],
};
const tap = (page, sel, i) => page.evaluate(([s, n]) => { const el = document.querySelectorAll(s)[n]; if (!el) return null; el.click(); return el.dataset.say || el.dataset.es || null; }, [sel, i]);

test('Español stories: recorded voices only, and the text shows when a clip will not play', { skip: !chromium && 'Playwright not installed' }, async (t) => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        await t.test('El Viaje asks for its manifest as the page opens, before any tap', async () => {
            const { ctx, requests, page } = await open(browser, base, 'el-viaje', { refuse: false });
            assert.ok(requests.includes('/assets/audio/espanol/el-viaje/manifest.json'), 'no manifest request on load');
            assert.deepEqual(await page.evaluate(() => window.__plays), [], 'nothing played before a tap');
            await ctx.close();
        });

        for (const slug of STORIES) {
            await t.test(`${slug}: the first three lines play MP3s, never the browser voice`, async () => {
                const { ctx, page, errors } = await open(browser, base, slug, { refuse: false });
                await page.mouse.click(5, 5);
                const said = [];
                for (const [sel, n] of LINES[slug]) {
                    said.push(await tap(page, sel, n));
                    await page.waitForTimeout(300);
                }
                assert.ok(said.every(Boolean), `a line was not found: ${JSON.stringify(said)}`);
                const plays = (await page.evaluate(() => window.__plays)).filter((s) => !s.startsWith('data:'));
                assert.equal(plays.length, 3, `expected three clips, got ${JSON.stringify(plays)}`);
                for (const u of plays) assert.match(u, new RegExp(`/assets/audio/espanol/${slug}/[\\w-]+\\.mp3$`));
                assert.equal(await page.evaluate(() => window.__voice), 0, 'the browser voice was used');
                assert.deepEqual(errors, []);
                await ctx.close();
            });

            await t.test(`${slug}: play() refused or no clip: the text shows, no browser voice, the story carries on`, async () => {
                const { ctx, page, errors } = await open(browser, base, slug, { refuse: true });
                await page.mouse.click(5, 5);
                if (slug === 'el-viaje' || slug === 'el-mundial') {
                    assert.equal(await page.evaluate(() => document.body.classList.contains('showtext')), false);
                    await tap(page, '.prompt .say', 0);
                    await page.waitForTimeout(300);
                    const r = await page.evaluate(() => ({ on: document.body.classList.contains('showtext'), filter: getComputedStyle(document.querySelector('.prompt .ptxt')).filter, box: document.getElementById('setText').checked }));
                    assert.ok(r.on, 'body.showtext was not turned on');
                    assert.equal(r.filter, 'none', 'the line is still blurred');
                    assert.ok(r.box, '"Always show the Spanish text" does not show that it is on');
                    if (slug === 'el-viaje') { await tap(page, '.phone .b', 0); await page.waitForTimeout(300); }
                } else {
                    // A still-blurred line, said by the story (not tapped): its text clears.
                    assert.ok(await page.evaluate(() => {
                        const es = document.querySelectorAll('.line .es.blur')[1];
                        if (!es) return false;
                        say(es.dataset.es, 'es');
                        return true;
                    }), 'no blurred line on the page');
                    await page.waitForTimeout(300);
                    const r = await page.evaluate(() => { const es = document.querySelectorAll('.line .es')[1]; return { blur: es.classList.contains('blur'), unheard: es.closest('.line').classList.contains('unheard') }; });
                    assert.deepEqual(r, { blur: false, unheard: false }, 'the line was not shown');
                }
                const plays = (await page.evaluate(() => window.__plays)).filter((s) => !s.startsWith('data:'));
                assert.ok(plays.length >= 1 && plays.every((u) => u.endsWith('.mp3')), `play() was not tried with an MP3: ${JSON.stringify(plays)}`);
                // say() still resolves (about its estimated time), so timed scenes go on.
                const ms = await page.evaluate(async () => { const t0 = performance.now(); await say('Esta frase no tiene grabación.'); return performance.now() - t0; });
                assert.ok(ms > 500 && ms < 5000, `say() took ${ms}ms`);
                assert.equal(await page.evaluate(() => window.__voice), 0, 'the browser voice was used');
                assert.deepEqual(errors, []);
                await ctx.close();
            });
        }
    } finally {
        await browser.close();
        srv.close();
    }
});
