// THE WELCOME PATH AFTER THE CARD (WL1, AA-89, approved 2026-12-09). Loaded by
// /dashboard/index.html after the Showcase and Help. The card itself is index.html's (a plain
// script, so it works at first paint); this module does what follows each choice:
//   - TEACHER TOUR: after "I'm a teacher" (or the avatar menu's "I'm a teacher, switch"), the
//     teacher preview opens and Help's 'teacher-welcome' tour starts (/help/help-data.js, run by
//     /help/help.js: a ring and a card, 3 steps). Leaving it early says once where it lives.
//   - THE RETURN-VISIT STRIP: a thin strip under the top bar (#wl-strip, drawn by showcase.js),
//     once per browser session, on visits after the first. Teacher preview: make a free class.
//     A student with something finished and nothing saved: save it. A saved student: a quiet
//     hello. Not now hides it for this session.
//   - THE SAVE NUDGE: once per device, a not-saved student back on the dashboard after a first
//     finish gets the "You finished …" sheet (the dashboard's own save sheet, agDash.nudge()).
// What shows and what counts is decided by /dashboard/welcome-core.js (no DOM, unit-tested).
// Counts are virtual paths through the cookie-free counter only; nothing about a student is
// read here beyond what this device's dashboard already shows them.
//
// Storage: sessionStorage ag_wl_first (this session showed the card), ag_wl_strip (the strip
// was shown this session), ag_wl_tour (a teacher tour is due); localStorage ag_wl_nudged (the
// save nudge was shown on this device), ag_wl_tourhint (the "lives under ?" line was said).

import { count, preload, tourCount, stripFor, nudgeFor, SIGN_UP, SIGN_IN, TOUR_ID } from '/dashboard/welcome-core.js';

const html = document.documentElement;
const $ = (id) => document.getElementById(id);
const D = () => window.agDash;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = (kind) => ({
    get(k) { try { return window[kind].getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window[kind].setItem(k, v); } catch (e) { /* storage blocked */ } },
    del(k) { try { window[kind].removeItem(k); } catch (e) { /* storage blocked */ } },
});
const ss = store('sessionStorage');
const ls = store('localStorage');
const visible = (el) => !!el && !el.hidden && el.getClientRects().length > 0 && !el.closest('[inert]');

preload();

// ---------------------------------------------------------------- the teacher tour ----------
// Counted from Help's own tour events: a step when it shows, a skip when it is left early.
window.addEventListener('agh:tour', (e) => {
    const c = tourCount(e.detail);
    if (c) count(...c);
    if (e.detail && e.detail.tour === TOUR_ID && e.detail.event === 'exit') hintOnce();
});
function hintOnce() {
    if (ls.get('ag_wl_tourhint') === '1') return;
    ls.set('ag_wl_tourhint', '1');
    toast('The tour lives under the ? button any time.');
}
function toast(text) {
    let t = $('wl-toast');
    if (!t) {
        t = document.createElement('div');
        t.id = 'wl-toast';
        t.className = 'wl-toast';
        t.setAttribute('role', 'status');
        document.body.append(t);
    }
    t.hidden = false;
    t.textContent = '';
    setTimeout(() => { t.textContent = text; }, 50);
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; t.textContent = ''; }, 7000);
}

// Due after "I'm a teacher" (the card, or the switch): wait for the teacher preview to be on
// screen (the card gone, the pill drawn), then start the tour. Gives up quietly after 15 s.
let tourWait = null;
function maybeTour() {
    if (tourWait || !(ss.get('ag_wl_tour') === '1' || window.agWlTour)) return;
    const t0 = Date.now();
    tourWait = setInterval(() => {
        const d = D();
        const ready = window.AgHelp && d && d.teacherMode === 'preview' && !html.classList.contains('ag-welcome')
            && visible($('sc-mkclass')) && document.querySelector('#sc-hero-in .sc-slide');
        if (!ready && Date.now() - t0 < 15000) return;
        clearInterval(tourWait);
        tourWait = null;
        ss.del('ag_wl_tour');
        window.agWlTour = false;
        if (ready) window.AgHelp.tour(TOUR_ID, 'welcome');
    }, 200);
}
window.addEventListener('ag:role', () => setTimeout(maybeTour, 0));
maybeTour();

// ---------------------------------------------------------------- strip and nudge ----------
// Decided once per page load, when the dashboard knows everything about this visitor.
let decided = false;
function decide() {
    const d = D();
    if (decided || !d || !d.settled || !$('wl-strip')) return;
    decided = true;
    const welcomeOpen = html.classList.contains('ag-welcome');
    const done = [];
    for (const [id, st] of d.status) {
        if (st && st.state === 'done') done.push({ id, at: st.at || 0, ...nameOf(id) });
    }
    // The nudge first: if it opens, the strip waits for another visit.
    const saveOpen = $('save-modal') && !$('save-modal').hidden;
    const nudge = !saveOpen && location.hash !== '#save' && nudgeFor({
        nudged: ls.get('ag_wl_nudged') === '1', welcomeOpen, mode: d.teacherMode, saveState: d.saveState, done,
    });
    if (nudge) {
        ls.set('ag_wl_nudged', '1');
        const hit = done.find((x) => x.name === nudge) || {};
        d.nudge(nudge, hit.lang || '');
        return;
    }
    const s = stripFor({
        firstSession: ss.get('ag_wl_first') === '1', shownThisSession: ss.get('ag_wl_strip') === '1', welcomeOpen,
        mode: d.teacherMode, saveState: d.saveState, doneCount: done.length, name: d.chosenName,
    });
    if (s) showStrip(s);
}
// A finished item's name, as the dashboard shows it (registry rows, Español stories).
function nameOf(id) {
    const d = D();
    const story = (d.stories || []).find((x) => x.id === id);
    if (story) return { name: story.name, lang: 'es' };
    const m = (d.registry || []).find((x) => x.id === id);
    return { name: m ? m.name : '' };
}

const TEXT = {
    teacher: () => "<b>Welcome back.</b> You're in teacher preview. Make a free class to assign Labs and see who's quiet or needs support.",
    student: (s) => `<b>Welcome back.</b> You've finished ${s.count} so far. It only lives on this device until you save it.`,
    saved: (s) => `<b>Welcome back${s.name ? `, ${esc(s.name)}` : ''}.</b> Pick up where you left off.`,
};
function showStrip(s) {
    const host = $('wl-strip');
    const who = s.kind === 'teacher' ? 'teacher' : 'student';
    ss.set('ag_wl_strip', '1');
    // The quiet hello for a saved student is not a reminder, so it isn't counted.
    if (s.kind !== 'saved') count('remind', who);
    const acts = s.kind === 'teacher'
        ? `<a class="wl-btn teal" href="${SIGN_UP}" data-wl="signup">Make my free class</a><a class="wl-btn ghost" href="${SIGN_IN}" data-wl="signin">Sign in</a><button class="wl-link" type="button" data-wl="later">Not now</button>`
        : s.kind === 'student'
            ? '<button class="wl-btn orange" type="button" data-wl="save">Save my progress</button><button class="wl-link" type="button" data-wl="later">Not now</button>'
            : '';
    host.className = `wl-strip ${s.kind}`;
    host.innerHTML = `<div class="wl-in"><p class="wl-msg" aria-live="polite"></p>${acts ? `<div class="wl-acts">${acts}</div>` : ''}</div>`;
    host.hidden = false;
    html.classList.add('wl-strip-on');
    // Filled in after the live region is in the page, so a screen reader hears it once.
    setTimeout(() => { const m = host.querySelector('.wl-msg'); if (m) m.innerHTML = TEXT[s.kind](s); }, 120);
    host.addEventListener('click', (e) => {
        const b = e.target.closest('[data-wl]');
        if (!b) return;
        const act = b.dataset.wl;
        count('remind-act', who, act);
        if (act === 'save') { D().openSave('save'); return; }
        if (act === 'later') hideStrip();
        // signup / signin are links: the browser goes there.
    });
}
function hideStrip() {
    const host = $('wl-strip');
    host.hidden = true;
    host.innerHTML = '';
    html.classList.remove('wl-strip-on');
    const h = $('sc-hero-title') || $('sc-main');
    if (h) h.focus({ preventScroll: true });
}
// A saved student who saves… (or a student who saves from the strip): the strip has done its job.
window.addEventListener('ag:dash', () => {
    decide();
    const d = D();
    const host = $('wl-strip');
    if (host && !host.hidden && host.classList.contains('student') && d && d.saveState) {
        host.hidden = true;
        html.classList.remove('wl-strip-on');
    }
});
decide();
