// AI Decisions Lab Pack hub (AID1, AA-106): /jsh/ai-decisions-lab/ in a real browser.
// The four lab cards come from the registry (pack "ai-decisions"), in order, each linking its
// lab; the Challenge band launches the Challenge; no sideways scroll at 1366, 390 and 200%
// zoom; axe finds no WCAG A/AA violation. AID1_SHOTS=docs/pr-assets/aid1 saves the screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { serve, axeViolations, overflow } from './helpers/ai-lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const opts = { skip: !chromium && 'Playwright with Chromium is not installed', timeout: 120000 };
const SHOTS = process.env.AID1_SHOTS || '';
const REG = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;
const LABS = REG.filter((m) => m.pack === 'ai-decisions' && m.type === 'lab');
let srv, base, browser;
before(async () => { if (!chromium) return; ({ srv, base } = await serve()); browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

for (const [size, viewport] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }], ['zoom200', { width: 683, height: 384 }]]) {
    test(`hub, ${size}: cards from the registry, no sideways scroll, axe-clean`, opts, async () => {
        const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce' });
        await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
        await page.goto(base + '/jsh/ai-decisions-lab/');
        await page.waitForFunction((n) => document.querySelectorAll('a[href^="/jsh/ai-decisions-lab/"][href$="/"]').length >= n, LABS.length);
        const hrefs = await page.$$eval('main a[href^="/jsh/ai-decisions-lab/"]', (a) => [...new Set(a.map((x) => x.getAttribute('href')))]);
        for (const l of LABS) assert.ok(hrefs.includes(l.url), `a card links ${l.url}`);
        const text = await page.textContent('main');
        for (const l of LABS) assert.ok(text.includes(l.hub.cardBlurb), `${l.id}: the card says its registry blurb`);
        assert.ok(!/grade|Grades/i.test(text), 'no grade level on the student-facing hub');
        assert.ok(await page.$('[onclick*="/educational-games/ai-decisions/"], a[href="/educational-games/ai-decisions/"]'), 'the Challenge is launched from the hub');
        assert.ok(await overflow(page) <= 0, 'no sideways scroll');
        assert.deepEqual(await axeViolations(page), []);
        if (SHOTS && size !== 'zoom200') { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/hub-${size}.png`, fullPage: true }); }
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
