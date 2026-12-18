// ACTIVITY TIMELINE (AA-116, PP1): public/insider/activity.js. One function draws any list of
// { ms, kind, label, detail, durationMs } entries, newest first, grouped by day, a day with more
// than 10 entries collapsed to one line. AA-117 adds teachers' in-product actions as entries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromSessions, fromScores, fromHelp, fromMessages, groupByDay, renderActivity, countsLine, DAY_COLLAPSE_AT } from '../public/insider/activity.js';

const H = 3600e3;
const T0 = new Date(2026, 11, 18, 15, 0).getTime();   // local time, so day groups are stable
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = { esc, dayLabel: (ms) => new Date(ms).toDateString(), time: (ms) => new Date(ms).toTimeString().slice(0, 5), duration: (ms) => `${Math.round(ms / 60000)} min` };

test('sessions: module, start, time on screen and furthest step; a finished play adds a Finished entry', () => {
    const e = fromSessions([
        { sessionId: 'a', module: 'the-dig', startMs: T0, lastMs: T0 + 0.5 * H, maxStep: 7, stepsTotal: 7, completed: true, activeMs: 25 * 60000 },
        { sessionId: 'a', module: 'the-dig', startMs: T0 },   // the same session twice (two loaded queries)
        { sessionId: 'b', module: 'el-viaje', startMs: T0 - H, maxStep: 0 },
        { sessionId: 'c', module: 'x' },   // no start: skipped
    ], { nameOf: (id) => ({ 'the-dig': 'The Dig', 'el-viaje': 'El Viaje' }[id]) });
    assert.deepEqual(e.map((x) => [x.kind, x.label, x.detail, x.durationMs]), [
        ['session', 'The Dig', 'furthest step 7 of 7', 25 * 60000],
        ['finish', 'The Dig', 'reached the last screen', 0],
        ['session', 'El Viaje', 'opened, no step yet', 0],
    ]);
    // A teacher's own sessions are previews or Present mode, never "Finished".
    const t = fromSessions([{ sessionId: 'p', module: 'el-viaje', startMs: T0, completed: true, maxStep: 3, summary: { mode: 'class' } }, { sessionId: 'q', module: 'el-viaje', startMs: T0 }], { teacher: true });
    assert.deepEqual(t.map((x) => x.kind), ['present', 'preview']);
});

test('scores, Help and messages become entries; a score already shown by its session is not repeated', () => {
    const sc = fromScores([
        { sessionId: 's1', gameName: 'Mind Mayhem', percentage: 90, completed: true, ms: T0 },
        { sessionId: 's2', gameName: 'Mind Mayhem', percentage: 70, completed: true, ms: T0 - H },
        { sessionId: 's3', gameName: 'Mind Mayhem', percentage: 50, ms: T0 },   // not finished
    ], { moduleOf: () => 'mind-mayhem', nameOf: () => 'Mind Mayhem', sessionIds: new Set(['s2']) });
    assert.deepEqual(sc.map((x) => [x.kind, x.detail]), [['finish', 'score 90%']]);
    assert.deepEqual(fromHelp([{ event: 'help_read', ms: T0 }], { helpLabel: () => 'Read an article: Joining a class' }).map((x) => x.label), ['Read an article: Joining a class']);
    const m = fromMessages([{ ms: T0, source: 'Teacher portal', message: 'private words' }]);
    assert.deepEqual(m.map((x) => [x.kind, x.label, x.detail]), [['message', 'Sent a message', 'Teacher portal']], 'the portal, never the text');
});

test('grouped by day, newest first; a day with more than 10 entries collapses to one line', () => {
    const busy = Array.from({ length: DAY_COLLAPSE_AT + 2 }, (_, i) => ({ ms: T0 - i * 60000, kind: i % 3 ? 'session' : 'finish', label: 'X' }));
    const quiet = [{ ms: T0 - 24 * H, kind: 'help', label: 'Opened Help' }];
    const days = groupByDay([...quiet, ...busy]);
    assert.equal(days.length, 2);
    assert.equal(days[0].entries.length, 12);
    assert.equal(days[0].collapsed, true);
    assert.equal(days[1].collapsed, false);
    assert.ok(days[0].entries[0].ms >= days[0].entries[1].ms, 'newest first inside a day');
    assert.equal(countsLine(days[0].counts), '8 sessions, 4 finishes');
    // Exactly 10 stays open.
    assert.equal(groupByDay(busy.slice(0, 10))[0].collapsed, false);
});

test('render: headed days, a <details> for a busy day, the kind in words, text escaped', () => {
    const busy = Array.from({ length: 11 }, (_, i) => ({ ms: T0 - i * 60000, kind: 'session', label: 'The Dig', detail: 'furthest step 2 of 7', durationMs: 120000 }));
    const html = renderActivity([...busy, { ms: T0 - 30 * H, kind: 'message', label: '<b>Sent</b>', detail: '' }], fmt);
    assert.match(html, /<details class="act-day"[^>]*><summary class="act-head">.*11 entries.*11 sessions<\/span><\/summary>/s);
    assert.match(html, /<section class="act-day"[^>]*><h3 class="act-head[^"]*">.*1 entry/s);
    assert.match(html, /<span class="act-kind act-session">Session<\/span>/);
    assert.match(html, /2 min on screen/);
    assert.match(html, /&lt;b&gt;Sent&lt;\/b&gt;/);
    assert.doesNotMatch(html, /<b>Sent<\/b>/);
    assert.match(renderActivity([], { ...fmt, empty: 'Nothing yet.' }), /Nothing yet\./);
});
