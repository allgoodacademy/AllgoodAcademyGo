// PLAYS ESPAÑOL, LEVEL 1 (AA-268) the way a student does: looks at the screen, presses what is there. Every press is a real
// one, so a button that is covered, hidden or off the page stops the walk. Used by tests/nivel-1-walk.test.mjs.
//   miss(where, id)  true = answer this one wrong the first time (where: 'cp', 'r2', …)
//   look(key)        called on each new kind of screen
//   The course's own test speed (st.fast) is on: clips at double speed, short waits. The lock on Seguir is tested on its own.
import assert from 'node:assert/strict';

/* The student's own calendar, moved forward: only the date the course reads for a practice day, so sign-in keeps real time. */
export const clock = (ctx) => ctx.addInitScript(() => {
    const real = Date.prototype.toDateString;
    Date.prototype.toDateString = function () { let n = 0; try { n = +localStorage.getItem('walk-day') || 0; } catch (e) { /* about:blank */ } const d = new Date(+this); d.setDate(d.getDate() + n); return real.call(d); };
});
export const setDay = (page, n) => page.evaluate((d) => localStorage.setItem('walk-day', d), n);
/* global st, P, AT */
export const ready = async (page) => { await page.waitForFunction(() => window.AT && document.querySelector('#m').children.length, null, { timeout: 30000 }); await page.evaluate(() => { st.fast = true; P.auto = false; }); };
export const at = (page) => page.evaluate(() => AT);
export const LETTERS = ['Z', 'Q', 'X', 'Ñ'];

const next = (page, missed) => page.evaluate(([done, letters]) => {
    document.querySelectorAll('[data-walk]').forEach((x) => x.removeAttribute('data-walk'));
    const q = (s) => [...document.querySelectorAll(`#m ${s}`)].filter((e) => e.getClientRects().length && !e.disabled), $ = (s) => document.querySelector(s);
    const go = (e, x = {}) => { e.setAttribute('data-walk', ''); return { press: true, ...x }; }, any = (L) => L[Math.floor(Math.random() * L.length)];
    if (AT === 'path') return { end: true };
    const key = `${AT} ${($('#m').firstElementChild || {}).className || ''} ${($('#m h1') || {}).className || ''} ${q('[data-k]').length ? 'ask' : ''}${q('.wb').length ? 'wb' : ''}${q('.g4').length ? 'g4' : ''}${q('.o3').length ? 'o3' : ''}${q('.mio').length ? 'mio' : ''}${q('.clue').length ? 'clue' : ''}${q('.vq').length ? 'vq' : ''}`;
    const x = { key, text: $('#m').innerText, row: $('.lr-row').innerText };
    // what they thought (/js/opina.js): Me gusta, but No me gusta for g1 and Saltar for n1
    const op = q('.opi button'); if (op.length || document.querySelector('.opi')) return document.querySelector('.opi.did') ? { ...x, wait: true } : go(op[{ g1: 1, n1: 2 }[AT] || 0], x);
    if (q('.vbig').length) return go(q('.vbig')[0], x);
    const n = $('#nxt'); if (!n.hidden && !$('#nav').hidden) return n.disabled ? { ...x, wait: true } : go(n, x);
    const tv = q('.tvc'); if (tv.length && !q('.tvc.on').length) return go(tv.find((b) => b.dataset.t === 'jose'), x);
    const ks = q('[data-k]').filter((b) => !b.closest('.o3') || b.closest('.o2'));
    if (ks.length) {
        const right = ks.find((b) => b.dataset.k === '0'), id = `${AT} ${($('.sayq h1') || $('#m h1') || {}).textContent || ''}`;
        if (right && ks.length > 1 && done.miss && !done.seen.includes(id)) return go(ks.find((b) => b !== right), { ...x, missed: id });
        return go(right || any(ks), { ...x, answered: true });
    }
    const w = q('.wb button'); if (w.length) return go(w.find((b) => b.classList.contains('hint')) || any(w), x);
    const r = q('[data-r]'); if (r.length) return go(any(r), x);
    const f = q('.o3 button'); if (f.length && !f.some((b) => b.classList.contains('on'))) return go(f[1], x);
    const pins = document.querySelectorAll('#m .mw .pin').length, c = q('[data-c]'); if (c.length && pins < letters.length) return go(c.find((b) => b.dataset.c === letters[pins]), x);
    const ok = q('[data-ok]').pop(); return ok ? go(ok, x) : { ...x, wait: true };
}, [missed, LETTERS]);

/* The stars under the stamp, tapped and changed, and what was saved: one ratings row and one row of thumbs (docs/ratings.md).
   row(id) reads course_feedback/{id}; look(page) looks at the box. Both units' walks. */
export async function thoughts(page, { uid, unit, stops, row, until, look }) {
    const box = page.locator('#rate .ops'), star = (n) => box.locator(`[data-n="${n}"]`).click(), why = (k) => box.locator(`[data-w="${k}"]`).click();
    await box.waitFor(); assert.equal(await page.locator('.story-rating, #ag-rating').count(), 0, 'one ask, not three');
    await star(2); await why('hard'); await why('long'); await why('boring');   // a third pick takes the place of the first
    assert.deepEqual(await box.locator('[data-w][aria-pressed="true"]').evaluateAll((L) => L.map((b) => b.dataset.w)), ['long', 'boring']);
    await box.scrollIntoViewIfNeeded(); await look(page);
    const id = await page.evaluate(([u, n]) => window.AuthCore.feedbackDocId(u, n), [uid, `Español, Level 1 · ${unit === 'espanol-n1-u1' ? 'Unidad 1: ¡Hola!' : 'Unidad 2: Números y fechas'}`]);
    await until(async () => { const r = await row(id); return r && r.rating === 2 && r.kind === 'fix' && r.why.join() === 'long,boring'; }, 'the stars and the reasons are saved');
    await star(5); await why('games');
    await until(async () => { const r = await row(id); return r.rating === 5 && r.kind === 'best' && r.why.join() === 'games'; }, 'and changed on the same row');
    const t = await row(`${uid}_${unit}-thumbs`), want = Object.fromEntries(stops.filter((s) => s !== 'cp' && s !== 'n1').map((s) => [s, s === 'g1' ? 0 : 1]));
    assert.deepEqual(t.thumbs, want, 'one thumb for every activity but the one skipped'); assert.deepEqual(Object.keys(t).sort(), ['thumbs', 'timestamp', 'uid', 'unit', 'updatedAt']);
    await page.evaluate(() => { go('path'); }); await page.waitForSelector('.end.got'); await page.waitForTimeout(300); assert.equal(await box.count(), 0, 'answered: not asked again');
}

/* One stop, from the path back to the path. `stop(x)` ends it early (the walk leaves in the middle). */
export async function play(page, id, { miss = 0, look, stop } = {}) {
    const seen = [], keys = new Set(), out = { screens: 0, rows: [], text: '' };
    for (let i = 0, still = 0; i < 1500; i++) {
        const x = await next(page, { miss: seen.length < miss, seen });
        if (x.end) return { ...out, missed: seen.length };
        if (look && !keys.has(x.key)) { keys.add(x.key); await look(x.key); continue; }   // looked at: read it again, then press
        if (stop && stop(x)) return out;
        if (x.wait) { still++; assert.ok(still < 1200, `${id} is stuck: ${x.key}\n${x.text}`); await page.waitForTimeout(50); continue; }
        still = 0; if (x.missed) seen.push(x.missed);
        if (!out.rows.includes(x.row)) out.rows.push(x.row);
        out.text += `\n${x.text}`; out.screens++;
        await page.click('[data-walk]', { timeout: 15000 });
        await page.waitForTimeout(15);
    }
    assert.fail(`${id} never ended`);
}
