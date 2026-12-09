// SHOWCASE THUMBNAILS + PRÁCTICA (TH1, 2026-12-09). Renders the real /dashboard/showcase.js in
// Chromium with the real registry, simulations.json and espanol.json (a stand-in for the
// dashboard page's window.agDash, as a new student on a new device sees it). Asserts that:
//   - every card, in every tab, draws its registry `thumb` as <img alt=""> from /assets/thumbs/,
//     the file loads, and no card falls back to a generated scene;
//   - a game with `practiceFor: 'la-habana'` (a FAKE row, injected here at runtime and never
//     written to the registry) shows in the Español tab's "Práctica" row, in the Games tab and
//     in Home's Quick games, and its product page says "Una práctica de La Habana" with a link
//     to that story;
//   - the Práctica row holds only the registry's real practiceFor games (¿Ser o estar?, AA-66).
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`); skipped without it. Outside hosts are blocked, so nothing
// is read or written anywhere. Run: npm run test:showcase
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const HARNESS = '/__showcase-test/';

// The fake Práctica game. Only ever lives in this test's page.
const FAKE = {
    id: 'fake-practica', name: 'Práctica de prueba', type: 'game', pack: null, url: '/educational-games/read-the-signal/',
    icon: 'vote', thumb: '/assets/thumbs/read-the-signal-v1.svg', practiceFor: 'la-habana', skillTags: [], status: 'draft',
};

// A stand-in for the dashboard page's module (public/dashboard/index.html publish()): the same
// three files, filtered the same way, for a new student with no progress and no class.
const harness = (fake) => `<!DOCTYPE html><html lang="en" class="ag-showcase"><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/dashboard/showcase.css"></head><body>
<script type="module">
const [reg, sims, es] = await Promise.all(['/data/modules-registry.json', '/data/simulations.json', '/data/espanol.json'].map((u) => fetch(u).then((r) => r.json())));
const registry = [...reg.modules, ...${JSON.stringify(fake ? [FAKE] : [])}];
const modules = registry.filter((m) => m.url && !m.retired && !m.hidden && m.type !== 'sim' && m.type !== 'story');
window.agDash = {
    modules, registry, sims: sims.simulations.filter((s) => s.url).map((s) => ({ ...s, type: 'simulation' })),
    stories: es.stories.filter((s) => s.url).map((s) => ({ ...s, type: 'story' })),
    packs: [{ id: 'digital-decisions', name: 'Digital Decisions', hub: '/jsh/digital-decisions-lab/' }, { id: 'real-world-ready', name: 'Real World Ready', hub: '/jsh/real-world-ready-lab/' }, { id: 'room-to-think', name: 'Room to Think', hub: '/jsh/room-to-think-lab/' }],
    kind: {}, start: { game: 'read-the-signal', challenge: 'ddc' }, uid: '', db: null, appId: 'test',
    status: new Map(), ready: true, profile: {}, name: '', chosenName: '', saveState: '', saveCode: '', classInfo: null,
    teacher: false, teacherMode: '', signedIn: false,
    isDone: () => false, minutesOf: (m) => m.minutes ? String(m.minutes) : (m.durationMinutes ? m.durationMinutes + ' min' : (m.type === 'game' ? '5–10 min' : '')),
    badges: () => [], openSave() {}, openSignOut() {},
};
await import('/dashboard/showcase.js');
</script></body></html>`;

function serve() {
    const srv = createServer(async (req, res) => {
        try {
            const u = new URL(req.url, 'http://x');
            if (u.pathname === HARNESS) {
                res.writeHead(200, { 'content-type': 'text/html' });
                return res.end(harness(u.searchParams.get('fake') === '1'));
            }
            let p = decodeURIComponent(u.pathname);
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

async function open(browser, base, fake) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', (route) => (new URL(route.request().url()).host === new URL(base).host ? route.continue() : route.abort()));
    await page.goto(`${base}${HARNESS}${fake ? '?fake=1' : ''}`);
    await page.waitForSelector('#sc-games-grid .sc-card', { state: 'attached' });
    return { ctx, page, errors };
}

const skip = chromium ? false : 'Playwright with Chromium is not installed';

test('every card in every tab draws its thumb file, never the fallback', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await open(browser, base, false);
        // Every tab's cards are in the DOM at once (hidden views included).
        const cards = await page.$$eval('.sc-card', (cs) => cs.map((c) => {
            const art = c.querySelector('.sc-art');
            const img = art.querySelector(':scope > img');
            return { id: c.dataset.id, img: img ? img.getAttribute('src') : null, alt: img ? img.getAttribute('alt') : null, decoding: img ? img.getAttribute('decoding') : null, svg: !!art.querySelector(':scope > svg') };
        }));
        assert.ok(cards.length >= 28, `expected every item drawn, got ${cards.length} cards`);
        for (const c of cards) {
            assert.ok(c.img && /^\/assets\/thumbs\/[a-z0-9-]+-v\d+\.svg$/.test(c.img), `${c.id}: card art is not a thumb file (${c.img})`);
            assert.equal(c.alt, '', `${c.id}: the thumb must be alt="" (the title is the text)`);
            assert.equal(c.decoding, 'async', `${c.id}: decoding="async"`);
            assert.equal(c.svg, false, `${c.id}: drew the generated fallback scene`);
        }
        const ids = new Set(cards.map((c) => c.id));
        for (const id of ['the-dig', 'water-cycle', 'la-habana', 'take-the-bait', 'ddc', 'social-intelligence']) assert.ok(ids.has(id), `${id} has a card`);
        // The files load (an SVG without xmlns would not draw as an <img>).
        await page.evaluate(() => { document.querySelectorAll('.sc-view').forEach((v) => { v.hidden = false; }); });
        await page.waitForFunction(() => [...document.querySelectorAll('.sc-art > img')].every((i) => i.complete), null, { timeout: 15000 });
        const broken = await page.$$eval('.sc-art > img', (is) => is.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
        assert.deepEqual(broken, [], 'every thumb file loads');
        // The Práctica row holds the real practiceFor games (¿Ser o estar?, AA-66) and nothing else.
        assert.deepEqual(await page.$$eval('#sc-es-practice .sc-card', (cs) => cs.map((c) => c.dataset.id)), ['ser-o-estar']);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); srv.close(); }
});

test('a practiceFor game shows in Práctica, Games and Quick games, and links to its story', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await open(browser, base, true);
        const sel = `[data-id="${FAKE.id}"]`;
        assert.equal(await page.$eval('#sc-es-practice-h', (h) => h.textContent), 'Práctica');
        assert.equal(await page.$eval('#sc-es-practice-h', (h) => h.getAttribute('lang')), 'es');
        assert.equal(await page.$$eval(`#sc-es-practice ${sel}`, (x) => x.length), 1, 'in the Español tab\'s Práctica row');
        assert.equal(await page.$$eval(`#sc-games-grid ${sel}`, (x) => x.length), 1, 'in the Games tab');
        const quick = await page.$$eval('#sc-home-rows .sc-shelf', (ss) => ss.filter((s) => s.querySelector('h2').textContent === 'Quick games' && s.querySelector('[data-id="fake-practica"]')).length);
        assert.equal(quick, 1, 'in Home\'s Quick games row');
        // Its product page names the story and links to it.
        await page.click('a[data-sc-view="espanol"]');
        await page.click(`#sc-es-practice ${sel}`);
        await page.waitForSelector('#sc-detail[open] .sc-practice');
        const line = await page.$eval('#sc-detail .sc-practice', (p) => ({ text: p.textContent.trim(), lang: p.getAttribute('lang'), href: p.querySelector('a').getAttribute('href') }));
        assert.equal(line.text, 'Una práctica de La Habana');
        assert.equal(line.lang, 'es');
        assert.equal(line.href, '/espanol/la-habana/');
        await page.click('#sc-detail .sc-practice a');
        await page.waitForFunction(() => document.querySelector('#sc-d-title').textContent === 'La Habana');
        // Other games have no such line.
        await page.click('#sc-detail [data-close]');
        await page.click('a[data-sc-view="games"]');
        await page.click('#sc-games-grid [data-id="take-the-bait"]');
        await page.waitForSelector('#sc-detail[open]');
        assert.equal(await page.$$eval('#sc-detail .sc-practice', (x) => x.length), 0);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); srv.close(); }
});
