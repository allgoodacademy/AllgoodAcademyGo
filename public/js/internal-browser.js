// "Don't count this browser" (BL1, AA-103, 2026-12-12). Admin browsers are left out of the
// site's anonymous counters, so the owner's own reading doesn't inflate small numbers.
//
// ONE localStorage key, ag_internal, in this browser only:
//   '1'  this browser is not counted: /js/pageview.js and /js/article.js skip every counter
//        write (page views, reads, votes, Try it in class clicks).
//   '0'  the admin chose "Count it again" in Insider: counted, and Insider leaves it that way.
//   none counted (every visitor's browser).
// Insider sets '1' when an allowed admin signs in (unless the admin chose '0'), and its header
// shows the state with a control to change it. The flag NEVER leaves the browser: it is not
// sent, not stored anywhere else, and it says nothing about who the reader is.
//
// If storage can't be read (blocked, private mode, a sandbox), the browser is counted as
// before: a missing flag never stops a real visitor's view from counting.
export const KEY = 'ag_internal';

export function isInternalBrowser() {
    try { return globalThis.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
}
// The stored value: '1', '0' or '' (none, or storage unavailable).
export function internalFlag() {
    try { const v = globalThis.localStorage.getItem(KEY); return v === '1' || v === '0' ? v : ''; } catch (e) { return ''; }
}
// on: true = don't count this browser, false = count it again. Returns false if storage failed.
export function setInternalBrowser(on) {
    try { globalThis.localStorage.setItem(KEY, on ? '1' : '0'); return true; } catch (e) { return false; }
}
// An admin signed in to Insider: mark this browser, unless the admin chose to count it.
export function markAdminBrowser() {
    if (internalFlag() === '0') return false;
    return setInternalBrowser(true);
}
