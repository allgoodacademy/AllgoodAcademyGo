// The end-of-module star rating for every module that has no rating screen of its own
// (2026-11-28): the games, Take the Bait and the simulations. The lessons and the three
// Challenges ask on their own last screen, and so do the Español stories since 2026-12-07
// (/js/story-rating.js: the lessons' box, stars plus an optional comment, on la carta /
// the passport), so all three types are skipped here (OWN_PROMPT).
//
// telemetry.js loads this after Telemetry.complete(), so it can never stand in front of
// content, and one file covers every module with no per-page code.
//
// WHAT IT ASKS: one tap, 1 to 5 stars. No text box: nothing typed is ever collected from
// the games and simulations. It writes one course_feedback row through AuthCore.submitCourseFeedback
// ({ gameName, rating, source: 'end-prompt' }), the same collection the lessons' ratings use
// (admin-read-only, firestore.rules #8).
// WHEN: once per module per browser, a moment after the module is finished. Never while a
// class is watching a projector (Present mode / Presentar), never for Pattern Lab, and never
// for a signed-in teacher trying a module out. It is a small card in a corner: it covers no
// result screen, can be closed, and goes away by itself.
const KEY = 'ag_rated_modules';
const HOLD_MS = 2500;      // let the module's own finish screen land first
const LEAVE_MS = 45000;    // then get out of the way

function rated() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return null; } }   // null: storage blocked, so never ask
function remember(id) { try { const list = rated() || []; if (!list.includes(id)) localStorage.setItem(KEY, JSON.stringify([...list, id].slice(-80))); } catch (e) { /* ignore */ } }

const OWN_PROMPT = new Set(['lab', 'challenge', 'story']);   // each asks on its own last screen

export async function maybeAsk({ module: moduleId, gameName, stream } = {}) {
    if (!moduleId || stream === 'pattern-lab') return;
    const done = rated();
    if (!done || done.includes(moduleId)) return;
    // Projected to a class: the simulations' Present mode and the stories' Presentar.
    if (/present/i.test(window.location.hash) || document.documentElement.classList.contains('presentar') || document.body.classList.contains('presentar')) return;
    const core = window.AuthCore;
    const user = core && core.auth && core.auth.currentUser;
    if (!user || !core.submitCourseFeedback) { console.warn('[rating-prompt] not asked: no session on this page'); return; }
    if (!user.isAnonymous) { try { const a = await core.getAccount(user.uid); if (a && a.role === 'teacher') return; } catch (e) { return; } }
    try {
        const reg = await fetch('/data/modules-registry.json').then((r) => r.json());
        const m = (reg.modules || []).find((x) => x.id === moduleId || x.telemetryModule === moduleId);
        if (!m) { console.warn(`[rating-prompt] not asked: ${moduleId} is not in the module registry`); return; }
        if (OWN_PROMPT.has(m.type)) return;   // a module that asks on its own last screen
    } catch (e) { console.warn('[rating-prompt] not asked: the module registry could not be read', e); return; }
    // Asked once, answered or not, but only once the card is really on screen (RT1, AA-101):
    // until 2026-12-11 the module was marked asked before the hold, so a student who left the
    // page in those 2.5 s was never asked again.
    setTimeout(() => { if (show({ gameName: gameName || moduleId })) remember(moduleId); }, HOLD_MS);
}

function show({ gameName }) {
    if (document.getElementById('ag-rating')) return false;
    const box = document.createElement('div');
    box.id = 'ag-rating';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Rate this');
    box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;max-width:260px;background:#fff;color:#1e293b;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.18);padding:12px 14px;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Verdana,sans-serif';
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:start;gap:12px"><strong id="ag-rating-q" style="font-size:14px">How was it?</strong>'
        + '<button type="button" id="ag-rating-x" aria-label="Close" style="background:none;border:0;font-size:18px;line-height:1;color:#64748b;cursor:pointer;padding:2px 4px">×</button></div>'
        + '<div id="ag-rating-stars" style="display:flex;gap:4px;margin-top:6px">'
        + [1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} star${n === 1 ? '' : 's'}" style="background:none;border:0;font-size:28px;line-height:1;color:#cbd5e1;cursor:pointer;padding:4px 2px;min-width:36px;min-height:44px">★</button>`).join('')
        + '</div>';
    document.body.appendChild(box);
    const close = () => box.remove();
    const timer = setTimeout(close, LEAVE_MS);
    box.querySelector('#ag-rating-x').onclick = () => { clearTimeout(timer); close(); };
    const stars = [...box.querySelectorAll('[data-star]')];
    const paint = (n) => stars.forEach((b) => { b.style.color = Number(b.dataset.star) <= n ? '#f59e0b' : '#cbd5e1'; });
    stars.forEach((b) => {
        b.onmouseenter = () => paint(Number(b.dataset.star));
        b.onfocus = () => paint(Number(b.dataset.star));
        b.onclick = async () => {
            const rating = Number(b.dataset.star);
            clearTimeout(timer); paint(rating);
            stars.forEach((s) => { s.disabled = true; });
            // submitCourseFeedback reports its own failures (console + a telemetry `error` event).
            try { await window.AuthCore.submitCourseFeedback({ gameName, rating, source: 'end-prompt' }); } catch (e) { console.error('[rating-prompt] rating not saved', e); }
            box.querySelector('#ag-rating-q').textContent = 'Thanks!';
            setTimeout(close, 1500);
        };
    });
    box.querySelector('#ag-rating-stars').onmouseleave = () => paint(0);
    return true;
}
