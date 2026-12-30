// ONE TILE PER ESPAÑOL COURSE (AA-268), on the dashboard's Español tab. Renders the real /dashboard/showcase.js (and a teacher's
// showcase-teacher.js) with the real registry, with a pretend student or class, and checks:
//   - who it opens on: the five people in the design's table, a later unit assigned to a student, and the class in the menu;
//   - a stop changes the tile in place: nothing else on the page moves, and focus stays on the stop;
//   - a unit opens when its registry row does, with no new code;
//   - it fits: the next row shows under it on a laptop, and a phone's page never scrolls sideways;
//   - axe, at four sizes. SHOTS=<dir> writes pictures.
// Needs Playwright with Chromium; skipped without it. Run: node --test tests/showcase-curso.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium, AXE = null;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
try { AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url)), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const U1 = 'espanol-n1-u1', U2 = 'espanol-n1-u2', BOTH = [U1, U2];
const LAPTOP = { width: 1366, height: 768 }, WIDE = { width: 1440, height: 722 }, SMALL = { width: 1000, height: 560 }, PHONE = { width: 390, height: 844 };

/* A stand-in for the dashboard page's publish(). `who`: { status, classes, teacher: { code: [ids] }, preview, open: [unit rows to add] }. */
const harness = (who) => `<!DOCTYPE html><html lang="en" class="ag-showcase"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Dashboard</title>
<link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/assets/css/fonts.css"><link rel="stylesheet" href="/dashboard/showcase.css"></head><body>
<script type="module">
const who = ${JSON.stringify(who)};
const [reg, sims, es] = await Promise.all(['/data/modules-registry.json', '/data/simulations.json', '/data/espanol.json'].map((u) => fetch(u).then((r) => r.json())));
const registry = reg.modules, stories = es.stories.filter((s) => s.url);
for (const n of who.open || []) {
    const r = registry.find((m) => m.id === '${U2}'), s = stories.find((x) => x.id === '${U2}'), name = 'Español, Level 1 · Unidad ' + n + ': Colores y animales';
    registry.push({ ...r, id: 'espanol-n1-u' + n, name, course: { ...r.course, unit: n } }); stories.push({ ...s, id: 'espanol-n1-u' + n, name });
}
if (who.teacher) {
    const C = who.teacher, codes = Object.keys(C);
    const T = window.agTeacher = { ready: true, code: codes[0], className: 'Class ' + codes[0], teacherName: 'UAT', students: [], pro: true, readOnly: false, classes: codes.map((c) => ({ code: c, name: 'Class ' + c })),
        whoFor: (id) => ({ assigned: C[T.code].includes(id), whole: true, uids: [], due: '' }), assignedIds: () => C[T.code], activeThisWeek: () => ({ n: 0, active: 0 }), reteach: () => null, flagCounts: () => ({ quiet: 0, struggling: 0 }),
        progress: () => ({ n: 0, done: 0, verb: 'finished' }), checkIns: () => [], presentUrl: () => '', classSkills: () => null, focus: { skills: [] }, billingUrl: () => '#',
        switchClass: (c) => { T.code = c; T.className = 'Class ' + c; window.dispatchEvent(new Event('ag:dash')); } };
}
window.agDash = {
    modules: registry.filter((m) => m.url && !m.retired && !m.hidden && m.type !== 'sim' && m.type !== 'story'), registry, sims: sims.simulations.filter((s) => s.url).map((s) => ({ ...s, type: 'simulation' })),
    stories: stories.map((s) => ({ ...s, type: 'story' })), series: es.series || [], packs: [], kind: {}, start: { game: 'read-the-signal', challenge: 'ddc' }, uid: 'test-uid', db: null, appId: 'test',
    status: new Map(Object.entries(who.status || {})), ready: true, profile: {}, name: '', chosenName: '', saveState: '', saveCode: '', classInfo: (who.classes || [])[0] || null, classes: who.classes || [],
    teacher: !!(who.teacher || who.preview), teacherMode: who.preview ? 'preview' : '', signedIn: false, isDone: () => false, minutesOf: () => '', badges: () => [], openSave() {}, openSignOut() {},
};
await import('/dashboard/showcase.js');
</script></body></html>`;

let srv, base, browser;
before(async () => {
    if (skip) return;
    srv = createServer(async (req, res) => {
        try {
            const u = new URL(req.url, 'http://x');
            if (u.pathname === '/__curso/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(harness(JSON.parse(u.searchParams.get('who')))); }
            let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p)); if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }); return res.end(body);
        } catch { res.writeHead(404); return res.end(); }
    });
    await new Promise((r) => { srv.listen(0, '127.0.0.1', r); });
    base = `http://127.0.0.1:${srv.address().port}`; browser = await chromium.launch(); if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function open(who, size = LAPTOP, ctxOpts = {}) {
    const ctx = await browser.newContext({ viewport: size, ...(SHOTS ? { deviceScaleFactor: 2 } : {}), ...ctxOpts }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
    await page.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    await page.goto(`${base}/__curso/?who=${encodeURIComponent(JSON.stringify(who))}#espanol`);
    await page.waitForSelector('#sc-es-cursos .sc-curso'); await page.waitForTimeout(300);
    return { page, errors, shot: async (name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); }, tile: async (name) => { if (SHOTS) await page.locator('.sc-curso').screenshot({ style: '.sc-top,.sc-tabs{visibility:hidden}', path: join(SHOTS, `${name}.png`) }); }, done: async () => { assert.deepEqual(errors, []); await ctx.close(); } };
}
const words = (s) => s.replace(/\s+/g, ' ').trim();
/* What the tile shows: which stop, its unit line, and its buttons, as a person sees them. */
const read = (page) => page.evaluate(() => {
    const t = document.querySelector('.sc-curso'), p = t.querySelector('.sc-ct-p.on'), seen = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.sr').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    return { n: [...t.querySelectorAll('[aria-pressed="true"]')].map((b) => +b.dataset.stop).join(), unit: seen(p.querySelector('.u')), line: seen(p.querySelector('.st')), buttons: [...p.querySelectorAll('.sc-btn')].map(seen), bar: !!p.querySelector('.sc-bar'), blurb: seen(p.querySelector('.b')), art: t.querySelector('.sc-ct-art').getAttribute('src') };
});
const names = (page) => page.$$eval('.sc-stop', (bs) => bs.map((b) => b.querySelector(':scope > span:last-child').textContent.replace(/\s+/g, ' ').trim()));
async function axe(page, where) {
    if (!AXE) return;
    await page.evaluate(AXE);
    const bad = await page.evaluate(async () => (await window.axe.run(document.querySelector('.sc-view[data-v="espanol"]'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`));
    assert.deepEqual(bad, [], `axe, ${where}`);
}

const IN_U2 = { [U1]: { state: 'done', at: 5 }, [U2]: { state: 'go', at: 9, steps: { n: 18, of: 31 }, place: { done: ['v1', 'p1', 'e1', 'g1', 't1', 'n1', 'h1', 'r2', 'v2', 'p2', 'e2', 'g2', 't2', 'n2', 'r3', 'v3', 'p3', 'e3'], days: [1, 2] } } };
const DONE = Object.fromEntries(BOTH.map((id, k) => [id, { state: 'done', at: k + 1 }]));
const TIME = '4 weeks, 1 hour a week';
const TABLE = [
    ['teacher-new', { teacher: { AAA: [] } }, { n: '1', unit: 'Unidad 1: ¡Hola!', line: TIME, buttons: ['Assign Unit 1…', 'See the course'], bar: false }],
    ['teacher-assigned', { teacher: { AAA: [U1] } }, { n: '1', unit: 'Unidad 1: ¡Hola!', line: TIME, buttons: ['✓ Assigned · Edit', 'See the course'], bar: false }],
    ['student-new', {}, { n: '1', unit: 'Unidad 1: ¡Hola!', line: TIME, buttons: ['Start'], bar: false }],
    ['student-partway', { status: IN_U2 }, { n: '2', unit: 'Unidad 2: Números y fechas', line: '18 of 31 done · Week 3', buttons: ['Keep going'], bar: true }],
    ['student-finished', { status: DONE }, { n: '3', unit: 'Unidad 3: Colores y animales', line: 'Not open yet', buttons: [], bar: false, blurb: "You finished every unit that's open. This is your next stop." }],
];
for (const [name, who, want] of TABLE) {
    test(`${name}: opens on the right stop, at four sizes`, { skip }, async () => {
        await Promise.all([LAPTOP, WIDE, SMALL, PHONE].map(async (size) => {
            const s = await open(who, size), { page } = s, at = `${name} at ${size.width}`;
            const got = await read(page); for (const k in want) assert.deepEqual(got[k], want[k], `${at}: ${k}`);
            assert.equal(await page.locator('.sc-curso').count(), 1); assert.equal(await page.locator('.sc-stop').count(), 10);
            const g = await page.evaluate(() => { const t = document.querySelector('.sc-curso').getBoundingClientRect(), nx = [...document.querySelectorAll('[data-v="espanol"] .sc-shelf-h')].map((e) => e.getBoundingClientRect()).find((r) => r.top > t.bottom), on = document.querySelector('.sc-stop[aria-pressed="true"]').getBoundingClientRect(); return { h: Math.round(t.height), next: Math.round(nx.top), wide: document.documentElement.scrollWidth - innerWidth, on: on.left >= t.left && on.right <= t.right }; });
            assert.ok(g.wide <= 0, `${at}: the page scrolls sideways by ${g.wide}`); assert.ok(g.on, `${at}: the stop that shows is in view`);
            if (size.width >= 1366) { assert.ok(g.h <= 290, `${at}: ${g.h}px tall`); assert.ok(g.next + 24 <= size.height, `${at}: the next row starts at ${g.next}`); }
            await axe(page, at); await s.shot(`${name}-${size.width}`); if (size === LAPTOP || size === PHONE) await s.tile(`tile-${name}${size === PHONE ? '-phone' : ''}`); await s.done();
        }));
    });
}

test('names, for a screen reader: number, name, and what it is', { skip }, async () => {
    const a = await open({ teacher: { AAA: [U1] } }); assert.deepEqual((await names(a.page)).slice(0, 3), ['Unit 1, ¡Hola!, assigned', 'Unit 2, Números y fechas', 'Unit 3, Colores y animales, not open yet']); await a.done();
    const b = await open({ status: IN_U2 }); assert.equal((await names(b.page))[0], 'Unit 1, ¡Hola!, done'); await b.done();
});

test('a stop changes the tile in place, by keyboard, and nothing else moves', { skip }, async () => {
    for (const size of [LAPTOP, PHONE]) for (const who of [{ status: IN_U2 }, { teacher: { AAA: [U2] } }]) {
        const s = await open(who, size, { reducedMotion: 'reduce' }), { page } = s;
        const place = () => page.evaluate(() => [scrollY, document.querySelector('.sc-curso').offsetHeight, ...[...document.querySelectorAll('[data-v="espanol"] .sc-shelf-h, .sc-stop')].map((e) => Math.round(e.getBoundingClientRect().top))]);
        await page.focus('#sc-curso-1-s1'); await page.waitForTimeout(100); const was = await place();
        for (const k of [2, 3, 10, 1]) {
            await page.focus(`#sc-curso-1-s${k}`); await page.keyboard.press(k % 2 ? 'Enter' : 'Space');
            const got = await read(page); assert.equal(got.n, String(k)); assert.match(got.unit, new RegExp(`^Unidad ${k}: `));
            assert.equal(await page.evaluate(() => document.activeElement.id), `sc-curso-1-s${k}`, 'focus stays on the stop'); assert.deepEqual(await place(), was, `stop ${k} at ${size.width} moved something`);
            if (k > 2) { assert.deepEqual(got.buttons.length, k === 1 ? 1 : 0); assert.equal(got.line, 'Not open yet'); }
        }
        // Drawn again (progress or the class came in): the same stop, the same focus.
        await page.click('#sc-curso-1-s2'); await page.evaluate(() => window.dispatchEvent(new Event('ag:dash'))); await page.waitForTimeout(200);
        assert.equal((await read(page)).n, '2'); assert.equal(await page.evaluate(() => document.activeElement.id), 'sc-curso-1-s2'); await s.done();
    }
});

test('the class in the menu decides; a later assigned unit wins for a student', { skip }, async () => {
    const s = await open({ teacher: { AAA: BOTH, BBB: [U1], CCC: [] } }), { page } = s;
    assert.equal((await read(page)).n, '2', 'the latest assigned unit'); await page.click('#sc-curso-1-s5'); assert.equal((await read(page)).n, '5');
    for (const [code, n, btn] of [['BBB', '1', '✓ Assigned · Edit'], ['CCC', '1', 'Assign Unit 1…'], ['AAA', '2', '✓ Assigned · Edit']]) {
        await page.click('#sc-cls-btn'); await page.click(`#sc-clsmenu [data-code="${code}"]`); await page.waitForTimeout(250);
        const got = await read(page); assert.equal(got.n, n, code); assert.equal(got.buttons[0], btn, code);
    }
    await s.done();
    const cls = (id) => [{ code: 'AAA', name: 'Class', items: [{ id }] }], half = { [U1]: { state: 'go', at: 3, steps: { n: 4, of: 25 } } };
    for (const [who, n] of [[{ classes: cls(U2) }, '2'], [{ classes: cls(U2), status: half }, '2'], [{ classes: cls(U1), status: IN_U2 }, '2'], [{ status: half }, '1'], [{ status: { [U1]: DONE[U1] } }, '2'], [{ classes: cls(U2), status: DONE }, '3']]) {
        const x = await open(who); assert.equal((await read(x.page)).n, n, JSON.stringify(who)); await x.done();
    }
});

test('a teacher with no class yet, a finished unit, and a unit that opens by its row alone', { skip }, async () => {
    const a = await open({ preview: true }); assert.match((await read(a.page)).buttons[0], /^Assign Unit 1… \(make a class first\)$/); await axe(a.page, 'a preview'); await a.shot('teacher-preview'); await a.done();
    const b = await open({ status: DONE }); await b.page.click('#sc-curso-1-s1'); const got = await read(b.page); assert.deepEqual([got.line, got.buttons], ['✓ Done', ['Play it again']]); await b.done();
    const c = await open({ status: DONE, open: [3] }); const d = await read(c.page); assert.deepEqual([d.n, d.line, d.buttons], ['3', TIME, ['Start']]); await c.done();
});

test('Home shows one Level 1 card, and the pop-up has no Más cursos', { skip }, async () => {
    for (const [who, id, place] of [[{}, U1, 'Unidad 1'], [{ status: IN_U2 }, U2, 'Unidad 2'], [{ status: DONE }, U2, 'Unidad 2'], [{ teacher: { AAA: [] } }, U1, 'Unidad 1']]) {
        const s = await open(who), { page } = s; await page.click('a[data-sc-view="home"]');
        const cards = await page.$$eval('#sc-home-rows .sc-shelf', (ss) => [...ss.find((x) => /Historias en español/.test(x.querySelector('h2').textContent)).querySelectorAll('.sc-card')].map((c) => [c.dataset.id, c.querySelector('.t').textContent, c.querySelector('.s').textContent]));
        assert.equal(cards.filter((c) => /^espanol-n1/.test(c[0])).length, 1); assert.equal(cards[0][0], id); assert.equal(cards[0][1], 'Español, Level 1'); assert.ok(cards[0][2].startsWith(place), cards[0][2]);
        await page.locator('#sc-home-rows .sc-shelf', { hasText: 'Historias en español' }).locator('.sc-card').first().click(); await page.waitForSelector('#sc-detail[open] .sc-c-info'); assert.doesNotMatch(words(await page.innerText('#sc-detail')), /Más cursos/); await s.done();
    }
});
