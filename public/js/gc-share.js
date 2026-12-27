// SHARE TO GOOGLE CLASSROOM (AA-136, GC1, 2026-12-19; AA-148, GC1b). Level 1 of the Classroom
// integration: Google's documented Classroom share page, opened from OUR button, for a
// signed-in teacher only. No Google sign-in for anyone, no Google data, no Classroom API, and
// (since GC1b) NO Google script: we open https://classroom.google.com/share?url=… in a window.
//
// Used by the teacher's face of the dashboard (/dashboard/showcase-teacher.js): the Assign
// sheet's "Also post it in Google Classroom" (after a successful assign) and the lesson page's
// "Share to Google Classroom" link.
//
// THE LINK we share is /join/?c=<CODE>&go=<moduleId>&src=gc on allgoodacademy.com: /join/
// pre-fills the code, sends the student into the lesson once they're in, and records
// joinSource 'gc' on their profile (see public/join/index.html and /js/classroom-join.js).
//
// WHY NO SCRIPT (AA-148). GC1 loaded Google's platform.js on the click and opened the share
// when it arrived. By then the browser no longer counted the open as part of the tap, so it
// blocked the window, and we said it had opened. So:
//   - openShare() is SYNCHRONOUS and calls window.open in the same task as the click. Never
//     put an await, a timer or a fetch in front of it (tests/gc-share-walk.test.mjs checks).
//   - It says ok only when window.open returned a window that is open at that moment.
//   - It does NOT look again later. Google's share page sends Cross-Origin-Opener-Policy, which
//     cuts our handle to the window as soon as it loads: from then on win.closed reads true
//     while the window is plainly open (seen in Chromium, 2026-12-20, about a second after the
//     click). A later check would tell every teacher their browser blocked it.
//
// RULES THIS FILE KEEPS (scripts/check-invariants.js [gc-share] checks them)
//   - No Google script, here or anywhere in public/: nothing names Google's platform.js.
//   - Google's window never opens for a student, a guest, a teacher preview or a teacher's
//     "See it as a student" (aa_asstu): canUseGoogle() refuses, and the caller falls back to
//     Copy link.
//   - The persona demo opens nothing outside itself (window.__aaBlocked): straight to the
//     fallback.
//   - Fallback: when the browser blocked the window, the caller shows "Copy link for
//     Classroom" and says so.

export const GC_ORIGIN = 'https://allgoodacademy.com';
export const SHARE_BASE = 'https://classroom.google.com/share';
// The fallback body: a module with no `shareCopy` yet (check-modules fails a shareable one).
export const GC_BODY = "Open this and type a nickname if it asks. It's free, with no account needed.";
export const GC_COPIED = 'Copied the post and the link. Paste them into a Classroom assignment.';

// ------------------------------------------------------------------ the post (GC2, AA-149) -
// Each lesson's own post, in the order docs/share-copy-standard.md sets (William approved the
// shape 2026-12-20). The words a student reads come from two places only:
//   - the row's `shareCopy` in public/data/modules-registry.json (what, lookFor, shareQuestion),
//     written per module and signed off by the Instructional Designer (Spanish Teacher for
//     Spanish modules);
//   - each skill's `canDo` in public/data/skills.json, for the row's own skill tags. Never
//     retyped here or in the registry.
// No teacher types any of it: there is no path for adult free text to reach a student (CLAUDE.md).
export const GC_JOIN = 'Open this and type a nickname if it asks.';
export const GC_JOIN_ES = 'Abre el enlace y escribe un apodo.';
export const GC_SIGNOFF = "Curious about something else? There's a whole library waiting, so go at your own pace at allgoodacademy.com.";
export const SHARE_MAX_WORDS = 90;   // "about 80 words max": a skill's line is left off past this
export const SHARE_MAX_SKILLS = 3;

export const wordCount = (s) => String(s || '').split(/\s+/).filter(Boolean).length;

/** Every skill id the row's own tags name, most-measured first (items, then practicesSkills); ties keep their order.
 *  A retired item (a story's first version) is not something the lesson practises now. */
export function rowSkills(row) {
    const n = new Map();
    for (const it of Object.values((row && row.items) || {})) for (const k of (it && !it.retired && it.skills) || []) n.set(k, (n.get(k) || 0) + 1);
    for (const k of (row && row.practicesSkills) || []) n.set(k, (n.get(k) || 0) + 1);
    return [...n.entries()].map(([k, c], i) => ({ k, c, i })).sort((a, b) => b.c - a.c || a.i - b.i).map((x) => x.k);
}

/**
 * The skills the post names, in order: the copy's own pick (`shareCopy.skills`, ids only, each one
 * of the row's tags; check-modules holds it to that) when it has one, else rowSkills().
 */
export function shareSkills(row) {
    const tags = rowSkills(row);
    const pick = row && row.shareCopy && Array.isArray(row.shareCopy.skills) ? row.shareCopy.skills.filter((k) => tags.includes(k)) : [];
    return pick.length ? pick : tags;
}

/** A Spanish module (an Español story or a game that teaches es.* skills) gets the Spanish join line. */
export function isSpanishRow(row) {
    if (!row) return false;
    if (row.type === 'story') return true;
    return rowSkills(row).some((k) => k.startsWith('es.'));
}

/**
 * The Classroom post for one registry row: the text of Google's share window (its `body`) and
 * of Copy link for Classroom. `catalog` is skills.json (or its `skills`). No shareCopy: GC_BODY.
 */
export function shareBody(row, catalog) {
    const sc = row && row.shareCopy;
    if (!sc || !sc.what || !sc.lookFor || !sc.shareQuestion) return GC_BODY;
    const cat = (catalog && catalog.skills) || catalog || {};
    const join = isSpanishRow(row) ? `${GC_JOIN_ES} ${GC_JOIN}` : GC_JOIN;
    const build = (cans) => [
        `Today: ${sc.what}`,
        cans.length ? `By the end: ${cans.join(' ')}` : '',
        `Look for: ${sc.lookFor}`,
        `Be ready to share: ${sc.shareQuestion}`,
        join,
        GC_SIGNOFF,
    ].filter(Boolean).join('\n');
    const cans = [];
    for (const k of shareSkills(row)) {
        const line = cat[k] && String(cat[k].canDo || '').trim();
        if (!line || cans.includes(line)) continue;
        if (cans.length >= SHARE_MAX_SKILLS) break;
        if (cans.length && wordCount(build([...cans, line])) > SHARE_MAX_WORDS) break;
        cans.push(line);
    }
    return build(cans);
}

/** What Copy link for Classroom puts on the clipboard: the post, then the link. */
export const copyText = (body, url) => (body ? `${body}\n\n${url}` : url);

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

// A signed-in teacher in their own (teacher) view. Nobody else ever gets Google's window.
export function canUseGoogle(w = (typeof window !== 'undefined' ? window : null)) {
    if (!w) return false;
    const t = w.agTeacher;
    if (!t || !t.ready || !t.code) return false;
    try { if (w.sessionStorage.getItem('aa_asstu') === '1') return false; } catch (e) { /* storage blocked: still a teacher */ }
    if (typeof w.__aaBlocked === 'function' && w.__aaBlocked(SHARE_BASE)) return false;
    return true;
}

/** Google's share page for this link (its documented share URL; title, body and itemtype as on its button). */
export function shareUrl({ url, title, body = GC_BODY } = {}) {
    if (!url) return '';
    const q = new URLSearchParams({ url });
    const t = String(title || '').slice(0, 200);
    if (t) q.set('title', t);
    if (body) q.set('body', body);
    q.set('itemtype', 'assignment');
    return `${SHARE_BASE}?${q.toString()}`;
}

// A window the size of Google's own share dialog, centred on the teacher's screen.
function features(w) {
    const W = 640, H = 720;
    const left = Math.max(0, Math.round((w.screenX || 0) + ((w.outerWidth || W) - W) / 2));
    const top = Math.max(0, Math.round((w.screenY || 0) + ((w.outerHeight || H) - H) / 2));
    return `popup=yes,width=${W},height=${H},left=${left},top=${top}`;
}

/**
 * Opens Google's Classroom share window for this link. SYNCHRONOUS on purpose: call it straight
 * from the click handler, with nothing awaited before it, or the browser blocks the window.
 * Returns { ok: true, win } only when the browser handed back a window that is open, else
 * { ok: false, reason } ('not-teacher', 'popup', 'error') and the caller shows Copy link.
 */
export function openShare({ url, title, body = GC_BODY } = {}) {
    if (!url) return { ok: false, reason: 'error' };
    if (!canUseGoogle()) return { ok: false, reason: 'not-teacher' };
    let win = null;
    try {
        // No 'noopener' in the features: with it window.open always returns null, and we could
        // not tell a blocked window from an open one. We cut the link back to us ourselves.
        win = window.open(shareUrl({ url, title, body }), '_blank', features(window));
    } catch (e) {
        console.warn('[GC share] share failed', e);
        return { ok: false, reason: 'error' };
    }
    if (!win) return { ok: false, reason: 'popup' };
    if (!stillOpen(win)) return { ok: false, reason: 'popup' };   // shut the moment it opened
    try { win.opener = null; } catch (e) { /* already on Google's page: it can't reach us anyway */ }
    return { ok: true, win };
}

/** Is this window open right now? Only meaningful straight after window.open (see the header). */
export function stillOpen(win) {
    try { return !!win && win.closed === false; } catch (e) { return false; }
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
