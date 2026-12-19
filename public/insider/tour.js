// Insider's guided tour (BI1, AA-121, 2026-12-19). It plays a tour from /help/help-data.js
// TOURS, the Help Center's one list of tours, in the same format: each step rings `target` (a
// selector, or a list tried in order) with a card holding its `title`, `text` and a `next`
// button. Insider's tours mark themselves `who: 'owner'` and may add `go`, the hash the step
// opens first. help.js is not loaded here on purpose: it records Help telemetry and belongs to
// the dashboard; this runner records nothing. scripts/check-help.js holds every step's `check`
// strings to Insider's source.
//
// Keyboard: the card takes focus; Next / Back / End, Esc ends. The ring never covers the
// target (it is an outline around it), and reduced motion skips the smooth scroll.
const md = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export function runTour(tour, { document: d = document } = {}) {
    if (!tour || !Array.isArray(tour.steps) || !tour.steps.length) return null;
    endTour(d);
    const win = d.defaultView;
    const ring = d.createElement('div');
    ring.id = 'ins-tour-ring';
    ring.setAttribute('aria-hidden', 'true');
    const card = d.createElement('div');
    card.id = 'ins-tour';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'false');
    card.setAttribute('aria-labelledby', 'ins-tour-h');
    d.body.append(ring, card);
    let i = 0, opener = d.activeElement;
    const find = (t) => { for (const sel of [].concat(t || [])) { const el = d.querySelector(sel); if (el && el.getClientRects().length) return el; } return null; };
    const wait = (t, ms = 4000) => new Promise((res) => { const t0 = Date.now(); const tick = () => { const el = find(t); if (el || Date.now() - t0 > ms) res(el); else win.setTimeout(tick, 80); }; tick(); });
    function place(el) {
        if (!el) { ring.style.display = 'none'; card.style.top = '16px'; card.style.left = '16px'; return; }
        const r = el.getBoundingClientRect(), pad = 6;
        Object.assign(ring.style, { display: 'block', top: `${r.top + win.scrollY - pad}px`, left: `${r.left + win.scrollX - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
        const cw = Math.min(360, win.innerWidth - 24), below = r.bottom + 12 + 220 < win.innerHeight;
        card.style.width = `${cw}px`;
        const h = card.offsetHeight, above = r.top - 12 - h >= 0;
        if (!below && !above) {
            // A target taller than the screen: the card waits in the bottom-right corner, over the
            // least of it, instead of over its heading.
            card.style.left = `${win.scrollX + win.innerWidth - cw - 12}px`;
            card.style.top = `${win.scrollY + win.innerHeight - h - 12}px`;
            return;
        }
        card.style.left = `${Math.max(12, Math.min(r.left + win.scrollX, win.scrollX + win.innerWidth - cw - 12))}px`;
        card.style.top = `${below ? r.bottom + win.scrollY + 12 : r.top + win.scrollY - 12 - h}px`;
    }
    async function show(k) {
        i = k;
        const st = tour.steps[i];
        if (st.go && d.location.hash !== st.go) d.location.hash = st.go;
        const el = await wait(st.target);
        if (el) el.scrollIntoView({ block: 'center', behavior: win.AG_REDUCED_MOTION ? 'auto' : 'smooth' });
        const last = i === tour.steps.length - 1;
        card.innerHTML = `<p class="ins-tour-n">${tour.title} · ${i + 1} of ${tour.steps.length}</p><h2 id="ins-tour-h" tabindex="-1">${md(st.title || tour.title)}</h2><p>${md(el ? st.text : (st.miss || st.text))}</p>
            <div class="ins-tour-btns">${i ? '<button type="button" data-t="back">Back</button>' : ''}<button type="button" data-t="end">End tour</button><button type="button" data-t="next" class="ins-tour-go">${last ? 'Done' : md(st.next || 'Next')}</button></div>`;
        win.setTimeout(() => { place(el); card.querySelector('#ins-tour-h').focus(); }, el ? 250 : 0);
    }
    card.addEventListener('click', (e) => {
        const b = e.target.closest('[data-t]'); if (!b) return;
        if (b.dataset.t === 'next') { if (i < tour.steps.length - 1) show(i + 1); else finish(); }
        else if (b.dataset.t === 'back') show(i - 1);
        else finish();
    });
    const onKey = (e) => { if (e.key === 'Escape' && d.getElementById('ins-tour')) { e.stopPropagation(); finish(); } };
    const onResize = () => place(find(tour.steps[i].target));
    d.addEventListener('keydown', onKey, true);
    win.addEventListener('resize', onResize);
    function finish() {
        d.removeEventListener('keydown', onKey, true); win.removeEventListener('resize', onResize);
        endTour(d);
        if (opener && d.contains(opener)) opener.focus();
    }
    show(0);
    return { end: finish, step: () => i };
}
export function endTour(d = document) { ['ins-tour', 'ins-tour-ring'].forEach((id) => { const el = d.getElementById(id); if (el) el.remove(); }); }
