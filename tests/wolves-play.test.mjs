// WOLVES & DEER, SCREEN BY SCREEN (AA-293, WD2): the real page under the real nav, played to the end at every size it has to
// fit, by dragging, by keyboard alone and with "Move it for me". Nothing overlaps, is cut off or scrolls. No emulator.
//   npm run test:wolves-play          WOLF_SHOTS=<dir> saves every screen
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve, student, navProblem } from './helpers/nav-walk.mjs';
import { PAGE, problems, play, open, events, move } from './helpers/wolves-play.mjs';
import { present, tooSmall } from './helpers/sim-play.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed', SHOTS = process.env.WOLF_SHOTS || '';
// width, height, how, right the first time, in Present mode
const RUNS = [[1366, 650, 'drag'], [390, 844, 'drag'], [1000, 560, 'keys'], [1024, 768, 'auto'], [360, 740, 'keys'], [1366, 650, 'auto', true], [390, 844, 'auto', true], [1000, 560, 'drag', true], [360, 740, 'drag', true], [1024, 768, 'drag', true], [1920, 1080, 'auto', false, true], [1366, 768, 'drag', true, true]];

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
            `Deer with no wolves Your first try ${right ? 'Go up, then crash' : 'Keep going up'} What happened Up, then a crash`,
            `What 10 wolves do Your first try ${right ? 'Ups and downs' : 'Eat every deer'} What happened Ups and downs`,
            `Running the valley Your first try ${right ? 'All 30 winters' : 'Made it to winter 3'} What happened All 30 winters`,
            `Isle Royale by 2026 Your first try ${right ? 'More wolves, fewer moose' : 'About the same'} What happened More wolves, fewer moose`]);
        if (big) assert.deepEqual((await events(page)).map((e) => [e.ev, e.meta]), [['present_mode', { on: true }]], 'Present mode sends that it is on, and nothing the class did');
        await ctx.close();
    });

    test('what is sent: item ids and numbers, never a word, and first tries once', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base); await page.evaluate(() => settled());   // no Firebase here: the record is "read"
        await play(page, { how: 'auto' }); await page.click('#again'); await play(page, { how: 'auto', right: true, from: 'gone' });
        const evs = await events(page), of = (n, item) => evs.filter((e) => e.ev === n && (!item || e.meta.item === item)).map((e) => e.meta), base0 = { sim: 'wolves', v: '2.0' };
        assert.deepEqual(of('sim_start'), [{ ...base0, mode: 'solo' }]);
        assert.deepEqual(of('sim_predict', 'no-wolves'), [{ ...base0, item: 'no-wolves', prediction: 'up', match: 0, try: 1, firstTry: true }, { ...base0, item: 'no-wolves', prediction: 'crash', match: 1, try: 1, firstTry: false }]);
        assert.deepEqual(of('sim_predict', 'wolves-back'), [{ ...base0, item: 'wolves-back', prediction: 'wipe', match: 0, try: 1 }, { ...base0, item: 'wolves-back', prediction: 'waves', match: 1, try: 1 }], 'practice: no first try');
        assert.deepEqual(of('sim_check', 'isle-royale').map((m) => [m.pick, m.match, m.firstTry, m.paired_item, m.first_try_match]), [['flat', 0, true, 'wolves-back', 0], ['fewer', 1, false, 'wolves-back', 1]]);
        assert.deepEqual(of('sim_run').slice(0, 7).map((m) => [m.item, m.try, m.setting, m.round]), [['valley', 1, 2, 1], ['valley', 2, 40, 1], ['valley', 2, 3, 2], ['valley', 3, 0, 1], ['valley', 4, 14, 1], ['valley', 4, 9, 2], ['valley', 4, 10, 3]]);
        assert.deepEqual(of('sim_score').map((m) => [m.item, m.run, m.total, m.pct]), [['valley', 'cold', 3, 10], ['valley', 'cold', 30, 100]]);
        assert.deepEqual(of('sim_retry_result').map((m) => [m.item, m.try, m.toward_goal]), [['valley', 2, 0], ['valley', 3, 0], ['valley', 4, 1]]);
        assert.equal(evs.filter((e) => e.ev === 'complete').length, 1); assert.deepEqual(of('sim_finish').map((m) => m.rounds), [5, 5]);
        for (const e of evs) for (const [k, v] of Object.entries(e.meta)) assert.ok(typeof v !== 'string' || /^[a-z0-9.-]+$/.test(v), `${e.ev}.${k}: ${v}`);
        await ctx.close();
    });

    // A record from the first version, one from this one, and rubbish.
    test('saved progress: an old finished record stays finished, and a part opens only with what came before it', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await open(page, base);
        const read = (d) => page.evaluate((x) => readRecord(x), d), state = (s) => ({ v: '2.0', state: JSON.stringify(s) }), none = { part: 1, did: {}, first: {} };
        assert.deepEqual(await read(null), { ...none, done: false });
        for (const old of [{ completed: true }, { completed: true, step: 6, state: '{"screen":5}' }, { v: '1.2', completed: true, state: 'not json' }]) assert.deepEqual(await read(old), { ...none, done: true });
        assert.deepEqual(await read({ step: 3, stepsTotal: 6, state: '{"screen":3}' }), { ...none, done: false });
        const did = { gone: 'crash', back: 'waves', ran: 0, won: 1 };
        assert.deepEqual(await read(state({ part: 4, did, first: { 'no-wolves': [1, 5] } })), { part: 4, did, first: { 'no-wolves': [1, 5] }, done: false });
        for (const x of [{ ran: 31 }, { ran: '<b>' }, { won: 2 }]) assert.equal((await read(state({ part: 4, did: { ...did, ...x }, first: {} }))).part, 3);
        assert.equal((await read(state({ part: 4, did: { gone: '<b>' }, first: {} }))).part, 1);
        await ctx.close();
    });

    test('"Move it for me" works every time, and gets to the end however far time was already dragged', async () => {
        const ctx = await browser.newContext({ viewport: { width: 1366, height: 650 } }); await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
        const page = await ctx.newPage(); await open(page, base); await page.click('#start');   // motion on
        await move(page, 'auto'); await page.click('.picks button'); assert.ok(await page.isVisible('#auto'));
        await page.focus('#grab'); await page.keyboard.press('PageUp'); await move(page, 'auto');
        await page.click('#acts .go'); await page.click('.picks button'); await move(page, 'auto'); assert.match(await page.textContent('#line'), /winters late/);
        await ctx.close();
    });

    test('nothing moves by itself for long, and with reduced motion not at all', async () => {
        const at = (page) => page.evaluate(() => window.__wolves.view.f), size = { width: 1366, height: 650 };
        const calm = await student(browser, base, size); await open(calm.page, base); assert.equal(await at(calm.page), undefined); assert.equal(await calm.page.evaluate(() => window.__wolves.busy), false); await calm.ctx.close();
        const ctx = await browser.newContext({ viewport: size }); await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
        const page = await ctx.newPage(); await open(page, base); assert.equal(await page.evaluate(() => window.__wolves.busy), true);
        await page.waitForFunction(() => !window.__wolves.busy, null, { timeout: 8000 }); assert.equal(await at(page), 14); await page.waitForTimeout(400); assert.equal(await at(page), 14);
        await page.click('#start'); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#grab span')).animationIterationCount), '3');
        await ctx.close();
    });

    test('nothing to type, no sound, and the first version is gone', async () => {
        const { ctx, page } = await student(browser, base, { width: 1366, height: 650 });
        await page.goto(`${base}${PAGE}`);
        assert.equal(await page.locator('main :is(textarea, input:not([type=range]), [contenteditable])').count(), 0);
        assert.equal(await page.locator('.lr-sound, .lr-jump').count(), 0);
        assert.doesNotMatch(await page.content(), /winter survey|ranger log|wd_/i);
        await ctx.close();
    });
});
