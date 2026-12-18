// The end-of-module corner card: a star rating for every module that has no rating screen of
// its own (2026-11-28): the games, Take the Bait and the simulations. Since AA-120 (2026-12-18)
// the Español stories and Estampas niveles get it too, alongside their in-page box: the box
// sat unseen (no student had rated a story), and The Dig's corner card got 18 ratings from 19
// solo finishers. The lessons and Challenges ask on their own last screen only (OWN_PROMPT).
//
// TWO WAYS IN. Games and simulations: telemetry.js loads this after Telemetry.complete() and
// calls maybeAsk(), so it can never stand in front of content, and one file covers every
// module with no per-page code. Stories and Estampas niveles: maybeAsk() skips them, and
// /js/story-tracking.js calls askOnStory() itself, after it has decided the story may ask (not
// Presentar, not the class vote, not a teacher) and has shown the in-page box.
//
// WHAT IT ASKS: one tap, 1 to 5 stars. No text box: nothing typed is ever collected from
// the card (a story's optional comment stays in its in-page box). A tap saves through
// AuthCore.saveCourseRating({ gameName, rating, source: 'end-prompt' }) onto the student's ONE
// course_feedback document for the module (RT3, AA-105: until then every tap was a new row), the
// same collection the lessons' ratings use (admin-read-only, firestore.rules #8). While the card
// is open the student can change the star: same document, new value (debounced about 600 ms;
// leaving the page sends it). After the first save "Saved. Change it anytime." is announced once
// (aria-live polite); focus stays put. The card closes only with ✕.
// ONE RATING ON A STORY (AA-120): the card and the in-page box write the same document. Each
// announces its saves (AgRating.announce, /js/rating-core.js) and shows the other's as saved,
// star picked; a story whose box was already answered never opens the card.
// WHEN: once per module per browser (games and simulations), a moment after the module is
// finished. WHO: AgRating.askable() (/js/rating-core.js, docs/ratings.md), the one rule every
// rating uses: never while a class is watching a projector (Present mode / Presentar), never for
// a signed-in teacher trying a module out. Never for Pattern Lab. Take the Bait also calls
// maybeAsk() itself after a game over (a lost level), so a student who never wins Level 5 is
// asked too (RT2).
// WHERE (RT2, AA-102): a small card in a corner that STAYS until the student closes it (until
// 2026-12-11 it left after 45 s, before most students looked; since RT3 a tap no longer closes
// it either). It never covers a
// result screen's buttons: it takes the first corner where it overlaps none, and re-checks
// as the screen changes. On a narrow screen (≤ 480 px) it docks full width to the bottom, or
// to the top if the bottom has the buttons.
const KEY = 'ag_rated_modules';
const HOLD_MS = 2500;      // let the module's own finish screen land first

function rated() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return null; } }   // null: storage blocked, so never ask
function remember(id) { try { const list = rated() || []; if (!list.includes(id)) localStorage.setItem(KEY, JSON.stringify([...list, id].slice(-80))); } catch (e) { /* ignore */ } }

// Each asks on its own last screen; a story asks through askOnStory() instead (AA-120).
const OWN_PROMPT = new Set(['lab', 'challenge', 'story']);

// telemetry.js sets window.__agRatingPending.prompt (a time) before calling maybeAsk(); the save card
// (save-offer.js) waits on it. Every way out of maybeAsk() clears it; a shown card then holds
// the save card back by itself (#ag-rating).
function settled() { if (window.__agRatingPending) window.__agRatingPending.prompt = 0; }

export async function maybeAsk(opts = {}) {
    try { await decide(opts); } finally { settled(); }
}

async function decide({ module: moduleId, gameName, stream } = {}) {
    if (!moduleId || stream === 'pattern-lab') return;
    const done = rated();
    if (!done || done.includes(moduleId)) return;
    // Who is asked: the one rule (AA-119 steward note, AA-120): not projected to a class, not a teacher.
    const R = await ratingCore();
    if (!R) { console.warn('[rating-prompt] not asked: /js/rating-core.js did not load'); return; }
    if (!(await R.askable())) return;
    const core = window.AuthCore;
    const user = core && core.auth && core.auth.currentUser;
    if (!user || !core.saveCourseRating) { console.warn('[rating-prompt] not asked: no session on this page'); return; }
    try {
        const reg = await fetch('/data/modules-registry.json').then((r) => r.json());
        const m = (reg.modules || []).find((x) => x.id === moduleId || x.telemetryModule === moduleId);
        if (!m) { console.warn(`[rating-prompt] not asked: ${moduleId} is not in the module registry`); return; }
        if (OWN_PROMPT.has(m.type)) return;   // a module that asks on its own last screen
    } catch (e) { console.warn('[rating-prompt] not asked: the module registry could not be read', e); return; }
    // Asked once, answered or not, but only once the card is really on screen (RT1, AA-101):
    // until 2026-12-11 the module was marked asked before the hold, so a student who left the
    // page in those 2.5 s was never asked again.
    await new Promise((r) => setTimeout(r, HOLD_MS));
    if (show({ gameName: gameName || moduleId })) remember(moduleId);
}

// AgRating (/js/rating-core.js, a classic script). The stories load it already; on a game or a
// simulation it is loaded here, once.
let coreLoading = null;
function ratingCore() {
    if (window.AgRating) return Promise.resolve(window.AgRating);
    if (!coreLoading) {
        coreLoading = new Promise((resolve) => {
            const s = document.createElement('script');
            s.src = '/js/rating-core.js';
            s.onload = () => resolve(window.AgRating || null);
            s.onerror = () => resolve(null);
            document.head.appendChild(s);
        });
    }
    return coreLoading;
}

// A story or an Estampas nivel (AA-120), called by /js/story-tracking.js once it has decided
// this student may be asked and has shown its in-page box. `still()` is asked again after the
// hold: false (the class vote opened, Presentar, or the box was answered meanwhile) shows
// nothing. Resolves true when the card is on screen. Not remembered per browser: a story is
// asked per student account (its module_progress `rated`), so a second student on a shared
// Chromebook is asked too.
export async function askOnStory({ gameName, still } = {}) {
    if (!gameName) return false;
    await new Promise((r) => setTimeout(r, HOLD_MS));
    try { if (still && !still()) return false; } catch (e) { return false; }
    const core = window.AuthCore;
    if (!core || !core.saveCourseRating) { console.warn('[rating-prompt] not asked: no session on this page'); return false; }
    return show({ gameName });
}

// Where the card may sit, in order of preference. Each is a full set of edges.
const WIDE = [
    { right: '16px', bottom: '16px', left: 'auto', top: 'auto' },
    { left: '16px', bottom: '16px', right: 'auto', top: 'auto' },
    { right: '16px', top: '16px', left: 'auto', bottom: 'auto' },
    { left: '16px', top: '16px', right: 'auto', bottom: 'auto' },
];
const NARROW = [
    { left: '8px', right: '8px', bottom: 'calc(8px + env(safe-area-inset-bottom))', top: 'auto' },
    { left: '8px', right: '8px', top: 'calc(8px + env(safe-area-inset-top))', bottom: 'auto' },
];
// The buttons and links on screen that the card would cover.
function covers(box) {
    const r = box.getBoundingClientRect();
    return Array.prototype.filter.call(document.querySelectorAll('button, a[href], [role="button"], input[type="submit"]'), (el) => {
        if (box.contains(el) || !el.getClientRects().length) return false;
        const q = el.getBoundingClientRect();
        if (q.width === 0 || q.height === 0 || getComputedStyle(el).visibility === 'hidden') return false;
        return r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom;
    }).length;
}
function place(box) {
    const narrow = window.innerWidth <= 480;   // the same width as the CSS's one-row layout
    let best = null;
    for (const spot of narrow ? NARROW : WIDE) {
        Object.assign(box.style, spot);
        const n = covers(box);
        if (n === 0) return;
        if (!best || n < best.n) best = { spot, n };
    }
    Object.assign(box.style, best.spot);   // every spot covers something: the one that covers least
}

const CSS = '#ag-rating{position:fixed;z-index:2147483000;box-sizing:border-box;max-width:260px;background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.18);padding:12px 14px;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Verdana,sans-serif}'
    + '#ag-rating .agr-top{display:flex;justify-content:space-between;align-items:start;gap:12px}'
    + '#ag-rating #ag-rating-q{font-size:14px}'
    + '#ag-rating #ag-rating-x{background:none;border:0;font-size:18px;line-height:1;color:#64748b;cursor:pointer;padding:2px 4px;min-width:32px;min-height:32px}'
    + '#ag-rating .agr-stars{display:flex;gap:4px;margin-top:6px}'
    + '#ag-rating .agr-saved{margin:4px 0 0;font-size:13px;font-weight:700;color:#0f5f5c}#ag-rating .agr-saved:empty{margin:0}'
    // Narrow screens: one slim row docked full width (question, stars, ×), about 56 px tall, so
    // it clears the buttons a result screen keeps near the bottom.
    + '@media (max-width:480px){#ag-rating{max-width:none;display:flex;align-items:center;gap:6px;padding:6px 6px 6px 12px}'
    // RT3: once saved, "Saved. Change it anytime." takes the question's place in the one row
    // (two short lines), so the docked card stays the same height and clears the same buttons.
    + '#ag-rating .agr-saved{order:0;flex:0 1 104px;margin:0;font-size:12px;line-height:1.25;text-align:left}#ag-rating .agr-saved:empty{flex-basis:0}'
    + '#ag-rating[data-ag-rated] #ag-rating-q{display:none}'
    + '#ag-rating .agr-top{display:contents}#ag-rating #ag-rating-q{order:0;flex:none}'
    + '#ag-rating .agr-stars{order:1;flex:1;justify-content:center;margin:0;gap:0}#ag-rating #ag-rating-x{order:2}}';

function show({ gameName }) {
    if (document.getElementById('ag-rating')) return false;
    if (!document.getElementById('ag-rating-css')) {
        const st = document.createElement('style');
        st.id = 'ag-rating-css';
        st.textContent = CSS;
        document.head.appendChild(st);
    }
    const box = document.createElement('div');
    box.id = 'ag-rating';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Rate this');
    box.innerHTML = '<div class="agr-top"><strong id="ag-rating-q">How was it?</strong>'
        + '<button type="button" id="ag-rating-x" aria-label="Close">×</button></div>'
        + '<div id="ag-rating-stars" class="agr-stars">'
        + [1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-pressed="false" aria-label="${n} star${n === 1 ? '' : 's'}" style="background:none;border:0;font-size:28px;line-height:1;color:#cbd5e1;cursor:pointer;padding:4px 2px;min-width:36px;min-height:44px">★</button>`).join('')
        + '</div>'
        // Empty until the first save; then "Saved. Change it anytime." once (RT3).
        + '<p id="ag-rating-saved" class="agr-saved" aria-live="polite"></p>';
    document.body.appendChild(box);
    place(box);
    // The result screen can change under it (a recap opening, a resize): keep checking.
    const watch = setInterval(() => place(box), 1000);
    const onResize = () => place(box);
    window.addEventListener('resize', onResize);
    let stopSync = null;
    const close = () => { clearInterval(watch); window.removeEventListener('resize', onResize); if (stopSync) stopSync(); box.remove(); };
    box.querySelector('#ag-rating-x').onclick = close;
    const stars = [...box.querySelectorAll('[data-star]')];
    let picked = 0;
    let saved = false;
    const paint = (n) => stars.forEach((b) => { b.style.color = Number(b.dataset.star) <= n ? '#f59e0b' : '#cbd5e1'; });
    const press = (n) => stars.forEach((s) => s.setAttribute('aria-pressed', String(Number(s.dataset.star) <= n)));
    const markSaved = () => {
        if (saved || !box.isConnected) return;
        saved = true;
        box.setAttribute('data-ag-rated', '');
        box.querySelector('#ag-rating-saved').textContent = 'Saved. Change it anytime.';
        place(box);
    };
    // The same module rated somewhere else on the page (a story's in-page box, AA-120): show it.
    if (window.AgRating && window.AgRating.onSaved) {
        stopSync = window.AgRating.onSaved(gameName, 'card', (n) => { picked = n; paint(n); press(n); markSaved(); });
    }
    stars.forEach((b) => {
        b.onmouseenter = () => paint(Number(b.dataset.star));
        b.onfocus = () => paint(Number(b.dataset.star));
        b.onblur = () => paint(picked);
        b.onclick = async () => {
            const rating = Number(b.dataset.star);
            picked = rating;
            paint(rating);
            press(rating);
            // AuthCore reports its own failures (console + a telemetry `error` event).
            let ok = false;
            try { ok = await window.AuthCore.saveCourseRating({ gameName, rating, source: 'end-prompt' }); } catch (e) { console.error('[rating-prompt] rating not saved', e); }
            if (!ok) return;
            // The newest tap is what the document holds: announce that one (a quick 4 → 5 is one write).
            if (window.AgRating && window.AgRating.announce) window.AgRating.announce(gameName, picked, 'card');
            markSaved();
        };
    });
    box.querySelector('#ag-rating-stars').onmouseleave = () => paint(picked);
    return true;
}
