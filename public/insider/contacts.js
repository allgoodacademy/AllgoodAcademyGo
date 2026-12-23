// CONTACT HISTORY (CH1, AA-184): every time the team has been in touch with one teacher, and
// whether they answered. Pure: no DOM, no Firestore, so tests/insider-contacts.test.mjs runs it
// in Node. public/insider/index.html draws the card, the line at the top of a teacher's profile
// and the Last contact column from it.
//
// Two kinds of row, JOINED WHEN READ and never copied into one another:
//   auto  what the site sent: the welcome and class-code emails (stamps on users/{uid},
//         functions/teacher-emails.js) and every notice in teacher_notices
//         (functions/teacher-messages.js: Message teachers, "You asked, we built it", rescue notes)
//   hand  what the team logged: teacher_contacts/{id} (firestore.rules #7d)
// The Friday report (weekly_report_log) is a newsletter, not a contact: one line with its latest
// date, never a row and never the "last contact".
//
// REPLIED. A row logged by hand is Replied when the team marks it. A message the teacher then
// sends to the Inbox answers the newest contact before it, of either kind, if it came within
// REPLY_DAYS. An answer by email reaches Gmail, which Insider does not read: that is what
// Mark replied is for.

export const CHANNELS = [['email', 'Email'], ['phone', 'Phone'], ['in_person', 'In person'], ['social', 'Social'], ['other', 'Other']];
export const SUBJECT_MAX = 120;
export const NOTE_MAX = 500;
export const REPLY_DAYS = 30;
const DAY = 86400000;

export const channelLabel = (id) => (CHANNELS.find(([k]) => k === id) || ['', 'Other'])[1];

// A Timestamp, a saved copy of one ({ seconds, nanoseconds }), a Date or a number, in ms; 0 if none.
export function msOf(v) {
    if (!v) return 0;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (v instanceof Date) return v.getTime() || 0;
    if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6);
    return 0;
}

// The rescue note (RN1, AA-182) is a notice too: kind 'no_students', or else its subject. It also
// stamps users/{uid}.rescueNoteAt, which stays when the class (and its notice) is deleted. A site
// without rescue notes simply has neither.
const RESCUE_SUBJECT = 'Your class code is ready when you are';
const isRescue = (n) => n.kind === 'no_students' || n.subject === RESCUE_SUBJECT;

const senderOf = (email) => String(email || '') || 'Unknown';

function noticeRow(n, audit) {
    const ms = msOf(n.sentAt);
    if (!ms) return null;
    const rescue = isRescue(n), built = n.kind === 'gap_built';
    // The audit row says how many emails went with the send, not to whom: only a send to one
    // teacher proves that this teacher got the email.
    const one = audit && Array.isArray(audit.targetUids) && audit.targetUids.length === 1;
    const emailed = (one && audit.emailed > 0) || (rescue && !audit && n.emailed !== false);
    return {
        id: `n:${n.id}`, kind: 'auto', ms, channel: emailed ? 'In-app and email' : 'In-app',
        what: rescue ? 'Rescue note' : built ? 'You asked, we built it' : 'Message from Insider',
        subject: rescue ? '' : built ? String(n.moduleName || '') : String(n.subject || ''),
        by: audit && audit.by ? senderOf(audit.by) : rescue ? 'Automatic' : 'Insider',
    };
}

// What the site sent this teacher. `u` is users/{uid}; `audits` are admin_audit rows naming them.
export function autoRows(u, notices = [], audits = []) {
    const bySend = new Map();
    audits.forEach((a) => { if (a && a.sendId && a.dryRun !== true) bySend.set(a.sendId, a); });
    const mail = (id, field, what) => { const ms = msOf(u && u[field]); return ms ? { id, kind: 'auto', ms, channel: 'Email', what, subject: '', by: 'Automatic' } : null; };
    const sent = notices.map((n) => noticeRow(n, bySend.get(n.sendId))).filter(Boolean);
    // The stamp counts only when no rescue notice from that day is there to say it already.
    const stamp = msOf(u && u.rescueNoteAt);
    const lone = stamp && !sent.some((r) => r.what === 'Rescue note' && Math.abs(r.ms - stamp) < DAY);
    return [
        mail('welcome', 'welcomeSentAt', 'Welcome email'),
        mail('classcode', 'classCodeEmailSentAt', 'Class code email'),
        lone ? { id: 'rescue', kind: 'auto', ms: stamp, channel: 'In-app and email', what: 'Rescue note', subject: '', by: 'Automatic' } : null,
        ...sent,
    ].filter(Boolean);
}

// What the team logged by hand.
export const handRows = (contacts = []) => contacts.map((c) => ({
    id: c.id, kind: 'hand', ms: msOf(c.at), channel: channelLabel(c.channel), channelId: c.channel,
    what: String(c.subject || ''), subject: '', note: String(c.note || ''), by: senderOf(c.by),
    marked: c.replied === true, repliedMs: c.replied === true ? msOf(c.repliedAt) : 0, createdMs: msOf(c.createdAt),
})).filter((r) => r.ms > 0);

// A day logged by hand is kept as noon, so on one day it cannot be ordered against a message's
// real time: a message sent any time that day counts as after it.
const startOf = (r) => { if (r.kind !== 'hand') return r.ms; const d = new Date(r.ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

/* Newest first, each row with `replied` and, when an Inbox message is the answer, `inboxMs`.
   `inbox` is this teacher's messages ({ ms, kind, spam }): a check-in is a form about a module,
   not an answer, and spam is not from them. */
export function history({ u = {}, notices = [], audits = [], contacts = [], inbox = [] } = {}) {
    const rows = [...autoRows(u, notices, audits), ...handRows(contacts)].sort((a, b) => b.ms - a.ms || (b.createdMs || 0) - (a.createdMs || 0));
    const answers = new Map();
    inbox.filter((m) => m && m.ms > 0 && m.kind !== 'checkin' && m.spam !== true).forEach((m) => {
        const r = rows.find((x) => startOf(x) <= m.ms);
        if (r && m.ms - r.ms <= REPLY_DAYS * DAY) answers.set(r, Math.min(m.ms, answers.get(r) || Infinity));
    });
    return rows.map((r) => ({ ...r, inboxMs: answers.get(r) || 0, replied: !!r.marked || answers.has(r) }));
}

export const lastContact = (rows) => rows[0] || null;

// "Dec 21", with the year when it is not this one.
export function shortDay(ms, now = Date.now()) {
    const d = new Date(ms), same = d.getFullYear() === new Date(now).getFullYear();
    return d.toLocaleDateString('en-US', same ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
const midSentence = (channel) => channel.charAt(0).toLowerCase() + channel.slice(1);

// The one line at the top of a teacher's profile.
export function contactLine(rows, now = Date.now()) {
    const r = lastContact(rows);
    return r ? `Last contact: ${shortDay(r.ms, now)}, ${midSentence(r.channel)}, ${r.replied ? 'replied' : 'no reply yet'}` : 'Never contacted';
}

// The latest Friday report, in ms (0 if none was ever sent).
export const fridayMs = (log = []) => log.reduce((m, r) => Math.max(m, msOf(r.at)), 0);

/* EVERY teacher's last contact, for the Last contact column: uid -> newest row. Two whole
   collections of small documents grouped once, not a query per teacher. `users` are the
   teachers' profiles, each with its Inbox messages in `messages`. */
export function lastContacts(users, notices = [], contacts = []) {
    const group = (list, field) => { const g = new Map(); list.forEach((x) => { if (!g.has(x[field])) g.set(x[field], []); g.get(x[field]).push(x); }); return g; };
    const n = group(notices, 'toUid'), c = group(contacts, 'uid');
    return new Map(users.map((u) => [u.uid, lastContact(history({ u, notices: n.get(u.uid) || [], contacts: c.get(u.uid) || [], inbox: u.messages || [] }))]));
}

/* The form. `day` is the date input's YYYY-MM-DD, `today` the same for today. Returns
   { error, field } or { value: { atMs, channel, subject, note } }. */
export function readForm({ day = '', channel = '', subject = '', note = '' }, today) {
    const s = subject.trim(), n = note.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: 'Choose the date.', field: 'date' };
    if (day > today) return { error: 'The date is in the future. Log a contact after it happens.', field: 'date' };
    if (day < '2020-01-01') return { error: 'Check the year.', field: 'date' };
    if (!CHANNELS.some(([k]) => k === channel)) return { error: 'Choose how you were in touch.', field: 'channel' };
    if (!s) return { error: 'Add a subject.', field: 'subject' };
    if (s.length > SUBJECT_MAX) return { error: `Keep the subject to ${SUBJECT_MAX} characters.`, field: 'subject' };
    if (n.length > NOTE_MAX) return { error: `Keep the note to ${NOTE_MAX} characters.`, field: 'note' };
    // Noon, so the day reads the same a few time zones away.
    const [y, m, d] = day.split('-').map(Number);
    return { value: { atMs: new Date(y, m - 1, d, 12).getTime(), channel, subject: s, note: n } };
}

// Only a teacher can have a contact record; the rule asks the profile exactly this.
export const canLog = (u) => !!u && (u.role === 'teacher' || !!u.teacherConsent);
