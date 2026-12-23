// GENERATED COPY of public/dashboard/lead-core.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.
// THE LANDING LEAD (AA-174, LD1, approved by William 2026-12-23): what "Start here" shows a
// visitor with nothing in progress. Two leads, split 50/50 by device; each device keeps the one
// it was given (a reload, or a switch between the student and teacher faces, never changes it).
// No DOM. The dashboard picks (index.html), the Showcase draws and counts it (showcase.js),
// search names it (search.js), and the rollup counts who started and finished from it
// (functions/rollups.js, through the copy scripts/sync-functions-shared.js makes).
// tests/lead.test.mjs.
//
// ?lead=the-dig or ?lead=start-it shows that one for this page load only, for tests: it is not
// remembered, not counted, and its launch carries no place.
export const LEADS = ['the-dig', 'start-it'];
export const KEY = 'aa_lead_v1';          // localStorage: the lead's id, nothing else
// The decision: at this many students started on each lead, counting from this day (UTC).
export const DECIDE_AT = 30;
export const COUNT_FROM = '2027-01-05';

// `storage` is a function returning a Storage: with storage blocked, even naming
// window.localStorage throws, so it is only touched in here.
// -> { id, forced }
export function pickLead({ search = '', storage = () => window.localStorage, random = Math.random } = {}) {
    const asked = new URLSearchParams(search).get('lead');
    if (LEADS.includes(asked)) return { id: asked, forced: true };
    try {
        const kept = storage().getItem(KEY);
        if (LEADS.includes(kept)) return { id: kept, forced: false };
    } catch (e) { /* storage blocked: a pick for this page load */ }
    const id = LEADS[Math.floor(random() * LEADS.length)];
    try { storage().setItem(KEY, id); } catch (e) { /* the same */ }
    return { id, forced: false };
}

// True the first time it is asked about `what` in this visit (a browser session), then false.
// With storage blocked it is always true: the counter itself still counts once per page load.
export function firstThisVisit(what, storage = () => window.sessionStorage) {
    const k = `aa_lead_${what}`;
    try {
        if (storage().getItem(k)) return false;
        storage().setItem(k, '1');
    } catch (e) { /* storage blocked */ }
    return true;
}
