// ESPAÑOL AUDIO IN A BROWSER (AA-60, VS-1: no robot voice). Opens each recorded-voice story in
// headless Chromium at Chromebook size and asserts that:
//   - a story asks for its manifest as the page opens, before any tap;
//   - a tapped line plays its MP3, and the browser voice (speechSynthesis) is never used;
//   - when play() is refused (as Safari does once a clip starts outside a tap) or a line has no
//     clip, the line's text shows instead (on El amanecer a listening line shows its
//     words; the four films keep each line up long enough to read), and
//     say() still resolves so the story carries on.
// El amanecer is a film, not a page of lines: its "lines" are the first three captions, said by
// the story clock as each one starts (the test moves the clock to each with the page's seek()).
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
const STORIES = ['el-amanecer'];   // La Habana V2, La selva V2, El Mundial V2 and El Viaje V2 have their own test below
const VOICES = { 'nivel-1': 'nivel-1-hola', 'nivel-1/unidad-2': 'nivel-1-numeros' };
const FILMS = { 'la-habana': ['la-habana-v2', 'lh2'], 'la-selva': ['la-selva-v2', 'ls2'], 'el-mundial': ['el-mundial-v2', 'em2'], 'el-viaje': ['el-viaje-v2', 'ev2'] };   // their voices' folder and file prefix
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
    // Each story fetches its manifest as it opens (it must, before any tap).
    const manifest = page.waitForResponse((r) => new URL(r.url()).pathname === `/assets/audio/espanol/${FILMS[slug] ? FILMS[slug][0] : VOICES[slug] || slug}/manifest.json`, { timeout: 10000 });
    await page.goto(`${base}/espanol/${slug}/`);
    await manifest;
    await page.waitForTimeout(200);
    return { ctx, page, errors, requests };
}

// The first three lines a student can tap at the start of a story. A real mouse press goes first,
// as a student's tap does (it is what unlocks the Audio element).
const LINES = {
    // story times (seconds) of the first three spoken captions
    'el-amanecer': [[9.01], [15.01], [21.01]],
};
// El amanecer: start the film with a real press on ▶, then jump the clock to a caption.
const filmAt = (page, T) => page.evaluate((t) => { seek(t); ST.playing = true; return t; }, T);
const startFilm = async (page) => { const b = await page.locator('#big').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const tap = (page, sel, i) => page.evaluate(([s, n]) => { const el = document.querySelectorAll(s)[n]; if (!el) return null; el.click(); return el.dataset.say || el.dataset.es || null; }, [sel, i]);

test('Español stories: recorded voices only, and the text shows when a clip will not play', { skip: !chromium && 'Playwright not installed' }, async (t) => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        for (const slug of STORIES) {
            await t.test(`${slug}: the first three lines play MP3s, never the browser voice`, async () => {
                const { ctx, page, errors } = await open(browser, base, slug, { refuse: false });
                await page.mouse.click(5, 5);
                const said = [];
                if (slug === 'el-amanecer') await startFilm(page);
                for (const [sel, n] of LINES[slug]) {
                    said.push(slug === 'el-amanecer' ? await filmAt(page, sel) : await tap(page, sel, n));
                    await page.waitForTimeout(slug === 'el-amanecer' ? 500 : 300);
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
                if (slug === 'el-amanecer') {
                    // Katy's listening line shows "Escucha…" while the story is voiced; when its clip
                    // won't play, its words show instead, and the pick prompt goes back to its text.
                    await startFilm(page);
                    assert.equal(await page.evaluate(() => window.AUDIO_READY), true, 'AUDIO_READY was not set once the manifest loaded');
                    await filmAt(page, await page.evaluate(() => TL[3].start + 56.01));
                    await page.waitForTimeout(500);
                    const cap = await page.evaluate(() => document.querySelector('#ov .cap .es').textContent);
                    assert.match(cap, /Las rocas pequeñas se mueven/, `the listening line did not show its words: ${cap}`);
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

        // La Habana V2 (AA-267), La selva V2 (AA-286), El Mundial V2 (AA-287) and El Viaje V2 (AA-288) are films in parts: their lines are said by the story, one after another.
        for (const slug of Object.keys(FILMS)) for (const refuse of [false, true]) {
            await t.test(`${slug}: ${refuse ? 'play() refused: each line stays up to be read, then the story goes on' : 'the first three lines play MP3s'}, never the browser voice`, async () => {
                const { ctx, page, errors } = await open(browser, base, slug, { refuse });
                assert.deepEqual(await page.evaluate(() => window.__plays), [], 'nothing played before a tap');
                await page.click('#b-start');
                for (let i = 1; i <= 4; i++) { await page.waitForFunction((n) => ((document.querySelector('.panel .h') || {}).textContent || '').includes(`${n} de 4`) && document.querySelector('.panel .opt:not([disabled])'), i); await page.click('.panel .opt'); }
                const lines = [];
                for (const t0 = Date.now(); lines.length < 3 && Date.now() - t0 < 30000;) {
                    const c = await page.evaluate(() => { const e = document.querySelector('.cap:not([hidden]) .es'); return e ? e.textContent : ''; });
                    if (c && !lines.includes(c)) lines.push(c);
                    // El Viaje asks for three taps after its second line; the story waits for them, then goes on.
                    await page.evaluate(() => { const b = document.querySelector('.hot:not(.found)') || document.querySelector('.chip .go'); if (b && b.getClientRects().length) b.click(); });
                    await page.waitForTimeout(100);
                }
                assert.equal(lines.length, 3, `the story stopped at ${JSON.stringify(lines)}`);
                const plays = (await page.evaluate(() => window.__plays)).filter((s) => !s.startsWith('data:'));
                assert.ok(plays.length >= 3, `three clips were asked for: ${JSON.stringify(plays)}`);
                for (const u of plays) assert.match(u, new RegExp(`/assets/audio/espanol/${FILMS[slug][0]}/${FILMS[slug][1]}-[\\w-]+\\.mp3$`));
                assert.equal(await page.evaluate(() => window.__voice), 0, 'the browser voice was used');
                assert.deepEqual(errors, []);
                await ctx.close();
            });
        }

        // Español, Level 1 (AA-268): its lines are looked up as "speaker|text". The first story, with no session to save to.
        for (const [slug, file] of [['nivel-1', /\/assets\/audio\/espanol\/nivel-1-hola\/n1-[\w-]+\.mp3$/], ['nivel-1/unidad-2', /\/assets\/audio\/espanol\/nivel-1-numeros\/n2-[\w-]+\.mp3$/]]) for (const refuse of [false, true]) {
            await t.test(`${slug}: ${refuse ? 'play() refused: the words stay and Seguir is never locked' : 'the first three lines play their own MP3s'}, never the browser voice`, async () => {
                const { ctx, page, errors } = await open(browser, base, slug, { refuse });
                await page.waitForSelector(slug === 'nivel-1' ? '#m [data-start]' : '#m .tvc', { timeout: 15000 });
                assert.deepEqual(await page.evaluate(() => window.__plays), [], 'nothing played before a tap');
                await page.mouse.click(5, 300);
                await page.evaluate(() => { P.tr = 'jose'; P.hi = 1; P.auto = false; useT(); go('e1'); });
                if (slug !== 'nivel-1') await page.click('#m [data-ok]');   // Unit 2's story opens on its own title
                const lines = [];
                for (let i = 0; i < 3; i++) {
                    lines.push((await page.innerText('.sy h1')).trim());
                    await page.waitForFunction(() => !document.querySelector('#nxt').disabled, null, { timeout: refuse ? 1500 : 15000 });
                    await page.click('#nxt'); await page.waitForTimeout(100);
                }
                assert.equal(new Set(lines).size, 3, JSON.stringify(lines)); assert.ok(lines.every(Boolean));
                const plays = await page.evaluate(() => window.__plays);
                assert.ok(plays.length >= 3); for (const u of plays) assert.match(u, file);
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
