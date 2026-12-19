// SHARE TO GOOGLE CLASSROOM (AA-136, GC1, 2026-12-19). Level 1 of the Classroom integration:
// Google's documented "Share to Classroom" button, opened from OUR button, for a signed-in
// teacher only. No Google sign-in for anyone, no Google data, no Classroom API.
//
// Used by the teacher's face of the dashboard (/dashboard/showcase-teacher.js): the Assign
// sheet's "Also post it in Google Classroom" (after a successful assign) and the lesson page's
// "Share to Google Classroom" link.
//
// THE LINK we share is /join/?c=<CODE>&go=<moduleId>&src=gc on allgoodacademy.com: /join/
// pre-fills the code, sends the student into the lesson once they're in, and records
// joinSource 'gc' on their profile (see public/join/index.html and /js/classroom-join.js).
//
// RULES THIS FILE KEEPS (scripts/check-invariants.js [gc-share] checks the first two)
//   - Google's script (apis.google.com/js/platform.js) is named in this file and nowhere else
//     in public/. It loads ONLY on a teacher's click, once per page, never on page load.
//   - It never loads for a student, a guest, a teacher preview or a teacher's "See it as a
//     student" (aa_asstu): canUseGoogle() refuses, and the caller falls back to Copy link.
//   - The persona demo blocks Google's script (window.__aaBlocked): we go straight to the
//     fallback without asking for it.
//   - Fallback: when the script has not loaded within 4 s, or Google's share window was
//     blocked, the caller shows "Copy link for Classroom". School filters often block
//     apis.google.com.
//
// Built from Google's "Add a Classroom share button" guide (explicit render:
// window.___gcfg.parsetags = 'explicit'; gapi.sharetoclassroom.render(container, params);
// gapi.sharetoclassroom.go(container); onsharestart / onsharecomplete callbacks).

export const GC_ORIGIN = 'https://allgoodacademy.com';
export const PLATFORM_SRC = 'https://apis.google.com/js/platform.js';
export const GC_BODY = "Open this and type a nickname if it asks. It's free, with no account needed.";
export const GC_COPIED = 'Copied. Paste it into a Classroom assignment.';
export const LOAD_TIMEOUT_MS = 4000;

const CODE_OK = /^[A-Z0-9]{1,64}$/;
const ID_OK = /^[a-z0-9][a-z0-9-]{0,80}$/;

/** The link a student opens from the Classroom post. */
export function shareLink(code, moduleId, origin = GC_ORIGIN) {
    const c = String(code || '').toUpperCase();
    const go = String(moduleId || '');
    if (!CODE_OK.test(c)) return '';
    const q = new URLSearchParams({ c });
    if (ID_OK.test(go)) q.set('go', go);
    q.set('src', 'gc');
    return `${origin}/join/?${q.toString()}`;
}

// A signed-in teacher in their own (teacher) view. Anything else never asks Google for anything.
export function canUseGoogle(w = (typeof window !== 'undefined' ? window : null)) {
    if (!w) return false;
    const t = w.agTeacher;
    if (!t || !t.ready || !t.code) return false;
    try { if (w.sessionStorage.getItem('aa_asstu') === '1') return false; } catch (e) { /* storage blocked: still a teacher */ }
    if (typeof w.__aaBlocked === 'function' && w.__aaBlocked(PLATFORM_SRC)) return false;
    return true;
}

let platform = null;   // the one load per page: a promise of window.gapi with sharetoclassroom
/** Loads Google's script once. Rejects after `timeoutMs` (the caller then shows the fallback). */
export function loadPlatform({ timeoutMs = LOAD_TIMEOUT_MS } = {}) {
    if (platform) return platform;
    const attempt = new Promise((resolve, reject) => {
        const ok = () => window.gapi && window.gapi.sharetoclassroom;
        if (ok()) { resolve(window.gapi); return; }
        // Explicit render only: Google's script must not scan the page for its own tags.
        window.___gcfg = Object.assign({}, window.___gcfg, { parsetags: 'explicit' });
        const s = document.createElement('script');
        s.src = PLATFORM_SRC;
        s.async = true;
        const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        s.onload = () => {
            // platform.js loads the share module on demand: wait for it within the same budget.
            const until = Date.now() + timeoutMs;
            const poll = () => {
                if (ok()) { clearTimeout(timer); resolve(window.gapi); return; }
                if (window.gapi && typeof window.gapi.load === 'function' && !poll.asked) {
                    poll.asked = true;
                    try { window.gapi.load('sharetoclassroom', () => {}); } catch (e) { /* keep polling */ }
                }
                if (Date.now() > until) return;   // the timer rejects
                setTimeout(poll, 50);
            };
            poll();
        };
        s.onerror = () => { clearTimeout(timer); reject(new Error('blocked')); };
        document.head.appendChild(s);
    });
    // A failed load may be retried on the next click (the network may have come back).
    platform = attempt.catch((e) => { platform = null; throw e; });
    return platform;
}

let seq = 0;
/**
 * Opens Google's Classroom share window for this link.
 * Resolves { ok: true } when the window opened, or { ok: false, reason } ('not-teacher',
 * 'blocked', 'timeout', 'popup', 'error') when the caller should show Copy link instead.
 * onComplete() is called if Google reports the post was made (onsharecomplete).
 */
export async function openShare({ url, title, body = GC_BODY, onComplete } = {}) {
    if (!url) return { ok: false, reason: 'error' };
    if (!canUseGoogle()) return { ok: false, reason: 'not-teacher' };
    let gapi;
    try { gapi = await loadPlatform(); } catch (e) { return { ok: false, reason: e && e.message === 'timeout' ? 'timeout' : 'blocked' }; }
    const api = gapi && gapi.sharetoclassroom;
    if (!api || typeof api.render !== 'function' || typeof api.go !== 'function') return { ok: false, reason: 'error' };
    // One hidden container per share, out of the tab order and out of the accessibility tree.
    const id = `gc-share-${++seq}`;
    const box = document.createElement('div');
    box.id = id;
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);left:-9999px';
    document.body.appendChild(box);
    const done = `__gcShareDone${seq}`;
    window[done] = () => { try { if (onComplete) onComplete(); } catch (e) { /* never break the page */ } };
    const params = { url, title: String(title || '').slice(0, 200), body, itemtype: 'assignment', size: 32, onsharecomplete: done };
    // Was Google's window blocked? Its go() opens it with window.open: watch that one call.
    const open0 = window.open;
    let opened;
    window.open = function (...a) { const w = open0.apply(window, a); opened = w || null; return w; };
    try {
        api.render(box, params);
        api.go(id);
    } catch (e) {
        console.warn('[GC share] share failed', e);
        return { ok: false, reason: 'error' };
    } finally {
        window.open = open0;
    }
    if (opened === null) return { ok: false, reason: 'popup' };
    return { ok: true };
}

/** Copies the link. Resolves true when it reached the clipboard. */
export async function copyLink(url) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); return true; }
    } catch (e) { /* try the old way */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return !!ok;
    } catch (e) { return false; }
}
