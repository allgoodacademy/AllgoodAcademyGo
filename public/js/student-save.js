// OPTIONAL STUDENT SAVE (2026-11-24). Keeps a student's progress across devices, offered
// from the dashboard only, and only when the student asks. Nothing here runs before
// content: every student still plays at once in an anonymous session (auth-core.js).
//
// SAME STUDENT, NOT A COPY. Saving LINKS a sign-in method onto the anonymous user the
// student already has — exactly as teacher sign-in does in auth-core.js — so the uid never
// changes, and progress, scores and class membership stay where they are. Opening a save on
// another device signs into that same uid. (The September classroom test's duplicate roster
// rows came from copying progress into a new uid; this never copies anything.)
//
//   - 13 or older: Google, linked onto the anonymous user. If that Google account already
//     exists, the student is signed into it instead and told so (saveWithGoogle).
//   - Under 13 (or anyone who prefers it): a SAVE CODE, three words and four digits,
//     e.g. MAPLE-RIVER-COMET-4821, generated on this device. It becomes an email/password
//     credential that exists only in Firebase Auth: the "email" is a hash of the code at
//     save.allgoodacademy.com, a domain that never receives mail, and the password is the
//     code itself. The email is never shown, sent or verified. Because the address is a
//     hash of the WHOLE code, the address alone reveals nothing and every guess needs the
//     full ~43-bit code (see save-words.js), behind Firebase's own attempt limits.
//
// AA-170: A RELOAD MUST NOT LOSE IT EITHER. From just before a link is sent until it is
// confirmed, the code and the uid are also kept in this tab's sessionStorage (PENDING_KEY),
// and the dashboard checks them before it starts a session (resumePendingSave). Never
// localStorage: on a shared Chromebook the next student must not inherit them.
//
// THE CODE NEVER REACHES FIRESTORE. Teachers can read a student's users/{uid} profile and
// every subcollection under it (firestore.rules, the teacher-read rules on users/{userId}),
// so a code stored there would let a teacher open the student's account. This file does
// not import Firestore at all; the only thing it hands to Firestore is the student's chosen
// name, through AuthCore.writeStudentProfile. The code lives in this device's localStorage
// (CODE_KEY) for the dashboard's Show button, and nowhere else but the tab's PENDING_KEY above; if storage is cleared, the
// student uses the copy they wrote down. scripts/check-invariants.js ("save-code") fails
// the build if this file starts importing Firestore or the code key appears anywhere else.
//
// No telemetry here: a name, an email or a code must never reach the events stream.

import { SAVE_WORDS } from '/js/save-words.js';
import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
    initializeAuth, inMemoryPersistence, connectAuthEmulator,
    GoogleAuthProvider, EmailAuthProvider, linkWithCredential,
    signInWithCredential, signInWithEmailAndPassword, signInWithPopup, signOut,
    getAdditionalUserInfo, updateCurrentUser,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';

export const SAVE_DOMAIN = 'save.allgoodacademy.com';
const CODE_KEY = 'ag_save_code';
// sessionStorage only: { uid, code } of a link that was asked for and not yet confirmed.
const PENDING_KEY = 'ag_save_pending';
// The age answer, for this browser session only (sessionStorage). Once a student answers
// "No", Google is not offered again in this session and the question is not asked again,
// so the answer cannot be changed by going back (FTC guidance for a neutral age screen).
const AGE_KEY = 'ag_age_answer';

function core() { return window.AuthCore; }

// --- the code ---------------------------------------------------------------------------
function randomInt(n) {
    // Rejection sampling, so every word is equally likely.
    const limit = Math.floor(0x100000000 / n) * n;
    const buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % n;
}

export function generateSaveCode() {
    const picked = [];
    while (picked.length < 3) {
        const w = SAVE_WORDS[randomInt(SAVE_WORDS.length)];
        if (!picked.includes(w)) picked.push(w);
    }
    const digits = String(randomInt(10000)).padStart(4, '0');
    return [...picked, digits].join('-').toUpperCase();
}

const WORD_SET = new Set(SAVE_WORDS);

// Forgiving: case, spaces, dots and underscores all become the canonical
// WORD-WORD-WORD-1234 a child is retyping from a sticky note. Returns '' when it can't be a
// save code at all, so the caller can say so without a network round trip.
export function normalizeSaveCode(raw) {
    const parts = String(raw || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    if (parts.length !== 4) return '';
    const [a, b, c, d] = parts;
    if (![a, b, c].every((w) => WORD_SET.has(w)) || !/^\d{4}$/.test(d)) return '';
    return [a, b, c, d].join('-').toUpperCase();
}

// The synthetic sign-in address for a code. Never shown, sent or verified.
async function saveEmail(code) {
    const bytes = new TextEncoder().encode(`allgood-save-v1:${code}`);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const hex = [...digest].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
    return `s${hex}@${SAVE_DOMAIN}`;
}

// --- this device ------------------------------------------------------------------------
function store(key, value) {
    try { if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) { /* storage blocked */ }
}
export function shownCode() {
    try { return localStorage.getItem(CODE_KEY) || ''; } catch (e) { return ''; }
}
export function ageAnswer() {
    try { return sessionStorage.getItem(AGE_KEY) || ''; } catch (e) { return ''; }
}
export function setAgeAnswer(answer) {
    // "No" is final for the session; "Yes" may still choose a save code, which is not a change.
    if (ageAnswer() === 'no') return;
    try { sessionStorage.setItem(AGE_KEY, answer === 'yes' ? 'yes' : 'no'); } catch (e) { /* ignore */ }
}
export function googleAllowed() { return ageAnswer() !== 'no'; }

// A student session is never an "account" for analytics: GA4 on the dashboard loads only
// behind ag_account (signed-in teachers). Saving or opening a save clears it, fail-closed.
function markStudentSession() {
    core().markSignedIn();
    store('ag_account', null);
}

// 'code' | 'google' | null (anonymous, not saved) | 'account' (a teacher or legacy account).
export function saveState(user) {
    if (!user || user.isAnonymous) return null;
    const providers = user.providerData || [];
    if (providers.some((p) => p.providerId === 'password' && String(p.email || '').endsWith(`@${SAVE_DOMAIN}`))) return 'code';
    if (providers.some((p) => p.providerId === 'google.com')) return 'google';
    return 'account';
}

// --- save -------------------------------------------------------------------------------
// AA-167: NEVER LOSE A CODE. The link is the real save; the name that follows is not, so it
// may never hide the code. And a reply lost on the way back (the server linked the code, this
// browser never heard) leaves the code here and in PENDING_KEY: the next press, or the next
// load of the dashboard in this tab, checks that same code before anything else.
const NAME_WAIT_MS = 3000;
let attempt = null; // { uid, code }: a link was asked for and no success has come back
let made = null;    // { uid, code }: saved by this page (also covers blocked storage)

const NOT_FOUND = /invalid-credential|user-not-found|wrong-password|invalid-login-credentials/;

function pendingSave() {
    try {
        const p = JSON.parse(sessionStorage.getItem(PENDING_KEY));
        return p && p.uid && p.code && normalizeSaveCode(p.code) === p.code ? p : null;
    } catch (e) { return null; }
}
function keepPending(value) {
    attempt = value;
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(value)); } catch (e) { /* storage blocked: memory only */ }
}
function dropPending() {
    try { sessionStorage.removeItem(PENDING_KEY); } catch (e) { /* storage blocked */ }
}
// A save was confirmed, another was opened, or the student left: nothing is left to check.
export function forgetCodes() { attempt = null; made = null; dropPending(); }
// The server has never heard of this code. Only that code: a slow answer must not drop a newer one.
function forgetIfStill({ code }) {
    if (attempt && attempt.code === code) attempt = null;
    const left = pendingSave();
    if (left && left.code === code) dropPending();
}

// The code this session is already saved under, if this page or this device has it.
async function codeInHand(user) {
    if (!user) return '';
    if (made && made.uid === user.uid) return made.code;
    const code = shownCode();
    if (!code || saveState(user) !== 'code') return '';
    const email = await saveEmail(code);
    return user.providerData.some((p) => p.email === email) ? code : '';
}

// Did the link whose reply never came go through? Signing in with that same code answers it,
// and opens the same student. It has to be a sign-in: the server ends the old session when it
// links, so the next call on it signs the student out.
async function wentThrough({ uid, code }) {
    try {
        const { user } = await signInWithEmailAndPassword(core().auth, await saveEmail(code), code);
        return user.uid === uid;
    } catch (e) {
        if (NOT_FOUND.test(e.code || '')) return false;
        throw e;
    }
}

// Did it go through? Asked on a second, memory-only Auth, so looking never changes who this
// tab is. Resolves to { user, app } when it did; null when it didn't (the code is forgotten)
// or nobody could say (offline: the code is kept for the next load).
async function lookUp(left) {
    await core().waitForAuthReady();
    const { auth } = core();
    const now = auth.currentUser;
    // A signed-in account that isn't this student (a teacher, another save): not theirs to see.
    if (now && !now.isAnonymous && now.uid !== left.uid) { forgetIfStill(left); return null; }
    const app = initializeApp(auth.app.options, `save-check-${Date.now()}`);
    try {
        const aside = initializeAuth(app, { persistence: inMemoryPersistence });
        const emu = auth.emulatorConfig;   // set only when this page runs against the local emulator
        if (emu) connectAuthEmulator(aside, `${emu.protocol}://${emu.host}:${emu.port}`, { disableWarnings: true });
        const { user } = await signInWithEmailAndPassword(aside, await saveEmail(left.code), left.code);
        if (user.uid === left.uid) return { user, app };
        forgetIfStill(left);
    } catch (e) {
        if (NOT_FOUND.test(e.code || '')) forgetIfStill(left);
        else console.warn('[StudentSave] could not check the last save', e.code || e);
    }
    deleteApp(app).catch(() => {});
    return null;
}

// AA-170: the dashboard calls this before it starts a session. Resolves within `ms` to
//   null                 nothing to bring back (or not known yet);
//   { code }             it had saved: this tab is now that student;
//   { code, ask: true }  it had saved, but this tab has another session: ask, then openPendingSave().
export async function resumePendingSave(ms) {
    const left = pendingSave();
    if (!left) return null;
    attempt = left;
    let timer;
    const found = await Promise.race([lookUp(left), new Promise((ok) => { timer = setTimeout(ok, ms, null); })]);
    clearTimeout(timer);
    // A late answer is dropped here, so it can never switch the session under the student.
    if (!found) return null;
    const { auth } = core();
    try {
        if (auth.currentUser && auth.currentUser.uid !== left.uid) return { code: left.code, ask: true };
        await updateCurrentUser(auth, found.user);
        forgetCodes();
        made = { uid: left.uid, code: left.code };
        store(CODE_KEY, left.code);
        markStudentSession();
        return { code: left.code };
    } finally {
        deleteApp(found.app).catch(() => {});
    }
}

// "Yes, open it." Returns openWithCode's answer, with the code when it opened.
export async function openPendingSave() {
    const left = pendingSave() || attempt;
    if (!left) return { ok: false, reason: 'not_found' };
    const result = await openWithCode(left.code);
    return result.ok ? { ...result, code: left.code } : result;
}

// Links a new code onto this anonymous session and returns it.
async function linkNewCode() {
    const user = core().auth.currentUser;
    if (!user || !user.isAnonymous) throw Object.assign(new Error('not an anonymous session'), { code: 'save/not-anonymous' });
    // A retry after a failure keeps the code it already asked for.
    let code = attempt && attempt.uid === user.uid ? attempt.code : generateSaveCode();
    for (let tries = 0; ; tries++) {
        keepPending({ uid: user.uid, code });
        try {
            const credential = EmailAuthProvider.credential(await saveEmail(code), code);
            await core().accountChange(() => linkWithCredential(user, credential));   // AA-197: never beside a nickname write
            return code;
        } catch (e) {
            // A code someone already has (vanishingly rare): draw another.
            if (tries < 3 && /email-already-in-use|credential-already-in-use/.test(e.code || '')) { code = generateSaveCode(); continue; }
            throw e;
        }
    }
}

// The name only; the code is never passed to Firestore. Waits a few seconds at most, then
// lets the write finish on its own. A name that fails can be set again in the profile.
async function saveName(user, name) {
    const write = core().writeStudentProfile(user, { displayName: name })
        .catch((e) => console.warn('[StudentSave] name not saved', e));
    await Promise.race([write, new Promise((ok) => setTimeout(ok, NAME_WAIT_MS))]);
}

// Under 13 (or by choice): a first name or nickname, then a code linked onto this session.
export async function saveWithCode(name) {
    const now = core().auth.currentUser;
    let code = await codeInHand(now);
    // Only for the session it was asked for: checking it from another one would switch accounts.
    if (!code && attempt && (!now || now.uid === attempt.uid) && await wentThrough(attempt)) code = attempt.code;
    if (!code) code = await linkNewCode();
    // AA-197: the session ended as the link landed (signed out in another tab, say). The code is
    // saved, so sign back in with it. If that can't be done now, the code is still held in
    // `attempt` and PENDING_KEY for the next press: it is let go only once there is a student.
    if (!core().auth.currentUser && !(attempt && await wentThrough(attempt))) throw Object.assign(new Error('the session ended'), { code: 'save/session-ended' });
    const user = core().auth.currentUser;
    forgetCodes();
    made = { uid: user.uid, code };
    store(CODE_KEY, code);
    markStudentSession();
    if (name) await saveName(user, name);
    return { code };
}

// 13 or older. Must be called straight from a click, before any await, so the popup opens.
// Returns { existing: true } when that Google account already had a save and this device
// was signed into it instead (what was done on this device before is not moved over).
export async function saveWithGoogle() {
    if (!googleAllowed()) throw Object.assign(new Error('Google is not offered this session'), { code: 'save/age' });
    const { auth } = core();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const current = auth.currentUser;
    let existing = false;
    if (current && current.isAnonymous) {
        try {
            await core().linkGoogle(current, provider);   // AA-200: opens now, and keeps the session
        } catch (e) {
            if (e.code !== 'auth/credential-already-in-use') throw e;
            // That Google account already has a save: sign into it (same as teacher sign-in).
            const cred = GoogleAuthProvider.credentialFromError(e);
            if (!cred) throw e;
            await signInWithCredential(auth, cred);
            existing = true;
        }
    } else {
        await signInWithPopup(auth, provider);
        existing = true;
    }
    forgetCodes();
    markStudentSession();
    return { existing };
}

// --- open a save on another device -------------------------------------------------------
export async function openWithCode(raw) {
    const code = normalizeSaveCode(raw);
    if (!code) return { ok: false, reason: 'format' };
    try {
        await signInWithEmailAndPassword(core().auth, await saveEmail(code), code);
    } catch (e) {
        if (/invalid-credential|user-not-found|wrong-password|invalid-login-credentials|invalid-email/.test(e.code || '')) return { ok: false, reason: 'not_found' };
        if (/too-many-requests/.test(e.code || '')) return { ok: false, reason: 'rate' };
        throw e;
    }
    forgetCodes();
    store(CODE_KEY, code);
    markStudentSession();
    return { ok: true };
}

// "Use Google" on a new device. Never mints an account: a Google sign-in that turns out to
// CREATE one (no save exists) is deleted on the spot and this device's anonymous session is
// put back, so a student who skipped the age question cannot make a Google save this way.
export async function openWithGoogle() {
    if (!googleAllowed()) return { ok: false, reason: 'age' };
    const { auth } = core();
    const before = auth.currentUser;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const info = getAdditionalUserInfo(result);
    if (info && info.isNewUser) {
        try { await result.user.delete(); } catch (e) { console.warn('[StudentSave] could not remove new account', e); }
        if (before) { try { await updateCurrentUser(auth, before); } catch (e) { /* a fresh session starts on reload */ } }
        return { ok: false, reason: 'not_found' };
    }
    forgetCodes();
    markStudentSession();
    return { ok: true };
}

// Shared Chromebooks: leave this device. The save itself is untouched.
export async function signOutDevice() {
    forgetCodes();
    await signOut(core().auth);
    store(CODE_KEY, null);
    core().clearSignedIn();
}

window.StudentSave = {
    SAVE_DOMAIN, generateSaveCode, normalizeSaveCode, shownCode, ageAnswer, setAgeAnswer, googleAllowed,
    saveState, saveWithCode, saveWithGoogle, openWithCode, openWithGoogle, signOutDevice,
    resumePendingSave, openPendingSave, forgetCodes,
};
