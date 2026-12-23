// The two one-time teacher emails (AA-40, 2026-11-30): welcome at sign-up and the class code
// at the first class. The Friday report is weekly-report.js. Wired in index.js.
//
// WHO GETS EMAIL. A teacher account (users/{uid}.role === 'teacher') with a real address on
// its sign-in account. Never: a student, an anonymous session, an account with no email, or a
// student save code (an @save.allgoodacademy.com address, which is no mailbox). Students
// never get email from Allgood Academy (founder decision, 2026-11-25).
//
// EMAIL 1 (welcome). Sent when a profile BECOMES a real teacher: teacherConsent v1 accepted
// (the terms checkbox on /mission-control/, AuthCore.recordTeacherConsent) AND role
// 'teacher'. Sign-up writes the consent first, then creates the class, then flips the role
// (public/mission-control/index.html showSetup()), so the trigger waits for both: it fires on
// the write that makes the pair true. Guards against a backfill: only that transition counts
// (a teacher who already was one never transitions again), and only when the consent was
// accepted in the last CONSENT_FRESH_MS.
//
// EMAIL 2 (class code). Sent when a teacher's FIRST classroom is created (the trigger is on
// classrooms/{code} create, keyed by teacherUid). Only for an account that got email 1: the
// welcome stamp is how "an account created after this deployed" is known, and waiting for
// it also means the welcome always arrives first. The class is created a moment before the
// role flips, so this waits (WAIT_MS at most) for the welcome stamp. A second class, or a
// class whose teacher already has classCodeEmailSentAt, sends nothing. Deleting a teacher's
// last class clears classCodeEmailSentAt (admin-users.js removeClassDoc, AA-181), so the class
// they make next sends its own new code, once.
//
// ONCE ONLY. welcomeSentAt / classCodeEmailSentAt on users/{uid} are claimed in a
// transaction before sending, so a redelivered event cannot send twice; a failed send
// clears its claim. firestore.rules keep both fields away from every client.
'use strict';

const { welcomeEmail, classCodeEmail } = require('./email-templates');
const { NotConfigured } = require('./postmark');

const SAVE_DOMAIN = '@save.allgoodacademy.com';
const CONSENT_FRESH_MS = 24 * 60 * 60 * 1000;
const WAIT_MS = 45 * 1000;
const POLL_MS = 3000;
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;

const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : t.seconds ? t.seconds * 1000 : 0);
const hasConsent = (u) => !!(u && u.teacherConsent && u.teacherConsent.version === 'v1');
const isRealTeacher = (u) => !!(u && u.role === 'teacher' && hasConsent(u));

const TITLES = /^(mr|mrs|ms|miss|mx|dr|prof|sr|sra|srta|profe)\.?$/i;
const WORD = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’-]{0,39}$/;
/* "Hi {firstName}," — the teacher's first name if we have one, otherwise "there". A display
   name that is only the email's local part (what sign-in falls back to) is not a name. A
   leading title keeps its surname ("Ms. Rivera"), since "Hi Ms.," reads wrong. */
function firstNameOf(profile = {}, account = {}) {
    const email = String(account.email || profile.email || '').toLowerCase();
    const local = email.split('@')[0];
    for (const raw of [profile.displayName, account.displayName]) {
        const s = String(raw || '').trim();
        if (!s || s.toLowerCase() === local) continue;
        const parts = s.split(/\s+/);
        if (TITLES.test(parts[0]) && parts[1] && WORD.test(parts[1])) return `${parts[0]} ${parts[1]}`;
        if (WORD.test(parts[0]) && !TITLES.test(parts[0])) return parts[0];
    }
    return 'there';
}

/* The address to write to, or null with the reason. Reads the sign-in account (Auth), never
   only a self-written profile field. */
async function recipientFor(auth, uid, profile) {
    if (!profile || profile.role !== 'teacher') return { to: null, why: 'not a teacher' };
    let account;
    try { account = await auth.getUser(uid); } catch (e) { return { to: null, why: 'no sign-in account' }; }
    const providers = (account.providerData || []).map((p) => p.providerId);
    if (!providers.some((p) => p === 'google.com' || p === 'password')) return { to: null, why: 'anonymous account' };
    const email = String(account.email || '').trim();
    if (!email || !EMAIL_RE.test(email)) return { to: null, why: 'no email' };
    if (email.toLowerCase().endsWith(SAVE_DOMAIN)) return { to: null, why: 'student save code' };
    return { to: email, account };
}

// db: firebase-admin Firestore. auth: firebase-admin Auth. send: postmark.js sender.
function createTeacherEmails({ db, auth, appId, send, FieldValue, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = console, waitMs = WAIT_MS, pollMs = POLL_MS }) {
    const root = db.collection('artifacts').doc(appId);
    const userRef = (uid) => root.collection('users').doc(uid);

    // Claim a stamp in a transaction; false when it is already set (or the check fails).
    async function claim(uid, field, ok) {
        return db.runTransaction(async (tx) => {
            const snap = await tx.get(userRef(uid));
            const u = snap.exists ? snap.data() : null;
            if (!u || u[field] || !ok(u)) return false;
            tx.set(userRef(uid), { [field]: new Date(now()) }, { merge: true });
            return true;
        });
    }
    async function release(uid, field, e) {
        await userRef(uid).set({ [field]: FieldValue.delete() }, { merge: true });
        if (e instanceof NotConfigured) log.warn(`teacher emails: ${field} for ${uid} not sent: ${e.message}`);
        else log.error(`teacher emails: ${field} for ${uid} failed`, e);
    }

    /* Firestore onDocumentWritten for users/{uid}. Returns what it did, for tests and logs. */
    async function onUserWritten(uid, before, after) {
        if (!after || after.role !== 'teacher') return 'not-teacher';       // cheap exit: every student write lands here
        if (!isRealTeacher(after)) return 'not-yet';
        if (isRealTeacher(before)) return 'already-teacher';                // no backfill: only the transition
        if (after.welcomeSentAt) return 'sent-already';
        if (now() - toMs(after.teacherConsent.acceptedAt) > CONSENT_FRESH_MS) return 'old-consent';
        const r = await recipientFor(auth, uid, after);
        if (!r.to) { log.info(`teacher emails: no welcome for ${uid} (${r.why})`); return `skip:${r.why}`; }
        if (!await claim(uid, 'welcomeSentAt', isRealTeacher)) return 'sent-already';
        try {
            await send({ to: r.to, fromName: 'William Allgood', tag: 'welcome', ...welcomeEmail({ firstName: firstNameOf(after, r.account) }) });
        } catch (e) { await release(uid, 'welcomeSentAt', e); return 'failed'; }
        log.info(`teacher emails: welcome sent to ${uid}`);
        return 'sent';
    }

    /* Firestore onDocumentCreated for classrooms/{code}. */
    async function onClassroomCreated(code, data) {
        const uid = data && data.teacherUid;
        if (!uid || typeof uid !== 'string') return 'no-teacher';
        // First class only: this is the only classroom naming this teacher.
        const mine = await root.collection('classrooms').where('teacherUid', '==', uid).limit(2).get();
        if (mine.docs.some((d) => d.id !== code)) return 'not-first';
        // Already deleted (a late or repeated event, AA-181): its code no longer works.
        if (!mine.size) return 'gone';
        // Wait for the welcome stamp (the role flips, then email 1 goes, a moment after the
        // class is written). No stamp in time: an account from before this, or no email.
        let profile = null;
        for (let waited = 0; ; waited += pollMs) {
            const snap = await userRef(uid).get();
            profile = snap.exists ? snap.data() : null;
            if (!profile || profile.classCodeEmailSentAt) return 'sent-already';
            if (profile.welcomeSentAt) break;
            if (waited >= waitMs) return 'no-welcome';
            await sleep(pollMs);
        }
        const r = await recipientFor(auth, uid, profile);
        if (!r.to) { log.info(`teacher emails: no class code email for ${uid} (${r.why})`); return `skip:${r.why}`; }
        if (!await claim(uid, 'classCodeEmailSentAt', (u) => u.role === 'teacher' && !!u.welcomeSentAt)) return 'sent-already';
        try {
            await send({ to: r.to, fromName: 'William Allgood', tag: 'class-code', ...classCodeEmail({ firstName: firstNameOf(profile, r.account), code, className: data.name || (data.teacherName ? `${data.teacherName}'s class` : '') }) });
        } catch (e) { await release(uid, 'classCodeEmailSentAt', e); return 'failed'; }
        log.info(`teacher emails: class code sent to ${uid} for ${code}`);
        return 'sent';
    }

    return { onUserWritten, onClassroomCreated };
}

module.exports = { createTeacherEmails, firstNameOf, recipientFor, isRealTeacher, SAVE_DOMAIN, CONSENT_FRESH_MS };
