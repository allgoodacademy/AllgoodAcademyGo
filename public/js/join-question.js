// THE RETURNING-STUDENT QUESTION (AA-140, DS1, 2026-12-20). Happy path, student stage 3
// ("Keep my progress").
//
// The trap it closes: a student who SAVED (a save code, /js/student-save.js) sits down at a
// new device, types the CLASS code from the board, and joins as a brand-new anonymous student.
// Her teacher sees her twice on the roster and her progress stays behind on the other uid.
// So on a device with nothing on it yet, /join/ and the dashboard's welcome card ask first:
//
//     Have you used Allgood Academy before?
//     [Yes, I have a save code]   [No, I'm new]
//     I used it before but didn't save
//
// "Yes" opens the save code entry; once it has restored her, the class code joins THAT uid
// (classroom_members/{code}_{uid} is deterministic, so never a second roster row). "No" is the
// class code box exactly as before. A device that already has progress never sees the
// question. Nothing here asks a student to sign in before they can play.
//
// Used by /join/ (public/join/index.html) and the dashboard (public/dashboard/index.html).
// Pure helpers first (tests/join-question.test.mjs runs them in Node); the Firebase parts read
// window.AuthCore only when called, so the welcome card can import this before it has loaded.
//
// WHAT IS RECORDED: one event per answer, join_q { answer: 'saved' | 'new' | 'didnt_save' }
// (docs/data-dictionary.md). A constant from the list below, nothing typed, no class code, no
// save code. It is written straight to the events collection under the stream 'join' (a
// reporting population of its own, so it never touches the learning funnel), without a session
// document or a page view: one write per answer.

import {
    doc, getDoc, getDocs, addDoc, collection, query, limit, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

export const JOIN_ANSWERS = Object.freeze(['saved', 'new', 'didnt_save']);

// The note under "I used it before but didn't save". One copy, shown on both surfaces.
export const DIDNT_SAVE_NOTE = "That's OK. Join with your class code. Ask your teacher if your old work needs to move over.";

// THE SHAPE OF A SAVE CODE: three words and four digits, with anything between them
// (MAPLE-RIVER-COMET-4821, "maple river comet 4821"). Only the shape: whether the words are on
// the list is /js/student-save.js normalizeSaveCode's job, when the code is really used. A class
// code (letters and digits, no separators, 1-12 characters) never has this shape, so a box can
// tell the two apart before anything goes over the network.
const SAVE_SHAPE = /^[a-z]{2,12}[^a-z0-9]+[a-z]{2,12}[^a-z0-9]+[a-z]{2,12}[^a-z0-9]+\d{4}$/i;
export function looksLikeSaveCode(raw) {
    return SAVE_SHAPE.test(String(raw || '').trim());
}

/* Is this a device with nothing on it yet? Pure, so both pages and the test agree.
     user          the Firebase user, or null when this browser has no session at all
     profile       users/{uid} data ({} when there is none)
     hasProgress   anything in module_progress or game_scores
     isGenerated   AuthCore.isGeneratedNickname (a made-up "Swift Falcon 42" is no one's name)
   A saved student (not anonymous), a teacher, anyone in a class, anyone who chose a name and
   anyone with progress is NOT fresh: they see the class code box directly, as before. */
export function isFreshDevice({ user, profile = {}, hasProgress = false, isGenerated = () => false } = {}) {
    if (!user) return true;
    if (!user.isAnonymous) return false;
    const p = profile || {};
    if (p.role === 'teacher' || p.classroomCode) return false;
    if (p.displayName && !isGenerated(p.displayName)) return false;
    return !hasProgress;
}

// A cheap first answer, before Firebase: a browser that has never had a session on this site
// (no ag_signed_in, which AuthCore sets the first time any page starts one) is certainly fresh.
// The pages show the question at once in that case, and otherwise ask deviceIsFresh() below.
export function neverHadSession(storage) {
    try { return !(storage || window.localStorage).getItem('ag_signed_in'); } catch (e) { return false; }
}

/* THE HAND-OFF TO THE SAVE CODE ENTRY. Opening a save happens on the dashboard only
   (/js/student-save.js; check-invariants [save-code]), so /join/'s "Yes, I have a save code"
   goes there, and so does "Use it as my save code" for a save code typed into a class code box.
   What travels with it, in this tab's sessionStorage (never a URL, never Firestore):
     c       the class code already in the box (prefilled after the restore), or ''
     s       a save code the student typed into a class code box, to prefill the entry; the
             dashboard removes it the moment it has read it (takeSaveCode)
     after   true: once the save is open, ask for the class code (so the class code joins the
             restored student, the same uid, one roster row)
   Cleared when the class code step is shown, or when the save entry is closed unused. */
export const HANDOFF_KEY = 'ag_join_restore';
function sess(storage) { return storage || window.sessionStorage; }
export function writeHandoff({ c = '', s = '', after = true } = {}, storage) {
    const h = {
        c: String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12),
        s: looksLikeSaveCode(s) ? String(s).trim().slice(0, 48) : '',
        after: after !== false,
    };
    try { sess(storage).setItem(HANDOFF_KEY, JSON.stringify(h)); } catch (e) { /* storage blocked: the entry opens empty */ }
    return h;
}
export function readHandoff(storage) {
    try {
        const h = JSON.parse(sess(storage).getItem(HANDOFF_KEY) || 'null');
        if (!h || typeof h !== 'object') return null;
        return {
            c: String(h.c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12),
            s: looksLikeSaveCode(h.s) ? String(h.s).trim().slice(0, 48) : '',
            after: h.after !== false,
        };
    } catch (e) { return null; }
}
// The typed save code, once: read and removed in one go, so it never outlives the entry.
export function takeSaveCode(storage) {
    const h = readHandoff(storage);
    if (!h || !h.s) return '';
    writeHandoff({ ...h, s: '' }, storage);
    return h.s;
}
export function clearHandoff(storage) {
    try { sess(storage).removeItem(HANDOFF_KEY); } catch (e) { /* nothing to clear */ }
}

const core = () => window.AuthCore;

/* The same answer from Firestore, for a page that has not read any of it yet (/join/). Never
   starts a session. Three small reads for an anonymous session (the profile, and one document at
   most from each progress collection); none for no session or a saved one. Any failure answers
   false, which is the page as it was before this question existed. */
export async function deviceIsFresh() {
    const c = core();
    if (!c) return false;
    try {
        const user = await c.waitForAuthReady();
        if (!user || !user.isAnonymous) return isFreshDevice({ user });
        const { db, appId } = c;
        const snap = await getDoc(doc(db, 'artifacts', appId, 'users', user.uid));
        const profile = snap.exists() ? snap.data() : {};
        if (!isFreshDevice({ user, profile, isGenerated: c.isGeneratedNickname })) return false;
        const [mp, gs] = await Promise.all(['module_progress', 'game_scores'].map((name) => getDocs(query(collection(db, 'artifacts', appId, 'users', user.uid, name), limit(1)))));
        return isFreshDevice({ user, profile, hasProgress: !mp.empty || !gs.empty, isGenerated: c.isGeneratedNickname });
    } catch (e) {
        console.warn('[JoinQuestion] could not tell whether this device is new', e);
        return false;
    }
}

/* The event, built (pure, for the test): exactly the keys firestore.rules #11 allows. */
export function joinQEvent(answer, { uid, sessionId, clientTs }) {
    return {
        schema: 1,
        uid,
        role: 'student',
        isGuest: true,
        module: 'join',
        gameName: 'Have you used Allgood Academy before?',
        stream: 'join',
        sessionId,
        event: 'join_q',
        step: 0,
        meta: { answer },
        clientTs,
    };
}

let visitId = '';
/* Record one answer. Uses this browser's session; on a device with none yet, starts a bare
   anonymous one (AuthCore.anonymousSessionOnly: a uid and nothing else, no profile), which is
   what joining would start a moment later anyway. Never throws, never blocks the page. */
export async function trackJoinQ(answer) {
    if (!JOIN_ANSWERS.includes(answer)) return false;
    const c = core();
    if (!c) return false;
    try {
        const user = c.auth.currentUser || await c.anonymousSessionOnly();
        if (!user) return false;
        if (c.activityAllowed && !(await c.activityAllowed(user))) return false;   // AA-192
        if (!visitId) visitId = `join_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
        await addDoc(collection(c.db, 'artifacts', c.appId, 'events'), {
            ...joinQEvent(answer, { uid: user.uid, sessionId: visitId, clientTs: Date.now() }),
            ts: serverTimestamp(),
        });
        return true;
    } catch (e) {
        console.warn('[JoinQuestion] join_q not recorded', e && e.code);
        return false;
    }
}
