// SHOWCASE THUMBNAILS + PRÁCTICA (TH1, 2026-12-09). Renders the real /dashboard/showcase.js in
// Chromium with the real registry, simulations.json and espanol.json (a stand-in for the
// dashboard page's window.agDash, as a new student on a new device sees it). Asserts that:
//   - every card, in every tab, draws its registry `thumb` as <img alt=""> from /assets/thumbs/,
//     the file loads, and no card falls back to a generated scene;
//   - a game with `practiceFor: 'la-habana'` (a FAKE row, injected here at runtime and never
//     written to the registry) shows in the Español tab's "Práctica" row, in the Games tab and
//     in Home's Quick games, and its product page says "Una práctica de La Habana" with a link
//     to that story;
//   - the Juegos row (AA-118; it was "Práctica") holds only the registry's real practiceFor games
//     (¿Ser o estar?, AA-66);
//   - ESTAMPAS (AA-118, ES1b): the Español tab is Juegos, Estampas, Historias, in that order; an
//     Estampa is ONE tile ("ESTAMPA", "Nivel n de 3", a three-part bar, the niveles ✓ / ▶ / ○ with
//     their focus lines) and no nivel is a card anywhere; with Nivel 1 finished on the account the
//     tile reads "Nivel 2 de 3" and its page's Continuar opens Nivel 2; the level chips filter all
//     three rows; Historia cards show their focus line; the teacher's page has Assign all 3 levels.
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`); skipped without it. Outside hosts are blocked, so nothing
// is read or written anywhere. Run: npm run test:showcase
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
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
const harness = (fake, done = [], teacher = false) => `<!DOCTYPE html><html lang="en" class="ag-showcase"><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/dashboard/showcase.css"></head><body>
<script type="module">
const [reg, sims, es] = await Promise.all(['/data/modules-registry.json', '/data/simulations.json', '/data/espanol.json'].map((u) => fetch(u).then((r) => r.json())));
const registry = [...reg.modules, ...${JSON.stringify(fake ? [FAKE] : [])}];
const modules = registry.filter((m) => m.url && !m.retired && !m.hidden && m.type !== 'sim' && m.type !== 'story');
window.agDash = {
    modules, registry, sims: sims.simulations.filter((s) => s.url).map((s) => ({ ...s, type: 'simulation' })),
    stories: es.stories.filter((s) => s.url).map((s) => ({ ...s, type: 'story' })), series: es.series || [],
    packs: [{ id: 'digital-decisions', name: 'Digital Decisions', hub: '/jsh/digital-decisions-lab/' }, { id: 'real-world-ready', name: 'Real World Ready', hub: '/jsh/real-world-ready-lab/' }, { id: 'room-to-think', name: 'Room to Think', hub: '/jsh/room-to-think-lab/' }],
    kind: {}, start: { game: 'read-the-signal', challenge: 'ddc' }, uid: ${done.length || teacher ? "'test-uid'" : "''"}, db: null, appId: 'test',
    status: new Map(${JSON.stringify(done.map((id) => [id, { state: 'done', at: 1 }]))}), ready: true, profile: {}, name: '', chosenName: '', saveState: '', saveCode: '', classInfo: null,
    teacher: ${teacher}, teacherMode: ${teacher ? "'preview'" : "''"}, signedIn: false,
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
                return res.end(harness(u.searchParams.get('fake') === '1', (u.searchParams.get('done') || '').split(',').filter(Boolean), u.searchParams.get('teacher') === '1'));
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

async function open(browser, base, fake, { done = [], teacher = false, width = 1366, init } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', (route) => (new URL(route.request().url()).host === new URL(base).host ? route.continue() : route.abort()));
    const q = new URLSearchParams();
    if (fake) q.set('fake', '1');
    if (done.length) q.set('done', done.join(','));
    if (teacher) q.set('teacher', '1');
    await page.goto(`${base}${HARNESS}?${q}`);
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
        // The Juegos row holds the real practiceFor games (¿Ser o estar?, AA-66) and nothing else.
        assert.deepEqual(await page.$$eval('#sc-es-games .sc-card', (cs) => cs.map((c) => c.dataset.id)), ['ser-o-estar']);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); srv.close(); }
});

test('a practiceFor game shows in Juegos, Games and Quick games, and links to its story', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await open(browser, base, true);
        const sel = `[data-id="${FAKE.id}"]`;
        assert.equal(await page.$eval('#sc-es-games-h', (h) => h.textContent), 'Juegos');
        assert.equal(await page.$eval('#sc-es-games-h', (h) => h.getAttribute('lang')), 'es');
        assert.equal(await page.$$eval(`#sc-es-games ${sel}`, (x) => x.length), 1, 'in the Español tab\'s Juegos row');
        assert.equal(await page.$$eval(`#sc-games-grid ${sel}`, (x) => x.length), 1, 'in the Games tab');
        const quick = await page.$$eval('#sc-home-rows .sc-shelf', (ss) => ss.filter((s) => s.querySelector('h2').textContent === 'Quick games' && s.querySelector('[data-id="fake-practica"]')).length);
        assert.equal(quick, 1, 'in Home\'s Quick games row');
        // Its product page names the story and links to it.
        await page.click('a[data-sc-view="espanol"]');
        await page.click(`#sc-es-games ${sel}`);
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

// ---------------------------------------------------------------- Estampas (AA-118) ----------
const NIV = ['estampas-heredia-n1', 'estampas-heredia-n2', 'estampas-heredia-n3'];
test('ES1b: the Español tab is Curso, Juegos, Estampas, Historias; one tile per Estampa; no nivel card anywhere', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await open(browser, base, false);
        await page.click('a[data-sc-view="espanol"]');
        assert.equal(await page.$eval('#sc-es-t', (h) => h.textContent), 'Español');
        const heads = await page.$$eval('[data-v="espanol"] .sc-shelf-h h2', (hs) => hs.map((h) => h.textContent));
        assert.deepEqual(heads, ['Curso', 'Juegos', 'Estampas', 'Historias'], 'four rows, in order');
        const notes = await page.$$eval('[data-v="espanol"] .sc-shelf-h .note', (ns) => ns.map((n) => n.textContent));
        assert.equal(notes.length, 4, 'each row has a short English note');
        // No nivel is a card of its own, anywhere a student browses.
        assert.equal(await page.$$eval(NIV.map((id) => `.sc-card[data-id="${id}"]`).join(','), (x) => x.length), 0, 'no nivel card');
        const tiles = await page.$$eval('#sc-es-estampas .sc-card', (cs) => cs.map((c) => ({ id: c.dataset.id, kind: c.querySelector('.sc-kind').textContent, badge: c.querySelector('.sc-badge').textContent, bars: c.querySelectorAll('.sc-esbar i').length, img: c.querySelector('.sc-art > img').getAttribute('src'), list: [...c.querySelectorAll('.sc-nlist .nv')].map((n) => n.className.replace('nv ', '') + ':' + n.textContent.trim()) })));
        assert.equal(tiles.length, 1, 'one Estampas tile');
        assert.equal(tiles[0].id, 'estampas-heredia');
        assert.equal(tiles[0].kind, 'Estampa', 'its kind label is ESTAMPA, never HISTORIA');
        assert.equal(tiles[0].badge, 'Nivel 1 de 3');
        assert.equal(tiles[0].bars, 3, 'a three-part bar');
        assert.equal(tiles[0].img, '/assets/thumbs/estampas-heredia-n1-v1.svg', 'the art is the current nivel');
        assert.deepEqual(tiles[0].list.map((x) => x.split(':')[0]), ['next', 'later', 'later']);
        assert.match(tiles[0].list[0], /Nivel 1\s*Los animales · canta, come, camina/);
        // Historia cards show their focus line; the game shows what it practises.
        assert.equal(await page.$eval('#sc-es-grid [data-id="la-habana"] .f', (f) => f.textContent), 'Ser vs. estar');
        assert.equal(await page.$eval('#sc-es-games [data-id="ser-o-estar"] .f', (f) => f.textContent), 'Practica: ser vs. estar');
        // The level chips filter every row.
        await page.click('#sc-es-chips [data-esf="Intermedio"]');
        assert.deepEqual(await page.$$eval('[data-v="espanol"] .sc-shelf-h h2', (hs) => hs.map((h) => h.textContent)), ['Historias']);
        assert.ok(!(await page.$$eval('#sc-es-grid .sc-card', (cs) => cs.map((c) => c.dataset.id))).includes('la-habana'));
        await page.click('#sc-es-chips [data-esf="Novato"]');
        assert.deepEqual(await page.$$eval('[data-v="espanol"] .sc-shelf-h h2', (hs) => hs.map((h) => h.textContent)), ['Curso', 'Juegos', 'Estampas', 'Historias']);
        // The Estampa's page: Empezar · Nivel 1, the three niveles side by side with "You'll practice".
        await page.click('#sc-es-estampas [data-id="estampas-heredia"]');
        await page.waitForSelector('#sc-detail[open] .sc-nvs');
        const d = await page.$eval('#sc-detail', (x) => ({ go: x.querySelector('.sc-btn.go').getAttribute('href'), goText: x.querySelector('.sc-btn.go span').textContent, niv: [...x.querySelectorAll('.sc-nv')].map((n) => ({ t: n.querySelector('h4').textContent, tag: n.querySelector('.sc-nv-tag').textContent, sk: n.querySelectorAll('.sc-nv-sk li').length, p: n.querySelector('.sc-nv-p').textContent })) }));
        assert.equal(d.go, '/espanol/estampas/heredia/n1/');
        assert.equal(d.goText, 'Empezar · Nivel 1');
        assert.deepEqual(d.niv.map((n) => n.tag), ['Up next', 'Later', 'Later']);
        assert.equal(d.niv[0].t, 'Nivel 1 · Las afueras');
        assert.ok(d.niv.every((n) => n.sk >= 2 && n.p === "You'll practice"), `each nivel lists what it practises: ${JSON.stringify(d.niv)}`);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); srv.close(); }
});

test('ES1b: with Nivel 1 finished on the account the tile reads Nivel 2 de 3 and Continuar opens Nivel 2', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        // A stale guest list in this browser is ignored once there is an account.
        const { ctx, page, errors } = await open(browser, base, false, { done: [NIV[0]], init: () => { try { localStorage.setItem('ag_estampas_done', '{"estampas-heredia-n2":1}'); } catch (e) { /* */ } } });
        await page.click('a[data-sc-view="espanol"]');
        assert.equal(await page.$eval('#sc-es-estampas .sc-badge', (b) => b.textContent), 'Nivel 2 de 3');
        assert.equal(await page.$eval('#sc-es-estampas .sc-art > img', (i) => i.getAttribute('src')), '/assets/thumbs/estampas-heredia-n2-v1.svg');
        assert.deepEqual(await page.$$eval('#sc-es-estampas .sc-nlist .nv', (ns) => ns.map((n) => n.className.replace('nv ', ''))), ['done', 'next', 'later']);
        await page.click('#sc-es-estampas [data-id="estampas-heredia"]');
        await page.waitForSelector('#sc-detail[open] .sc-nvs');
        const d = await page.$eval('#sc-detail', (x) => ({ go: x.querySelector('.sc-btn.go').getAttribute('href'), goText: x.querySelector('.sc-btn.go span').textContent, replay: (x.querySelector('.sc-btn.ghost[href]') || {}).textContent, line: x.querySelector('.sc-eprog').textContent, tags: [...x.querySelectorAll('.sc-nv-tag')].map((n) => n.textContent) }));
        assert.equal(d.goText, 'Continuar · Nivel 2');
        assert.equal(d.go, '/espanol/estampas/heredia/n2/');
        assert.match(d.replay, /^Replay Level 1/);
        assert.equal(d.line, 'Level 1 done · Level 2 next');
        assert.deepEqual(d.tags, ['✓ Done', 'Up next', 'Later']);
        // A finished nivel can be replayed from its card.
        assert.equal(await page.$eval('#sc-detail .sc-nv.done h4 a', (a) => a.getAttribute('href')), '/espanol/estampas/heredia/n1/');
        assert.deepEqual(errors, []);
        await ctx.close();
        // All three done: ✓ Done.
        const all = await open(browser, base, false, { done: NIV });
        await all.page.click('a[data-sc-view="espanol"]');
        assert.equal(await all.page.$eval('#sc-es-estampas .sc-badge', (b) => b.textContent), '✓ Done');
        await all.ctx.close();
        // A guest with NO account: this browser's own list counts.
        const guest = await open(browser, base, false, { init: () => { try { localStorage.setItem('ag_estampas_done', '{"estampas-heredia-n1":1}'); } catch (e) { /* */ } } });
        await guest.page.click('a[data-sc-view="espanol"]');
        assert.equal(await guest.page.$eval('#sc-es-estampas .sc-badge', (b) => b.textContent), 'Nivel 2 de 3');
        await guest.ctx.close();
    } finally { await browser.close(); srv.close(); }
});

// ---------------------------------------------------------------- Cursos (AA-268) ------------
const CURSO = 'espanol-n1-u1';
const CATALOG = JSON.parse(readFileSync(new URL('../public/data/skills.json', import.meta.url), 'utf8')).skills;
const CURSO_ROW = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules.find((m) => m.id === CURSO);
for (const teacher of [false, true]) {
    test(`Cursos: the course leads the Español tab, and its pop-up says what it holds (${teacher ? 'teacher' : 'student'})`, { skip: skip || CURSO_ROW.hidden === true }, async () => {
        const srv = await serve();
        const browser = await chromium.launch();
        try {
            const { ctx, page, errors } = await open(browser, `http://127.0.0.1:${srv.address().port}`, false, { teacher });
            // Home: the course goes first among the Spanish pieces.
            assert.equal(await page.$$eval('#sc-home-rows .sc-shelf', (ss) => ss.find((s) => /Historias en español/.test(s.querySelector('h2').textContent)).querySelector('.sc-card').dataset.id), CURSO);
            await page.click('a[data-sc-view="espanol"]');
            const card = await page.$eval('#sc-es-cursos .sc-curso', (c) => c.innerText.replace(/\s+/g, ' '));
            for (const w of ['Español, Level 1', 'Unidad 1: ¡Hola!', '4 weeks, 1 hour a week', teacher ? 'See the course' : 'Start']) assert.ok(card.includes(w), `${w} in ${card}`);
            assert.doesNotMatch(card, /grade/i); assert.equal(/Assign Unit 1…/.test(card), teacher); assert.equal(/See the course/.test(card), teacher);
            assert.equal(await page.locator(`#sc-es-grid [data-id="${CURSO}"]`).count(), 0, 'it is not a historia');
            await page.click('#sc-es-chips [data-esf="Intermedio"]'); assert.equal(await page.locator('.sc-curso').count(), 0);
            await page.click('#sc-es-chips [data-esf="Novato"]'); assert.equal(await page.locator('.sc-curso').count(), 1);
            // The pop-up: each skill's own Can-Do line, word for word.
            // A teacher opens it from the tile; a student from the course's card on Home.
            let from = `#sc-curso-${CURSO}-see`;
            if (!teacher) { await page.click('a[data-sc-view="home"]'); from = `#sc-home-rows .sc-card[data-id="${CURSO}"]`; }
            await page.locator(from).first().click(); await page.waitForSelector('#sc-detail[open] .sc-c-info');
            const lines = await page.$$eval('.sc-c-sk li', (ls) => ls.map((l) => l.textContent));
            assert.deepEqual(lines, [...new Set(Object.values(CURSO_ROW.items).flatMap((i) => i.skills))].map((k) => CATALOG[k].canDo));
            const pop = await page.$eval('#sc-detail', (d) => d.innerText.replace(/\s+/g, ' '));
            assert.match(pop, /The four weeks/); assert.match(pop, /Todo junto, and a ten-question check/);
            assert.equal(/Standards|Grades|ACTFL|workbook/i.test(pop), teacher, 'standards, grades and print are for teachers');
            assert.equal(/What students practice/.test(pop), teacher); assert.equal(/You'll practice/.test(pop), !teacher);
            if (teacher) {
                const std = await page.$$eval('.sc-c-std li', (ls) => ls.map((l) => [l.querySelector('.tag').textContent, `ACTFL ${l.querySelector('b').textContent}`]));
                assert.deepEqual(std, [...CURSO_ROW.teacher.checked.map((x) => ['Checked in Week 4', x.code]), ...CURSO_ROW.teacher.practiced.map((x) => ['Practiced, not scored', x.code])]);
                assert.equal(await page.locator('.wb a').count(), 4);
            }
            // Escape closes it and gives the button back its focus.
            await page.keyboard.press('Escape'); await page.waitForSelector('#sc-detail:not([open])', { state: 'attached' });
            assert.ok(await page.evaluate((x) => document.activeElement.matches(x), from), 'focus goes back');
            assert.deepEqual(errors, []);
            await ctx.close();
        } finally { await browser.close(); srv.close(); }
    });
}
