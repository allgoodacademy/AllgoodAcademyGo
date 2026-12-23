// THE WELCOME PATH'S RULES (WL1, AA-89, approved 2026-12-09). No DOM here: the welcome card
// (index.html's plain script), the return-visit strip, the save nudge and the account-menu
// switch (/dashboard/welcome.js, /dashboard/showcase.js) ask this file two things:
//   1. WHAT TO COUNT. Every count is a virtual path through the existing cookie-free counter
//      (/js/pageview.js, firestore.rules #18): a number that goes up, with no uid, no session,
//      no name and nothing typed. count(action, …) is the only way in, and it only ever builds
//      one of the paths below, so a typo or a bad value counts nothing.
//        /welcome/                          the card was shown (AA-45, unchanged)
//        /welcome/student/, /welcome/teacher/   a role was picked (AA-45, unchanged)
//        /welcome/join/                     Join with a class code on the card
//        /welcome/tour/<1|2|3>/             a step of the teacher tour was shown
//        /welcome/tour/skip/                the teacher tour was left before its last step
//        /welcome/remind/<teacher|student>/ the return-visit strip was shown
//        /welcome/remind/<who>/<signup|signin|save|later>/   a strip button was pressed
//        /welcome/switch/<student|teacher>/ the account menu's role switch
//        /welcome/lead/<the-dig|start-it>/  that landing lead was on screen (AA-174)
//        /welcome/lead/<id>/play/           its Play (or Try it) was pressed
//      See docs/data-dictionary.md and docs/insider-analytics.md.
//   2. WHAT TO SHOW. stripFor() picks the return-visit strip, nudgeFor() decides the one-time
//      "You finished …" save sheet.
// tests/welcome-wl1.test.mjs runs both with the counter stubbed.

import { LEADS } from './lead-core.js';

const ROLES = ['student', 'teacher'];
const STEPS = ['1', '2', '3'];
const ACTS = { teacher: ['signup', 'signin', 'later'], student: ['save', 'later'] };

// action -> the virtual path it counts, or null when the arguments aren't allowed.
export function pathFor(action, a, b) {
    a = a == null ? '' : String(a);
    b = b == null ? '' : String(b);
    switch (action) {
    case 'shown': return '/welcome/';
    case 'pick': return ROLES.includes(a) ? `/welcome/${a}/` : null;
    case 'join': return '/welcome/join/';
    case 'tour': return STEPS.includes(a) ? `/welcome/tour/${a}/` : null;
    case 'tour-skip': return '/welcome/tour/skip/';
    case 'remind': return ROLES.includes(a) ? `/welcome/remind/${a}/` : null;
    case 'remind-act': return ROLES.includes(a) && ACTS[a].includes(b) ? `/welcome/remind/${a}/${b}/` : null;
    case 'switch': return ROLES.includes(a) ? `/welcome/switch/${a}/` : null;
    case 'lead': return LEADS.includes(a) && (b === '' || b === 'play') ? `/welcome/lead/${a}/${b ? `${b}/` : ''}` : null;
    default: return null;
    }
}

// The counter. Loaded once, ahead of time (preload()), so a count made on a link's click is
// sent before the browser leaves the page (the request itself is keepalive).
let recorder = null;
let loading = null;
export function setRecorder(fn) { recorder = fn; }
export function preload() {
    if (recorder || loading) return loading;
    loading = import('/js/pageview.js').then((p) => { if (!recorder) recorder = p.recordPageView; }).catch(() => { /* a lost count is fine */ });
    return loading;
}
export function count(action, a, b) {
    const path = pathFor(action, a, b);
    if (!path) return null;
    try {
        if (recorder) recorder(path);
        else { const p = preload(); if (p) p.then(() => { if (recorder) recorder(path); }); }
    } catch (e) { /* never break the page over a counter */ }
    return path;
}

// The teacher tour's Help events (help.js dispatches 'agh:tour') -> what to count.
// A step counts when it is shown; leaving early counts as a skip. Finishing counts nothing
// more (step 3 was already counted when it showed).
export const TOUR_ID = 'teacher-welcome';
export function tourCount(detail) {
    const d = detail || {};
    if (d.tour !== TOUR_ID) return null;
    if (d.event === 'start' || d.event === 'step') return ['tour', String(d.step)];
    if (d.event === 'exit') return ['tour-skip'];
    return null;
}

// --- The return-visit strip (once per browser session, on visits after the first) -------------
// s: { firstSession, shownThisSession, welcomeOpen, mode ('preview' | 'signed-in' | ''),
//      saveState, doneCount, name }
// -> null, or { kind: 'teacher' | 'student' | 'saved', count, name }
export function stripFor(s) {
    if (!s || s.firstSession || s.shownThisSession || s.welcomeOpen) return null;
    if (s.mode === 'signed-in') return null;
    if (s.mode === 'preview') return { kind: 'teacher' };
    if (s.saveState === 'code' || s.saveState === 'google') return { kind: 'saved', name: s.name || '' };
    if (!s.saveState && s.doneCount > 0) return { kind: 'student', count: s.doneCount };
    return null;
}

// --- The one-time save nudge ("You finished …"), once per device ------------------------------
// s: { nudged, welcomeOpen, mode, saveState, done: [{ id, name, at }] }
// -> null, or the name of the most recently finished thing.
export function nudgeFor(s) {
    if (!s || s.nudged || s.welcomeOpen || s.mode || s.saveState) return null;
    const done = (s.done || []).filter((d) => d && d.name);
    if (!done.length) return null;
    return done.slice().sort((x, y) => (y.at || 0) - (x.at || 0))[0].name;
}

// The sign-up path (item 4): Mission Control, straight into "Create a teacher account".
export const SIGN_UP = '/mission-control/?new=1';
export const SIGN_IN = '/mission-control/';
