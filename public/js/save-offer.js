// The one-time "Save your progress?" offer after a student's FIRST win (2026-11-24, student
// save). The only place outside the dashboard that mentions saving.
//
// Loaded lazily by telemetry.js when a module calls Telemetry.complete(), so no lesson page
// carries any code for it and nothing is shown before or during content. Rules:
//   - the first finished lesson, Challenge, Español story or simulation (registry type lab |
//     challenge | story | sim; stories and sims since AA-44, so a student who only does those
//     is offered a save too). Never a game, never Pattern Lab (telemetry does not load this
//     for its stream, and it is not a lab/challenge/story/sim in the registry either);
//   - anonymous, unsaved students only;
//   - shown ONCE per device: the flag is set the moment it appears, so it never reappears,
//     dismissed or not;
//   - a small card pinned to the TOP of the screen, so it can never cover or block the
//     Continue / Next button a completion screen puts at the bottom. It is not a modal:
//     nothing behind it is blocked, and it dismisses with ×, Escape or "Not now";
//   - never while a rating box is showing (RT2, AA-102): RT1 found El Mundial's card opening at
//     the same moment as the stars. It waits until the rating is sent or closed, or the box is
//     gone (the student left the end screen) or, once a star is saved, scrolled off screen
//     (RT3), and while the corner card (rating-prompt.js) is still deciding whether to ask.
//     Until it has really shown, it is not marked seen, so a student who leaves first is
//     offered it after their next finish.
// It links to /#save (the dashboard, at the site root since AA-45), where the student chooses how to save. It collects nothing.
// Colors are the design tokens: every page that calls Telemetry.complete() loads
// /assets/css/design-tokens.css.

const SEEN_KEY = 'ag_save_offer_seen';
// Registry types that count as a first win. 'game' is deliberately not here.
const OFFER_TYPES = new Set(['lab', 'challenge', 'story', 'sim']);

function seen() {
    try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return true; } // storage blocked: never nag
}

export async function maybeOffer({ module: moduleId, gameName } = {}) {
    if (seen()) return;
    const core = window.AuthCore;
    const user = core && core.auth && core.auth.currentUser;
    if (!user || !user.isAnonymous) return;
    let type = null;
    try {
        const reg = await fetch('/data/modules-registry.json').then((r) => r.json());
        // By registry id, or by gameName for a module whose telemetry id differs (the Digital
        // Decisions Challenge reports as 'digital-decisions'; its registry id is 'ddc').
        const m = (reg.modules || []).find((x) => x.id === moduleId)
            || (reg.modules || []).find((x) => gameName && (x.gameNames || []).includes(gameName));
        if (m && m.saveOffer === false) return;   // a course that never asks anyone to sign in (AA-268)
        type = m ? m.type : null;
    } catch (e) { return; }
    if (!OFFER_TYPES.has(type)) return;
    // Let the completion screen paint first, then wait out any rating box.
    setTimeout(function wait() {
        if (ratingShowing()) { setTimeout(wait, 500); return; }
        if (seen() || document.getElementById('ag-save-offer')) return;
        try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) { return; }
        show();
    }, 1200);
}

// Every rating UI a finish can show: the shared ones mark themselves `data-ag-rating` (the v2
// labs' end screen, the stories' box); the corner card is #ag-rating; the older labs' boxes are
// #case6-rating / #case7-rating. A box counts while it is displayed (not hidden, not inside a
// hidden Case). While a rating is on its way, its owner holds window.__agRatingPending[key] =
// a time (telemetry.js for rating-prompt.js: 'prompt'; story-tracking.js: 'story'); each hold
// lapses by itself, so a stuck one can only delay the card, never cancel it.
//
// SAVED ON TAP (RT3, AA-105): a star now saves the moment it is tapped, and the box stays open
// so the student can change it. Once saved, the box marks itself `data-ag-rated`: it is
// answered, so it holds the card back only while it is in the strip at the top of the screen
// where the card opens (CARD_DEPTH), which it must never cover. Until AA-193 that was the whole
// screen, and Send comment put the box away; with no Send, a one-screen ending would never have
// offered to save. The corner card is fixed to the screen, so it holds until it is closed.
const CARD_DEPTH = 220;   // the card's bottom edge at 320 px wide, with room to spare
const RATING_UI = '[data-ag-rating], #ag-rating, #case6-rating, #case7-rating';
function holdsCard(el) {
    if (!el.getClientRects().length || el.closest('[hidden]')) return false;
    if (el.id === 'ag-rating' || !el.hasAttribute('data-ag-rated')) return true;   // the corner card holds until closed
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < Math.min(CARD_DEPTH, window.innerHeight);
}
function ratingShowing() {
    const holds = window.__agRatingPending || {};
    if (Object.keys(holds).some((k) => (holds[k] || 0) > Date.now())) return true;
    return Array.prototype.some.call(document.querySelectorAll(RATING_UI), holdsCard);
}

function show() {
    const box = document.createElement('div');
    box.id = 'ag-save-offer';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Save your progress');
    box.innerHTML = `
      <style>
        #ag-save-offer{position:fixed;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:2147483000;
          width:min(460px,calc(100vw - 20px));background:var(--color-surface);color:var(--color-ink);border:1.5px solid var(--color-orange);border-radius:14px;
          box-shadow:0 18px 40px -18px rgba(23,39,44,.55);padding:12px 44px 12px 14px;font:14px/1.45 var(--font-ui, Verdana, Geneva, sans-serif)}
        #ag-save-offer b{display:block;font-family:var(--font-display, Georgia, 'Times New Roman', serif);font-size:17px;font-weight:400;margin:0 0 2px}
        #ag-save-offer p{margin:0 0 8px;color:var(--color-ink-soft);font-size:13px}
        #ag-save-offer .r{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
        #ag-save-offer a{display:inline-block;background:var(--color-orange);color:#fff;font-weight:700;text-decoration:none;border-radius:999px;padding:7px 14px;font-size:13px}
        #ag-save-offer a:hover{background:var(--color-orange-deep)}
        #ag-save-offer .no{background:none;border:0;padding:0;font:inherit;font-size:13px;font-weight:700;color:var(--color-teal-deep);text-decoration:underline;cursor:pointer}
        #ag-save-offer .x{position:absolute;top:6px;right:6px;width:34px;height:34px;border:0;border-radius:50%;background:var(--color-teal-wash);color:var(--color-teal-deep);font-size:19px;line-height:1;cursor:pointer}
        #ag-save-offer :focus-visible{outline:3px solid var(--color-orange);outline-offset:2px}
      </style>
      <button class="x" type="button" aria-label="Close">&times;</button>
      <b>Nice work. Save your progress?</b>
      <p>Right now it lives on this device only. Save it from your dashboard and it follows you anywhere.</p>
      <div class="r"><a href="/#save">Save my progress</a><button class="no" type="button">Not now</button></div>`;
    const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    box.querySelector('.x').addEventListener('click', close);
    box.querySelector('.no').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(box);
}
