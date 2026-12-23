// The rescue note (RN1, AA-182, 2026-12-23): one short note to a teacher whose class has had no
// students for three school days, with the class code and one next step. Wired in index.js
// (rescueNotes: Tuesday to Thursday, 7:30 AM New York).
//
// NOTHING IS SENT BEFORE STARTS_ON (a New York date). Until then every run is a dry run: it
// finds the classes, logs the counts, and writes and sends nothing.
//
// WHO. The owner of a class with no students, made at least MIN_WEEKDAYS weekdays and at most
// MAX_AGE_DAYS days ago, who recipientFor() (teacher-emails.js) accepts: a teacher account with
// a real address. Never a test account (isTest, or a UAT-TEST name or email, test-mark.js), never
// someone who turned these notes off (users/{uid}.helpNotes === false), never within QUIET_DAYS
// of another teacher_notices message. The teacher's own membership (she tried the code herself)
// is not a student. A class whose student she removed (AA-187) has had one, so it gets no note.
//
// ONCE PER CLASS, FOR GOOD, and one per teacher in TEACHER_GAP_DAYS, about her newest such class.
// rescue_notes/{code} and users/{uid}.rescueNoteAt are claimed in one transaction before anything
// is sent, and the same transaction checks again that nobody has joined. A redelivered or
// overlapping run finds the claim. The claim is given back only when Postmark certainly did not
// take the email (Refused, NotConfigured); after anything less certain (a dropped connection) it
// stays, because a missing email is better than a second one. rescueNoteAt is on the profile, not
// only on the class, so deleting the class and making another does not bring a second note early.
// firestore.rules keep rescueNoteAt and rescue_notes away from every client.
//
// WHAT. One email (transactional stream) and one teacher_notices document (kind 'no_students',
// id rescue_{code}), which Comms shows. The words are fixed (email-templates.js rescueNoteEmail).
// Nothing about a student is in it: there are none.
//
// READS (AA-112's budget). Classes made in the last MAX_AGE_DAYS days, up to two memberships for
// each, the few admin_audit rows naming an empty one, and one profile and a few notices for each owner of an empty one. Never all users or
// all members.
'use strict';

const { rescueNoteEmail, rescueNoteNotice } = require('./email-templates');
const { recipientFor, firstNameOf } = require('./teacher-emails');
const { offLink } = require('./weekly-report');
const { NotConfigured, Refused } = require('./postmark');
const { needsTestMark } = require('./test-mark');

const STARTS_ON = '2027-01-05';   // teachers are on winter break until then
const MIN_WEEKDAYS = 3;
const MAX_AGE_DAYS = 45;
const TEACHER_GAP_DAYS = 14;
const QUIET_DAYS = 7;
const ZONE = 'America/New_York';
const DAY = 86400000;

const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : 0);
const nyDay = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

/* Weekdays from the day a class was made to today, New York dates: made on a Friday, Wednesday is
   the third. The day it was made does not count, nor do Saturday and Sunday. */
function weekdaysSince(madeMs, nowMs) {
    let n = 0;
    const end = Date.parse(nyDay(nowMs));
    for (let d = Date.parse(nyDay(madeMs)) + DAY; d <= end; d += DAY) { const w = new Date(d).getUTCDay(); if (w !== 0 && w !== 6) n++; }
    return n;
}

function createRescueNotes({ db, auth, appId, send, offUrl, getLinkKey, FieldValue, now = Date.now, log = console }) {
    const root = db.collection('artifacts').doc(appId);
    const users = root.collection('users');
    const notes = root.collection('rescue_notes');
    const notices = root.collection('teacher_notices');
    const plain = (q) => q.get();

    // Two rows are enough: one may be the teacher's own.
    const inClass = async (code, teacherUid, get) => (await get(root.collection('classroom_members').where('classroomCode', '==', code).limit(2)))
        .docs.some((d) => d.data().uid !== teacherUid);
    // The teacher removed one (AA-187): the membership is gone, and the audit row says so. "No one
    // has joined yet" would be untrue, so an emptied class counts as one that had students.
    const removedOne = async (code, get) => (await get(root.collection('admin_audit').where('code', '==', code)))
        .docs.some((d) => d.data().action === 'teacherRemoveStudent' && !d.data().failed);
    const hasStudent = async (code, teacherUid, get = plain) => await inClass(code, teacherUid, get) || removedOne(code, get);

    // Why this profile gets no note, or null.
    function profileSkip(p, t) {
        if (!p || p.role !== 'teacher' || p.disabled === true) return 'notATeacher';
        if (p.isTest === true || needsTestMark(p)) return 'test';
        if (p.helpNotes === false) return 'off';
        if (t - toMs(p.rescueNoteAt) < TEACHER_GAP_DAYS * DAY) return 'recentNote';
        return null;
    }

    // Everything again, and the claim, in one transaction. 'ok', or why not.
    async function claim(cls, t, by) {
        return db.runTransaction(async (tx) => {
            const get = (r) => tx.get(r);
            const [c, note, user] = [await get(root.collection('classrooms').doc(cls.code)), await get(notes.doc(cls.code)), await get(users.doc(cls.uid))];
            if (!c.exists || c.data().teacherUid !== cls.uid) return { why: 'classGone' };
            if (note.exists) return { why: 'alreadyNoted' };
            const why = profileSkip(user.exists ? user.data() : null, t);
            if (why) return { why };
            if (await hasStudent(cls.code, cls.uid, get)) return { why: 'studentJoined' };
            tx.set(notes.doc(cls.code), { uid: cls.uid, code: cls.code, claimedAt: new Date(t), by });
            tx.update(user.ref, { rescueNoteAt: new Date(t) });
            return { why: 'ok', before: user.data().rescueNoteAt || null };
        });
    }
    async function release(cls, before) {
        const batch = db.batch();
        batch.delete(notes.doc(cls.code));
        batch.update(users.doc(cls.uid), { rescueNoteAt: before || FieldValue.delete() });
        await batch.commit();
    }

    /* One run. dryRun: find and count only. Returns counts by outcome, and `rows`, one per class
       looked at ({ weekdays, result }) with nothing in it that says whose. The log gets counts. */
    async function run({ by = 'schedule', dryRun = false } = {}) {
        const t = now();
        const dry = dryRun || nyDay(t) < STARTS_ON;
        const out = { dryRun: dry, day: nyDay(t), classes: 0, wouldSend: 0, sent: 0, failed: 0, skipped: {}, rows: [] };
        const skip = (cls, why) => { out.skipped[why] = (out.skipped[why] || 0) + 1; out.rows.push({ weekdays: cls.weekdays, result: why }); };
        const finish = () => { const { rows, ...counts } = out; log.info('rescue notes done', counts); return out; };

        const key = getLinkKey();
        if (!dry && (!key || key === 'unset')) { log.warn('rescue notes: EMAIL_LINK_KEY is not set up yet; no note can carry an off link, so none is sent.'); return finish(); }

        const recent = await root.collection('classrooms').where('createdAt', '>=', new Date(t - MAX_AGE_DAYS * DAY)).select('teacherUid', 'teacherName', 'name', 'createdAt').get();
        const byTeacher = new Map();
        for (const d of recent.docs) {
            const c = d.data(), made = toMs(c.createdAt);
            const cls = { code: d.id, uid: c.teacherUid, made, weekdays: weekdaysSince(made, t), name: c.name || (c.teacherName ? `${c.teacherName}'s class` : 'Your class') };
            out.classes++;
            if (!cls.uid || typeof cls.uid !== 'string' || cls.uid.includes('/')) { skip(cls, 'notATeacher'); continue; }
            if (cls.weekdays < MIN_WEEKDAYS) { skip(cls, 'tooNew'); continue; }
            if (await hasStudent(cls.code, cls.uid)) { skip(cls, 'hasStudents'); continue; }
            if ((await notes.doc(cls.code).get()).exists) { skip(cls, 'alreadyNoted'); continue; }
            if (!byTeacher.has(cls.uid)) byTeacher.set(cls.uid, []);
            byTeacher.get(cls.uid).push(cls);
        }

        for (const [uid, list] of byTeacher) {
            list.sort((a, b) => b.made - a.made || a.code.localeCompare(b.code));
            const [cls, ...older] = list;
            older.forEach((c) => skip(c, 'olderClass'));
            try {
                const snap = await users.doc(uid).get();
                const profile = snap.exists ? snap.data() : null;
                const why = profileSkip(profile, t);
                if (why) { skip(cls, why); continue; }
                const r = await recipientFor(auth, uid, profile);
                if (!r.to) { skip(cls, 'noAddress'); continue; }
                if (r.account.disabled) { skip(cls, 'notATeacher'); continue; }
                if (needsTestMark({ email: r.to, displayName: r.account.displayName })) { skip(cls, 'test'); continue; }
                const mail = await notices.where('toUid', '==', uid).get();
                if (mail.docs.some((d) => t - toMs(d.data().sentAt) < QUIET_DAYS * DAY)) { skip(cls, 'recentMessage'); continue; }
                if (dry) { out.wouldSend++; out.rows.push({ weekdays: cls.weekdays, result: 'wouldSend' }); continue; }

                const got = await claim(cls, t, by);
                if (got.why !== 'ok') { skip(cls, got.why); continue; }
                const url = offLink(offUrl, key, uid, 'help');
                let email = 'sent';
                try {
                    await send({
                        to: r.to, fromName: 'Allgood Academy', tag: 'rescue-note',
                        ...rescueNoteEmail({ firstName: firstNameOf(profile, r.account), className: cls.name, code: cls.code, offUrl: url }),
                        headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
                    });
                } catch (e) {
                    if (e instanceof NotConfigured || e instanceof Refused) {
                        await release(cls, got.before);
                        if (e instanceof NotConfigured) { log.warn(`rescue notes: ${e.message}`); skip(cls, 'notConfigured'); return finish(); }
                        throw e;
                    }
                    log.error(`rescue notes: not known whether the email to ${uid} went; it will not be sent again`, e);
                    email = 'unknown';
                }
                await notices.doc(`rescue_${cls.code}`).set({ toUid: uid, sendId: `rescue_${cls.code}`, kind: 'no_students', code: cls.code, ...rescueNoteNotice({ className: cls.name, code: cls.code }), sentAt: new Date(t) });
                await notes.doc(cls.code).update({ sentAt: new Date(t), email });
                out.sent++; out.rows.push({ weekdays: cls.weekdays, result: 'sent' });
            } catch (e) {
                log.error(`rescue notes: ${uid} failed`, e);
                out.failed++; out.rows.push({ weekdays: cls.weekdays, result: 'failed' });
            }
        }
        return finish();
    }

    return { run };
}

module.exports = { createRescueNotes, weekdaysSince, STARTS_ON, MIN_WEEKDAYS, MAX_AGE_DAYS, TEACHER_GAP_DAYS, QUIET_DAYS };
