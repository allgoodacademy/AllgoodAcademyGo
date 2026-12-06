// DIGITAL CITIZENSHIP v2 WALK (AA-50, 2026-12-06): plays the real page in Chromium.
//
// Firebase and every outside host are blocked, so nothing is read or written anywhere.
// window.logCaseAttempt and window.AuthCore are stubbed: commits are collected in the page,
// and saveModuleProgress keeps the saved progress in memory so a reload can be restored
// through the same restoreModuleProgress() the real sign-in path calls.
//
// Checks the PR 1 acceptance criteria:
//   - no manifest: no start card, no speaker toggle, no Hear buttons; a best run and a miss
//     run each complete all 7 Cases with no console errors
//   - Restart Lab returns a fresh Case 1; a reload mid-Case keeps the same option order
//   - Case 3: Look it up stays off until the prediction is in; Case 4: the trace adds one
//     repost per click, below the button, and reaches @mira.draws on the third; Case 5: each
//     check runs once
//   - Mission Control reads every commit back in the words clicked, whatever the shuffle
//   - the debrief plays the right two lines for all 12 combinations (Case 1 x Case 3)
//   - 390px and 200% zoom (683px): no sideways scroll; keyboard alone can play a Case
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`). Run: npm run test:dc-walk
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');
const { choicesFor, stepOf } = await import('../public/mission-control/derive.js');
const LINES = JSON.parse(await readFile(new URL('../scripts/dc-jodi-lines.json', import.meta.url), 'utf8'));

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
let srv, base, browser;
const PAGE = '/jsh/digital-decisions-lab/digital-citizenship/';
const opts = { skip: !chromium && 'Playwright with Chromium is not installed' };

before(async () => {
    if (!chromium) return;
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
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

const STUB = () => {
    window.__attempts = [];
    window.__saved = {};
    window.logCaseAttempt = (d) => { window.__attempts.push(JSON.parse(JSON.stringify(d))); };
    window.AuthCore = {
        saveModuleProgress: (m, p) => { Object.assign(window.__saved, JSON.parse(JSON.stringify(p))); },
        startSession() {}, recordContinuityEntry() {}, submitCourseFeedback() {},
    };
};

async function open(o = {}) {
    const ctx = await browser.newContext({ viewport: o.viewport || { width: 1366, height: 768 }, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    // No manifest (404): keeps the Read-only path covered now that the real clips are deployed.
    await ctx.route('**/assets/audio/digital-citizenship/manifest.json', (r) => r.fulfill({ status: 404, body: '' }));
    await ctx.addInitScript(STUB);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // Outside hosts are blocked and the manifest 404s on purpose; any other console error counts.
    page.on('console', (m) => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
    await page.goto(base + PAGE);
    await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line="c1.intro"]'));
    await page.waitForTimeout(150); // the manifest fetch settles
    return { ctx, page, errors };
}
const next = async (page, n) => {
    await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 15000 });
    await page.click(`#page-${n} [data-from]`);
    await page.waitForSelector(`#page-${n + 1}:not([hidden])`);
};
// Picks one option of question q: { v } by its data-v, or { pos } by its ON-SCREEN position.
async function pick(page, q, how) {
    const btns = await page.$$(`[data-q="${q}"] [data-v]`);
    let btn = btns[0];
    if (how && how.v) btn = await page.$(`[data-q="${q}"] [data-v="${how.v}"]`);
    else if (how && typeof how.pos === 'number') btn = btns[how.pos];
    const v = await btn.getAttribute('data-v');
    await btn.click();
    await page.waitForFunction(([qq, vv]) => document.querySelector(`[data-q="${qq}"] [data-v="${vv}"]`).getAttribute('aria-pressed') === 'true', [q, v]);
    return v;
}
const BEST = { c1: 'check', c2a: 'newtab', c2b: 'district', c3: 'cant', c4a: 'no', c4b: 'share', c4c: 'filter', c5a: 'cant', c5b: 'private', c6a: 'report', c6b: 'block' };
const MISS = { c1: 'looks', c2a: 'looks', c2b: 'repost', c3: 'all', c4a: 'yes', c4b: 'crop', c4c: 'engine', c5a: 'real', c5b: 'reshare', c6a: 'leave', c6b: 'answer' };

// Plays the whole lab. `how(q)` says what to pick for each question. Returns what was clicked.
async function playThrough(page, how = (q) => ({ v: BEST[q] })) {
    const c = {};
    c.c1 = await pick(page, 'c1', how('c1'));
    await next(page, 1);
    c.c2a = await pick(page, 'c2a', how('c2a'));
    await page.waitForSelector('#c2-more:not([hidden])');
    c.c2b = await pick(page, 'c2b', how('c2b'));
    await next(page, 2);
    c.c3 = await pick(page, 'c3', how('c3'));
    for (const k of ['real', 'other', 'fake']) {
        await page.click(`#srcs [data-look="${k}"]`);
        await page.waitForSelector(`#srcs [data-s="${k}"] .res`);
    }
    await next(page, 3);
    c.c4a = await pick(page, 'c4a', how('c4a'));
    for (let i = 1; i <= 3; i++) {
        await page.click('#trace-back');
        await page.waitForFunction((n) => document.querySelectorAll('#trace2 .hop').length === n, i);
    }
    await page.waitForSelector('#c4-more:not([hidden])');
    c.c4b = await pick(page, 'c4b', how('c4b'));
    await page.waitForSelector('#c4-slide:not([hidden])');
    c.c4c = await pick(page, 'c4c', how('c4c'));
    await next(page, 4);
    c.c5a = await pick(page, 'c5a', how('c5a'));
    for (const k of ['ask', 'irs', 'img']) {
        await page.click(`#checks [data-run="${k}"]`);
        await page.waitForSelector(`#checks [data-c="${k}"] .res`);
    }
    await page.waitForSelector('#c5-more:not([hidden])');
    c.c5b = await pick(page, 'c5b', how('c5b'));
    await next(page, 5);
    c.c6a = await pick(page, 'c6a', how('c6a'));
    await page.waitForSelector('#c6-more:not([hidden])');
    c.c6b = await pick(page, 'c6b', how('c6b'));
    await next(page, 6);
    await page.waitForSelector('#page-7:not([hidden]) #c7-jodi .jodi');
    return c;
}
const lines = (page, sel) => page.$$eval(`${sel} .jodi`, (r) => r.map((x) => x.dataset.line));
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [name, picks] of [['best', BEST], ['miss', MISS]]) {
    test(`no manifest, ${name} run: no start card, toggle or Hear buttons; all 7 Cases complete with no errors`, opts, async () => {
        const { ctx, page, errors } = await open();
        assert.equal(await page.isHidden('#start'), true, 'no start card');
        assert.equal(await page.isHidden('#voice'), true, 'no speaker toggle');
        const c = await playThrough(page, (q) => ({ v: picks[q] }));
        assert.equal(await page.$$eval('.hear', (b) => b.filter((x) => !x.hidden).length), 0, 'no Hear button anywhere');
        assert.equal(await page.textContent('#header-page-indicator'), '7 / 7');
        // every line on screen is word for word from the script
        for (const [id, text] of await page.$$eval('.jodi[data-line]', (r) => r.map((x) => [x.dataset.line, x.querySelector('p').textContent]))) assert.equal(text, LINES[id], id);
        // what Jodi said back, per question
        assert.deepEqual(await lines(page, '#c2a-out'), [`c2a.${c.c2a}`, 'c2.after']);
        assert.deepEqual(await lines(page, '#c2b-out'), [`c2b.${c.c2b}`]);
        assert.deepEqual(await lines(page, '#c3b-out'), ['c3.after', 'c3.end']);
        assert.deepEqual(await lines(page, '#c4t-out'), ['c4.found']);
        assert.deepEqual(await lines(page, '#c4c-out'), [`c4c.${c.c4c}`]);
        assert.deepEqual(await lines(page, '#c5c-out'), ['c5.after']);
        assert.deepEqual(await lines(page, '#c6a-out'), [name === 'best' ? 'c6a.report' : 'c6a.quiet']);
        assert.deepEqual(await lines(page, '#c6b-out'), [`c6b.${c.c6b}`, 'c6.tip']);
        assert.deepEqual(await lines(page, '#c7-jodi'), [`c7.a.${c.c1}`, `c7.b.${c.c3}`]);
        assert.equal(await page.$$eval('.take', (t) => t.length), 5, 'five takeaway cards');
        const attempts = await page.evaluate(() => window.__attempts);
        assert.deepEqual(attempts.map((a) => a.scenarioIndex), [0, 1, 2, 3, 4, 5], 'one commit per Case 1–6, in order');
        assert.ok(attempts.every((a) => a.labVersion === 2 && !a.replay), 'every commit is labVersion 2');
        assert.equal(attempts[0].score, undefined, 'Case 1 is ungraded');
        assert.deepEqual(attempts.slice(1).map((a) => a.score), name === 'best' ? [3, 3, 3, 3, 3] : [0, 0, 0, 0, 0]);
        assert.deepEqual([attempts[1].firstCheck, attempts[3].creditMeansPermission, attempts[3].slideImage, attempts[4].gutCall, attempts[5].reachesNext], [c.c2a, c.c4a, c.c4c, c.c5a, c.c6a], 'meta carries the data-v words');
        assert.deepEqual(attempts[2].lookedUp, ['real', 'other', 'fake']);
        assert.deepEqual(attempts[4].checks, ['ask', 'irs', 'img']);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('Restart Lab returns a fresh Case 1', opts, async () => {
    const { ctx, page, errors } = await open();
    await playThrough(page, (q) => ({ v: MISS[q] }));
    await page.evaluate(() => window.restartModule());
    const s = await page.evaluate(() => ({
        hidden: [...document.querySelectorAll('section.case')].map((x) => x.hidden),
        ind: document.getElementById('header-page-indicator').textContent,
        out: document.getElementById('c1-out').innerHTML,
        pressed: document.querySelectorAll('[aria-pressed="true"][data-v]').length,
        locked: document.querySelectorAll('[data-q][data-locked]').length,
        focus: document.activeElement && document.activeElement.id,
        intro: !!document.querySelector('#page-1 .jodi[data-line="c1.intro"]'),
        saved: window.__saved,
    }));
    assert.deepEqual(s.hidden, [false, true, true, true, true, true, true], 'only Case 1 shows');
    assert.equal(s.ind, '1 / 7');
    assert.equal(s.out, '', 'no answer in Case 1');
    assert.equal(s.pressed, 0); assert.equal(s.locked, 0);
    assert.equal(s.focus, 'h-1', 'focus goes to Case 1\'s heading');
    assert.ok(s.intro, 'Jodi\'s intro is back');
    assert.equal(s.saved.highestUnlocked, 0);
    assert.equal(JSON.parse(s.saved.state).answers && Object.keys(JSON.parse(s.saved.state).answers).length, 0, 'saved progress is cleared');
    // and it plays again, with fresh commits marked as replays
    const before = await page.evaluate(() => window.__attempts.length);
    await pick(page, 'c1', { v: 'check' });
    const a = await page.evaluate((n) => window.__attempts.slice(n), before);
    assert.equal(a.length, 1); assert.equal(a[0].replay, true);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a reload mid-Case keeps the same option order and the work already done', opts, async () => {
    const { ctx, page, errors } = await open();
    const order = () => page.evaluate(() => Object.fromEntries(['c2a', 'c2b', 'c4b', 'c4c', 'c5b', 'c6a', 'c6b'].map((q) => [q, [...document.querySelectorAll(`[data-q="${q}"] [data-v]`)].map((b) => b.dataset.v)])));
    await pick(page, 'c1', { v: 'top' }); await next(page, 1);
    await pick(page, 'c2a', { pos: 2 });
    await page.waitForSelector('#c2-more:not([hidden])');
    await page.waitForFunction(() => window.__saved.state && JSON.parse(window.__saved.state).answers.c2a);
    const first = { order: await order(), saved: await page.evaluate(() => window.__saved) };
    // mid-Case 2
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line="c1.intro"]'));
    await page.evaluate((saved) => window.restoreModuleProgress(saved), first.saved);
    assert.deepEqual(await order(), first.order, 'same order after a reload mid-Case 2');
    assert.equal(await page.isHidden('#page-2'), false);
    assert.equal(await page.isHidden('#c2-more'), false, 'the screenshot half is still open');
    assert.equal(await page.getAttribute(`[data-q="c2a"] [data-v="${first.order.c2a[2]}"]`, 'aria-pressed'), 'true');
    // on through Case 3 and two hops into Case 4, then reload again
    await pick(page, 'c2b', { pos: 0 }); await next(page, 2);
    await pick(page, 'c3', { v: 'some' });
    for (const k of ['fake', 'real', 'other']) { await page.click(`#srcs [data-look="${k}"]`); await page.waitForSelector(`#srcs [data-s="${k}"] .res`); }
    await next(page, 3);
    await pick(page, 'c4a', { v: 'yes' });
    for (let i = 1; i <= 2; i++) { await page.click('#trace-back'); await page.waitForFunction((n) => document.querySelectorAll('#trace2 .hop').length === n, i); }
    await page.waitForFunction(() => JSON.parse(window.__saved.state).answers.c4t === 2);
    const saved = await page.evaluate(() => window.__saved);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line="c1.intro"]'));
    await page.evaluate((s) => window.restoreModuleProgress(s), saved);
    assert.deepEqual(await order(), first.order, 'same order after a reload mid-Case 4');
    assert.equal(await page.$$eval('#trace2 .hop', (h) => h.length), 2, 'two hops back');
    assert.equal(await page.isVisible('#trace-back'), true, 'one more to go');
    assert.equal(await page.$$eval('#srcs .res', (r) => r.length), 3);
    const before = await page.evaluate(() => window.__attempts.length);
    assert.equal(before, 0, 'restoring writes no commits');
    await page.click('#trace-back');
    await page.waitForSelector('#c4-more:not([hidden])');
    assert.equal(await page.textContent('#trace2 .hop.orig b'), '@mira.draws');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Case 3: Look it up stays off until the prediction is in', opts, async () => {
    const { ctx, page } = await open();
    await pick(page, 'c1', {}); await next(page, 1);
    await pick(page, 'c2a', {}); await page.waitForSelector('#c2-more:not([hidden])'); await pick(page, 'c2b', {}); await next(page, 2);
    assert.deepEqual(await page.$$eval('#srcs [data-look]', (b) => b.map((x) => x.disabled)), [true, true, true], 'off before the prediction');
    await page.$eval('#srcs [data-look="real"]', (b) => { b.disabled = false; b.click(); b.disabled = true; }); // a forced click does nothing
    assert.equal(await page.$$eval('#srcs .res', (r) => r.length), 0);
    await pick(page, 'c3', { v: 'none' });
    assert.deepEqual(await page.$$eval('#srcs [data-look]', (b) => b.map((x) => x.disabled)), [false, false, false], 'on once it is in');
    assert.match(await page.textContent('#look-hint'), /3 to go/);
    await page.click('#srcs [data-look="other"]');
    await page.waitForSelector('#srcs [data-s="other"] .res');
    assert.equal(await page.isDisabled('#srcs [data-look="other"]'), true);
    assert.match(await page.textContent('#look-hint'), /2 to go/);
    assert.deepEqual(await page.evaluate(() => window.__attempts.map((a) => a.scenarioIndex)), [0, 1], 'Case 3 commits only after all three');
    await ctx.close();
});

test('Case 4: the trace adds one repost per click, below the button, and reaches @mira.draws on the third', opts, async () => {
    const { ctx, page } = await open();
    await pick(page, 'c1', {}); await next(page, 1);
    await pick(page, 'c2a', {}); await page.waitForSelector('#c2-more:not([hidden])'); await pick(page, 'c2b', {}); await next(page, 2);
    await pick(page, 'c3', {});
    for (const k of ['real', 'other', 'fake']) { await page.click(`#srcs [data-look="${k}"]`); await page.waitForSelector(`#srcs [data-s="${k}"] .res`); }
    await next(page, 3);
    assert.equal(await page.isHidden('#trace-row'), true, 'no trace before the Yes/No');
    assert.equal(await page.$$eval('#trace .hop', (h) => h.length), 1, 'the post Jordan found is there from the start');
    await pick(page, 'c4a', { v: 'no' });
    const want = ['@coolstuff_feed', '@artdump.daily', '@mira.draws'];
    const got = [];
    for (let i = 1; i <= 3; i++) {
        const btnBottom = await page.$eval('#trace-back', (b) => b.getBoundingClientRect().bottom + window.scrollY);
        await page.click('#trace-back');
        await page.waitForFunction((n) => document.querySelectorAll('#trace2 .hop').length === n, i);
        const hops = await page.$$eval('#trace2 .hop', (h) => h.map((x) => ({ who: x.querySelector('b').textContent, top: x.getBoundingClientRect().top + window.scrollY })));
        assert.equal(hops.length, i, `click ${i}: one more repost`);
        assert.ok(hops[i - 1].top >= btnBottom - 1, `click ${i}: the new repost is below the button`);
        got.push(hops[i - 1].who);
    }
    // HOPS[1..3] in the page's order
    assert.equal(got[2], '@mira.draws', 'the third click reaches Mira');
    assert.deepEqual(got.slice().sort(), want.slice().sort());
    await page.waitForSelector('#c4t-out .jodi');
    assert.equal(await page.isHidden('#trace-row'), true, 'the button goes away');
    assert.equal(await page.$eval('#trace2 .hop.orig .who', (w) => w.textContent), 'Where it started');
    assert.deepEqual(await lines(page, '#c4t-out'), ['c4.found']);
    await ctx.close();
});

test('Case 5: each of the three checks runs once', opts, async () => {
    const { ctx, page } = await open();
    await page.evaluate(() => { window.restoreModuleProgress({ v: 2, highestUnlocked: 4, state: JSON.stringify({ answers: {}, deal: DEAL }) }); });
    await page.waitForSelector('#page-5:not([hidden])');
    assert.equal(await page.isHidden('#c5-checks'), true, 'no checks before the gut call');
    await pick(page, 'c5a', { v: 'fake' });
    for (const k of ['irs', 'irs', 'img', 'ask', 'img']) {
        await page.$eval(`#checks [data-run="${k}"]`, (b) => { const d = b.disabled; b.disabled = false; b.click(); b.disabled = d; });
        await page.waitForSelector(`#checks [data-c="${k}"] .res`);
    }
    await page.waitForSelector('#c5-more:not([hidden])');
    assert.deepEqual(await page.$$eval('#checks .chk', (c) => c.map((x) => x.querySelectorAll('.res').length)), [1, 1, 1], 'one result per check, even when clicked twice');
    assert.deepEqual(await page.$$eval('#checks [data-run]', (b) => b.map((x) => x.disabled)), [true, true, true]);
    assert.deepEqual(await page.evaluate(() => S.c5c), ['irs', 'img', 'ask']);
    assert.deepEqual(await lines(page, '#c5c-out'), ['c5.after']);
    await ctx.close();
});

test('Mission Control reads every answer back in the words clicked, whatever the shuffle', opts, async () => {
    const meta = MODULE_DATA['digital-citizenship'];
    // data-v → the words on the button
    const ON = {
        c1: { looks: 'If it looks legit, I use it', top: "I go with what's near the top", check: 'I see what else says about it' },
        c2b: { district: "Checked the district's own website", replies: 'Read the replies under it', repost: 'Reposted it asking "is this real?"' },
        c3: { all: 'Predicted all three sources are real', some: 'Predicted some are real', none: 'Predicted none are real', cant: "Said you can't know without looking" },
        c4b: { share: "Share the artist's own post", credit: 'Post his copy with credit', crop: 'Crop the signature off' },
        c5b: { private: 'Message Sarah privately with what you found', comment: 'Comment "FAKE" under her post', reshare: 'Reshare it asking "is this real??"' },
        c6b: { block: 'Report him, then block him', mute: 'Mute him and keep playing', answer: 'Answer back' },
    };
    const CASE = { c1: 0, c2b: 1, c3: 2, c4b: 3, c5b: 4, c6b: 5 };
    const seenPos = { c2b: new Set(), c4b: new Set(), c5b: new Set(), c6b: new Set() };
    for (let run = 0; run < 6; run++) {
        const { ctx, page, errors } = await open();
        // Always the SAME on-screen position per run: the shuffle decides which answer that is.
        const clicked = await playThrough(page, (q) => ({ pos: run % ({ c3: 4, c6a: 4, c4a: 2 }[q] || 3) }));
        for (const q of Object.keys(seenPos)) seenPos[q].add(clicked[q]);
        const attempts = await page.evaluate(() => window.__attempts);
        const student = { uid: 'x', modules: { 'digital-citizenship': { attempts: {} } } };
        for (const a of attempts) (student.modules['digital-citizenship'].attempts[a.scenarioIndex] ||= []).push({ ...a, timestamp: a.scenarioIndex });
        const read = Object.fromEntries(choicesFor(student, meta).map((c) => [c.step, stepOf(meta, c).choices[c.choiceIndex].text]));
        for (const [q, i] of Object.entries(CASE)) assert.equal(read[i], ON[q][clicked[q]], `run ${run}, ${q}: ${clicked[q]}`);
        assert.deepEqual(errors, []);
        await ctx.close();
    }
    for (const q of Object.keys(seenPos)) assert.ok(seenPos[q].size >= 2, `${q}: the same spot gave different answers across runs`);
});

test('the debrief plays the right two lines for all 12 combinations', opts, async () => {
    for (const a of ['looks', 'top', 'check']) {
        for (const b of ['all', 'some', 'none', 'cant']) {
            const { ctx, page, errors } = await open();
            await playThrough(page, (q) => ({ v: q === 'c1' ? a : q === 'c3' ? b : BEST[q] }));
            const rows = await page.$$eval('#c7-jodi .jodi', (r) => r.map((x) => [x.dataset.line, x.querySelector('p').textContent]));
            assert.deepEqual(rows.map((r) => r[0]), [`c7.a.${a}`, `c7.b.${b}`]);
            assert.equal(rows[0][1], LINES[`c7.a.${a}`]); assert.equal(rows[1][1], LINES[`c7.b.${b}`]);
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    }
});

for (const [w, h, why] of [[390, 844, '390px phone'], [683, 384, '200% zoom on a 1366×768 screen'], [320, 568, '320px (400% zoom reflow)']]) {
    test(`${why}: no sideways scroll on any Case, best or miss`, opts, async () => {
        for (const picks of [BEST, MISS]) {
            const { ctx, page, errors } = await open({ viewport: { width: w, height: h } });
            await playThrough(page, (q) => ({ v: picks[q] }));
            assert.ok(await overflow(page) <= 0, `page is ${await overflow(page)}px wider than the screen`);
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    });
}

test('keyboard only: Tab reaches the options, Enter answers, focus is visible, Next moves focus to the next Case', opts, async () => {
    const { ctx, page } = await open();
    let found = false;
    for (let i = 0; i < 80 && !found; i++) {
        await page.keyboard.press('Tab');
        found = await page.evaluate(() => !!document.activeElement.closest('[data-q="c1"]'));
    }
    assert.ok(found, 'Tab reaches Case 1\'s options');
    const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; });
    assert.ok(ring, 'the focused option shows a focus ring');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#c1-out .jodi');
    // Tab on to Next and press it
    for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate(() => document.activeElement.matches('#page-1 [data-from]'))) break;
    }
    await page.keyboard.press('Enter');
    await page.waitForSelector('#page-2:not([hidden])');
    assert.equal(await page.evaluate(() => document.activeElement.closest('section') && document.activeElement.closest('section').id), 'page-2', 'focus moved into Case 2');
    // the reveals are announced
    assert.equal(await page.$$eval('[id$="-out"], #c7-jodi', (o) => o.every((x) => x.getAttribute('aria-live') === 'polite')), true);
    // the lobby: bars, not words, and the scene describes them
    assert.match(await page.getAttribute('.lobby', 'aria-label'), /the words are blocked out/);
    await ctx.close();
});

test('reduced motion: no smooth scroll, no lip-sync', opts, async () => {
    const { ctx, page } = await open();
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
    assert.equal(await page.evaluate(() => reduced()), true);
    await ctx.close();
});
