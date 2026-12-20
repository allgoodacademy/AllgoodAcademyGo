// TEACHER CHECK-IN (TF1, AA-123, 2026-12-19): when Mission Control asks, what it stores, and what
// Insider's Teacher pulse counts. The walk (npm run test:checkin) drives the real pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CK from '../public/mission-control/checkin.js';
import * as PULSE from '../public/insider/pulse.js';

const NOW = new Date(2026, 11, 19, 10, 0).getTime();   // local time: due days are local calendar days
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('asks once at least half the assigned students finished, or the due date passed, whichever is first', () => {
    assert.equal(CK.ready({ assigned: 4, done: 2 }, NOW), 'half', '2 of 4');
    assert.equal(CK.ready({ assigned: 4, done: 1 }, NOW), false, '1 of 4');
    assert.equal(CK.ready({ assigned: 5, done: 2 }, NOW), false, '2 of 5 is under half');
    assert.equal(CK.ready({ assigned: 5, done: 3 }, NOW), 'half');
    assert.equal(CK.ready({ assigned: 4, done: 0 }, NOW), false, 'never at the moment of assigning');
    assert.equal(CK.ready({ assigned: 4, done: 0, due: '2026-12-18' }, NOW), 'due', 'due yesterday');
    assert.equal(CK.ready({ assigned: 4, done: 0, due: '2026-12-19' }, NOW), false, 'due today has not passed');
    assert.equal(CK.ready({ assigned: 0, done: 0, due: '2026-12-01' }, NOW), false, 'nobody assigned');
});

test('one card at a time, in Overview order; sent and never are final, Not now waits for the next visit', () => {
    const items = [{ id: 'water-cycle', assigned: 4, done: 1 }, { id: 'the-dig', assigned: 4, done: 2 }, { id: 'ddc', assigned: 4, done: 4 }];
    assert.equal(CK.pick(items, {}, new Set(), NOW).id, 'the-dig');
    assert.equal(CK.pick(items, { 'the-dig': 'sent' }, new Set(), NOW).id, 'ddc');
    assert.equal(CK.pick(items, { 'the-dig': 'never', ddc: 'sent' }, new Set(), NOW), null);
    assert.equal(CK.pick(items, { 'the-dig': 'later' }, new Set(), NOW).id, 'the-dig', "'later' asks again next visit");
    assert.equal(CK.pick(items, {}, new Set(['the-dig']), NOW).id, 'ddc', 'dismissed this visit');
    assert.equal(CK.dismissState(undefined), 'later');
    assert.equal(CK.dismissState('later'), 'never', 'a second dismissal is for good');
});

test('the answers: exactly the row shown, one stored value; the comment trimmed to 500', () => {
    assert.deepEqual(CK.answers('level', {}).missing, ['Level']);
    assert.equal(CK.answers('level', { time: 'long' }).ok, false, 'an answer to another row does not count');
    const a = CK.answers('again', { again: 'yes' }, `  ${'x'.repeat(600)}  `);
    assert.ok(a.ok);
    assert.equal(a.data.comment.length, 500);
    assert.deepEqual(Object.keys(CK.answers('time', { time: 'short', level: 'easy' }, '   ').data), ['time'], 'only the row shown; no empty comment');
    assert.equal(CK.answers('nope', { time: 'short' }).ok, false);
    assert.equal(CK.header('The Dig', 'Ms. Lee\'s class'), "How did The Dig go with Ms. Lee's class?");
    assert.equal(CK.THANKS, 'Thanks, this goes straight to the person who builds these.');
    assert.equal(CK.PLACEHOLDER, "Anything else? Please don't include student names.");
    assert.equal(CK.messageText('The Dig', 'Room 4', { again: 'yes', comment: 'Two periods.' }),
        'Check-in: The Dig with Room 4\nAgain? I\'d assign it again\n\nTwo periods.');
    assert.equal(CK.messageText('The Dig', 'Room 4', { time: 'long', level: 'right', again: 'yes' }),
        'Check-in: The Dig with Room 4\nTime: Too long\nLevel: About right\nAgain? I\'d assign it again', 'an AA-123 check-in still reads');
    assert.equal(CK.QUESTIONS.find((q) => q.key === 'again').ask, 'Would you assign another one?');
});

// MH1 (AA-138): the survey standard. One row by rule; once a week; two "Not now" pause it.
test('MH1: Level on her first check-in, Again? after, Time on every 3rd once the module has 5 Again? answers', () => {
    assert.equal(CK.rowFor(1, 99), 'level', 'first ever: Level, whatever the module');
    assert.equal(CK.rowFor(2, 0), 'again');
    assert.equal(CK.rowFor(3, 4), 'again', '4 Again? answers is not enough');
    assert.equal(CK.rowFor(3, 5), 'time');
    assert.equal(CK.rowFor(4, 5), 'again');
    assert.equal(CK.rowFor(6, 12), 'time');
    assert.equal(CK.rowFor(7, 12), 'again');
});

test('MH1: pace() reads her record across every class: answered, last shown, the open card, the pause', () => {
    const D = CK.DAY;
    const p = CK.pace([
        { code: 'A', checkins: { dig: 'sent', wc: 'later' }, checkinLog: { dig: { row: 'level', shownAt: NOW - 20 * D, out: 'sent', at: NOW - 20 * D }, wc: { row: 'again', shownAt: NOW - 10 * D, out: 'later', at: NOW - 10 * D } } },
        { code: 'B', checkins: { ddc: 'sent' }, checkinLog: { ddc: { row: 'again', shownAt: NOW - 2 * D } } },
    ], NOW);
    assert.equal(p.answered, 2, "'sent' states, every class (AA-123 ones included)");
    assert.equal(p.lastShownAt, NOW - 2 * D);
    assert.deepEqual([p.open.code, p.open.moduleId, p.open.row], ['B', 'ddc', 'again']);
    assert.equal(p.paused, false);
    const two = [{ code: 'A', checkins: {}, checkinLog: { a: { row: 'level', shownAt: NOW - 20 * D, out: 'later', at: NOW - 20 * D }, b: { row: 'level', shownAt: NOW - 9 * D, out: 'never', at: NOW - 9 * D } } }];
    assert.equal(CK.pace(two, NOW).paused, true, 'the last two were dismissed');
    assert.equal(CK.pace([{ ...two[0], assignedNewAt: NOW - 30 * D }], NOW).paused, true, 'an assignment from before does not lift it');
    assert.equal(CK.pace([{ ...two[0], assignedNewAt: NOW - D }], NOW).paused, false, 'a new module assigned since lifts it');
    const same = [{ code: 'A', checkins: { a: 'never' }, checkinLog: { z: { row: 'level', shownAt: NOW - 30 * D, out: 'sent', at: NOW - 30 * D }, a: { row: 'again', shownAt: NOW - 9 * D, laterAt: NOW - 16 * D, out: 'never', at: NOW - 9 * D } } }];
    assert.equal(CK.pace(same, NOW).paused, true, '"Not now" then "Don\'t ask again" on one module is two dismissals (laterAt)');
    assert.equal(CK.pace([{ code: 'A', checkinLog: { a: { shownAt: NOW - 8 * D } } }], NOW).open, null, 'an unanswered card older than a week is no longer the open one');
});

test('MH1: cardFor() shows at most one check-in a week, keeps the open one, and stops after two "Not now"', () => {
    const D = CK.DAY;
    const items = [{ id: 'the-dig', assigned: 4, done: 2 }, { id: 'water-cycle', assigned: 4, done: 3 }];
    const none = CK.pace([], NOW);
    const first = CK.cardFor(items, {}, new Set(), 'A', none, () => 0, NOW);
    assert.deepEqual([first.id, first.row, first.fresh], ['the-dig', 'level', true], 'first ever: Level');
    // Shown and answered today: nothing else this week, in any class.
    const sent = CK.pace([{ code: 'A', checkins: { 'the-dig': 'sent' }, checkinLog: { 'the-dig': { row: 'level', shownAt: NOW, out: 'sent', at: NOW } } }], NOW + D);
    assert.equal(CK.cardFor(items, { 'the-dig': 'sent' }, new Set(), 'A', sent, () => 0, NOW + D), null, 'a second check-in within 7 days does not appear');
    assert.equal(CK.cardFor(items, {}, new Set(), 'B', sent, () => 0, NOW + D), null, '...in another class either');
    const week = CK.cardFor(items, { 'the-dig': 'sent' }, new Set(), 'A', CK.pace([{ code: 'A', checkins: { 'the-dig': 'sent' }, checkinLog: { 'the-dig': { row: 'level', shownAt: NOW, out: 'sent', at: NOW } } }], NOW + 8 * D), () => 0, NOW + 8 * D);
    assert.deepEqual([week.id, week.row], ['water-cycle', 'again'], 'a week later: her second check-in asks Again?');
    // Shown, not answered: it keeps showing in its own class with the same row, and nowhere else.
    const open = CK.pace([{ code: 'A', checkinLog: { 'water-cycle': { row: 'again', shownAt: NOW } } }], NOW + D);
    const again = CK.cardFor(items, {}, new Set(), 'A', open, () => 0, NOW + D);
    assert.deepEqual([again.id, again.row, again.fresh], ['water-cycle', 'again', false]);
    assert.equal(CK.cardFor(items, {}, new Set(), 'B', open, () => 0, NOW + D), null);
    // Third check-in on a module with 5 Again? answers: Time.
    const twoSent = CK.pace([{ code: 'A', checkins: { x: 'sent', y: 'sent' }, checkinLog: { y: { row: 'again', shownAt: NOW - 9 * D, out: 'sent', at: NOW - 9 * D } } }], NOW);
    assert.equal(CK.cardFor(items, {}, new Set(), 'A', twoSent, (id) => (id === 'the-dig' ? 5 : 0), NOW).row, 'time');
    assert.equal(CK.cardFor(items, {}, new Set(), 'A', twoSent, () => 4, NOW).row, 'again');
    // Two dismissals: none until a new module is assigned.
    const log = { a: { row: 'level', shownAt: NOW - 20 * D, out: 'later', at: NOW - 20 * D }, b: { row: 'level', shownAt: NOW - 10 * D, out: 'later', at: NOW - 10 * D } };
    assert.equal(CK.cardFor(items, {}, new Set(), 'A', CK.pace([{ code: 'A', checkinLog: log }], NOW), () => 0, NOW), null, 'two dismissals stop it');
    assert.ok(CK.cardFor(items, {}, new Set(), 'A', CK.pace([{ code: 'A', checkinLog: log, assignedNewAt: NOW - D }], NOW), () => 0, NOW), 'until she assigns a new module');
});

test('MH1: Mission Control records checkin_shown / answered / dismissed with { row, moduleId } on the teacher stream only', async () => {
    const { T_ACTION_META } = await import('../public/mission-control/track.js');
    for (const n of ['checkin_shown', 'checkin_answered', 'checkin_dismissed']) assert.deepEqual(T_ACTION_META[n], ['row', 'moduleId'], n);
    const src = read('public/mission-control/teacher.js');
    for (const n of ['checkin_shown', 'checkin_answered', 'checkin_dismissed']) assert.match(src, new RegExp(`track\\('${n}', \\{ row, moduleId: id \\}\\)`), n);
    assert.match(src, /placeholder="\$\{esc\(CK\.PLACEHOLDER\)\}"/, 'the note box placeholder');
});

test('firestore.rules #7c accepts exactly the stored values checkin.js offers, one row per check-in', () => {
    const rules = read('firestore.rules');
    assert.match(rules, /intersection\(\['time', 'level', 'again'\]\.toSet\(\)\)\.size\(\) == 1/, 'exactly one row');
    for (const q of CK.QUESTIONS) {
        const m = new RegExp(`d\\.${q.key} in \\[([^\\]]+)\\]`).exec(rules);
        assert.ok(m, `rules check d.${q.key}`);
        assert.deepEqual(m[1].split(',').map((x) => x.trim().replace(/'/g, '')), q.options.map((o) => o.v));
    }
    assert.match(rules, new RegExp(`d\\.comment\\.size\\(\\) <= ${CK.COMMENT_MAX}`));
});

test('Teacher pulse: counts per answer in the range, latest comments first', () => {
    const DAY = 86400000;
    const r = (id, moduleId, time, level, again, daysAgo, comment) => ({ id, moduleId, time, level, again, ms: NOW - daysAgo * DAY, ...(comment ? { comment } : {}) });
    const rows = [r('a', 'the-dig', 'long', 'right', 'yes', 1, 'Two periods.'), r('b', 'the-dig', 'right', 'right', 'maybe', 3, 'Loved it'), r('c', 'the-dig', 'long', 'hard', 'no', 40), r('d', 'ddc', 'short', 'easy', 'yes', 1)];
    const all = PULSE.pulseFor(rows, 'the-dig');
    assert.equal(all.n, 3);
    assert.deepEqual(all.counts.time, { long: 2, right: 1, short: 0 });
    assert.deepEqual(all.comments.map((c) => c.id), ['a', 'b']);
    const month = PULSE.pulseFor(rows, 'the-dig', { fromMs: NOW - 30 * DAY, toMs: NOW + 1 });
    assert.equal(month.n, 2, 'the range filter applies');
    assert.deepEqual(month.counts.again, { yes: 1, maybe: 1, no: 0 });
    assert.equal(PULSE.pulseFor(rows, 'nope').n, 0);
});
