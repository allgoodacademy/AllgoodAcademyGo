// ESTAMPAS ACCESSIBILITY (AA-115, ES1): the Heredia level map and Nivel 1, keyboard only, at
// 390 px (a phone) and 1366 px (a Chromebook), with reduced motion on. axe (WCAG 2.0/2.1/2.2 A and
// AA rules) must find nothing on: the level map, the start screen, a scene with a hint open (the
// picture, then its English), a check, the reframe after a wrong pick, the fork and the end.
// Clips are refused (as a locked iPhone does) so every line takes its shown-text path, and the
// page's clock is driven by Playwright, so the walk takes seconds. Nothing reaches Firebase.
//
//   node --test tests/estampas-a11y.test.mjs      (npm run test:estampas-a11y)
// Needs Playwright with Chromium and axe-core (a devDependency). Skips without them.
// ESTAMPAS_SHOTS=<dir> saves the screenshots the PR shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();
const skip = !chromium ? 'Playwright with Chromium is not installed' : !AXE_PATH || !existsSync(AXE_PATH) ? 'axe-core is not installed (npm ci)' : false;
const AXE = AXE_PATH ? readFileSync(AXE_PATH, 'utf8') : '';
const SHOTS = process.env.ESTAMPAS_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const L1 = JSON.parse(readFileSync(join(ROOT, 'espanol/estampas/heredia/n1/level.json'), 'utf8'));

function serve() {
    const srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(await readFile(file));
        } catch { res.writeHead(404); res.end(); }
    });
    return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function axe(page, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations
        .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
}
// Press Tab until the element matching sel has focus, then Enter: the keyboard-only path.
async function tabTo(page, sel, max = 40) {
    for (let i = 0; i < max; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate((s) => !!document.activeElement && document.activeElement.matches(s), sel)) return;
    }
    assert.fail(`Tab never reached ${sel}`);
}
// Focus is visible: the focused element draws an outline or a box-shadow ring.
const focusShows = (page) => page.evaluate(() => { const e = document.activeElement; const s = e && getComputedStyle(e); return !!s && ((s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'); });
const run = (page, ms) => page.clock.runFor(ms);
const waitFor = async (page, fn, what, steps = 200) => {
    for (let i = 0; i < steps; i++) { if (await page.evaluate(fn)) return; await run(page, 500); }
    assert.fail(what);
};
const nextOn = () => { const b = document.getElementById('es-next'); return b && !b.hidden && !b.disabled; };
const cardsOn = () => document.querySelectorAll('#es-stage .es-cards button').length > 1 && !document.getElementById('es-stage').dataset.lock;

for (const [w, h] of [[390, 844], [1366, 768]]) {
    test(`Estampas · Heredia at ${w} px, keyboard only, reduced motion: axe finds nothing`, { skip, timeout: 120000 }, async () => {
        const srv = await serve();
        const base = `http://127.0.0.1:${srv.address().port}`;
        const browser = await chromium.launch();
        try {
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
            await ctx.route('**/*', (r) => (r.request().url().startsWith(base) && !/\.mp3$/.test(r.request().url()) ? r.continue() : r.abort()));
            await ctx.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('locked', 'NotAllowedError')); }; });
            const page = await ctx.newPage();
            const errors = [];
            page.on('pageerror', (e) => errors.push(String(e)));
            if (SHOTS) await mkdir(SHOTS, { recursive: true });
            const shot = (n) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${n}-${w}.png`) }) : null);

            // The level map.
            await page.goto(`${base}/espanol/estampas/heredia/`);
            assert.equal(await page.locator('.es-lvl').count(), 3);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'the map does not scroll sideways');
            await axe(page, `the level map at ${w}`);
            await shot('estampas-map');

            // Nivel 1, from the map, by keyboard.
            await page.clock.install();
            await tabTo(page, 'a.es-lvl[data-mod="estampas-heredia-n1"]');
            assert.ok(await focusShows(page), 'the focused nivel shows a focus ring');
            await Promise.all([page.waitForURL('**/n1/'), page.keyboard.press('Enter')]);
            await page.waitForSelector('#es-begin');
            await axe(page, `the start screen at ${w}`);
            await shot('estampas-n1-start');
            await tabTo(page, '#es-begin');
            assert.ok(await focusShows(page), 'Empezar shows a focus ring');
            await page.keyboard.press('Enter');

            // Scene 1: a hint by keyboard while it plays (the picture, then the English), Esc closes it.
            await waitFor(page, () => !!document.querySelector('#es-cap .g'), 'no hint word on scene 1');
            await tabTo(page, '#es-cap .g');
            await page.keyboard.press('Enter');
            await page.waitForSelector('#es-gloss:not([hidden]) #es-gl-eb');
            await axe(page, `a hint (picture) at ${w}`);
            await tabTo(page, '#es-gl-eb');
            await page.keyboard.press('Enter');
            assert.equal(await page.evaluate(() => !document.getElementById('es-gl-en').hidden && document.activeElement.id === 'es-gl-x'), true, 'the English shows and focus moves to ✕');
            await axe(page, `a hint (English) at ${w}`);
            await shot('estampas-n1-hint');
            await page.keyboard.press('Escape');
            assert.equal(await page.evaluate(() => document.getElementById('es-gloss').hidden && document.activeElement.classList.contains('g')), true, 'Esc closes the hint and returns focus to its word');

            // Every scene by Siguiente (focus lands on it when a part ends).
            for (let s = 0; s < L1.scenes.length; s++) {
                await waitFor(page, nextOn, `scene ${s + 1} never ended`);
                if (s === 0) { await axe(page, `a scene at ${w}`); await shot('estampas-n1-scene'); }
                assert.equal(await page.evaluate(() => document.activeElement.id), 'es-next', 'focus moves to Siguiente when a scene ends');
                await page.keyboard.press('Enter');
            }

            // The checks: the first one wrong (the reframe), then right; all by keyboard.
            for (let k = 0; k < L1.items.length; k++) {
                const it = L1.items[k];
                await waitFor(page, cardsOn, `check ${it.id} never showed its options`);
                assert.equal(await page.evaluate(() => document.activeElement.closest('.es-cards') !== null), true, 'focus moves to the first option');
                const pickBy = async (id) => {
                    for (let i = 0; i < 6; i++) { if (await page.evaluate((o) => document.activeElement.dataset.o === o, id)) break; await page.keyboard.press('Tab'); }
                    assert.equal(await page.evaluate(() => document.activeElement.dataset.o), id);
                    await page.keyboard.press('Enter');
                };
                if (k === 0) {
                    await axe(page, `a check at ${w}`);
                    await shot('estampas-n1-check');
                    await pickBy(it.options.find((o) => o.id !== it.answer).id);
                    await run(page, 300);
                    await axe(page, `the reframe (a wrong pick replays its scene) at ${w}`);
                    await waitFor(page, cardsOn, 'the question never came back after the reframe');
                }
                await pickBy(it.answer);
            }
            await waitFor(page, nextOn, 'the checks never ended');
            await page.keyboard.press('Enter');

            // The fork, by keyboard; then the end.
            await waitFor(page, cardsOn, 'the fork never showed its options');
            await axe(page, `the fork at ${w}`);
            await shot('estampas-n1-fork');
            await page.keyboard.press('Enter');
            await waitFor(page, nextOn, 'the fork path never ended');
            await page.keyboard.press('Enter');
            await waitFor(page, () => !!document.querySelector('#es-stage .es-end'), 'the end never showed');
            await run(page, 3000);
            await axe(page, `the end at ${w}`);
            await shot('estampas-n1-end');
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'the nivel does not scroll sideways');
            // Reduced motion: nothing animates for longer than an instant.
            const long = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => { const s = getComputedStyle(e); return s.animationName !== 'none' && parseFloat(s.animationDuration) > 0.05 && s.animationIterationCount === 'infinite'; }).length);
            assert.equal(long, 0, 'no endless animation under prefers-reduced-motion');
            assert.deepEqual(errors, []);
            await ctx.close();
        } finally { await browser.close(); srv.close(); }
    });
}
