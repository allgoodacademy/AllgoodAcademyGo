// POLICIES WALK (AA-191, PG1): paths P-02 and P-03, the policies in the Help Center.
//   npm run test:policies-walk
// Every old /policies/ link lands in the right place (firebase.json's redirects, as a browser
// follows them), Help search finds the policies, and at 1366 and 390 px the group and an article
// work by keyboard, keep focus and pass axe (WCAG 2.2 AA). Nobody is signed in.
// POLICIES_SHOTS=<dir> saves screenshots. Skips without Playwright.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';
const SHOTS = process.env.POLICIES_SHOTS || '';
const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const AXE = skip ? '' : await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const REDIRECTS = JSON.parse(await readFile(new URL('../firebase.json', import.meta.url), 'utf8')).hosting.redirects;
const redirect = (p) => REDIRECTS.find((r) => (r.source.endsWith('/**') ? p.startsWith(r.source.slice(0, -2)) : p === r.source));
let srv, base, browser;

before(async () => {
    if (skip) return;
    srv = createServer(async (req, res) => {
        try {
            const { pathname, search } = new URL(req.url, 'http://x');
            let p = decodeURIComponent(pathname);
            const r = redirect(p);
            // Like Firebase, the visitor's query goes on the very end, even after a #.
            if (r) { res.writeHead(r.type, { location: r.destination + (search && r.destination.includes('?') ? search.replace('?', '&') : search) }); res.end(); return; }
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

async function open(width = 1366, height = 768) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    return { ctx, page, errors };
}
const TITLES = { 'student-data': 'Student data: what we keep and for how long', 'deleting-data': 'Ask us to delete data', accessibility: 'Accessibility', 'pro-billing': 'Pro billing and refunds', ai: 'How we use AI' };
const groupTitles = (page) => page.$$eval('.agh-grp:has(#policies) .agh-list a span', (l) => l.map((x) => x.textContent));
const focused = (page) => page.evaluate(() => document.activeElement.textContent.trim());
const axe = async (page) => {
    await page.addScriptTag({ content: AXE });
    return page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
};

test('old /policies/ links and anchors land in the right place', { skip, timeout: 60000 }, async () => {
    const { ctx, page, errors } = await open();
    for (const from of ['/policies', '/policies/', '/policies/index.html', '/policies/#contact']) {
        await page.goto('about:blank');
        await page.goto(base + from);
        await page.waitForSelector('#policies');
        assert.equal(page.url(), `${base}/help/#policies`, from);
        assert.equal(await focused(page), 'Policies and privacy', from);
        assert.deepEqual(await groupTitles(page), Object.values(TITLES), from);
        const box = await page.locator('#policies').boundingBox();
        assert.ok(box.y >= 0 && box.y < 768, `${from}: the group is on screen (${box.y})`);
    }
    for (const [id, title] of Object.entries(TITLES)) for (const from of [`/policies/#${id}`, `/help/#a/${id}`]) {
        await page.goto('about:blank');
        await page.goto(base + from);
        await page.waitForSelector('.agh-art');
        assert.equal(page.url(), `${base}/help/#a/${id}`, from);
        assert.equal(await page.locator('.agh-art h3').textContent(), title);
        assert.equal(await focused(page), title, `${from}: focus is on the article`);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('the group is whole under either tab, and search finds each policy first', { skip, timeout: 60000 }, async () => {
    const { ctx, page } = await open();
    await page.goto(`${base}/help/`);
    for (const who of ['student', 'teacher']) {
        await page.locator(`[data-agh-who="${who}"]`).click();
        assert.deepEqual(await groupTitles(page), Object.values(TITLES), who);
        assert.equal(await page.evaluate(() => document.activeElement.dataset.aghWho), who, 'the tab keeps focus');
        for (const [q, id] of [['refund', 'pro-billing'], ['delete data', 'deleting-data'], ['accessibility', 'accessibility']]) {
            await page.fill('#agh-q', q);
            assert.equal(await page.locator('.agh-list a').first().getAttribute('data-agh-art'), id, `${who}: "${q}"`);
        }
        await page.fill('#agh-q', '');   // the tabs are hidden while searching
    }
    await ctx.close();
});

for (const [w, h] of [[1366, 768], [390, 780]]) {
    test(`P-02 and P-03 at ${w}px: by keyboard, links, axe`, { skip, timeout: 60000 }, async () => {
        const { ctx, page, errors } = await open(w, h);
        await page.goto(`${base}/policies/`);
        await page.waitForSelector('#policies');
        await page.evaluate(() => document.fonts.ready);
        assert.deepEqual(await axe(page), []);
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `policies-group-${w}.png`) });
        // From the heading, Tab goes through the introduction's links to the articles.
        let on = '';
        for (let i = 0; i < 8 && on !== 'deleting-data'; i++) { await page.keyboard.press('Tab'); on = await page.evaluate(() => document.activeElement.dataset.aghArt || ''); }
        assert.equal(on, 'deleting-data', 'Tab reaches the article');
        await page.keyboard.press('Enter');
        assert.equal(await focused(page), TITLES['deleting-data']);
        assert.deepEqual(await page.$$eval('.agh-links a', (l) => l.map((x) => x.getAttribute('href'))), ['mailto:learning@allgoodacademy.com?subject=Data%20deletion%20request', '/privacy.html#deletion']);
        assert.equal(await page.locator('.agh-steps').count(), 0, 'a rule reads as a paragraph, not a numbered step');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'no sideways scroll');
        assert.deepEqual(await axe(page), []);
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Enter');
        assert.equal(await focused(page), 'How can we help?', '"All help" goes back, with focus at the top');
        // Refunds: to how to cancel, and back.
        await page.goto(`${base}/help/#a/pro-billing`);
        await page.waitForSelector('.agh-links');
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `policies-refunds-${w}.png`) });
        await page.locator('.agh-links [data-agh-art="pro"]').click();
        assert.equal(await focused(page), 'Pro: what you get and how to pay');
        await page.locator('.agh-links [data-agh-art="pro-billing"]').click();
        assert.equal(await focused(page), TITLES['pro-billing']);
        await page.goBack();
        await page.waitForFunction(() => /what you get/.test(document.querySelector('.agh-art h3').textContent));
        const legal = page.locator('footer.ab-foot');
        assert.deepEqual((await legal.locator('a').allTextContents()).filter((t) => /privacy|terms|polic|cookie/i.test(t)), ['Privacy', 'Terms']);
        if (SHOTS) { await legal.scrollIntoViewIfNeeded(); await legal.screenshot({ path: join(SHOTS, `footer-${w}.png`) }); }
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

// AA-194 (AI1): the retired AI page's address, and the Help topic's link, land on the three sentences on About.
for (const [w, h] of [[1366, 768], [390, 780]]) {
    test(`/how-i-build/ai/ lands on the three AI sentences on About at ${w}px, clear of the menu`, { skip, timeout: 60000 }, async () => {
        const { ctx, page, errors } = await open(w, h);
        const landed = async (from, query = '') => {
            assert.equal(page.url(), `${base}/about/${query}#ai`, from);
            await page.evaluate(() => document.fonts.ready);
            const spot = await page.evaluate(() => ({ nav: document.querySelector('.ab-bar').getBoundingClientRect().bottom, top: document.getElementById('ai').getBoundingClientRect().top, bottom: document.getElementById('ai').getBoundingClientRect().bottom, view: innerHeight }));
            assert.ok(spot.top >= spot.nav && spot.bottom <= spot.view, `${from}: on screen, below the menu (${JSON.stringify(spot)})`);
        };
        for (const from of ['/how-i-build/ai', '/how-i-build/ai/']) {
            await page.goto('about:blank');
            await page.goto(base + from);
            await landed(from);
        }
        for (const query of ['?src=test', '?utm_source=x&fbclid=a%20b']) for (const from of ['/how-i-build/ai', '/how-i-build/ai/']) {
            await page.goto('about:blank');
            await page.goto(base + from + query);
            await landed(from + query, query);
        }
        assert.deepEqual(await axe(page), []);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'no sideways scroll');
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `about-ai-${w}.png`) });
        await page.goto(`${base}/help/#a/ai`);
        await page.locator('.agh-links a', { hasText: 'About Allgood Academy' }).click();
        await page.waitForURL(`${base}/about/#ai`);
        await landed('Help');
        await page.goto(`${base}/how-i-build/`);
        assert.equal(await page.locator('.pinned').count(), 0, 'no AI card on the hub');
        assert.deepEqual(await axe(page), []);
        if (SHOTS) await page.screenshot({ path: join(SHOTS, `hub-${w}.png`) });
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
