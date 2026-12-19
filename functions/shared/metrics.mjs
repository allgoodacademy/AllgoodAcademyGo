// GENERATED COPY of public/js/metrics.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.
// THE METRIC DEFINITIONS (AA-77, 2026-12-09). Every figure for active, new, finished,
// mastered, struggling, quiet and time on screen is computed here and nowhere else.
// docs/data-dictionary.md §"Metric definitions" is the wording; this file is the code.
//
// Who calls it:
//   functions/rollups.js compute()      Insider's list pages (the hourly rollup), through the
//                                       catalog (public/insider/registry.js buildCatalog)
//   public/insider/index.html            Insider's drill-downs (one user, one course, one class)
//   public/mission-control/derive.js     Mission Control, and the Friday email (weekly-report.js
//                                        runs derive.js as functions/shared/mc-derive.mjs)
// scripts/sync-functions-shared.js copies this file to functions/shared/metrics.mjs.
//
// Pure functions: no imports, no network, no DOM, no clock (pass `now`). Rows are Firestore
// documents as read (Timestamps, numbers or Dates all work).
//
// THE RECORD. Most functions take one learner's record: { sessions, scores }, where
//   sessions  sessions/{id} rows   (startedAt, lastSeenAt, activeMs, completed)
//   scores    users/{uid}/game_scores rows (lastUpdated, completed, finalScore)
// A session is written at a visit's FIRST INTERACTION, never on page load, and a game_scores
// row only when something was answered or finished, so both are learning actions. Launches,
// sign-ins (users.lastLogin) and page views are not. Since the reporting contract (AA-80,
// 2026-12-09) a session written under it (`schema` 1 or more) carries `lastActionAt`, the
// server time of its last learning action (a step past the first, an answer, a prediction,
// finishing), and that is its last action. One with no `lastActionAt` was opened by a tap and
// nothing more: no learning action at all. An older session (no `schema`) falls back to
// `lastSeenAt`, as before.
// A Help Center session (module or stream 'help') is never a learning action, whatever it
// carries (AA-128, 2026-12-19): opening Help, reading an article or following a tour does not
// make a student Active or New. Help's own events never reach the record.

export const DAY = 24 * 60 * 60 * 1000;
export const ACTIVE_DAYS = 7;            // "active" with no window given
export const QUIET_DAYS = 4;             // quiet: no learning action for this many days or more
export const STRUGGLE_MIN_TRIES = 3;     // struggling needs at least this many graded first tries
export const STRUGGLE_BELOW = 0.5;       // ... and fewer than this share right

export function toMs(t) {
    if (!t) return 0;
    if (typeof t === 'number') return Number.isFinite(t) ? t : 0;
    if (typeof t.toMillis === 'function') return t.toMillis();
    if (t instanceof Date) return t.getTime();
    if (typeof t.seconds === 'number') return t.seconds * 1000;
    if (typeof t === 'string') { const n = Date.parse(t); return Number.isNaN(n) ? 0 : n; }
    return 0;
}

const list = (x) => (Array.isArray(x) ? x : x ? [x] : []);
// Where a window starts. days 0 (or none) is "all time".
const windowStart = (now, days) => (days > 0 ? now - days * DAY : -Infinity);

/* LEARNER. A profile that counts in learner figures: not a teacher, not a test account.
   (A teacher's rows are dropped by teacherActivity() in public/insider/registry.js.) */
export function isLearner(user) {
    return !!user && user.role !== 'teacher' && user.isTest !== true;
}

/* HELP: a Help Center session (help.js writes module 'help', stream 'help'). Not a module
   and never a learning action (AA-128). */
export function isHelpSession(s) {
    return !!s && (s.stream === 'help' || s.module === 'help');
}

/* A session's last learning action, or 0: `lastActionAt` under the contract (schema 1+),
   else (an older session) `lastSeenAt`, else `startedAt`. A Help session has none. */
const contract = (s) => !!s && typeof s.schema === 'number' && s.schema >= 1;
export function sessionActionMs(s) {
    if (!s || isHelpSession(s)) return 0;
    if (contract(s)) return toMs(s.lastActionAt);
    return toMs(s.lastSeenAt) || toMs(s.startedAt);
}

/* LAST LEARNING ACTION: the latest moment the record shows a learning action, or 0. */
export function lastActionMs(rec) {
    let last = 0;
    for (const s of list(rec && rec.sessions)) last = Math.max(last, sessionActionMs(s));
    for (const s of list(rec && rec.scores)) last = Math.max(last, toMs(s && s.lastUpdated));
    return last;
}

/* FIRST LEARNING ACTION EVER: the earliest, or 0 when there is none. */
export function firstActionMs(rec) {
    let first = Infinity;
    for (const s of list(rec && rec.sessions)) {
        // A Help session, or a contract session with no learning action, is no first action.
        if (!s || isHelpSession(s) || (contract(s) && !toMs(s.lastActionAt))) continue;
        const t = toMs(s && s.startedAt) || toMs(s && s.lastSeenAt);
        if (t) first = Math.min(first, t);
    }
    for (const s of list(rec && rec.scores)) { const t = toMs(s && s.lastUpdated); if (t) first = Math.min(first, t); }
    return first === Infinity ? 0 : first;
}

/* THE RECORD AS IT STOOD AT `t` (AA-72): only the sessions started and the scores saved
   before `t`. Insider's Today compares each figure with last week's by computing the SAME
   definition (isActive, isNew) on this record with `now` set to a week ago, so "last week"
   is never a second way to compute a figure. */
export function recordAsOf(rec, t) {
    return {
        sessions: list(rec && rec.sessions).filter((s) => { const v = toMs(s && s.startedAt) || toMs(s && s.lastSeenAt); return v > 0 && v < t; }),
        scores: list(rec && rec.scores).filter((s) => { const v = toMs(s && s.lastUpdated); return v > 0 && v < t; }),
    };
}

/* ACTIVE: at least one learning action in the window (default 7 days; 0 = all time). */
export function isActive(rec, now, days = ACTIVE_DAYS) {
    const last = lastActionMs(rec);
    return last > 0 && last >= windowStart(now, days);
}

/* NEW: the FIRST learning action ever falls in the window. A returning student who signs in
   again is not new (before AA-77 Insider counted users.lastLogin in range, which was). */
export function isNew(rec, now, days) {
    const first = firstActionMs(rec);
    return first > 0 && first >= windowStart(now, days);
}

/* FINISHED: reached the module's last screen at least once (completed === true on a session
   or a game_scores row), whatever the score. Takes one play or a list of plays. `complete`
   is the same flag under the name the retired Challenge (Jolene's Lemonade) wrote. */
const finishedPlay = (p) => !!p && (p.completed === true || p.complete === true);
export function isFinished(plays) {
    return list(plays).some(finishedPlay);
}

/* MASTERY RULE. Written per module in the registry (public/data/modules-registry.json): a
   `mastery` object when a module has one, else, for a Challenge, its badge threshold on
   finalScore. null when the module has no rule: shown as "not measured yet".
   Today: the three Challenges (finalScore at the badge) and La Habana (AA-74, 2026-12-09:
   firstTryPuertas at least 3 of its 4 Puertas, written only on a play the student made on
   their own, never in class mode). */
export function masteryRule(module) {
    if (!module) return null;
    const m = module.mastery;
    if (m && typeof m.field === 'string' && typeof m.atLeast === 'number') return { field: m.field, atLeast: m.atLeast };
    if (module.type === 'challenge' && typeof module.badgeThreshold === 'number') return { field: 'finalScore', atLeast: module.badgeThreshold };
    return null;
}

/* MASTERED: finished, and the FIRST full attempt (the earliest finished play that carries
   the rule's field) met the module's mastery rule. A later replay that clears the bar does
   not make it mastered. A finished play WITHOUT the field is not an attempt the rule can read
   and is passed over: La Habana leaves firstTryPuertas off a class-mode play (the answers are
   the class's) and off every play saved before the rule (2026-12-09). A Challenge's finished
   play always carries finalScore, so for them nothing changes.
   Returns null when the module has no rule ("not measured yet"); otherwise true or false.
   `module` is a registry entry, or anything carrying `mastery` (catalog courses do).
   `scores` are this learner's game_scores rows for this module. */
export function isMastered(module, scores) {
    const rule = masteryRule(module);
    if (!rule) return null;
    const first = list(scores).filter((p) => finishedPlay(p) && typeof p[rule.field] === 'number')
        .sort((a, b) => toMs(a.lastUpdated) - toMs(b.lastUpdated))[0];
    if (!first) return false;
    return first[rule.field] >= rule.atLeast;
}

/* STRUGGLING: right on fewer than half of the graded first tries, after at least 3.
   `firstTries` is one entry per graded item, its first try: true/false, or { correct }.
   Exactly half right is not struggling; two tries are too few to say. */
export function isStruggling(firstTries) {
    const tries = list(firstTries).map((t) => (t && typeof t === 'object' ? t.correct === true : t === true));
    if (tries.length < STRUGGLE_MIN_TRIES) return false;
    return tries.filter(Boolean).length / tries.length < STRUGGLE_BELOW;
}

/* FIRST TRIES (AA-80): one learner's graded first tries in one module, from its telemetry
   `choice` events. One entry per item (meta.scenarioIndex): the earliest choice that is not a
   replay (or the earliest of all, if every one is), as { item, correct }. An item is graded by
   `correct` (true/false) when the choice carries it, else by `score` (3 is the best choice:
   right; lower is not). A choice with neither is not graded and not counted. `module` is the
   telemetry module id (registry telemetryModule, else id). An answer given in Present mode
   (meta.mode 'class') is the class's, not the learner's, and is skipped, as in Mission
   Control's firstTriesOf. isStruggling() takes the result. */
export function firstTries(events, module) {
    const byItem = new Map();
    const choices = list(events)
        .filter((e) => e && e.event === 'choice' && (!module || e.module === module) && e.meta && e.meta.scenarioIndex != null && e.meta.mode !== 'class')
        .map((e, i) => ({ e, i, ms: toMs(e.ts) || Number(e.clientTs) || 0 }))
        .sort((a, b) => (a.ms - b.ms) || (a.i - b.i));
    for (const { e } of choices) {
        const k = String(e.meta.scenarioIndex);
        const prev = byItem.get(k);
        // The first non-replay try wins; a replay holds the place only until one arrives.
        if (!prev || (prev.meta.replay === true && e.meta.replay !== true)) byItem.set(k, e);
    }
    const out = [];
    for (const [item, e] of byItem) {
        const m = e.meta;
        const correct = typeof m.correct === 'boolean' ? m.correct : (typeof m.score === 'number' ? m.score >= 3 : null);
        if (correct !== null) out.push({ item, correct });
    }
    return out.sort((a, b) => a.item.localeCompare(b.item, 'en', { numeric: true }));
}

/* FIRST-TRY RATE: of the graded first tries, how many were right. { tries, right }. */
export function firstTryFigures(tries) {
    const t = list(tries);
    return { tries: t.length, right: t.filter((x) => x && x.correct === true).length };
}

/* QUIET: no learning action for QUIET_DAYS (4) days or more. Silence, not difficulty.
   A record with no action at all is quiet. */
export function isQuiet(rec, now) {
    const last = lastActionMs(rec);
    return !last || now - last >= QUIET_DAYS * DAY;
}

/* TIME ON SCREEN (not "time spent"): the sum of sessions' activeMs, visible time on a module
   page, idle included until an idle cut-off ships. */
export function timeOnScreen(sessions) {
    return list(sessions).reduce((a, s) => a + (s && typeof s.activeMs === 'number' && s.activeMs > 0 ? s.activeMs : 0), 0);
}
