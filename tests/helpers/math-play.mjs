// A student in Math with Jodi (AA-227), for tests/math-with-jodi-walk.test.mjs: goes through any lesson and any practice set,
// getting everything right or missing on purpose. The answers come from the page's own question (window.__cur, window.mod2);
// whether those answers are true is scripts/math-with-jodi/'s job, not this one's. `how: 'keys'` never uses the mouse.
export const SIZES = { laptop: { width: 1366, height: 650 }, small: { width: 1000, height: 560 }, phone: { width: 390, height: 844 } };

// What is wrong with the screen right now: [] when nothing is. A whole question fits a laptop's screen; a phone may scroll.
export const problems = (page, { fits = true } = {}) => page.evaluate((fits) => {
    const out = [], d = document.documentElement, c = document.querySelector('.card'), nav = document.querySelector('.ab-bar');
    if (d.scrollWidth > innerWidth) out.push(`scrolls sideways by ${d.scrollWidth - innerWidth}`);
    if (c && c.scrollWidth - c.clientWidth > 1) out.push('something is wider than its card');
    if (/undefined|NaN|null|\{\d/.test(document.querySelector('#app').innerText)) out.push('broken text');
    if (fits && document.body.classList.contains('play') && d.scrollHeight - innerHeight > 1) out.push(`needs ${d.scrollHeight - innerHeight} px of scrolling`);
    if (!nav || !nav.offsetHeight || nav.getBoundingClientRect().top < -1) out.push('the site nav is not on the screen');
    return out;
}, fits);

// Teach it live (AA-282). What is cut off or broken on the live board, or on a student's seat: [] when nothing is. Beside each
// other, the picture and the panel each fit without scrolling; in one column (`tall`) the page may scroll, never sideways.
export const liveProblems = (page, { tall = false } = {}) => page.evaluate((tall) => {
    const out = [], seat = document.querySelector('.lk-seat:not([hidden])'), sides = seat ? [seat.querySelector('#lk-scr')] : ['#ll-scene', '#ll-body'].map((s) => document.querySelector(s)).filter((e) => e.offsetHeight);
    if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
    for (const e of sides) {
        const n = e.id, box = e.getBoundingClientRect(), css = getComputedStyle(e), r = { left: box.left + parseFloat(css.paddingLeft), right: box.right - parseFloat(css.paddingRight) }, all = [...e.querySelectorAll('*')].filter((x) => !x.closest('.sr') && !x.parentElement.closest('svg') && x.getClientRects().length);
        if (!tall && e.scrollHeight - e.clientHeight > 1) out.push(`${n} is cut by ${e.scrollHeight - e.clientHeight}`);
        if (all.some((x) => { const b = x.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); })) out.push(`${n}: something is wider than its side`);
        if (all.some((x) => x.matches('svg.v') && x.getBoundingClientRect().height < 24)) out.push(`${n}: a picture is squashed`);
        if (/undefined|NaN|null|\{\d|<sup|&lt;/.test(e.innerText)) out.push(`${n}: broken text`);
    }
    if (seat && !tall && document.documentElement.scrollHeight - innerHeight > 1) out.push(`the seat needs ${document.documentElement.scrollHeight - innerHeight} px of scrolling`);
    for (const b of seat ? [] : document.querySelectorAll('#ll-foot button:not([hidden]), #ll-ctl button')) { const r = b.getBoundingClientRect(); if (!r.height) continue; if (r.top < 0 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.height < 43.5) out.push(`a button is cut off: ${b.textContent}`); }
    return out;
}, tall);

export function player(page, { how = 'mouse', look = async () => {} } = {}) {
    const keys = how === 'keys';
    // Tab to it, the way a person without a mouse would, then press it.
    const press = async (sel, n = 0) => {
        if (!keys) return page.locator(sel).nth(n).click();
        for (let i = 0; i < 90; i++) { if (await page.evaluate(([s, k]) => document.activeElement === document.querySelectorAll(s)[k], [sel, n])) return page.keyboard.press('Enter'); await page.keyboard.press('Tab'); }
        throw new Error(`the keyboard never reaches ${sel} (${n})`);
    };
    const type = async (v) => { for (const c of String(typeof v === 'number' ? +v.toFixed(8) : v)) await page.keyboard.press(c); };
    const times = async (n, f) => { for (let i = 0; i < n; i++) await f(); };
    const cur = () => page.evaluate(() => { const c = window.__cur, i = c.it; return { id: c.id, t: c.t, I: { ...i.input, opts: undefined }, k: i.input.kind, ans: i.ans, rc: i.rc, form: i.form, want: i.want, q: i.q, seed: i.from.seed, opts: (i.input.opts || []).map((o) => !!o.ok) }; });
    const slide = (x) => page.evaluate((v) => { const r = document.querySelector('.slide input'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); }, x);
    async function right(b) {
        const { k, ans: a, I } = b;
        if (k === 'choice') {
            const i = b.opts.indexOf(true); if (!keys) return press('.opts button', i);
            await page.focus('.opts [tabindex="0"]'); if (!i) return page.keyboard.press('Space'); return times(i, () => page.keyboard.press('ArrowRight'));
        }
        if (k === 'int' || k === 'num') return type(a);
        if (k === 'frac') {
            if (b.form === 'mixed' && a.n > a.d) {
                const w = Math.floor(a.n / a.d), r = a.n % a.d, g = await page.evaluate(([x, y]) => G.gcd(x, y) || 1, [r, a.d]);
                await page.keyboard.press('ArrowLeft'); await type(w); if (r) { await page.keyboard.press('Space'); await type(r / g); await page.keyboard.press('/'); await type(a.d / g); } return;
            }
            await type(a.n); await page.keyboard.press('/'); return type(a.d);
        }
        if (k === 'pair') { await type(a[0]); await page.keyboard.press(','); return type(a[1]); }
        if (k === 'point') { for (const [d, i] of [[a[0], 0], [a[1], 1]]) await times(Math.abs(d), () => press(`[data-m="${i ? `0,${d < 0 ? -1 : 1}` : `${d < 0 ? -1 : 1},0`}"]`)); if (!a[0] && !a[1]) { await press('[data-m="0,1"]'); await press('[data-m="0,-1"]'); } return; }
        if (k === 'mark') return slide(Math.round((a - I.a) / I.step));
        if (k === 'tape') return keys ? times(a.n, () => press('.slide [data-d="1"]')) : slide(a.n);
        if (k === 'hund') { await times(Math.floor(a / 10), () => press('[data-d="10"]')); return times(a % 10, () => press('[data-d="1"]')); }
        if (k === 'order') { for (const x of a) await press(`.chips [data-c="${x}"]`); return; }
        if (k === 'solve') { await press('.ops [data-i="0"]'); if (I.a !== 1) await press('.ops [data-i="2"]'); return; }
        if (k === 'level') { const m = I.v.reduce((x, y) => x + y, 0) / I.v.length; for (const s of [-1, 1]) for (const [i, v] of I.v.entries()) await times(s < 0 ? Math.max(0, v - m) : Math.max(0, m - v), () => press(`[data-g="${i},${s}"]`)); return; }
        if (k === 'build') { if (I.trade) return press('[data-t]'); for (const [i, n] of [Math.floor(a / 100), Math.floor(a / 10) % 10, a % 10].entries()) await times(n, () => press(`[data-d="${i},1"]`)); return; }
        if (k === 'array') { for (const [i, c] of ['r', 'k'].entries()) await times(b.rc[i] - 1, () => press(`[data-d="${c},1"]`)); return; }
        if (k === 'deal') return times(a, () => press('[data-a="1"]'));
        if (k === 'shade') { for (let i = 0; i < a; i++) await press('.plank button', i); return; }
        throw new Error(`no way to answer ${k}`);
    }
    async function wrong(b) {
        const { k, ans: a, I } = b;
        if (k === 'choice') return press('.opts button', b.opts.indexOf(false));
        if (k === 'int' || k === 'num') return type(98765);
        if (k === 'frac') { await type(97); await page.keyboard.press('/'); return type(98); }
        if (k === 'pair') { await type(97); await page.keyboard.press(','); return type(98); }
        if (k === 'point') return times(a[0] === 0 && a[1] === 1 ? 2 : 1, () => press('[data-m="0,1"]'));
        if (k === 'mark') { const at = Math.round((a - I.a) / I.step); return slide(at ? at - 1 : 1); }
        if (k === 'tape') return times(a.n === 1 ? 2 : 1, () => press('.slide [data-d="1"]'));
        if (k === 'order') { for (const x of [...a].reverse()) await press(`.chips [data-c="${x}"]`); return; }
        if (k === 'array') return press('[data-d="r,1"]');
        if (k === 'build') return press('[data-d="0,1"]');
        if (k === 'shade') return times(a === 1 ? 2 : 1, async () => press('.plank button', await page.locator('.plank [aria-pressed=true]').count()));
        if (k === 'hund') return press(a === 1 ? '[data-d="10"]' : '[data-d="1"]');
        return right(b);   // solve and level have no wrong answer to check
    }
    const settle = () => page.waitForTimeout(30);
    return {
        press, right, wrong, cur, type,
        async lesson(id) {
            await page.waitForSelector('.card'); const n = await page.evaluate((m) => window.mod2(m).beats.length, id);
            for (let at = 0; at < n; at++) {
                const b = await page.evaluate(([m, i]) => { const x = window.mod2(m).beats[i]; return { kind: x.k, steps: (x.steps || []).length, I: x.input ? { ...x.input, opts: undefined } : null, k: x.input && x.input.kind, ans: x.ans, rc: x.rc, form: x.form, opts: x.input && x.input.opts ? x.input.opts.map((o) => !!o.ok) : [] }; }, [id, at]);
                await settle(); await look(`${id} part ${at + 1}`);
                if (b.kind === 'words') await press('#nx');
                else if (b.kind === 'show') for (let i = 0; i < b.steps; i++) { if (i) { await settle(); await look(`${id} part ${at + 1} step ${i + 1}`); } await press('#nx'); }
                else {
                    if (b.kind === 'do') { await right(b); await press('#ck'); await page.waitForSelector('.sheet.ok', { timeout: 3000 }).catch(() => { throw new Error(`${id} part ${at + 1}: the right answer is not taken`); }); } else await press('.pick button', at % 2);
                    await settle(); await look(`${id} part ${at + 1} answered`); await press('#ck');
                }
            }
            await page.waitForSelector('.stopcard.done');
        },
        // One set of ten. Returns each first try: what the page should have counted.
        async set({ miss = false, each = async () => {} } = {}) {
            const tries = []; let last = null;
            for (let i = 0; i < 20; i++) {
                await page.waitForSelector('.card.q, .stopcard.done'); if (!await page.locator('.card.q').count()) return tries;
                await settle(); const c = await cur(); if (c.seed === last) throw new Error('the same question twice'); last = c.seed; const again = (await page.locator('.tag').innerText()) === 'Another one like before', tag = `${c.id} ${c.t}`;
                await look(tag); await each(c, i);
                if (miss && !['solve', 'level'].includes(c.k)) {
                    await wrong(c); await press('#ck'); await settle(); await look(`${tag} missed`);
                    if (await page.locator('.sheet.ok').count()) throw new Error(`${tag}: a wrong answer was taken`);
                    if (await page.locator('.sheet strong', { hasText: 'Almost.' }).count()) { if (!again) tries.push([c.id, c.t, c.seed, null]); } else if (!again) tries.push([c.id, c.t, c.seed, false]);
                    for (let k = 0; k < 4 && (await page.locator('#ck').innerText()) === 'Check'; k++) { if (c.k === 'choice' && await page.locator('.opts button[aria-checked=true]:disabled').count()) await press('.opts button:not(:disabled)', 0); await press('#ck'); await settle(); if (k === 2) await right(c); }
                    await look(`${tag} shown`);
                } else {
                    await right(c); await press('#ck'); await page.waitForSelector('.sheet.ok', { timeout: 3000 }).catch(async () => { throw new Error(`${tag}: the right answer is not taken: ${c.q} ${JSON.stringify(c.ans)} ${await page.locator('.sheet').innerText()}`); });
                    if (!again) tries.push([c.id, c.t, c.seed, true]); await look(`${tag} right`);
                }
                await press('#ck');
            }
            throw new Error('a set that never ends');
        },
    };
}
