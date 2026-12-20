// Insider > Ops > Inbox actions and "Message teachers" (AA-75, 2026-12-09). Callables an
// allowlisted admin runs from Insider; the same guard as admin-users.js (isAdmin: verified
// email on the allowlist), checked first in each, before anything is read.
//
//   adminUpdateMessages   up to 100 inbox messages at once:
//                           markRead    sets readAt (+ readBy) where it is not set yet. Insider
//                                       calls it when the admin opens a message; the Ops badge
//                                       and Today's "Needs you" count messages with no readAt.
//                           markTest / unmarkTest   sets or clears isTest: a test message drops
//                                       out of every count, as a test user does.
//                           notSpam     (AA-126) clears spam and isTest on a message the spam
//                                       check flagged; records notSpamBy / notSpamAt.
//                           delete      deletes them (the rules let an admin delete from the
//                                       browser too; this way the delete is audited).
//   adminMessageTeachers  William's subject and text to teachers. A preview (dryRun) unless the
//                         caller sends dryRun: false.
//                           to     { kind: 'all' } every teacher (test accounts only when
//                                  includeTest), { kind: 'class', code } that class's teacher,
//                                  { kind: 'teacher', uid } one teacher.
//                           in-app teacher_notices/{id}, one per teacher: read only by that
//                                  teacher, signed in as a teacher (firestore.rules), and shown
//                                  only in a teacher's Comms (public/js/message-hq.js).
//                           email  only to teachers with users.productUpdates.optedIn === true,
//                                  through Postmark's broadcast stream, with a signed one-click
//                                  unsubscribe (weeklyReportOff, k=updates).
//
//                         template  { kind: 'gap_built', codes: [class codes], moduleId } (FS2, AA-135):
//                                  Insider > Teacher demand > Mark built. One teacher only
//                                  (to.kind 'teacher'). Nothing typed is sent: the notice is
//                                  "You asked. We built it." with the module's registry name and
//                                  an Open link (`open`, the registry url). The same batch sets
//                                  gapBuiltAs / gapBuiltFor / gapBuiltAt on her own
//                                  users.teaching.{code}. In-app only: no email in v1.
//
// THE HARD LINE. No adult free text ever reaches a student (CLAUDE.md, message-hq.js header).
// Every recipient is re-read here and must have role 'teacher'; a uid or class that resolves
// to anyone else is refused, the attempt is audited, and nothing is written. Nothing here
// writes anywhere a student page reads.
//
// AUDIT. Every call that gets past the admin check writes admin_audit/{id} (the same shape as
// admin-users.js): { action, targetUids, fieldsChanged, by, at, ... }. A send records the
// subject and the counts, never the body (it is in each teacher_notices doc).
'use strict';

const crypto = require('node:crypto');
const { AdminError, isAdmin } = require('./admin-users');
const { recipientFor, firstNameOf } = require('./teacher-emails');
const { productUpdateEmail } = require('./email-templates');
const { offLink } = require('./weekly-report');
const { NotConfigured, BROADCAST } = require('./postmark');

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const CODE_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_MESSAGES = 100;
const SUBJECT_MAX = 120;
const BODY_MAX = 4000;
const ACTIONS = { markRead: 'readAt', markTest: 'isTest', unmarkTest: 'isTest', notSpam: 'spam', delete: 'deleted' };
const bad = (msg) => new AdminError('invalid-argument', msg);
const NOT_A_TEACHER = 'That account is not a teacher. Message teachers only ever reaches teachers, never a student.';

// The in-app notice's fixed header (Comms draws the same words; message-hq.js NOTICE_HEADER).
const NOTICE_HEADER = 'A note from Allgood Academy';

// Mark built (FS2, AA-135): the one templated notice. The words are fixed here; the only parts
// that vary are the teacher's own ask, read back from her profile, and a registry module's name.
const GAP_BUILT_SUBJECT = 'You asked. We built it.';
const MAX_CODES = 20;
const gapBuiltBody = (gap, name) => `You asked for: \u201c${gap}\u201d\n\nIt\u2019s here: ${name}. Open it to take a look, then assign it to your class when you\u2019re ready.`;
// A module "Built as" may name: in the registry, with a page, not retired or hidden.
function liveModule(id) {
    const reg = require('./shared/modules-registry.json');
    const m = (reg.modules || []).find((x) => x.id === id);
    return m && typeof m.url === 'string' && /^\/[A-Za-z0-9/_-]*$/.test(m.url) && !m.retired && !m.hidden ? m : null;
}

function createTeacherMessages({ db, auth, appId, FieldValue, send, offUrl, getLinkKey, now = Date.now, log = console }) {
    const root = db.collection('artifacts').doc(appId);
    const users = root.collection('users');

    function guard(request) {
        if (!isAdmin(request.auth)) throw new AdminError('permission-denied', 'Admins only.');
        return request.data || {};
    }
    async function audit(request, action, targetUids, fieldsChanged, extra = {}) {
        await root.collection('admin_audit').add({
            action, targetUids, fieldsChanged, by: request.auth.token.email.toLowerCase(), at: FieldValue.serverTimestamp(), ...extra,
        });
    }

    // ---- adminUpdateMessages -------------------------------------------------------------
    async function updateMessages(request) {
        const d = guard(request);
        const action = d.action;
        if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) throw bad('action must be markRead, markTest, unmarkTest, notSpam or delete.');
        const ids = Array.isArray(d.ids) ? [...new Set(d.ids)] : [];
        if (!ids.length) throw bad('Choose at least one message.');
        if (ids.length > MAX_MESSAGES) throw bad(`At most ${MAX_MESSAGES} messages per call.`);
        if (!ids.every((x) => typeof x === 'string' && ID_RE.test(x))) throw bad('A message id does not look right.');
        const snaps = await db.getAll(...ids.map((id) => root.collection('messages').doc(id)));
        const found = snaps.filter((x) => x.exists);
        const by = request.auth.token.email.toLowerCase();
        let changed = 0;
        const batch = db.batch();
        for (const snap of found) {
            const m = snap.data();
            if (action === 'markRead') { if (m.readAt) continue; batch.update(snap.ref, { readAt: FieldValue.serverTimestamp(), readBy: by }); }
            else if (action === 'markTest') { if (m.isTest === true) continue; batch.update(snap.ref, { isTest: true }); }
            else if (action === 'unmarkTest') { if (m.isTest !== true) continue; batch.update(snap.ref, { isTest: FieldValue.delete() }); }
            // AA-126: undo the spam check (espanol-idea-email.js). Clears both flags it set, so the
            // message is back in the Inbox and its counts; who said so and when is kept on it.
            else if (action === 'notSpam') { if (m.spam !== true) continue; batch.update(snap.ref, { spam: FieldValue.delete(), isTest: FieldValue.delete(), notSpamBy: by, notSpamAt: FieldValue.serverTimestamp() }); }
            else batch.delete(snap.ref);
            changed++;
        }
        if (changed) await batch.commit();
        await audit(request, 'adminUpdateMessages', [], [ACTIONS[action]], { op: action, messageIds: ids, changed, missing: ids.length - found.length });
        return { action, changed, missing: ids.length - found.length };
    }

    // ---- adminMessageTeachers ------------------------------------------------------------
    const cleanSubject = (v) => {
        const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (!s) throw bad('Add a subject.');
        if (s.length > SUBJECT_MAX) throw bad(`Keep the subject under ${SUBJECT_MAX} characters.`);
        return s;
    };
    const cleanBody = (v) => {
        const s = String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
        if (!s) throw bad('Write the message.');
        if (s.length > BODY_MAX) throw bad(`Keep the message under ${BODY_MAX} characters.`);
        return s;
    };
    // Who the send is for, as profiles. Every one is checked to be a teacher (the hard line).
    async function resolve(request, to, includeTest) {
        const kind = to && to.kind;
        const one = async (uid, label) => {
            const snap = await users.doc(uid).get();
            if (!snap.exists || snap.data().role !== 'teacher') {
                await audit(request, 'adminMessageTeachers', [uid], [], { to: label, failed: 'not-a-teacher' });
                throw new AdminError('failed-precondition', NOT_A_TEACHER);
            }
            return [{ uid, ...snap.data() }];
        };
        if (kind === 'teacher') {
            const uid = to.uid;
            if (typeof uid !== 'string' || !ID_RE.test(uid)) throw bad('Choose a teacher.');
            return { label: 'teacher', list: await one(uid, 'teacher') };
        }
        if (kind === 'class') {
            const code = String(to.code || '').trim().toUpperCase();
            if (!CODE_RE.test(code)) throw bad('That class code does not look right.');
            const cls = await root.collection('classrooms').doc(code).get();
            if (!cls.exists) throw new AdminError('not-found', `There is no class ${code}.`);
            const uid = cls.data().teacherUid;
            if (typeof uid !== 'string' || !ID_RE.test(uid)) throw new AdminError('failed-precondition', `Class ${code} has no teacher on record.`);
            return { label: 'class', code, list: await one(uid, 'class') };
        }
        if (kind === 'all') {
            const snap = await users.where('role', '==', 'teacher').get();
            const list = snap.docs.map((x) => ({ uid: x.id, ...x.data() }))
                .filter((u) => u.role === 'teacher' && u.disabled !== true && (includeTest || u.isTest !== true));
            return { label: 'all', list };
        }
        throw bad("Choose who it's for: all teachers, one class's teacher or one teacher.");
    }

    // ---- Mark built (template: gap_built) ---------------------------------------------------
    // One teacher, her classes that carry the ask, one module. Preview unless dryRun is false.
    async function gapBuilt(request, d) {
        const t = d.template || {};
        if (t.kind !== 'gap_built') throw bad('That template does not exist.');
        if (d.subject != null || d.body != null) throw bad('A templated notice takes no subject or message.');
        if (!d.to || d.to.kind !== 'teacher') throw bad('Mark built goes to one teacher.');
        const codes = Array.isArray(t.codes) ? [...new Set(t.codes.map((c) => String(c || '').trim()))] : [];
        if (!codes.length || codes.length > MAX_CODES || !codes.every((c) => CODE_RE.test(c))) throw bad('Choose the class the ask is on.');
        const mod = typeof t.moduleId === 'string' ? liveModule(t.moduleId) : null;
        if (!mod) throw bad('Choose the module it was built as.');
        const dryRun = d.dryRun !== false;
        const { list } = await resolve(request, d.to, true);
        const u = list[0];
        if (!u || u.role !== 'teacher') throw new AdminError('failed-precondition', NOT_A_TEACHER);
        const teaching = (u.teaching && typeof u.teaching === 'object') ? u.teaching : {};
        const gaps = codes.map((c) => String((teaching[c] && teaching[c].gap) || '').trim());
        if (gaps.some((g) => !g)) throw new AdminError('failed-precondition', 'That teacher has no ask on that class any more.');
        if (new Set(gaps).size > 1) throw bad('Those classes carry different asks: mark each one built on its own.');
        if (codes.every((c) => teaching[c].gapBuiltAs && String(teaching[c].gapBuiltFor || '').trim() === gaps[0])) throw new AdminError('failed-precondition', 'That ask is already marked built.');
        const subject = GAP_BUILT_SUBJECT, body = gapBuiltBody(gaps[0], mod.name);
        const counts = { inApp: 1, email: 0, notOptedIn: 0, noAddress: 0 };
        const extra = { to: 'teacher', template: 'gap_built', codes, moduleId: mod.id, subject, includeTest: true, dryRun, ...counts };
        if (dryRun) {
            await audit(request, 'adminMessageTeachers', [u.uid], ['inApp', 'gapBuiltAs'], extra);
            return { dryRun, to: 'teacher', code: null, template: 'gap_built', ...counts,
                recipients: [{ uid: u.uid, name: u.displayName || u.email || u.uid, email: false }],
                sample: { notice: { header: NOTICE_HEADER, subject, body, open: mod.url, openLabel: `Open ${mod.name}` } } };
        }
        const sendId = `send_${now()}_${crypto.randomBytes(4).toString('hex')}`;
        const batch = db.batch();
        batch.set(root.collection('teacher_notices').doc(), { toUid: u.uid, sendId, subject, body, kind: 'gap_built', moduleId: mod.id, moduleName: mod.name, open: mod.url, sentAt: FieldValue.serverTimestamp() });
        const patch = {};
        codes.forEach((c) => { patch[`teaching.${c}.gapBuiltAs`] = mod.id; patch[`teaching.${c}.gapBuiltFor`] = gaps[0]; patch[`teaching.${c}.gapBuiltAt`] = FieldValue.serverTimestamp(); });
        batch.update(users.doc(u.uid), patch);
        await batch.commit();
        await audit(request, 'adminMessageTeachers', [u.uid], ['inApp', 'gapBuiltAs'], { ...extra, sendId, emailed: 0, emailFailed: 0, emailSkipped: 0 });
        log.info(`adminMessageTeachers: ${sendId}, gap_built ${mod.id}, 1 notice`);
        return { dryRun, to: 'teacher', code: null, template: 'gap_built', sendId, ...counts, emailed: 0, emailFailed: 0, emailSkipped: 0, skippedWhy: '' };
    }

    async function messageTeachers(request) {
        const d = guard(request);
        if (d.template != null) return gapBuilt(request, d);
        const subject = cleanSubject(d.subject);
        const body = cleanBody(d.body);
        const includeTest = d.includeTest === true;
        const dryRun = d.dryRun !== false;
        const { label, code, list } = await resolve(request, d.to, includeTest);
        // The hard line, once more on the final list: only teachers, whatever resolve() did.
        const teachers = list.filter((u) => u.role === 'teacher');
        if (teachers.length !== list.length) throw new AdminError('failed-precondition', NOT_A_TEACHER);

        // Email: opted in, with a real mailbox (recipientFor: Google or email sign-in, not a save code).
        const optedIn = teachers.filter((u) => u.productUpdates && u.productUpdates.optedIn === true);
        const emailTo = [];
        let noAddress = 0;
        for (const u of optedIn) {
            const r = await recipientFor(auth, u.uid, u);
            if (r.to) emailTo.push({ u, to: r.to, account: r.account }); else noAddress++;
        }
        const sampleTeacher = (emailTo[0] && emailTo[0].u) || teachers[0] || { uid: 'sample', displayName: 'Ms Rivera' };
        const sampleKey = getLinkKey() || 'preview';
        const sampleEmail = productUpdateEmail({ firstName: firstNameOf(sampleTeacher, (emailTo[0] && emailTo[0].account) || {}), subject, body, offUrl: offLink(offUrl, sampleKey, sampleTeacher.uid, 'updates') });
        const counts = { inApp: teachers.length, email: emailTo.length, notOptedIn: teachers.length - optedIn.length, noAddress };
        const extra = { to: label, ...(code ? { code } : {}), subject, includeTest, dryRun, ...counts };

        if (dryRun) {
            await audit(request, 'adminMessageTeachers', teachers.map((u) => u.uid).slice(0, 500), ['inApp', 'email'], extra);
            return {
                dryRun, to: label, code: code || null, ...counts,
                recipients: teachers.slice(0, 200).map((u) => ({ uid: u.uid, name: u.displayName || u.email || u.uid, email: emailTo.some((x) => x.u.uid === u.uid) })),
                sample: { notice: { header: NOTICE_HEADER, subject, body }, email: { subject: sampleEmail.subject, text: sampleEmail.text, html: sampleEmail.html } },
            };
        }
        if (!teachers.length) throw new AdminError('failed-precondition', 'Nobody to send to.');

        // In-app: one notice per teacher, written in batches.
        const sendId = `send_${now()}_${crypto.randomBytes(4).toString('hex')}`;
        for (let i = 0; i < teachers.length; i += 400) {
            const batch = db.batch();
            for (const u of teachers.slice(i, i + 400)) {
                batch.set(root.collection('teacher_notices').doc(), { toUid: u.uid, sendId, subject, body, sentAt: FieldValue.serverTimestamp() });
            }
            await batch.commit();
        }
        // Email, one at a time (a few hundred at most; Postmark's API takes one per call here).
        let emailed = 0, emailFailed = 0, emailSkipped = 0, skippedWhy = '';
        const key = getLinkKey();
        for (const r of emailTo) {
            if (!key || key === 'unset') { emailSkipped++; skippedWhy = 'EMAIL_LINK_KEY is not set, so no unsubscribe link can be signed'; continue; }
            const url = offLink(offUrl, key, r.u.uid, 'updates');
            const m = productUpdateEmail({ firstName: firstNameOf(r.u, r.account), subject, body, offUrl: url });
            try {
                await send({
                    to: r.to, fromName: 'William at Allgood Academy', subject: m.subject, html: m.html, text: m.text, tag: 'product-update', stream: BROADCAST,
                    headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
                });
                emailed++;
            } catch (e) {
                if (e instanceof NotConfigured) { emailSkipped++; skippedWhy = e.message; continue; }
                emailFailed++;
                log.warn(`adminMessageTeachers: email to ${r.u.uid} failed: ${e.message}`);
            }
        }
        await audit(request, 'adminMessageTeachers', teachers.map((u) => u.uid).slice(0, 500), ['inApp', 'email'], { ...extra, sendId, emailed, emailFailed, emailSkipped });
        log.info(`adminMessageTeachers: ${sendId}, ${teachers.length} notice(s), ${emailed} email(s), ${emailFailed} failed, ${emailSkipped} skipped`);
        return { dryRun, to: label, code: code || null, sendId, ...counts, emailed, emailFailed, emailSkipped, skippedWhy };
    }

    return { updateMessages, messageTeachers };
}

module.exports = { createTeacherMessages, NOTICE_HEADER, GAP_BUILT_SUBJECT, MAX_MESSAGES, SUBJECT_MAX, BODY_MAX };
