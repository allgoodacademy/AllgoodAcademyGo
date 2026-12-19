// TEACHER PULSE (TF1, AA-123, 2026-12-19). What teachers said about a module in Mission Control's
// check-in (public/mission-control/checkin.js): per question, how many picked each answer, and the
// latest comments. Read live by the admin from teacher_checkins (firestore.rules #7c), a small
// collection (one document per class per module). Pure: no Firestore, no names.
//
// A row is { id, teacherUid, classCode, moduleId, time, level, again, comment?, ms }: `ms` is
// createdAt in milliseconds (the page converts the Timestamp). Range: { fromMs, toMs } or null
// (all time). Test accounts are left out by the page before this, as on every Insider list.
import { QUESTIONS, labelOf } from '../mission-control/checkin.js';

export { QUESTIONS, labelOf };
export const DAY = 86400000;
export const LATEST = 5;   // comments shown on the module page

export const inWindow = (r, range) => !range || (r.ms >= range.fromMs && r.ms < range.toMs);

/* One module's pulse: { n, counts: { time: { long, right, short }, ... }, answered: { time, level,
   again } (how many check-ins answered each row), comments: [row] }. */
export function pulseFor(rows, moduleId, range = null, { latest = LATEST } = {}) {
    const mine = (rows || []).filter((r) => r && r.moduleId === moduleId && inWindow(r, range));
    const counts = Object.fromEntries(QUESTIONS.map((q) => [q.key, Object.fromEntries(q.options.map((o) => [o.v, 0]))]));
    // MH1 (AA-138): a check-in answers ONE row now, so each row has its own total (`answered`).
    const answered = Object.fromEntries(QUESTIONS.map((q) => [q.key, 0]));
    mine.forEach((r) => QUESTIONS.forEach((q) => { if (r[q.key] in counts[q.key]) { counts[q.key][r[q.key]]++; answered[q.key]++; } }));
    const comments = mine.filter((r) => typeof r.comment === 'string' && r.comment.trim()).sort((a, b) => b.ms - a.ms);
    return { n: mine.length, counts, answered, comments: comments.slice(0, latest), commentCount: comments.length };
}

/* What needs attention, rule 8 (docs/insider-insights.md): two or more check-ins on one module in
   the last 30 days that said "Too long" or "Too hard" (one check-in saying both counts once).
   Returns [{ moduleId, flagged, long, hard, n }], most flagged first. */
export const PULSE_MIN = 2;
export function pulseAlerts(rows, nowMs, days = 30) {
    const range = { fromMs: nowMs - days * DAY, toMs: nowMs + 1 };
    const by = new Map();
    (rows || []).filter((r) => r && r.moduleId && inWindow(r, range)).forEach((r) => {
        const g = by.get(r.moduleId) || by.set(r.moduleId, { moduleId: r.moduleId, flagged: 0, long: 0, hard: 0, n: 0 }).get(r.moduleId);
        g.n++;
        if (r.time === 'long') g.long++;
        if (r.level === 'hard') g.hard++;
        if (r.time === 'long' || r.level === 'hard') g.flagged++;
    });
    return [...by.values()].filter((g) => g.flagged >= PULSE_MIN).sort((a, b) => b.flagged - a.flagged || a.moduleId.localeCompare(b.moduleId));
}

/* THE RESPONSE RATE (MH1, AA-138): Data health's line, from the rollup's insider_summary/path
   `checkins` ({ days: 30, shown, answered, dismissed }: Mission Control's checkin_* actions on the
   teacher stream). Amber below RATE_WARN once at least RATE_MIN check-ins were shown. */
export const RATE_WARN = 30, RATE_MIN = 10;
export function checkinRate(c) {
    if (!c || typeof c.shown !== 'number') return null;
    const rate = c.shown ? Math.round((c.answered / c.shown) * 100) : null;
    const warn = c.shown >= RATE_MIN && rate !== null && rate < RATE_WARN;
    const text = `Teacher check-ins: shown ${c.shown}, answered ${c.answered}${rate === null ? '' : ` (${rate}%)`}, last ${c.days || 30} days`;
    return { text, rate, warn, dismissed: c.dismissed || 0 };
}
