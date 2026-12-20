// EL AMANECER WALK (AA-94, EA-C, 2026-12-20): Historia 5 played from ▶ to the end screen the way a
// student does, in headless Chromium at 1440×810 and 390×844.
//
//   npm run test:el-amanecer-walk
//
// The story clock is moved to just before each stop (the film is ten minutes long), then every stop
// is done by clicking what a student clicks: the headlamp finds, the picture questions, the explore taps, Katy's
// two rocks. It must reach the end screen with all 12 stops done, `historia_done` sent, and no page
// error. On the way it checks the four EA-C fixes:
//   1. FLASHING. Nothing in scenes.js writes an opacity at one decimal (a full-screen fade then
//      moves in ten visible steps). Chapter 1's opening, chapter 5's dawn and chapter 6's cut to the
//      road are sampled every 0.1 s: the frame's darkness overlay never moves more than a few
//      percent between samples, the camera scale never jumps, and through chapter 6's cut the
//      forest stays whole under the road as it fades in.
//   2. GLOSSES. A caption's dotted word opens its English on a tap and on Enter, and the spoken
//      line (the text with its {frase|gloss} braces dropped) is still in lines.json.
//   3. LA ROCA GRANDE. At "Toca la roca grande" exactly one thing is called la roca grande; it is
//      drawn at least twice as wide and twice as tall as every other rock in the row; no two rocks
//      touch; every other rock is marked wrong and the big one right. Then la roca gris.
//   4. THE GUANACO. From the bushes to the edge of the picture its feet stay on the trail line and
//      it never changes size.
// axe (WCAG A/AA) finds nothing on a caption with glosses, a picture question or a rock stop,
// apart from the 2.2 target-size finding that was there before (see axe() below).
//
// Everything is served from public/. Firebase, telemetry and the MP3s are blocked, so nothing is
// written anywhere and every line is read instead of heard (the page's own fallback).
// Skips (does not fail) without Playwright. AMANECER_SHOTS=<dir> saves a screenshot of each fixed
// scene at each size.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const skip = chromium ? false : 'Playwright with Chromium is not installed';
const SHOTS = process.env.AMANECER_SHOTS || '';
const AXE_PATH = (() => { try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; } })();
const AXE = AXE_PATH && existsSync(AXE_PATH) ? readFileSync(AXE_PATH, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const REPO = fileURLToPath(new URL('../', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const SIZES = [{ width: 1440, height: 810 }, { width: 390, height: 844 }];
const SCENES = readFileSync(join(ROOT, 'espanol/el-amanecer/scenes.js'), 'utf8');

let srv, base, browser;
before(async () => {
    if (skip) return;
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

test('scenes.js never writes an opacity at one decimal', () => {
    assert.equal((SCENES.match(/opacity="\$\{F\(/g) || []).length, 0, 'an opacity written with F() moves in steps of 10%: use O()');
});

async function open(viewport, opts = {}) {
    const ctx = await browser.newContext({ viewport, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (u.host !== new URL(base).host) return route.abort();
        if (u.pathname === '/js/auth-core.js' || u.pathname === '/js/telemetry.js' || u.pathname.endsWith('.mp3')) return route.abort();
        return route.continue();
    });
    await page.goto(`${base}/espanol/el-amanecer/`);
    await page.waitForFunction(() => window.TL && window.ST);
    return { ctx, page, errors };
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// Hold the film on one moment of a chapter (no stop opens while it is paused).
const hold = async (page, ch, t) => {
    await page.evaluate(([ch, t]) => { const x = TL.find((x) => x.c.id === ch); ST.playing = false; ST.stop = null; ST.T = x.start + t; }, [ch, t]);
    await frame(page);
};
async function axe(page, where) {
    if (!AXE) return;
    await page.evaluate(AXE);
    const r = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
    // Known before EA-C and logged in its Steward notes: WCAG 2.2 AA's 24px target size (2.5.8) fails on
    // the seven 14px chapter dots, and at phone width on the small hotspots. 2.1 AA, the floor, has
    // no such rule. EA-C added none (main had more). Any other finding fails.
    const found = r.violations.filter((v) => v.id !== 'target-size').map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target.join(' ')) }));
    assert.deepEqual(found.map((v) => `${v.id}: ${v.nodes.join(' | ')}`), [], `axe at ${where}`);
}
const shot = async (page, name, vp) => { if (!SHOTS) return; await mkdir(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `${name}-${vp.width}.png`) }); };

for (const vp of SIZES) {
    test(`flashing: fades move smoothly and the forest stays under the road (${vp.width}px)`, { skip }, async () => {
        const { ctx, page, errors } = await open(vp);
        // every full-frame black/white rect over the picture, summed, at one moment
        const veil = () => page.evaluate(() => [...document.querySelectorAll('#sv rect[width="1600"][height="900"]')]
            .filter((r) => /^#(000|fff|05070F|02040A|01030A)$/i.test(r.getAttribute('fill') || '') && !r.getAttribute('mask'))
            .reduce((a, r) => a + (+r.getAttribute('opacity') || 0), 0));
        for (const [ch, t0, t1] of [['c1', 1.1, 3.2], ['c5', 5, 46]]) {
            let prev = null;
            for (let t = t0; t <= t1; t += 0.1) {
                await hold(page, ch, t);
                const v = await veil();
                if (prev != null) assert.ok(Math.abs(v - prev) < 0.08, `${ch} at ${t.toFixed(1)}s: the dark veil moved ${Math.abs(v - prev).toFixed(3)} in a tenth of a second`);
                prev = v;
            }
        }
        // chapter 5: the camera push never jumps
        let prevS = null;
        for (let t = 90; t <= 97; t += 0.1) {
            await hold(page, 'c5', t);
            const s = await page.evaluate(() => { const g = document.querySelector('#sv g[transform^="translate(800 400) scale("]'); return g ? +g.getAttribute('transform').match(/scale\(([\d.]+)\)/)[1] : null; });
            assert.ok(s != null, 'chapter 5 camera group not found');
            if (prevS != null) assert.ok(Math.abs(s - prevS) < 0.004, `c5 at ${t.toFixed(1)}s: the camera scale jumped from ${prevS} to ${s}`);
            prevS = s;
        }
        // chapter 6: the road fades in over a whole forest
        let prevO = 0;
        for (let t = 57.1; t < 62; t += 0.1) {
            await hold(page, 'c6', t);
            const st = await page.evaluate(() => { const road = document.querySelector('#Lpost > g[opacity]'); return { forest: document.getElementById('Lbg').childElementCount, group: getComputedStyle(document.getElementById('Lbg')).opacity, road: road ? +road.getAttribute('opacity') : null }; });
            assert.ok(st.forest > 50 && st.group === '1', `c6 at ${t.toFixed(1)}s: the forest is not whole under the road`);
            assert.ok(st.road != null && st.road >= prevO && st.road - prevO < 0.08, `c6 at ${t.toFixed(1)}s: the road went from ${prevO} to ${st.road}`);
            prevO = st.road;
        }
        await hold(page, 'c6', 59.5); await shot(page, 'c6-forest-to-road', vp);
        await hold(page, 'c5', 23.5); await shot(page, 'c5-dawn', vp);
        assert.deepEqual(errors, []);
        await ctx.close();
    });

    test(`reduced motion: no photo flash in chapter 2 (${vp.width}px)`, { skip }, async () => {
        const flash = (page) => page.evaluate(() => !!document.querySelector('#sv circle[fill="#FFFBEA"]'));
        const a = await open(vp);
        await hold(a.page, 'c2', 79.75);
        assert.equal(await flash(a.page), true, 'the photo glow is drawn at 79.75s');
        await a.ctx.close();
        const b = await open(vp, { reduced: true });
        await hold(b.page, 'c2', 79.75);
        assert.equal(await flash(b.page), false, 'reduced motion still shows the photo flash');
        await b.ctx.close();
    });

    test(`the walk: ▶ to the end screen, with the rock and guanaco checks (${vp.width}px)`, { skip, timeout: 240000 }, async () => {
        const { ctx, page, errors } = await open(vp);
        const lines = new Set(JSON.parse(readFileSync(join(REPO, 'scripts/espanol-audio/el-amanecer.lines.json'), 'utf8')).lines?.map((l) => l.text) || []);
        const stopNow = () => page.evaluate(() => ST.stop ? { ch: ST.stop.x.c.id, type: ST.stop.s.type, t: ST.stop.s.t, ans: ST.stop.s.ans, need: ST.stop.s.need, items: (ST.stop.s.items || []).map((i) => i.spot) } : null);
        const last = (type) => page.evaluate((type) => EVENTS.filter((e) => e.type === type).pop(), type);
        // a tap is the element's own click (as in presentar-walk): the scene redraws its hotspots after every find, so a
        // pointer aimed at the old button can miss
        const click = async (sel) => { await page.waitForSelector(sel, { state: 'attached', timeout: 10000 }); await page.evaluate((sel) => document.querySelector(sel).click(), sel); await frame(page); };
        // move the clock to just before the next stop of the chapter in play, or to its end
        const toNext = async () => {
            await page.evaluate(() => { const x = TL.find((x) => ST.T >= x.start && ST.T < x.start + x.c.dur) || TL[TL.length - 1]; const s = (x.c.stops || []).find((s) => !ST.done[x.c.id + '@' + s.t]); ST.playing = true; ST.T = Math.max(ST.T, x.start + (s ? s.t : x.c.dur) - 0.25); });
        };

        await page.click('#big');
        let done = 0, rocks = 0, glossed = false, guanaco = false;
        for (let guard = 0; guard < 40; guard++) {
            if (await page.evaluate(() => ST.fin)) break;
            await toNext();
            await page.waitForFunction(() => ST.stop || ST.fin, null, { timeout: 1500 }).catch(() => {});
            const st = await stopNow();
            if (!st) { await page.waitForTimeout(150); continue; }

            if (st.type === 'lamp') {
                for (let i = 0; i < st.items.length; i++) {
                    await page.waitForFunction((i) => ST.stop && ST.stop.i === i && !ST.stop.wait, i, { timeout: 15000 });
                    await page.focus(`#hs [data-spot="${st.items[i]}"]`); // the lamp follows the keyboard
                    await frame(page);
                    await click(`#hs [data-spot="${st.items[i]}"]`);
                }
            } else if (st.type === 'choose') {
                if (st.ch === 'c2') { await shot(page, 'c2-que-animal-es', vp); await axe(page, 'the chapter 2 picture question'); }
                await click(`#ov [data-opt="${st.ans}"]`);
                await page.waitForSelector('#ov [data-go]');
                await click('#ov [data-go]');
            } else if (st.type === 'explore') {
                const ids = await page.$$eval('#hs [data-spot]', (els) => els.map((e) => e.dataset.spot));
                for (const id of ids.slice(0, st.need)) await click(`#hs [data-spot="${id}"]`);
                await page.waitForSelector('#ov [data-go]');
                await click('#ov [data-go]');
            } else if (st.type === 'pick') {
                rocks++;
                const spots = await page.$$eval('#hs [data-spot]', (els) => els.map((e) => ({ id: e.dataset.spot, label: e.getAttribute('aria-label') })));
                assert.ok(!spots.some((s) => s.id === 'rocas'), 'the "las rocas" area is a tap target again: it covers the rocks inside it');
                assert.equal(spots.filter((s) => s.label === 'la roca grande').length, 1, `exactly one thing is called la roca grande: ${JSON.stringify(spots)}`);
                assert.equal(spots.filter((s) => s.label === 'la roca gris').length, 1, 'exactly one thing is called la roca gris');
                // what is DRAWN: the rocks' own boxes, on screen
                const boxes = await page.$$eval('#sv [data-rock]', (els) => els.map((e) => { const p = e.querySelector('path').getBoundingClientRect(); return { id: e.dataset.rock, x: p.left, r: p.right, w: p.width, h: p.height }; }));
                const big = boxes.find((b) => b.id === 'rB');
                assert.ok(big, 'rB is drawn');
                for (const b of boxes) {
                    if (b.id === 'rB') continue;
                    assert.ok(big.w >= 2 * b.w && big.h >= 2 * b.h, `la roca grande (${big.w.toFixed(0)}×${big.h.toFixed(0)}) is not twice the size of ${b.id} (${b.w.toFixed(0)}×${b.h.toFixed(0)})`);
                }
                const row = boxes.slice().sort((a, b) => a.x - b.x);
                for (let i = 1; i < row.length; i++) assert.ok(row[i].x > row[i - 1].r, `${row[i - 1].id} and ${row[i].id} touch`);
                await shot(page, st.ans === 'rB' ? 'c4-toca-la-roca-grande' : 'c4-toca-la-roca-gris', vp);
                if (st.ans === 'rB') await axe(page, 'the rock stop');
                // every other rock is wrong and leaves the stop open; the answer is right and ends it
                for (const s of spots.filter((s) => s.id !== st.ans)) {
                    await click(`#hs [data-spot="${s.id}"]`);
                    const ev = await last('historia_pause_answer');
                    assert.deepEqual([ev.pick, ev.correct], [s.id, false], `${s.id} (${s.label}) should be marked wrong`);
                    assert.ok(await stopNow(), 'a wrong rock closed the stop');
                }
                await click(`#hs [data-spot="${st.ans}"]`);
                const ev = await last('historia_pause_answer');
                assert.deepEqual([ev.pick, ev.correct], [st.ans, true], `${st.ans} should be marked right`);
            }
            await page.waitForFunction(() => !ST.stop, null, { timeout: 20000 });
            done++;

            // 2. glosses, on the first caption after the headlamp search (chapter 1, "¡Ya está!")
            if (st.ch === 'c1' && !glossed) {
                glossed = true;
                await hold(page, 'c1', 69);
                const g = await page.$$eval('#ov .cap .g', (els) => els.map((e) => [e.textContent, e.dataset.en]));
                assert.deepEqual(g, [['¡Ya está!', "Done! That's it!"]], 'the gloss on "¡Ya está!"');
                await click('#ov .cap .g');
                assert.equal(await page.$eval('#ov .cap .g .tip', (e) => e.textContent), "Done! That's it!");
                await shot(page, 'c1-gloss', vp);
                await axe(page, 'a caption with an open gloss');
                await page.focus('#ov .cap .g'); await page.keyboard.press('Enter');
                assert.equal(await page.$('#ov .cap .g .tip'), null, 'Enter closes the gloss');
                assert.equal((await last('historia_gloss_tap')).item, '¡Ya está!');
                if (lines.size) assert.ok(lines.has('¡Ya está! Ahora, el sendero.'), 'the spoken line lost its words');
                await page.evaluate(() => { ST.playing = true; });
            }
            // 4. the guanaco, right after "¿Qué animal es?"
            if (st.ch === 'c2' && !guanaco) {
                guanaco = true;
                const H = await page.$eval('#f', (f) => { const r = f.getBoundingClientRect(); return { top: r.top, h: r.height, right: r.right }; });
                const feet = H.top + (522 / 900) * H.h; // the trail line in scenes.js (TY+2)
                const seen = [];
                for (let t = 50.4; t <= 58; t += 0.2) {
                    await hold(page, 'c2', t);
                    const g = await page.evaluate(() => { const e = document.querySelector('#sv [data-a="guanaco"]'); if (!e) return null; const body = e.querySelector('ellipse[rx="40"][ry="17"]').getBoundingClientRect(), sh = e.querySelector('ellipse').getBoundingClientRect(); return { shadowY: sh.top + sh.height / 2, bodyW: body.width, bodyY: body.top + body.height / 2, x: body.left }; });
                    if (!g) continue;
                    seen.push({ t, ...g });
                    assert.ok(Math.abs(g.shadowY - feet) < 0.006 * H.h, `at ${t.toFixed(1)}s the guanaco's feet are ${(g.shadowY - feet).toFixed(1)}px off the trail line`);
                    if (Math.abs(t - 54.6) < 0.05) await shot(page, 'c2-guanaco-on-the-trail', vp);
                }
                assert.ok(seen.length > 20 && seen[0].t < 50.7, 'the guanaco was not found coming out of the bushes');
                const w = seen.map((s) => s.bodyW), y = seen.map((s) => s.bodyY);
                assert.ok(Math.max(...w) - Math.min(...w) < 0.02 * Math.max(...w), 'the guanaco changes size as it walks');
                assert.ok(Math.max(...y) - Math.min(...y) < 0.004 * H.h, 'the guanaco rises or sinks as it walks');
                assert.ok(seen[seen.length - 1].x > H.right - 0.02 * H.h || seen[seen.length - 1].t < 57.3, 'the guanaco does not leave along the trail');
                await hold(page, 'c2', 57.4);
                assert.equal(await page.$('#sv [data-a="guanaco"]'), null, 'the guanaco is still drawn after it has left');
                await page.evaluate(() => { const x = TL.find((x) => x.c.id === 'c2'); ST.T = x.start + 50.3; ST.playing = true; });
            }
        }
        assert.equal(await page.evaluate(() => ST.fin), true, 'the story did not reach its end');
        assert.equal(done, 12, 'stops done');
        assert.equal(rocks, 2, 'rock stops');
        assert.ok(glossed && guanaco, 'the gloss and guanaco checks ran');
        const ev = await page.evaluate(() => EVENTS.map((e) => e.type));
        assert.equal(ev.filter((e) => e === 'historia_done').length, 1);
        assert.equal(ev.filter((e) => e === 'historia_stop_done').length, 12);
        assert.equal(await page.$eval('#ov .ttl .t', (e) => e.textContent), '¡Muy bien!');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
