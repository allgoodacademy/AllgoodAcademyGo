// Plays Talking Through Conflict (AA-255) the way walk.py did for the approved build: every reply, look-back and new scene,
// with the layout rules checked on each screen.
import { createRequire } from 'node:module';

export const ID = 'talking-through-conflict', PAGE = `/simulations/${ID}/`;
export const LEVELS = createRequire(import.meta.url)(`../../public/simulations/${ID}/model.js`);
export const SLUGS = ['ask-first', 'called-a-name', 'speak-up', 'ask-for-it', 'take-feedback'];

// Every way a level's conversation can go: lists of reply numbers.
export function paths(L) {
    const out = [];
    const go = (k, q) => { const x = L.n[k] || L.n[`${k}-${L.vars[0]}`]; if (x.end) out.push(q); else x.r.forEach((r, i) => go(r[1], [...q, i])); };
    go('hi', []);
    return out;
}

// What is wrong with this screen: [] when nothing is.
export const problems = (page) => page.evaluate(() => {
    const o = new Set(), v = innerHeight, W = innerWidth, q = (s) => document.querySelector(s).getBoundingClientRect(), top = q('.nav-shell').bottom || 0;
    if (document.documentElement.scrollHeight > v + 1 || scrollY) o.add('page scrolls');
    const H = document.querySelector('#home');
    if (!H.hidden) { H.querySelectorAll('*').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (r.bottom > v + 1 || r.top < top - 1 || r.right > W + 1)) o.add('home cut'); }); if (H.scrollHeight > H.clientHeight + 1) o.add('home cut'); return [...o]; }
    const S = q('#stage'), w = q('#who');
    if (q('#tray').bottom > v + 1) o.add('tray off page');
    if (q('#top').top < top - 1) o.add('strip under the bar');
    document.querySelectorAll('.b,#file').forEach((e) => { const r = e.getBoundingClientRect(); if (r.top < S.top - 1 || r.bottom > S.bottom + 1 || r.right > W) o.add('bubble cut'); if (r.left < w.left + w.width * .68 && r.right > w.left + w.width * .32 && r.top < w.top + w.height * .64 && r.bottom > w.top + w.height * .25) o.add('covers face'); });
    document.querySelectorAll('#tray *, #top *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.bottom > v + 1 || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1)) o.add('tray cut'); });
    document.querySelectorAll('#app button').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (r.width < 43.5 || r.height < 43.5)) o.add(`small button ${e.id || e.className}`); });
    // The lesson's own words: the site's skill line at the end is not one of them.
    const n = `${[...document.querySelectorAll('#say > :not([data-skill-finish])')].map((e) => e.innerText).join(' ')} ${document.querySelector('#tray').innerText}`.trim().split(/\s+/).length;
    // The wrap is the one screen a student reads slowly: the approved level 1 has 85 words with the light bulb open.
    if (n > (document.querySelector('.can') ? 85 : 62)) o.add(`words ${n}`);
    return [...o];
});

export const open = async (page, base, level = '') => { await page.goto(`${base}${PAGE}${level ? `?level=${level}` : ''}`); await page.waitForSelector('html[data-ready]', { state: 'attached' }); };

/* One level to its wrap. `script`: reply numbers for the talk, then the first answer (or `pick(kind, ids)`). `look(page, kind, heading)`
   runs on every screen; `press` can use the keyboard; `retry` presses "Try a different line here" once. Returns the taps. */
export async function play(page, lv, { script = [], look = async () => {}, press = (s) => page.click(s), pick, retry = false, from = 'home', until = '' } = {}) {
    let taps = 0; script = [...script];
    if (from === 'home') { await look(page, 'home', ''); await press(`.lv [data-i="${lv}"]`); }
    for (;;) {
        const st = await page.evaluate(() => ({ k: document.querySelector('#re') ? 'back' : document.querySelector('#app .r') ? 'choose' : document.querySelector('.can') ? 'wrap' : 'told', h: document.querySelector('#tray h1').textContent }));
        await look(page, st.k, st.h);
        if (until && (st.k === until || st.h === until)) return taps;
        if (st.k === 'wrap') { if (await page.locator('#src').count()) { await press('#src'); await look(page, 'source', st.h); } return taps; }
        taps++;
        if (st.k === 'back') {
            for (let j = 0, n = await page.locator('.dots button').count(); j < n; j++) { await press(`.dots [data-j="${j}"]`); await look(page, 'back', `line ${j + 1}`); }
            if (retry) { retry = false; await press('.dots [data-j="0"]'); await press('#re'); } else await press('#nx');
        } else if (st.k === 'choose') {
            const ids = await page.locator('#app .r button').evaluateAll((a) => a.map((b) => b.dataset.id));
            const id = script.length && st.h === 'What do you say?' ? String(script.shift()) : pick ? pick(st.h, ids) : ids[0];
            await press(`#app .r [data-id="${id}"]`);
        } else await press('#go');
    }
}
export const events = (page) => page.evaluate(() => window.__events || []);
