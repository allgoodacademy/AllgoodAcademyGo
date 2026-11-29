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
//
// WHO MAY CALL. The same test firestore.rules uses (isAllowlistedAdmin): the caller's
// verified sign-in email is on the allowlist AND email_verified is true. Checked first, in
// every function, before anything is read.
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

const ADMIN_EMAILS = ['balgood93@gmail.com', 'learning@allgoodacademy.com'];
const SAVE_DOMAIN = 'save.allgoodacademy.com';
const MAX_DELETE = 100;
const EMAIL_RE = /^[^\s@<>()",;:\\[\]]{1,64}@[A-Za-z0-9.-]{1,253}\.[A-Za-z]{2,24}$/;
const CODE_RE = /^[A-Za-z0-9_-]{1,64}$/;
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// An error the callable wrapper turns into an HttpsError with the same code.
class AdminError extends Error {
    constructor(code, message, details) { super(message); this.code = code; this.details = details; }
}
const bad = (msg) => new AdminError('invalid-argument', msg);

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

function createAdminUsers({ db, auth, appId, FieldValue, Timestamp, sendMail, from, now = Date.now, log = console }) {
    const root = db.collection('artifacts').doc(appId);
    const users = root.collection('users');
    const ts = (ms) => Timestamp.fromMillis(ms);

    async function audit(request, action, targetUids, fieldsChanged, extra = {}) {
        await root.collection('admin_audit').add({
            action, targetUids, fieldsChanged, by: request.auth.token.email.toLowerCase(), at: FieldValue.serverTimestamp(), ...extra,
        });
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
        const where = async (col, field) => (await root.collection(col).where(field, '==', uid).get()).docs.map((x) => x.ref);
        refs.push(...await where('messages', 'senderUid'), ...await where('course_feedback', 'uid'), ...await where('topic_selections', 'uid'),
            ...await where('sessions', 'uid'), ...await where('events', 'uid'), ...await where('classroom_members', 'uid'), ...await where('classroom_assignments', 'uid'));
        const profile = await users.doc(uid).get();
        const recruit = profile.exists ? profile.data().recruitCode : null;
        if (typeof recruit === 'string' && recruit && !recruit.includes('/')) refs.push(root.collection('recruit_codes').doc(recruit));
        for (const col of ['teacher_plans', 'teacher_free_class', 'teacher_pro_use']) { const s = await root.collection(col).doc(uid).get(); if (s.exists) refs.push(s.ref); }
        if (profile.exists) refs.push(profile.ref);
        return { refs, profile: profile.exists ? profile.data() : null };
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
        }
        return { uid, documents: refs.length };
    }
    // Writes one audit row for an admin action that lives outside this file.
    const auditFor = (request, action, fields, extra) => audit(request, action, [], fields, extra);

    return { createUser, updateUser, setPassword, sendPasswordReset, deleteUsers, purgeUser, auditFor };
}

module.exports = { createAdminUsers, AdminError, isAdmin, ADMIN_EMAILS, generatePassword, generateSaveCode, saveEmail, MAX_DELETE };
