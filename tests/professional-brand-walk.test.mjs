// PROFESSIONAL BRAND v2 WALK (AA-54, 2026-12-07): plays the real page in Chromium.
//
// Firebase and every outside host are blocked, so nothing is read or written anywhere.
// window.logCaseAttempt and window.AuthCore are stubbed: commits are collected in the page,
// and saveModuleProgress keeps the saved progress in memory so a reload can be restored
// through the same restoreModuleProgress() the real sign-in path calls.
//
// This lab has no audio (Read mode): no manifest is deployed, so it 404s here as it does live.
//
// Checks:
//   - no manifest: no start card, no speaker toggle, no Hear buttons; a best run and a miss
//     run each complete all 7 Cases with no console errors
//   - Case 5: "Keep watching" three times auto-commits "never"; messaging before the 2nd
//     watch commits "early", after it "late"; nothing moves on a timer
//   - Case 6 commits at 6c, carrying the 6b choice
//   - Restart Lab returns a fresh Case 1; a reload mid-Case keeps the same option order
//   - Mission Control reads every commit back in the words clicked, whatever the shuffle
//   - 390px, 200% zoom (683px) and 320px: no sideways scroll; keyboard alone can play a Case;
//     reduced motion turns off the screenshot flash and smooth scroll
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`). Run: npm run test:pb-walk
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
const LINES = JSON.parse(await readFile(new URL('../scripts/pb-jodi-lines.json', import.meta.url), 'utf8'));

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
let srv, base, browser;
const PAGE = '/jsh/digital-decisions-lab/professional-brand/';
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
    const ctx = await browser.newContext({ viewport: o.viewport || { width: 1366, height: 768 }, reducedMotion: o.motion || 'reduce' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    await ctx.addInitScript(STUB);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // Outside hosts are blocked and the manifest 404s (no audio yet); any other console error counts.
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
    const btns = await page.$$(`[data-q="${q}"] button[data-v]`);
    let btn = btns[0];
    if (how && how.v) btn = await page.$(`[data-q="${q}"] [data-v="${how.v}"]`);
    else if (how && typeof how.pos === 'number') btn = btns[how.pos];
    const v = await btn.getAttribute('data-v');
    await btn.click();
    await page.waitForFunction(([qq, vv]) => document.querySelector(`[data-q="${qq}"] [data-v="${vv}"]`).getAttribute('aria-pressed') === 'true', [q, v]);
    return v;
}
// Case 5: watch `watches` times, then message Theo (unless three watches already ended it).
async function case5(page, watches) {
    for (let i = 0; i < watches; i++) {
        await page.click('#keep-watching');
        if (i + 1 < 3) await page.waitForFunction((n) => document.querySelectorAll('#steplog .stp').length === n, i + 1);
    }
    if (watches < 3) await page.click('#msg-theo');
    await page.waitForSelector('#c5b-out .take');
}
const BEST = { c1: 'unsure', c2a: 'rant', c2b: 'review', c3a: 'anyone', c3b: 'bug', c4a: 'credit', c4b: 'offer', c5a: 'everyone', c5w: 0, c6a: 'tag', c6b: 'both', c6c: 'no' };
const MISS = { c1: 'nothing', c2a: 'nothing', c2b: 'leave', c3a: 'users', c3b: 'tag', c4a: 'free', c4b: 'later', c5a: 'six', c5w: 3, c6a: 'search', c6b: 'sink', c6c: 'yes' };

// Plays the whole lab. `how(q)` says what to pick for each question. Returns what was clicked.
async function playThrough(page, how = (q) => ({ v: BEST[q] }), watches = 0) {
    const c = {};
    c.c1 = await pick(page, 'c1', how('c1'));
    await next(page, 1);
    c.c2a = await pick(page, 'c2a', how('c2a'));
    await page.waitForSelector('#c2-more:not([hidden])');
    c.c2b = await pick(page, 'c2b', how('c2b'));
    await next(page, 2);
    c.c3a = await pick(page, 'c3a', how('c3a'));
    await page.waitForSelector('#c3-more:not([hidden])');
    c.c3b = await pick(page, 'c3b', how('c3b'));
    await next(page, 3);
    c.c4a = await pick(page, 'c4a', how('c4a'));
    await page.waitForSelector('#c4-more:not([hidden])');
    c.c4b = await pick(page, 'c4b', how('c4b'));
    await next(page, 4);
    c.c5a = await pick(page, 'c5a', how('c5a'));
    await page.waitForSelector('#c5-steps:not([hidden])');
    await case5(page, watches);
    await next(page, 5);
    c.c6a = await pick(page, 'c6a', how('c6a'));
    await page.waitForSelector('#c6-more:not([hidden])');
    c.c6b = await pick(page, 'c6b', how('c6b'));
    await page.waitForSelector('#c6-del:not([hidden])');
    c.c6c = await pick(page, 'c6c', how('c6c'));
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
        const c = await playThrough(page, (q) => ({ v: picks[q] }), picks.c5w);
        assert.equal(await page.$$eval('.hear', (b) => b.filter((x) => !x.hidden && x.offsetParent).length), 0, 'no Hear button anywhere');
        assert.equal(await page.textContent('#header-page-indicator'), '7 / 7');
        // every line on screen is word for word from the script
        for (const [id, text] of await page.$$eval('.jodi[data-line]', (r) => r.map((x) => [x.dataset.line, x.querySelector('p').textContent]))) assert.equal(text, LINES[id], id);
        // what Jodi said back, per question
        assert.deepEqual(await lines(page, '#c2a-out'), [`c2a.${c.c2a}`, 'c2.read']);
        assert.deepEqual(await lines(page, '#c2b-out'), [`c2b.${c.c2b}`]);
        assert.deepEqual(await lines(page, '#c3a-out'), [`c3a.${c.c3a}`, 'c3.after']);
        assert.deepEqual(await lines(page, '#c3b-out'), [`c3b.${c.c3b}`, 'c3.tip']);
        assert.deepEqual(await lines(page, '#c4a-out'), [`c4a.${c.c4a}`, 'c4.after']);
        assert.deepEqual(await lines(page, '#c4b-out'), [`c4b.${c.c4b}`]);
        assert.deepEqual(await lines(page, '#c5a-out'), [`c5a.${c.c5a}`, 'c5.go']);
        assert.deepEqual(await lines(page, '#c5b-out'), [`c5b.${name === 'best' ? 'early' : 'never'}`, 'c5.end']);
        assert.deepEqual(await lines(page, '#c6b-out'), [`c6b.${c.c6b}`]);
        assert.deepEqual(await lines(page, '#c6c-out'), [`c6c.${c.c6c}`, 'c6.google']);
        assert.deepEqual(await lines(page, '#c7-jodi'), [`c7.a.${c.c1}`, `c7.b.${c.c5a}`]);
        assert.equal(await page.$$eval('.take', (t) => t.length), 5, 'five takeaway cards');
        const attempts = await page.evaluate(() => window.__attempts);
        assert.deepEqual(attempts.map((a) => a.scenarioIndex), [0, 1, 2, 3, 4, 5], 'one commit per Case 1–6, in order');
        assert.ok(attempts.every((a) => a.labVersion === 2 && !a.replay), 'every commit is labVersion 2');
        assert.equal(attempts[0].score, undefined, 'Case 1 is ungraded');
        assert.deepEqual(attempts.slice(1).map((a) => a.score), name === 'best' ? [3, 3, 3, 3, 3] : [0, 0, 0, 0, 0]);
        assert.deepEqual([attempts[1].strangerRead, attempts[2].whoReads, attempts[3].whatsWrong, attempts[4].whoCanSee, attempts[5].yoursToFix, attempts[5].deleteMeansGone],
            [c.c2a, c.c3a, c.c4a, c.c5a, c.c6a, c.c6c], 'meta carries the data-v words');
        assert.equal(attempts[4].stepsWatched, picks.c5w);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

// Opens a page straight at Case 5 with a prediction in, through the real restore path.
async function atCase5() {
    const o = await open();
    await o.page.evaluate(() => { window.restoreModuleProgress({ v: 2, highestUnlocked: 4, state: JSON.stringify({ answers: {}, deal: DEAL }) }); });
    await o.page.waitForSelector('#page-5:not([hidden])');
    assert.equal(await o.page.isHidden('#c5-steps'), true, 'no steps before the prediction');
    await pick(o.page, 'c5a', { v: 'call' });
    await o.page.waitForSelector('#c5-steps:not([hidden])');
    return o;
}
for (const [watches, want, score] of [[0, 'early', 3], [1, 'early', 3], [2, 'late', 1], [3, 'never', 0]]) {
    test(`Case 5: ${watches} × Keep watching${watches < 3 ? ', then Message Theo' : ''} commits "${want}"`, opts, async () => {
        const { ctx, page, errors } = await atCase5();
        // nothing moves on its own: wait, and the log is still empty
        await page.waitForTimeout(1500);
        assert.equal(await page.$$eval('#steplog .stp', (s) => s.length), 0, 'no step without a click');
        await case5(page, watches);
        const a = await page.evaluate(() => window.__attempts);
        assert.equal(a.length, 1);
        assert.equal(a[0].scenarioIndex, 4);
        assert.equal(a[0].score, score);
        assert.equal(a[0].choiceIndex, { early: 0, late: 1, never: 2 }[want]);
        assert.equal(a[0].stepsWatched, watches);
        assert.equal(a[0].whoCanSee, 'call');
        assert.equal(await page.isHidden('#step-row'), true, 'the buttons go away once it is decided');
        assert.equal(await page.$$eval('.cl-shot', (s) => s.length), watches >= 2 ? 1 : 0, 'the screenshot shows from the 2nd step');
        assert.deepEqual(await lines(page, '#c5b-out'), [`c5b.${want}`, 'c5.end']);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('Case 6 commits at 6c, with the 6b choice', opts, async () => {
    const { ctx, page, errors } = await open();
    await page.evaluate(() => { window.restoreModuleProgress({ v: 2, highestUnlocked: 5, state: JSON.stringify({ answers: {}, deal: DEAL }) }); });
    await page.waitForSelector('#page-6:not([hidden])');
    await pick(page, 'c6a', { v: 'video' });
    await page.waitForSelector('#c6-more:not([hidden])');
    await pick(page, 'c6b', { v: 'ask' });
    await page.waitForSelector('#c6-del:not([hidden])');
    assert.equal(await page.evaluate(() => window.__attempts.length), 0, 'nothing committed at 6b');
    assert.equal(await page.isHidden('#page-6 .next'), true, 'no Next before 6c');
    await pick(page, 'c6c', { v: 'no' });
    await page.waitForSelector('#c6c-out .take');
    const a = await page.evaluate(() => window.__attempts);
    assert.equal(a.length, 1);
    assert.deepEqual([a[0].scenarioIndex, a[0].choiceIndex, a[0].score, a[0].yoursToFix, a[0].deleteMeansGone], [5, 1, 1, 'video', 'no']);
    assert.equal(await page.isHidden('#page-6 .next'), false);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Restart Lab returns a fresh Case 1', opts, async () => {
    const { ctx, page, errors } = await open();
    await playThrough(page, (q) => ({ v: MISS[q] }), 3);
    await page.evaluate(() => window.restartModule());
    const s = await page.evaluate(() => ({
        hidden: [...document.querySelectorAll('section.case')].map((x) => x.hidden),
        ind: document.getElementById('header-page-indicator').textContent,
        out: document.getElementById('c1-out').innerHTML,
        pressed: document.querySelectorAll('[aria-pressed="true"][data-v]').length,
        locked: document.querySelectorAll('[data-q][data-locked]').length,
        focus: document.activeElement && document.activeElement.id,
        intro: !!document.querySelector('#page-1 .jodi[data-line="c1.intro"]'),
        start: document.getElementById('start').hidden,
        saved: window.__saved,
    }));
    assert.deepEqual(s.hidden, [false, true, true, true, true, true, true], 'only Case 1 shows');
    assert.equal(s.ind, '1 / 7');
    assert.equal(s.out, '', 'no answer in Case 1');
    assert.equal(s.pressed, 0); assert.equal(s.locked, 0);
    assert.equal(s.focus, 'h-1', 'focus goes to Case 1\'s heading');
    assert.ok(s.intro, 'Jodi\'s intro is back');
    assert.equal(s.start, true, 'still no start card without a manifest');
    assert.equal(s.saved.highestUnlocked, 0);
    assert.equal(Object.keys(JSON.parse(s.saved.state).answers).length, 0, 'saved progress is cleared');
    // and it plays again, with fresh commits marked as replays
    const before = await page.evaluate(() => window.__attempts.length);
    await pick(page, 'c1', { v: 'chose' });
    const a = await page.evaluate((n) => window.__attempts.slice(n), before);
    assert.equal(a.length, 1); assert.equal(a[0].replay, true);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a reload mid-Case keeps the same option order and the work already done', opts, async () => {
    const { ctx, page, errors } = await open();
    const order = () => page.evaluate(() => Object.fromEntries(['c2b', 'c3a', 'c3b', 'c4b', 'c6a', 'c6b'].map((q) => [q, [...document.querySelectorAll(`[data-q="${q}"] [data-v]`)].map((b) => b.dataset.v)])));
    await pick(page, 'c1', { v: 'chose' }); await next(page, 1);
    await pick(page, 'c2a', { v: 'art' }); await page.waitForSelector('#c2-more:not([hidden])');
    await pick(page, 'c2b', { pos: 0 }); await next(page, 2);
    await pick(page, 'c3a', { pos: 2 });
    await page.waitForSelector('#c3-more:not([hidden])');
    await page.waitForFunction(() => window.__saved.state && JSON.parse(window.__saved.state).answers.c3a);
    const first = { order: await order(), saved: await page.evaluate(() => window.__saved) };
    // mid-Case 3
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line="c1.intro"]'));
    await page.evaluate((saved) => window.restoreModuleProgress(saved), first.saved);
    assert.deepEqual(await order(), first.order, 'same order after a reload mid-Case 3');
    assert.equal(await page.isHidden('#page-3'), false);
    assert.equal(await page.isHidden('#c3-more'), false, 'the second question is still open');
    assert.equal(await page.getAttribute(`[data-q="c3a"] [data-v="${first.order.c3a[2]}"]`, 'aria-pressed'), 'true');
    // on into Case 5, watch once, then reload again
    await pick(page, 'c3b', { pos: 1 }); await next(page, 3);
    await pick(page, 'c4a', { v: 'own' }); await page.waitForSelector('#c4-more:not([hidden])');
    await pick(page, 'c4b', { pos: 2 }); await next(page, 4);
    await pick(page, 'c5a', { v: 'six' });
    await page.click('#keep-watching');
    await page.waitForFunction(() => JSON.parse(window.__saved.state).answers.c5s === 1);
    const saved = await page.evaluate(() => window.__saved);
    const committed = await page.evaluate(() => window.__attempts.length);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line="c1.intro"]'));
    await page.evaluate((s) => window.restoreModuleProgress(s), saved);
    assert.deepEqual(await order(), first.order, 'same order after a reload mid-Case 5');
    assert.equal(await page.$$eval('#steplog .stp', (s) => s.length), 1, 'the one step watched is still there');
    assert.equal(await page.evaluate(() => window.__attempts.length), 0, 'restoring writes no commits');
    assert.equal(committed, 2, 'Cases 3 and 4 were committed since the first reload');
    // one more watch is the 2nd: messaging now is "late"
    await page.click('#keep-watching');
    await page.waitForFunction(() => document.querySelectorAll('#steplog .stp').length === 2);
    await page.click('#msg-theo');
    await page.waitForSelector('#c5b-out .take');
    const a = await page.evaluate(() => window.__attempts);
    assert.deepEqual([a[0].scenarioIndex, a[0].choiceIndex, a[0].stepsWatched], [4, 1, 2]);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('Mission Control reads every answer back in the words clicked, whatever the shuffle', opts, async () => {
    const meta = MODULE_DATA['professional-brand'];
    // data-v → the words Mission Control shows
    const ON = {
        c1: { nothing: 'Nothing much, I barely post', chose: 'Whatever I chose to post', unsure: 'Honestly, no idea' },
        c2b: { review: 'Read it through first: put the rant away, pin the comics, list both', delete: 'Delete the old account, list only the new one', leave: 'List only the new one and leave the old one up' },
        c3b: { bug: 'Send the same facts as a bug report', post: "Post it, it's true", tag: "Post it and tag the school's account" },
        c4b: { offer: "Tell him it's not going in like that, and offer to rewrite it with him", rewrite: 'Rewrite his section yourself', later: "Hand it in, then tell Ms. Reyes which part wasn't yours" },
        c6b: { both: 'Untag yourself, then ask Sarah to take it down', ask: 'Ask Sarah to take it down, leave the tag for now', sink: 'Leave it and post better stuff so it sinks' },
    };
    const CASE = { c1: 0, c2b: 1, c3b: 2, c4b: 3, c6b: 5 };
    const seenPos = { c2b: new Set(), c3b: new Set(), c4b: new Set(), c6b: new Set() };
    for (let run = 0; run < 6; run++) {
        const { ctx, page, errors } = await open();
        // Always the SAME on-screen position per run: the shuffle decides which answer that is.
        const clicked = await playThrough(page, (q) => ({ pos: run % ({ c6c: 2 }[q] || 3) }), run % 4);
        for (const q of Object.keys(seenPos)) seenPos[q].add(clicked[q]);
        const attempts = await page.evaluate(() => window.__attempts);
        const student = { uid: 'x', modules: { 'professional-brand': { attempts: {} } } };
        for (const a of attempts) (student.modules['professional-brand'].attempts[a.scenarioIndex] ||= []).push({ ...a, timestamp: a.scenarioIndex });
        const read = Object.fromEntries(choicesFor(student, meta).map((c) => [c.step, stepOf(meta, c).choices[c.choiceIndex].text]));
        for (const [q, i] of Object.entries(CASE)) assert.equal(read[i], ON[q][clicked[q]], `run ${run}, ${q}: ${clicked[q]}`);
        assert.equal(read[4], ['Messaged Theo before the screenshot', 'Messaged Theo before the screenshot', 'Messaged Theo after the screenshot', 'Never messaged him'][run % 4]);
        assert.deepEqual(errors, []);
        await ctx.close();
    }
    for (const q of Object.keys(seenPos)) assert.ok(seenPos[q].size >= 2, `${q}: the same spot gave different answers across runs`);
});

for (const [w, h, why] of [[390, 844, '390px phone'], [683, 384, '200% zoom on a 1366×768 screen'], [320, 568, '320px (400% zoom reflow)']]) {
    test(`${why}: no sideways scroll on any Case, best or miss`, opts, async () => {
        for (const picks of [BEST, MISS]) {
            const { ctx, page, errors } = await open({ viewport: { width: w, height: h } });
            await playThrough(page, (q) => ({ v: picks[q] }), picks.c5w);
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
    for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab');
        if (await page.evaluate(() => document.activeElement.matches('#page-1 [data-from]'))) break;
    }
    await page.keyboard.press('Enter');
    await page.waitForSelector('#page-2:not([hidden])');
    assert.equal(await page.evaluate(() => document.activeElement.closest('section') && document.activeElement.closest('section').id), 'page-2', 'focus moved into Case 2');
    // the reveals are announced
    assert.equal(await page.$$eval('[id$="-out"], #c7-jodi, #steplog', (o) => o.every((x) => x.getAttribute('aria-live') === 'polite')), true);
    await ctx.close();
    // Case 5's two step buttons are real buttons: Tab reaches them, Enter and Space press them
    const o = await open();
    await o.page.evaluate(() => { window.restoreModuleProgress({ v: 2, highestUnlocked: 4, state: JSON.stringify({ answers: { c5a: 'call' }, deal: DEAL }) }); });
    await o.page.waitForSelector('#c5-steps:not([hidden])');
    await o.page.focus('[data-q="c5a"] [data-v="everyone"]');
    let hops = 0;
    while (!(await o.page.evaluate(() => document.activeElement.id === 'msg-theo')) && hops++ < 10) await o.page.keyboard.press('Tab');
    assert.equal(await o.page.evaluate(() => document.activeElement.id), 'msg-theo', 'Tab reaches Message Theo');
    await o.page.keyboard.press('Tab');
    assert.equal(await o.page.evaluate(() => document.activeElement.id), 'keep-watching', 'then Keep watching');
    await o.page.keyboard.press('Enter');
    await o.page.waitForFunction(() => document.querySelectorAll('#steplog .stp').length === 1);
    await o.page.focus('#msg-theo');
    await o.page.keyboard.press('Space');
    await o.page.waitForSelector('#c5b-out .take');
    assert.equal(await o.page.evaluate(() => window.__attempts[0].choiceIndex), 0, 'messaged after one watch: early');
    await o.ctx.close();
});

test('reduced motion: no smooth scroll, no screenshot flash', opts, async () => {
    for (const [motion, reduce] of [['reduce', true], ['no-preference', false]]) {
        const { ctx, page } = await open({ motion });
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), reduce ? 'auto' : 'smooth');
        await page.evaluate(() => { window.restoreModuleProgress({ v: 2, highestUnlocked: 4, state: JSON.stringify({ answers: { c5a: 'six', c5s: 2 }, deal: DEAL }) }); });
        await page.waitForSelector('.cl-shot', { state: 'attached' });
        assert.equal(await page.$eval('.cl-shot', (s) => getComputedStyle(s).animationName), reduce ? 'none' : 'flash');
        await ctx.close();
    }
});
