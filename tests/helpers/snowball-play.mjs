// Plays The Snowball (AA-291) the way walk2.py did for the approved build: by dragging, by keyboard alone or with "Move it for
// me", with the layout rules checked on each screen.
import { createRequire } from 'node:module';

export const ID = 'snowball', PAGE = '/simulations/snowball/';
export const SNOW = createRequire(import.meta.url)('../../public/simulations/snowball/model.js');

// What is wrong with this screen: [] when nothing is.
export const problems = (page) => page.evaluate(() => {
    const out = [], q = (s) => document.querySelector(s), R = (e) => e.getBoundingClientRect(), shown = (e) => !!e && !e.closest('[hidden]') && R(e).width > 0 && getComputedStyle(e).display !== 'none';
    const S = R(q('#stage')), row = R(q('.lr-row')), bar = q('.ab-bar') ? R(q('.ab-bar')) : { bottom: 0 };
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways');
    if (scrollY) out.push('page scrolled');
    if (row.top < bar.bottom - 1) out.push('the row is under the menu');
    if (S.top < row.bottom - 1) out.push('the field is under the row');
    // One thing on top of another. The picture runs under them all, so the ball is held to the words and controls too.
    const parts = ['#say', '#acts', '#dock', '#auto', '#ex', '#note', '#grab', '#cover', '#wrap'].filter((s) => shown(q(s))).map((s) => [s, q(s)]);
    for (const [n, e] of parts) { const r = R(e); if (r.left < S.left - 1 || r.right > S.right + 1 || r.top < S.top - 1 || r.bottom > S.bottom + 1) out.push(`${n} is cut off`); }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const [a, x] = parts[i], [b, y] = parts[j], A = R(x), B = R(y), w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        // The explanation is opened on top of the field on purpose.
        if (w > 1 && h > 1 && !(a === '#note' && b === '#grab')) out.push(`${a} is on ${b}`);
    }
    const wrap = q('#wrap'); if (shown(wrap) && wrap.scrollHeight > wrap.clientHeight + 1) out.push('the last screen scrolls');
    if (shown(q('#cover')) && R(q('#start')).bottom > Math.min(innerHeight, S.bottom)) out.push('Start is off the screen');
    document.querySelectorAll('#stage button, #stage a, #stage input, #grab').forEach((e) => { if (!shown(e)) return; const r = R(e); if (e.id === 'ex') { if (r.height < 24) out.push('small target #ex'); return; } if (r.height < 43.5 || r.width < 43.5) out.push(`small target ${e.id || e.textContent.slice(0, 20)}`); if (e.matches('button,a') && e.scrollWidth > e.clientWidth + 1) out.push(`words cut in ${e.id || e.textContent.slice(0, 20)}`); });
    // Words drawn on the picture: on the canvas, clear of the words around it, and not on each other.
    const T = window.__snow.words, top = shown(q('#say')) ? R(q('#say')).bottom - S.top : 0;
    for (const t of T) { const W = `"${t.s}"`; if (t.x < -1 || t.x + t.w > S.width + 1) out.push(`${W} runs off the side`); if (t.y + t.h > S.height + 1) out.push(`${W} runs off the bottom`);
        if (t.y < top - 1) out.push(`${W} is under Jodi's words`);
        for (const [n, e] of parts) { if (['#grab', '#say', '#note', '#wrap'].includes(n)) continue; const r = R(e), w = Math.min(r.right - S.left, t.x + t.w) - Math.max(r.left - S.left, t.x), h = Math.min(r.bottom - S.top, t.y + t.h) - Math.max(r.top - S.top, t.y); if (w > 1 && h > 1) out.push(`${n} is on ${W}`); } }
    const G = window.__snow.tags; G.forEach((a, i) => { if (a.x < 0 || a.x + a.w > S.width || a.y + a.h > S.height) out.push(`tag ${i} is cut off`); G.slice(i + 1).forEach((b) => { if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1) out.push('a tag is on a tag'); }); });
    const drag = q('#grab span'); if (shown(drag) && !q('#grab').hidden) { const r = R(drag); for (const t of T) if (t.s !== 'your guess' && r.left - S.left < t.x + t.w - 1 && r.right - S.left > t.x + 1 && r.top - S.top < t.y + t.h - 1 && r.bottom - S.top > t.y + 1) out.push(`Drag is on "${t.s}"`); }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j], w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 2 && h > 2) out.push(`"${a.s}" is on "${b.s}"`); }
    return out;
});

export const open = async (page, base, q = '') => { await page.goto(`${base}${PAGE}${q}`); await page.waitForSelector('html[data-ready]', { state: 'attached' }); };
export const events = (page) => page.evaluate(() => window.__events || []);

// The one move there is: the snowball to the end of its trail.
export async function move(page, how) {
    if (how === 'drag') {
        const q = await page.locator('#grab').boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2;
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 4 }); await page.mouse.move(x + 1900, y, { steps: 12 }); await page.mouse.up();
    } else if (how === 'keys') {
        await page.focus('#grab');
        for (let i = 0; i < 80 && await page.evaluate(() => window.__snow.view.live); i++) await page.keyboard.press('ArrowRight');
    } else { await page.click('#auto'); await page.waitForFunction(() => !window.__snow.view.live && !window.__snow.busy); }
    if (await page.evaluate(() => window.__snow.view.live)) throw new Error(`${how}: the snowball did not get there`);
}
// A button: pressed with a click, or found with Tab and pressed with Enter by a student with no mouse.
export async function press(page, how, sel) {
    if (how !== 'keys') return page.click(sel);
    for (let i = 0; i < 60; i++) { if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), sel)) return page.keyboard.press('Enter'); await page.keyboard.press('Tab'); }
    throw new Error(`Tab never reaches ${sel}`);
}
export async function set(page, how, v) {
    if (how === 'keys') {
        await page.focus('#slider');
        for (let i = 0; i < 90; i++) { const n = Number(await page.inputValue('#slider')); if (n === v) return; await page.keyboard.press(n < v ? 'ArrowRight' : 'ArrowLeft'); }
        throw new Error(`the slider never reached ${v}`);
    }
    await page.locator('#slider').fill(String(v));
}

/* The whole lesson. `right` answers all three counted questions right the first time; without it they are all missed first.
   `look(page, name)` runs on every screen. `until` stops before that screen's name. */
export async function play(page, { how = 'drag', right = false, look = async () => {}, from = 'cover', until = '' } = {}) {
    const at = async (n) => { if (n === until) return true; await page.waitForTimeout(60); await look(page, n); return false; };
    const act = (sel = '#acts .go') => press(page, how, sel);
    const parts = {
        async cover() { if (await at('cover')) return 1; await act('#start'); },
        async grow() {
            if (await at('grow')) return 1; await move(page, how); if (await at('pick')) return 1;
            await act(`.picks button:nth-of-type(${right ? 2 : 1})`); if (await at('picked')) return 1; await move(page, how); if (await at('sixty')) return 1; await act(); if (await at('why')) return 1; await act();
        },
        async race() {
            if (await at('race')) return 1; await move(page, how); if (await at('sam wins')) return 1;
            for (const [v, n] of right ? [[5800, 'tie']] : [[3000, 'short'], [7000, 'over'], [0, 'tie']]) {
                if (v) { await set(page, how, v); if (await at(`${n}: set`)) return 1; await move(page, how); } else await act('#acts .ghost');
                if (await at(n)) return 1;
            }
            await act();
        },
        async race2() {
            if (await at('race30')) return 1;
            for (const [v, n] of right ? [[3300, 'tie30']] : [[1800, 'short30'], [3300, 'tie30']]) { await set(page, how, v); if (await at(`${n}: set`)) return 1; await move(page, how); if (await at(n)) return 1; }
            await act();
        },
        async debt() {
            if (await at('debt')) return 1; await move(page, how); if (await at('gone')) return 1; await act(); if (await at('faster')) return 1;
            for (const [v, n] of right ? [[160, 'in time']] : [[120, 'slow'], [160, 'in time']]) { await set(page, how, v); if (await at(`${n}: set`)) return 1; await move(page, how); if (await at(n)) return 1; }
            await act(); await at('wrap');
        },
    };
    const order = Object.keys(parts);
    for (const k of order.slice(order.indexOf(from))) if (await parts[k]()) return;
}
