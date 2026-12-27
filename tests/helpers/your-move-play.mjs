// YOUR MOVE (AA-262, YM1): a player for the walks. It plays a level the way a student does, by tap or with the keyboard only,
// from the table to the level's last question, and calls look(name) at every place the game stops and waits.
//
//   await play(page, 3, { how: 'keys', right: false, skip: true, look: async (name) => { … } })
//
//   right   true: every counted answer is right the first time. false: every counted answer is wrong the first time, then right.
//   skip    true: films and lines are skipped where Skip is offered. A message with no Skip always plays to its end.
export const SIZES = { laptop: [1366, 650], small: [1000, 560], phone: [390, 844], sideways: [844, 390] };
export const NAMES = [, 'The Hand', 'The Price', 'The People', 'The Want', 'The Fall'];

/* Runs in the page: what is on screen now, and which thing a student would touch next. Marks it with data-pick. */
function decide({ right, memo }) {
    const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)], see = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
    document.querySelectorAll('[data-pick]').forEach((e) => e.removeAttribute('data-pick'));
    const where = window.__ym ? window.__ym.where : $('#mapb').textContent;
    const pick = (e, kind) => { if (!e) return { kind: 'wait', where }; e.setAttribute('data-pick', ''); return { kind, where, text: (e.textContent || '').trim().slice(0, 60), memo }; };
    if (!$('#cover').hidden) return { kind: 'table', where };
    const btns = $$('#ch button');
    if (btns.length) {
        const t = btns.map((b) => b.textContent), by = (x) => btns[t.indexOf(x)];
        if (by('Back to the table')) { btns.forEach((b) => b.textContent === 'Back to the table' && b.setAttribute('data-pick', '')); return { kind: 'end', where, text: t.join(' | ') }; }
        if (where === 'r4' && btns.every((b) => b.className === 'alt') && btns.length === 3) {   // which part is mine
            const mine = ['What I do with today', 'What I do instead', 'What I do now'];
            return pick(btns.find((b) => mine.includes(b.textContent) === right), 'ask');
        }
        if (by("They haven't texted back")) return pick(right ? by("They haven't texted back") : by('They\'re upset with me'), 'ask');
        if (by('Change it')) {   // news, or noise
            const n = $$('.gc.news').at(-1).textContent, real = /booked|has a meeting/.test(n), again = memo.news === n; memo.news = n;
            return pick(real === (right || again) ? by('Change it') : by('Keep going'), 'ask');
        }
        if (by('Say it again') || by('Try it again')) {   // it didn't land: swap the part with the red frame
            const bad = $$('.gc.swap').find((e) => e.v);
            if (bad) return pick(bad, 'card');
        }
        if (by('Take it back') && !memo.back) { memo.back = 1; return pick(by('Take it back'), 'ask'); }   // once a level
        if (by('I could do that this week')) {   // too big, then too tiny, then the one that fits
            const plan = ['fit', 'cut', 'cut', 'cut', 'cut', 'fit', 'back', 'fit'], n = memo.week || 0;
            return pick(by({ fit: 'I could do that this week', cut: 'Cut it smaller', back: 'Go back one' }[plan[n]]) || btns[0], 'week');
        }
        return pick(btns[0], 'ask');
    }
    if (see($('#skip'))) return pick($('#skip'), 'skip');
    const taps = $$('.pl .tap');
    if (taps.length) return pick(/booked/.test($$('.gc.news').at(-1).textContent) ? taps[1] : taps[2], 'tap');
    const mv = $$('.gc.mvb').filter(see), tg = $$('.gc.tgt').filter(see), sel = $('.gc.sel');
    if (!mv.length) return { kind: 'wait', where };
    if (mv[0].classList.contains('day')) return pick(mv[2], 'card');
    if (mv[0].classList.contains('say_') && where !== 'w3') return pick(mv.find((e) => (e.v === 0) === (right || !['t4', 'w4', 'f4'].includes(where))) || mv[0], 'card');
    if (where === 'r4') return pick(mv.find((e) => (mv[0].mv != null ? e.mv === 0 : (e.n === 0) === right)) || mv[0], 'card');
    if ((where === 'p1' || where === 'p4') && mv[0].classList.contains('tagw')) {
        if (tg.length && sel) { const m = where + sel.n, miss = memo[m]; memo[m] = 1; return pick(tg.find((e) => (e.n === sel.n) === (right || !!miss)) || tg.find((e) => e.n === sel.n), 'card'); }
        return pick(mv[0], 'card');
    }
    if (tg.length && (sel || mv.length === 1)) { memo.turn = (memo.turn || 0) + 1; return pick(tg[memo.turn % tg.length], 'card'); }
    memo.any = (memo.any || 0) + 1;
    return pick(mv[memo.any % mv.length], 'card');
}

export async function act(page, kind, how) {
    const e = page.locator('[data-pick]').first();
    if (how === 'keys') { await e.focus({ timeout: 3000 }); return page.keyboard.press('Enter'); }
    if (how === 'finger') return e.tap({ timeout: 3000, force: kind === 'card' });
    if (kind !== 'card') return e.click({ timeout: 3000 });
    // A big card tray can sit under a card, so a tap lands near its edge, as a student's would.
    const big = await e.evaluate((x) => x.matches('.bin,.trash')); return e.click({ timeout: 3000, force: true, ...(big ? { position: { x: 10, y: 24 } } : {}) });
}

export async function play(page, level, { how = 'tap', right = true, skip = true, look = async () => {}, limit = 240000, from = 'table' } = {}) {
    if (from === 'table') { const b = page.locator(`.lv[data-n="${level}"]`); if (how === 'keys') { await b.focus(); await page.keyboard.press('Enter'); } else await b.click(); await page.waitForSelector('#cover', { state: 'hidden' }); }
    let memo = {}; const t0 = Date.now(), log = [];
    let quiet = 0, last = '';
    for (;;) {
        if (Date.now() - t0 > limit) throw new Error(`level ${level} stopped at ${last}: ${JSON.stringify(log.slice(-6))}`);
        const d = await page.evaluate(decide, { right, memo });
        if (d.memo) memo = d.memo;
        last = `${d.where}/${d.kind}`;
        if (d.kind === 'table') return log;
        if (d.kind === 'wait' || (d.kind === 'skip' && !skip)) { await page.waitForTimeout(80); continue; }
        // Let what is on its way in arrive, then look at each new stop once.
        if (d.kind !== 'skip') { const k = `${d.where} ${d.kind} ${d.text}`; if (!log.includes(k)) { await page.waitForTimeout(700); await look(`level ${level}, ${d.where}, ${d.text || d.kind}`, d); await page.evaluate(decide, { right, memo }); } log.push(k); }
        try { await act(page, d.kind, how); quiet = 0; if (d.kind === 'week') memo.week = (memo.week || 0) + 1; } catch (e) { if (++quiet > 12) throw new Error(`can't ${how} "${d.text}" at ${last}: ${e.message.slice(0, 300)}`); }
        if (d.kind === 'end') { await page.waitForSelector('#cover:not([hidden])'); return log; }
        await page.waitForTimeout(60);
    }
}

/* What a student could not see or reach on this screen, as plain sentences. */
export const problems = (page) => page.evaluate(() => {
    const out = [], W = innerWidth, H = innerHeight, see = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden],[inert]');
    const name = (e) => `"${(e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 40)}"`;
    if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth} > ${W})`);
    const open = [...document.querySelectorAll('#tn,#map')].find((x) => !x.hidden), cover = !document.querySelector('#cover').hidden;
    for (const e of document.querySelectorAll(open ? `#${open.id} button` : cover ? '#cover button' : '#strip button,.gc.mvb,.gc.swap,.gc.tgt,.pl .tap')) {
        if (!see(e)) continue;
        const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (r.left < -2 || r.right > W + 2) out.push(`${name(e)} runs off the side`);
        if (!open && !cover && (r.top < -2 || r.bottom > H + 2)) out.push(`${name(e)} runs off the top or bottom (${Math.round(r.top)} to ${Math.round(r.bottom)} of ${H})`);
        if (y < 0 || y > H) continue;   // further down a list that scrolls
        const at = document.elementsFromPoint(x, y)[0];
        if (!at || !(e.contains(at) || at.contains(e) || e.matches('.bin'))) out.push(`${name(e)} is covered by ${at ? at.tagName + (at.id ? '#' + at.id : '.' + (at.getAttribute('class') || '')) : 'nothing'}`);
        if (!e.matches('.gc') && (r.height < 24 || r.width < 24)) out.push(`${name(e)} is smaller than 24px`);
        if (!e.matches('.gc') && e.scrollWidth > e.clientWidth + 1 && e.id !== 'mapb') out.push(`${name(e)} is cut off`);
    }
    if (!cover) {
        const c = document.querySelector('#cc'), r = c.getBoundingClientRect();
        if (c.textContent && (r.left < -1 || r.right > W + 1 || r.bottom > H + 1)) out.push('the caption runs off the screen');
        const nav = document.querySelector('.nav-shell'); if (nav && see(nav)) { const a = document.querySelector('#area').getBoundingClientRect(); if (a.top < nav.getBoundingClientRect().bottom - 14) out.push('the table runs under the nav'); }
    }
    return out;
});
