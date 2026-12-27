// MATH WITH JODI, Jodi's voice in Level 1 (AA-271), in a real browser: all 20 lines at 1366 x 650, 1000 x 560 and 390 x 844 (each plays its own
// clip, stops when the screen changes, and nothing is covered or pushed off), Read and Hear, the speaker, the first tap, the
// keyboard, axe, the screens with no voice controls, and a site with no clips. No emulator: npm run test:math-with-jodi-voice.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { problems, SIZES } from './helpers/math-play.mjs';

const require = createRequire(import.meta.url), { MODS } = require('../scripts/lib/math-with-jodi.js');
let chromium; try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const ROOT = fileURLToPath(new URL('../public/', import.meta.url)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const skip = chromium ? false : 'Playwright with Chromium is not installed', MANIFEST = JSON.parse(readFileSync(join(ROOT, 'assets/audio/math-with-jodi/manifest.json'), 'utf8'));
const L1 = MODS.filter((m) => m.lv === 1), SHOTS = process.env.LIVE_SHOTS || '';
let srv, browser, base;
const up = () => (base = base || (async () => {
    srv = createServer(async (q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; try { const f = normalize(join(ROOT, p)); if (!f.startsWith(ROOT)) throw new Error('outside'); const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r)); browser = await chromium.launch(); return `http://127.0.0.1:${srv.address().port}/jsh/math-with-jodi/`;
})());
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

// A visitor. `heard` is every clip the page started; `events` is what it would have sent.
async function visitor({ size = 'laptop', clips = true, choice = null, touch = false } = {}) {
    const url = await up(), ctx = await browser.newContext({ viewport: SIZES[size], reducedMotion: 'reduce', hasTouch: touch }), page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(10000); page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => { const u = r.request().url(); return !u.startsWith(url.slice(0, 20)) || /auth-core|telemetry/.test(u) ? r.abort() : !clips && u.includes('manifest.json') ? r.fulfill({ status: 404 }) : r.continue(); });
    await page.addInitScript((c) => {
        try { if (c && !localStorage.getItem('aa_jodi_voice')) localStorage.setItem('aa_jodi_voice', c); } catch (e) { /* about:blank */ }
        window.heard = []; window.events = []; window.AuthCore = {}; window.Telemetry = { init() {}, step() {}, complete() {}, track: (n, m) => window.events.push([n, m]) };
        const A = window.Audio; window.Audio = function () { return (window.player = new A()); };
        const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return play.call(this).then((x) => { window.heard.push(new URL(this.src).pathname); return x; }); };
    }, choice);
    const go = async (h) => { await page.goto('about:blank'); await page.goto(url + h); await page.waitForFunction(() => window.MathJodi); };
    const heard = (id) => page.waitForFunction((f) => window.heard.at(-1) === f && !window.player.paused, MANIFEST[id], { timeout: 5000 }).catch(() => { throw new Error(`${id} did not play`); });
    const silent = () => page.evaluate(() => window.player.paused);
    const shown = () => page.evaluate(() => ['hear', 'jvoice'].filter((x) => { const e = document.getElementById(x); return e && e.getClientRects().length; }));
    return { ctx, page, errors, go, heard, silent, shown, count: () => page.evaluate(() => window.heard.length), events: () => page.evaluate(() => window.events.filter((e) => e[0] === 'audio_mode').map((e) => e[1].mode)) };
}
// Everything a student needs on this screen is really on top where it is drawn. On a phone a long question scrolls under the bar at the foot, as it always has.
const covered = (page) => page.evaluate(() => [...document.querySelectorAll('.who .jodi,.who p,#hear,#jvoice,#flag,.top .x,.card h1,.pick button')].filter((e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !h || !(e === h || e.contains(h)); }).map((e) => `covered: ${e.id || e.className || e.tagName}`));
const small = (page) => page.evaluate(() => ['hear', 'jvoice'].map((x) => document.getElementById(x).getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
const axe = async (page, name) => { await page.addScriptTag({ content: readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8') }); assert.deepEqual(await page.evaluate(async () => (await window.axe.run('#app', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`)), [], name); };
// From the first screen of a lesson to its second "ask" screen, by the page's own buttons. She is silent on every screen between.
async function toPart5(v, id) {
    const p = v.page; await p.click('.pick button'); assert.equal(await v.silent(), true, `${id}: answering stops her`); await p.click('#ck');
    const beats = MODS.find((m) => m.id === id).beats;
    for (let at = 1; at < 4; at++) {
        assert.deepEqual([await v.silent(), await v.shown()], [true, []], `${id} part ${at + 1}: no voice`);
        if (beats[at].k === 'do') { await p.evaluate(([l, i]) => { location.hash = `#q=${l}:${i}`; }, [id, 5]); return p.waitForSelector('.pick button:not(:disabled)'); }
        for (let i = 0; i < (beats[at].steps || [1]).length; i++) await p.click('#nx');
    }
}

for (const size of Object.keys(SIZES)) test(`all 20 lines: each plays, stops, and leaves the question whole (${size})`, { skip, timeout: 120000 }, async () => {
    const todo = L1.map((m) => m.id), bad = [];
    const walk = async () => {
        const v = await visitor({ size }), p = v.page;
        for (let id; (id = todo.shift());) try {
            await v.go(`#${id}`); await p.click('[data-go$="-learn"]');
            for (const part of [1, 5]) {
                if (part === 5) await toPart5(v, id); await v.heard(`${id}.${part}`); assert.deepEqual(await v.shown(), ['hear', 'jvoice']);
                for (const x of await problems(p, { fits: size !== 'phone' })) bad.push(`${id}.${part}: ${x}`); if (await small(p)) bad.push(`${id}.${part}: a button under 44 px`);
                for (const x of await covered(p)) bad.push(`${id}.${part}: ${x}`); if (SHOTS) { await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: join(SHOTS, `${size}-${id}-${part}.png`) }); }
            }
            await p.click('.top .x'); await p.waitForSelector('.stopcard'); assert.equal(await v.silent(), true, `${id}: leaving stops her`);
        } catch (e) { bad.push(`${id}: ${e.message.slice(0, 300)}`); }
        bad.push(...v.errors); await v.ctx.close();
    };
    await Promise.all([walk(), walk(), walk()]); assert.deepEqual(bad, []);
});

test('Read: nothing plays on its own; Hear plays the line and stops it; the speaker switches, saves and sends audio_mode', { skip, timeout: 60000 }, async () => {
    const v = await visitor({ choice: 'read' }), p = v.page; await v.go('#place'); await p.click('[data-go$="-learn"]'); await p.waitForSelector('#hear:not([hidden])'); await p.waitForTimeout(400);
    assert.deepEqual([await v.count(), await p.getAttribute('#jvoice', 'aria-pressed')], [0, 'false']); await axe(p, 'Read');
    await p.click('#hear'); await v.heard('place.1'); assert.equal(await p.getAttribute('#hear', 'aria-pressed'), 'true'); await axe(p, 'playing');
    await p.click('#hear'); assert.deepEqual([await v.silent(), await p.getAttribute('#hear', 'aria-pressed'), await v.events()], [true, 'false', []]);
    await p.click('#jvoice'); await v.heard('place.1'); assert.deepEqual([await p.getAttribute('#jvoice', 'aria-pressed'), await p.evaluate(() => localStorage.getItem('aa_jodi_voice'))], ['true', 'listen']);
    await p.click('#jvoice'); assert.deepEqual([await v.silent(), await p.evaluate(() => localStorage.getItem('aa_jodi_voice')), await v.events()], [true, 'read', ['listen', 'read']]);
    await p.click('#hear'); await v.heard('place.1'); await p.waitForFunction(() => document.querySelector('#hear').getAttribute('aria-pressed') === 'false', null, { timeout: 12000 });   // it ends by itself
    assert.deepEqual(v.errors, []); await v.ctx.close();
});

for (const [name, tap, touch] of [['mouse', (p) => p.mouse.click(300, 200), false], ['finger', (p) => p.touchscreen.tap(300, 200), true], ['keyboard', (p) => p.keyboard.press('Tab'), false]]) test(`a lesson opened from its link waits for the first tap (${name})`, { skip, timeout: 60000 }, async () => {
    const v = await visitor({ touch }), p = v.page; await v.go('#place-learn'); await p.waitForSelector('#hear:not([hidden])'); await p.waitForTimeout(500); assert.equal(await v.count(), 0, 'the browser holds it');
    assert.equal(await p.getAttribute('#hear', 'aria-pressed'), 'false'); await tap(p); await v.heard('place.1'); assert.deepEqual(v.errors, []);
    // When the first tap is the answer itself, she stays quiet: the line asks for a guess they already made.
    await v.go('#place-learn'); await p.waitForSelector('#hear:not([hidden])'); await p.waitForTimeout(300); const n = await v.count(); touch ? await p.tap('.pick button') : await p.click('.pick button'); await p.waitForTimeout(400); assert.equal(await v.count(), n); await v.ctx.close();
});

test('keyboard and screen reader: both buttons are reached, named and pressed', { skip, timeout: 60000 }, async () => {
    const v = await visitor({ choice: 'read' }), p = v.page; await v.go('#facts-learn'); await p.waitForSelector('#hear:not([hidden])');
    const reach = async (id) => { for (let i = 0; i < 60; i++) { if (await p.evaluate((x) => document.activeElement.id === x, id)) return; await p.keyboard.press('Tab'); } throw new Error(`the keyboard never reaches ${id}`); };
    assert.equal(await p.getByRole('button', { name: 'Hear Jodi', exact: true }).count(), 1); assert.equal(await p.getByRole('button', { name: "Jodi's voice", exact: true }).count(), 1);
    await reach('hear'); await p.keyboard.press('Enter'); await v.heard('facts.1'); await p.keyboard.press('Space'); assert.equal(await v.silent(), true);
    await reach('jvoice'); await p.keyboard.press('Space'); await v.heard('facts.1'); assert.equal(await p.getAttribute('#jvoice', 'aria-pressed'), 'true');
    assert.ok(await p.evaluate(() => !!(document.querySelector('#jvoice').compareDocumentPosition(document.querySelector('#flag')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'the speaker comes before the flag'); await v.ctx.close();
});

test('no voice controls in practice, paper, the board or Levels 2 to 10; practice keeps its own sound button', { skip, timeout: 60000 }, async () => {
    const v = await visitor(), p = v.page; for (const h of ['', '#place', '#place-practice', '#place-paper', '#place-teach', ...MODS.filter((m, i) => m.lv > 1 && MODS[i - 1].lv < m.lv).map((m) => `#${m.id}-learn`)]) { await v.go(h); await p.mouse.click(5, 300); await p.waitForTimeout(120); assert.deepEqual([h, await v.shown(), await v.count()], [h, [], 0]); }
    assert.equal(new Set(MODS.map((m) => m.lv)).size, 10); await v.go('#place-practice'); await p.click('#snd'); assert.deepEqual([await p.innerText('#snd'), await v.events()], ['Sound off', []]); await p.click('#snd'); assert.equal(await p.innerText('#snd'), 'Sound on'); assert.deepEqual(v.errors, []); await v.ctx.close();
});

test('no clips: nothing about sound shows, and the lesson plays as before', { skip, timeout: 60000 }, async () => {
    const v = await visitor({ clips: false }), p = v.page; await v.go('#place'); await p.click('[data-go$="-learn"]'); await p.waitForTimeout(400); assert.deepEqual(await v.shown(), []); assert.deepEqual(await problems(p), []);
    await toPart5(v, 'place'); assert.deepEqual([await v.shown(), await v.count(), v.errors], [[], 0, []]); await v.ctx.close();
});

test('a page opened to check one question can be heard, and saves and sends nothing', { skip, timeout: 60000 }, async () => {
    const v = await visitor({ choice: 'read' }), p = v.page; await v.go('#q=place:5'); await p.waitForSelector('#jvoice:not([hidden])'); await p.click('#jvoice'); await v.heard('place.5'); assert.deepEqual([await p.evaluate(() => localStorage.getItem('aa_jodi_voice')), await v.events()], ['read', []]); await v.ctx.close();
});
