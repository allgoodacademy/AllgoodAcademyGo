// AA-112 (RB1): the read-budget alarm Insider's Data health shows, and the dated "as of" labels.
// Run: node --test tests/read-budget.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { READ_BUDGET_DOCS, READ_BUDGET_TEXT, ROLLUP_LATE_MS, readBudgetWarning, rollupLate } from '../public/insider/read-budget.js';
import { asOfLabel, stampLabel } from '../public/js/as-of.js';

test('the read budget is 100,000 documents a run', () => assert.equal(READ_BUDGET_DOCS, 100000));

test('a run at or under 100,000 documents is fine; one over it is flagged with the RB2 line', () => {
    assert.equal(readBudgetWarning(null), null);
    assert.equal(readBudgetWarning({}), null);
    assert.equal(readBudgetWarning({ docsRead: 60000 }), null);
    assert.equal(readBudgetWarning({ docsRead: 100000 }), null, 'exactly at the budget is not over it');
    const w = readBudgetWarning({ docsRead: 100001 });
    assert.ok(w);
    assert.ok(w.text.startsWith(READ_BUDGET_TEXT));
    assert.equal(READ_BUDGET_TEXT, 'The rollup is getting big. Time for incremental rollups (RB2).');
    assert.match(w.text, /100,001/);
});

test('late means more than 4.5 days: the schedule is Monday and Thursday', () => {
    const now = Date.parse('2026-12-16T12:00:00Z');
    assert.equal(rollupLate(null, now), false);
    assert.equal(rollupLate({ asOf: now - 4 * 86400000 }, now), false, 'Thursday to Monday is four days');
    assert.equal(rollupLate({ asOf: now - ROLLUP_LATE_MS - 1 }, now), true);
});

test('as-of labels: a time today, the date and time on any other day', () => {
    const at = new Date(2026, 11, 14, 4, 0).getTime();   // Mon Dec 14, 2026, 4:00 AM local
    assert.equal(stampLabel(at), 'Mon Dec 14, 4:00 AM');
    assert.equal(asOfLabel(at, new Date(2026, 11, 14, 18, 0).getTime()), '4:00 AM');
    assert.equal(asOfLabel(at, new Date(2026, 11, 15, 0, 5).getTime()), 'Mon Dec 14, 4:00 AM');
    assert.equal(asOfLabel(0), '—');
});

test('Mission Control\'s class report line goes through asOfLabel, not a bare time', () => {
    const src = readFileSync(new URL('../public/mission-control/teacher.js', import.meta.url), 'utf8');
    const fn = src.slice(src.indexOf('function summaryLine('), src.indexOf('function summaryLine(') + 400);
    assert.match(fn, /asOfLabel\(/);
    assert.doesNotMatch(fn, /toLocaleTimeString/);
});
