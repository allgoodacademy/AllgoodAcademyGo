// THE SNOWBALL, SCREEN BY SCREEN (AA-291, SB2): the real page under the real nav, played to the end at every size it has to fit,
// by dragging, by keyboard alone and with "Move it for me". Nothing overlaps, is cut off or scrolls. No emulator.
//   npm run test:snowball-play          SNOW_SHOTS=<dir> saves every screen
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve, student, navProblem } from './helpers/nav-walk.mjs';
import { SNOW, PAGE, problems, play, open, events, move } from './helpers/snowball-play.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed', SHOTS = process.env.SNOW_SHOTS || '';
const present = (page) => page.evaluate(() => { TEACHER = { uid: 'walk' }; setPresent(true); });   // shell.js: what the row's button does for a teacher
// width, height, how, right the first time, in Present mode
const RUNS = [[1366, 650, 'drag'], [390, 844, 'drag'], [1000, 560, 'keys'], [1024, 768, 'auto'], [360, 740, 'keys'], [1366, 650, 'auto', true], [390, 844, 'auto', true], [1920, 1080, 'auto', false, true], [1366, 768, 'drag', true, true]];

describe('the whole lesson', { skip, concurrency: 4 }, () => {
    let srv, base, browser;
    before(async () => { ({ srv, base } = await serve()); browser = await chromium.launch(); if (SHOTS) mkdirSync(SHOTS, { recursive: true }); });
    after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });


    // The cover with the site's font not in yet, and with a wider one: the words take more lines, and the ball stays below them.
    for (const [width, height] of [[360, 740], [360, 640], [390, 844]]) test(`the cover clears its words in any font (${width}x${height})`, { timeout: 60000 }, async () => {
        const { ctx, page } = await student(browser, base, { width, height }, { reducedMotion: 'reduce' });
        await open(page, base); assert.deepEqual(await problems(page), []);
        await page.addStyleTag({ content: '#cover p{letter-spacing:.6px}' }); await page.waitForTimeout(200);
        assert.deepEqual(await problems(page), []); await ctx.close();
    });

    for (const [width, height, how, right, big] of RUNS) test(`${width}x${height}, ${how}${right ? ', right first time' : ''}${big ? ', Present mode' : ''}`, { timeout: 180000 }, async () => {
        const { ctx, page } = await student(browser, base, { width, height }), bad = [], errors = []; let n = 0;
        page.on('pageerror', (e) => errors.push(String(e)));
        await open(page, base); if (big) await present(page);
        await play(page, { how, right, look: async (p, name) => {
            for (const x of await problems(p)) bad.push(`${name}: ${x}`);
            if (!big) { const x = await navProblem(p); if (x) bad.push(`${name}: ${x}`); }
            else for (const t of await p.evaluate(() => [...window.__snow.words.map((t) => [t.s, t.px]), ...[...document.querySelectorAll('#stage *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((x) => x.nodeType === 3 && x.data.trim())).map((e) => [e.textContent.slice(0, 40), parseFloat(getComputedStyle(e).fontSize)])])) if (t[1] < (width > 1800 ? 23.5 : 16)) bad.push(`${name}: "${t[0]}" is ${t[1]}px`);
            if (SHOTS) await p.screenshot({ path: `${SHOTS}/${width}x${height}-${how}${right ? '-right' : ''}${big ? '-present' : ''}-${String(++n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.png` });
            if (await p.isVisible('#ex')) { await p.click('#ex'); for (const x of await problems(p)) bad.push(`${name}, Why 6% open: ${x}`); await p.keyboard.press('Escape'); assert.ok(!(await p.isVisible('#note'))); }
        } });
        assert.deepEqual(bad, []); assert.deepEqual(errors, []);
        const rows = await page.locator('#rows li').allInnerTexts();
        assert.equal(rows.length, 4); assert.ok(rows[0].includes(SNOW.money(right ? 6200 : 3200)) && rows[0].includes(SNOW.money(SNOW.at60)));
        assert.match(rows[3], right ? /\$160: 24 months[\s\S]*\$160: 24 months/ : /\$120: \d\d months[\s\S]*\$160: 24 months/);
        const evs = await events(page);
        if (big) assert.deepEqual(evs.map((e) => [e.ev, e.meta]), [['present_mode', { on: true }]], 'Present mode sends that it is on, and nothing the class did');
        await ctx.close();
    });

    test('what is sent: item ids and numbers, never a word, and first tries once', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base); await page.evaluate(() => settled());   // no Firebase here: the record is "read"
        await play(page, { how: 'auto' }); await page.click('#again'); await play(page, { how: 'auto', right: true, from: 'grow' });
        const evs = await events(page), of = (n, item) => evs.filter((e) => e.ev === n && (!item || e.meta.item === item)).map((e) => e.meta), base0 = { sim: 'snowball', v: '2.1' };
        assert.deepEqual(of('sim_start'), [{ ...base0, mode: 'solo' }]);
        assert.deepEqual(of('sim_predict', 'grow-curve'), [{ ...base0, item: 'grow-curve', prediction: 3200, match: 0, try: 1, firstTry: true }, { ...base0, item: 'grow-curve', prediction: 6200, match: 1, try: 1, firstTry: false }]);
        assert.deepEqual(of('sim_predict', 'early-or-more-30').map((m) => [m.prediction, m.match, m.firstTry]), [[1800, 0, true], [3300, 1, false]]);
        assert.deepEqual(of('sim_check', 'debt-payment').map((m) => [m.pick, m.match, m.firstTry]), [[120, 0, true], [160, 1, false]]);
        assert.ok(of('sim_predict', 'early-or-more').every((m) => !('firstTry' in m)), 'the race from 40 is practice');
        assert.equal(of('sim_retry_result', 'early-or-more').length, 1); assert.equal(evs.filter((e) => e.ev === 'complete').length, 1);
        assert.deepEqual(of('sim_finish').map((m) => m.rounds), [5, 5]);
        for (const e of evs) for (const [k, v] of Object.entries(e.meta)) assert.ok(typeof v !== 'string' || /^[a-z0-9.-]+$/.test(v), `${e.ev}.${k}: ${v}`);
        await ctx.close();
    });

    test('nothing moves by itself for long, and with reduced motion not at all', async () => {
        const at = (page) => page.evaluate(() => window.__snow.view.f), size = { width: 1366, height: 650 };
        const calm = await student(browser, base, size); await open(calm.page, base); assert.equal(await at(calm.page), undefined); assert.equal(await calm.page.evaluate(() => window.__snow.busy), false); await calm.ctx.close();
        const ctx = await browser.newContext({ viewport: size }); await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
        const page = await ctx.newPage(); await open(page, base); assert.equal(await page.evaluate(() => window.__snow.busy), true);
        await page.waitForFunction(() => !window.__snow.busy, null, { timeout: 5000 }); assert.equal(await at(page), 1);
        await page.click('#start'); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#grab span')).animationIterationCount), '3');
        await move(page, 'auto'); await ctx.close();
    });

    test('nothing to type, no sound, and the first version is gone', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await page.goto(`${base}${PAGE}`);
        assert.equal(await page.locator('main :is(textarea, input:not([type=range]), [contenteditable])').count(), 0);
        assert.equal(await page.locator('.lr-sound, .lr-jump').count(), 0);
        assert.doesNotMatch(await page.content(), /lodge|Maya|bumpy|sb_/i);
        await ctx.close();
    });
});
