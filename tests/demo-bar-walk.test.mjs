// THE DEMO BAR NEVER COVERS A BUTTON (AA-179, DM2), on the BUILT /demo/ (sample data only, no
// emulators, no network off the local server):
//
//   node scripts/build-demo.mjs && npm run test:demo-bar-walk
//
// Every item in the registry (Labs, Challenges, Skills Labs, Simulations, Games, Español, Videos),
// the dashboard and a teacher's class, at 1366x650 and 390x780, with the "Viewing as" bar open,
// showing What to try, and minimized:
//   - every button, link and answer choice can be brought fully clear of the bar: on the first
//     screen and on the next few, as a visitor presses on into the lesson;
//   - the bar still says this is a demo and who it is, stays on screen, and stays small: no
//     lesson's own styles change its height or fonts.
// The Dig plays through Case 1, and Start It plays past Help Marcus, both ways, with real clicks
// on what is on screen. Skips (does not fail) without Playwright or without a built demo.
// DEMO_BAR_SHOTS=<dir> saves screenshots.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { serve } from '../scripts/demo-seed/serve.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const built = existsSync(join(PUBLIC, 'demo/mock/boot.js'));
const skip = !chromium ? 'Playwright with Chromium is not installed' : !built ? 'no built demo (run: node scripts/build-demo.mjs)' : false;
const SHOTS = process.env.DEMO_BAR_SHOTS || '';
const SIZES = [[1366, 650], [390, 780]];
const STATES = ['open', 'tip', 'min'];
const DEEP = 5;   // screens past the first
const LESSONS = JSON.parse(readFileSync(join(PUBLIC, 'data/modules-registry.json'), 'utf8')).modules.map((m) => [m.id, m.url]);
const DIG = '/simulations/the-dig/', START = '/jsh/skills-labs/start-it-plan-it-finish-it/';

let srv, browser;
before(async () => {
    if (skip) return;
    srv = await serve(PUBLIC);
    browser = await chromium.launch();
    if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) await srv.close(); });

async function visit(path, [width, height], persona = 's-return') {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    await ctx.route('**/*', (r) => {
        const u = r.request().url();
        return u.startsWith(srv.base) || u.startsWith('data:') || u.startsWith('blob:') ? r.continue() : r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
    await page.goto(`${srv.base}/demo/?persona=${persona}`);
    await page.waitForSelector('#aa-bar .bar', { timeout: 30000 });
    if (path) { await page.goto(`${srv.base}/demo${path}`); await page.waitForSelector('#aa-bar .bar', { timeout: 30000 }); }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    return { ctx, page, errors };
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`) }); };

async function setBar(page, state) {
    await page.evaluate((want) => {
        const b = document.getElementById('aa-bar').shadowRoot.querySelector('.bar');
        const press = (a) => b.querySelector(`[data-a="${a}"]`).click();
        if (b.classList.contains('min') !== (want === 'min')) press('min');
        if (want !== 'min' && b.classList.contains('open') !== (want === 'tip')) press('tip');
    }, state);
    await page.waitForTimeout(80);
    // With less motion a lesson's own styles make every change a .01ms transition, so the room for the
    // bar arrives with the next frame drawn: on a busy machine that can be later than 80ms.
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
}

// What the bar covers: each control is brought as far into view as the page lets it.
const covered = (page) => page.evaluate(() => {
    const host = document.getElementById('aa-bar'), top = host.getBoundingClientRect().top;
    const at = [scrollX, scrollY], out = [];
    let seen = 0;
    for (const e of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, label, summary, [role="button"], [role="radio"], [role="option"], [onclick]')) {
        if (e.disabled || e.closest('[inert], [aria-hidden="true"]') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (!e.getBoundingClientRect().width) continue;
        e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        const r = e.getBoundingClientRect();
        if (r.right <= 0 || r.left >= innerWidth || r.bottom <= 0) continue;   // parked off screen (a skip link)
        seen++;
        // Taller than the room there is: its top half has to clear.
        const low = r.height > top ? r.top + r.height / 2 : r.bottom;
        if (low > top + 1) out.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.getAttribute('aria-label') || e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40)}" ends at ${Math.round(low)}, the bar starts at ${Math.round(top)}`);
    }
    scrollTo({ left: at[0], top: at[1], behavior: 'instant' });
    return { out, seen };
});

// Short, whole, on screen, in its own font, and it says so.
const LIMIT = { 1366: { open: 48, tip: 110, min: 40 }, 390: { open: 90, tip: 210, min: 50 } };
async function barIsItself(page, state, where) {
    const b = await page.evaluate(() => {
        const host = document.getElementById('aa-bar'), bar = host.shadowRoot.querySelector('.bar'), r = host.getBoundingClientRect(), i = bar.getBoundingClientRect();
        const vis = (q) => { const e = bar.querySelector(q); return e.checkVisibility() && e.getBoundingClientRect().height > 8 ? e.textContent : ''; };
        return { text: vis('.w b') + ' | ' + vis('.aa-banner'), h: i.height, bottom: Math.round(r.bottom), left: i.left, right: i.right, H: document.documentElement.clientHeight, W: innerWidth, font: getComputedStyle(bar).fontSize + ' ' + getComputedStyle(bar).fontFamily.split(',')[0], over: bar.scrollWidth - bar.clientWidth };
    });
    assert.match(b.text, /^Viewing as: .+ \| Demo with sample students\. Nothing here is real or saved\.$/, `${where}: the bar says it is a demo`);
    assert.ok(b.h <= LIMIT[b.W < 700 ? 390 : 1366][state], `${where}: the bar is ${b.h}px tall`);
    assert.ok(b.over <= 0 && b.left >= 0 && b.right <= b.W + 1, `${where}: the bar fits across (${JSON.stringify(b)})`);
    assert.equal(b.font, '13px "Atkinson Hyperlegible Next"', `${where}: the bar keeps its own font`);
}

async function clear(page, where, { bar = false } = {}) {
    const bad = [];
    let most = 0;
    for (const s of STATES) {
        await setBar(page, s);
        if (bar) await barIsItself(page, s, `${where}, ${s}`);
        const c = await covered(page);
        most = Math.max(most, c.seen);
        bad.push(...c.out.map((x) => `${where}, ${s}: ${x}`));
    }
    await setBar(page, 'open');
    return { bad, most };
}

// Press on: Start, Next and the like first, else the first control not pressed yet (an answer).
const pressOn = (page, done) => page.evaluate((did) => {
    const GO = /^(start|play|begin|skip|next|continue|let.?s|got it|check|lock|submit|enter|ready|open|empezar|siguiente|entrar|comenzar|vamos|jugar|continuar)/i;
    const name = (e) => (e.id || '') + '|' + (e.getAttribute('aria-label') || e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const all = [...document.querySelectorAll('button, [role="button"], [onclick], input[type="radio"], label')].filter((e) => !e.disabled && e.getAttribute('aria-disabled') !== 'true'
        && !e.closest('nav, header, footer, .nav-shell, .site-nav, [inert], [aria-hidden="true"]') && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0 && !did.includes(name(e)));
    const text = (e) => (e.textContent || '').trim();
    const e = all.find((x) => GO.test(text(x))) || all[0];
    if (!e) return null;
    const n = name(e);
    // A drawing's part (an SVG with onclick) has no click() of its own.
    e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    return n;
}, done);

const run = { skip, timeout: 180000 };
describe('the demo bar', { concurrency: 4 }, () => {
    const pages = [...LESSONS, ['dashboard', ''], ['class', '/#class', 't-free']];
    for (const [id, path, who] of pages) test(`${id}: nothing is under the bar`, run, async () => {
        assert.ok(typeof path === 'string', `${id} has a page`);
        const bad = [];
        for (const size of SIZES) {
            const { ctx, page } = await visit(path, size, who);
            try {
                const first = await clear(page, `${id} ${size[0]}`, { bar: true });
                assert.ok(first.most > 0, `${id} ${size[0]}: found controls to check`);
                bad.push(...first.bad);
                await shot(page, `${id}-${size[0]}`);
                const did = [], home = page.url().split('#')[0];
                if (LESSONS.some((l) => l[0] === id)) for (let i = 1; i <= DEEP; i++) {
                    const n = await pressOn(page, did);
                    if (!n) break;
                    did.push(n);
                    await page.waitForTimeout(450);
                    if (page.url().split('#')[0] !== home) break;   // it led to another page
                    bad.push(...(await clear(page, `${id} ${size[0]}, after "${did.map((d) => d.split('|')[1].slice(0, 20)).join(' > ')}"`)).bad);
                }
            } finally { await ctx.close(); }
        }
        assert.deepEqual(bad, []);
    });

    test('styles a script adds make room too, and settle', run, async () => {
        const { ctx, page } = await visit(DIG, SIZES[0]);
        try {
            const r = await page.evaluate(async () => {
                const st = document.createElement('style'); st.textContent = '.t-full{position:fixed;inset:0}.t-tall{height:100vh;flex:none}'; document.head.append(st);
                const mk = (c, css) => { const d = document.createElement('div'); d.className = c; if (css) d.style.cssText = css; document.body.append(d); return d; };
                const els = [mk('t-full'), mk('t-tall'), mk('', 'position:fixed;left:0;bottom:0;height:20px;width:20px')];
                let n = 0; const mo = new MutationObserver((m) => { n += m.length; });
                await new Promise((ok) => setTimeout(ok, 100));
                els.forEach((e) => mo.observe(e, { attributes: true }));
                await new Promise((ok) => setTimeout(ok, 300));
                return { room: innerHeight, full: els[0].getBoundingClientRect().bottom, tall: els[1].getBoundingClientRect().height, low: els[2].getBoundingClientRect().bottom, n };
            });
            assert.ok(r.room < 650 && r.room > 590, `the room is ${r.room}`);
            assert.deepEqual([r.full, Math.round(r.tall), r.low, r.n], [r.room, r.room, r.room, 0]);
        } finally { await ctx.close(); }
    });

    // A real click, at the middle of the control, on whatever is there.
    const tap = async (page, sel, what) => {
        const el = page.locator(sel).first();
        await el.waitFor({ state: 'visible', timeout: 20000 });
        // To the middle, as a person would: on a phone The Dig's own footer can sit over its last answer.
        await el.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const hit = await el.evaluate((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === t || e.contains(t) || (t ? t.id || t.className || t.tagName : 'nothing'); });
        assert.equal(hit, true, `${what}: ${sel} is under ${hit}`);
        await el.click();
    };
    for (const size of SIZES) for (const state of ['open', 'min']) {
        const where = `${size[0]}x${size[1]}, bar ${state}`;
        test(`The Dig through Case 1 (${where})`, run, async () => {
            const { ctx, page, errors } = await visit(DIG, size);
            try {
                await setBar(page, state);
                await tap(page, '#skip', where);
                await page.waitForSelector('#lock');
                await tap(page, 'label:has(input[name="g"][value="no"])', where);
                await page.waitForFunction(() => !document.getElementById('lock').disabled);
                // Its row sticks to the bottom of a phone's screen: above the bar, without scrolling.
                const [lock, bar] = await page.evaluate(() => ['lock', 'aa-bar'].map((id) => document.getElementById(id).getBoundingClientRect().toJSON()));
                assert.ok(lock.bottom <= bar.top && lock.top > 0, `${where}: Lock in my guess is in view (${lock.bottom}, bar ${bar.top})`);
                await shot(page, `dig-lock-${size[0]}-${state}`);
                await tap(page, '#lock', where);
                await tap(page, '#next', where);
                await page.waitForFunction(() => /^Case 2 of/.test((document.querySelector('#pbody .tag') || {}).textContent || ''), null, { timeout: 15000 });
                assert.deepEqual(errors, []);
            } finally { await ctx.close(); }
        });
        test(`Start It past Help Marcus (${where})`, run, async () => {
            const { ctx, page, errors } = await visit(START, size);
            try {
                await setBar(page, state);
                if (state === 'open') {
                    // Switch person, from inside a lesson: every card is there, teachers too.
                    await page.click('#aa-bar [data-a="switch"]');
                    const cards = await page.$$eval('#aa-pp li', (els) => els.map((e) => [e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), getComputedStyle(e).position, getComputedStyle(e).transform].join()));
                    assert.ok(cards.length > 8 && cards.every((c) => c === 'true,static,none'), `${where}: the picker's cards ${JSON.stringify(cards)}`);
                    await page.keyboard.press('Escape');
                }
                await tap(page, '[data-lv="1"]', where);
                // With less motion the film waits for Next; its last button is Help Marcus.
                let helped = false;
                for (let i = 0; i < 80 && !helped; i++) {
                    const go = page.locator('#fgo');
                    if (await go.isVisible()) {
                        helped = /Help Marcus/.test(await go.textContent());
                        if (helped) { await shot(page, `help-marcus-${size[0]}-${state}`); await barIsItself(page, state, where); }
                        await tap(page, '#fgo', where);
                    }
                    await page.waitForTimeout(450);
                }
                assert.ok(helped, 'Help Marcus came up');
                await tap(page, '#pile [data-k]', where);
                await page.waitForTimeout(450);
                await tap(page, '#act .go', where);
                await shot(page, `start-it-play-${size[0]}-${state}`);
                assert.deepEqual(errors, []);
            } finally { await ctx.close(); }
        });
    }
});
