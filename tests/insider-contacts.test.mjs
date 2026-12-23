// Contact history (CH1, AA-184): the join in public/insider/contacts.js. Every name is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { history, contactLine, lastContacts, fridayMs, readForm, canLog, msOf, shortDay, NOTE_MAX, SUBJECT_MAX, REPLY_DAYS } from '../public/insider/contacts.js';

const day = (m, d, h = 9, y = 2026) => new Date(y, m - 1, d, h).getTime();
const NOW = day(12, 23, 15);
const U = { uid: 't1', welcomeSentAt: day(12, 1), classCodeEmailSentAt: { seconds: day(12, 3) / 1000, nanoseconds: 0 } };
const hand = (id, at, x = {}) => ({ id, uid: 't1', at, channel: 'email', subject: 'Hello', note: '', replied: false, repliedAt: null, by: 'team@example.com', createdAt: at, ...x });

test('every source is one row, newest first, with who and how', () => {
    const rows = history({
        u: U,
        notices: [
            { id: 'n1', toUid: 't1', sendId: 's1', subject: 'A new Lab', body: 'x', sentAt: day(12, 5) },
            { id: 'n2', toUid: 't1', sendId: 's2', kind: 'gap_built', moduleName: 'The Dig', subject: 'You asked. We built it.', sentAt: day(12, 7) },
            { id: 'n3', toUid: 't1', kind: 'no_students', subject: 'Your class code is ready when you are', sentAt: day(12, 9) },
        ],
        audits: [
            { sendId: 's1', dryRun: true, by: 'wrong@example.com', targetUids: ['t1'], emailed: 9 },
            { sendId: 's1', by: 'pat@example.com', targetUids: ['t1'], emailed: 1 },
            { sendId: 's2', by: 'sam@example.com', targetUids: ['t1', 't2'], emailed: 1 },
        ],
        contacts: [hand('c1', day(12, 21, 12), { channel: 'in_person', subject: 'Met at a fair', note: 'Wants a demo' })],
    });
    assert.deepEqual(rows.map((r) => [r.what, r.channel, r.by, r.replied]), [
        ['Met at a fair', 'In person', 'team@example.com', false],
        ['Rescue note', 'In-app and email', 'Automatic', false],
        ['You asked, we built it', 'In-app', 'sam@example.com', false],
        ['Message from Insider', 'In-app and email', 'pat@example.com', false],
        ['Class code email', 'Email', 'Automatic', false],
        ['Welcome email', 'Email', 'Automatic', false],
    ]);
});

test('a rescue note is one row, and stays when its class and notice are deleted', () => {
    const u = { uid: 't1', rescueNoteAt: day(12, 9) };
    const notice = { id: 'rescue_ABC', toUid: 't1', kind: 'no_students', subject: 'x', sentAt: day(12, 9, 10) };
    assert.deepEqual(history({ u, notices: [notice] }).map((r) => r.id), ['n:rescue_ABC']);
    assert.deepEqual(history({ u }).map((r) => [r.what, r.ms]), [['Rescue note', day(12, 9)]]);
});

test('a site with no stamps, notices or rescue notes has no rows', () => {
    assert.deepEqual(history({}), []);
    assert.deepEqual(history({ u: { uid: 't1' }, notices: [{ id: 'n', toUid: 't1', subject: 'pending' }] }), []);
    assert.equal(contactLine([]), 'Never contacted');
});

test('the line at the top', () => {
    const line = (c) => contactLine(history({ contacts: c }), NOW);
    assert.equal(line([hand('a', day(12, 21, 12))]), 'Last contact: Dec 21, email, no reply yet');
    assert.equal(line([hand('a', day(12, 21, 12), { replied: true, repliedAt: day(12, 22) })]), 'Last contact: Dec 21, email, replied');
    assert.equal(line([hand('a', day(11, 2, 12, 2025), { channel: 'phone' })]), 'Last contact: Nov 2, 2025, phone, no reply yet');
    assert.equal(line([hand('a', day(12, 1, 12), { subject: 'older' }), hand('b', day(12, 20, 12), { channel: 'in_person' })]), 'Last contact: Dec 20, in person, no reply yet');
});

test('an Inbox message answers the newest contact before it, within the window; a check-in or spam does not', () => {
    const contacts = [hand('a', day(12, 1, 12)), hand('b', day(12, 10, 12))];
    const replied = (inbox) => history({ contacts, inbox }).filter((r) => r.replied).map((r) => r.id);
    assert.deepEqual(replied([{ ms: day(12, 5) }]), ['a']);
    assert.deepEqual(replied([{ ms: day(12, 12) }]), ['b']);
    assert.deepEqual(replied([{ ms: day(12, 10, 8) }]), ['b'], 'the same day, though the day is kept as noon');
    assert.deepEqual(replied([{ ms: day(12, 12), kind: 'checkin' }, { ms: day(12, 12), spam: true }]), []);
    assert.deepEqual(replied([{ ms: day(11, 1) }]), []);
    assert.deepEqual(replied([{ ms: day(12, 10, 12) + (REPLY_DAYS + 1) * 864e5 }]), []);
    assert.equal(history({ contacts, inbox: [{ ms: day(12, 13) }, { ms: day(12, 12) }] })[0].inboxMs, day(12, 12), 'the first answer');
});

test('every teacher at once: the newest of all sources, or null', () => {
    const m = lastContacts([{ uid: 't1', messages: [] }, { uid: 't2', messages: [{ ms: day(12, 9) }] }, { uid: 't3' }],
        [{ id: 'n', toUid: 't2', subject: 'Hi', sentAt: day(12, 8) }], [hand('a', day(12, 21, 12))]);
    assert.equal(m.get('t1').id, 'a');
    assert.equal(m.get('t2').replied, true);
    assert.equal(m.get('t3'), null);
});

test('the Friday report is a date, never a row', () => {
    assert.equal(fridayMs([{ at: day(12, 11) }, { at: day(12, 18) }]), day(12, 18));
    assert.equal(fridayMs([]), 0);
});

test('the form', () => {
    const ok = { day: '2026-12-21', channel: 'phone', subject: '  Called  ', note: ' hi ' };
    const v = readForm(ok, '2026-12-23').value;
    assert.deepEqual([v.channel, v.subject, v.note, new Date(v.atMs).getDate(), new Date(v.atMs).getHours()], ['phone', 'Called', 'hi', 21, 12]);
    const bad = (x) => readForm({ ...ok, ...x }, '2026-12-23').field;
    assert.equal(bad({ day: '' }), 'date');
    assert.equal(bad({ day: '2026-12-24' }), 'date');
    assert.equal(bad({ channel: 'fax' }), 'channel');
    assert.equal(bad({ subject: ' ' }), 'subject');
    assert.equal(bad({ subject: 'x'.repeat(SUBJECT_MAX + 1) }), 'subject');
    assert.equal(bad({ note: 'x'.repeat(NOTE_MAX + 1) }), 'note');
});

test('only a teacher can have a contact logged; dates read from any saved form', () => {
    assert.equal(canLog({ role: 'teacher' }), true);
    assert.equal(canLog({ role: 'student', teacherConsent: { version: 'v1' } }), true);
    assert.equal(canLog({ role: 'student' }), false);
    assert.equal(canLog(null), false);
    assert.equal(msOf({ seconds: 2, nanoseconds: 5e6 }), 2005);
    assert.equal(msOf({ toMillis: () => 7 }), 7);
    assert.equal(msOf(undefined), 0);
    assert.equal(shortDay(day(1, 5), NOW), 'Jan 5');
});
