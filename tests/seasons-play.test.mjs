// REASONS FOR THE SEASONS, SCREEN BY SCREEN (AA-292, RS2): the real page under the real nav, played to the end at every size it
// has to fit, by dragging, by keyboard alone and with "Move it for me". Nothing overlaps, is cut off or scrolls. No emulator.
//   npm run test:seasons-play          SUN_SHOTS=<dir> saves every screen
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve, student, navProblem } from './helpers/nav-walk.mjs';
import { SUN, PAGE, problems, play, open, events, move } from './helpers/seasons-play.mjs';
import { present, tooSmall } from './helpers/sim-play.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed', SHOTS = process.env.SUN_SHOTS || '';
// width, height, how, right the first time, in Present mode
const RUNS = [[1366, 650, 'drag'], [390, 844, 'drag'], [1000, 560, 'keys'], [1024, 768, 'auto'], [360, 740, 'keys'], [1366, 650, 'auto', true], [390, 844, 'auto', true], [1000, 560, 'drag', true], [1920, 1080, 'auto', false, true], [1366, 768, 'drag', true, true]];

describe('the whole lesson', { skip, concurrency: 4 }, () => {
    let srv, base, browser;
    before(async () => { ({ srv, base } = await serve()); browser = await chromium.launch(); if (SHOTS) mkdirSync(SHOTS, { recursive: true }); });
    after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

    for (const [width, height, how, right, big] of RUNS) test(`${width}x${height}, ${how}${right ? ', right first time' : ''}${big ? ', Present mode' : ''}`, { timeout: 180000 }, async () => {
        const { ctx, page } = await student(browser, base, { width, height }), bad = [], errors = []; let n = 0;
        page.on('pageerror', (e) => errors.push(String(e)));
        await open(page, base); if (big) await present(page);
        await play(page, { how, right, look: async (p, name) => {
            for (const x of await problems(p)) bad.push(`${name}: ${x}`);
            if (!big) { const x = await navProblem(p); if (x) bad.push(`${name}: ${x}`); }
            else for (const x of await tooSmall(p, width > 1800 ? 23.5 : 16)) bad.push(`${name}: ${x}`);
            if (SHOTS) await p.screenshot({ path: `${SHOTS}/${width}x${height}-${how}${right ? '-right' : ''}${big ? '-present' : ''}-${String(++n).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.png` });
        } });
        assert.deepEqual(bad, []); assert.deepEqual(errors, []);
        const rows = (await page.locator('#rows li').allInnerTexts()).map((r) => r.replace(/\s+/g, ' '));
        assert.deepEqual(rows, [
            `When Earth is closest to the Sun Your first try ${right ? 'In January' : 'In July'} What it was Early January`,
            `How much Singapore’s day changes Your first try ${right ? 'A few minutes' : 'About 6 hours'} What it was About ${Math.round((SUN.sky(1.35, 172, 23.4).hours - SUN.sky(1.35, 355, 23.4).hours) * 60)} minutes`,
            `Buenos Aires in July Your first try ${right ? 'Short days, low Sun' : 'Long days, high Sun'} What it was Short days, low Sun`]);
        if (big) assert.deepEqual((await events(page)).map((e) => [e.ev, e.meta]), [['present_mode', { on: true }]], 'Present mode sends that it is on, and nothing the class did');
        await ctx.close();
    });

    test('what is sent: item ids and numbers, never a word, and first tries once', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base); await page.evaluate(() => settled());   // no Firebase here: the record is "read"
        await play(page, { how: 'auto' }); await page.click('#again'); await play(page, { how: 'auto', right: true, from: 'trade' });
        const evs = await events(page), of = (n, item) => evs.filter((e) => e.ev === n && (!item || e.meta.item === item)).map((e) => e.meta), base0 = { sim: 'seasons', v: '2.0' };
        assert.deepEqual(of('sim_start'), [{ ...base0, mode: 'solo' }]);
        assert.deepEqual(of('sim_predict', 'closest'), [{ ...base0, item: 'closest', prediction: 'july', match: 0, try: 1, firstTry: true }, { ...base0, item: 'closest', prediction: 'jan', match: 1, try: 1, firstTry: false }]);
        assert.deepEqual(of('sim_check', 'singapore').map((m) => [m.pick, m.match, m.firstTry]), [['hours6', 0, true], ['mins', 1, false]]);
        assert.deepEqual(of('sim_check', 'buenos-aires').map((m) => [m.pick, m.match, m.firstTry, m.paired_item, m.first_try_match]), [['long', 0, true, 'closest', 0], ['short', 1, false, 'closest', 1]]);
        assert.deepEqual(of('sim_run').map((m) => [m.item, m.try, m.setting]), [['trade', 1, undefined], ['tilt', 1, 0], ['tilt', 2, 34], ['trade', 1, undefined], ['tilt', 1, 0], ['tilt', 2, 34]]);
        assert.equal(evs.filter((e) => e.ev === 'complete').length, 1);
        assert.deepEqual(of('sim_finish').map((m) => m.rounds), [5, 5]);
        for (const e of evs) for (const [k, v] of Object.entries(e.meta)) assert.ok(typeof v !== 'string' || /^[a-z0-9.-]+$/.test(v), `${e.ev}.${k}: ${v}`);
        await ctx.close();
    });

    // A record from the first version, one from this one, and rubbish.
    test('saved progress: an old finished record stays finished, and a part opens only with what came before it', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base);
        const read = (d) => page.evaluate((x) => readRecord(x), d), state = (s) => ({ v: '2.0', state: JSON.stringify(s) });
        assert.deepEqual(await read(null), { part: 1, did: {}, first: {}, done: false });
        for (const old of [{ completed: true }, { completed: true, step: 6, state: '{"screen":5}' }, { v: '1.2', completed: true, state: 'not json' }]) assert.deepEqual(await read(old), { part: 1, did: {}, first: {}, done: true });
        assert.deepEqual(await read({ step: 3, stepsTotal: 6, state: '{"screen":3}' }), { part: 1, did: {}, first: {}, done: false });
        assert.deepEqual(await read(state({ part: 4, did: { closest: 'jan' }, first: { closest: [1, 5] } })), { part: 4, did: { closest: 'jan' }, first: { closest: [1, 5] }, done: false });
        assert.equal((await read(state({ part: 4, did: { closest: '<b>' }, first: {} }))).part, 2);
        await ctx.close();
    });

    test('nothing moves by itself for long, and with reduced motion not at all', async () => {
        const at = (page) => page.evaluate(() => window.__sun.view.f), size = { width: 1366, height: 650 };
        const calm = await student(browser, base, size); await open(calm.page, base); assert.equal(await at(calm.page), undefined); assert.equal(await calm.page.evaluate(() => window.__sun.busy), false); await calm.ctx.close();
        const ctx = await browser.newContext({ viewport: size }); await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
        const page = await ctx.newPage(); await open(page, base); assert.equal(await page.evaluate(() => window.__sun.busy), true);
        await page.waitForFunction(() => !window.__sun.busy, null, { timeout: 8000 }); assert.equal(await at(page), 1);
        await page.click('#start'); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#grab span')).animationIterationCount), '3');
        await move(page, 'auto'); await ctx.close();
    });

    test('nothing to type, no sound, and the first version is gone', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await page.goto(`${base}${PAGE}`);
        assert.equal(await page.locator('main :is(textarea, input:not([type=range]), [contenteditable])').count(), 0);
        assert.equal(await page.locator('.lr-sound, .lr-jump').count(), 0);
        assert.doesNotMatch(await page.content(), /orrery|copper|v1\.2|rs_/i);
        await ctx.close();
    });
});
