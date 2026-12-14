// THE WALK TESTS SHARED BY THE FOUR AI DECISIONS LABS (AID1, AA-106, 2026-12-12).
//
// Each tests/<slug>-walk.test.mjs calls labWalkTests(). The real page plays in Chromium with
// Firebase and every outside host blocked; commits and saves are collected in the page
// (tests/helpers/ai-lab-walk.mjs). Checks, at 1366×768 and 390×844:
//   - a best run and a miss run each reach the Debrief with no console errors and no
//     sideways scroll, one commit per Case 1–5 in order, the page's labVersion, and every commit
//     reads back through Mission Control to the words clicked
//   - a no-AI run (AIF1, AA-109): wherever a no-AI option is offered it's picked, scores 3, and
//     the pick shows green like the best answer (AIF1_SHOTS=docs/pr-assets/aif1 saves the PR screenshots)
//   - Restart gives a fresh Case 1 (new deal, nothing answered)
//   - a reload keeps the deal and the answers (through restoreModuleProgress)
//   - 200% zoom (683px wide): no sideways scroll; keyboard alone answers a question; axe finds
//     no WCAG A/AA violation at Case 1 and on the finished lab
// Optional screenshots for the PR: AID1_SHOTS=docs/pr-assets/aid1 npm run test:aid-walk
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve, open, playAiLab, playCase, next, axeViolations, overflow } from './ai-lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const opts = { skip: !chromium && 'Playwright with Chromium is not installed', timeout: 240000 };
const SHOTS = process.env.AID1_SHOTS || '';

export function labWalkTests({ slug, name }) {
    const PAGE = `/jsh/ai-decisions-lab/${slug}/`;
    let srv, base, browser;
    before(async () => { if (!chromium) return; ({ srv, base } = await serve()); browser = await chromium.launch(); });
    after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

    const SIZES = [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]];
    for (const [size, viewport] of SIZES) for (const strategy of ['best', 'miss']) {
        test(`${name}, ${size}, ${strategy} run: Case 1 to the Debrief, one commit per Case, read back in the words clicked`, opts, async () => {
            const { MODULE_DATA } = await import('../../public/mission-control/module-data.js');
            const { choicesFor, stepOf } = await import('../../public/mission-control/derive.js');
            const { ctx, page, errors } = await open(browser, base, PAGE, { viewport });
            if (SHOTS && strategy === 'best') { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${slug}-case1-${size}.png` }); }
            assert.equal(await page.isVisible('#start'), false, 'no start card');
            assert.ok(await overflow(page) <= 0, 'Case 1: no sideways scroll');
            const { clicked } = await playAiLab(page, strategy);
            assert.equal(await page.isVisible('#page-6'), true, 'the Debrief is open');
            assert.ok(await overflow(page) <= 0, 'no sideways scroll at the end');
            const at = await page.evaluate(() => window.__attempts);
            assert.deepEqual(at.map((a) => a.scenarioIndex), [0, 1, 2, 3, 4], 'one commit per Case 1–5, in order');
            const LAB_VERSION = await page.evaluate(() => LAB_VERSION);
            assert.ok(at.every((a) => a.labVersion === LAB_VERSION && !a.replay));
            assert.equal(await page.evaluate(() => window.__completed), 1, 'logModuleCompletion once');
            const meta = MODULE_DATA[slug];
            const COMMIT = await page.evaluate(() => COMMIT);
            const CASE_CHOICES = await page.evaluate(() => CASE_CHOICES);
            const caseOf = await page.evaluate(() => [...document.scripts].map((s) => s.textContent).join('\n'))
                .then((src) => Object.fromEntries([...src.matchAll(/commit\("(c\w+)", [\w.]+, (\d)/g)].map((m) => [m[1], Number(m[2])])));
            for (const a of at) {
                const student = { modules: { [slug]: { attempts: { [a.scenarioIndex]: [{ ...a, timestamp: 1 }] } } } };
                const [c] = choicesFor(student, meta);
                const words = stepOf(meta, c).choices[c.choiceIndex].text;
                assert.equal(words, CASE_CHOICES[a.scenarioIndex][a.choiceIndex]);
                const q = Object.keys(caseOf).find((k) => caseOf[k] === a.scenarioIndex);
                if (q && clicked[q] !== undefined) assert.equal(a.choiceIndex, COMMIT[q][clicked[q]][0], `Case ${a.scenarioIndex + 1}: the commit is the option clicked (${q} = ${clicked[q]})`);
                for (const v of Object.values(a)) assert.ok(typeof v !== 'string' || v.length <= 120, 'meta strings stay short');
            }
            const scores = at.map((a) => a.score).filter((s) => typeof s === 'number');
            if (strategy === 'best') assert.ok(scores.every((s) => s === 3), `best run scores 3 on every graded Case (${scores})`);
            else assert.ok(scores.some((s) => s < 3), 'a miss run misses');
            const saved = await page.evaluate(() => window.__saved);
            assert.equal(typeof saved.state, 'string', 'progress is one JSON string');
            const st = JSON.parse(saved.state);
            assert.ok(st.deal && st.answers, 'it holds the deal and the answers');
            if (SHOTS && strategy === 'best') await page.screenshot({ path: `${SHOTS}/${slug}-end-${size}.png` });
            assert.deepEqual(errors, []);
            await ctx.close();
        });
    }

    for (const [size, viewport] of SIZES) {
        test(`${name}, ${size}, no-AI run: every no-AI option scores 3 and shows green like the best answer`, opts, async () => {
            const AIF1 = process.env.AIF1_SHOTS || '';
            const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: AIF1 ? 2 : 1 });
            const { page, errors } = await open(browser, base, PAGE, { ctx });
            const { clicked } = await playAiLab(page, 'noai');
            assert.equal(await page.isVisible('#page-6'), true, 'the Debrief is open');
            const { COMMIT, NEUTRAL } = await page.evaluate(() => ({ COMMIT, NEUTRAL: typeof NEUTRAL === 'undefined' ? [] : [...NEUTRAL] }));
            const at = await page.evaluate(() => window.__attempts);
            const scores = at.map((a) => a.score).filter((s) => typeof s === 'number');
            assert.ok(scores.every((s) => s === 3), `a no-AI run scores 3 on every graded Case (${scores})`);
            const noAI = Object.entries(clicked).filter(([q, v]) => COMMIT[q] && NEUTRAL.includes(v));
            if (NEUTRAL.length) assert.ok(noAI.length, 'the run picked at least one no-AI option');
            for (const [q, v] of noAI) {
                assert.equal(COMMIT[q][v][1], 3, `${q}.${v} scores 3`);
                const tag = await page.textContent(`#${q}-out .out.mine.works .tag`);
                assert.match(tag, /your pick$/, `${q}.${v}: the pick is green, like the best answer, with no "also fine"`);
                if (AIF1 && slug === 'thinking-with-ai' && (q === 'c3a' || q === 'c4b')) {
                    mkdirSync(AIF1, { recursive: true });
                    // the lab's fixed bars would sit across the shot: hidden for the capture only
                    await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => ['fixed', 'sticky'].includes(getComputedStyle(e).position)).forEach((e) => { e.dataset.shotHidden = e.style.visibility; e.style.visibility = 'hidden'; }));
                    await page.locator(q === 'c3a' ? '#page-3 .inner' : '#c4b-wrap').screenshot({ path: `${AIF1}/${slug}-${q}-${v}-${size}.png` });
                    await page.evaluate(() => document.querySelectorAll('[data-shot-hidden]').forEach((e) => { e.style.visibility = e.dataset.shotHidden; delete e.dataset.shotHidden; }));
                }
            }
            assert.ok(await overflow(page) <= 0, 'no sideways scroll at the end');
            assert.deepEqual(errors, []);
            await ctx.close();
        });
    }

    test(`${name}: Restart gives a fresh Case 1`, opts, async () => {
        const { ctx, page, errors } = await open(browser, base, PAGE);
        await playAiLab(page, 'best', { upTo: 2 });
        await page.evaluate(() => document.getElementById('restart').click());
        await page.waitForTimeout(150);
        assert.equal(await page.isHidden('#page-2'), true, 'Case 2 is closed again');
        assert.equal(await page.$$eval('#page-1 .opt[aria-pressed="true"]', (b) => b.length), 0, 'nothing answered');
        assert.equal(await page.evaluate(() => Object.keys(S).length), 0);
        const saved = await page.evaluate(() => JSON.parse(window.__saved.state));
        assert.deepEqual(saved.answers, {}, 'the save is cleared too');
        assert.deepEqual(errors, []);
        await ctx.close();
    });

    test(`${name}: a reload keeps the deal and the answers`, opts, async () => {
        const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
        const first = await open(browser, base, PAGE, { ctx });
        await playAiLab(first.page, 'miss', { upTo: 2 });
        await first.page.waitForTimeout(600); // the debounced save
        const before = await first.page.evaluate(() => ({ deal: JSON.stringify(DEAL), S: JSON.stringify(S), order: [...document.querySelectorAll('[data-q] .opt')].map((b) => b.dataset.v).join() }));
        await first.page.reload();
        await first.page.waitForSelector('#page-1 .jodi');
        await first.page.evaluate(() => window.restoreModuleProgress(window.__saved));
        await first.page.waitForSelector('#page-3:not([hidden])');
        const after = await first.page.evaluate(() => ({ deal: JSON.stringify(DEAL), S: JSON.stringify(S), order: [...document.querySelectorAll('[data-q] .opt')].map((b) => b.dataset.v).join() }));
        assert.equal(after.deal, before.deal, 'same deal');
        assert.equal(after.S, before.S, 'same answers');
        assert.equal(after.order, before.order, 'same option order on screen');
        assert.equal(await first.page.evaluate(() => window.__attempts.length), 0, 'a restore sends nothing again');
        assert.deepEqual(first.errors, []);
        await ctx.close();
    });

    test(`${name}: 200% zoom, keyboard, reduced motion and axe`, opts, async () => {
        const { ctx, page, errors } = await open(browser, base, PAGE, { viewport: { width: 683, height: 384 } });
        assert.ok(await overflow(page) <= 0, '200% zoom: no sideways scroll');
        assert.deepEqual(await axeViolations(page), [], 'axe at Case 1');
        // keyboard: focus Case 1's first option and press Enter
        const first = await page.$('#page-1 [data-q] .opt');
        await first.focus();
        const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; });
        assert.ok(ring, 'a visible focus ring');
        await page.keyboard.press('Enter');
        await page.waitForSelector('#page-1 .opt[aria-pressed="true"]');
        assert.ok(await page.$$eval('#page-1 [aria-live="polite"]', (r) => r.length) > 0, 'the reveal is announced politely');
        await playAiLab(page, 'best');
        assert.ok(await overflow(page) <= 0, '200% zoom: no sideways scroll at the end');
        assert.deepEqual(await axeViolations(page), [], 'axe on the finished lab');
        assert.equal(await page.evaluate(() => RM.matches), true, 'reduced motion is honoured');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
