// FOR SCHOOLS WALK (AA-183, PI1): path P-04, a principal or IT person reads /for-schools/.
//   npm run test:for-schools-walk
// At 1366 and 390 px: arrives from For teachers, nothing overflows, axe (WCAG 2.2 AA) is clean,
// the Print button is reached by keyboard and prints, tap targets hold. Then the printed page: at
// most two pages (Letter and A4), no nav, footer or button, black on white, nothing clipped.
// SCHOOLS_SHOTS=<dir> saves screenshots and the PDF. Skips without Playwright.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';
const SHOTS = process.env.SCHOOLS_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const AXE = skip ? '' : await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
let srv, base, browser;

before(async () => {
    if (skip) return;
    srv = createServer(async (req, res) => {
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
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function open(width, height) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const outside = [];
    await ctx.route('**/*', (r) => { if (r.request().url().startsWith(base)) return r.continue(); outside.push(r.request().url()); return r.abort(); });
    return { ctx, page: await ctx.newPage(), outside };
}
// Text wider than its own box, anywhere in main.
const clipped = (page) => page.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width && (r.right > document.documentElement.clientWidth + 1 || r.left < -1 || (getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1));
}).map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 40)}`));

for (const [w, h] of [[1366, 768], [390, 780]]) {
    test(`P-04 at ${w}px: from For teachers, readable, keyboard, axe`, { skip, timeout: 60000 }, async () => {
        const { ctx, page, outside } = await open(w, h);
        await page.goto(`${base}/for-teachers/`);
        await page.locator('summary', { hasText: 'principal or IT' }).click();
        await page.locator('.ft-faq a[href="/for-schools/"]').click();
        await page.waitForURL('**/for-schools/');
        await page.evaluate(() => document.fonts.ready);
        outside.length = 0;
        await page.reload();
        await page.evaluate(() => document.fonts.ready);
        assert.deepEqual(outside, [], 'the page asks no other company for anything');
        assert.deepEqual(await page.$$eval('main h2', (l) => l.map((x) => x.textContent)), ['What it is', 'What it costs', 'What we keep about students', 'For IT: what to allow', 'Accessibility', 'Questions']);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'no sideways scroll');
        assert.deepEqual(await clipped(page), []);

        await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
        let onPrint = false;
        for (let i = 0; i < 20 && !onPrint; i++) { await page.keyboard.press('Tab'); onPrint = await page.evaluate(() => document.activeElement.matches('.print')); }
        assert.ok(onPrint, 'Tab reaches Print');
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none', 'the focus ring shows');
        await page.keyboard.press('Enter');
        assert.equal(await page.evaluate(() => window.printed), 1, 'Enter prints');
        assert.ok((await page.locator('.print').boundingBox()).height >= 44);

        await page.addScriptTag({ content: AXE });
        const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
        assert.deepEqual(v, []);
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `for-schools-${w}.png`), fullPage: true });
        await ctx.close();
    });
}

test('P-04 printed: at most two pages, black on white, nothing clipped', { skip, timeout: 60000 }, async () => {
    // 7.5in at 96dpi: Letter less the margins, about what the text gets on paper.
    const { ctx, page } = await open(716, 950);
    await page.goto(`${base}/for-schools/`);
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ media: 'print' });
    for (const sel of ['.nav-shell', 'footer.site-footer', '.print']) assert.equal(await page.locator(sel).isVisible(), false, `${sel} is not printed`);
    assert.ok(await page.locator('.addr').isVisible(), 'the page\'s own address is printed');
    assert.deepEqual(await clipped(page), []);
    assert.deepEqual(await page.evaluate(() => [...new Set([...document.querySelectorAll('main *')].map((e) => getComputedStyle(e).color))]), ['rgb(0, 0, 0)']);
    for (const format of ['Letter', 'A4']) {
        const pdf = await page.pdf({ format, preferCSSPageSize: false });
        const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
        assert.ok(pages >= 1 && pages <= 2, `${format}: ${pages} pages`);
        if (SHOTS) await writeFile(join(SHOTS, `for-schools-${format}.pdf`), pdf);
    }
    await ctx.close();
});
