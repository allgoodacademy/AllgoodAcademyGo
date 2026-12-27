// EVERY CONVERSATION IN TALKING THROUGH CONFLICT (AA-255, TC1): the real page under the real nav, every line there is, at a
// laptop, a short laptop and a phone, and in Present mode. Nothing scrolls, is cut off or covers a face. No emulator.
//   npm run test:talking-play          TALK_SHOTS=<dir> saves one play of each level
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve, student, navProblem } from './helpers/nav-walk.mjs';
import { LEVELS, SLUGS, paths, problems, play, open, events } from './helpers/talking-play.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed', SHOTS = process.env.TALK_SHOTS || '';
// Hundreds of conversations: the press goes straight to the button (the keyboard and link tests press like a person).
const tap = (page) => (s) => page.evaluate((x) => document.querySelector(x).click(), s);
const SIZES = [[1366, 650], [1366, 768], [1000, 560], [390, 844], [1366, 650, 'present'], [1366, 768, 'present']];

describe('every conversation', { skip, concurrency: 4 }, () => {
    let srv, base, browser;
    before(async () => { ({ srv, base } = await serve()); browser = await chromium.launch(); if (SHOTS) mkdirSync(SHOTS, { recursive: true }); });
    after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

    for (const [width, height, present] of SIZES) test(`all of them finish at ${width}x${height}${present ? ' in Present mode' : ''}`, { timeout: 600000 }, async () => {
        const { ctx, page } = await student(browser, base, { width, height }), bad = new Set(), errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        await open(page, base);
        if (present) await page.evaluate(() => { document.body.classList.add('present'); document.querySelectorAll('[data-present]').forEach((b) => { b.hidden = false; b.textContent = 'Exit present'; }); });
        let plays = 0;
        for (const [lv, L] of LEVELS.entries()) for (const q of paths(L).flatMap((p) => (L.vars && !present ? [p, p, p] : [p]))) {
            let n = 0;
            await play(page, lv, { script: q, press: tap(page), pick: (h, ids) => ids[Math.floor(Math.random() * ids.length)], look: async (p, k, h) => {
                for (const x of await problems(p)) bad.add(`level ${lv + 1}, ${k} "${h}": ${x}`);
                if (!present && (k === 'home' || k === 'wrap')) { const x = await navProblem(p); if (x) bad.add(`level ${lv + 1}: ${x}`); }
                if (SHOTS && plays === LEVELS.slice(0, lv).reduce((a, l) => a + paths(l).length * (l.vars && !present ? 3 : 1), 0)) await p.screenshot({ path: `${SHOTS}/${width}x${height}${present ? 'P' : ''}-L${lv + 1}-${String(n++).padStart(2, '0')}.png` });
            } });
            plays++; await page.click('#lev');
        }
        assert.deepEqual([...bad], []); assert.deepEqual(errors, []); assert.ok(plays >= LEVELS.reduce((a, l) => a + paths(l).length, 0));
        await ctx.close();
    });

    test('a level link opens that level; Levels goes back; nothing moves until a tap', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        for (const [i, s] of SLUGS.entries()) { await open(page, base, s); assert.equal(await page.textContent('#setup'), LEVELS[i].setup); }
        const was = await page.textContent('#app'); await page.waitForTimeout(3000); assert.equal(await page.textContent('#app'), was);
        await page.click('#lev'); assert.equal(await page.locator('.lv button').count(), 5);
        assert.equal(await page.evaluate(() => document.activeElement.dataset.i), '0', 'the keyboard is on the levels');
        await open(page, base, 'nonsense'); assert.ok(await page.isVisible('#home'), 'an unknown level shows the levels');
        await ctx.close();
    });

    test('"Try a different line here" goes back to that line and is sent, as ids only', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base); await play(page, 3, { script: [2, 1, 0, 0, 0, 0], retry: true });
        const evs = await events(page), re = evs.filter((e) => e.ev === 'sim_retry');
        assert.equal(re.length, 1); assert.deepEqual(re[0].meta, { sim: 'talking-through-conflict', v: '1', item: 'start-hi', choice: 2, try: 1, level: 4 });
        assert.ok(evs.some((e) => e.ev === 'sim_run' && e.meta.try === 2), 'the second time through is counted as one');
        const words = LEVELS.flatMap((L) => Object.values(L.n).flatMap((n) => [n.m, ...(n.r || []).map((r) => r[0])])).filter((w) => w.length > 6), sent = JSON.stringify(evs);
        assert.deepEqual(words.filter((w) => sent.includes(w)), [], 'never a word a student saw');
        await ctx.close();
    });

    test('the whole lesson by keyboard, with the focus on each new question', { timeout: 120000 }, async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base);
        const press = async (s) => { await page.focus(s); assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none', `no focus ring on ${s}`); await page.keyboard.press('Enter'); };
        for (let lv = 0; lv < 5; lv++) {
            await play(page, lv, { press, retry: true, from: lv ? 'next' : 'home', look: async (p, k, h) => { if (k !== 'home' && k !== 'source') assert.equal(await p.evaluate(() => document.activeElement.textContent), k === 'back' ? 'Look back' : h, `focus after ${h}`); } });
            await press('#go');
        }
        assert.ok(await page.isVisible('#home')); await ctx.close();
    });

    test('at 200% zoom every button can still be reached', async () => {
        const { ctx, page } = await student(browser, base, { width: 683, height: 384 });   // a 1366x768 laptop at 200%
        await open(page, base);
        for (let lv = 0; lv < 5; lv++) { await play(page, lv, { look: async (p) => {
            const lost = await p.evaluate(() => [...document.querySelectorAll('#app button')].filter((b) => b.offsetParent).filter((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(20, r.height / 2)); return !(t && (b === t || b.contains(t))) || r.right > innerWidth + 1; }).map((b) => b.textContent));
            assert.deepEqual(lost, []);
        } }); await page.click('#lev'); }
        await ctx.close();
    });
});
