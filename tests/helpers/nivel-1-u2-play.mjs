// PLAYS ESPAÑOL, LEVEL 1, UNIT 2 (AA-268) the way a student does: looks at the screen, presses what is there, and learns from a
// miss (the page outlines the right one after two). Every press is a real one, so a button that is covered, hidden or off the
// page stops the walk. The clock and the setup are Unit 1's (nivel-1-play.mjs). Used by tests/nivel-1-u2-walk.test.mjs.
//   miss         how many questions to answer wrong the first time, where the right one is known
//   look(key)    called on each new kind of screen
//   stop(x)      true = leave in the middle
import assert from 'node:assert/strict';

const NUM = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
/* global AT */
const next = (page, st) => page.evaluate(({ miss, missed, know, last }) => {
    document.querySelectorAll('[data-walk]').forEach((x) => x.removeAttribute('data-walk'));
    const q = (s) => [...document.querySelectorAll(`#m ${s}`)].filter((e) => e.getClientRects().length && !e.disabled), $ = (s) => document.querySelector(s);
    if (AT === 'path') return { end: true };
    const cls = (e) => [...((e && e.classList) || [])].join('.');
    const first = $('#m').firstElementChild, story = q('.co.esc2')[0];
    const key = [AT, cls(first), story ? story.dataset.k : '', q('[data-k]').length ? 'ask' : '', q('.ok').length ? 'ok' : '', q('.no').length ? 'no' : '', q('.g4').length ? 'g4' : '', q('.wb').length ? 'wb' : '', q('.mdl').length ? 'say' : '', q('.win').length ? 'win' : '',
        q('.tlb').length ? 'tile' : '', document.querySelector('#m .ido') ? 'ido' : '', q('.nfe').length ? `nfe${q('.nfe').length}` : '', q('.bb.y').length ? 'said' : '', q('[data-k]').length ? '' : (AT[0] === 'p' || AT[0] === 'h' ? '' : (($('#m h1') || {}).textContent || '').slice(0, 40)), $('.vid.ask') ? $('.vqh h1').textContent : ''].join(' ');
    const x = { key, at: AT, text: $('#m').innerText, row: $('.lr-row').innerText, right: q('.ok').length + document.querySelectorAll('#m .ok').length > 0 };
    const go = (e, o = {}) => { e.setAttribute('data-walk', ''); return { press: true, ...x, ...o }; }, any = (L) => L[Math.floor(Math.random() * L.length)];
    // one question, told apart by its own spoken line, what was heard, what it says and its picture
    const id = `${AT}|${(($('#m .sayq [data-st]') || $('#m .top [data-st]') || { dataset: {} }).dataset.st) || ''}|${window.__clip || ''}|${($('.sayq h1') || $('#m h1') || {}).textContent}|${document.querySelectorAll('#m button[data-k]').length}|${($('.nfs') || $('.shw') || { innerHTML: '' }).innerHTML.length}`;
    const hint = q('.hint:not([disabled])')[0];
    if (hint) return go(hint, hint.dataset.k ? { id, k: hint.dataset.k, sure: true } : {});
    // what they thought (/js/opina.js): Me gusta, but No me gusta for g1 and Saltar for n1
    const op = q('.opi button'); if (op.length || document.querySelector('.opi')) return document.querySelector('.opi.did') ? { ...x, wait: true } : go(op[{ g1: 1, n1: 2 }[AT] || 0]);
    if (q('.vbig').length) return go(q('.vbig')[0]);
    const n = $('#nxt'); if (!n.hidden && !$('#nav').hidden && !$('.lgr')) return n.disabled ? { ...x, wait: true } : go(n);
    if ($('.vid') && !$('.vid.ask')) return { ...x, wait: true };
    const tv = q('.tvc'); if (tv.length && !q('.tvc.on').length) return go(tv.find((b) => b.dataset.t === 'jose'));
    // the birthday: any day and any month, then "I said it"
    if ($('.mif')) { const ok = q('.mfs [data-ok]')[0]; if (ok) return go(ok); return go(q('[data-d][aria-pressed="true"]').length ? q('[data-m]')[4] : q('[data-d]')[22]); }
    // the basket: as many as the voice asks for, one at a time
    if ($('.cst')) {
        const goal = +$('.cst').dataset.goal, have = +$('.cbk').getAttribute('aria-label').split(' ')[0];
        if (goal) return have < goal ? go(q('[data-p]')[0], { have }) : go(q('[data-ok]')[0], { full: true });
        return { ...x, basket: true };
    }
    if ($('#m .win') && q('[data-r]').length) return go(q('[data-r]').pop());   // ¡Bingo!
    if ($('.lgr')) { const L = q('.lgr button:not(.on)'); return L.length ? go(L[0]) : go(n); }
    // put in order: the smallest one left
    if (q('.nfe').length && q('button.ntb,button.mbt').length) { const B = q('button.ntb,button.mbt').sort((a, b) => a.dataset.k - b.dataset.k); return go(!missed && miss && B[1] ? B[1] : B[0], { missed: !missed && miss ? 'orden' : '' }); }
    const ks = q('[data-k]').filter((b) => b.tagName === 'BUTTON');
    if (ks.length) {
        const all = [...document.querySelectorAll('#m button[data-k]')].map((b) => b.dataset.k).sort().join();
        const zero = all === '0,1,2' || (AT[0] === 'v') ? ks.find((b) => b.dataset.k === '0') : null, right = zero || ks.find((b) => b.dataset.k === know[id]);
        if (right && ks.length > 1 && missed < miss && last !== id) return go(ks.find((b) => b !== right), { missed: id, answered: true });
        const b = right || any(ks); return go(b, { answered: true, id, k: b.dataset.k });
    }
    const w = q('.wb button'); if (w.length) return go(any(w));
    const r = q('[data-r]'); if (r.length) return go(r[r.length - 1]);
    const ok = q('[data-ok]').pop(); return ok ? go(ok) : { ...x, wait: true };
}, st);

/* One stop, from the path back to the path. */
export async function play(page, id, { miss = 0, look, stop } = {}) {
    const keys = new Set(), out = { screens: 0, rows: [], text: '' }, know = {}; let missed = 0, last = '', tried = null;
    await page.evaluate(() => { if (!window.__clip) { window.__clip = '-'; const p = HTMLMediaElement.prototype, o = p.play; p.play = function (...a) { if (/nivel-1-numeros\/n2-voz/.test(this.src)) window.__clip = this.src.slice(-12); return o.apply(this, a); }; } });
    for (let i = 0, still = 0; i < 2500; i++) {
        const x = await next(page, { miss, missed, know, last });
        if (tried && x.right) know[tried.id] = tried.k;
        tried = null;
        if (x.end) return { ...out, missed };
        if (look && !keys.has(x.key)) { keys.add(x.key); await look(x.key); continue; }
        if (stop && stop(x)) return out;
        if (x.basket) {
            await page.evaluate((N) => { const w = document.querySelector('.sayq [data-st]').dataset.st.split('|').pop().split(' ')[0].toLowerCase(); document.querySelector('.cst').dataset.goal = N.indexOf(w); }, NUM);
            continue;
        }
        if (x.wait) { still++; assert.ok(still < 1200, `${id} is stuck: ${x.key}\n${x.text}`); await page.waitForTimeout(50); continue; }
        still = 0; if (x.missed) { missed++; last = x.missed; } if (x.sure) know[x.id] = x.k; else if (x.k) tried = { id: x.id, k: x.k };
        if (!out.rows.includes(x.row)) out.rows.push(x.row);
        out.text += `\n${x.text}`; out.screens++;
        await page.click('[data-walk]', { timeout: 15000 });
        if (x.have !== undefined) await page.waitForFunction((n) => +document.querySelector('.cbk').getAttribute('aria-label').split(' ')[0] > n, x.have);   // each one is counted out loud
        if (x.full) await page.waitForFunction(() => document.querySelector('.cst [data-ok]').disabled || document.querySelector('.fb .clue'));
        await page.waitForTimeout(15);
    }
    assert.fail(`${id} never ended`);
}
