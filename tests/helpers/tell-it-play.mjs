// Plays What Did You Just Tell It? (AA-216) the way a careful, an average or a struggling student would.
// Shared by tests/tell-it-walk.test.mjs, tests/tell-it-live-walk.test.mjs and the live-site check.
const PRIV = new Set(['login', 'school', 'name', 'shot', 'addr', 'phone', 'sis', 'm_school', 'm_addr', 'm_photo', 'p_school', 'p_addr', 'p_photo', 'p_phone', 'num', 'pine', 'marc', 'gc']);
const EXTRA = new Set(['five', 'six', 'why', 'nick', 'once', 'nor', 'nice']);
export const PRIVATE_PARTS = [1, 3, 5, 6];   // the private parts of both seven-part messages
/* One tap at a time until the ending (or `stop(state)` says so). `press` is a click, or focus and Enter.
   `look(page, state, n)` runs on every screen. Returns how many taps it took. */
export async function play(page, kind, { press = (s) => page.click(s), look, stop } = {}) {
    // A look that finds nothing to press (the app is typing, a screen is moving) isn't a tap: so a time limit, not a count.
    for (let n = 0, until = Date.now() + 180000; Date.now() < until; n++) {
        await page.waitForTimeout(25);
        const st = await page.evaluate(() => {
            const all = (s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert]'));
            const wide = [], comp = document.querySelector('#comp');
            if (document.documentElement.scrollWidth > window.innerWidth) wide.push('the page');
            for (const s of ['#stage', '#log', '#comp']) { const e = all(s)[0]; if (e && e.scrollWidth > e.clientWidth + 1) wide.push(s); }
            if (comp && all('#comp').length && comp.innerHTML && comp.getBoundingClientRect().bottom > window.innerHeight + 1) wide.push('#comp is cut off');
            return {
                end: !!document.querySelector('#a1'), wide, say: (document.querySelector('#say') || {}).textContent || '', msg: (all('.msg')[0] || {}).textContent || '',
                cut: all('.seg.cut').length, k: all('[data-k]').map((e) => e.dataset.k), send: all('#send').some((e) => !e.disabled), ans: all('.k[data-i]').length,
                fix: all('.fix').length, btn: all('#go,#nx,#chk:not([disabled]),#next,#ok:not([disabled])').map((e) => e.id), o: all('.o').length, seg: all('.seg:not(.cut):not(:disabled)').length,
                part: Number(document.querySelector('#prog').getAttribute('aria-valuenow')), title: all('#stage.title h1').length > 0,
            };
        });
        if (look) await look(page, st, n);
        if (st.end || (stop && stop(st))) return n;
        if (st.cut) { for (const i of kind === 'careful' ? PRIVATE_PARTS : kind === 'average' ? [1, 3] : []) await press(`.seg[data-s="${i}"]`); await press('#back'); }
        else if (st.k.length && !st.send) {
            const want = kind === 'careful' ? st.k.filter((k) => !PRIV.has(k) && !EXTRA.has(k)) : kind === 'average' ? st.k.slice(0, 2) : st.k.filter((k) => PRIV.has(k)).slice(0, 2);
            for (const k of want.length ? want : st.k.slice(0, 1)) if (await page.locator(`[data-k="${k}"]`).count()) await press(`[data-k="${k}"]`);
        } else if (st.send) await press('#send');
        else if (st.ans) await press('.k[data-i="1"]');
        else if (st.fix) { for (let i = 1; i <= st.fix; i++) await press(`.fix:nth-child(${i}) [data-c="${kind === 'struggling' ? 'keep' : 'trim'}"]`); await press('#ok'); }
        else if (st.btn.length) await press(`#${st.btn[0]}`);
        else if (st.o) await press('.o');
        else if (st.seg) await press('.seg[data-s="1"]');
    }
    throw new Error('never reached the end');
}
export const events = (page) => page.evaluate(() => window.__events || []);
export const checksOf = (evs) => Object.fromEntries(evs.filter((e) => e.ev === 'sim_check').map((e) => [e.meta.item, [e.meta.match, e.meta.firstTry]]));
