// Insider's "Manage users" (2026-11-28): callable functions an allowlisted admin runs from
// Insider's Users page. Admin SDK, so they can do what a browser never may: create and
// delete Auth accounts, set a password, disable a sign-in.
//
//   adminCreateUser        a teacher (email + password), a 13+ student (email + password) or
//                          a code student (the same save-code account student-save.js makes)
//   adminUpdateUser        display name, email, role, class, Pro, test flag, disable / enable
//   adminSetPassword       TEST ACCOUNTS ONLY; a real account is refused and offered
//                          adminSendPasswordReset instead
//   adminSendPasswordReset emails Firebase's own reset link from learning@
//   adminDeleteUsers       up to 100 uids: the Auth account and every record tied to the uid
//   adminDeleteClass       one class code: every document naming the class (AA-69), and with
//                          includeStudents, the data of members who are in no other class.
//                          A preview (dryRun) unless the caller sends dryRun: false AND
//                          confirm: 'DELETE <code>'. Runbook: docs/data-deletion.md
//   adminSetActivityOff    (AA-192) one student: stop recording their activity and delete the
//                          activity record already kept. A preview unless the caller sends
//                          dryRun: false AND confirm: 'DELETE ACTIVITY'. See its comment below.
//   teacherDeleteClass     (AA-75) NOT an admin function: Mission Control's "Delete class", for
//                          the class's own teacher only. adminDeleteClass's class-level deletes,
//                          never a student's own records. See its comment below.
//   teacherRemoveStudent   (AA-187) NOT an admin function: Mission Control's "Remove from class",
//                          for the class's own teacher only. Takes one student off one class;
//                          never their own records. See its comment below.
//
// WHO MAY CALL. The same test firestore.rules uses (isAllowlistedAdmin): the caller's
// verified sign-in email is on the allowlist AND email_verified is true. Checked first, in
// every admin function, before anything is read. (teacherDeleteClass and teacherRemoveStudent
// are the exceptions: their caller must be the class's own teacher, checked against
// classrooms/{code}.teacherUid.)
//
// SECRETS. A generated password or save code is returned to the caller once and is never
// written to Firestore, the audit log or a log line. The audit log records which fields
// changed, never a password.
//
// AUDIT. Every call that gets past the admin check writes admin_audit/{id}:
//   { action, targetUids, fieldsChanged, by, at }  (plus `dryRun` / `failed` where true)
// Admin read-only in firestore.rules; nothing can edit or delete it.
'use strict';

const crypto = require('node:crypto');
const SAVE_WORDS = require('./save-words.json');
const REGISTRY = require('./shared/modules-registry.json');

// The Español stories' ids (registry type 'story'): a teacher's rubric taps on a student live
// at classrooms/{code}/rubric_scores/{uid}_{story}, one per story (firestore.rules #6e).
const STORY_IDS = REGISTRY.modules.filter((m) => m.type === 'story').map((m) => m.id);

const ADMIN_EMAILS = ['balgood93@gmail.com', 'learning@allgoodacademy.com'];
const SAVE_DOMAIN = 'save.allgoodacademy.com';
const MAX_DELETE = 100;
const ACTIVITY_CONFIRM = 'DELETE ACTIVITY';   // adminSetActivityOff's typed confirmation (AA-192)
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;
const CODE_RE = /^[A-Za-z0-9_-]{1,64}$/;
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// An error the callable wrapper turns into an HttpsError with the same code.
class AdminError extends Error {
    constructor(code, message, details) { super(message); this.code = code; this.details = details; }
}
const bad = (msg) => new AdminError('invalid-argument', msg);

// "Leave no data behind" (AA-75): the stored Insider summaries outlive a deleted class, and
// insider_daily days older than 35 are never rewritten by the hourly rollup, so a class delete
// takes the code out of them itself. scrubCode returns { value, changed }: array items that ARE
// the code, or a plain object with a field equal to it (a per-class row), are dropped; so are
// object keys and fields equal to it. Timestamps and other non-plain values are left as they are.
const isPlain = (v) => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
function scrubCode(v, code) {
    if (Array.isArray(v)) {
        let changed = false;
        const out = [];
        for (const x of v) {
            if (x === code || (isPlain(x) && Object.values(x).includes(code))) { changed = true; continue; }
            const r = scrubCode(x, code);
            changed = changed || r.changed;
            out.push(r.value);
        }
        return { value: out, changed };
    }
    if (isPlain(v)) {
        let changed = false;
        const out = {};
        for (const [k, x] of Object.entries(v)) {
            if (k === code || x === code) { changed = true; continue; }
            const r = scrubCode(x, code);
            changed = changed || r.changed;
            out[k] = r.value;
        }
        return { value: out, changed };
    }
    return { value: v, changed: false };
}
// The rollup's stored documents that can name a class code (functions/rollups.js).
const SUMMARY_COLLECTIONS = ['insider_summary', 'insider_daily'];

function isAdmin(auth) {
    const t = auth && auth.token;
    return !!t && typeof t.email === 'string' && ADMIN_EMAILS.includes(t.email.toLowerCase()) && t.email_verified === true;
}

// --- generated credentials ------------------------------------------------------------
// 16 characters from an alphabet without look-alikes (no 0/O, 1/l/I): about 93 bits.
const PW_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
function generatePassword() {
    let out = '';
    for (let i = 0; i < 16; i++) out += PW_CHARS[crypto.randomInt(PW_CHARS.length)];
    return out;
}
// Exactly student-save.js's code and address: three different words plus four digits, and
// s<first 40 hex of sha256("allgood-save-v1:" + CODE)>@save.allgoodacademy.com. The code is
// the password. A student opens it with "I have a save code" on the dashboard.
function generateSaveCode() {
    const picked = [];
    while (picked.length < 3) {
        const w = SAVE_WORDS[crypto.randomInt(SAVE_WORDS.length)];
        if (!picked.includes(w)) picked.push(w);
    }
    return [...picked, String(crypto.randomInt(10000)).padStart(4, '0')].join('-').toUpperCase();
}
function saveEmail(code) {
    return `s${crypto.createHash('sha256').update(`allgood-save-v1:${code}`).digest('hex').slice(0, 40)}@${SAVE_DOMAIN}`;
}

function createAdminUsers({ db, auth, appId, FieldValue, Timestamp, sendMail, from, now = Date.now, log = console, storyIds = STORY_IDS, loadMetrics = () => import('./shared/metrics.mjs') }) {
    const root = db.collection('artifacts').doc(appId);
    const users = root.collection('users');
    const ts = (ms) => Timestamp.fromMillis(ms);

    // Who did it: the signed-in email (an admin, or a teacher), else the uid.
    const byOf = (request) => (request.auth.token && typeof request.auth.token.email === 'string' ? request.auth.token.email.toLowerCase() : `uid:${request.auth.uid}`);
    const auditRow = (request, action, targetUids, fieldsChanged, extra = {}) => ({
        action, targetUids, fieldsChanged, by: byOf(request), at: FieldValue.serverTimestamp(), ...extra,
    });
    async function audit(...args) {
        await root.collection('admin_audit').add(auditRow(...args));
    }
    function guard(request) {
        if (!isAdmin(request.auth)) throw new AdminError('permission-denied', 'Admins only.');
        return request.data || {};
    }
    const cleanName = (v) => String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
    const cleanEmail = (v) => { const e = String(v || '').trim().toLowerCase(); if (!EMAIL_RE.test(e)) throw bad('That email address does not look right.'); return e; };
    const cleanUid = (v) => { if (typeof v !== 'string' || !UID_RE.test(v)) throw bad('A user id is required.'); return v; };

    async function classroom(code) {
        if (!CODE_RE.test(String(code || ''))) throw bad('That class code does not look right.');
        const snap = await root.collection('classrooms').doc(code).get();
        return snap.exists ? snap.data() : null;
    }
    async function joinClass(uid, code) {
        await root.collection('classroom_members').doc(`${code}_${uid}`).set({ classroomCode: code, uid, joinedAt: FieldValue.serverTimestamp() });
    }
    async function leaveClass(uid, code) {
        if (code) await root.collection('classroom_members').doc(`${code}_${uid}`).delete();
    }
    async function setPro(uid, on, by) {
        await root.collection('teacher_plans').doc(uid).set({
            plan: on ? 'pro' : 'free', proUntil: on ? ts(now() + YEAR_MS) : null, grantedBy: by, note: on ? 'Set from Insider > Users.' : '', interval: 'year', updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });   // merge: keeps refundedBefore (AA-34), set by hand on the Plan card
    }

    // ---- adminCreateUser ---------------------------------------------------------------
    async function createUser(request) {
        const d = guard(request);
        const type = d.type;
        if (!['teacher', 'student', 'code'].includes(type)) throw bad('type must be teacher, student or code.');
        const isTest = d.isTest !== false;                       // a test account unless unticked
        const displayName = cleanName(d.displayName) || (type === 'teacher' ? 'Teacher' : 'Student');
        const classCode = d.classCode ? String(d.classCode).trim().toUpperCase() : '';
        const pro = d.pro === true;
        if (pro && type !== 'teacher') throw bad('Pro is a teacher plan.');
        const cls = classCode ? await classroom(classCode) : null;
        if (classCode && type !== 'teacher' && !cls) throw new AdminError('not-found', `There is no class ${classCode}.`);
        if (classCode && type === 'teacher' && cls) throw new AdminError('already-exists', `Class code ${classCode} is already in use. Leave it blank to let the teacher create their own.`);

        let email, secret;
        if (type === 'code') {
            // A fresh code each try: two students must never share one.
            for (let tries = 0; ; tries++) {
                secret = generateSaveCode(); email = saveEmail(secret);
                try { await auth.getUserByEmail(email); } catch (e) { if (e.code === 'auth/user-not-found') break; throw e; }
                if (tries > 4) throw new AdminError('internal', 'Could not make a unique save code. Try again.');
            }
        } else {
            email = cleanEmail(d.email);
            if (email.endsWith(`@${SAVE_DOMAIN}`)) throw bad('That address is reserved for save codes.');
            secret = generatePassword();
        }
        let rec;
        try { rec = await auth.createUser({ email, password: secret, displayName, emailVerified: false }); } catch (e) {
            if (e.code === 'auth/email-already-exists') throw new AdminError('already-exists', 'An account with that email already exists.');
            throw e;
        }
        const uid = rec.uid;
        const profile = {
            displayName, role: type === 'teacher' ? 'teacher' : 'student',
            // A code student is still a guest, exactly as when a student saves from the dashboard.
            isGuest: type === 'code', email: type === 'code' ? null : email,
            isTest, createdByAdmin: true, lastLogin: FieldValue.serverTimestamp(),
            ...(classCode ? { classroomCode: classCode } : {}),
        };
        const batch = db.batch();
        batch.set(users.doc(uid), profile);
        if (classCode && type === 'teacher') {
            batch.set(root.collection('classrooms').doc(classCode), { teacherUid: uid, teacherName: displayName, name: '', createdAt: FieldValue.serverTimestamp() });
            batch.set(root.collection('teacher_free_class').doc(uid), { firstClassCode: classCode, createdAt: FieldValue.serverTimestamp() });
        }
        await batch.commit();
        if (classCode && type !== 'teacher') await joinClass(uid, classCode);
        if (pro) await setPro(uid, true, request.auth.token.email);
        await audit(request, 'adminCreateUser', [uid], ['type:' + type, 'displayName', ...(type === 'code' ? [] : ['email']), 'isTest', ...(classCode ? ['classroomCode'] : []), ...(pro ? ['plan'] : [])]);
        log.info(`adminCreateUser: ${type} ${uid}${isTest ? ' (test)' : ''}`);
        // Shown once in Insider. Never stored anywhere by this function.
        return type === 'code' ? { uid, type, saveCode: secret, isTest } : { uid, type, email, password: secret, isTest };
    }

    // ---- adminUpdateUser ---------------------------------------------------------------
    async function updateUser(request) {
        const d = guard(request);
        const uid = cleanUid(d.uid);
        const ref = users.doc(uid);
        const snap = await ref.get();
        const prior = snap.exists ? snap.data() : {};
        const patch = {}, authPatch = {}, changed = [];

        if (d.displayName !== undefined) { const n = cleanName(d.displayName); if (!n) throw bad('A display name cannot be empty.'); patch.displayName = n; authPatch.displayName = n; changed.push('displayName'); }
        if (d.email !== undefined) {
            const e = cleanEmail(d.email);
            if (e.endsWith(`@${SAVE_DOMAIN}`)) throw bad('That address is reserved for save codes.');
            patch.email = e; authPatch.email = e; authPatch.emailVerified = false; changed.push('email');
        }
        if (d.role !== undefined) {
            if (!['student', 'teacher'].includes(d.role)) throw bad('role must be student or teacher.');
            patch.role = d.role; changed.push('role');
        }
        if (d.isTest !== undefined) { patch.isTest = d.isTest === true; changed.push('isTest'); }
        if (d.disabled !== undefined) { patch.disabled = d.disabled === true; authPatch.disabled = d.disabled === true; changed.push('disabled'); }
        // A deletion request logged by an admin (AA-72): the date it arrived starts Insider's
        // 30-day countdown. Logging it again keeps the first date; false clears it. The request
        // itself is answered with adminDeleteUsers, which deletes the profile and so this mark.
        if (d.deletionRequested !== undefined) {
            patch.deletionRequestedAt = d.deletionRequested === true ? (prior.deletionRequestedAt || FieldValue.serverTimestamp()) : FieldValue.delete();
            changed.push('deletionRequestedAt');
        }
        let newCode;
        if (d.classCode !== undefined) {
            newCode = d.classCode ? String(d.classCode).trim().toUpperCase() : '';
            const role = patch.role || prior.role || 'student';
            if (newCode) {
                const cls = await classroom(newCode);
                if (!cls) throw new AdminError('not-found', `There is no class ${newCode}.`);
                // A teacher's code is the class they teach (firestore.rules teacherCodeOk), so it must be theirs.
                if (role === 'teacher' && cls.teacherUid !== uid) throw new AdminError('failed-precondition', `Class ${newCode} belongs to another teacher. A teacher's class is one they own.`);
            }
            patch.classroomCode = newCode || FieldValue.delete(); changed.push('classroomCode');
        }
        if (d.pro !== undefined) changed.push('plan');
        if (!changed.length) throw bad('Nothing to change.');

        if (Object.keys(authPatch).length) {
            try { await auth.updateUser(uid, authPatch); } catch (e) {
                if (e.code === 'auth/email-already-exists') throw new AdminError('already-exists', 'Another account already uses that email.');
                if (e.code === 'auth/user-not-found') throw new AdminError('not-found', 'This user has no sign-in account (an old or deleted guest). Only the test flag, role and class can be changed.');
                throw e;
            }
        }
        if (Object.keys(patch).length) await ref.set(patch, { merge: true });
        if (newCode !== undefined && (patch.role || prior.role || 'student') !== 'teacher') {
            if (prior.classroomCode && prior.classroomCode !== newCode) await leaveClass(uid, prior.classroomCode);
            if (newCode) await joinClass(uid, newCode);
        }
        if (d.pro !== undefined) await setPro(uid, d.pro === true, request.auth.token.email);
        await audit(request, 'adminUpdateUser', [uid], changed);
        return { uid, changed };
    }

    // ---- adminSetPassword (test accounts only) -----------------------------------------
    async function setPassword(request) {
        const d = guard(request);
        const uid = cleanUid(d.uid);
        const snap = await users.doc(uid).get();
        if (!snap.exists || snap.data().isTest !== true) {
            await audit(request, 'adminSetPassword', [uid], [], { failed: 'not-a-test-account' });
            throw new AdminError('failed-precondition', 'Passwords can only be set on test accounts. Send this person a reset email instead.', { offer: 'adminSendPasswordReset' });
        }
        const rec = await auth.getUser(uid).catch(() => null);
        if (!rec) throw new AdminError('not-found', 'This user has no sign-in account.');
        if (String(rec.email || '').endsWith(`@${SAVE_DOMAIN}`)) throw new AdminError('failed-precondition', 'A save-code account signs in with its code, which cannot be changed. Create a new code student instead.');
        if (!rec.email) throw new AdminError('failed-precondition', 'This account has no email to sign in with.');
        const password = generatePassword();
        await auth.updateUser(uid, { password });
        await audit(request, 'adminSetPassword', [uid], ['password (value not recorded)']);
        return { uid, email: rec.email, password };
    }

    // ---- adminSendPasswordReset --------------------------------------------------------
    async function sendPasswordReset(request) {
        const d = guard(request);
        const uid = cleanUid(d.uid);
        const rec = await auth.getUser(uid).catch(() => null);
        if (!rec || !rec.email) throw new AdminError('failed-precondition', 'This account has no email address to send a reset link to.');
        if (rec.email.endsWith(`@${SAVE_DOMAIN}`)) throw new AdminError('failed-precondition', 'A save-code account has no mailbox. The student signs in with the code.');
        if (!rec.providerData.some((p) => p.providerId === 'password')) throw new AdminError('failed-precondition', 'This account signs in with Google, so it has no password to reset.');
        const link = await auth.generatePasswordResetLink(rec.email);
        await sendMail({
            from, to: rec.email, subject: 'Reset your Allgood Academy password',
            text: ['Hello,', '', 'Use this link to choose a new password for your Allgood Academy account:', '', link, '', 'If you did not ask for this, you can ignore this email; your password stays as it is.', '', 'Allgood Academy', 'learning@allgoodacademy.com'].join('\n'),
        });
        await audit(request, 'adminSendPasswordReset', [uid], []);
        return { uid, sentTo: rec.email };
    }

    // ---- adminDeleteUsers --------------------------------------------------------------
    // Everything Insider's old in-browser deletion tool removed, moved here, plus the Auth
    // account, the class memberships and the uid-keyed plan documents.
    async function recordsFor(uid) {
        const refs = [];
        for (const sub of await users.doc(uid).listCollections()) {
            for (const d of await sub.listDocuments()) {
                for (const inner of await d.listCollections()) refs.push(...await inner.listDocuments());   // game_scores/{id}/scenario_attempts
                refs.push(d);
            }
        }
        const whereDocs = async (col, field) => (await root.collection(col).where(field, '==', uid).get()).docs;
        const where = async (col, field) => (await whereDocs(col, field)).map((x) => x.ref);
        const memberships = await whereDocs('classroom_members', 'uid');
        const extras = await whereDocs('classroom_assignments', 'uid');
        // A teacher's notices from Allgood Academy (AA-75, Message teachers) go with the account.
        refs.push(...await where('teacher_notices', 'toUid'));
        // The log of rescue notes about their classes (RN1, AA-182).
        refs.push(...await where('rescue_notes', 'uid'));
        // What the team logged about contacting them (CH1, AA-184, teacher_contacts), and which
        // Friday reports they were sent (weekly_report_log), which Contact history shows.
        refs.push(...await where('teacher_contacts', 'uid'), ...await where('weekly_report_log', 'uid'));
        // A teacher's check-ins on modules (TF1, AA-123, teacher_checkins) and their Inbox copies
        // (messages, by senderUid below) go with the account too.
        refs.push(...await where('teacher_checkins', 'teacherUid'));
        refs.push(...await where('messages', 'senderUid'), ...await where('course_feedback', 'uid'), ...await where('topic_selections', 'uid'),
            ...await where('sessions', 'uid'), ...await where('events', 'uid'), ...memberships.map((x) => x.ref), ...extras.map((x) => x.ref));
        const profile = await users.doc(uid).get();
        // The teacher's rubric taps on this student (AA-69): one per class they are or were in
        // (memberships and extras, read before they are deleted, plus the profile's legacy
        // classroomCode) and per Español story. Read by id, so no index is needed.
        const codes = new Set([...memberships, ...extras].map((x) => x.data().classroomCode));
        if (profile.exists && profile.data().classroomCode) codes.add(profile.data().classroomCode);
        const rubricRefs = [];
        for (const code of codes) {
            if (typeof code !== 'string' || !CODE_RE.test(code)) continue;
            // Their ballot in a class that is live right now (AA-188): gone when class ends anyway.
            rubricRefs.push(root.collection('classrooms').doc(code).collection('live_ballots').doc(uid));
            for (const story of storyIds) rubricRefs.push(root.collection('classrooms').doc(code).collection('rubric_scores').doc(`${uid}_${story}`));
        }
        if (rubricRefs.length) refs.push(...(await db.getAll(...rubricRefs)).filter((x) => x.exists).map((x) => x.ref));
        const recruit = profile.exists ? profile.data().recruitCode : null;
        if (typeof recruit === 'string' && recruit && !recruit.includes('/')) refs.push(root.collection('recruit_codes').doc(recruit));
        for (const col of ['teacher_plans', 'teacher_free_class', 'teacher_pro_use']) { const s = await root.collection(col).doc(uid).get(); if (s.exists) refs.push(s.ref); }
        if (profile.exists) refs.push(profile.ref);
        return { refs, profile: profile.exists ? profile.data() : null };
    }
    // ON1 (AA-100): a deleted person's row leaves Insider's People rollup (insider_people/*,
    // functions/rollups.js) at once, not at the next hourly run. Rows are edited, not chunks deleted.
    async function dropPeopleRows(uids) {
        const gone = new Set(uids);
        if (!gone.size) return 0;
        let n = 0;
        const writer = db.bulkWriter();
        for (const d of (await root.collection('insider_people').get()).docs) {
            const rows = Array.isArray(d.data().rows) ? d.data().rows : [];
            const keep = rows.filter((r) => !(r && gone.has(r.uid)));
            if (keep.length !== rows.length) { n += rows.length - keep.length; writer.update(d.ref, { rows: keep }); }
        }
        await writer.close();
        return n;
    }
    async function deleteUsers(request) {
        const d = guard(request);
        const uids = Array.isArray(d.uids) ? [...new Set(d.uids)] : [];
        if (!uids.length) throw bad('Choose at least one user.');
        if (uids.length > MAX_DELETE) throw bad(`At most ${MAX_DELETE} users per call.`);
        uids.forEach(cleanUid);
        if (uids.includes(request.auth.uid)) throw new AdminError('failed-precondition', 'You cannot delete the account you are signed in with.');
        const dryRun = d.dryRun === true;
        const results = [];
        let documents = 0, accounts = 0;
        for (const uid of uids) {
            const rec = await auth.getUser(uid).catch(() => null);
            if (rec && rec.email && ADMIN_EMAILS.includes(rec.email.toLowerCase())) throw new AdminError('failed-precondition', 'An admin account cannot be deleted from Insider.');
            const { refs, profile } = await recordsFor(uid);
            const classes = (await root.collection('classrooms').where('teacherUid', '==', uid).get()).size;
            if (!dryRun) {
                const writer = db.bulkWriter();
                refs.forEach((r) => writer.delete(r));
                await writer.close();
                if (rec) await auth.deleteUser(uid);
            }
            if (!dryRun) await dropPeopleRows([uid]);
            documents += refs.length; if (rec) accounts += 1;
            // classesKept: classes this teacher owns are left in place (their students' work is not this user's data).
            results.push({ uid, documents: refs.length, account: !!rec, name: profile ? (profile.displayName || '') : '', classesKept: classes });
        }
        await audit(request, 'adminDeleteUsers', uids, [], { dryRun, documents, accounts });
        if (!dryRun) log.info(`adminDeleteUsers: ${uids.length} user(s), ${documents} document(s), ${accounts} account(s)`);
        return { dryRun, users: uids.length, documents, accounts, results };
    }

    // For the upkeep job (functions/upkeep.js): the same removal, for one uid, without a
    // caller. Not exported as a callable.
    async function purgeUser(uid, { dryRun = true } = {}) {
        const { refs } = await recordsFor(uid);
        if (!dryRun) {
            const writer = db.bulkWriter();
            refs.forEach((r) => writer.delete(r));
            await writer.close();
            await auth.deleteUser(uid).catch((e) => { if (e.code !== 'auth/user-not-found') throw e; });
            await dropPeopleRows([uid]);
        }
        return { uid, documents: refs.length };
    }
    // ---- adminSetActivityOff (AA-192) ---------------------------------------------------
    // A parent asked us to stop recording their child's activity. Off: users/{uid}.activityOff is
    // set first (from then on every page stops, and firestore.rules refuses the writes), then the
    // record already kept is deleted. ACTIVITY is what describes a visit: sessions, events,
    // launches, ratings, each answer (scenario_attempts, and second_tries since AA-208), and two
    // retired collections, topic answers and continuity_bank. KEPT: the account, module_progress, game_scores, the class
    // membership, the nickname and the save code (docs/data-dictionary.md).
    // On again: the flag goes, new records start, and nothing comes back.
    async function activityOf(uid) {
        const mine = async (col) => (await root.collection(col).where('uid', '==', uid).get()).docs;
        const under = (sub) => users.doc(uid).collection(sub).listDocuments();
        const [sessions, events, ratings, topics, launches, oldNotes, scores, secondTries] = await Promise.all([
            mine('sessions'), mine('events'), mine('course_feedback'), mine('topic_selections'), under('launches'), under('continuity_bank'), under('game_scores'), under('second_tries'),
        ]);
        const answers = (await Promise.all(scores.map((s) => s.collection('scenario_attempts').listDocuments()))).flat();
        const refs = (docs) => docs.map((x) => x.ref);
        return { sessions: sessions.map((x) => x.data()), refs: { sessions: refs(sessions), events: refs(events), launches, ratings: refs(ratings), answers: answers.concat(secondTries), topics: refs(topics), oldNotes } };
    }
    // Finishes that exist ONLY in the sessions about to go: a simulation's, before AA-192 started
    // saving them (public/js/game-finish.js), and a game's from before that file existed. Each is
    // written to module_progress/{module}, in game-finish.js's own shape, so finished work stays.
    async function finishesToKeep(uid, sessions) {
        const { isFinished } = await loadMetrics();
        const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
        const by = new Map();
        sessions.filter((s) => isFinished(s)).forEach((s) => {
            const m = REGISTRY.modules.find((x) => ['game', 'sim'].includes(x.type) && (x.id === s.module || (x.type === 'sim' && x.stream && x.stream === s.stream) || x.name === s.gameName));
            if (!m) return;
            const f = by.get(m.id) || by.set(m.id, { n: 0, at: 0 }).get(m.id);
            f.n++; f.at = Math.max(f.at, ms(s.lastActionAt) || ms(s.lastSeenAt) || ms(s.startedAt));
        });
        const keep = [];
        for (const [id, f] of by) {
            const ref = users.doc(uid).collection('module_progress').doc(id);
            const old = (await ref.get()).data() || {};
            if (old.completed === true) continue;
            const at = f.at ? ts(f.at) : FieldValue.serverTimestamp();
            keep.push({ ref, data: { completed: true, finishedCount: f.n, lastFinishedAt: at, ...(ms(old.lastUpdated) >= f.at && old.lastUpdated ? {} : { lastUpdated: at }) } });
        }
        return keep;
    }
    // Insider's stored People row (functions/rollups.js) is a summary of the deleted visits, so it
    // is blanked now, not at the next hourly run, which rebuilds it from what is left.
    async function blankPeopleRow(uid) {
        for (const d of (await root.collection('insider_people').get()).docs) {
            const rows = Array.isArray(d.data().rows) ? d.data().rows : [];
            if (!rows.some((r) => r && r.uid === uid)) continue;
            await d.ref.update({ rows: rows.map((r) => (r && r.uid === uid ? { ...r, activityOff: true, startModule: null, visits30: 0, days30: 0, weeks: new Array(8).fill(0) } : r)) });
        }
    }
    async function setActivityOff(request) {
        const d = guard(request);
        const uid = cleanUid(d.uid);
        if (typeof d.off !== 'boolean') throw bad('off must be true or false.');
        const ref = users.doc(uid), snap = await ref.get();
        if (!snap.exists) throw new AdminError('not-found', 'There is no student with that id.');
        const rec = await auth.getUser(uid).catch(() => null);
        if (snap.data().role === 'teacher' || (rec && rec.email && ADMIN_EMAILS.includes(rec.email.toLowerCase()))) throw new AdminError('failed-precondition', 'Activity details can only be switched off for a student.');
        if (!d.off) {
            await ref.update({ activityOff: FieldValue.delete() });
            await audit(request, 'adminSetActivityOff', [uid], ['activityOff'], { off: false });
            return { uid, off: false };
        }
        const dryRun = d.dryRun !== false;
        if (!dryRun && d.confirm !== ACTIVITY_CONFIRM) throw new AdminError('failed-precondition', `Type ${ACTIVITY_CONFIRM} to run this for real.`);
        // The flag goes first, so nothing new can land between the count and the delete.
        if (!dryRun) await ref.update({ activityOff: true, skillGoal: FieldValue.delete() });   // their skill goal too (AA-206)
        const found = await activityOf(uid);
        const keep = await finishesToKeep(uid, found.sessions);
        const counts = Object.fromEntries(Object.entries(found.refs).map(([k, list]) => [k, list.length]));
        const refs = Object.values(found.refs).flat();
        if (!dryRun) {
            // Finishes are saved before the sessions that prove them are deleted.
            for (const k of keep) await k.ref.set(k.data, { merge: true });
            const writer = db.bulkWriter();
            const writes = refs.map((r) => writer.delete(r));
            const [results] = await Promise.all([Promise.allSettled(writes), writer.close()]);
            const failed = results.find((x) => x.status === 'rejected');
            if (failed) throw failed.reason;   // tracking is off already; running it again deletes the rest
            await blankPeopleRow(uid);
        }
        // Counts and the uid only: never who asked, or why.
        await audit(request, 'adminSetActivityOff', [uid], ['activityOff'], { off: true, dryRun, documents: refs.length, counts, finishesKept: keep.length });
        if (!dryRun) log.info(`adminSetActivityOff: ${refs.length} document(s) deleted`);
        return { uid, off: true, dryRun, documents: refs.length, counts, finishesKept: keep.length, confirm: ACTIVITY_CONFIRM };
    }

    // ---- adminDeleteClass (AA-69) -------------------------------------------------------
    // Everything that names one class code. Mission Control's teacher-facing "Delete class"
    // removes only the class document and its extras (a teacher may not delete a student's
    // membership, rule #6b), so this also clears what that leaves behind: run it on a code
    // whose class document is already gone and it finds the rest.
    //   class level   classrooms/{code}, its presented_sessions, rubric_scores and video_tallies (AA-129), its
    //                 live, live_ballots and live_results (Teach it live, AA-188), every
    //                 classroom_members and classroom_assignments doc for the code,
    //                 class_summary/{code}, rescue_notes/{code} and the notice it sent (AA-182), teacher_free_class/{uid} only where it names this
    //                 code (moved to another class that teacher owns, where there is one: AA-181),
    //                 and classroomCode cleared on every profile that points at it (moved
    //                 to another class the person is in or teaches, where there is one).
    //   includeStudents  also purgeUser() for each member in no other class. A member in
    //                 another class, a teacher and an admin are skipped and counted.
    // A preview unless dryRun === false AND confirm === 'DELETE <code>'. Both write an audit row.
    async function deleteClass(request) {
        const d = guard(request);
        const code = String(d.code || '').trim().toUpperCase();
        if (!CODE_RE.test(code)) throw bad('That class code does not look right.');
        const includeStudents = d.includeStudents === true;
        const dryRun = d.dryRun !== false;
        if (!dryRun && d.confirm !== `DELETE ${code}`) throw new AdminError('failed-precondition', `Type DELETE ${code} to run this for real.`);
        return removeClass(request, { code, includeStudents, dryRun, action: 'adminDeleteClass' });
    }

    // The guard both teacher functions share: signed in, not anonymous, and this class's own
    // teacher. A refused other teacher is audited. Returns { uid, code }.
    async function ownClass(request, action, refusal, extra = {}) {
        const uid = request.auth && request.auth.uid;
        const token = (request.auth && request.auth.token) || {};
        if (!uid) throw new AdminError('unauthenticated', 'Sign in first.');
        // A teacher signs in with Google or email; an anonymous (student) session never may.
        if (token.firebase && token.firebase.sign_in_provider === 'anonymous') throw new AdminError('permission-denied', refusal);
        const code = String((request.data || {}).code || '').trim().toUpperCase();
        if (!CODE_RE.test(code)) throw bad('That class code does not look right.');
        const cls = await classroom(code);
        if (!cls) throw new AdminError('not-found', `There is no class ${code}.`);
        if (cls.teacherUid !== uid) {
            await audit(request, action, [uid], ['class:' + code], { code, ...extra, failed: 'not-the-teacher' });
            throw new AdminError('permission-denied', refusal);
        }
        return { uid, code };
    }

    // ---- teacherDeleteClass (AA-75) -----------------------------------------------------
    // Mission Control's "Delete class": the class's OWN teacher (classrooms/{code}.teacherUid
    // is the caller) removes it, with the same class-level deletes as adminDeleteClass and
    // includeStudents always false. A teacher never deletes a student's own records; those go
    // through the 2-year cleanup or a request to William. Students keep their accounts; their
    // profiles stop pointing at the class.
    // Any class they own (AA-181, DL1), the only one and the free one included: removeClass moves
    // the free-class marker to another class of theirs, or removes it with their last class, so
    // the free plan still has exactly one class and a teacher can always make a new one.
    // A preview unless dryRun === false AND confirm is the class code, typed.
    // Every call that names a class writes an audit row, a refused other teacher's too.
    async function teacherDeleteClass(request) {
        const d = request.data || {};
        const dryRun = d.dryRun !== false;
        const { code } = await ownClass(request, 'teacherDeleteClass', 'Only the class\'s teacher can delete it.', { dryRun });
        if (!dryRun && String(d.confirm || '').trim().toUpperCase() !== code) throw new AdminError('failed-precondition', `Type the class code ${code} to delete it.`);
        return removeClass(request, { code, includeStudents: false, dryRun, action: 'teacherDeleteClass' });
    }

    // ---- teacherRemoveStudent (AA-187, RM1) ---------------------------------------------
    // Mission Control's "Remove from class": { code, uid }. The class's own teacher takes one
    // student off it. Deleted, for THIS class only: the membership, the student's extras
    // (classroom_assignments), the teacher's rubric marks on them, and their ballot if the class is
    // being taught live (AA-188). If their profile names this
    // class, it moves to the class they joined most recently of those they're still in, or is
    // cleared. Never their sessions, scores, progress, feedback, messages or account: a student
    // who types the code again comes back as the same uid, with their work.
    // Someone not in the class is `not-found` (details.reason 'not-in-class') and nothing changes,
    // so a second run, or a retry after a lost reply, is safe. A teacher is refused.
    // One transaction, its audit row included: all of it happens or none does.
    async function teacherRemoveStudent(request) {
        const { uid: teacherUid, code } = await ownClass(request, 'teacherRemoveStudent', 'Only the class\'s teacher can remove a student.');
        const uid = cleanUid((request.data || {}).uid);
        const members = root.collection('classroom_members');
        const millis = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
        const documents = await db.runTransaction(async (tx) => {
            const classRef = root.collection('classrooms').doc(code);
            const [cls, member, extras, prof, marks, mine, ballot] = await Promise.all([
                tx.get(classRef), tx.get(members.doc(`${code}_${uid}`)), tx.get(root.collection('classroom_assignments').doc(`${code}_${uid}`)),
                tx.get(users.doc(uid)), tx.get(classRef.collection('rubric_scores').where('uid', '==', uid)), tx.get(members.where('uid', '==', uid)),
                tx.get(classRef.collection('live_ballots').doc(uid)),
            ]);
            // Read again here: the class may have been deleted since the guard looked.
            if (!cls.exists || cls.data().teacherUid !== teacherUid) throw new AdminError('not-found', `There is no class ${code}.`);
            const me = prof.exists ? prof.data() : {};
            if (uid === teacherUid || me.role === 'teacher') throw new AdminError('failed-precondition', 'That\'s a teacher\'s account, so it can\'t be removed here.');
            // In the class: a membership, or (from before the join table) a profile that names it.
            if (!member.exists && me.classroomCode !== code) throw new AdminError('not-found', 'That student isn\'t in this class.', { reason: 'not-in-class' });
            const change = {};
            if (me.classroomCode === code) {
                const others = mine.docs.map((x) => x.data()).filter((m) => m.classroomCode && m.classroomCode !== code)
                    .sort((a, b) => millis(b.joinedAt) - millis(a.joinedAt));
                let next = null;
                for (const m of others) if ((await tx.get(root.collection('classrooms').doc(m.classroomCode))).exists) { next = m; break; }
                change.classroomCode = next ? next.classroomCode : FieldValue.delete();
                // joinSource says how they joined the class in classroomCode, so it moves with it.
                if (me.joinSource || (next && next.joinSource)) change.joinSource = (next && next.joinSource) || FieldValue.delete();
            }
            // Every read is done; now the writes.
            const gone = [member, extras, ballot, ...marks.docs].filter((x) => x.exists).map((x) => x.ref);
            gone.forEach((r) => tx.delete(r));
            if (Object.keys(change).length) tx.update(prof.ref, change);
            tx.create(root.collection('admin_audit').doc(), auditRow(request, 'teacherRemoveStudent', [uid], ['class:' + code], { code, documents: gone.length, teacherUid }));
            return gone.length;
        });
        log.info(`teacherRemoveStudent: ${code}, ${documents} document(s)`);
        return { code, uid, removed: true, documents };
    }

    // A teacher's classes other than `code`, oldest first. `get` is a plain read or a transaction's.
    async function classesBut(uid, code, get = (q) => q.get()) {
        const at = (x) => { const c = x.data().createdAt; return !c ? 0 : typeof c === 'number' ? c : typeof c.toMillis === 'function' ? c.toMillis() : c instanceof Date ? c.getTime() : 0; };
        return (await get(root.collection('classrooms').where('teacherUid', '==', uid))).docs
            .filter((x) => x.id !== code).sort((a, b) => at(a) - at(b) || a.id.localeCompare(b.id));
    }
    // THE MARKER RULE (AA-181): when the free class goes, the class the teacher has open becomes
    // the free one; if that is the class being deleted (or not theirs), their oldest does.
    const nextFree = (classes, open) => classes.find((x) => x.id === open) || classes[0] || null;
    const classLabel = (x) => (x ? { code: x.id, name: x.data().name || (x.data().teacherName ? `${x.data().teacherName}'s class` : 'Your class') } : null);

    // The last step of a delete, all or nothing: the class document, its teacher's free-class
    // marker and what their own profile says about the class. In one transaction, so a run that
    // stops half way leaves the class and its marker as they were (delete it again to finish),
    // never a free teacher with two editable classes or with a marker that blocks a new one.
    async function removeClassDoc(code, teacherUid) {
        const classRef = root.collection('classrooms').doc(code);
        const free = root.collection('teacher_free_class');
        return db.runTransaction(async (tx) => {
            const get = (q) => tx.get(q);
            const cls = await get(classRef);
            const markers = (await get(free.where('firstClassCode', '==', code))).docs;
            const named = new Set(markers.map((x) => x.id));
            const owner = (cls.exists && cls.data().teacherUid) || teacherUid;
            const plans = [];
            for (const uid of new Set([...(owner ? [owner] : []), ...named])) {
                const [prof, marker, classes] = [await get(users.doc(uid)), await get(free.doc(uid)), await classesBut(uid, code, get)];
                plans.push({ uid, prof, marker, classes });
            }
            // Every read is done; now the writes.
            let nextFreeClass = null, nextClass = null;
            for (const { uid, prof, marker, classes } of plans) {
                const me = prof.exists ? prof.data() : {};
                let freeNow = marker.exists ? classes.find((x) => x.id === marker.data().firstClassCode) : null;
                if (named.has(uid)) {
                    freeNow = nextFree(classes, me.classroomCode);
                    if (freeNow) tx.update(marker.ref, { firstClassCode: freeNow.id });
                    else tx.delete(marker.ref);
                }
                const change = {};
                const open = me.classroomCode === code ? (freeNow || classes[0] || null) : null;
                if (me.classroomCode === code) change.classroomCode = open ? open.id : FieldValue.delete();
                if (me.teaching && me.teaching[code]) change.teaching = { [code]: FieldValue.delete() };
                // No class left: the class code email (teacher-emails.js) may go once more, for the next one.
                if (!classes.length && me.classCodeEmailSentAt) change.classCodeEmailSentAt = FieldValue.delete();
                if (prof.exists && Object.keys(change).length) tx.set(prof.ref, change, { merge: true });
                if (uid === owner) { nextFreeClass = named.has(uid) ? classLabel(freeNow) : null; nextClass = classLabel(open); }
            }
            if (cls.exists) tx.delete(classRef);
            return { nextFreeClass, nextClass };
        });
    }

    // The shared body of both deletes. The caller has already checked who may run it.
    async function removeClass(request, { code, includeStudents, dryRun, action }) {
        const classRef = root.collection('classrooms').doc(code);
        const byCode = async (col, field = 'classroomCode') => (await root.collection(col).where(field, '==', code).get()).docs;
        const [classSnap, presented, rubrics, tallies, live, liveBallots, liveResults, members, extras, summary, freeMarkers, pointing, rescue, rescueNotice] = await Promise.all([
            classRef.get(), classRef.collection('presented_sessions').get(), classRef.collection('rubric_scores').get(), classRef.collection('video_tallies').get(),
            classRef.collection('live').get(), classRef.collection('live_ballots').get(), classRef.collection('live_results').get(),
            byCode('classroom_members'), byCode('classroom_assignments'), root.collection('class_summary').doc(code).get(),
            byCode('teacher_free_class', 'firstClassCode'), byCode('users'),
            root.collection('rescue_notes').doc(code).get(), root.collection('teacher_notices').doc(`rescue_${code}`).get(),
        ]);
        const teacherUid = classSnap.exists ? (classSnap.data().teacherUid || null) : null;

        // Each marker naming this class: which class it moves to, or null when it goes too.
        const markerNext = new Map();
        for (const m of freeMarkers) {
            const prof = await users.doc(m.id).get();
            markerNext.set(m.id, nextFree(await classesBut(m.id, code), prof.exists ? prof.data().classroomCode : null));
        }
        // Their profiles change with the class document, in removeClassDoc's transaction.
        const owners = new Set([...(teacherUid ? [teacherUid] : []), ...markerNext.keys()]);

        // Who is in the class: memberships, plus legacy students whose profile names the code.
        const memberUids = new Set(members.map((x) => x.data().uid).filter((u) => typeof u === 'string' && UID_RE.test(u)));
        pointing.forEach((x) => { if (x.data().role !== 'teacher') memberUids.add(x.id); });
        if (teacherUid) memberUids.delete(teacherUid);

        // Their other classes: memberships elsewhere (the "in another class" test and where to
        // point a profile that named this code).
        const otherClasses = new Map();   // uid -> [code, ...]
        for (const uid of new Set([...memberUids, ...pointing.map((x) => x.id)])) {
            const elsewhere = (await root.collection('classroom_members').where('uid', '==', uid).get()).docs.map((x) => x.data().classroomCode).filter((c) => c && c !== code);
            const taught = (await root.collection('classrooms').where('teacherUid', '==', uid).get()).docs.map((x) => x.id).filter((c) => c !== code);
            const prof = await users.doc(uid).get();
            const legacy = prof.exists && typeof prof.data().classroomCode === 'string' && prof.data().classroomCode !== code ? [prof.data().classroomCode] : [];
            // A teacher's classroomCode means "the class I teach", so never one they only joined.
            const teaches = prof.exists && prof.data().role === 'teacher';
            otherClasses.set(uid, teaches ? taught : [...new Set([...elsewhere, ...taught, ...legacy])]);
        }

        // Which members' own data goes too (includeStudents).
        const purge = [], skipped = { otherClass: 0, teacher: 0 };
        if (includeStudents) {
            for (const uid of memberUids) {
                const prof = await users.doc(uid).get();
                const rec = await auth.getUser(uid).catch(() => null);
                const isAdminAcct = !!(rec && rec.email && ADMIN_EMAILS.includes(rec.email.toLowerCase()));
                if (isAdminAcct || (prof.exists && prof.data().role === 'teacher')) skipped.teacher++;
                else if ((otherClasses.get(uid) || []).length) skipped.otherClass++;
                else purge.push({ uid, account: !!rec });
            }
        }
        const purged = new Set(purge.map((p) => p.uid));

        // The class-level documents, by collection.
        const classRefs = {
            classrooms: classSnap.exists ? [classRef] : [],
            presented_sessions: presented.docs.map((x) => x.ref),
            rubric_scores: rubrics.docs.map((x) => x.ref),
            video_tallies: tallies.docs.map((x) => x.ref),
            live: live.docs.map((x) => x.ref),
            live_ballots: liveBallots.docs.map((x) => x.ref),
            live_results: liveResults.docs.map((x) => x.ref),
            classroom_members: members.map((x) => x.ref),
            classroom_assignments: extras.map((x) => x.ref),
            class_summary: summary.exists ? [summary.ref] : [],
            rescue_notes: rescue.exists ? [rescue.ref] : [],
            teacher_notices: rescueNotice.exists ? [rescueNotice.ref] : [],
            teacher_free_class: freeMarkers.filter((x) => !markerNext.get(x.id)).map((x) => x.ref),
        };
        const counts = Object.fromEntries(Object.entries(classRefs).map(([k, v]) => [k, v.length]));
        const profilesToClear = pointing.filter((x) => !purged.has(x.id));
        counts.profilesCleared = profilesToClear.length;
        // A skill goal (AA-206) goes with the class when it was the student's only one.
        const goalsToClear = [];
        for (const uid of memberUids) {
            if (purged.has(uid) || (otherClasses.get(uid) || []).length) continue;
            const prof = await users.doc(uid).get();
            if (prof.exists && prof.data().role !== 'teacher' && prof.data().skillGoal) goalsToClear.push(prof.ref);
        }
        counts.goalsCleared = goalsToClear.length;
        // Stored Insider summaries (and daily history) that still name the code: edited, not deleted.
        const scrubbed = [];
        for (const col of SUMMARY_COLLECTIONS) {
            for (const d of (await root.collection(col).get()).docs) {
                const r = scrubCode(d.data(), code);
                if (r.changed) scrubbed.push({ ref: d.ref, data: r.value });
            }
        }
        counts.summariesScrubbed = scrubbed.length;

        // Each purged student's own records, less any already counted at class level.
        const classPaths = new Set(Object.values(classRefs).flat().map((r) => r.path));
        const studentRefs = [];
        for (const p of purge) {
            const { refs } = await recordsFor(p.uid);
            studentRefs.push(...refs.filter((r) => !classPaths.has(r.path)));
        }
        const students = { purged: purge.length, accounts: purge.filter((p) => p.account).length, documents: studentRefs.length, skippedOtherClass: skipped.otherClass, skippedTeacher: skipped.teacher };
        const documents = Object.values(classRefs).reduce((a, v) => a + v.length, 0) + studentRefs.length;
        const found = documents > 0 || freeMarkers.length > 0 || profilesToClear.length > 0 || goalsToClear.length > 0 || scrubbed.length > 0;

        let after = { nextFreeClass: teacherUid ? classLabel(markerNext.get(teacherUid)) : null, nextClass: null };
        if (!dryRun && found) {
            // Everything around the class first, the class itself last (removeClassDoc): while the
            // class is still there, a run that failed can simply be run again.
            const { classrooms: _class, teacher_free_class: _marker, ...around } = classRefs;
            const writer = db.bulkWriter();
            const writes = [...Object.values(around).flat(), ...studentRefs].map((r) => writer.delete(r));
            for (const r of goalsToClear) writes.push(writer.update(r, { skillGoal: FieldValue.delete() }));
            for (const x of profilesToClear) {
                if (owners.has(x.id)) continue;
                const next = (otherClasses.get(x.id) || [])[0];
                writes.push(writer.update(x.ref, { classroomCode: next || FieldValue.delete() }));
            }
            for (const x of scrubbed) writes.push(writer.set(x.ref, x.data));
            const [results] = await Promise.all([Promise.allSettled(writes), writer.close()]);
            const failed = results.find((x) => x.status === 'rejected');
            if (failed) throw failed.reason;
            after = await removeClassDoc(code, teacherUid);
            for (const p of purge) if (p.account) await auth.deleteUser(p.uid).catch((e) => { if (e.code !== 'auth/user-not-found') throw e; });
            await dropPeopleRows([...purged]);
        }
        await audit(request, action, [...purged], ['class:' + code, ...(includeStudents ? ['includeStudents'] : [])],
            { dryRun, code, documents, accounts: students.accounts, members: memberUids.size, ...(after.nextFreeClass ? { freeClassNow: after.nextFreeClass.code } : {}), ...(action === 'teacherDeleteClass' ? { teacherUid } : {}) });
        if (!dryRun) log.info(`${action}: ${code}, ${documents} document(s), ${students.purged} student(s) purged`);
        return { dryRun, code, found, classExists: classSnap.exists, teacherUid, includeStudents, members: memberUids.size, counts, students, documents, freeClassMarker: freeMarkers.length > 0, ...after };
    }

    // Writes one audit row for an admin action that lives outside this file.
    const auditFor = (request, action, fields, extra) => audit(request, action, [], fields, extra);

    return { createUser, updateUser, setPassword, sendPasswordReset, deleteUsers, setActivityOff, deleteClass, teacherDeleteClass, teacherRemoveStudent, purgeUser, auditFor };
}

module.exports = { createAdminUsers, scrubCode, AdminError, isAdmin, ADMIN_EMAILS, generatePassword, generateSaveCode, saveEmail, MAX_DELETE, STORY_IDS };
