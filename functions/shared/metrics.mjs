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

/* WHAT PROGRESS SAYS WHEN ACTIVITY ISN'T RECORDED (AA-192). A student with activity details off has
   no sessions, so their saved places and finishes (module_progress) stand in as score-shaped rows:
   without them every figure would read a working student as quiet, or as one who never started.
   Empty for everyone else, whose sessions already say it. The rows carry no gameName, so they
   count toward "active" and "finished something" and never toward a module's own scores. */
export function progressAsScores(profile, progress = []) {
    if (!profile || (profile.activityOff !== true && profile.activityOffDevice !== true)) return [];
    return list(progress).filter((p) => p && (toMs(p.lastUpdated) || toMs(p.lastFinishedAt)))
        .map((p) => ({ fromProgress: true, completed: p.completed === true || p.finished === true, lastUpdated: p.lastUpdated || p.lastFinishedAt }));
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
   Today: the Challenges (finalScore at the badge), La Habana (AA-74, 2026-12-09), La selva (AA-286), El Mundial (AA-287) and El Viaje (AA-288:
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

/* ── THE HAPPY PATH (MH1, AA-138, 2026-12-19) ─────────────────────────────────────────────
   The Happy Path Map v1.0's five stages for teachers and for students, each one definition here
   (docs/data-dictionary.md §10 is the wording). functions/rollups.js finds each person's stage
   moments and calls pathPerson() and pathDays(); Insider folds the days for its range with
   pathFold(). A stage counts people who reached it AND every stage before it (a funnel: no
   stage can count more than the one before; check-invariants [path]). A person belongs to the
   range their FIRST stage falls in (a cohort), so a range's funnel follows the people who
   started in it. COUNTS ONLY: the stored document holds, per UTC day, how many people reached
   each stage and the gaps between stages, never who. */
export const PATH_WINDOW_DAYS = 14;   // a second assignment, or a second finish, within this
export const PATH_ACTIVE_DAYS = 30;   // "part of how I teach": active in the last 30 days
export const PATH_FEW = 10;           // under this, Insider says not to decide on the stage

// Each stage: id, the name on the bar, what it counts, and how its gap is measured
// (gap: from which earlier stage, or 'signUp'; unit 'days' | 'minutes').
export const TEACHER_PATH = [
    { id: 'try', name: 'Try it', counts: 'Teacher visitors who played a lesson (a teacher who went straight to a class with students counts too)' },
    { id: 'in', name: 'Get them in', counts: 'Teachers with a class that has at least one student', gap: 'try', unit: 'days' },
    { id: 'results', name: 'First results', counts: 'Teachers with at least one student result: the first finish in their class', gap: 'signUp', unit: 'days' },
    { id: 'second', name: 'Second assignment', counts: `Teachers who assigned another module within ${PATH_WINDOW_DAYS} days of their first results`, gap: 'results', unit: 'days' },
    { id: 'habit', name: 'Part of how I teach', counts: `Teachers past Second assignment who were active in the last ${PATH_ACTIVE_DAYS} days`, gap: 'second', unit: 'days' },
];
export const STUDENT_PATH = [
    { id: 'start', name: 'Get in', counts: 'Student visitors who started a lesson (a learning action, not a tap)' },
    { id: 'finish', name: 'First finish', counts: 'Starters who finished one', gap: 'start', unit: 'minutes' },
    { id: 'save', name: 'Keep my progress', counts: 'Finishers who saved (a save code or Google)', gap: 'finish', unit: 'days' },
    { id: 'back', name: 'Come back', counts: `Students with a second finish in another visit within ${PATH_WINDOW_DAYS} days of their first`, gap: 'finish', unit: 'days' },
    { id: 'own', name: 'Own my growth', counts: 'Students who started a lesson nobody assigned them', gap: 'start', unit: 'days' },
];

const pathMs = (v) => (typeof v === 'number' && v > 0 ? v : null);
const firstAfter = (list, from, to) => { const v = (list || []).filter((t) => typeof t === 'number' && t >= from && t <= to); return v.length ? Math.min(...v) : null; };

/* One TEACHER's stage moments. f: { signUpMs, previewMs (first lesson played as a teacher),
   studentMs (first student joined one of her classes; 'unknown' when one did and no date is
   kept), resultsMs (the first finish in her class), assignedMs: [ms] (each time she assigned
   something, from content_assigned), lastActiveMs }. Each stage: ms, 'unknown' or null. */
export function teacherPath(f = {}, now) {
    const into = f.studentMs || null;
    const tryIt = pathMs(f.previewMs) || (into ? 'unknown' : null);
    const results = into ? pathMs(f.resultsMs) : null;
    const second = results ? firstAfter(f.assignedMs, results, results + PATH_WINDOW_DAYS * DAY) : null;
    const habit = second && pathMs(f.lastActiveMs) && now - f.lastActiveMs <= PATH_ACTIVE_DAYS * DAY ? f.lastActiveMs : null;
    return { signUp: pathMs(f.signUpMs), try: tryIt, in: into, results, second, habit };
}

/* One STUDENT's stage moments. f: { startMs (metrics firstActionMs), finishes: [{ ms, visit }]
   (each finished play and the visit it was in), saved (a save code or Google), unassignedMs
   (the first lesson started that none of her classes assigned her, or null) }. */
export function studentPath(f = {}) {
    const start = pathMs(f.startMs);
    const fin = (f.finishes || []).filter((x) => x && pathMs(x.ms)).sort((a, b) => a.ms - b.ms);
    const finish = start && fin.length ? fin[0].ms : null;
    const back = finish ? (fin.find((x) => x.visit !== fin[0].visit && x.ms > finish && x.ms <= finish + PATH_WINDOW_DAYS * DAY) || {}).ms || null : null;
    return { start, finish, save: finish && f.saved ? 'unknown' : null, back, own: pathMs(f.unassignedMs) };
}

/* How far a person got: the number of stages reached in a row from the first (0 to 5). */
export function pathReach(stages, moments) {
    let k = 0;
    while (k < stages.length && moments[stages[k].id] != null) k++;
    return k;
}

/* The per-day record (stored as insider_summary/path): people → { 'YYYY-MM-DD': { n: [5 counts],
   a: [5 counts], g: { <stage id>: [gaps] } } }, keyed by the UTC day of each person's first
   stage (people who reached none are not counted). n: reached the stage and every one before it
   (the funnel). a: reached the stage on its own terms, whatever came before (so "Come back" is
   not hidden when few students save). A gap is between two known moments (days to one decimal,
   minutes whole), only for those in the funnel at that stage. No uid, no name. */
export function pathDays(stages, people) {
    const out = {};
    const firstOf = (m) => (typeof m[stages[0].id] === 'number' ? m[stages[0].id] : null);
    (people || []).forEach((m) => {
        const k = pathReach(stages, m);
        if (!k && !stages.some((s) => m[s.id] != null)) return;
        const anchor = firstOf(m) || pathMs(m.signUp) || stages.map((s) => m[s.id]).find((v) => typeof v === 'number');
        if (!anchor) return;
        const day = new Date(anchor).toISOString().slice(0, 10);
        const d = out[day] || (out[day] = { n: stages.map(() => 0), a: stages.map(() => 0), g: {} });
        stages.forEach((s, i) => { if (m[s.id] != null) d.a[i]++; });
        for (let i = 0; i < k; i++) {
            d.n[i]++;
            const s = stages[i];
            if (!s.gap) continue;
            const a = m[s.gap], b = m[s.id];
            if (typeof a !== 'number' || typeof b !== 'number' || b < a) continue;
            const v = s.unit === 'minutes' ? Math.round((b - a) / 60000) : Math.round((b - a) / DAY * 10) / 10;
            (d.g[s.id] || (d.g[s.id] = [])).push(v);
        }
    });
    return out;
}

/* A range's funnel from the per-day record: days from `from` to `to` (YYYY-MM-DD, inclusive; null
   for all time). -> [{ id, name, counts, n, any, pctPrev, med, unit, gapFrom, few }] */
export function pathFold(stages, days, from = null, to = null) {
    const n = stages.map(() => 0), a = stages.map(() => 0), g = {};
    Object.entries(days || {}).forEach(([day, d]) => {
        if ((from && day < from) || (to && day > to)) return;
        (d.n || []).forEach((c, i) => { if (i < n.length) n[i] += c; });
        (d.a || []).forEach((c, i) => { if (i < a.length) a[i] += c; });
        Object.entries(d.g || {}).forEach(([id, list]) => { (g[id] || (g[id] = [])).push(...list); });
    });
    const median = (l) => { if (!l || !l.length) return null; const s = [...l].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2 * 10) / 10; };
    return stages.map((s, i) => ({
        id: s.id, name: s.name, counts: s.counts, n: n[i], any: a[i],
        pctPrev: i === 0 ? null : (n[i - 1] ? Math.round(n[i] / n[i - 1] * 100) : null),
        med: median(g[s.id]), unit: s.unit || null, gapFrom: s.gap || null, few: n[i] < PATH_FEW,
    }));
}
