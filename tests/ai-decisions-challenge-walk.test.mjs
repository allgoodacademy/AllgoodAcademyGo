// AI Decisions Challenge, "Your Week" (AID1, AA-106): the walk in a real browser.
//
// Firebase and every outside host are blocked; the page's own logScenarioAttempt /
// logFinalScoreToFirestore / saveChallengeProgress and Telemetry are stubbed to collect what
// they would send (tests/helpers/ai-lab-walk.mjs). Checks:
//   - a 72/72 run and a fail run at 1366×768 and 390×844: all 24 moments, one `choice` per
//     scenario (1-based scenarioIndex, canonical choiceIndex), one `module_complete`, no
//     console errors, no sideways scroll; the badge shows only at 64 or more
//   - the line: 64 passes (badge), 63 does not
//   - Play another week gives a fresh Monday; a reload keeps the deal and the answers
//   - 200% zoom, keyboard (A/B/C and Enter) and axe on the intro, a moment and the final
// Run: npm run test:aid-walk   (AID1_SHOTS=docs/pr-assets/aid1 saves the PR screenshots)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve, open, axeViolations, overflow } from './helpers/ai-lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const opts = { skip: !chromium && 'Playwright with Chromium is not installed', timeout: 240000 };
const PAGE = '/educational-games/ai-decisions/';
const SHOTS = process.env.AID1_SHOTS || '';
let srv, base, browser;
before(async () => { if (!chromium) return; ({ srv, base } = await serve()); browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// Answers moments from `from` (0-based) to `to` (exclusive). pickScore(i, SC) → the score to
// pick at scenario i (3, 1 or 0; the nearest available if that score is not offered).
async function play(page, pickScore, { from = 0, to = 24 } = {}) {
    for (let i = from; i < to; i++) {
        for (let guard = 0; guard < 10; guard++) {
            if (await page.isVisible('.ch')) break;
            for (const id of ['#start', '#toMoment', '#toDay']) if (await page.isVisible(id)) { await page.click(id); break; }
            await page.waitForTimeout(40);
        }
        await page.waitForSelector('.ch');
        const k = await page.evaluate(([ii, want]) => {
            const s = SC[G.i], keys = [...document.querySelectorAll('.ch')].map((b) => +b.dataset.k);
            const by = keys.map((x) => [x, s.opts[x].s]).sort((a, b) => Math.abs(a[1] - want) - Math.abs(b[1] - want));
            return by[0][0];
        }, [i, pickScore(i)]);
        // The pointer is parked first: a .ch under it lifts 1px on :hover, and at its very edge
        // that lift moves it out from under the pointer and back (Playwright: "not stable").
        await page.mouse.move(1, 1);
        await page.click(`.ch[data-k="${k}"]`);
        await page.waitForSelector('#next');
        if (i < to - 1 || to === 24) await page.click('#next');
    }
    if (to === 24) { await page.waitForSelector('#toDay'); await page.click('#toDay'); await page.waitForSelector('.final-score'); }
}
const results = (page) => page.evaluate(() => ({
    // What the page hands logScenarioAttempt (the head turns it into Telemetry.choice and a
    // scenario_attempts row; that mapping is checked in tests/ai-decisions-challenge.test.mjs).
    choices: window.__attempts,
    complete: window.__events.filter((e) => e.event === 'module_complete').map((e) => e.meta),
    attempts: window.__attempts,
}));

for (const [size, viewport] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
    for (const [run, want] of [['pass (72/72)', () => 3], ['fail', () => 0]]) {
        test(`${size}, ${run} run: 24 moments, one choice each, the badge only at 64+`, opts, async () => {
            const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
            const { choicesFor, stepOf } = await import('../public/mission-control/derive.js');
            const { ctx, page, errors } = await open(browser, base, PAGE, { viewport });
            await page.waitForSelector('#start');
            assert.ok(await overflow(page) <= 0, 'intro: no sideways scroll');
            if (SHOTS && want() === 3) { mkdirSync(SHOTS, { recursive: true }); await page.click('#start'); await page.click('#toMoment'); await page.waitForSelector('.ch'); await page.screenshot({ path: `${SHOTS}/ai-decisions-challenge-case1-${size}.png` }); }
            await play(page, want);
            const total = await page.evaluate(() => Object.values(G.pts).reduce((a, b) => a + b, 0));
            const badge = await page.isVisible('.badge2');
            if (want() === 3) { assert.equal(total, 72); assert.equal(badge, true, 'badge at 72'); }
            else { assert.ok(total < 64, `fail run scored ${total}`); assert.equal(badge, false, 'no badge under 64'); }
            assert.ok(await overflow(page) <= 0, 'final: no sideways scroll');
            const r = await results(page);
            assert.equal(r.choices.length, 24, 'one choice per scenario');
            assert.deepEqual(r.choices.map((c) => c.scenarioIndex), Array.from({ length: 24 }, (_, i) => i + 1), '1-based, in order');
            const SC = await page.evaluate(() => SC);
            const picks = await page.evaluate(() => G.picks.map((p) => p.k));
            r.choices.forEach((c, i) => {
                assert.equal(c.choiceIndex, picks[i], 'the canonical option clicked');
                assert.equal(c.scenarioId, SC[i].id);
                assert.equal(c.category, SC[i].cat);
                assert.equal(c.score, SC[i].opts[picks[i]].s);
                assert.equal(c.noAI, !!SC[i].opts[picks[i]].n);
                assert.equal(c.labVersion, 2);
                const [cc] = choicesFor({ modules: { aic: { attempts: { [i]: [{ choiceIndex: c.choiceIndex, score: c.score, labVersion: c.labVersion, timestamp: 1 }] } } } }, MODULE_DATA.aic);
                assert.equal(stepOf(MODULE_DATA.aic, cc).choices[cc.choiceIndex].text, SC[i].opts[picks[i]].t, 'reads back to the words clicked');
            });
            assert.equal(r.complete.length, 1, 'one module_complete');
            const done = r.complete[0];
            assert.equal(done.finalScore, total);
            assert.equal(done.maxScore, 72);
            assert.equal(done.pass, total >= 64);
            assert.deepEqual(Object.keys(done.counts).sort(), ['checking', 'connection', 'impact', 'thinking']);
            assert.equal(typeof done.bestStreak, 'number');
            if (want() === 3) assert.equal(done.bestStreak, 24, 'a perfect week is a 24-moment streak');
            const saved = await page.evaluate(() => window.__saved);
            assert.equal(typeof saved.state, 'string', 'progress is one JSON string');
            assert.equal(saved.completed, true);
            if (SHOTS && want() === 3) await page.screenshot({ path: `${SHOTS}/ai-decisions-challenge-end-${size}.png`, fullPage: false });
            assert.deepEqual(errors, []);
            await ctx.close();
        });
    }
}

// AIF1 (AA-109): a week that skips AI wherever it can still passes at 72/72, and every no-AI
// pick shows green "Strong call", the same as any full-credit pick.
for (const [size, viewport] of [['desktop', { width: 1366, height: 768 }], ['phone', { width: 390, height: 844 }]]) {
    test(`${size}, no-AI run: every no-AI option where one exists, 72/72, each green "Strong call"`, opts, async () => {
        const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', deviceScaleFactor: process.env.AIF1_SHOTS ? 2 : 1 });
        const { page, errors } = await open(browser, base, PAGE, { ctx });
        await page.waitForSelector('#start');
        let shown = 0;
        for (let i = 0; i < 24; i++) {
            for (let guard = 0; guard < 10; guard++) {
                if (await page.isVisible('.ch')) break;
                for (const id of ['#start', '#toMoment', '#toDay']) if (await page.isVisible(id)) { await page.click(id); break; }
                await page.waitForTimeout(40);
            }
            await page.waitForSelector('.ch');
            const [k, n] = await page.evaluate(() => { const s = SC[G.i]; const nk = s.opts.findIndex((o) => o.n); return nk >= 0 ? [nk, true] : [s.opts.findIndex((o) => o.s === 3), false]; });
            await page.mouse.move(1, 1);
            await page.click(`.ch[data-k="${k}"]`);
            await page.waitForSelector('#next');
            if (n) {
                assert.equal((await page.textContent('#res .vrow')).replace(/\s+/g, ' ').trim(), `Strong call+3 ${await page.evaluate(() => CATS[SC[G.i].cat].name)}`, `moment ${i + 1}: "Strong call", +3`);
                assert.equal(await page.textContent('.ch[aria-pressed="true"] .tg'), 'Strong call');
                assert.ok(await page.evaluate(() => document.querySelector('.ch[aria-pressed="true"]').classList.contains('best')), 'the no-AI pick is green');
                shown++;
                if (process.env.AIF1_SHOTS && await page.evaluate(() => SC[G.i].id === 'T1')) { mkdirSync(process.env.AIF1_SHOTS, { recursive: true }); await page.locator('#stage').screenshot({ path: `${process.env.AIF1_SHOTS}/ai-decisions-challenge-T1-noai-${size}.png` }); }
            }
            await page.click('#next');
        }
        await page.waitForSelector('#toDay'); await page.click('#toDay'); await page.waitForSelector('.final-score');
        assert.equal(shown, 9, 'nine moments offer a no-AI path (T1, T2, T3, T4, T6, C5, I4, I6, C6)');
        assert.equal(await page.evaluate(() => Object.values(G.pts).reduce((a, b) => a + b, 0)), 72);
        assert.equal(await page.isVisible('.badge2'), true);
        const at = await page.evaluate(() => window.__attempts);
        assert.equal(at.filter((a) => a.noAI).length, 9);
        assert.ok(at.every((a) => a.score === 3));
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('the pass line: 64 earns the badge, 63 does not', opts, async () => {
    for (const [target, badge] of [[64, true], [63, false]]) {
        const { ctx, page, errors } = await open(browser, base, PAGE);
        await page.waitForSelector('#start');
        // Full marks except a few scenarios: each 1-point pick costs 2, each 0 costs 3.
        const plan = await page.evaluate((t) => {
            let lose = 72 - t; const want = Array(24).fill(3);
            for (let i = 0; i < 24 && lose > 0; i++) {
                const ss = SC[i].opts.map((o) => o.s);
                if (lose % 2 === 1 && lose >= 3 && ss.includes(0)) { want[i] = 0; lose -= 3; }
                else if (lose >= 2 && ss.includes(1)) { want[i] = 1; lose -= 2; }
            }
            return lose === 0 ? want : null;
        }, target);
        assert.ok(plan, `a run that scores ${target}`);
        await play(page, (i) => plan[i]);
        const total = await page.evaluate(() => Object.values(G.pts).reduce((a, b) => a + b, 0));
        assert.equal(total, target);
        assert.equal(await page.isVisible('.badge2'), badge, `${target}: badge ${badge ? 'shown' : 'not shown'}`);
        const done = (await results(page)).complete[0];
        assert.equal(done.pass, badge);
        assert.deepEqual(errors, []);
        await ctx.close();
    }
});

test('Play another week gives a fresh Monday; a reload keeps the deal and the answers', opts, async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
    const { page, errors } = await open(browser, base, PAGE, { ctx });
    await page.waitForSelector('#start');
    await play(page, () => 1, { from: 0, to: 5 });
    const before = await page.evaluate(() => ({ deal: JSON.stringify(G.deal), picks: JSON.stringify(G.picks), i: G.i, pts: JSON.stringify(G.pts) }));
    await page.reload();
    await page.waitForSelector('#start');
    await page.evaluate(() => window.restoreModuleProgress(window.__saved));
    await page.waitForSelector('.ch, #toMoment');
    const after = await page.evaluate(() => ({ deal: JSON.stringify(G.deal), picks: JSON.stringify(G.picks), i: G.i, pts: JSON.stringify(G.pts) }));
    assert.deepEqual(after, before, 'same deal, answers, place and points');
    assert.equal(await page.evaluate(() => window.__attempts.length), 0, 'a restore sends nothing again');
    // finish the week, then Play another week
    await play(page, () => 3, { from: 5, to: 24 });
    const oldDeal = await page.evaluate(() => JSON.stringify(G.deal));
    await page.click('#again');
    await page.waitForSelector('#start');
    assert.equal(await page.evaluate(() => G.picks.filter(Boolean).length), 0, 'nothing answered');
    assert.notEqual(await page.evaluate(() => JSON.stringify(G.deal)), oldDeal, 'a new deal');
    assert.equal(await page.evaluate(() => Object.values(G.pts).reduce((a, b) => a + b, 0)), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('200% zoom, keyboard and axe: intro, a moment, the final screen', opts, async () => {
    const { ctx, page, errors } = await open(browser, base, PAGE, { viewport: { width: 683, height: 384 } });
    await page.waitForSelector('#start');
    assert.ok(await overflow(page) <= 0);
    assert.deepEqual(await axeViolations(page), [], 'axe on the intro');
    await page.focus('#start');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#toMoment');
    await page.focus('#toMoment');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.ch');
    assert.deepEqual(await axeViolations(page), [], 'axe on a moment');
    await page.keyboard.press('b');
    await page.waitForSelector('#res .result');
    assert.ok(await page.$$eval('#res[aria-live="polite"], #live', (r) => r.length) > 0, 'the result is announced');
    assert.ok(await overflow(page) <= 0);
    await page.click('#next');
    await play(page, () => 3, { from: 1, to: 24 });
    assert.ok(await overflow(page) <= 0, 'final: no sideways scroll at 200%');
    assert.deepEqual(await axeViolations(page), [], 'axe on the final screen');
    assert.deepEqual(errors, []);
    await ctx.close();
});
