// GENERATED COPY of public/mission-control/derive.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.
// The shaping layer behind Mission Control: everything that turns raw Firestore documents
// into the per-student, per-module shape the page renders. Kept out of index.html and free of
// any DOM or network access so it can be exercised directly by tests/mission-control.test.mjs
// — this is where the subtle mistakes live (a 1-based index read as 0-based, a lab's
// highestUnlocked read as a step count), and none of them are visible by looking at the page.
//
// ACTIVE, FINISHED, MASTERED and TIME ON SCREEN are not defined here: they come from
// /js/metrics.js (AA-77), the one file Insider's rollup and the Friday email also use.
import { isActive, isFinished, isMastered, isQuiet, isStruggling, lastActionMs, masteryRule, timeOnScreen, QUIET_DAYS, sessionActionMs, firstTries, firstTryFigures } from './metrics.mjs';

export const DAY = 24 * 60 * 60 * 1000;

// "Active this week". Quiet's 4 days and Struggling's thresholds live in /js/metrics.js.
export const ACTIVE_WINDOW_DAYS = 7;

/* Firestore hands back a Timestamp for a serverTimestamp() field, but a document written
   moments ago and read from the local cache can still carry null there, and older rows may
   hold a plain number or an ISO string. All of them have to collapse to one comparable
   value, and an unparseable one has to become 0 rather than NaN — NaN poisons every
   Math.max() it touches, which would silently blank out "last active" for a whole roster. */
export function toMillis(v) {
    if (!v) return 0;
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
    if (v instanceof Date) return v.getTime();
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'string') { const t = Date.parse(v); return Number.isNaN(t) ? 0 : t; }
    return 0;
}

export function relativeTime(ms, now = Date.now()) {
    if (!ms) return 'never';
    const diff = now - ms;
    if (diff < 60 * 1000) return 'just now';
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))} min ago`;
    if (diff < DAY) {
        const h = Math.floor(diff / (60 * 60 * 1000));
        return h === 1 ? '1 hour ago' : `${h} hours ago`;
    }
    const days = Math.floor(diff / DAY);
    if (days === 1) return 'yesterday';
    if (days < 30) return `${days} days ago`;
    return new Date(ms).toLocaleDateString();
}

export const initialsOf = (name) =>
    (String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase();

/* A lab's module_progress holds highestUnlocked, a 0-INDEXED page number: Case 1 merely open
   is 0, one Case cleared is 1. The step number a teacher reads is therefore one higher. The
   Challenge instead stores a map of answered scenarios, where the count IS the step. Neither
   value is a step number on its own, and treating either as one shifts a whole module's
   progress bar. */
export function stepFromProgress(progressDoc) {
    if (!progressDoc) return 0;
    if (typeof progressDoc.highestUnlocked === 'number') return progressDoc.highestUnlocked + 1;
    const answered = progressDoc.answeredScenarioScores;
    if (answered && typeof answered === 'object') return Object.keys(answered).length;
    return 0;
}

/* A Challenge whose questions were all replaced (meta.challengeVersion, AA-204: Real World Ready)
   counts a record only from the current set. The old set's topics have the same names, so its half-
   finished places would otherwise read as answers to questions the student has never seen. A pass
   earned on the old set still counts: that is `completed`, never a topic count. */
const sameQuestions = (meta, doc) => !meta || !meta.challengeVersion || !!(doc && doc.challengeVersion === meta.challengeVersion);

/* A CHALLENGE PLAYED BY TOPIC (AA-176): one row per topic, in the page's order, or null for a
   module with no topics. `n` is the most any one record proves was answered: the saved place
   (module_progress) or an attempt's own per-topic counts (game_scores.categoryScores, which
   survive a restart). `steps` are the topic's 0-based step indexes, `answered` the ones the saved
   place holds. A whole finish is every topic. Nothing here changes what "finished" means. */
export function topicProgress(meta, { scores = [], progress = null, completed = false } = {}) {
    if (!meta || !Array.isArray(meta.topics)) return null;
    const saved = (progress && sameQuestions(meta, progress) && progress.answeredScenarioScores) || {};
    return meta.topics.map((t) => {
        const steps = meta.steps.map((st, i) => (st.category === t.key ? i : -1)).filter((i) => i >= 0);
        const answered = completed ? steps : steps.filter((i) => saved[i + meta.indexBase] !== undefined);
        const counted = scores.filter((s) => sameQuestions(meta, s)).map((s) => Number(s.categoryScores && s.categoryScores[t.key] && s.categoryScores[t.key].answered) || 0);
        const n = Math.min(steps.length, Math.max(answered.length, ...counted));
        return { id: t.id, name: t.name, steps, answered, n, total: steps.length, done: n >= steps.length };
    });
}
/* The same, in words: "Finished Privacy & Security · 3 of 7 in Social Intelligence". */
export function topicsLabel(topics) {
    const done = (topics || []).filter((t) => t.done).map((t) => t.name);
    const part = (topics || []).filter((t) => !t.done && t.n > 0).map((t) => `${t.n} of ${t.total} in ${t.name}`);
    return [...(done.length ? [`Finished ${done.join(', ')}`] : []), ...part].join(' · ');
}

/* Labs deliberately write no numeric score — they are not graded quizzes — so this returns
   null for them and the card shows no "best score" line rather than a misleading 0%.
   percentage is preferred over finalScore because finalScore is out of a per-module maximum
   (the Challenge's is 90), so it is not comparable across modules on its own. */
export function bestScore(scoreDocs) {
    let best = null;
    for (const s of scoreDocs) {
        if (typeof s.percentage === 'number') best = Math.max(best ?? 0, Math.round(s.percentage));
        else if (typeof s.finalScore === 'number' && s.finalScore > 0) best = Math.max(best ?? 0, Math.round(s.finalScore));
    }
    return best;
}

/* Buckets a module's scenario_attempts documents by the step they belong to.

   scenarioIndex is written 1-BASED by the Challenge and 0-BASED by every lab — see indexBase
   in module-data.js, which records it per module rather than leaving it to be guessed. Get
   this wrong and every choice in the drill-down silently shifts by one row, attributing each
   student's answer to the neighbouring question.

   A step can legitimately hold more than one attempt: the Scam Sort grades each of five
   messages under one Case, and Friday grades each of three picks, so the value is always an
   array, oldest first. */
export function attemptsByStep(meta, attemptDocs) {
    const byStep = {};
    for (const a of attemptDocs) {
        if (typeof a.scenarioIndex !== 'number') continue;
        const step = a.scenarioIndex - meta.indexBase;
        if (step < 0 || step >= meta.stepsTotal) continue;
        (byStep[step] = byStep[step] || []).push(a);
    }
    for (const k of Object.keys(byStep)) byStep[k].sort((x, y) => toMillis(x.timestamp) - toMillis(y.timestamp));
    return byStep;
}

/* QUIET AND STRUGGLING (AA-81, 2026-12-09). Two separate facts about a student, replacing
   the old silence-only status ("needs attention" at 4 days, "at risk" at 8: both measured
   silence). A student can be either, both, or neither; neither gets no label.

     quiet       metrics.js isQuiet: no learning action (a session or a saved score) for 4
                 days or more. A student with none at all is quiet, and `neverStarted`.
                 A student who has finished everything assigned is not called quiet: there
                 is nothing left for them to do, and the roster says "All done" instead.
     struggling  metrics.js isStruggling over firstTriesOf(): fewer than half right on the
                 graded first tries of their ASSIGNED work, after at least 3.

   `record` is the learner record ({ sessions, scores }); it defaults to the one
   studentFromRaw keeps (s.raw). */
export function studentFlags(s, { record = learnerRecord(s), itemFor = null } = {}, now = Date.now()) {
    // AA-192: with activity tracking off there is no record to call quiet or struggling, so neither
    // is ever said, and nor is "hasn't started".
    if (s.activityOff) return { quiet: false, neverStarted: false, struggling: false, firstTries: { right: 0, of: 0 } };
    const tries = firstTriesOf(s, itemFor);
    const right = tries.filter((t) => t.correct).length;
    return {
        quiet: !s.allDone && isQuiet(record, now),
        neverStarted: !lastActionMs(record),
        struggling: isStruggling(tries),
        firstTries: { right, of: tries.length },
    };
}

/* One entry per graded item on the student's assigned work, its FIRST try: { id, correct }.
   The same first-try rules the Reports use:
     labs and Challenges   firstPass() per step (and per lab version), right when every graded
                           choice of that pass is the best answer (score 3), as drillLesson
                           counts "first try";
     Español stories       the earliest answer at each Puerta (category 'gate' events, else the
                           session summary's gates), right when its score is above 0, as
                           espanol-report.js studentStory reads them;
     simulations           the first prediction reveal at each step, right when it matched, as
                           drillSim counts them.
   Anything answered in Present mode (meta.mode 'class') is the class's answer, not the
   student's, and is skipped. `itemFor(id)` is itemFromRegistry's shape; without it only the
   step-tracked modules (s.modules) are read. */
export function firstTriesOf(s, itemFor = null) {
    const out = [];
    for (const m of Object.values((s && s.modules) || {})) {
        const meta = m && m.meta;
        if (!meta || !Array.isArray(meta.steps)) continue;
        const choices = choicesFor(s, meta).filter((c) => !c.classMode);
        const keys = new Set(choices.map((c) => `${c.version || ''}|${c.step}`));
        for (const k of keys) {
            const [v, step] = k.split('|');
            const pass = firstPass(choices.filter((c) => String(c.version || '') === v), Number(step)).filter((c) => typeof c.score === 'number');
            if (pass.length) out.push({ id: `${meta.id}:${k}`, correct: pass.every((c) => c.score >= 3) });
        }
    }
    if (!itemFor) return out;
    const mine = (s && s.mine) || {};
    const events = Array.isArray(s.events) ? s.events.filter((e) => e && !(e.meta && e.meta.mode === 'class')).slice().sort((a, b) => evMs(a) - evMs(b)) : null;
    const sessions = (s.raw && s.raw.sessions) || [];
    for (const id of [...(mine.modules || []), ...(mine.sims || [])]) {
        const it = itemFor(id);
        if (!it) continue;
        if (it.kind === 'story') {
            const gates = new Map();
            for (const e of events || []) {
                if (e.module !== id || e.event !== 'choice' || !e.meta || e.meta.category !== 'gate') continue;
                const n = Number(e.meta.scenarioIndex);
                if (!gates.has(n)) gates.set(n, Number(e.meta.score) > 0);
            }
            for (const x of sessions.filter((x) => x && x.module === id && x.summary && x.summary.gates && x.summary.mode !== 'class')) {
                for (const [n, v] of Object.entries(x.summary.gates)) if (v != null && !gates.has(Number(n))) gates.set(Number(n), Number(v) > 0);
            }
            for (const [n, ok] of gates) out.push({ id: `${id}:${n}`, correct: ok });
        } else if (it.type === 'sim' && events) {
            const seen = new Set();
            for (const e of events) {
                if (!(e.module === id || (it.stream && e.stream === it.stream))) continue;
                if (e.event !== `${it.eventPrefix}_reveal` || !e.meta || e.meta.step == null || seen.has(e.meta.step)) continue;
                seen.add(e.meta.step);
                out.push({ id: `${id}:${e.meta.step}`, correct: !!e.meta.matched });
            }
        }
    }
    return out;
}

/* ACTIVITY DETAILS ARE OFF (AA-192, PO1). A student whose activity isn't recorded: switched off for
   the account by an admin (activityOff), or on a browser they use (activityOffDevice). A teacher
   sees this note and nothing about who asked, why, or which of the two it is. Such a student keeps
   the finishes that live in game_scores and module_progress. Where those say nothing about an item,
   we don't know (itemStatus `unknown`), and no view may read that as "Not started". */
export const ACTIVITY_OFF = {
    label: 'Activity details are off',
    explain: 'We don\'t record this student\'s answers, time or visits. Finished work still shows.',
    unknown: 'No details',
};
export const isActivityOff = (row) => !!row && (row.activityOff === true || row.activityOffDevice === true);

/* The labels, the one-line explanations and the detail line, as a teacher reads them.
   The code calls the second flag `struggling` (metrics.js isStruggling); its label is
   "Needs support" (William, AA-81).
   Every surface (roster, student panel, Overview, the Showcase's Home, the Friday email)
   takes its words from here. */
export const FLAG_WORDS = {
    quiet: { label: 'Quiet', explain: `Hasn't done any work here in ${QUIET_DAYS} days or more.` },
    struggling: { label: 'Needs support', explain: 'Got fewer than half right on the first try, out of 3 or more.' },
};
export function flagLabels(s) {
    return ['quiet', 'struggling'].filter((k) => s && s[k]).map((k) => FLAG_WORDS[k].label);
}
/* How many in a list are quiet and how many struggling (a student who is both counts in
   both). Mission Control's counts and the Friday email's come from this one function. */
export function flagCounts(students = []) {
    return {
        quiet: students.filter((s) => s.quiet).length,
        struggling: students.filter((s) => s.struggling).length,
    };
}

/* Turns one student's raw documents into the per-module shape every view renders.

   Three sources overlap deliberately, because each holds something the others do not:
     sessions        — the only source of activeMs, and the most accurate maxStep
     module_progress — written every time a Case is cleared, so it survives when sessions
                       cannot be read, and is the ONLY in-progress signal a lab produces
     game_scores     — the completion flag, and the only numeric score
   Progress therefore takes the HIGHEST step any of them can prove rather than the first one
   found: a teacher reading a lower number than the student's real position would chase
   someone who is not actually behind. */
export function buildStudent({ row, assigned, moduleData, scores = [], attempts = [], progress = {}, sessions = [], gameSessions = [] }, now = Date.now()) {
    const name = row.displayName || 'Agent Learner';
    const modules = {};
    let lastActive = 0;

    for (const id of assigned) {
        const meta = moduleData[id];
        if (!meta) continue;

        const mScores = scores.filter((s) => meta.gameNames.includes(s.gameName));
        const mSessions = sessions.filter((s) => s.module === meta.slug);
        const mProgress = progress[meta.slug] || null;

        const completed = isFinished(mScores);
        const activeMs = timeOnScreen(mSessions);

        const seen = Math.max(
            0,
            ...mSessions.map((s) => sessionActionMs(s)),   // lastActionAt under the contract (AA-80)
            ...mScores.map((s) => toMillis(s.lastUpdated)),
            toMillis(mProgress && mProgress.lastUpdated),
        );
        if (seen > lastActive) lastActive = seen;

        let maxStep = Math.max(0, ...mSessions.map((s) => Number(s.maxStep) || 0), sameQuestions(meta, mProgress) ? stepFromProgress(mProgress) : 0);
        if (completed) maxStep = meta.stepsTotal;
        maxStep = Math.min(maxStep, meta.stepsTotal);

        modules[id] = {
            id,
            meta,
            completed,
            maxStep,
            activeMs,
            lastSeen: seen,
            score: bestScore(mScores),
            topics: topicProgress(meta, { scores: mScores, progress: mProgress, completed }),
            attempts: attemptsByStep(meta, attempts.filter((a) => meta.gameNames.includes(a.gameName))),
            pct: meta.stepsTotal ? Math.round((maxStep / meta.stepsTotal) * 100) : 0,
            // How many separate visits this student made. "Opened it three times and never
            // got past Case 4" is a different problem from "opened it once and stopped", and
            // only the visit count can tell them apart. One telemetry session is one visit.
            opens: mSessions.length,
            // Kept so per-step timing can be derived (see perStepTiming): a step's elapsed
            // time is only defensible inside a single visit, so the visit windows are needed
            // alongside the attempt timestamps.
            sessions: mSessions,
        };
    }

    // The four standalone games aren't assigned modules, but a student who is actively
    // playing one is exactly as "active" as one working through a lab — lastActive (and the
    // status derived from it) must not ignore them just because they never entered the loop
    // above. playedAt is the field every game's telemetry write actually carries (see the
    // create rule in firestore.rules and each game's setDoc call).
    const gamesLastActive = Math.max(0, ...gameSessions.map((s) => toMillis(s.playedAt)));
    if (gamesLastActive > lastActive) lastActive = gamesLastActive;

    const ids = assigned.filter((id) => modules[id]);
    const started = ids.some((id) => modules[id].maxStep > 0) || gameSessions.length > 0;
    const allDone = ids.length > 0 && ids.every((id) => modules[id].completed);

    /* Overall completion is the MEAN of each assigned module's own percentage, not the share
       of all steps done. The two are very different here: the Challenge is 30 scenarios and a
       lab is 6 or 7 Cases, so pooling steps lets the Challenge account for four fifths of the
       figure. A student half way through a lab and yet to open the Challenge would read as 7%
       — which a teacher scanning a roster would fairly take to mean "has done almost
       nothing". Weighting each assigned module equally answers the question actually being
       asked: how much of what I set has this student got through. */
    const overall = ids.length
        ? Math.round(ids.reduce((n, id) => n + modules[id].pct, 0) / ids.length)
        : 0;

    const student = {
        uid: row.uid,
        name,
        initials: initialsOf(name),
        modules,
        lastActive,
        activeMs: ids.reduce((n, id) => n + modules[id].activeMs, 0),
        completedCount: ids.filter((id) => modules[id].completed).length,
        pct: overall,
        allDone,
        started,
        activityOff: isActivityOff(row),
    };
    // Quiet and Struggling from what buildStudent holds; studentFromRaw recomputes them with
    // the stories and simulations too.
    return Object.assign(student, studentFlags(student, { record: { sessions, scores } }, now));
}

/* Class average. Labs write no numeric score at all, so in practice this is the Challenge
   average. It is expressed as a percentage because finalScore is out of a per-module maximum,
   and averaging raw points across modules with different maxima would not mean anything. */
export function classAverage(students, assigned) {
    const values = [];
    for (const s of students) {
        for (const id of assigned) {
            const m = s.modules[id];
            if (m && typeof m.score === 'number') values.push(m.score);
        }
    }
    if (!values.length) return null;
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

/* Active this week (metrics.js isActive): a learning action in the last 7 days, read from the
   student's own sessions and scores (studentFromRaw keeps them in s.raw). */
export const learnerRecord = (s) => ({
    sessions: (s && s.raw && s.raw.sessions) || [],
    // AA-192: with activity off, saved progress is the only sign a student worked this week.
    scores: ((s && s.raw && s.raw.scores) || []).concat(s && s.activityOff ? Object.values((s.raw && s.raw.progress) || {}).map((p) => ({ lastUpdated: p && p.lastUpdated })) : []),
});
export function countActiveThisWeek(students, now = Date.now()) {
    return students.filter((s) => isActive(learnerRecord(s), now, ACTIVE_WINDOW_DAYS)).length;
}
/* The Overview's "Active this week" tile and agTeacher.activeThisWeek() (AA-75): the same
   count the Friday email sends, so the tile and the email cannot disagree. */
export function activeThisWeek(students, now = Date.now()) {
    return { n: students.length, active: countActiveThisWeek(students, now) };
}

/* The four standalone games (Read the Signal, Before You Send, The Rumor Mill, Money
   Moves) are guest-first and randomized-bank — no fixed Case sequence, so they were never
   folded into MODULE_DATA/MODULE_REGISTRY's step-by-step review model (that would mean a
   "step 3 of 10" that names a different scenario every time a student replays). They get
   their own lightweight summary instead: best score and last-played per game, sourced
   directly from the game_sessions collection rather than assigned/completed/stepped like
   a GoodBlock or Challenge. */
export const GAME_REGISTRY = {
    'read-the-signal':  { name: 'Read the Signal', icon: '📡', url: '/educational-games/read-the-signal/' },
    'before-you-send':  { name: 'Before You Send', icon: '✉️', url: '/educational-games/before-you-send/' },
    'the-rumor-mill':   { name: 'The Rumor Mill', icon: '🌀', url: '/educational-games/the-rumor-mill/' },
    'money-moves':      { name: 'Money Moves', icon: '💸', url: '/educational-games/money-moves/' },
    // Off the core funnel (its own telemetry stream) but assignable like the others. Its
    // summary uses the same scenariosPlayed/correct/categories shape — messages answered and
    // Real or Bait answers, and bait seen/spotted per scam technique — plus a `ttb` block read below.
    'take-the-bait':    { name: 'Take the Bait', icon: '🎣', url: '/educational-games/takethebait/', scoreLabel: 'Real or Bait', categoryNoun: 'technique', noDeeperLink: true },
    // ¿Ser o estar? (AA-66): an Español práctica on the 'espanol' stream. Its summary carries
    // scenariosPlayed/correct (rounds and matches) plus a `soe` block read below.
    'ser-o-estar':      { name: '¿Ser o estar?', icon: '🁫', url: '/espanol/ser-o-estar/', scoreLabel: 'matches', soe: true },
};
export const SOE_GAME_NAME = '¿Ser o estar?';

/* Pull the four standalone games out of a student's telemetry session documents.
 *
 * A game's session doc is an ordinary telemetry session — uid, module, startedAt,
 * activeMs, completed — plus a `summary` map the game attaches on complete()
 * (Telemetry.summary(); see public/js/telemetry.js). The summary is where the numbers a
 * teacher actually wants live: scenariosPlayed, correct, the per-category breakdown, and
 * whether the student clicked through to the recommended lesson. It rides on the session
 * document rather than in the event stream because a teacher can read their own students'
 * sessions (firestore.rules 10b) and cannot read events at all (rule 11).
 *
 * Flattened here into the shape summarizeGameSessions() already consumed, so everything
 * downstream — and the roster UI — is unchanged by where the data came from. A session
 * for a module that is not one of the four games, or one with no summary yet (a round
 * still in progress), is skipped rather than counted as a play. */
export function gameSessionsFromTelemetry(sessions = []) {
    const out = [];
    for (const s of sessions) {
        if (!s || !GAME_REGISTRY[s.module]) continue;
        const summary = s.summary || {};
        if (!summary || typeof summary !== 'object' || summary.scenariosPlayed == null) continue;
        out.push({
            id: s.sessionId || null,
            game: s.module,
            // A game's round is over the moment the end screen renders, so lastSeenAt is the
            // closest thing to the old playedAt; startedAt covers a doc flushed before the
            // first heartbeat.
            playedAt: s.lastSeenAt || s.startedAt || null,
            scenariosPlayed: summary.scenariosPlayed,
            correct: summary.correct,
            categories: summary.categories || null,
            clickedDeeperLink: summary.clickedDeeperLink === true,
            ttb: summary.ttb && typeof summary.ttb === 'object' ? summary.ttb : null,
            soe: soeBlock(summary.soe),
        });
    }
    return out;
}

/* ¿SER O ESTAR? (AA-66). One finished game is { items, picks, matched, pairsShown, pairsBoth,
   classMode }: item ids in play order, 'es' / 'esta' per round, 1 / 0 per round, the pair
   ids it dealt and the ones whose BOTH halves matched. It rides on the session summary (like
   every game) AND on a game_scores record the page writes for a student in a class, so a
   teacher sees it even where sessions cannot be read. Nothing typed, no names. */
function soeBlock(x) {
    if (!x || typeof x !== 'object' || !Array.isArray(x.items)) return null;
    const arr = (v) => (Array.isArray(v) ? v : []);
    return {
        items: arr(x.items).map(String), picks: arr(x.picks).map(String), matched: arr(x.matched).map((m) => (m ? 1 : 0)),
        pairsShown: arr(x.pairsShown).map(String), pairsBoth: arr(x.pairsBoth).map(String), classMode: x.classMode === true,
    };
}
// game_scores records the session list does not already hold (matched by session id).
export function soeSessionsFromScores(scores = [], known = []) {
    const ids = new Set(known.filter((g) => g && g.game === 'ser-o-estar' && g.id).map((g) => g.id));
    const out = [];
    for (const r of scores) {
        if (!r || r.gameName !== SOE_GAME_NAME) continue;
        const soe = soeBlock(r);
        if (!soe || (r.sessionId && ids.has(r.sessionId))) continue;
        out.push({
            id: r.sessionId || r.id || null, game: 'ser-o-estar', playedAt: r.lastUpdated || null,
            scenariosPlayed: Number(r.maxScore) || soe.items.length, correct: Number(r.score) || soe.matched.reduce((a, b) => a + b, 0),
            categories: null, clickedDeeperLink: false, ttb: null, soe,
        });
    }
    return out;
}

/* A single session's categories map comes back from Firestore as either `categories` or
   `categoryStats` depending on which game wrote it (both games in production write
   `categories`, but this stays tolerant of either key so an older/renamed field never
   silently drops a session's breakdown). Shape is always { [name]: { played, correct } }. */
function categoriesOf(session) {
    return session.categories || session.categoryStats || null;
}

/* Merges one session's category map into a running per-game total, summing played/correct
   per category name across every session of that game this student has. */
function mergeCategories(total, cats) {
    if (!cats) return total;
    for (const [name, stat] of Object.entries(cats)) {
        if (!stat || typeof stat.played !== 'number') continue;
        const t = total[name] || { played: 0, correct: 0 };
        t.played += stat.played;
        t.correct += (typeof stat.correct === 'number') ? stat.correct : 0;
        total[name] = t;
    }
    return total;
}

/* Picks the strongest/weakest category by accuracy across ALL of a student's sessions of one
   game, considering only categories actually played (played > 0) — an unplayed category is
   not "weak", it just never came up. Ties break toward whichever was played more, since a
   50%-of-2 and a 50%-of-20 are not equally informative about where the student stands. */
function strongestAndWeakest(categoryTotals) {
    const withAccuracy = Object.entries(categoryTotals)
        .filter(([, s]) => s.played > 0)
        .map(([name, s]) => ({ name, played: s.played, correct: s.correct, accuracy: Math.round((s.correct / s.played) * 100) }));
    if (!withAccuracy.length) return { strongest: null, weakest: null };
    const byAccDesc = [...withAccuracy].sort((a, b) => b.accuracy - a.accuracy || b.played - a.played);
    const byAccAsc = [...withAccuracy].sort((a, b) => a.accuracy - b.accuracy || b.played - a.played);
    return { strongest: byAccDesc[0], weakest: byAccAsc[0] };
}

/* One row per game this student has ever played, best-scoring session first read off
   correct/scenariosPlayed (every game's schema carries both), most-recently-played last
   read off playedAt. A game never played is simply absent — there is no "not started"
   state to show for something with no assignment to be behind on.

   Beyond the existing aggregate fields (plays/bestPct/lastPlayed), each row now also carries:
     categoryTotals    — summed played/correct per category across every session of this game
     strongestCategory — { name, accuracy, played } by accuracy, ties broken by more played
     weakestCategory   — same, lowest accuracy first
     deeperLinkClicks  — count of sessions where the student clicked through to the
                         recommended lesson after finishing
     sessions          — the raw per-session list (id, pct, timestamp, this session's own
                         category breakdown, clickedDeeperLink), newest first, so the UI can
                         render an actual drill-down instead of only the aggregate. */
export function summarizeGameSessions(sessions) {
    const byGame = {};
    for (const s of sessions) {
        const meta = GAME_REGISTRY[s.game];
        if (!meta) continue;
        const pct = (typeof s.scenariosPlayed === 'number' && s.scenariosPlayed > 0 && typeof s.correct === 'number')
            ? Math.round((s.correct / s.scenariosPlayed) * 100)
            : null;
        const playedAtMs = toMillis(s.playedAt);
        const cats = categoriesOf(s);
        const g = byGame[s.game] || {
            id: s.game, meta, plays: 0, bestPct: null, lastPlayed: 0,
            categoryTotals: {}, deeperLinkClicks: 0, sessions: [],
        };
        // Take the Bait: one session per level played. Levels won is a set (replaying a
        // won level does not count twice); lures are summed; techniques taken are a union.
        if (s.ttb) {
            const t = g.ttb || (g.ttb = { levelsWon: [], luresSeen: 0, luresDodged: 0, baitTechniques: [] });
            if (s.ttb.won && typeof s.ttb.level === 'number' && !t.levelsWon.includes(s.ttb.level)) t.levelsWon.push(s.ttb.level);
            t.luresSeen += Number(s.ttb.luresSeen) || 0;
            t.luresDodged += Number(s.ttb.luresDodged) || 0;
            for (const k of (Array.isArray(s.ttb.baitTechniques) ? s.ttb.baitTechniques : [])) if (!t.baitTechniques.includes(k)) t.baitTechniques.push(k);
            t.levelsWon.sort((a, b) => a - b);
        }
        // ¿Ser o estar?: best matches out of the rounds, and best "Both meanings" (pairs where
        // both halves matched in one game).
        if (s.soe) {
            const t = g.soe || (g.soe = { bestMatches: null, rounds: 0, bothBest: 0, bothOf: 0, classPlays: 0 });
            const m = s.soe.matched.reduce((a, b) => a + b, 0);
            if (t.bestMatches == null || m > t.bestMatches) { t.bestMatches = m; t.rounds = s.soe.items.length; }
            if (s.soe.pairsBoth.length > t.bothBest || (s.soe.pairsBoth.length === t.bothBest && s.soe.pairsShown.length > t.bothOf)) {
                t.bothBest = s.soe.pairsBoth.length; t.bothOf = s.soe.pairsShown.length;
            }
            if (s.soe.classMode) t.classPlays += 1;
        }
        g.plays += 1;
        if (pct != null) g.bestPct = g.bestPct == null ? pct : Math.max(g.bestPct, pct);
        if (playedAtMs > g.lastPlayed) g.lastPlayed = playedAtMs;
        mergeCategories(g.categoryTotals, cats);
        if (s.clickedDeeperLink === true) g.deeperLinkClicks += 1;
        g.sessions.push({
            id: s.id || null,
            pct,
            playedAt: playedAtMs,
            categories: cats || null,
            clickedDeeperLink: s.clickedDeeperLink === true,
            ttb: s.ttb || null,
            soe: s.soe || null,
        });
        byGame[s.game] = g;
    }
    return Object.values(byGame)
        .map((g) => {
            const { strongest, weakest } = strongestAndWeakest(g.categoryTotals);
            return {
                ...g,
                strongestCategory: strongest,
                weakestCategory: weakest,
                sessions: g.sessions.sort((a, b) => b.playedAt - a.playedAt),
            };
        })
        .sort((a, b) => b.lastPlayed - a.lastPlayed);
}

/* Turns a stored choiceIndex back into the words the student saw. The text always comes from
   module-data.js — generated from the Challenge's own SCENARIO_DATA and each lab's
   CASE_CHOICES — never from a copy kept in the dashboard, so a reworded option cannot leave a
   teacher confidently reading a sentence nobody was ever shown. An index outside the option
   list (an attempt written by an older build of a module) is said plainly, not guessed at. */
export function choiceTextFor(step, attempt) {
    const options = step && step.choices;
    const idx = attempt && attempt.choiceIndex;
    if (options && typeof idx === 'number' && options[idx]) return options[idx].text;
    if (typeof idx === 'number') return `Option ${idx + 1} — no longer in this module`;
    return 'No choice recorded';
}

/* ═════════════════════════════════════════════════════════════════════════════
   THE ASSIGNMENT CATALOG — what a teacher can put on the roster.

   Sourced entirely from /data/modules-registry.json. Nothing here enumerates
   modules: adding a GoodBlock, Challenge or game to the registry makes it
   appear in the picker with no change to this file or to index.html. That is
   the point — the dashboard's old picker held its own MODULE_REGISTRY copy, so
   every new GoodBlock needed a code edit in a second place to become
   assignable.
   ═════════════════════════════════════════════════════════════════════════════ */

/* Class-time estimates. A teacher assigning work is budgeting minutes of a period, not
   counting rows, so the save bar totals time. The registry carries durationMinutes for
   Challenges and labs and these are only the fallback when it does not; games never carry
   one, so GAME_MINUTES is always what they cost. Games really are about a third of a lab —
   one randomized round, no Case sequence — and averaging the two together would make "about
   88 minutes" wrong in the direction that matters (a teacher planning a 50-minute period). */
export const MODULE_MINUTES = 20;
export const GAME_MINUTES = 8;
// A simulation's own durationMinutes is preferred (the registry carries one for each); this is
// only the fallback.
export const SIM_MINUTES = 15;

// Display names for the registry's pack slugs. The registry stores the slug and nothing
// else, so the human name has to live somewhere; an unknown slug falls back to a
// title-cased version of itself rather than being dropped, so a NEW Lab Pack appears in the
// picker (as "Some New Pack") the moment its modules are registered, without a code change
// here. Adding it to this map only improves the label.
export const PACK_NAMES = {
    'digital-decisions': 'Digital Decisions',
    'real-world-ready': 'Real World Ready',
    'room-to-think': 'Room to Think',
    'ai-decisions': 'AI Decisions',
};
export const UNPACKED_LABEL = 'Standalone';

export function packLabel(slug) {
    if (!slug) return UNPACKED_LABEL;
    return PACK_NAMES[slug] || String(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/* A game's pack is not on its registry entry — games are pack-less by design, since a guest
   can play one without ever meeting a Lab Pack. What a game DOES carry is
   defaultDestination, the lab it routes a weak player into, so the pack a game belongs to
   for a teacher's purposes is the pack of that lab. Resolved by looking the destination up
   in the registry rather than parsing the URL, so a lab that moves house keeps its game
   grouped with it. */
export function packForGame(entry, allModules) {
    if (entry.pack) return entry.pack;
    const dest = (allModules || []).find((m) => m.url && m.url === entry.defaultDestination);
    return (dest && dest.pack) || null;
}

/* Every lab in the registry that claims one of this game's own skill codes — i.e. every
   place the shared resolver in /js/skill-routing.js could actually send a student who
   played it. Rendered as "routes to Privacy & Security or Social Intelligence", which is
   the honest answer: a game has several categories and routes per-category, so naming only
   its defaultDestination would understate where it leads.

   Derived from skillTags and the registry, never hardcoded. Alias tags are skipped so a
   code and its alias do not double-count the same skill. */
export function routingTargetsFor(entry, allModules, { normalize: norm = defaultNormalize } = {}) {
    const codes = new Set(
        (entry.skillTags || [])
            .filter((t) => t && t.framework === 'internal' && !t.alias_of)
            .map((t) => norm(t.code)),
    );
    if (!codes.size) return [];
    const names = [];
    for (const m of allModules || []) {
        if (m.type !== 'lab' || !m.url) continue;
        const mine = (m.skillTags || [])
            .filter((t) => t && t.framework === 'internal')
            .some((t) => codes.has(norm(t.code)));
        if (mine && !names.includes(m.name)) names.push(m.name);
    }
    return names;
}

// Same normalization the resolver uses, duplicated only so this module keeps its no-imports
// property (derive.js is loaded by tests directly and by the page as a module). Callers that
// already have the resolver's own normalize can pass it in.
function defaultNormalize(s) {
    return String(s == null ? '' : s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function formatList(names) {
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} or ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/* Turns the flat registry into the two grouped lists the Assign page renders.

   `retired` entries are excluded: Jolene's Lemonade is still in the registry so old
   telemetry can be attributed to a name, and putting it back in front of a teacher as
   assignable work would be a bug, not a feature.

   Challenges sit inside their own pack alongside its GoodBlocks and are marked
   isCapstone — a Challenge is the thing you assign AFTER the labs, and pulling them into a
   separate "Challenges" group would hide that relationship. `trackable` says whether
   Mission Control can show step-by-step progress for it (see module-data.js, whose
   generator covers the Digital Decisions lab only today); the picker still offers the rest,
   because a teacher assigning them is legitimate and the roster says plainly what it cannot
   yet show. */
/* A sim on a shelf is its own kind everywhere: Skills Labs (AA-166), Your Move (AA-262), Jodi's Schoolhouse (AA-237: a core
   subject, whose own `subject` is the word it is labelled with). */
export const SHELF_KIND = { 'skills-labs': 'skill-lab', 'your-move': 'your-move', schoolhouse: 'core' };

export function buildCatalog(registryModules = [], { preview = false } = {}) {
    // `hidden` is dropped alongside `retired`, and for the same reason the dashboard drops
    // games: a module a teacher must not be able to assign has no row on the Assign page.
    // Pattern Lab is the one today — free CogAT-style practice published for parents
    // arriving from search, with no classroom use and no GoodBlock it routes into. See the
    // `hidden` contract in public/data/modules-registry.json.
    // `preview` (site-config.js previewFor, AA-255): a tester also gets a finished lesson that is not out yet, to assign it.
    const live = registryModules.filter((m) => m && m.id && !m.retired && (!m.hidden || (preview && (m.type === 'sim' || m.type === 'story'))));
    const packOrder = [];
    const byPack = new Map();

    const push = (slug, item) => {
        const key = slug || '';
        if (!byPack.has(key)) { byPack.set(key, []); packOrder.push(key); }
        byPack.get(key).push(item);
    };

    for (const m of live) {
        if (m.type !== 'lab' && m.type !== 'challenge') continue;
        push(m.pack, {
            id: m.id,
            name: m.name,
            type: m.type,
            url: m.url || null,
            blurb: m.blurb || (m.type === 'challenge' ? 'Capstone — pulls from the whole pack' : ''),
            minutes: Number(m.durationMinutes) > 0 ? Number(m.durationMinutes) : MODULE_MINUTES,
            ...(m.type === 'challenge' && m.minutes ? { minutesText: m.minutes } : {}),   // "About 10 min a topic"
            isCapstone: m.type === 'challenge',
        });
    }

    const gamePackOrder = [];
    const gamesByPack = new Map();
    for (const m of live) {
        if (m.type !== 'game') continue;
        const slug = packForGame(m, live) || '';
        if (!gamesByPack.has(slug)) { gamesByPack.set(slug, []); gamePackOrder.push(slug); }
        gamesByPack.get(slug).push({
            id: m.id,
            name: m.name,
            type: 'game',
            url: m.url || null,
            minutes: GAME_MINUTES,
            routesTo: routingTargetsFor(m, live),
        });
    }

    // Simulations (registry type 'sim', 2026-11-25). One group, after the games: a simulation
    // belongs to no Lab Pack and routes nowhere. Carries its stream, event prefix and
    // stepsTotal, because Mission Control reads a simulation's progress from its own
    // telemetry stream rather than from the core modules.
    // A sim on the shelf 'skills-labs' (AA-166) is the same thing with its own group and label.
    const allSims = live.filter((m) => m.type === 'sim').map((m) => ({
        id: m.id,
        name: m.name,
        type: 'sim',
        ...(SHELF_KIND[m.shelf] ? { kind: SHELF_KIND[m.shelf] } : {}),
        ...(m.shelf === 'schoolhouse' ? { subject: m.subject } : {}),
        url: m.url || null,
        minutes: Number(m.durationMinutes) > 0 ? Number(m.durationMinutes) : SIM_MINUTES,
        stream: m.stream || null,
        eventPrefix: m.eventPrefix || null,
        ...(m.simulationId ? { simulationId: m.simulationId } : {}),   // its row in simulations.json, where the names of its parts are
        stepsTotal: Number(m.stepsTotal) || 0,
    }));
    const sims = allSims.filter((m) => !m.kind);
    const skillLabs = allSims.filter((m) => m.kind === 'skill-lab');
    const yourMove = allSims.filter((m) => m.kind === 'your-move');
    const core = allSims.filter((m) => m.kind === 'core');
    // Español stories (registry type 'story', 2026-11-27). Tracked and assigned exactly like a
    // simulation (assignedSims, the sim drill-down, progress from their sessions), so they ride
    // as type 'sim' with kind 'story'. Both stories share the 'espanol' stream, so stream is
    // null here: a story's sessions and events are matched by its module id alone.
    const stories = live.filter((m) => m.type === 'story').map((m) => ({
        id: m.id,
        name: m.name,
        type: 'sim',
        kind: 'story',
        ...(m.course ? { course: true, minutesText: m.minutes } : {}),   // a course has its own report (AA-268)
        url: m.url || null,
        minutes: Number(m.durationMinutes) > 0 ? Number(m.durationMinutes) : SIM_MINUTES,
        stream: null,
        eventPrefix: null,
        stepsTotal: Number(m.stepsTotal) || 0,
    }));
    // Watch + Answer videos (registry type 'video', AA-129). Assigned like a simulation (they
    // ride in assignedSims), but finished-ness comes from the student's own
    // module_progress/{id} (watched + every stop answered, or 95% for Just watch), so they ride
    // as type 'sim' with kind 'video'. Their stream 'video' is shared by every episode, so
    // stream is null here: sessions are matched by module id alone.
    const videos = live.filter((m) => m.type === 'video').map((m) => ({
        id: m.id,
        name: m.name,
        type: 'sim',
        kind: 'video',
        url: m.url || null,
        minutes: Number(m.durationMinutes) > 0 ? Number(m.durationMinutes) : SIM_MINUTES,
        stream: null,
        eventPrefix: null,
        stepsTotal: Number(m.stepsTotal) || 0,
        series: m.series || null,
    }));

    return {
        // A capstone always renders last within its pack, whatever order the registry
        // happens to list it in — the registry orders rwr-challenge before the Room to
        // Think labs, and a Challenge floating above the lessons it tests reads as an error.
        packs: packOrder.map((slug) => ({
            slug: slug || null,
            name: packLabel(slug),
            items: byPack.get(slug).slice().sort((a, b) => (a.isCapstone ? 1 : 0) - (b.isCapstone ? 1 : 0)),
        })),
        gamePacks: gamePackOrder.map((slug) => ({
            slug: slug || null,
            name: slug ? `${packLabel(slug)} games` : 'Other games',
            items: gamesByPack.get(slug),
        })),
        simPacks: [
            ...(core.length ? [{ slug: 'schoolhouse', name: "Jodi's Schoolhouse", items: core }] : []),
            ...(skillLabs.length ? [{ slug: 'skills-labs', name: 'Skills Labs', items: skillLabs }] : []),
            ...(yourMove.length ? [{ slug: 'your-move', name: 'Your Move', items: yourMove }] : []),
            ...(sims.length ? [{ slug: 'simulations', name: 'Simulations', items: sims }] : []),
            ...(stories.length ? [{ slug: 'espanol', name: 'Español stories', items: stories }] : []),
            ...(videos.length ? [{ slug: 'videos', name: 'Videos', items: videos }] : []),
        ],
        moduleIds: live.filter((m) => m.type === 'lab' || m.type === 'challenge').map((m) => m.id),
        gameIds: live.filter((m) => m.type === 'game').map((m) => m.id),
        simIds: [...allSims, ...stories, ...videos].map((m) => m.id),
        byId: new Map(live.map((m) => [m.id, m])),
    };
}

/* The live count on the save bar. Modules and games are counted separately and the minutes
   are the sum of each item's own estimate, so a 30-minute Challenge is not billed as a
   20-minute lab. */
export function assignmentSummary({ modules = [], games = [], sims = [], catalog }) {
    const flat = new Map();
    for (const p of catalog.packs) for (const it of p.items) flat.set(it.id, it);
    for (const p of catalog.gamePacks) for (const it of p.items) flat.set(it.id, it);
    for (const p of (catalog.simPacks || [])) for (const it of p.items) flat.set(it.id, it);

    const picked = [...modules, ...games, ...sims].map((id) => flat.get(id)).filter(Boolean);
    const mods = picked.filter((it) => it.type !== 'game' && it.type !== 'sim');
    const gms = picked.filter((it) => it.type === 'game');
    const sms = picked.filter((it) => it.type === 'sim' && !it.kind);
    const sls = picked.filter((it) => it.type === 'sim' && it.kind === 'skill-lab');
    const yms = picked.filter((it) => it.type === 'sim' && it.kind === 'your-move');
    const cos = picked.filter((it) => it.type === 'sim' && it.kind === 'core');
    const sts = picked.filter((it) => it.type === 'sim' && it.kind === 'story');
    const vds = picked.filter((it) => it.type === 'sim' && it.kind === 'video');
    const minutes = picked.reduce((n, it) => n + it.minutes, 0);

    const parts = [];
    if (mods.length) parts.push(`${mods.length} module${mods.length === 1 ? '' : 's'}`);
    if (gms.length) parts.push(`${gms.length} game${gms.length === 1 ? '' : 's'}`);
    if (sms.length) parts.push(`${sms.length} simulation${sms.length === 1 ? '' : 's'}`);
    if (sls.length) parts.push(`${sls.length} Skills Lab${sls.length === 1 ? '' : 's'}`);
    if (yms.length) parts.push('Your Move');
    parts.push(...cos.map((it) => it.name));
    if (sts.length) parts.push(`${sts.length} Español stor${sts.length === 1 ? 'y' : 'ies'}`);
    if (vds.length) parts.push(`${vds.length} video${vds.length === 1 ? '' : 's'}`);
    return {
        moduleCount: mods.length,
        gameCount: gms.length,
        simCount: sms.length,
        storyCount: sts.length,
        videoCount: vds.length,
        minutes,
        label: parts.length
            ? `${parts.join(' + ')} assigned · about ${minutes} minute${minutes === 1 ? '' : 's'} of class time`
            : 'Nothing assigned yet',
    };
}

/* ═════════════════════════════════════════════════════════════════════════════
   CLASS-WIDE GAME RESULTS (the roster's game strip)
   ═════════════════════════════════════════════════════════════════════════════ */

/* How many students must have played a game before its class-wide weakest skill is stated
   as a fact rather than withheld.

   Five, and the reason is what the number is used for: a teacher reads "weakest across
   class: permissions" as a reteach signal for the whole room. Off two players that is one
   student's bad round wearing the class's name. Five is the smallest count where a single
   outlier cannot own the answer on its own, and it is still reachable in a normal period —
   a higher bar would mean the line a teacher most wants almost never appears. Below it the
   strip says "not enough plays to call it yet", which is information, not a blank. */
export const WEAK_SKILL_MIN_PLAYERS = 5;

/* Per-game, class-wide roll-up computed from real telemetry — every student's own
   per-category played/correct totals, summed across the class.

   `players` counts STUDENTS who played, not sessions: three rounds by one student is one
   player, and the threshold above is about how many different people the claim rests on.
   Accuracy is pooled (total correct / total played) rather than averaged per student, so a
   student who played 40 scenarios is not weighted the same as one who played 4. */
export function classGameStats(students = [], { minPlayers = WEAK_SKILL_MIN_PLAYERS } = {}) {
    const byGame = new Map();
    for (const s of students) {
        for (const g of (s.games || [])) {
            const row = byGame.get(g.id) || {
                id: g.id, meta: g.meta, players: 0, plays: 0,
                correct: 0, played: 0, categoryTotals: {},
            };
            row.players += 1;
            row.plays += g.plays || 0;
            for (const [name, stat] of Object.entries(g.categoryTotals || {})) {
                if (!stat || typeof stat.played !== 'number' || stat.played <= 0) continue;
                const t = row.categoryTotals[name] || { played: 0, correct: 0 };
                t.played += stat.played;
                t.correct += (typeof stat.correct === 'number') ? stat.correct : 0;
                row.categoryTotals[name] = t;
            }
            byGame.set(g.id, row);
        }
    }
    // Pooled totals are summed from the finished category map in one pass rather than
    // accumulated inside the loop above, where a category seen twice for the same student
    // would double-count it.
    for (const row of byGame.values()) {
        row.played = 0; row.correct = 0;
        for (const stat of Object.values(row.categoryTotals)) {
            row.played += stat.played;
            row.correct += stat.correct;
        }
        row.avgPct = row.played > 0 ? Math.round((row.correct / row.played) * 100) : null;
        row.enoughPlayers = row.players >= minPlayers;
        const ranked = Object.entries(row.categoryTotals)
            .filter(([, st]) => st.played > 0)
            .map(([name, st]) => ({ name, played: st.played, correct: st.correct, accuracy: Math.round((st.correct / st.played) * 100) }))
            .sort((a, b) => a.accuracy - b.accuracy || b.played - a.played);
        // Withheld, not guessed at, below the threshold — the strip renders the honest
        // "not enough plays to call it yet" instead.
        row.weakestCategory = row.enoughPlayers ? (ranked[0] || null) : null;
    }
    return byGame;
}

/* ═════════════════════════════════════════════════════════════════════════════
   NEEDS YOUR ATTENTION (roster triage) and the reteach signal
   ═════════════════════════════════════════════════════════════════════════════ */

/* Where each student is stalled, per module: not completed, past the start, and therefore
   sitting on a specific step. Keyed moduleId -> stepIndex -> [uid].

   This is what turns one student's problem into a class signal. "Two other students stalled
   at the same point" is the single most useful line on the student page, and it is only
   computable across the whole roster, so it is derived once here rather than per student.

   stepIndex is maxStep - 1: maxStep is a 1-based "furthest step reached", so a student on
   maxStep 4 is sitting on step index 3. Students with maxStep 0 are not stalled at a step,
   they have not started — a different problem, and lumping them in would report a phantom
   cohort at step 0. */
export function stallPoints(students = [], assigned = []) {
    const byModule = {};
    for (const id of assigned) {
        const steps = {};
        for (const s of students) {
            const m = s.modules && s.modules[id];
            if (!m || m.completed || !(m.maxStep > 0)) continue;
            const step = m.maxStep - 1;
            (steps[step] = steps[step] || []).push(s.uid);
        }
        byModule[id] = steps;
    }
    return byModule;
}

/* How many OTHER students are stalled on the same step as `uid`. Zero means the signal is
   not shown at all — "nobody else is stuck here" is not a reteach cue, and the mockup's
   promise is that the line appears only when it is true. */
export function othersStalledAt(stalls, moduleId, step, uid) {
    const at = (stalls[moduleId] || {})[step] || [];
    return at.filter((u) => u !== uid).length;
}

/* The module a student is most plausibly stuck on: the assigned one they have started and
   not finished, furthest along first (that is the one they were last working in), and among
   equals the one they have opened most. Returns null when nothing is started-but-unfinished
   — a student who has opened nothing is not "stuck on" anything in particular. */
export function stuckModule(student, assigned = []) {
    const candidates = assigned
        .map((id) => student.modules && student.modules[id])
        .filter((m) => m && !m.completed && m.maxStep > 0);
    if (!candidates.length) return null;
    return candidates.sort((a, b) => (b.maxStep - a.maxStep) || ((b.opens || 0) - (a.opens || 0)))[0];
}

/* The "Could use a check-in" rows (AA-81): everyone Quiet or Struggling, then everyone with
   nothing left to do. Built on the student's own flags (studentFlags), so the roster tags,
   the student panel, these rows and the Friday email's counts can never disagree.

   `severity` orders the list and is never shown: 'both', then 'quiet', then 'struggling',
   then 'all-done'. Each row carries the FACT for its detail line (checkInReason): never
   started, where they stopped ("Stopped at step 4 of 7 in …", under either label), days
   silent, and first tries right. Students who are fine produce no row at all. */
export function attentionList(students = [], assigned = [], now = Date.now()) {
    const rows = [];
    for (const s of students) {
        if (s.quiet || s.struggling) {
            const stuck = stuckModule(s, assigned);
            const lastMs = s.raw ? lastActionMs(learnerRecord(s)) : s.lastActive;
            rows.push({
                uid: s.uid, name: s.name, action: 'open',
                severity: s.quiet && s.struggling ? 'both' : (s.quiet ? 'quiet' : 'struggling'),
                quiet: !!s.quiet, struggling: !!s.struggling,
                fact: s.neverStarted ? { kind: 'never-started' } : {
                    kind: 'flags',
                    days: s.quiet && lastMs ? Math.floor((now - lastMs) / DAY) : null,
                    stuck: stuck ? { moduleName: stuck.meta.name, step: stuck.maxStep, stepsTotal: stuck.meta.stepsTotal, opens: stuck.opens || 0 } : null,
                    tries: s.struggling && s.firstTries ? s.firstTries : null,
                },
            });
        } else if (s.allDone) {
            // Not a problem, but it IS an action: a student with nothing left to do is a
            // student who stops showing up. Ranked last.
            rows.push({
                uid: s.uid, name: s.name, severity: 'all-done', action: 'assign-more', quiet: false, struggling: false,
                fact: { kind: 'all-complete', count: assigned.filter((id) => s.modules[id]).length },
            });
        }
    }
    const rank = { both: 0, quiet: 1, struggling: 2, 'all-done': 3 };
    return rows.sort((a, b) => rank[a.severity] - rank[b.severity] || a.name.localeCompare(b.name));
}

/* ═════════════════════════════════════════════════════════════════════════════
   PER-STEP TIMING
   ═════════════════════════════════════════════════════════════════════════════ */

/* A visit longer than this is treated as having ended: nothing is claimed about the gap that
   spans it. Telemetry records activeMs and lastSeenAt per visit but never a per-step
   duration, so the only honest source for "how long did this step take" is the gap between
   consecutive graded answers — and that gap is only a duration if the student was actually
   at the screen for it. Half an hour between two answers is far more likely a closed laptop
   than thirty minutes of thinking. */
export const STEP_GAP_CEILING_MS = 30 * 60 * 1000;

/* Per-step elapsed time for one module, keyed by step index.

   A step's time is the interval from the previous graded answer to this one; the first
   answered step is measured from the start of the visit it happened in. A step is reported
   ONLY when both ends of that interval fall inside the same visit and the gap is under the
   ceiling above. Anything else is omitted rather than estimated, which is why the return is
   sparse: a missing key means "not knowable", and the UI shows nothing rather than a number
   it cannot stand behind.

   This is an approximation and the UI must label it as one ("between answers"), not as time
   on task. It is still worth showing: the step a student spent eleven minutes on is the step
   that lost them, and no other field in the data says so. */
export function perStepTiming(module) {
    const out = {};
    if (!module || !module.attempts) return out;

    // Visit windows, from the module's own sessions. startedAt..lastSeenAt bounds one visit.
    const visits = (module.sessions || [])
        .map((s) => ({ from: toMillis(s.startedAt), to: Math.max(toMillis(s.lastSeenAt), toMillis(s.startedAt)) }))
        .filter((v) => v.from > 0)
        .sort((a, b) => a.from - b.from);
    const visitOf = (ms) => visits.find((v) => ms >= v.from && ms <= v.to) || null;

    // Every graded answer, in the order it was actually given.
    const answered = Object.keys(module.attempts)
        .map((k) => Number(k))
        .map((step) => {
            const rows = module.attempts[step] || [];
            // The LAST attempt at a step is when the student left it — a revised answer means
            // they were still working on that step until the revision.
            const ts = Math.max(0, ...rows.map((a) => toMillis(a.timestamp)));
            return { step, ts };
        })
        .filter((a) => a.ts > 0)
        .sort((a, b) => a.ts - b.ts);

    let prev = null;
    for (const a of answered) {
        const visit = visitOf(a.ts);
        const from = prev && visitOf(prev.ts) === visit ? prev.ts : (visit ? visit.from : 0);
        prev = a;
        if (!visit || !from || a.ts <= from) continue;
        const gap = a.ts - from;
        if (gap > STEP_GAP_CEILING_MS) continue;
        out[a.step] = gap;
    }
    return out;
}

/* ═════════════════════════════════════════════════════════════════════════════
   PER-STUDENT EXTRAS

   A Task Force has one class-wide assigned set (classrooms/{code}.assignedModules
   and .assignedGames). On top of that, a teacher can give ONE named student extra
   work — the "Jamal also gets Money as a Skill because he's stuck" case — stored
   per student in classroom_assignments/{code}_{uid} (firestore.rules #6c).

   ADDITIVE, NOT A REPLACEMENT, and that is the load-bearing choice. If each
   student's set were wholly their own, the roster grid would lose its shared
   columns (every student a different set of modules), classAverage would be
   averaging students who were set different work, and changing what the class
   does would mean rewriting N documents instead of one. Extras keep the class
   set as the spine and let individuals hang off it.
   ═════════════════════════════════════════════════════════════════════════════ */

/* One student's effective assignment: the class set, then anything extra given to
   them, deduped, class set first.

   Order matters and is not cosmetic. The class set leads so a student's roster row
   lines up column-for-column with everyone else's, and their extras appear after —
   the same reading order as the roster grid itself. A duplicate (a teacher assigns
   an extra that later becomes class-wide) collapses to one entry rather than being
   counted twice in "3 of 5 complete". */
export function effectiveAssignment({ classModules = [], classGames = [], classSims = [], extras = null } = {}) {
    const merge = (base, extra) => {
        const out = [...base];
        for (const id of (extra || [])) if (!out.includes(id)) out.push(id);
        return out;
    };
    return {
        modules: merge(classModules, extras && extras.modules),
        games: merge(classGames, extras && extras.games),
        sims: merge(classSims, extras && extras.sims),
        // What this student has that the class does not — the UI marks these, and the
        // student-detail page needs to tell an extra apart from class work to explain it.
        extraModules: (extras && extras.modules ? extras.modules : []).filter((id) => !classModules.includes(id)),
        extraGames: (extras && extras.games ? extras.games : []).filter((id) => !classGames.includes(id)),
        extraSims: (extras && extras.sims ? extras.sims : []).filter((id) => !classSims.includes(id)),
    };
}

/* Every module id anyone in the Task Force is working on: the class set plus the union
   of all extras, class set first.

   This is what the roster-wide functions take. stallPoints() and attentionList() both
   index into a student's OWN s.modules, which buildStudent only populates for that
   student's own effective assignment — so passing the union is correct and self-filtering:
   a student who was never given a module simply has no entry for it and is skipped,
   rather than being counted as "not started" on work that was never theirs. */
export function unionAssigned(classModules = [], extrasByUid = {}) {
    const out = [...classModules];
    for (const extras of Object.values(extrasByUid || {})) {
        for (const id of (extras && extras.modules ? extras.modules : [])) {
            if (!out.includes(id)) out.push(id);
        }
    }
    return out;
}

/* Is this module/game an extra for anyone at all? Used to decide whether a roster column
   or CSV column needs the "not assigned to this student" state at all — with no extras
   anywhere, every column applies to everyone and the export stays exactly as it was. */
export function hasAnyExtras(extrasByUid = {}) {
    return Object.values(extrasByUid || {}).some(
        (e) => e && ((e.modules && e.modules.length) || (e.games && e.games.length) || (e.sims && e.sims.length)),
    );
}

/* Normalises one classroom_assignments document into the shape everything above expects.
   A missing document, a document with neither array, or a malformed one all collapse to
   null rather than a half-populated object — a student with no extras and a student whose
   extras failed to load must not be distinguishable by accident. */
export function extrasFromDoc(docData) {
    if (!docData || typeof docData !== 'object') return null;
    const modules = Array.isArray(docData.modules) ? docData.modules.filter((x) => typeof x === 'string') : [];
    const games = Array.isArray(docData.games) ? docData.games.filter((x) => typeof x === 'string') : [];
    // `sims` (2026-11-25) is optional: every extras document written before simulations were
    // assignable has no such field, and must parse exactly as it did.
    const sims = Array.isArray(docData.sims) ? docData.sims.filter((x) => typeof x === 'string') : [];
    if (!modules.length && !games.length && !sims.length) return null;
    // `mode` (AA-129, AA-262): how one item is asked for, { itemId: 'watch' | 'the-price' }. Optional.
    return { modules, games, sims, ...(docData.mode && typeof docData.mode === 'object' ? { mode: docData.mode } : {}) };
}

/* ═════════════════════════════════════════════════════════════════════════════
   THE DRILL-DOWN (Mission Control Pro, 2026-11-25)

   Tap an assignment on Overview and see where the class got stuck. Everything here is a
   pure function of documents Mission Control already holds for each student:
     s.modules[id]   — buildStudent's per-module shape (maxStep, completed, attempts)
     s.events        — that student's telemetry events (firestore.rules #11b), or null when
                       the read was denied; every function below falls back to the
                       scenario_attempts the student's own records hold (rule #6)
     s.raw.sessions  — that student's telemetry sessions (rule #10b), for simulations
     s.games         — summarizeGameSessions(), for games
   Step titles, scenario text and choice wording come from module-data.js only.

   Words matter here: a low-scoring choice is RISKY, never "wrong" — these are judgment
   calls, and nothing on this page is a grade.
   ═════════════════════════════════════════════════════════════════════════════ */

/* BEST / OK / RISKY from a 0–3 score. The Challenge scores its three options 3 / 1 / 0; a
   lab's Case can also write 2, which reads as OK. Null when there is no score. */
export function choiceTag(score) {
    if (typeof score !== 'number') return null;
    if (score >= 3) return 'BEST';
    if (score >= 1) return 'OK';
    return 'RISKY';
}

const evMs = (e) => toMillis(e && (e.ts || e.clientTs || e.timestamp)) || Number(e && e.clientTs) || 0;

/* One student's graded choices in one module, as { step, choiceIndex, score, replay, ms }:
   from telemetry `choice` events when they could be read, otherwise from the
   scenario_attempts buildStudent already bucketed. Oldest first. `step` is 0-based. */
export function choicesFor(student, meta) {
    if (!student || !meta) return [];
    if (Array.isArray(student.events)) {
        return student.events
            .filter((e) => e && e.event === 'choice' && e.module === meta.slug && e.meta && typeof e.meta.scenarioIndex === 'number')
            .map((e) => ({
                step: e.meta.scenarioIndex - meta.indexBase,
                choiceIndex: typeof e.meta.choiceIndex === 'number' ? e.meta.choiceIndex : null,
                score: typeof e.meta.score === 'number' ? e.meta.score : null,
                replay: e.meta.replay === true,
                classMode: e.meta.mode === 'class',
                key: e.meta.attemptKey || null,
                version: meta.labVersion ? (Number(e.meta.labVersion) || 1) : null,
                ms: evMs(e),
            }))
            .filter((c) => c.step >= 0 && c.step < meta.stepsTotal)
            .sort((a, b) => a.ms - b.ms);
    }
    const m = student.modules && student.modules[meta.id];
    if (!m || !m.attempts) return [];
    const out = [];
    for (const [k, rows] of Object.entries(m.attempts)) {
        for (const a of rows) {
            out.push({
                step: Number(k),
                choiceIndex: typeof a.choiceIndex === 'number' ? a.choiceIndex : null,
                score: typeof a.score === 'number' ? a.score : null,
                replay: a.replay === true,
                key: a.attemptKey || null,
                version: meta.labVersion ? (Number(a.labVersion) || 1) : null,
                classMode: a.mode === 'class',
                ms: toMillis(a.timestamp),
            });
        }
    }
    return out.sort((a, b) => a.ms - b.ms);
}

/* The step a choice was made on. A lab rebuilt in place (meta.labVersion, e.g. Privacy &
   Security v2) keeps its older steps under meta.versions: a choice written by the older
   build (no labVersion, or an older one) is read against those, so its choiceIndex turns
   into the words that student actually saw. `old` says it came from the earlier version. */
export function stepOf(meta, choice) {
    if (!meta || !choice) return {};
    const v = choice.version;
    if (meta.labVersion && v && v !== meta.labVersion) {
        const older = meta.versions && meta.versions[v];
        return older && older.steps[choice.step] ? { ...older.steps[choice.step], old: true } : { title: '', choices: null, old: true };
    }
    return meta.steps[choice.step] || {};
}
const currentVersion = (meta) => (c) => !meta.labVersion || c.version === meta.labVersion;

/* A student's FIRST pass at one step: every non-replay choice (several for a Case that
   grades items one by one, like the Scam Sort), or the very first choice if all of them
   were replays. `choices` are oldest first. Exported for the anonymous all-time totals
   (functions/retention.js, AA-86), which count first-try answers by this same rule. */
export function firstPass(choices, step) {
    const at = choices.filter((c) => c.step === step);
    const first = at.filter((c) => !c.replay);
    return first.length ? first : at.slice(0, 1);
}

const nameOf = (s) => s.name || 'A student';

/* QUESTIONS, ANSWER BY ANSWER (AA-73: Insider's Learning drill-down). For one lab or
   Challenge (a module-data.js meta) and a list of students, every question anyone answered,
   with each option's count on the FIRST try and over ALL tries.

     first try   firstPass() per student, per step and per lab version: the same first-try
                 rule as drillLesson, drillChallenge and the Pro CSV (and firstTriesOf above,
                 which is built on firstPass too). Right when every graded choice in it scored
                 3 (the best answer).
     all tries   every choice, replays included.
     words       stepOf(): an answer from an older lab version is read in THAT version's
                 words, as its own question, marked `old` with its `version`.
     left out    answers given in Present mode (meta.mode 'class'): the class's answer, not
                 the student's.
   `since` (ms) keeps only tries made since then; a student's first try counts only when it
   falls in that window. `names: true` adds, per option, who picked it ({ uid, name, code,
   try, first, ms }): Insider asks for that only after a click, from live data. The hourly
   rollup calls this without names, so the shares it stores and the list Insider builds come
   from one function. Students are { uid, name?, code?, modules } or { uid, events }, as
   choicesFor reads them. Sorted hardest first: lowest first-try right, ungraded last. */
export const FEW_ANSWERS = 5;
export function questionSplits(meta, students = [], { since = 0, names = false } = {}) {
    if (!meta || !Array.isArray(meta.steps)) return [];
    const qs = new Map();
    const question = (version, step) => {
        const key = `${version || ''}|${step}`;
        if (qs.has(key)) return qs.get(key);
        const st = stepOf(meta, { version, step });
        const q = {
            key, step, number: step + 1, version: version || null, old: !!st.old, title: st.title || '',
            // A class-only step (module-data classOnly, AI Companions Case 5) gets totals and
            // never a `who` list, even when names are asked for.
            classOnly: !!st.classOnly,
            options: (st.choices || []).map((c, i) => ({ i, text: c.text, best: typeof c.score === 'number' ? c.score >= 3 : null, first: 0, all: 0, ...(names && !st.classOnly ? { who: [] } : {}) })),
            firstStudents: 0, firstRight: 0, graded: (st.choices || []).some((c) => typeof c.score === 'number'), allTries: 0, allStudents: 0,
            // allRight (BI1, AA-121): students right on some try in the range ("eventually").
            allRight: 0,
        };
        qs.set(key, q);
        return q;
    };
    for (const s of students) {
        const choices = choicesFor(s, meta).filter((c) => !c.classMode);
        const groups = new Map();
        for (const c of choices) { const k = `${c.version || ''}|${c.step}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c); }
        for (const list of groups.values()) {
            const { version, step } = list[0];
            const q = question(version, step);
            const opt = (c) => (c.choiceIndex != null ? q.options[c.choiceIndex] : null);
            // An option's best mark from the score the page wrote with it (a v2 lab's
            // CASE_CHOICES carry no scores; its attempts do).
            for (const c of list) { const o = opt(c); if (o && typeof c.score === 'number') { q.graded = true; if (c.score >= 3) o.best = true; else if (o.best === null) o.best = false; } }
            const pass = firstPass(list, step);
            if (pass.length && pass[0].ms >= since) {
                q.firstStudents += 1;
                const scored = pass.filter((c) => typeof c.score === 'number');
                if (scored.length && scored.every((c) => c.score >= 3)) q.firstRight += 1;
                for (const c of pass) { const o = opt(c); if (o) o.first += 1; }
            }
            let counted = false;
            list.forEach((c, n) => {
                if (c.ms < since) return;
                q.allTries += 1; counted = true;
                const o = opt(c); if (!o) return;
                o.all += 1;
                if (names && o.who) o.who.push({ uid: s.uid, name: s.name || '', code: s.code || '', try: n + 1, first: pass.includes(c), ms: c.ms });
            });
            if (counted) q.allStudents += 1;
            if (list.some((c) => c.ms >= since && typeof c.score === 'number' && c.score >= 3)) q.allRight += 1;
        }
    }
    const rate = (q) => (q.graded && q.firstStudents ? q.firstRight / q.firstStudents : Infinity);
    return [...qs.values()].filter((q) => q.firstStudents || q.allTries)
        .map((q) => ({ ...q, options: q.options.map((o) => ({ ...o, best: o.best === true })) }))
        .sort((a, b) => rate(a) - rate(b) || (a.old - b.old) || a.step - b.step);
}

/* What a question's answers say, in two plain notes (Insider's question page). Counts are
   { i, text, best, n }. The most common wrong answer: the most-picked option that is not the
   best one. A dead option: one picked by under 5% of answers, out of 20 or more (fewer
   answers than that cannot tell a dead option from chance). */
export function answerNotes(options = []) {
    const total = options.reduce((a, o) => a + o.n, 0);
    const wrong = options.filter((o) => !o.best && o.n > 0).sort((a, b) => b.n - a.n)[0] || null;
    const dead = total >= 20 ? options.filter((o) => o.n / total < 0.05) : [];
    return { total, commonWrong: wrong, dead };
}

/* LESSONS: how far the class got, step by step, and the first-try rate on each check. */
/* One student's graded first pass at one step of a lab, current lab version only: the rule
   the per-question Reports (drillLesson's checks) and the Skills card (skillSplits) share, so
   their numbers cannot drift apart. [] when the student has no graded answer there. */
export function gradedFirstPass(student, meta, step) {
    return firstPass(choicesFor(student, meta).filter(currentVersion(meta)), step).filter((c) => typeof c.score === 'number');
}

export function drillLesson(meta, students = []) {
    const n = students.length;
    const steps = meta.steps.map((st, i) => {
        const k = i + 1;
        const reached = students.filter((s) => (s.modules[meta.id] ? s.modules[meta.id].maxStep : 0) >= k);
        // Stopped here: furthest step is this one, and not finished.
        const stopped = students.filter((s) => {
            const m = s.modules[meta.id];
            return m && !m.completed && m.maxStep === k && k < meta.stepsTotal;
        });
        return { index: i, title: st.title, reached: reached.length, stopped: stopped.map((s) => ({ uid: s.uid, name: nameOf(s) })) };
    });
    const notStarted = students.filter((s) => !s.activityOff && (!s.modules[meta.id] || s.modules[meta.id].maxStep === 0))
        .map((s) => ({ uid: s.uid, name: nameOf(s) }));
    const finished = students.filter((s) => s.modules[meta.id] && s.modules[meta.id].completed).length;

    const checks = [];
    meta.steps.forEach((st, i) => {
        if (!st.choices || !st.choices.length) return;
        let attempted = 0, firstTry = 0;
        for (const s of students) {
            const pass = gradedFirstPass(s, meta, i);
            if (!pass.length) continue;
            attempted += 1;
            if (pass.every((c) => c.score >= 3)) firstTry += 1;
        }
        if (!attempted) return;
        checks.push({ index: i, title: st.title, label: st.choices[0].text, attempted, firstTry, rate: Math.round((firstTry / attempted) * 100) });
    });
    return { kind: 'lesson', n, finished, steps, notStarted, checks };
}

/* SKILLS (AA-130, SK1, 2026-12-19): the class's first tries grouped by skill, for Mission
   Control's Skills card (and, later, Insider). Nothing new is collected: each registry row's
   `items` maps a step to skills (public/data/modules-registry.json), and this joins the choice
   events Reports already reads to that map at read time.

     metaById       module id -> module-data.js meta (MODULE_DATA)
     itemsByModule  module id -> { "<step>": { skills: [ids] } } (the registry's `items`)
     students       as choicesFor reads them ({ uid, name, modules } or { uid, events })

   THE RULE. Per student and counted step, gradedFirstPass() (the same rule as the per-question
   Reports, drillLesson). Every graded choice in that first pass is one CHECK for each skill the
   step names, right when it scored 3 (the best answer). So a single-choice Case counts once,
   with exactly the share the per-question list shows, and a Case that grades several items one
   by one counts each item (the Learning Engineer's call, 2026-12-19). The per-question list
   keeps its whole-Case rule (right only when every item in it is).
   A skill fed by several labs combines them. Under SKILL_MIN_STUDENTS students it is "not
   enough" (enough: false) and sorts last; the rest sort weakest first.

   CLASS TOTALS ONLY (AA-142). A skill fed by a step module-data marks classOnly (AI Companions
   Case 5, a hard-feelings question) comes back with classOnly: true, and the Skills card shows it
   as a class number only: never in the By student grid, never with "Who needs it". byStudent is
   still counted, so the 5-student rule holds, but a caller must not show it for such a skill. The
   catalog can say the same with classTotalsOnly: true (sel.self.trusted-adult, which the AI
   Decisions Challenge also feeds); teacher.js honours either.

   Returns { skills: [...] }, one per skill any counted step names:
     { id, right, checks, share (null without checks), students (how many), enough, classOnly,
       byStudent: Map(uid -> { right, checks }),
       items: [{ module, step, right, checks, share }] (each step that feeds it, weakest first) } */
export const SKILL_MIN_STUDENTS = 5;
export const SKILL_RETEACH_BELOW = 0.7;

/* GAME ROUNDS AND VIDEO STOPS AS SKILL EVIDENCE (AA-144, SK4, 2026-12-20). A game deals its rounds
   from a shuffled bank, so a step index never names the same scenario twice, and a video's
   evidence is a stop, not a step. Their registry `items` are keyed by what does name one:
     cat:<category>   a game round's category, as the bank writes it, lowercased with dashes
                      ("Income vs. Expenses" -> cat:income-vs-expenses)
     scn:<id>         one scenario (a game's scenarioId, a Take the Bait level-and-place, a ¿Ser o
                      estar? item id). Wins over its category, so one scenario can be tagged apart
                      from the rest of its category (Read the Signal's `social`, AA-144)
     stop:<id>        a video's check stop (kind 'check'). An opinion stop sends no `correct`, so it
                      can never count, whatever its key says.
   The answers are the events the pages already send (nothing new is collected):
     choice           Read the Signal, Before You Send, The Rumor Mill, Money Moves: meta.scenarioId,
                      meta.category, meta.correct
     real_or_bait     Take the Bait's Real or Bait? answers: meta.itemId ("L2-q1": the level and the
                      place in its quiz; the message itself is not sent), meta.correct. Category
                      real-or-bait
     soe_round        ¿Ser o estar?: meta.item, meta.match (1 / 0). Present mode (classMode) is the
                      class's answer and never counts
     video_stop_answer  meta.stop, meta.correct (check stops only)
   FIRST TRY: a student's first answer to each scenario or stop counts, once. Replaying a game
   that deals the same scenario again, or answering a stop again on a rewatch, adds nothing. */
/* HISTORIAS (AA-145, SK5, 2026-12-20): the five Español stories use four more key forms, the ones
   their answers already carry (docs/skills.md, "Historias"):
     puerta:<n>       a Puerta (El Viaje, El Mundial, La selva, La Habana): the `choice` event with
                      category 'gate' and scenarioIndex n. Right when its score is above 0, the
                      Español report's own rule. Every Puerta locks after one answer, and a replay's
                      answer is later, so the first is the first try.
     part:<chapter>.<question>  an El amanecer pause question: historia_pause_answer's `part` (the
                      chapter, c1…c7) and its fixed Spanish `question`, slugged (questionSlug)
                      because one chapter can hold several stops. Every try is sent; the first counts.
     emb:<slot> / adu:<slot>  a slot of the story's Embarque or Aduana (checks.json slots[].k,
                      lowercased: emb:s2). Not events: the student's own saved
                      module_progress/{story}.checks, read as the Español report's growthReport reads
                      them. The two phases are two items of the same skill, so El Mundial's
                      Embarque → Aduana reads as growth per skill.
   Estampas niveles are keyed by item id and keep their own report (skillItemsFor).
     cp:<id>          a checkpoint question of an Español course (AA-268): curso_check's `item`. It is asked once with no
                      hints, and only that graded try (firstTry true) counts. The course's stories, talks, films, practice
                      and reviews send other events, which are read here by nothing. */
/*   l<level>-<move>  one on-your-own answer of a Skills Lab (AA-166): sim_check's item.
     mon-<rule>       one of Monday's three results in What Did You Just Tell It? (AA-216), also sim_check's.
     <level>:<skill>  one skill in a level's own job, or in the big job, of The Whole Computer (AA-220), also sim_check's.
                      Its quick check sends check:<level>, which is not an item here: it never counts toward a skill.
     grow-curve, early-or-more-30, debt-payment  The Snowball's three (AA-291): two guesses, sent as sim_predict, and a sim_check.
     closest, singapore, buenos-aires  Reasons for the Seasons' three (AA-292): a guess, sent as sim_predict, and two sim_checks.
     no-wolves, isle-royale  Wolves & Deer's two (AA-293): a guess, sent as sim_predict, and a sim_check. */
export const ROUND_KEY = /^(?:(?:cat|scn|stop|puerta|part|emb|adu|cp):[a-z0-9][a-z0-9_.-]*|l\d-[a-z]+|mon-[a-z]+|\d:[a-z]+|grow-curve|early-or-more-30|debt-payment|closest|singapore|buenos-aires|no-wolves|isle-royale)$/i;
export const STORY_KEY = /^(puerta|part|emb|adu|cp):/i;
/* "¿Qué tenemos que hacer con la basura?" -> "que-tenemos-que-hacer-con-la-basura". Mirrored in
   scripts/check-modules.js, which holds every part: key to a real stop. */
export const questionSlug = (q) => String(q == null ? '' : q).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const roundCategory = (c) => String(c == null ? '' : c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const isRoundItems = (map) => !!map && Object.keys(map).some((k) => ROUND_KEY.test(k));
function roundOf(e) {
    const m = e && e.meta;
    if (!m) return null;
    if (e.event === 'choice' && m.scenarioId != null && typeof m.correct === 'boolean') {
        return { id: String(m.scenarioId), cat: roundCategory(m.category), correct: m.correct };
    }
    if (e.event === 'real_or_bait' && m.itemId != null && typeof m.correct === 'boolean') {
        return { id: String(m.itemId), cat: 'real-or-bait', correct: m.correct };
    }
    if (e.event === 'soe_round' && m.item != null && m.classMode !== true && (m.match === 1 || m.match === 0 || typeof m.match === 'boolean')) {
        return { id: String(m.item), cat: '', correct: m.match === 1 || m.match === true };
    }
    if (e.event === 'video_stop_answer' && m.stop != null && typeof m.correct === 'boolean') {
        return { id: `stop:${m.stop}`, stop: String(m.stop), cat: '', correct: m.correct };
    }
    // AA-166: a Skills Lab's on-your-own story. Only its first go is evidence.
    if (e.event === 'sim_check' && m.item != null && m.firstTry !== false && (m.match === 1 || m.match === 0)) {
        return { id: String(m.item), key: String(m.item), cat: '', correct: m.match === 1 };
    }
    // AA-291: The Snowball's guess at 60 and its first try from 30; AA-292: Reasons for the Seasons' guess about distance; AA-293: Wolves & Deer's guess about the deer. A guess counts only where the page itself says it is the
    // first try ever: no other simulation's sim_predict does.
    if (e.event === 'sim_predict' && m.item != null && m.firstTry === true && (m.match === 1 || m.match === 0)) {
        return { id: String(m.item), key: String(m.item), cat: '', correct: m.match === 1 };
    }
    // AA-268: a course's checkpoint, its one graded try. A second go is sent with firstTry false and proves nothing.
    if (e.event === 'curso_check' && m.item != null && m.firstTry === true && (m.match === 1 || m.match === 0)) {
        return { id: `cp:${m.item}`, key: `cp:${m.item}`, cat: '', correct: m.match === 1 };
    }
    // AA-145: a historia's Puerta and an El amanecer pause question. Forks are never scored.
    if (e.event === 'choice' && m.category === 'gate' && m.scenarioId == null && Number.isInteger(Number(m.scenarioIndex)) && m.score != null) {
        const key = `puerta:${Number(m.scenarioIndex)}`;
        return { id: key, key, cat: '', correct: Number(m.score) > 0 };
    }
    if (e.event === 'historia_pause_answer' && m.part != null && m.question != null && typeof m.correct === 'boolean') {
        const key = `part:${String(m.part).toLowerCase()}.${questionSlug(m.question)}`;
        return { id: key, key, cat: '', correct: m.correct };
    }
    return null;
}
/* A historia's Embarque and Aduana (AA-145): [{ id: 'emb:s1' | 'adu:s1', key, correct }] from the
   student's own module_progress/{story}.checks ({ emb: [0|1], adu: [0|1], aduDone }), slot i being
   s<i+1>. The Aduana counts once it is finished (aduDone not false), as in growthReport. */
export function storyCheckRounds(student, mod) {
    // Slots are tagged on El Mundial's first version only (AA-145). Its new story asks other questions under the same slot
    // numbers (`v: 2`, AA-287), so those are never read as these; the old answers of a student who moved on are kept in `v1`.
    const p = student && student.raw && student.raw.progress && student.raw.progress[mod];
    const c = p && [p.checks, p.v1 && p.v1.checks].find((x) => x && Math.floor(Number(x.v) || 1) === 1);
    if (!c) return [];
    const out = [];
    const phase = (arr, pre) => (Array.isArray(arr) ? arr : []).forEach((v, i) => {
        if (v === 0 || v === 1 || typeof v === 'boolean') out.push({ id: `${pre}:s${i + 1}`, key: `${pre}:s${i + 1}`, cat: '', correct: v === 1 || v === true });
    });
    phase(c.emb, 'emb');
    if (c.aduDone !== false) phase(c.adu, 'adu');
    return out;
}
/* One student's first answer to each scenario or stop in one game or video, oldest first:
   [{ id, cat, stop?, correct, ms }]. From their events (rounds are never in scenario_attempts). */
export function firstRounds(student, mod) {
    if (!student || !Array.isArray(student.events)) return [];
    const seen = new Map();
    const evs = student.events.filter((e) => e && e.module === mod && e.meta && e.meta.mode !== 'class')
        .map((e) => ({ r: roundOf(e), ms: evMs(e) })).filter((x) => x.r).sort((a, b) => a.ms - b.ms);
    for (const { r, ms } of evs) if (!seen.has(r.id)) seen.set(r.id, { ...r, ms });
    return [...seen.values()];
}
/* The `items` key a first-try round counts under, or null: its scenario, else its stop, else its
   category. */
export function roundKeyFor(map, r) {
    if (!map || !r) return null;
    const has = (k) => map[k] && Array.isArray(map[k].skills) && map[k].skills.length;
    if (r.stop != null) return has(`stop:${r.stop}`) ? `stop:${r.stop}` : null;
    if (r.key != null) return has(r.key) ? r.key : null;
    if (has(`scn:${r.id}`)) return `scn:${r.id}`;
    if (r.cat && has(`cat:${r.cat}`)) return `cat:${r.cat}`;
    return null;
}

/* Which assigned modules feed the Skills card (AA-130; games and videos AA-144): every live
   registry row with `items` that is assigned, and is either in module-data.js (a lab or a
   Challenge, keyed by step) or keyed by rounds or stops (a game or a video). Estampas niveles
   (series rows keyed by item id) have their own Español report; a historia (a story with no series,
   keyed by puerta: / part: / emb: / adu:, AA-145) is on the card. ONE rule, used by the Skills card
   (teacher.js) and Insider's teacher demand (teacher-demand.js classSplit), so their numbers agree. */
export function skillItemsFor(registry = [], assigned = [], metaById = {}) {
    const have = assigned instanceof Set ? assigned : new Set(assigned);
    const out = {};
    for (const m of registry || []) {
        if (!m || !m.items || m.retired || !have.has(m.id)) continue;
        if (metaById[m.id] && !m.series) out[m.id] = m.items;
        else if ((m.type === 'game' || m.type === 'video' || m.type === 'sim' || (m.type === 'story' && !m.series)) && isRoundItems(m.items)) out[m.id] = m.items;
    }
    return out;
}

export function skillSplits(metaById = {}, itemsByModule = {}, students = []) {
    const per = new Map();
    const skill = (id) => {
        if (!per.has(id)) per.set(id, { id, right: 0, checks: 0, classOnly: false, byStudent: new Map(), items: new Map() });
        return per.get(id);
    };
    const count = (mod, step, ids, uid, right, checks) => {
        for (const id of ids) {
            const k = skill(id);
            k.right += right; k.checks += checks;
            const it = k.items.get(`${mod}|${step}`); it.right += right; it.checks += checks;
            const b = k.byStudent.get(uid) || { right: 0, checks: 0 };
            b.right += right; b.checks += checks;
            k.byStudent.set(uid, b);
        }
    };
    for (const [mod, map] of Object.entries(itemsByModule || {})) {
        if (isRoundItems(map)) {
            // A game or a video: one check per first-try round or stop, under its key.
            for (const [key, item] of Object.entries(map)) {
                for (const id of (item && item.skills) || []) { const k = skill(id); if (!k.items.has(`${mod}|${key}`)) k.items.set(`${mod}|${key}`, { module: mod, step: key, right: 0, checks: 0, ...(item.retired ? { retired: true } : {}) }); }
            }
            for (const s of students) {
                for (const r of [...firstRounds(s, mod), ...storyCheckRounds(s, mod)]) {
                    const key = roundKeyFor(map, r);
                    if (key) count(mod, key, map[key].skills, s.uid, r.correct ? 1 : 0, 1);
                }
            }
            continue;
        }
        const meta = metaById[mod];
        if (!meta || !map) continue;
        for (const [key, item] of Object.entries(map)) {
            const step = Number(key);
            const ids = (item && item.skills) || [];
            if (!ids.length || !Number.isInteger(step)) continue;
            const classOnly = !!(meta.steps && meta.steps[step] && meta.steps[step].classOnly);
            ids.forEach((id) => { const k = skill(id); if (classOnly) k.classOnly = true; if (!k.items.has(`${mod}|${step}`)) k.items.set(`${mod}|${step}`, { module: mod, step, right: 0, checks: 0 }); });
            for (const s of students) {
                const pass = gradedFirstPass(s, meta, step);
                if (!pass.length) continue;
                count(mod, step, ids, s.uid, pass.filter((c) => c.score >= 3).length, pass.length);
            }
        }
    }
    const share = (x) => (x.checks ? x.right / x.checks : null);
    const out = [...per.values()].map((k) => {
        const items = [...k.items.values()].map((it) => ({ ...it, share: share(it) }))
            .sort((a, b) => (a.share ?? 2) - (b.share ?? 2));
        return { id: k.id, right: k.right, checks: k.checks, share: share(k), students: k.byStudent.size, classOnly: k.classOnly,
            enough: k.byStudent.size >= SKILL_MIN_STUDENTS, byStudent: k.byStudent, items };
    });
    out.sort((a, b) => (a.enough === b.enough ? (a.share ?? 2) - (b.share ?? 2) || a.id.localeCompare(b.id) : (a.enough ? -1 : 1)));
    return { skills: out };
}

/* Class totals only (AA-142): true when a skill must never be shown student by student, on the
   Skills card's By student grid or behind "Who needs it". From the join (a classOnly step feeds
   it) or from the catalog (classTotalsOnly). */
export function skillTotalsOnly(k, catalog = {}) {
    return !!((k && k.classOnly) || (k && catalog[k.id] && catalog[k.id].classTotalsOnly));
}

/* What to reteach first: the weakest skill with enough students, when it is under
   SKILL_RETEACH_BELOW right on the first try; null otherwise. `where` is the step that feeds it
   where most of them missed it (lowest first-try share; ties go to the catalog's reteach Case). A retired
   item (a story's first version) counts toward the skill but is never named: nobody can open it now (AA-287). */
export function reteachFirst(splits, catalog = {}) {
    const top = ((splits && splits.skills) || []).find((k) => k.enough && k.share != null);
    if (!top || top.share >= SKILL_RETEACH_BELOW) return null;
    const best = (catalog[top.id] && catalog[top.id].reteach) || null;
    const tried = top.items.filter((it) => it.checks && !it.retired);
    const low = tried.length ? Math.min(...tried.map((it) => it.share)) : null;
    const where = tried.find((it) => it.share === low && best && it.module === best.module && it.step === best.step)
        || tried.find((it) => it.share === low) || null;
    return { skill: top, where };
}

/* WHERE TO GO NEXT FOR A SKILL (AA-141, SB1, 2026-12-20): ONE definition, used by a student's
   skill badge ("[Start/Play] [module] →" on My skills, /js/skill-badges.js) and by the teacher's
   What's next card, rule 2 (whatsNext below), so the two can never disagree about which lesson
   builds a skill.

   skillProveItems(registry, id): every counted ("Proves") item that names the skill, registry
   order: [{ module, key, row }]. A Practices-only lab has no `items`, so it never appears.

   nextForSkill(id, opts): the next item that would count, or null.
     registry       registry rows (live ones: hidden or retired rows are skipped)
     skills         the catalog (skills.json `skills`), for the skill's `reteach`
     assigned       module ids the student's teacher assigned (preferred first)
     startedPacks   Lab Pack slugs the student has started (their Challenge comes third)
     answered       Set of `${module}|${key}` the student already answered (skipped)
     skipModules    Set of module ids that cannot count again (the module it was already shown in)
     allow(row)     an extra filter (whatsNext passes its own: unassigned lessons only)
   Preference: (a) something the teacher assigned, (b) the skill's reteach, (c) the Challenge of a
   pack the student started, (d) any other: a Lab before a Challenge, then registry order.
   Returns { module, key, row }. */
export function skillProveItems(registry = [], skillId) {
    const out = [];
    for (const row of registry) {
        if (!row || !row.id || row.hidden || row.retired || !row.items || row.skillRole) continue;
        // A retired item (La Habana's Puertas 1 and 2) still counts for those who answered it, but nobody can answer it now.
        for (const [key, it] of Object.entries(row.items)) if (it && !it.retired && (it.skills || []).includes(skillId)) out.push({ module: row.id, key: String(key), row });
    }
    return out;
}
export function nextForSkill(skillId, { registry = [], skills = {}, assigned = [], startedPacks = [], answered = new Set(), skipModules = new Set(), allow = () => true } = {}) {
    const cands = skillProveItems(registry, skillId)
        .filter((c) => allow(c.row) && !skipModules.has(c.module) && !answered.has(`${c.module}|${c.key}`));
    if (!cands.length) return null;
    const have = new Set(assigned);
    const re = skills[skillId] && skills[skillId].reteach;
    const rank = (c) => (have.has(c.module) ? 0
        : re && re.module === c.module && String(re.step) === c.key ? 1
        : re && re.module === c.module ? 2
        : c.row.type === 'challenge' && c.row.pack && startedPacks.includes(c.row.pack) ? 3
        : c.row.type === 'challenge' ? 5 : 4);
    const at = (c) => registry.indexOf(c.row);
    const best = [...cands].sort((a, b) => rank(a) - rank(b) || at(a) - at(b) || (Number(a.key) || 0) - (Number(b.key) || 0))[0];
    return { module: best.module, key: best.key, row: best.row };
}

/* WHAT'S NEXT (AA-139, NX1, 2026-12-19). The one lesson the teacher's "What's next" card on
   Home suggests once her first results are in (happy path stage 4: the second assignment is
   the habit). Simple and explainable, four rules in order, and the card's why line says which
   one picked it:
     0  a Lab (then a Challenge) that teaches one of the class's focus skills (AA-134,
        classrooms/{code}.focus.skills), by the registry's step skill tags; added 2026-12-20
     1  otherwise, the next lesson in the same Lab Pack, in the pack's order (the Challenge last), from the
        pack of the most recently listed assigned item that still has one left
     2  otherwise, a lesson that builds the skill her class did worst on (the skill catalog,
        AA-130: only a skill with enough students, SKILL_MIN_STUDENTS)
     3  otherwise, the lesson most other teachers assign that she hasn't (public/data/
        assign-ranking.json, built at deploy time from class assignments, counts only)
   Never something already assigned to her class, hidden, retired, or one nivel of a series.
   in:  { registry: modules-registry rows, assigned: ids (class-wide and per-student),
          focus: the class's focus skill ids, in the teacher's order,
          weakSkills: [{ id }] weakest first (enough students only), ranking: ids, most
          teachers first, skills: the catalog (skills.json `skills`) }
   out: null or { id, name, rule: 0|1|2|3, why, builds: [skill names the lesson practises] } */
export const NX_TYPES = ['lab', 'challenge', 'game', 'sim', 'story', 'video'];
export function whatsNext({ registry = [], assigned = [], focus = [], weakSkills = [], ranking = [], skills = {} } = {}) {
    const live = registry.filter((m) => m && m.id && !m.retired && !m.hidden);
    const byId = new Map(live.map((m) => [m.id, m]));
    const have = new Set(assigned);
    const ok = (m) => !!m && NX_TYPES.includes(m.type) && !m.series && !have.has(m.id);
    const skillIds = (m) => [...new Set(Object.values((m && !m.series && m.items) || {}).flatMap((x) => (x && !x.retired && x.skills) || []))];
    const out = (m, rule, why) => ({
        id: m.id, name: m.name, rule, why,
        builds: skillIds(m).map((k) => skills[k] && skills[k].name).filter(Boolean),
    });

    // 0. Teaches one of the class's focus skills (AA-134, classrooms/{code}.focus.skills): a Lab
    //    or Challenge not yet assigned to this class whose steps are tagged with it. A Lab before
    //    a Challenge (a Challenge is tagged with its whole pack's skills, AA-142), then the one
    //    teaching the most of them, then the registry's order; the why line names the first focus skill (in the teacher's order) it teaches.
    const fx = [...new Set(focus)].filter((k) => k && skills[k]);
    if (fx.length) {
        const hits = (m) => { const t = new Set(skillIds(m)); return fx.filter((k) => t.has(k)); };
        const teach = live.filter((m) => ok(m) && (m.type === 'lab' || m.type === 'challenge') && hits(m).length)
            .sort((a, b) => (a.type === 'challenge') - (b.type === 'challenge') || hits(b).length - hits(a).length || live.indexOf(a) - live.indexOf(b));
        if (teach.length) {
            const k = hits(teach[0])[0];
            return out(teach[0], 0, `Teaches ${skills[k].name}, one of your focus skills`);   // the teacher's name for it, as on the focus strip
        }
    }
    // 1. Next in the same Lab Pack. buildCatalog orders each pack's lessons and puts the
    //    Challenge last.
    const packs = buildCatalog(live).packs.filter((p) => p.slug);
    for (const id of [...assigned].reverse()) {
        const p = packs.find((x) => x.items.some((it) => it.id === id));
        const next = p && p.items.map((it) => byId.get(it.id)).find(ok);
        if (next) return out(next, 1, `Next in ${p.name}`);
    }
    // 2. Builds the skill her class did worst on: nextForSkill(), the same definition a student's
    //    skill badge uses for "where to go next" (AA-141): the skill's reteach lesson, then a Lab
    //    before a Challenge, in the registry's order.
    const weakest = weakSkills.find((k) => k && skills[k.id]);
    if (weakest) {
        const n = nextForSkill(weakest.id, { registry: live, skills, allow: ok });
        if (n) return out(n.row, 2, `Builds ${skills[weakest.id].name}, where your class scored lowest`);
    }
    // 3. Most teachers assign it.
    for (const id of ranking) {
        const m = byId.get(id);
        if (ok(m)) return out(m, 3, 'Most teachers assign this next');
    }
    return null;
}

/* THE CHALLENGE: progress in groups of seven scenarios, or by topic where the Challenge is played
   by topic (AA-176: students take them in any order, so "scenarios 1–7" would be wrong), and
   where the class split — the scenarios with the highest share of risky picks, hardest first. */
export const SCENARIO_GROUP = 7;
export function drillChallenge(meta, students = [], { top = 3 } = {}) {
    const n = students.length;
    const topicsOf = (s) => (s.modules[meta.id] && s.modules[meta.id].topics) || [];
    const groups = (meta.topics || []).map((t) => ({ topic: t.name, through: students.filter((s) => topicsOf(s).some((x) => x.id === t.id && x.done)).length }));
    for (let start = 1; !meta.topics && start <= meta.stepsTotal; start += SCENARIO_GROUP) {
        const end = Math.min(meta.stepsTotal, start + SCENARIO_GROUP - 1);
        const through = students.filter((s) => (s.modules[meta.id] ? s.modules[meta.id].maxStep : 0) >= end).length;
        groups.push({ start, end, through });
    }
    const finished = students.filter((s) => s.modules[meta.id] && s.modules[meta.id].completed).length;

    const splits = meta.steps.map((st, i) => {
        const options = (st.choices || []).map((c) => ({ text: c.text, score: c.score, tag: choiceTag(c.score), n: 0, names: [] }));
        let answered = 0;
        for (const s of students) {
            const pick = firstPass(choicesFor(s, meta).filter(currentVersion(meta)), i).find((c) => c.choiceIndex != null);
            if (!pick || !options[pick.choiceIndex]) continue;
            answered += 1;
            options[pick.choiceIndex].n += 1;
            if (!st.classOnly) options[pick.choiceIndex].names.push({ uid: s.uid, name: nameOf(s) });
        }
        for (const o of options) o.share = answered ? Math.round((o.n / answered) * 100) : 0;
        const risky = options.filter((o) => o.tag === 'RISKY');
        const riskyN = risky.reduce((a, o) => a + o.n, 0);
        return {
            index: i, number: i + 1, title: st.title, answered, options,
            riskyShare: answered ? Math.round((riskyN / answered) * 100) : 0,
            riskyNames: risky.flatMap((o) => o.names),
        };
    });
    const hardest = splits.filter((x) => x.answered > 0 && x.riskyShare > 0)
        .sort((a, b) => b.riskyShare - a.riskyShare || b.answered - a.answered || a.index - b.index)
        .slice(0, top)
        // The options in the order BEST, OK, RISKY, so every scenario reads the same way.
        .map((x) => ({ ...x, options: x.options.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) }));
    return { kind: 'challenge', n, finished, groups, hardest, answeredAny: splits.some((x) => x.answered > 0) };
}

/* GAMES: the spread of each student's best score, and who scored low. */
export const GAME_LOW_PCT = 50;
export function drillGame(gameId, students = []) {
    const n = students.length;
    const played = [];
    for (const s of students) {
        const g = (s.games || []).find((x) => x.id === gameId);
        if (g) played.push({ uid: s.uid, name: nameOf(s), best: g.bestPct, plays: g.plays });
        // AA-192: finished with no telemetry behind it: counted as played, with no score to spread.
        else if (finishRecord(s, gameId)) played.push({ uid: s.uid, name: nameOf(s), best: null, plays: finishRecord(s, gameId).finishedCount || 1 });
    }
    const scored = played.filter((p) => typeof p.best === 'number');
    const buckets = [
        { label: '80–100%', min: 80, max: 101 },
        { label: '50–79%', min: GAME_LOW_PCT, max: 80 },
        { label: `Under ${GAME_LOW_PCT}%`, min: -1, max: GAME_LOW_PCT },
    ].map((b) => ({ label: b.label, n: scored.filter((p) => p.best >= b.min && p.best < b.max).length }));
    const low = scored.filter((p) => p.best < GAME_LOW_PCT).sort((a, b) => a.best - b.best);
    const avg = scored.length ? Math.round(scored.reduce((a, p) => a + p.best, 0) / scored.length) : null;
    return { kind: 'game', n, played: played.length, buckets, low, avg };
}

/* ¿SER O ESTAR? (AA-66): one row per student (plays, best out of 10, Both meanings, last
   played) and, once SOE_RETEACH_MIN_PLAYERS students have played, the ONE sentence to
   reteach: the item with the lowest share of students whose FIRST try matched (each student
   counts once per item, like the Español report's first tries). `items` is the game's own
   items.json; an item whose both picks match (the casa round) is never named. */
export const SOE_RETEACH_MIN_PLAYERS = 5;
export const SOE_RETEACH_MIN_ANSWERS = 3;
export function drillSoe(students = [], items = []) {
    const byId = new Map(items.map((x) => [x.id, x]));
    const rows = [];
    const first = new Map();   // item id -> { answered, matched, picks: { es, esta } }
    for (const s of students) {
        const g = (s.games || []).find((x) => x.id === 'ser-o-estar');
        if (!g) { rows.push({ uid: s.uid, name: nameOf(s), plays: 0, best: null, rounds: 0, both: null, bothOf: 0, lastPlayed: 0 }); continue; }
        const t = g.soe || {};
        rows.push({ uid: s.uid, name: nameOf(s), plays: g.plays, best: t.bestMatches ?? null, rounds: t.rounds || 0, both: t.bothBest ?? null, bothOf: t.bothOf || 0, lastPlayed: g.lastPlayed || 0 });
        const seen = new Set();
        for (const ses of [...(g.sessions || [])].sort((a, b) => a.playedAt - b.playedAt)) {
            const x = ses.soe;
            if (!x) continue;
            x.items.forEach((id, i) => {
                if (seen.has(id)) return;
                seen.add(id);
                const f = first.get(id) || { id, answered: 0, matched: 0, picks: { es: 0, esta: 0 } };
                f.answered += 1;
                if (x.matched[i]) f.matched += 1;
                if (x.picks[i] === 'es' || x.picks[i] === 'esta') f.picks[x.picks[i]] += 1;
                first.set(id, f);
            });
        }
    }
    const played = rows.filter((r) => r.plays > 0).length;
    let reteach = null;
    if (played >= SOE_RETEACH_MIN_PLAYERS) {
        const pool = [...first.values()].filter((f) => f.answered >= SOE_RETEACH_MIN_ANSWERS && (!byId.has(f.id) || byId.get(f.id).match !== 'both'));
        pool.sort((a, b) => a.matched / a.answered - b.matched / b.answered || b.answered - a.answered || a.id.localeCompare(b.id));
        const f = pool[0];
        if (f && f.matched < f.answered) {
            const it = byId.get(f.id) || null;
            const want = it ? it.match : null;
            const other = want === 'es' ? 'esta' : want === 'esta' ? 'es' : null;
            reteach = {
                id: f.id, answered: f.answered, matched: f.matched,
                sentence: it ? it.say[want] : null, hint: it ? it.hint : null,
                want: it ? it[want] : null, saidOther: other && f.picks[other] ? { form: it[other], sentence: it.say[other], mean: (it.mean && it.mean[other]) || null, n: f.picks[other] } : null,
            };
        }
    }
    rows.sort((a, b) => (b.plays > 0) - (a.plays > 0) || String(a.name).localeCompare(String(b.name)));
    return { kind: 'soe', n: students.length, played, rows, reteach };
}

/* SIMULATIONS: steps reached, how often a prediction matched what the model then showed,
   and whether Present mode (a class on a projector) was used. Read from the simulation's
   OWN telemetry stream — its sessions (rule #10b) and its `<prefix>_*` events (#11b) — not
   from the core modules. */
export function simSessionsOf(student, sim) {
    const sessions = (student && student.raw && student.raw.sessions) || [];
    return sessions.filter((x) => x && (x.module === sim.id || (sim.stream && x.stream === sim.stream)));
}
/* The student's own record that they finished a game, simulation, story or video:
   module_progress/{id}, `completed` (/js/game-finish.js and others) or a story's `finished`. It is
   progress, not telemetry, so it is there with activity tracking off (AA-192). Null when not finished. */
export function finishRecord(s, id) {
    const p = s && s.raw && s.raw.progress && s.raw.progress[id];
    return p && (p.completed === true || p.finished === true) ? p : null;
}
export function simProgress(student, sim) {
    const ss = simSessionsOf(student, sim);
    const saved = (student && student.raw && student.raw.progress && student.raw.progress[sim.id]) || null;
    const scores = ((student && student.raw && student.raw.scores) || []).filter((x) => x && sim.kind === 'story' && (sim.gameNames || []).includes(x.gameName));
    const completed = isFinished(ss) || !!finishRecord(student, sim.id) || isFinished(scores);
    // With activity off, the place a lesson saved is the only word on how far they got.
    const step = student && student.activityOff ? Number(saved && saved.step) || 0 : 0;
    const maxStep = Math.min(sim.stepsTotal || Infinity, Math.max(0, step, ...ss.map((x) => Number(x.maxStep) || 0), completed ? sim.stepsTotal || 1 : 0));
    return {
        maxStep,
        completed,
        activeMs: timeOnScreen(ss),
        sessions: ss.length,
        lastSeen: Math.max(0, ...ss.map((x) => toMillis(x.lastSeenAt) || toMillis(x.startedAt))),
    };
}
export function drillSim(sim, students = []) {
    const n = students.length;
    const prog = students.map((s) => ({ s, p: simProgress(s, sim) }));
    const steps = Array.from({ length: sim.stepsTotal || 0 }, (_, i) => ({
        step: i + 1,
        reached: prog.filter(({ p }) => p.maxStep >= i + 1).length,
    }));
    const finished = prog.filter(({ p }) => p.completed).length;
    const played = prog.filter(({ p }) => p.sessions > 0 || p.completed).length;

    // Predictions: per student, their first reveal at each step (matched or not).
    const eventsKnown = students.some((s) => Array.isArray(s.events));
    const byStep = new Map();
    let presentSessions = new Set();
    for (const s of students) {
        if (!Array.isArray(s.events)) continue;
        const mine = s.events.filter((e) => e && (e.module === sim.id || (sim.stream && e.stream === sim.stream)))
            .sort((a, b) => evMs(a) - evMs(b));
        const seen = new Set();
        for (const e of mine) {
            if (e.meta && (e.meta.mode === 'class' || (e.event === 'present_mode' && e.meta.on === true))) presentSessions.add(`${s.uid}|${e.sessionId}`);
            if (e.event !== `${sim.eventPrefix}_reveal` || !e.meta || e.meta.step == null) continue;
            if (seen.has(e.meta.step)) continue;
            seen.add(e.meta.step);
            const row = byStep.get(e.meta.step) || { step: e.meta.step, revealed: 0, matched: 0 };
            row.revealed += 1;
            if (e.meta.matched) row.matched += 1;
            byStep.set(e.meta.step, row);
        }
    }
    const predictions = [...byStep.values()].sort((a, b) => a.step - b.step)
        .map((r) => ({ ...r, rate: Math.round((r.matched / r.revealed) * 100) }));
    // A Skills Lab (AA-166): each on-your-own answer, first tries only.
    const checks = Object.entries((isRoundItems(sim.items) && sim.items) || {}).map(([key]) => {
        const rs = students.map((s) => firstRounds(s, sim.id).find((r) => r.key === key)).filter(Boolean);
        const right = rs.filter((r) => r.correct).length;
        return { key, label: skillLabItem(key, sim.items), answered: rs.length, right, rate: rs.length ? Math.round((right / rs.length) * 100) : null };
    });
    return { kind: 'sim', skillLab: sim.kind === 'skill-lab', levels: !!sim.levels, checks, n, played, finished, steps, predictions, eventsKnown, presentSessions: presentSessions.size };
}

/* A LESSON PLAYED BY LEVEL (AA-220): the registry's `levels`, in the order a teacher reads them, and what one student has
   in each. The page saves it in its own module_progress (docs/data-dictionary.md): `done` { level: 'A of N' | 'Q' } and `q`
   { level: 1 | 0 }. 'Q' is a sticker from the quick check: the student knew it, but the level is not finished, so it never
   shows as one. Returns null for a lesson with no levels. In Math with Jodi (AA-227, `levelsCount: 'lessons'`) A of N is lessons
   with a finished practice set, and there is no quick check. */
export const QUICK_CHECK = 'quick-check';
// The level an item is in: '1:tabs' (The Whole Computer) and 'l1-know' (Talking Through Conflict) are both level '1'.
export const itemLevel = (key) => (/^(?:l(\d)-|(\d):)/.exec(String(key)) || []).slice(1).find(Boolean) || '';
export function levelsOf(student, sim) {
    if (!sim || !Array.isArray(sim.levels)) return null;
    const saved = student && student.raw && student.raw.progress && student.raw.progress[sim.id];
    let st = {};
    try { st = JSON.parse((saved && saved.state) || '{}') || {}; } catch (e) { /* unreadable: nothing to show */ }
    const own = sim.levels.filter((l) => l.slug !== QUICK_CHECK);
    const levels = own.map((l) => { const v = (st.done || {})[l.key]; return { ...l, result: typeof v === 'string' && v !== 'Q' ? v : null }; });
    const q = own.map((l) => (st.q || {})[l.key]).filter((v) => v === 1 || v === 0);
    return { levels, done: levels.filter((l) => l.result).length, quick: q.length ? { knew: q.filter((v) => v === 1).length, of: q.length } : null };
}

/* Is this item in this level? The Whole Computer's keys are '2:copy', Your Move's 'l2-price'. */

/* A graded sim answer in a teacher's words: the registry item's own `label`, or for a Skills Lab
   'l2-plan' -> "Level 2, Plan it". */
export const skillLabItem = (key, items) => (items && items[key] && items[key].label) || String(key).replace(/^l(\d)-([a-z])([a-z]*)$/i, (x, n, a, b) => `Level ${n}, ${a.toUpperCase()}${b} it`);

/* "Worth five minutes tomorrow": ONE sentence, built from a template and real labels,
   naming the step or scenario with the weakest result. No AI. Null when nothing has been
   recorded yet, so the page says nothing rather than something invented. */
export function worthFiveMinutes(drill, { name = '', lessonName = '' } = {}) {
    if (!drill) return null;
    if (drill.kind === 'lesson') {
        const weakest = drill.checks.slice().sort((a, b) => a.rate - b.rate || b.attempted - a.attempted)[0];
        if (weakest && weakest.rate < 100) {
            return `Only ${weakest.rate}% got "${weakest.label}" on the first try in ${weakest.title}. Walk through ${weakest.title} together and ask the class what they would look for next time.`;
        }
        const stall = drill.steps.slice().sort((a, b) => b.stopped.length - a.stopped.length)[0];
        if (stall && stall.stopped.length) {
            return `${stall.stopped.length} student${stall.stopped.length === 1 ? '' : 's'} stopped at ${stall.title}. Start tomorrow there, together.`;
        }
        return null;
    }
    if (drill.kind === 'challenge') {
        const h = drill.hardest[0];
        if (!h) return null;
        return `${h.riskyShare}% picked the risky answer in Scenario ${h.number}. Put it on the board and ask, "What could go wrong, and how would you know?"`;
    }
    if (drill.kind === 'game') {
        if (!drill.low.length) return null;
        return `${drill.low.length} student${drill.low.length === 1 ? '' : 's'} scored under ${GAME_LOW_PCT}% in ${name || 'this game'}.${lessonName ? ` ${lessonName} teaches what it checks.` : ''}`;
    }
    // Played by level with nothing graded yet (Math with Jodi, AA-227): its steps are not places in a lesson.
    if (drill.kind === 'sim' && drill.levels && !(drill.checks || []).length) return null;
    if (drill.kind === 'sim' && (drill.skillLab || (drill.checks || []).length)) {
        const w = drill.checks.filter((c) => c.answered).sort((a, b) => a.rate - b.rate || b.answered - a.answered)[0];
        return w && w.rate < 100 ? `Only ${w.rate}% got "${w.label || skillLabItem(w.key)}" right on the first try. ${drill.levels ? 'Do that one together on the big screen.' : 'Open it in Present mode and do that part together.'}` : null;
    }
    if (drill.kind === 'sim') {
        const weakest = drill.predictions.slice().sort((a, b) => a.rate - b.rate || b.revealed - a.revealed)[0];
        if (weakest && weakest.rate < 100) {
            return `Only ${weakest.rate}% predicted Step ${weakest.step} before the model showed it. Ask the class what they expected at Step ${weakest.step}, and why.`;
        }
        const stuck = drill.steps.find((x, i) => i > 0 && x.reached < drill.steps[i - 1].reached);
        if (stuck) return `Fewer students got past Step ${stuck.step - 1} than any other step. Try Step ${stuck.step - 1} in Present mode with the whole class.`;
        return null;
    }
    return null;
}

/* The detail line under a student's Quiet / Struggling label: plain facts, never a verdict
   (no "at risk", no "behind"). Built from attentionList()'s facts. */
export function checkInReason(row) {
    const f = row && row.fact;
    if (!f) return '';
    if (f.kind === 'never-started') return "Hasn't started yet";
    if (f.kind === 'all-complete') return 'Finished everything assigned';
    if (f.kind !== 'flags') return '';
    const parts = [];
    if (f.stuck) parts.push(`Stopped at step ${f.stuck.step} of ${f.stuck.stepsTotal} in ${f.stuck.moduleName}${f.stuck.opens > 1 ? `, ${f.stuck.opens} sessions in a row` : ''}`);
    if (f.days != null) parts.push(`No activity ${f.days === 1 ? 'since yesterday' : `in ${f.days} days`}`);
    if (f.tries) parts.push(`${f.tries.right} of ${f.tries.of} right on the first try`);
    return parts.join(' · ');
}

/* THE FREE PLAN'S SOFT LIMIT. Joining is never refused and every student's progress is
   recorded; on the free plan the roster and every figure use the first `limit` students by
   join time. A student with no join time (joined before the join table existed) counts as
   earliest. Pro shows everyone. */
export function capRoster(students = [], { limit, pro }) {
    const ordered = students.slice().sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || String(a.uid).localeCompare(String(b.uid)));
    if (pro || !(limit > 0) || ordered.length <= limit) return { shown: ordered, hidden: [] };
    return { shown: ordered.slice(0, limit), hidden: ordered.slice(limit) };
}

/* Time on task in the last 7 days, from session activeMs (counted only while the tab is in
   use — see /js/telemetry.js). */
export function activeMsThisWeek(sessions = [], now = Date.now()) {
    return timeOnScreen(sessions.filter((x) => x && (now - (toMillis(x.lastSeenAt) || toMillis(x.startedAt))) < ACTIVE_WINDOW_DAYS * DAY));
}

/* THE CHOICE-LEVEL CSV (Pro): one row per student per scored step or scenario. */
export function choiceLevelRows(students = [], metas = []) {
    const rows = [];
    for (const s of students) {
        for (const meta of metas) {
            const choices = choicesFor(s, meta);
            const steps = [...new Set(choices.map((c) => c.step))].sort((a, b) => a - b);
            for (const step of steps) {
                const at = choices.filter((c) => c.step === step);
                const pass = firstPass(choices, step);
                const last = at[at.length - 1];
                const st = stepOf(meta, last);
                if (st.classOnly) continue; // class totals only, never one student's pick (AID1)
                const text = last && last.choiceIndex != null && st.choices && st.choices[last.choiceIndex]
                    ? st.choices[last.choiceIndex].text + (st.old ? ' (earlier version of this lesson)' : '') : '';
                rows.push({
                    student: s.name,
                    module: meta.name,
                    kind: meta.kind,
                    step: step + 1,
                    stepTitle: st.title || '',
                    choice: text,
                    tag: choiceTag(last ? last.score : null) || '',
                    score: last && typeof last.score === 'number' ? last.score : '',
                    tries: at.length,
                    firstTry: pass.length && pass.every((c) => typeof c.score === 'number' && c.score >= 3) ? 'yes' : 'no',
                    at: last && last.ms ? new Date(last.ms).toISOString() : '',
                });
            }
        }
    }
    return rows;
}

/* WATCH + ANSWER VIDEOS (AA-129). One student's progress on one video, from their own
   module_progress/{id} (watch-answer.js writes it: pct, mode, answers {stopId: [optionIds]},
   skipped {stopId: true}, completed), falling back to their sessions for "started" when the
   progress document is missing. Present mode writes nothing for students, so it never
   shows here. */
export function videoProgress(s, it) {
    const p = (s && s.raw && s.raw.progress && s.raw.progress[it.id]) || null;
    const ss = ((s && s.raw && s.raw.sessions) || []).filter((x) => x && x.module === (it.module || it.id));
    const pct = Math.max(0, Math.min(100, Math.round(Number(p && p.pct) || 0)));
    const finished = !!(p && p.completed) || isFinished(ss);
    const answers = (p && p.answers && typeof p.answers === 'object') ? p.answers : {};
    // watch-answer.js saves skipped as a map { stopId: true }; a list is read too.
    const sk = p && p.skipped;
    const skipped = Array.isArray(sk) ? sk : (sk && typeof sk === 'object' ? Object.keys(sk).filter((k) => sk[k] === true) : []);
    return {
        pct: finished ? Math.max(pct, 95) : pct,
        finished,
        started: finished || !!p || ss.length > 0,
        mode: (p && p.mode) || null,
        answers, skipped,
        lastSeen: Math.max(0, toMillis(p && p.lastUpdated), ...ss.map((x) => toMillis(x.lastSeenAt) || toMillis(x.startedAt))),
    };
}

/* The class report for one video. `watch` is its watch.json (stops with options; a check's
   correct ids). Per stop: how many answered, counts per option, % right on a check (exactly
   the correct set), and who skipped (names: a teacher already sees every student's name).
   `talk` is the stop's "Talk about it tomorrow" prompt, shown as written in watch.json. */
export function drillVideo(it, watch, students = []) {
    const prog = students.map((s) => ({ s, v: videoProgress(s, it) }));
    const stops = ((watch && watch.stops) || []).map((st, i) => {
        const counts = Object.fromEntries((st.options || []).map((o) => [o.id, 0]));
        let answered = 0, right = 0;
        const skippedBy = [];
        for (const { s, v } of prog) {
            const a = v.answers[st.id];
            if (Array.isArray(a) && a.length) {
                answered += 1;
                for (const id of a) if (id in counts) counts[id] += 1;
                if (st.kind === 'check') {
                    const want = new Set(st.answer || []);
                    if (a.length === want.size && a.every((id) => want.has(id))) right += 1;
                }
            } else if (v.skipped.includes(st.id)) skippedBy.push(s.name || 'A student');
        }
        return {
            n: i + 1, id: st.id, kind: st.kind, at: st.t, label: st.label || null, prompt: st.prompt, talk: st.talk || null,
            options: (st.options || []).map((o) => ({ id: o.id, text: o.text, count: counts[o.id], correct: st.kind === 'check' && (st.answer || []).includes(o.id) })),
            answered, right: st.kind === 'check' ? right : null,
            pctRight: st.kind === 'check' && answered ? Math.round((100 * right) / answered) : null,
            skippedBy,
        };
    });
    const started = prog.filter(({ v }) => v.started);
    const quartiles = [25, 50, 75, 95].map((q) => ({ q, n: prog.filter(({ v }) => v.pct >= q).length }));
    const rows = prog.map(({ s, v }) => ({ uid: s.uid, name: s.name, pct: v.pct, finished: v.finished, started: v.started, mode: v.mode,
        stopsAnswered: Object.keys(v.answers).filter((k) => Array.isArray(v.answers[k]) && v.answers[k].length).length }))
        .sort((a, b) => (b.started - a.started) || String(a.name).localeCompare(String(b.name)));
    return {
        kind: 'video', n: students.length, started: started.length,
        finished: prog.filter(({ v }) => v.finished).length,
        avgPct: started.length ? Math.round(started.reduce((t, { v }) => t + v.pct, 0) / started.length) : 0,
        quartiles, stops, rows,
    };
}

/* FIRST TRIES, ONE ITEM, THE CLASS (AA-80): metrics.js firstTries() over each student's
   telemetry `choice` events for the item's module, whatever the module (it needs no
   module-data.js entry, only meta.scenarioIndex and meta.correct or meta.score).
   { learners, tries, right }: learners with at least one graded first try, and the totals.
   null when no student's events could be read (a teacher without the drill-down grant). */
export function firstTryForItem(students = [], it) {
    if (!it) return null;
    const known = students.filter((s) => s && Array.isArray(s.events));
    if (!known.length) return null;
    let learners = 0, tries = 0, right = 0;
    for (const s of known) {
        const f = firstTryFigures(firstTries(s.events, it.module || it.id));
        if (!f.tries) continue;
        learners += 1; tries += f.tries; right += f.right;
    }
    return { learners, tries, right };
}

/* ═════════════════════════════════════════════════════════════════════════════
   ONE ITEM, ONE STUDENT (moved here from teacher.js, AA-40, 2026-11-30)

   Mission Control's itemOf()/statusFor()/build() and the Friday class report email
   (functions/weekly-report.js, which runs a synced copy of this file) both use these, so a
   teacher's dashboard and their email can never disagree about what "finished" means or
   which sentence is "worth five minutes".
   ═════════════════════════════════════════════════════════════════════════════ */

/* What Mission Control knows about one assignable id: its registry entry, shaped. */
export function itemFromRegistry(entry, id, moduleData = {}) {
    if (!entry) return { id, name: (moduleData[id] && moduleData[id].name) || id, type: 'lab', kind: 'lab', minutes: 0, stepsTotal: 0, gameNames: [] };
    // An Español story is tracked like a simulation (buildCatalog), matched by its module id
    // only: every story shares the 'espanol' stream.
    // A Watch + Answer video (AA-129) likewise: assigned as a sim, its status read from the
    // student's module_progress/{id}, and every episode shares the 'video' stream.
    const story = entry.type === 'story';
    const video = entry.type === 'video';
    return {
        id, name: entry.name, type: story || video ? 'sim' : entry.type, kind: story ? 'story' : SHELF_KIND[entry.shelf] || entry.type, url: entry.url,
        ...(entry.shelf === 'schoolhouse' ? { subject: entry.subject } : {}),
        // The telemetry module its sessions and events carry (registry telemetryModule, else id).
        module: entry.telemetryModule || id,
        minutes: entry.type === 'game' ? GAME_MINUTES : (Number(entry.durationMinutes) || 15),
        // The time as people read it: "About 10 min a topic" (registry `minutes`), else "15 min".
        ...((entry.type === 'challenge' || entry.course) && entry.minutes ? { minutesText: entry.minutes } : {}),
        ...(entry.course ? { course: true } : {}),   // an Español course: its own report (AA-268)
        stream: story || video ? null : entry.stream, eventPrefix: entry.eventPrefix, stepsTotal: Number(entry.stepsTotal) || 0,
        ...(entry.simulationId ? { simulationId: entry.simulationId } : {}),
        gameNames: entry.gameNames || [], defaultDestination: entry.defaultDestination || null,
        // The registry's mastery rule (metrics.js), or null: "not measured yet".
        mastery: masteryRule(entry),
        ...(video ? { series: entry.series || null } : {}),
        // A Skills Lab (AA-166): its report counts each on-your-own item.
        // So does a sim whose items name catalog skills (AA-216).
        ...(entry.shelf || (entry.type === 'sim' && isRoundItems(entry.items)) ? { items: entry.items || null, present: entry.present === true } : {}),
        ...(Array.isArray(entry.levels) ? { levels: entry.levels, levelsCount: entry.levelsCount || 'skills' } : {}),
    };
}

/* Finished / started / a short label, for one student and one item (itemFromRegistry).
   `mastered` (metrics.js isMastered) is true / false for an item with a mastery rule (the
   Challenges) and null for everything else: "not measured yet". */
export function itemStatus(s, it) {
    const st = itemStatusOnly(s, it);
    // AA-192: no finish and no saved place, for a student whose activity we don't record: unknown.
    if (s && s.activityOff && !st.started) return { ...st, label: ACTIVITY_OFF.unknown, unknown: true };
    if (!it.mastery) return st;
    const scores = ((s.raw && s.raw.scores) || []).filter((x) => (it.gameNames || []).includes(x.gameName));
    return { ...st, mastered: isMastered(it, scores) };
}
/* When a student who has finished this item finished it (ms): their first finished play, or, for
   an item whose plays carry no finish (a game: played is done), the last time they were on it. */
export function finishedAt(s, it) {
    const raw = (s && s.raw) || {};
    const names = it.gameNames || [];
    const when = (x) => toMillis(x.lastUpdated) || toMillis(x.lastSeenAt) || toMillis(x.timestamp) || toMillis(x.startedAt) || 0;
    const plays = [
        ...(it.type === 'sim' ? simSessionsOf(s, it) : (raw.sessions || []).filter((x) => x && x.module === (it.module || it.id))),
        ...(raw.scores || []).filter((x) => x && names.includes(x.gameName)),
    ];
    const p = (it.kind === 'video' && raw.progress && raw.progress[it.id]) || finishRecord(s, it.id);
    if (p) plays.push({ ...p, completed: p.completed === true || p.finished === true });
    const fin = plays.filter((x) => isFinished([x])).map(when).filter(Boolean);
    return fin.length ? Math.min(...fin) : Math.max(0, ...plays.map(when));
}
function itemStatusOnly(s, it) {
    if (it.kind === 'video') {
        const v = videoProgress(s, it);
        return { done: v.finished, started: v.started, label: v.finished ? 'Finished' : (v.started ? `${v.pct}% watched` : 'Not started') };
    }
    if (it.type === 'sim') {
        const p = simProgress(s, it);
        // Played by level, in any order (AA-220): a student on their first level has started.
        const lv = levelsOf(s, it);
        // One level is all that was asked for (AA-262): that level finished is the assignment finished.
        const asked = lv && s && s.mine && s.mine.mode && lv.levels.find((l) => l.slug === s.mine.mode[it.id]);
        if (asked) return { done: !!asked.result, started: !!asked.result || p.sessions > 0 || lv.done > 0, label: asked.result ? `Finished ${asked.name}` : p.sessions > 0 || lv.done > 0 ? 'Started' : 'Not started' };
        if (lv) return { done: p.completed, started: p.completed || p.sessions > 0 || lv.done > 0 || !!lv.quick, label: p.completed ? 'Finished' : (lv.done ? `${lv.done} of ${lv.levels.length} levels` : p.sessions > 0 || lv.quick ? 'Started' : 'Not started') };
        return { done: p.completed, started: p.maxStep > 0, label: p.completed ? 'Finished' : (p.maxStep ? `Step ${p.maxStep} of ${it.stepsTotal}` : 'Not started') };
    }
    if (it.type === 'game') {
        const g = (s.games || []).find((x) => x.id === it.id);
        if (g && g.soe && g.soe.bestMatches != null) return { done: true, started: true, label: `Best ${g.soe.bestMatches} of ${g.soe.rounds}` };
        const done = !!g || !!finishRecord(s, it.id);   // AA-192: or their own finish record
        return { done, started: done, label: g && g.bestPct != null ? `Best ${g.bestPct}%` : (done ? 'Played' : 'Not played') };
    }
    const m = s.modules && s.modules[it.id];
    if (m && m.topics && !m.completed && topicsLabel(m.topics)) return { done: false, started: true, label: topicsLabel(m.topics), topics: m.topics };
    if (m) return { done: m.completed, started: m.maxStep > 0, label: m.completed ? 'Finished' : (m.maxStep ? `Step ${m.maxStep} of ${m.meta.stepsTotal}` : 'Not started') };
    // A lesson Mission Control has no step data for: completion comes from game_scores, or,
    // for a module that reports only through telemetry (the contract, AA-80: init, step,
    // choice, complete and its registry row), from its own sessions.
    const scores = (s.raw && s.raw.scores) || [];
    const sessions = ((s.raw && s.raw.sessions) || []).filter((x) => x && x.module === (it.module || it.id));
    const done = isFinished(scores.filter((x) => it.gameNames.includes(x.gameName))) || isFinished(sessions);
    const started = done || scores.some((x) => it.gameNames.includes(x.gameName)) || sessions.some((x) => (Number(x.maxStep) || 0) > 0 || x.completed === true);
    return { done, started, label: done ? 'Finished' : (started ? 'In progress' : 'Not started') };
}

/* One student's effective assignment from the class document and their extras. `modules` is
   everything assigned; `trackable` the subset module-data.js has step data for. */
export function assignmentForStudent(classroom = {}, extras = null, moduleData = {}) {
    const merged = effectiveAssignment({
        classModules: Array.isArray(classroom.assignedModules) ? classroom.assignedModules : [],
        classGames: Array.isArray(classroom.assignedGames) ? classroom.assignedGames : [],
        classSims: Array.isArray(classroom.assignedSims) ? classroom.assignedSims : [],
        extras,
    });
    // How each item is asked for (AA-262): one level of a game played by level, or a video's mode. The class's word for what
    // the whole class has, the student's own for the rest.
    const classIds = new Set([...(classroom.assignedModules || []), ...(classroom.assignedGames || []), ...(classroom.assignedSims || [])]);
    const mode = { ...((extras && extras.mode) || {}) };
    for (const id of classIds) { const v = (classroom.assignedMode || {})[id]; if (v) mode[id] = v; else delete mode[id]; }
    return { ...merged, mode, trackable: merged.modules.filter((id) => moduleData[id]) };
}

/* buildStudent() plus what every Mission Control view reads: the raw documents, the
   assignment, game summaries, last seen anywhere (simulations included) and this week's time.
   raw = { row, scores, attempts, progress, sessions, gameSessions, events? }: `events` is the
   student's telemetry events, or null when they cannot be read (it becomes s.events).
   `itemFor(id)` (itemFromRegistry's shape) lets Struggling read assigned stories and
   simulations as well as the step-tracked modules. */
export function studentFromRaw(raw, mine, moduleData, now = Date.now(), itemFor = null) {
    const s = buildStudent({
        row: raw.row, assigned: mine.trackable, moduleData,
        scores: raw.scores, attempts: raw.attempts, progress: raw.progress,
        sessions: raw.sessions, gameSessions: raw.gameSessions,
    }, now);
    s.raw = raw;
    s.mine = mine;
    s.games = summarizeGameSessions(raw.gameSessions);
    s.lastSeen = Math.max(s.lastActive || 0, ...raw.sessions.map((x) => toMillis(x.lastSeenAt) || toMillis(x.startedAt)));
    s.weekMs = activeMsThisWeek(raw.sessions, now);
    if (raw.events !== undefined) s.events = raw.events;
    return Object.assign(s, studentFlags(s, { itemFor }, now));
}

/* The drill-down for one item, exactly as Mission Control's Reports compute it (lesson,
   Challenge, game or simulation). Null for an Español story (its report needs the story's
   report.json) and for a lesson with no step data. */
export function drillFor(it, students, moduleData = {}) {
    if (!it || it.kind === 'story') return null;
    if (it.kind === 'video') return null;   // drillVideo needs the video's watch.json
    if (it.type === 'sim') return drillSim(it, students);
    if (it.type === 'game') return drillGame(it.id, students);
    const meta = moduleData[it.id];
    if (!meta) return null;
    return it.type === 'challenge' ? drillChallenge(meta, students) : drillLesson(meta, students);
}

/* THE WEEK, FOR ONE CLASS (the Friday report email, AA-40). Pure: students are
   studentFromRaw() shapes for EVERYONE who joined (the cap is applied here, as Mission
   Control applies it); `items` maps id → itemFromRegistry(); `lessonFor(gameItem)` names the
   lesson a game points to (worthFiveMinutes says it). Returns null when no shown student
   did anything in the window, so the caller sends nothing for this class.

   "Active this week" is metrics.js isActive (a session or a saved score inside the window;
   module progress alone no longer counts, AA-77). "Played" is an item with a session
   (or a saved score / progress for a lesson) inside the window. The "worth five minutes"
   sentence is worthFiveMinutes() for the played item most students touched this week that
   has one, computed over the whole shown class, as its Reports page would. */
export function weekForClass({ students = [], items = {}, moduleData = {}, pro = false, limit = 30, lessonFor = () => null }, now = Date.now()) {
    const since = now - ACTIVE_WINDOW_DAYS * DAY;
    const inWeek = (ms) => ms >= since && ms <= now + DAY;
    const weekSessions = (s) => ((s.raw && s.raw.sessions) || []).filter((x) => x && inWeek(toMillis(x.lastSeenAt) || toMillis(x.startedAt)));
    const touched = (s) => {
        const ids = new Set();
        for (const x of weekSessions(s)) {
            for (const [id, it] of Object.entries(items)) {
                const meta = moduleData[id];
                if (x.module === id || x.module === it.module || (meta && x.module === meta.slug) || (it.kind !== 'story' && it.stream && x.stream === it.stream && it.type === 'sim')) ids.add(id);
            }
        }
        for (const [id, it] of Object.entries(items)) {
            const meta = moduleData[id];
            // With activity off (AA-192) a game's or simulation's finish record is all there is.
            const p = s.raw && s.raw.progress && ((meta && s.raw.progress[meta.slug]) || (s.activityOff && s.raw.progress[id]));
            if (p && inWeek(toMillis(p.lastUpdated))) ids.add(id);
            if (((s.raw && s.raw.scores) || []).some((x) => (it.gameNames || []).includes(x.gameName) && inWeek(toMillis(x.lastUpdated)))) ids.add(id);
        }
        return ids;
    };
    // Active this week is metrics.js's definition, the same as Insider's and Mission Control's.
    const activeIn = (list) => list.filter((s) => isActive(learnerRecord(s), now, ACTIVE_WINDOW_DAYS));

    const { shown, hidden } = capRoster(students, { limit, pro });
    const active = activeIn(shown);
    if (!active.length) return null;
    const hiddenActive = activeIn(hidden).length;

    const counts = new Map();
    for (const s of active) for (const id of touched(s)) counts.set(id, (counts.get(id) || 0) + 1);
    const played = [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || String(items[a[0]].name).localeCompare(String(items[b[0]].name)))
        .map(([id, players]) => {
            const it = items[id];
            const st = shown.map((s) => itemStatus(s, it));
            return {
                id, name: it.name, type: it.type, kind: it.kind, players,
                finished: st.filter((x) => x.done).length,
                started: st.filter((x) => x.started).length,
                n: shown.length,
                // Graded first tries across the class, from the events read for the email
                // (null when none could be read). Data only: the email does not print it yet.
                firstTry: firstTryForItem(shown, it),
            };
        });

    let worth = null;
    for (const p of played) {
        const it = items[p.id];
        const sentence = worthFiveMinutes(drillFor(it, shown, moduleData), { name: it.name, lessonName: it.type === 'game' ? (lessonFor(it) || '') : '' });
        if (sentence) { worth = { id: p.id, name: it.name, text: sentence }; break; }
    }
    // Quiet and Struggling across everyone shown: the same students and the same function as
    // Mission Control's roster counts (flagCounts).
    return { active: active.length, n: shown.length, hiddenActive, played, worth, ...flagCounts(shown) };
}
