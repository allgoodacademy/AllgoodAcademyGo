// INSIDER CANVAS WALK (BI1, AA-121, 2026-12-19). Opens docs/canvas/insider-canvas.html from
// file:// in Chromium (no server, no emulator, no network) and walks it:
//   1. every Insider route (each SECTIONS tab, each drill-down, the new BI pages): no console
//      error and no request leaves the file;
//   2. the new pages work: every module tile opens its list, the list adds up, a student row
//      opens the side panel, Show names is remembered, the class grid, Questions, What needs
//      attention, What the numbers mean and the guided tour;
//   3. axe (WCAG 2.0/2.1/2.2 A and AA) on each new page at 390 px and 1366 px: no violation.
// INSIDER_SHOTS=<dir> also saves a screenshot of each new page at both widths (the PR's).
// Run: npm run build:insider-canvas && npm run test:insider-canvas. Skips without Playwright.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();
const FILE = fileURLToPath(new URL('../docs/canvas/insider-canvas.html', import.meta.url));
const skip = !chromium ? 'Playwright with Chromium is not installed' : !existsSync(FILE) ? 'no canvas: run npm run build:insider-canvas' : !AXE_PATH ? 'axe-core is not installed (npm ci)' : false;
const AXE = AXE_PATH ? readFileSync(AXE_PATH, 'utf8') : '';
const URL0 = pathToFileURL(FILE).href;
const SHOTS = process.env.INSIDER_SHOTS || '';

// Every route: each tab in Insider's own SECTIONS, plus the drill-downs (tests/insider-nav.test.mjs
// lists how each is reached) with an argument from the canvas month.
const html = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');
const cut = (a, b) => { const i = html.indexOf(a); return html.slice(i, html.indexOf(b, i)); };
const { SECTIONS } = new Function(`${cut('const TITLES = {', '\n')}\n${cut('const SECTIONS = [', 'const tabHref')}\nreturn { SECTIONS };`)();
const TABS = SECTIONS.flatMap((s) => s.tabs.map(([r]) => `#/${r}`));
const DRILLS = [
    '#/module/dig', '#/module/la-habana', '#/module/digital-decisions', '#/module/water-cycle', '#/module/take-the-bait', '#/module/el-mundial',
    '#/learning', '#/courses', '#/courses/social-intelligence', '#/games', '#/games/read-the-signal', '#/simulations', '#/espanol',
    '#/takethebait', '#/classrooms', '#/classrooms/L7TKWQ', '#/classrooms/RIV3RA', '#/sources', '#/teachers', '#/students/pp1_s0', '#/teachers/pp1_teacher',
    '#/numbers/finished-students',
];
const TILES = ['learners', 'finished', 'mastered', 'time', 'rating'];
const BI = [
    ['today', '#/today', '#attention'],
    ['module', '#/module/dig', '#module-tiles'],
    ...TILES.map((t) => [`dig-${t}`, `#/module/dig/${t}`, '#adds-up']),
    ['habana-mastered', '#/module/la-habana/mastered', '#adds-up'],
    ['habana-finished', '#/module/la-habana/finished', '#adds-up'],
    ['class-grid', '#/classrooms/L7TKWQ', '#class-grid'],
    ['questions', '#/questions', '#q-hardest'],
    ['numbers', '#/numbers', '#nm-h'],
];

async function open(browser, width) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [], off = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^(?!file:|data:|blob:|about:)/, (r) => { off.push(r.request().url()); r.abort(); });
    await page.goto(`${URL0}#/today`);
    await page.waitForSelector('#attention', { timeout: 20000 });
    return { ctx, page, errors, off };
}
const go = async (page, hash, sel) => {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForSelector(sel, { timeout: 8000 });
    await page.waitForTimeout(150);
};
async function axe(page, label) {
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations
        .map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
}

test('the canvas opens every Insider route from file:// with no console error and no network', { skip, timeout: 240000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors, off } = await open(browser, 1366);
        assert.match(await page.innerText('#canvas-banner'), /Canvas · sample data run through the real Insider code\./);
        for (const h of [...new Set([...TABS, ...DRILLS, ...BI.map((b) => b[1])])]) {
            const before = errors.length;
            await page.evaluate((x) => { location.hash = x; }, h);
            await page.waitForFunction(() => { const p = document.querySelector('#page'); return p && p.innerText.trim().length > 20 && !/^Loading/.test(p.innerText.trim()); }, null, { timeout: 8000 });
            await page.waitForTimeout(250);
            assert.deepEqual(errors.slice(before), [], `console errors on ${h}`);
        }
        // Hash routes keep working: Back returns to the page before.
        await go(page, '#/module/dig', '#module-tiles');
        await go(page, '#/module/dig/learners', '#adds-up');
        await page.goBack();
        await page.waitForSelector('#module-tiles');
        assert.deepEqual(off, [], 'requests that left the file');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('the drill-downs work in the canvas: tiles, lists that add up, side panel, names, grid, tour', { skip, timeout: 180000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await open(browser, 1366);
        // What needs attention: cards, each with a seat, a Do this and a link to its proof.
        const cards = await page.$$eval('#attention .att-card', (els) => els.map((e) => ({ t: e.innerText, href: (e.querySelector('a[href^="#/module/"]') || {}).getAttribute?.('href') })));
        assert.ok(cards.length >= 4, `${cards.length} attention cards`);
        for (const c of cards) { assert.match(c.t, /^For the /im); assert.match(c.t, /Do this:/); assert.ok(c.href, c.t); }
        // Every tile on The Dig opens its own page, with a breadcrumb and Back, and adds up.
        for (const t of TILES) {
            await go(page, '#/module/dig', '#module-tiles');
            await page.click(`#module-tiles a[href="#/module/dig/${t}"]`);
            await page.waitForSelector('#adds-up');
            const txt = await page.innerText('#page');
            assert.ok(await page.$(`nav[aria-label="Breadcrumb"] a[href="#/module/dig"]`), `${t}: a breadcrumb back to The Dig`);
            assert.match(txt, /Back to The Dig/);
            const add = await page.innerText('#adds-up');
            assert.match(add, t === 'mastered' ? /No mastery rule/ : /(\S+) here = \1 on the/, `${t}: ${add}`);
        }
        // Mastered where a rule exists (La Habana) lists the students.
        await go(page, '#/module/la-habana/mastered', '#adds-up');
        assert.match(await page.innerText('#adds-up'), /(\d+) here = \1 on the Mastered tile/);
        // Learners: filters by finished and class, initials until Show names.
        await go(page, '#/module/dig/learners', '[data-learner]');
        await page.evaluate(() => localStorage.removeItem('insider_show_names'));
        const first = await page.innerText('[data-learner]');
        assert.match(first, /^([A-Z]\.)+$/, `initials, not a name: ${first}`);
        // Student side panel: step by step, other modules, profile and class links; Esc closes.
        await page.click('[data-learner]');
        await page.waitForFunction(() => /step by step/.test(document.querySelector('#drawer')?.innerText || ''));
        const panel = await page.innerText('#drawer');
        assert.match(panel, /This module, step by step/);
        assert.match(panel, /Their other modules/);
        await page.keyboard.press('Escape');
        // Profile from the panel, then Back to the list.
        await page.click('[data-learner]');
        await page.waitForFunction(() => /step by step/.test(document.querySelector('#drawer')?.innerText || ''));
        await page.click('#drawer #lp-profile');
        await page.waitForURL(/#\/students\//);
        await page.goBack();
        await page.waitForSelector('#adds-up');
        // Show names is one toggle per page, remembered.
        await page.click('[data-names]');
        await page.waitForTimeout(200);
        assert.equal(await page.getAttribute('[data-names]', 'aria-pressed'), 'true');
        assert.match(await page.evaluate(() => localStorage.getItem('insider_show_names')), /"tile":true/);
        await page.click('[data-names]');
        // Module page panels.
        await go(page, '#/module/dig', '#works-for');
        assert.match(await page.innerText('#works-for'), /By class[\s\S]*By device[\s\S]*Solo or class mode/);
        assert.match(await page.innerText('#hardest-steps'), /First try[\s\S]*Eventually[\s\S]*Most-picked wrong answer/);
        // Class grid: students down the side, modules across, a cell opens the panel.
        await go(page, '#/classrooms/L7TKWQ', '#class-grid');
        await page.click('#class-grid [data-learner]');
        await page.waitForFunction(() => /step by step/.test(document.querySelector('#drawer')?.innerText || ''));
        await page.keyboard.press('Escape');
        // Questions.
        await go(page, '#/questions', '#q-hardest');
        assert.ok(await page.$('#q-gains'));
        // The guided tour: 8 steps, each with its target on screen.
        await go(page, '#/today', '#btn-bi-tour');
        await page.click('#btn-bi-tour');
        for (let i = 1; i <= 8; i++) {
            await page.waitForFunction((n) => new RegExp(`${n} of 8`).test(document.querySelector('#ins-tour')?.innerText || ''), i, { timeout: 6000 });
            await page.click('#ins-tour [data-t=next]');
        }
        await page.waitForFunction(() => !document.querySelector('#ins-tour'));
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

for (const w of [390, 1366]) {
    test(`axe finds nothing on the new pages at ${w} px`, { skip, timeout: 240000 }, async () => {
        const browser = await chromium.launch();
        try {
            const { page, errors } = await open(browser, w);
            if (SHOTS) mkdirSync(SHOTS, { recursive: true });
            for (const [name, hash, sel] of BI) {
                await go(page, hash, sel);
                await axe(page, `${name} at ${w}`);
                if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${w}.png`, fullPage: true });
            }
            await go(page, '#/module/dig/learners', '[data-learner]');
            await page.click('[data-learner]');
            await page.waitForFunction(() => /step by step/.test(document.querySelector('#drawer')?.innerText || ''));
            await page.waitForTimeout(300);
            await axe(page, `the student panel at ${w}`);
            if (SHOTS) await page.screenshot({ path: `${SHOTS}/panel-${w}.png` });
            await page.keyboard.press('Escape');
            await go(page, '#/today', '#btn-bi-tour');
            await page.click('#btn-bi-tour');
            await page.waitForSelector('#ins-tour');
            await page.waitForTimeout(300);
            await axe(page, `the tour at ${w}`);
            if (SHOTS) await page.screenshot({ path: `${SHOTS}/tour-${w}.png` });
            assert.deepEqual(errors, []);
        } finally { await browser.close(); }
    });
}
