// SHOWCASE TEACHER TILE (AID1 review, 2026-12-12). Renders the real /dashboard/showcase.js (and,
// in teacher view, the real showcase-teacher.js) in Chromium with the real registry, the way
// tests/showcase-practice.test.mjs does. Asserts that:
//   - in TEACHER view, a lab or Challenge with a registry `teacher` block shows that tile in its
//     product page in place of the student blurb: the objective, "Grades 6–8 · N min · 6 Cases"
//     (a Challenge counts "moments"), the note when there is one, and a Standards row grouped
//     by framework;
//   - in STUDENT view the same page shows the student blurb, and nothing on the card or the
//     page names a grade;
//   - "Listen or read: your choice." appears only for a lab whose registry row has audio: true;
//   - "The topic" shows the registry `topic`.
// With AID1_SHOTS=1 it also writes screenshots to docs/pr-assets/aid1/.
//
// Needs Playwright with Chromium; skipped without it. Outside hosts are blocked.
// Run: node --test tests/showcase-teacher-tile.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let AXE = null;
try { AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch { AXE = null; }
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const SHOTS = fileURLToPath(new URL('../docs/pr-assets/aid1/', import.meta.url));
const REG = JSON.parse(await readFile(join(ROOT, 'data/modules-registry.json'), 'utf8')).modules;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const HARNESS = '/__showcase-test/';

// A stand-in for the dashboard page's publish(): a new visitor with no progress and no class.
// teacher=1 is TEACHER PREVIEW (picked "I'm a teacher", not signed in), which needs no Firebase.
const harness = (teacher) => `<!DOCTYPE html><html lang="en" class="ag-showcase"><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/dashboard/showcase.css"></head><body>
<script type="module">
const [reg, sims, es] = await Promise.all(['/data/modules-registry.json', '/data/simulations.json', '/data/espanol.json'].map((u) => fetch(u).then((r) => r.json())));
const registry = reg.modules;
const modules = registry.filter((m) => m.url && !m.retired && !m.hidden && m.type !== 'sim' && m.type !== 'story');
window.agDash = {
    modules, registry, sims: sims.simulations.filter((s) => s.url).map((s) => ({ ...s, type: 'simulation' })),
    stories: es.stories.filter((s) => s.url).map((s) => ({ ...s, type: 'story' })),
    packs: [{ id: 'digital-decisions', name: 'Digital Decisions', hub: '/jsh/digital-decisions-lab/' }, { id: 'real-world-ready', name: 'Real World Ready', hub: '/jsh/real-world-ready-lab/' }, { id: 'room-to-think', name: 'Room to Think', hub: '/jsh/room-to-think-lab/' }, { id: 'ai-decisions', name: 'AI Decisions', hub: '/jsh/ai-decisions-lab/', tagline: 'Using AI without handing over your thinking.' }],
    kind: {}, start: { game: 'read-the-signal', challenge: 'ddc' }, uid: '', db: null, appId: 'test',
    status: new Map(), ready: true, profile: {}, name: '', chosenName: '', saveState: '', saveCode: '', classInfo: null,
    teacher: ${teacher ? 'true' : 'false'}, teacherMode: ${teacher ? "'preview'" : "''"}, signedIn: false,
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
                return res.end(harness(u.searchParams.get('teacher') === '1'));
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

async function open(browser, base, teacher) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: process.env.AID1_SHOTS ? 2 : 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', (route) => (new URL(route.request().url()).host === new URL(base).host ? route.continue() : route.abort()));
    await page.goto(`${base}${HARNESS}${teacher ? '?teacher=1' : ''}`);
    await page.waitForSelector('#sc-labs-rows .sc-card', { state: 'attached' });
    if (teacher) await page.waitForFunction(() => document.documentElement.classList.contains('ag-sc-teacher'));
    return { ctx, page, errors };
}

async function openDetail(page, id) {
    await page.click('a[data-sc-view="labs"]');
    await page.click(`#sc-labs-rows [data-id="${id}"]`);
    await page.waitForSelector('#sc-detail[open] .sc-d-head');
    // Let the dialog's entry settle before reading or shooting it.
    await page.waitForTimeout(400);
    return page.$eval('#sc-detail', (d) => ({
        head: d.querySelector('.sc-d-txt').innerText,
        first: (d.querySelector('.sc-d-txt > p:not(.sc-eyebrow)') || {}).textContent || '',
        jodi: (d.querySelector('.sc-jodi') || {}).textContent || '',
        topic: [...d.querySelectorAll('.sc-learn li')].map((l) => l.textContent),
        facts: Object.fromEntries([...d.querySelectorAll('.sc-facts dt')].map((dt) => [dt.textContent, dt.nextElementSibling.textContent])),
        all: d.innerText,
    }));
}
// axe (WCAG 2.x A/AA) on the open product page only; the harness page around it is not the site.
async function axeDetail(page) {
    if (!AXE) return [];
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    return page.evaluate(async () => {
        const r = await window.axe.run('#sc-detail', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
        return r.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(', ')}`);
    });
}
const close = (page) => page.click('#sc-detail [data-close]');

const skip = chromium ? false : 'Playwright with Chromium is not installed';
const AI = ['thinking-with-ai', 'fact-checking-ai', 'ai-companions', 'creating-with-ai', 'aic'];
const row = (id) => REG.find((m) => m.id === id);

test('teacher view: the product page shows the registry teacher tile, not the student blurb', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await open(browser, base, true);
        for (const id of AI) {
            const m = row(id), t = m.teacher;
            const d = await openDetail(page, id);
            assert.equal(d.first, t.objective, `${id}: objective in place of the blurb`);
            assert.ok(!d.all.includes(m.blurb), `${id}: the student blurb is not shown to a teacher`);
            const size = m.type === 'challenge' ? `${t.cases} moments` : `${t.cases} Cases`;
            assert.ok(d.head.includes(`Grades ${t.grades} · ${m.durationMinutes} min · ${size}`), `${id}: grades, minutes and size (${d.head})`);
            if (t.note) assert.ok(d.head.includes(t.note), `${id}: the note`);
            // AA-159: with skill standards too, the curated codes sit under "Lesson standards".
            const lessonStd = d.facts['Lesson standards'] || d.facts.Standards;
            for (const c of t.standards) assert.ok(lessonStd.includes(c), `${id}: standard ${c} in "${lessonStd}"`);
            assert.ok(/^(ISTE|CCSS) /.test(lessonStd), `${id}: standards name their framework`);
            assert.deepEqual(d.topic, [m.topic], `${id}: the topic`);
            assert.deepEqual(await axeDetail(page), [], `${id}: axe on the teacher product page`);
            if (id === 'fact-checking-ai' && process.env.AID1_SHOTS) {
                await mkdir(SHOTS, { recursive: true });
                await page.locator('#sc-detail').screenshot({ path: join(SHOTS, 'teacher-modal-fact-checking-ai.png') });
            }
            if (id === 'ai-companions' && process.env.AID1_SHOTS) await page.locator('#sc-detail').screenshot({ path: join(SHOTS, 'teacher-modal-ai-companions.png') });
            await close(page);
        }
        // A lab with no teacher block keeps its blurb in teacher view.
        const si = await openDetail(page, 'social-intelligence');
        assert.equal(si.first, row('social-intelligence').blurb);
        await close(page);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); srv.close(); }
});

test('student view: the blurb, no grade anywhere, and Listen only where there is audio', { skip }, async () => {
    const srv = await serve();
    const base = `http://127.0.0.1:${srv.address().port}`;
    const browser = await chromium.launch();
    try {
        const { ctx, page, errors } = await open(browser, base, false);
        await page.click('a[data-sc-view="labs"]');
        for (const id of AI) {
            const card = await page.$eval(`#sc-labs-rows [data-id="${id}"]`, (c) => c.innerText);
            assert.ok(!/grade/i.test(card), `${id}: the student card names no grade (${card})`);
        }
        if (process.env.AID1_SHOTS) {
            await mkdir(SHOTS, { recursive: true });
            await page.locator('#sc-labs-rows [data-id="fact-checking-ai"]').scrollIntoViewIfNeeded();
            await page.waitForTimeout(300);
            await page.locator('#sc-labs-rows [data-id="fact-checking-ai"]').screenshot({ path: join(SHOTS, 'student-card-fact-checking-ai.png') });
        }
        for (const id of AI) {
            const m = row(id);
            const d = await openDetail(page, id);
            assert.equal(d.first, m.blurb, `${id}: the student blurb`);
            assert.ok(!/grade/i.test(d.all), `${id}: no grade on the student product page`);
            assert.ok(!d.all.includes(m.teacher.objective), `${id}: no teacher objective for a student`);
            assert.ok(!('Standards' in d.facts), `${id}: no standards row for a student`);
            assert.deepEqual(d.topic, [m.topic], `${id}: the topic`);
            if (m.type === 'lab') assert.equal(d.jodi, 'Jodi teaches this one.', `${id}: Read only, so no Listen line`);
            assert.deepEqual(await axeDetail(page), [], `${id}: axe on the student product page`);
            if (id === 'fact-checking-ai' && process.env.AID1_SHOTS) await page.locator('#sc-detail').screenshot({ path: join(SHOTS, 'student-modal-fact-checking-ai.png') });
            await close(page);
        }
        // Every lab: the Listen line exactly when the registry says audio: true.
        for (const m of REG.filter((x) => x.type === 'lab' && x.url && !x.retired && !x.hidden)) {
            const d = await openDetail(page, m.id);
            assert.equal(d.jodi, m.audio ? 'Jodi teaches this one. Listen or read: your choice.' : 'Jodi teaches this one.', `${m.id}: the Jodi line`);
            await close(page);
        }
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); srv.close(); }
});
