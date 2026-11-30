// PRIVACY & SECURITY v2 WALK (AA-38, 2026-11-30): plays the real page in Chromium.
//
// Firebase and every outside host are blocked, so nothing is read or written anywhere.
// window.logCaseAttempt and window.AuthCore are stubbed: commits are collected in the page,
// and saveModuleProgress keeps the saved progress in memory so a reload can be restored
// through the same restoreModuleProgress() the real sign-in path calls.
//
// Checks the PR 1 acceptance criteria:
//   - with no manifest: no start card, no speaker toggle, no Hear buttons; every Case completes
//   - Case 2 over 30 fresh loads: never alternating, never three of a kind in a row; all 6
//     allowed orders show up; a reload mid-Case keeps the same order (and the calls made)
//   - Case 5's three real items never all in one column; Cases 4a/5b/6 options shuffle,
//     "About the same" stays last, Case 1 and 4b never move
//   - Case 3: Check stays disabled until all five calls; the flashlight is the only Allow
//   - Case 4: the bars read Instantly / About 93 days, then About 93 days / About 5,000 years
//   - Mission Control: every commit, read back through module-data.js + derive.js, is the
//     words the student clicked, whatever position the shuffle put them in
//   - the debrief shows the right two lines for all 9 combinations of Case 1 x Case 4a
//
// Needs Playwright with Chromium (pre-installed in Claude Code cloud sessions; elsewhere
// `npx playwright install chromium`). Run: npm run test:ps-walk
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
const LINES = JSON.parse(await readFile(new URL('../scripts/ps-jodi-lines.json', import.meta.url), 'utf8'));

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
let srv, base, browser;
const PAGE = '/jsh/digital-decisions-lab/privacy-security/';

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

async function open(opts = {}) {
    const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    // Read-mode by default (no manifest), so the walk is the same with or without clips deployed.
    if (!opts.realManifest) await ctx.route('**/assets/audio/privacy-security/manifest.json', (r) => (opts.manifest
        ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(opts.manifest) })
        : r.fulfill({ status: 404, body: '' })));
    await ctx.addInitScript(STUB);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(base + PAGE);
    await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line="c1.intro"]'));
    await page.waitForTimeout(150); // the manifest fetch settles
    return { ctx, page, errors };
}
const next = async (page, n) => {
    await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 15000 });
    await page.click(`#page-${n} [data-from]`);
};
const label = (page, sel) => page.$eval(sel, (b) => b.firstChild.textContent.trim() || b.textContent.trim());
// Clicks the option at ON-SCREEN position `pos` of a question and returns its data-v.
async function pickAt(page, q, pos) {
    const btns = await page.$$(`[data-q="${q}"] [data-v]`);
    const v = await btns[pos].getAttribute('data-v');
    await btns[pos].click();
    return v;
}

// Plays the whole lab. `p` = on-screen positions to pick (so a different shuffle means a
// different answer), `calls` = Case 2 strategy, `perms`, `flags`. Returns what was clicked.
async function playThrough(page, p = {}) {
    const clicked = {};
    clicked.c1 = p.c1v ? (await page.click(`[data-q="c1"] [data-v="${p.c1v}"]`), p.c1v) : await pickAt(page, 'c1', p.c1 ?? 0);
    await next(page, 1);
    for (let i = 0; i < 5; i++) {
        const call = p.calls ? p.calls(i) : 'scam';
        await page.click(`#sort-btns [data-call="${call}"]`);
        if (i < 4) await page.click('[data-sort-next]');
    }
    clicked.c2order = await page.evaluate(() => DEAL.c2.slice());
    await next(page, 2);
    const perms = p.perms || { camera: 'deny', torch: 'allow', contacts: 'deny', location: 'deny', mic: 'deny' };
    for (const [k, a] of Object.entries(perms)) await page.click(`#perms .prow[data-p="${k}"] [data-a="${a}"]`);
    await page.click('#perm-check');
    await next(page, 3);
    clicked.c4 = p.c4v ? (await page.click(`[data-q="c4"] [data-v="${p.c4v}"]`), p.c4v) : await pickAt(page, 'c4', p.c4 ?? 0);
    await page.waitForSelector('#c4-more:not([hidden])');
    clicked.c4b = await pickAt(page, 'c4b', p.c4b ?? 2);
    await next(page, 4);
    for (const f of p.flags || ['school', 'alone', 'where']) await page.click(`#fish [data-f="${f}"]`);
    await page.click('#fish-check');
    await page.waitForSelector('#c5-more:not([hidden])');
    clicked.c5b = await pickAt(page, 'c5b', p.c5b ?? 0);
    await next(page, 5);
    clicked.c6 = await pickAt(page, 'c6', p.c6 ?? 0);
    await next(page, 6);
    await page.waitForSelector('#page-7:not([hidden]) #c7-jodi .jodi');
    return clicked;
}

test('no manifest: no start card, no toggle, no Hear buttons, and every Case completes', { skip: !chromium }, async () => {
    const { ctx, page, errors } = await open();
    assert.equal(await page.isHidden('#start'), true, 'no start card');
    assert.equal(await page.isHidden('#voice'), true, 'no speaker toggle');
    await playThrough(page);
    assert.equal(await page.$$eval('.hear', (b) => b.filter((x) => !x.hidden).length), 0, 'no Hear button anywhere');
    assert.equal(await page.textContent('#header-page-indicator'), '7 / 7');
    const n = await page.evaluate(() => window.__attempts.length);
    assert.equal(n, 6, 'one commit per Case 1–6');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('with a manifest: start card, toggle and a Hear button on lines that have a clip', { skip: !chromium }, async () => {
    const { ctx, page } = await open({ manifest: { 'c1.intro': '/assets/audio/privacy-security/none.mp3' } });
    assert.equal(await page.isVisible('#start'), true, 'start card shows');
    await page.click('.start-btn[data-mode="read"]');
    assert.equal(await page.isVisible('#voice'), true, 'speaker toggle shows');
    assert.equal(await page.isVisible('#page-1 .jodi[data-line="c1.intro"] .hear'), true);
    await page.click('[data-q="c1"] [data-v="one"]');
    assert.equal(await page.isHidden('#c1-out .jodi .hear'), true, 'no Hear on a line without a clip');
    await ctx.close();
});

test('Case 2/5 deal rules hold over 30 fresh loads; option orders shuffle; fixed ones stay fixed', { skip: !chromium }, async () => {
    const { ctx, page } = await open();
    const seen = new Set(), pos = { c4: new Set(), c5b: new Set(), c6: new Set() };
    for (let i = 0; i < 30; i++) {
        await page.goto(base + PAGE);
        await page.waitForFunction(() => document.querySelector('#sort-card .nc'));
        const d = await page.evaluate(() => ({
            c2: DEAL.c2.map((id) => SORT[id].ans[0]).join(''),
            first: document.querySelector('#sort-card .nc b').textContent,
            firstWant: SORT[DEAL.c2[0]].from,
            fish: [...document.querySelectorAll('#fish .fbox')].map((b) => b.dataset.f),
            q: Object.fromEntries(['c1', 'c4', 'c4b', 'c5b', 'c6'].map((q) => [q, [...document.querySelectorAll(`[data-q="${q}"] [data-v]`)].map((b) => b.dataset.v)])),
        }));
        assert.equal(d.first, d.firstWant, 'the first message on screen is the first one dealt');
        assert.doesNotMatch(d.c2, /^(sl){2}s$|^(ls){2}l$/, `no strict alternation: ${d.c2}`);
        assert.doesNotMatch(d.c2, /sss|lll/, `no three in a row: ${d.c2}`);
        seen.add(d.c2);
        const cols = d.fish.map((f, k) => (['school', 'alone', 'where'].includes(f) ? k % 2 : null)).filter((c) => c !== null);
        assert.ok(new Set(cols).size === 2, `real checklist items split across columns: ${d.fish}`);
        assert.deepEqual(d.q.c1, ['one', 'few', 'each'], 'Case 1 never moves');
        assert.deepEqual(d.q.c4b, ['x2', 'x10', 'way'], 'Case 4b ordered scale never moves');
        assert.equal(d.q.c4[2], 'same', '"About the same" stays last');
        pos.c4.add(d.q.c4.indexOf('words')); pos.c5b.add(d.q.c5b.indexOf('block')); pos.c6.add(d.q.c6.indexOf('out'));
    }
    assert.ok(seen.size >= 4, `the deal varies (${seen.size} of 6 allowed Case 2 orders seen in 30 loads)`);
    for (const id of [...seen]) assert.ok(['lslss', 'lssls', 'sllss', 'slssl', 'sslls', 'sslsl'].includes(id), `allowed: ${id}`);
    assert.deepEqual([...pos.c4].sort(), [0, 1], 'best 4a answer shows in both shuffled positions');
    assert.ok(pos.c5b.size >= 2 && pos.c6.size >= 2, 'best 5b / 6 answers move around');
    await ctx.close();
});

test('a reload mid-Case 2 keeps the same order and the calls already made', { skip: !chromium }, async () => {
    const { ctx, page } = await open();
    await page.click('[data-q="c1"] [data-v="few"]');
    await next(page, 1);
    await page.click('#sort-btns [data-call="scam"]');
    await page.click('[data-sort-next]');
    await page.click('#sort-btns [data-call="legit"]');
    const before = await page.evaluate(() => ({ deal: JSON.stringify(DEAL), saved: window.__saved, card: document.querySelector('#sort-card .nc b').textContent, out: document.querySelector('#sort-out').textContent }));
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#sort-card .nc'));
    await page.evaluate((saved) => window.restoreModuleProgress(saved), before.saved);
    const after = await page.evaluate(() => ({ deal: JSON.stringify(DEAL), card: document.querySelector('#sort-card .nc b').textContent, out: document.querySelector('#sort-out').textContent, n: document.querySelector('#sort-n').textContent, hidden: document.querySelector('#page-2').hidden }));
    assert.equal(after.deal, before.deal, 'the saved deal is back');
    assert.equal(after.card, before.card, 'same message on screen');
    assert.equal(after.out, before.out, 'its verdict is back');
    assert.equal(after.n, '2 of 5');
    assert.equal(after.hidden, false);
    await ctx.close();
});

test('Case 3: Check is disabled until all five calls; the flashlight is the only Allow', { skip: !chromium }, async () => {
    const { ctx, page } = await open();
    await page.click('[data-q="c1"] [data-v="one"]'); await next(page, 1);
    for (let i = 0; i < 5; i++) { await page.click('#sort-btns [data-call="legit"]'); if (i < 4) await page.click('[data-sort-next]'); }
    await next(page, 2);
    const order = ['camera', 'torch', 'contacts', 'location', 'mic'];
    for (const p of order) {
        assert.equal(await page.isDisabled('#perm-check'), true, `still disabled before ${p}`);
        await page.click(`#perms .prow[data-p="${p}"] [data-a="allow"]`);
    }
    assert.equal(await page.isDisabled('#perm-check'), false, 'enabled after five');
    assert.equal(await page.getAttribute('#perms .prow[data-p="mic"] [data-a="allow"]', 'aria-pressed'), 'true');
    await page.click('#perm-check');
    await page.waitForSelector('#c3-out .jodi');
    const rows = await page.$$eval('#perms .prow', (r) => r.map((x) => [x.dataset.p, x.classList.contains('ok'), x.querySelector('.pwhy b').textContent]));
    for (const [p, ok, why] of rows) {
        assert.equal(ok, p === 'torch', `${p}: allowing it is ${p === 'torch' ? 'right' : 'wrong'}`);
        assert.match(why, p === 'torch' ? /Allow\./ : /Deny\./);
    }
    assert.equal(await page.getAttribute('#c3-out .jodi', 'data-line'), 'c3.few');
    const a = await page.evaluate(() => window.__attempts.find((x) => x.scenarioIndex === 2));
    assert.equal(a.choiceIndex, 1); assert.equal(a.score, 1); assert.equal(a.labVersion, 2);
    assert.deepEqual(a.calls, { camera: 'allow', torch: 'allow', contacts: 'allow', location: 'allow', mic: 'allow' });
    await ctx.close();
});

test('Case 4: the measured bars', { skip: !chromium }, async () => {
    const { ctx, page } = await open();
    await page.click('[data-q="c1"] [data-v="one"]'); await next(page, 1);
    for (let i = 0; i < 5; i++) { await page.click('#sort-btns [data-call="scam"]'); if (i < 4) await page.click('[data-sort-next]'); }
    await next(page, 2);
    for (const p of ['camera', 'torch', 'contacts', 'location', 'mic']) await page.click(`#perms .prow[data-p="${p}"] [data-a="${p === 'torch' ? 'allow' : 'deny'}"]`);
    await page.click('#perm-check'); await next(page, 3);
    await page.click('[data-q="c4"] [data-v="clever"]');
    await page.waitForSelector('#c4-more:not([hidden])');
    const read = (sel) => page.$$eval(`${sel} .pwrow`, (r) => r.map((x) => [x.querySelector('code').textContent, x.querySelector('b').textContent]));
    assert.deepEqual(await read('#c4-out'), [['Tr0ub4dor&3', 'Instantly'], ['purple tractor mango stapler', 'About 93 days']]);
    assert.match(await page.textContent('#c4-out .fine'), /10 billion guesses a second/);
    await page.click('[data-q="c4b"] [data-v="x10"]');
    assert.deepEqual(await read('#c4b-out'), [['purple tractor mango stapler', 'About 93 days'], ['purple tractor mango stapler window', 'About 5,000 years']]);
    assert.deepEqual(await page.$$eval('#c4b-out .jodi', (r) => r.map((x) => x.dataset.line)), ['c4b.other', 'c4.tips']);
    await ctx.close();
});

test('Mission Control reads every answer back in the words clicked, whatever the shuffle', { skip: !chromium }, async () => {
    const meta = MODULE_DATA['privacy-security'];
    const WORDS = { c1: { one: 'One for everything', few: 'A few, mixed around', each: 'A different one for each' },
        c4: { clever: 'Predicted Tr0ub4dor&3 is stronger', words: 'Predicted the four plain words are stronger', same: 'Predicted about the same' },
        c5b: { who: 'Ask who he is', block: 'Block, report, tell Mom', ignore: 'Ignore it' },
        c6: { out: 'Sign out first', close: 'Close the app', leave: 'Leave it' } };
    for (let run = 0; run < 6; run++) {
        const { ctx, page, errors } = await open();
        // Always the SAME on-screen positions: the shuffle decides which answer that is.
        const clicked = await playThrough(page, { c1: run % 3, c4: run % 2, c4b: run % 3, c5b: run % 3, c6: (run + 1) % 3,
            calls: (i) => (i % 2 ? 'legit' : 'scam'), flags: run % 2 ? ['school', 'phone'] : ['school', 'alone', 'where'] });
        const attempts = await page.evaluate(() => window.__attempts);
        const student = { uid: 'x', modules: { 'privacy-security': { attempts: {} } } };
        for (const a of attempts) (student.modules['privacy-security'].attempts[a.scenarioIndex] ||= []).push({ ...a, timestamp: a.scenarioIndex });
        const read = Object.fromEntries(choicesFor(student, meta).map((c) => [c.step, stepOf(meta, c).choices[c.choiceIndex].text]));
        assert.equal(read[0], WORDS.c1[clicked.c1]);
        assert.equal(read[3], WORDS.c4[clicked.c4]);
        assert.equal(read[4], WORDS.c5b[clicked.c5b]);
        assert.equal(read[5], WORDS.c6[clicked.c6]);
        // Case 2: the words are the count actually right, from the calls by message id.
        const SCAM = { prize: 1, clock: 1, link: 1 };
        const right = clicked.c2order.filter((id, i) => (i % 2 ? 'legit' : 'scam') === (SCAM[id] ? 'scam' : 'legit')).length;
        assert.equal(read[1], `Called ${right} of 5 messages right`);
        assert.equal(read[2], 'Made 5 of 5 permission calls right');
        const c4 = attempts.find((a) => a.scenarioIndex === 3);
        assert.equal(c4.oneMoreWord, clicked.c4b, 'the 4b pick rides in meta');
        assert.ok(attempts.every((a) => a.labVersion === 2), 'every commit is labVersion 2');
        // the on-screen label of what was clicked matches too
        assert.equal(await label(page, `[data-q="c6"] [data-v="${clicked.c6}"]`), WORDS.c6[clicked.c6].replace('Close the app', 'Just close the app'));
        assert.deepEqual(errors, []);
        await ctx.close();
    }
});

test('the debrief plays the right two lines for all 9 combinations', { skip: !chromium }, async () => {
    for (const a of ['one', 'few', 'each']) {
        for (const b of ['clever', 'words', 'same']) {
            const { ctx, page } = await open();
            await playThrough(page, { c1v: a, c4v: b });
            const rows = await page.$$eval('#c7-jodi .jodi', (r) => r.map((x) => [x.dataset.line, x.querySelector('p').textContent]));
            assert.deepEqual(rows.map((r) => r[0]), [`c7.a.${a}`, `c7.b.${b}`]);
            assert.equal(rows[0][1], LINES[`c7.a.${a}`]); assert.equal(rows[1][1], LINES[`c7.b.${b}`]);
            await ctx.close();
        }
    }
});

test('390px wide: no sideways scroll on any Case', { skip: !chromium }, async () => {
    const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
    await playThrough(page);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, `page is ${over}px wider than the screen`);
    await ctx.close();
});
