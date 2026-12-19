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

test('the answers: all three rows, one stored value each; the comment trimmed to 500', () => {
    assert.deepEqual(CK.answers({ time: 'long' }).missing, ['Level', 'Again?']);
    const a = CK.answers({ time: 'long', level: 'right', again: 'yes' }, `  ${'x'.repeat(600)}  `);
    assert.ok(a.ok);
    assert.equal(a.data.comment.length, 500);
    assert.deepEqual(Object.keys(CK.answers({ time: 'short', level: 'easy', again: 'no' }, '   ').data), ['time', 'level', 'again'], 'no empty comment');
    assert.equal(CK.header('The Dig', 'Ms. Lee\'s class'), "How did The Dig go with Ms. Lee's class?");
    assert.equal(CK.THANKS, 'Thanks, this goes straight to the person who builds these.');
    assert.equal(CK.messageText('The Dig', 'Room 4', { time: 'long', level: 'right', again: 'yes', comment: 'Two periods.' }),
        'Check-in: The Dig with Room 4\nTime: Too long\nLevel: About right\nAgain? I\'d assign it again\n\nTwo periods.');
});

test('firestore.rules #7c accepts exactly the stored values checkin.js offers', () => {
    const rules = read('firestore.rules');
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
