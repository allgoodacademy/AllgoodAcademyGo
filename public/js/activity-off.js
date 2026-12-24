// ACTIVITY TRACKING OFF, ON THIS BROWSER (AA-192, PO1, 2026-12-24).
//
// A parent can turn off the record we keep of a lesson visit. There are two switches, and either
// one stops every activity write:
//   - THIS BROWSER: localStorage 'ag_no_activity' = '1', set by the button on /privacy.html
//     (the only place it appears) and read here;
//   - THE ACCOUNT: users/{uid}.activityOff = true, set only by an admin in Insider
//     (functions/admin-users.js setActivityOff). firestore.rules refuse the writes too.
//
// "Activity" is sessions, events, launches, scenario_attempts (each answer) and course_feedback
// (ratings and comments). Progress is not: module_progress, game_scores, class membership, the
// nickname and the save code all stay, so lessons keep working (docs/data-dictionary.md).
//
// ONE GATE. No page checks this for itself. /js/telemetry.js checks it on every session and event;
// every other activity write asks AuthCore.activityAllowed() (/js/auth-core.js).
//
// deviceOff() is true (off), false (on) or null: the browser won't let us read the choice. Null
// records nothing, as /js/visit-counts.js does: we can't tell that nobody said no.
export const KEY = 'ag_no_activity';

export function deviceOff() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return null; }
}

// Returns false when the browser didn't keep the choice, so the page never claims it did.
export function setDeviceOff(on) {
    try {
        if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY);
        return deviceOff() === !!on;
    } catch (e) { return false; }
}
