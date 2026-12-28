// Insider's rollups (2026-11-28): a scheduled job (Monday and Thursday 09:00 UTC since AA-112;
// hourly before, which used up the read budget) that reads EVERY document (paged, no caps)
// and writes the figures Insider's list pages and Mission Control show, so those pages read
// a handful of small documents instead of tens of thousands.
//
// Written (all under artifacts/{appId}/):
//   insider_summary/overview     accounts, activity, per-range tiles, the courses table
//   insider_summary/games        every game, per range
//   insider_summary/simulations  every simulation, per range
//   insider_summary/espanol      every Español story, per range
//   insider_summary/sources      where visits came from, per range; the landing lead's figures (AA-174)
//   insider_summary/teachers     the teacher funnel, and where each teacher stopped
//   insider_summary/learning     Embarque -> Aduana growth, Presentar, rubric taps (aggregates)
//   insider_summary/blog         How I build articles: views, reads, votes, try clicks, the
//                                sessions they started and the teachers they signed up (AA-41);
//                                per article, views by day, source group and device (BL1, AA-103)
//   insider_summary/today        Insider's Today page (AA-72): five figures for the last 7 days
//                                beside the same figures a week earlier, and the busiest modules
//   insider_daily/{yyyy-mm-dd}   one document per UTC day: visits, completions, time, mixes
//   class_summary/{code}         one per class, for Mission Control's first paint
//   insider_summary/learners     BI1 (AA-121): the students behind each module tile (uids and
//                                counts, no names), for Insider's drill-down lists
//   insider_people/{chunk}       ON1 (AA-100): one row per non-test profile, at most 400 rows a
//                                document: Joined, Last active, Visits and the onboarding steps
//                                with dates, for Insider -> People. Counts only (peopleRows).
//
// RANGES. Insider's range picker (7d / 30d / 90d / All) cannot be applied to a stored total,
// so every range-dependent figure is stored four times, keyed '7', '30', '90' and '0' (all).
//
// TEST DATA NEVER COUNTS in the documents above. Test accounts (users/{uid}.isTest), rows
// carrying isTest: true and ?src=test visits are left out of every figure. A SECOND VARIANT
// WITH TEST DATA (AA-77) is written beside them as insider_summary/test_<name> (test_overview,
// test_games, ..., test_meta), from the same compute() with withTest on; Insider's "Show test
// data" toggle switches its list pages to that variant. insider_daily and class_summary are
// only ever written without test data. The rollup is the only producer of list-page figures:
// Insider no longer recomputes them in the browser.
//
// THE DEFINITIONS ARE metrics.js's (AA-77). Active, new, finished, mastered and time on screen
// come from public/js/metrics.js (functions/shared/metrics.mjs), passed in as catalog.metrics
// by buildCatalog(). Nothing here defines them again; Mission Control's derive.js and the
// Friday email call the same functions.
//
// NOR DOES TEACHER ACTIVITY (AA-68). A row whose uid is a teacher's profile, or that says
// role: 'teacher', is left out of every learner figure (sessions of every stream, scores,
// progress, launches, feedback, events), with the rule Insider's live view uses
// (teacherActivity in insider-registry.mjs). Accounts, the teacher funnel and Blog sign-ups
// still count teachers. meta.teacherRowsDropped says how many rows were left out. Days older
// than 35 in insider_daily are not rewritten, so they keep any teacher visits they had.
//
// PRIVACY. insider_summary/* and insider_daily/* are admin-read-only (firestore.rules #17).
// class_summary/{code} is readable by that class's own teacher and holds counts only: no
// name, no uid, nothing a student typed. Nothing here is readable by a student.
'use strict';

const { latestPerStudent, savedMs } = require('./ratings');
const TOTALS = require('./totals');   // AA-193: insider_totals, what an AI tool may read

const DAY = 86400000;
const RANGES = [7, 30, 90, 0];
// Fewer solo-finishing STUDENTS than this in a range and Learning's "Rating rate" says "—"
// (RT1, AA-101; students, not plays, since AA-119).
const MIN_RATE_FINISHES = 5;
// THE RATING RULE (AA-119, 2026-12-18; docs/ratings.md): a rating is a whole number from 1 to 5,
// the rule AuthCore.isRating applies before anything is saved. A stored value outside it (a 0
// written for a comment sent with no star, before AA-119) is not a rating: compute() drops it
// once, where feedback comes in, and counts it in ratingsIgnored for Data health. A comment-only
// row (rating null) keeps its comment and never counts toward an average.
const isRating = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5;
// THE INTEGRITY RULES (AA-119). For every module and range: raters <= soloFinishers <= finished
// <= learners, and an average rating is null or between 1 and 5. Each break is one plain-English
// line. Used by the rollup (Insider → Ops → Data health), scripts/check-invariants.js and
// functions/test/rollups.test.js, so all three hold the same rules.
// v1.19's quiet-module rule rides along: 5+ students finished on their own in the last 7 days
// and nobody rated it.
const RANGE_WORDS = { 7: 'in 7 days', 30: 'in 30 days', 90: 'in 90 days', 0: 'all time' };
function ratingIntegrity(rows) {
    const alarms = [];
    (rows || []).forEach((m) => {
        Object.entries(m.ranges || {}).forEach(([r, x]) => {
            const when = RANGE_WORDS[r] || `range ${r}`;
            const raters = x.raters || 0, solo = x.soloFinishers || 0, fin = x.finished || 0, ls = x.learners || 0;
            const add = (kind, text) => alarms.push({ module: m.id, name: m.name, range: Number(r), kind, text });
            if (raters > solo) add('raters', `${m.name}: ${raters} rated but only ${solo} finished on their own ${when}`);
            if (solo > fin) add('solo', `${m.name}: ${solo} finished on their own but only ${fin} finished ${when}`);
            if (fin > ls) add('finished', `${m.name}: ${fin} finished but only ${ls} learners ${when}`);
            if (x.rating !== null && x.rating !== undefined && !(x.rating >= 1 && x.rating <= 5)) add('average', `${m.name}: an average rating of ${x.rating} ${when} (must be 1 to 5)`);
        });
        const w = (m.ranges || {})[7];
        if (w && (w.soloFinishers || 0) >= 5 && !(w.ratingCount || 0)) alarms.push({ module: m.id, name: m.name, range: 7, kind: 'quiet', text: `${m.name}: ${w.soloFinishers} students finished on their own, 0 rated in 7 days` });
    });
    return alarms;
}
// TODAY'S RULES (AA-125, 2026-12-19). This week's Finishes is >= the finished count of any one
// module in Busiest modules (both are 7-day figures from the same run), and every module listed
// there is a registry module (never the Help Center). Used by the rollup (Insider → Ops → Data
// health), scripts/check-invariants.js [today] and the tests, so all three hold the same rules.
// `known`: registryModuleIds(catalog).
function registryModuleIds(catalog) {
    const ids = new Set();
    const add = (x) => { if (x) ids.add(safeKey(x)); };
    (catalog.COURSES || []).forEach((c) => { add(c.id); add(c.registryId); });
    (catalog.OFF_FUNNEL_COURSES || []).forEach((c) => { add(c.id); add(c.registryId); });
    (catalog.GAMES || []).forEach((g) => add(g.module));
    (catalog.SIMS || []).forEach((x) => { add(x.id); add(x.stream); });
    (catalog.ESPANOL || []).forEach((x) => add(x.module));
    (catalog.VIDEOS || []).forEach((x) => add(x.module));
    return ids;
}
function todayIntegrity(today, known) {
    const alarms = [];
    if (!today || !today.figures) return alarms;
    const fin = (today.figures.finishes && today.figures.finishes.cur) || 0;
    (today.busiest || []).forEach((b) => {
        if (!known.has(b.module)) alarms.push({ module: b.module, name: b.name, kind: 'not-a-module', text: `Today lists "${b.name}" in Busiest modules, but it is not a module in the registry` });
        if ((b.finished || 0) > fin) alarms.push({ module: b.module, name: b.name, kind: 'finishes', text: `Today: ${b.name} has ${b.finished} finished this week, but This week's Finishes is only ${fin}` });
    });
    return alarms;
}
const MIN_CLASS = 5;   // the Learning page hides any class smaller than this

const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis() : t.seconds ? t.seconds * 1000 : 0);
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
// Is e the simulation's `<prefix>_<name>` event, under its prefix today or its first version's (registry oldEventPrefix, AA-291)?
const simEvent = (sim, name, e) => e.event === `${sim.prefix}_${name}` || (!!sim.oldPrefix && e.event === `${sim.oldPrefix}_${name}`);
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const isTestVisit = (x) => !!(x && x.source && String(x.source.src || '').startsWith('test'));
const safeKey = (k) => String(k).replace(/[.~*/[\]]/g, '_').slice(0, 80) || 'unknown';
const SAVE_DOMAIN = '@save.allgoodacademy.com';
/* WHO IS A TEACHER (ON1 follow-up, 2026-12-11): the teacher funnel, People's teacher rows and
   their onboarding steps, everywhere the rollup asks. Someone is a teacher when they
     - have role 'teacher' (set when they make a class), or accepted the teacher terms, or own a
       class; or
     - finished a TEACHER SIGN-IN since the identity reset (2026-11-23), which lands on the
       terms screen: a real Google or email sign-in (not a save code) on a non-guest profile,
       not a pre-2026-11 student account (ageTier, recruitCode), whose Auth account last signed
       in on or after the reset. Since the reset only teachers sign in: a student who saves
       keeps isGuest true, and a save code is a save.allgoodacademy.com address.
   Before this, any non-guest profile with an email counted, and 174 of the 185 "teachers" were
   students who had signed in with Google before the reset (scripts/report-teacher-funnel.js).
   `acct` is the Auth account as the rollup reads it ({lastSignInMs, providers, email}); without
   it (the Auth read failed) only the first rule applies. */
const IDENTITY_RESET_MS = Date.parse('2026-11-23T00:00:00Z');
function isTeacherAccount(u, ownsClass, acct = null) {
    if (!u) return false;
    if (u.role === 'teacher' || !!u.teacherConsent || !!ownsClass) return true;
    if (!acct || u.isGuest !== false || u.ageTier || u.recruitCode) return false;
    const email = String(u.email || acct.email || '');
    const real = (acct.providers || []).some((p) => p === 'google.com' || p === 'password');
    return real && !!email && !email.endsWith(SAVE_DOMAIN) && (acct.lastSignInMs || 0) >= IDENTITY_RESET_MS;
}

/* HOW SOMEONE SIGNS IN: 'google' | 'code' (a save code) | 'email' | 'guest' (anonymous, never
   saved). People's rows and Insider's New users panel (functions/new-users.js, AA-112) both
   use it. `acct` is the Auth account as the rollup reads it ({providers, email}) or null. */
function viaOf(u, acct) {
    const p = (acct && acct.providers) || [];
    if (p.includes('google.com')) return 'google';
    const email = String((acct && acct.email) || (u && u.email) || '');
    if (email.endsWith(SAVE_DOMAIN)) return 'code';
    if (email && !(u && u.isGuest === true)) return 'email';
    return 'guest';
}

function userType(u) {
    if (u.role === 'teacher') return 'Teacher';
    if (u.ageTier === 'under13') return 'Learner Recruit';
    if (u.ageTier === '13plus' || (u.email && !u.isGuest)) return '13+ Account';
    return 'Guest';
}
const GENERIC_NAMES = ['Agent Learner', 'Guest', 'Learner', 'Agent', 'Anonymous'];
// AA-186 (IC1): a link one teacher sent another (/dashboard/invite-core.js linkFor) is a source of
// its own, "teacher-invite". A visit that also says ?src= is that source (?src=test stays a test).
const inviteKey = (o) => (!o.src && o.utmSource === 'teacher' && o.utmMedium === 'invite' ? 'teacher-invite' : '');
function sourceKey(s) {
    const o = s.source;
    if (!o || typeof o !== 'object') return 'not recorded';
    return inviteKey(o) || o.src || o.utmSource || (o.refHost ? `site: ${o.refHost}` : 'direct');
}
// The school term a date falls in: August to December, or January to July.
function termStart(ms) {
    const d = new Date(ms), y = d.getUTCFullYear();
    return Date.UTC(y, d.getUTCMonth() >= 7 ? 7 : 0, 1);
}

// ---------------------------------------------------------------------------------------
// compute(): pure. Everything read from Firestore goes in, every document to write comes out.
// ---------------------------------------------------------------------------------------
// withTest: the "Show test data" variant. Test accounts and visits count like any other.
function compute(raw, catalog, now, { withTest = false } = {}) {
    const { COURSES, OFF_FUNNEL_COURSES, SIMS, ESPANOL, GAMES } = catalog;
    const VIDEOS = catalog.VIDEOS || [];
    const M = catalog.metrics;
    const since = (r) => (r ? now - r * DAY : 0);

    // ---- test data out, once (unless this is the with-test variant) ----
    const testUids = new Set(withTest ? [] : raw.users.filter((u) => u.isTest === true).map((u) => u.uid));
    const testSessions = new Set();
    if (!withTest) raw.sessions.forEach((s) => { if (s.isTest === true || testUids.has(s.uid) || isTestVisit(s)) testSessions.add(s.sessionId || s.id); });
    const real = withTest ? () => true : (x) => !(x.isTest === true || testUids.has(x.uid) || isTestVisit(x) || (x.sessionId && testSessions.has(x.sessionId)));
    const users = raw.users.filter((u) => !testUids.has(u.uid));
    // A learner (metrics.js): not a teacher, not a test account; in the with-test variant a
    // test account is a learner like any other.
    const isLearner = (u) => M.isLearner(withTest ? { role: u.role } : u);

    // ---- teacher activity out, once (AA-68): the shared rule in insider-registry.mjs ----
    // A teacher previewing a Lab or presenting a story is not a learner. Their rows leave
    // every learner figure here; `users` keeps teachers, so accounts, the teacher funnel and
    // Blog sign-ups still see them.
    const T = catalog.teacherActivity(users, raw.sessions.filter(real));
    const teacherHidden = { users: T.uids.size, sessions: 0, rows: 0 };
    const keep = (kind) => (x) => { if (!real(x)) return false; if (!T.isTeacherRow(x)) return true; teacherHidden.rows++; if (kind === 'sessions') teacherHidden.sessions++; return false; };
    const sessionsAll = raw.sessions.filter(keep('sessions')).map((s) => ({ ...s, startMs: toMs(s.startedAt), lastMs: toMs(s.lastSeenAt) }));
    const scoresAll = raw.scores.filter(keep()).map((s) => ({ ...s, ms: toMs(s.lastUpdated) }));
    const launches = raw.launches.filter(keep()).map((l) => ({ ...l, ms: toMs(l.timestamp) }));
    const progress = raw.progress.filter(keep()).map((p) => ({ ...p, ms: toMs(p.lastUpdated) }));
    // RATINGS (RT3, AA-105): each student's latest row per gameName only (functions/ratings.js),
    // so rows from before one-document-per-module never double-count; `ms` is its last save.
    // AA-119: a stored value that is not a rating (isRating) becomes null here, so no figure
    // below can count it; ratingsIgnored says how many there were (Data health).
    const feedbackIn = raw.feedback.filter(keep());
    const ratingsIgnored = feedbackIn.filter((f) => f && f.rating !== null && f.rating !== undefined && !isRating(f.rating)).length;
    const feedback = latestPerStudent(feedbackIn).map((f) => ({ ...f, rating: isRating(f.rating) ? f.rating : null, ms: savedMs(f) }));
    const events = raw.events.filter(keep());

    // ---- the funnel split (stream 'core' only), as on Insider ----
    const offNames = new Set([...OFF_FUNNEL_COURSES.flatMap((c) => c.gameNames), ...ESPANOL.flatMap((s) => s.gameNames)]);
    const byGameName = {}, byLaunchName = {}, bySlug = {};
    COURSES.forEach((c) => { c.gameNames.forEach((n) => { byGameName[n] = c; }); c.launchNames.forEach((n) => { if (!byLaunchName[n]) byLaunchName[n] = c; }); bySlug[c.id] = c; });
    const sessions = sessionsAll.filter((s) => (s.stream || 'core') === 'core');
    const scores = scoresAll.filter((s) => !offNames.has(s.gameName));
    sessions.forEach((s) => { s.course = bySlug[s.module] || byGameName[s.gameName] || null; });
    scores.forEach((s) => { s.course = byGameName[s.gameName] || null; });
    launches.forEach((l) => { l.course = byLaunchName[l.courseName] || null; });
    progress.forEach((p) => { p.course = bySlug[p.slug] || null; });
    feedback.forEach((f) => { f.course = byGameName[f.gameName] || null; });

    // ---- per-user status per course (the same rules as Insider's buildUserIndex) ----
    // rec: the learner's record for metrics.js (every stream's sessions and every score).
    const U = new Map();
    const ensure = (uid) => { if (!U.has(uid)) U.set(uid, { uid, orphan: true, rec: { sessions: [], scores: [] }, st: {} }); return U.get(uid); };
    users.forEach((u) => U.set(u.uid, { ...u, orphan: false, lastLoginMs: toMs(u.lastLogin), rec: { sessions: [], scores: [] }, st: {} }));
    sessionsAll.forEach((s) => ensure(s.uid).rec.sessions.push(s));
    scoresAll.forEach((s) => ensure(s.uid).rec.scores.push(s));
    const progressBy = new Map();
    progress.forEach((p) => { if (!progressBy.has(p.uid)) progressBy.set(p.uid, []); progressBy.get(p.uid).push(p); });
    users.forEach((u) => U.get(u.uid).rec.scores.push(...M.progressAsScores(u, progressBy.get(u.uid))));   // AA-192
    const st = (u, c) => (u.st[c.id] || (u.st[c.id] = { status: 'not_started', best: null, step: 0, lastMs: 0, scores: [] }));
    launches.forEach((l) => { const u = ensure(l.uid); if (l.course) { const x = st(u, l.course); x.lastMs = Math.max(x.lastMs, l.ms); } });
    scores.forEach((s) => {
        const u = ensure(s.uid);
        const c = s.course; if (!c) return;
        const x = st(u, c);
        if (x.status !== 'completed') x.status = 'in_progress';
        if (M.isFinished(s)) x.status = 'completed';
        x.scores.push(s);
        const sc = c.scoreOf(s); if (sc !== null) x.best = x.best === null ? sc : Math.max(x.best, sc);
        x.lastMs = Math.max(x.lastMs, s.ms);
    });
    progress.forEach((p) => {
        const u = ensure(p.uid);
        const c = p.course; if (!c) return;
        const x = st(u, c);
        if (x.status === 'not_started') x.status = 'in_progress';
        x.step = Math.max(x.step, c.progressStep(p)); x.lastMs = Math.max(x.lastMs, p.ms);
    });
    sessions.forEach((s) => {
        const u = ensure(s.uid);
        const c = s.course; if (!c) return;
        const x = st(u, c);
        if (x.status === 'not_started') x.status = 'in_progress';
        if (M.isFinished(s)) x.status = 'completed';
        x.step = Math.max(x.step, s.maxStep || 0); x.lastMs = Math.max(x.lastMs, s.lastMs, s.startMs);
    });
    // Mastered: true / false for a course with a mastery rule (Challenges), else null.
    U.forEach((u) => Object.entries(u.st).forEach(([id, x]) => { if (x.status === 'completed') x.step = bySlug[id].stepsTotal; x.mastered = M.isMastered(bySlug[id], x.scores); }));

    // ---- OVERVIEW ----
    const people = [...U.values()].filter((u) => !u.orphan);
    const learners = people.filter(isLearner);
    const byType = {}; people.forEach((u) => bump(byType, userType(u)));
    const scoreIds = new Set(scores.map((s) => s.sessionId));
    const gameModules = new Set(GAMES.map((g) => g.module)), gameNames = new Set(GAMES.flatMap((g) => g.gameNames));
    const simStreams = new Set(SIMS.map((s) => s.stream));
    const isLesson = (c) => !!c && c.type === 'lab';
    const sessByUid = new Map();
    sessions.forEach((s) => { if (!sessByUid.has(s.uid)) sessByUid.set(s.uid, []); sessByUid.get(s.uid).push(s.startMs); });
    // A dashboard launch within five minutes of that learner's session is the same visit.
    const loneLaunches = launches.filter((l) => !(sessByUid.get(l.uid) || []).some((t) => Math.abs(t - l.ms) < 5 * 60e3));
    // Finishes in [a, b): a finished score on a funnel course, plus a finished core session
    // with no score row (the Overview's Completions: the core funnel only).
    // Today's Finishes counts every module (finishPlaysIn, AA-125), not this.
    const finishesIn = (a, b = Infinity) => scores.filter((s) => s.course && M.isFinished(s) && s.ms >= a && s.ms < b).length
        + sessions.filter((s) => s.startMs >= a && s.startMs < b && M.isFinished(s) && !scoreIds.has(s.sessionId)).length;
    const ranges = {};
    for (const r of RANGES) {
        const a = since(r);
        const sr = sessions.filter((s) => s.startMs >= a), lr = launches.filter((l) => l.ms >= a);
        const rated = feedback.filter((f) => isRating(f.rating) && f.ms >= a);
        const allIn = sessionsAll.filter((s) => s.startMs >= a);
        ranges[r] = {
            sessions: sr.length, launches: lr.length, activeMs: M.timeOnScreen(sr),
            completions: finishesIn(a),
            ratingAvg: rated.length ? Number(mean(rated.map((f) => f.rating)).toFixed(1)) : null, ratingCount: rated.length,
            // New learners (AA-77): first learning action ever in the range. Before AA-77 this
            // was newUsers, users.lastLogin in range, which counted returning students.
            newLearners: learners.filter((u) => M.isNew(u.rec, now, r)).length,
            uniqueGame: new Set([...allIn.filter((s) => gameModules.has(s.module)).map((s) => s.uid), ...scoresAll.filter((s) => gameNames.has(s.gameName) && s.ms >= a).map((s) => s.uid)].filter(Boolean)).size,
            uniqueSim: new Set(allIn.filter((s) => simStreams.has(s.stream)).map((s) => s.uid).filter(Boolean)).size,
            uniqueLesson: new Set([...sr.filter((s) => isLesson(s.course)).map((s) => s.uid), ...lr.filter((l) => isLesson(l.course)).map((l) => l.uid)].filter(Boolean)).size,
        };
    }
    const dailyVisits = {};
    [...sessions.map((s) => s.startMs), ...loneLaunches.map((l) => l.ms)].forEach((ms) => { if (ms) bump(dailyVisits, dayKey(ms)); });

    const courses = {};
    for (const c of COURSES) {
        const learners = [...U.values()].filter((u) => u.st[c.id] && u.st[c.id].status !== 'not_started');
        const cs = sessions.filter((s) => s.course === c), cl = launches.filter((l) => l.course === c), csc = scores.filter((s) => s.course === c), cf = latestPerStudent(feedback.filter((f) => f.course === c), () => c.id, (f) => f.ms);
        const timed = cs.filter((s) => (s.activeMs || 0) > 0).map((s) => s.activeMs);
        const timedDone = cs.filter((s) => M.isFinished(s) && (s.activeMs || 0) > 0).map((s) => s.activeMs);
        const best = learners.map((u) => u.st[c.id].best).filter((v) => v !== null);
        const steps = []; for (let s = c.stepBucket; s <= c.stepsTotal; s += c.stepBucket) steps.push(s);
        if (steps[steps.length - 1] !== c.stepsTotal) steps.push(c.stepsTotal);
        const entry = {}, device = {};
        cs.forEach((s) => { bump(entry, safeKey(s.entry || 'unknown')); bump(device, safeKey(s.device || 'unknown')); });
        const weekly = new Array(12).fill(0);
        [...cs.map((s) => s.startMs), ...cl.map((l) => l.ms)].forEach((ms) => { const i = 11 - Math.floor((now - ms) / (7 * DAY)); if (ms && i >= 0 && i < 12) weekly[i]++; });
        const per = {};
        for (const r of RANGES) {
            const a = since(r);
            const sr = cs.filter((s) => s.startMs >= a), ids = new Set(sr.map((s) => s.sessionId || s.id));
            const rated = cf.filter((f) => isRating(f.rating) && f.ms >= a);
            per[r] = {
                visits: sr.length + csc.filter((s) => s.ms >= a && !ids.has(s.sessionId)).length, launches: cl.filter((l) => l.ms >= a).length,
                rating: rated.length ? mean(rated.map((f) => f.rating)).toFixed(1) : null, ratingCount: rated.length,
            };
        }
        const done = learners.filter((u) => u.st[c.id].status === 'completed').length;
        courses[c.id] = {
            learners: learners.length, completed: done, completionRate: pct(done, learners.length),
            // Mastered (metrics.js): learners whose first full attempt met the module's mastery
            // rule; null for a module with no rule ("not measured yet").
            mastered: c.mastery ? learners.filter((u) => u.st[c.id].mastered === true).length : null,
            avgScore: best.length ? Math.round(mean(best)) : null, scoredCount: best.length,
            timedCount: timed.length, medianTime: median(timed), medianTimeCompleted: median(timedDone),
            funnel: steps.map((s) => ({ step: s, count: learners.filter((u) => u.st[c.id].step >= s).length })),
            entry, device, weekly, ranges: per,
        };
    }
    const overview = {
        users: { total: people.length, realNames: people.filter((u) => u.displayName && !GENERIC_NAMES.includes(u.displayName)).length, byType, active24: learners.filter((u) => M.isActive(u.rec, now, 1)).length, active7: learners.filter((u) => M.isActive(u.rec, now, 7)).length },
        classrooms: raw.classrooms.filter((cl) => !testUids.has(cl.teacherUid)).length, ranges, courses,
        daily: Array.from({ length: 30 }, (_, i) => { const d = dayKey(now - (29 - i) * DAY); return { d, n: dailyVisits[d] || 0 }; }),
    };

    // ---- GAMES ----
    const ttbEnded = new Set(events.filter((e) => e.event === 'level_end').map((e) => e.sessionId));
    const games = { ranges: {} };
    for (const r of RANGES) {
        const a = since(r), out = {}, everyone = new Set(); let plays = 0;
        for (const g of GAMES) {
            const gs = sessionsAll.filter((s) => s.module === g.module && s.startMs >= a);
            const names = new Set(g.gameNames), sids = new Set(gs.map((s) => s.sessionId).filter(Boolean));
            const gsc = scoresAll.filter((s) => names.has(s.gameName) && s.ms >= a);
            const legacy = gsc.filter((s) => !sids.has(s.sessionId));
            const players = new Set([...gs.map((s) => s.uid), ...gsc.map((s) => s.uid)].filter(Boolean));
            const finished = new Set([...gs.filter((s) => M.isFinished(s) || (g.module === 'take-the-bait' && ttbEnded.has(s.sessionId))).map((s) => s.sessionId), ...gsc.filter((s) => M.isFinished(s)).map((s) => s.sessionId)].filter(Boolean)).size;
            const times = gs.map((s) => s.activeMs).filter((x) => typeof x === 'number' && x > 0), pcts = gsc.map((s) => s.percentage).filter((x) => typeof x === 'number');
            // A Challenge (it has a mastery rule): how many of these players finished it and how
            // many mastered it, from each player's every score (a first attempt may predate the
            // range). Null for a game: "not measured yet".
            const mine = (uid) => ((U.get(uid) || { rec: { scores: [] } }).rec.scores).filter((s) => names.has(s.gameName));
            const playersFinished = g.mastery ? [...players].filter((uid) => M.isFinished(mine(uid))).length : null;
            const mastered = g.mastery ? [...players].filter((uid) => M.isMastered(g, mine(uid)) === true).length : null;
            out[g.module] = { players: players.size, plays: gs.length + legacy.length, finished, playersFinished, mastered, medTime: times.length ? median(times) : null, avgScore: pcts.length ? Math.round(mean(pcts)) : null, last: Math.max(0, ...gs.map((s) => s.lastMs || s.startMs || 0), ...gsc.map((s) => s.ms || 0)) };
            players.forEach((p) => everyone.add(p)); plays += out[g.module].plays;
        }
        games.ranges[r] = { everyone: everyone.size, plays, games: out };
    }

    // ---- SIMULATIONS and ESPAÑOL (their own streams) ----
    const streamed = (list, pick) => {
        const res = { ranges: {} };
        for (const r of RANGES) {
            const a = since(r), out = {}, everyone = new Set(); let total = 0, completed = 0, classN = 0;
            for (const it of list) {
                const ss = sessionsAll.filter((s) => pick(s, it) && s.startMs >= a), done = ss.filter((s) => M.isFinished(s));
                const act = done.map((s) => s.activeMs).filter((x) => typeof x === 'number' && x > 0);
                const row = { sessions: ss.length, learners: new Set(ss.map((s) => s.uid)).size, completed: done.length, medActive: act.length ? median(act) : null, ...it.extra(ss, a) };
                out[it.key] = row; total += row.sessions; completed += row.completed; classN += row.classN || 0; ss.forEach((s) => everyone.add(s.uid));
            }
            res.ranges[r] = { sessions: total, completed, classN, learners: everyone.size, items: out };
        }
        return res;
    };
    const simulations = streamed(SIMS.map((sim) => {
        const ev = events.filter((e) => e.stream === sim.stream && e.meta).map((e) => ({ ...e, ms: toMs(e.ts) || e.clientTs || 0 }));
        return { key: sim.stream, sim, extra: (ss, a) => {
            const inR = ev.filter((e) => e.ms >= a);
            // Present mode: the shared present_mode { on } event (AA-60 VS3), the per-sim <prefix>_mode it
            // replaced (still in older data), or a guess or step made in class mode. Same rule as Insider's simStats().
            const classSessions = new Set(inR.filter((e) => (e.event === 'present_mode' && e.meta.on === true)
                || (['mode', 'prediction', 'step_start'].some((n) => simEvent(sim, n, e)) && e.meta.mode === 'class')).map((e) => e.sessionId));
            const reveals = inR.filter((e) => simEvent(sim, 'reveal', e));
            return { classN: ss.filter((s) => classSessions.has(s.sessionId)).length, reveals: reveals.length, matched: reveals.filter((e) => e.meta.matched).length };
        } };
    }), (s, it) => s.stream === it.sim.stream);
    const espanol = streamed(ESPANOL.map((story) => ({ key: story.module, story, extra: (ss) => ({ classN: ss.filter((s) => s.summary && s.summary.mode === 'class').length }) })), (s, it) => s.stream === 'espanol' && s.module === it.story.module);

    // ---- SOURCES ----
    const sources = { ranges: {} };
    // Page views (pageviews_daily: cookie-free counters, no uid) by the same source key, so the
    // table reads views -> sessions -> finishes. A ?src=test view is left out like a test visit.
    const pageviews = (raw.pageviews || []).filter((p) => typeof p.count === 'number' && !String(p.src || '').startsWith('test'));
    const pvKey = (p) => inviteKey(p) || p.src || p.utmSource || (p.refHost ? `site: ${p.refHost}` : 'direct');
    // AA-45: the welcome screen's role picks are counted as virtual paths (/welcome/student/,
    // /welcome/teacher/); they are clicks, not page views, so they stay out of the views column
    // (Sources shows them apart). /welcome/ itself, the screen being shown, is a page view.
    // AA-174: the landing lead's shown and pressed counts are not page views either.
    const isPick = (p) => /^\/welcome\/((student|teacher)\/$|lead\/)/.test(String(p.path || ''));
    for (const r of RANGES) {
        const a = since(r), groups = new Map(), views = new Map(), fromDay = r ? dayKey(a) : '';
        sessionsAll.filter((s) => s.startMs >= a).forEach((s) => { const k = sourceKey(s); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); });
        pageviews.filter((p) => p.day >= fromDay && !isPick(p)).forEach((p) => { const k = pvKey(p); views.set(k, (views.get(k) || 0) + p.count); if (!groups.has(k)) groups.set(k, []); });
        sources.ranges[r] = {
            views: [...views.values()].reduce((x, y) => x + y, 0),
            rows: [...groups.entries()].sort((x, y) => (y[1].length - x[1].length) || ((views.get(y[0]) || 0) - (views.get(x[0]) || 0))).slice(0, 200).map(([key, list]) => {
                const top = new Map(), camp = new Map();
                list.forEach((s) => { bump2(top, s.gameName || s.module || '—'); const c = (s.source && s.source.utmCampaign) || '(no campaign)'; if (!camp.has(c)) camp.set(c, { sessions: 0, finished: 0 }); camp.get(c).sessions++; if (M.isFinished(s)) camp.get(c).finished++; });
                return { key, views: views.get(key) || 0, sessions: list.length, finished: list.filter((s) => M.isFinished(s)).length, top: [...top.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([name, n]) => ({ name, n })), campaigns: [...camp.entries()].sort((x, y) => y[1].sessions - x[1].sessions).slice(0, 20).map(([name, v]) => ({ name, ...v })) };
            }),
        };
    }

    // ---- THE LANDING LEAD (AA-174): per lead, shown, pressed, students started and finished ----
    // Shown and pressed are the page counter's virtual paths (anyone, teachers in preview too).
    // STARTED: students who opened the lead with its own button (a launch with place 'lead', not a
    // teacher looking around: `preview`) in the window and then have a session on it. FINISHED: of
    // those, who finished it since. Test data and teachers are already out. `since` is the same
    // four from COUNT_FROM, the figures the decision is made on. No extra document is read.
    const lead = catalog.lead;
    if (lead) {
        const LAG = 60e3;   // the launch and the session are stamped by two requests
        const sessOf = new Map();   // lead id -> uid -> sessions
        lead.LEADS.forEach((id) => {
            const sim = SIMS.find((x) => x.id === id), by = new Map();
            if (sim) sessionsAll.forEach((s) => { if (s.uid && s.stream === sim.stream) by.set(s.uid, [...(by.get(s.uid) || []), s]); });
            sessOf.set(id, { sim, by });
        });
        const leadRows = (a) => lead.LEADS.map((id) => {
            const { sim, by } = sessOf.get(id), fromDay = a ? dayKey(a) : '';
            const views = (path) => pageviews.filter((p) => p.day >= fromDay && p.path === path).reduce((n, p) => n + p.count, 0);
            const first = new Map();   // uid -> their first launch from the lead in the window
            launches.forEach((l) => { if (sim && l.place === 'lead' && !l.preview && l.uid && l.ms && l.ms >= a && l.targetUrl === sim.url) first.set(l.uid, Math.min(l.ms, first.get(l.uid) || Infinity)); });
            let started = 0, finished = 0;
            first.forEach((ms, uid) => {
                const after = (by.get(uid) || []).filter((s) => s.startMs >= ms - LAG);
                if (after.length) started++;
                if (M.isFinished(after)) finished++;
            });
            return { id, name: sim ? sim.name : id, shown: views(`/welcome/lead/${id}/`), pressed: views(`/welcome/lead/${id}/play/`), started, finished };
        });
        for (const r of RANGES) sources.ranges[r].leads = leadRows(since(r));
        sources.leadsSince = { from: lead.COUNT_FROM, decideAt: lead.DECIDE_AT, rows: leadRows(Date.parse(`${lead.COUNT_FROM}T00:00:00Z`)) };
    }

    // ---- CLASSES (class_summary) and TEACHERS ----
    const members = new Map();   // code -> Set(uid)
    const addMember = (code, uid) => { if (!code || !uid) return; if (!members.has(code)) members.set(code, new Set()); members.get(code).add(uid); };
    raw.members.forEach((m) => addMember(m.classroomCode, m.uid));
    raw.users.forEach((u) => { if (u.role !== 'teacher' && u.classroomCode) addMember(u.classroomCode, u.uid); });
    const offDone = new Map();   // uid|module -> completed? for simulations, stories, off-funnel games
    sessionsAll.filter((s) => (s.stream || 'core') !== 'core').forEach((s) => { const k = `${s.uid}|${s.module}`; offDone.set(k, offDone.get(k) || M.isFinished(s)); });
    const storyByName = {}; ESPANOL.forEach((s) => s.gameNames.forEach((n) => { storyByName[n] = s.module; }));
    scoresAll.forEach((s) => { const m = storyByName[s.gameName]; if (m && M.isFinished(s)) offDone.set(`${s.uid}|${m}`, true); });
    // A game's, simulation's, story's or video's own finish record counts too (AA-192: it is all
    // there is for a student with activity details off). Mission Control's rule, finishRecord().
    progress.forEach((p) => { if (p.completed === true || p.finished === true) offDone.set(`${p.uid}|${p.slug}`, true); });
    const courseByRegId = {}; COURSES.forEach((c) => { courseByRegId[c.registryId] = c; });
    const extrasByClass = new Map();
    raw.assignments.forEach((x) => { if (!extrasByClass.has(x.classroomCode)) extrasByClass.set(x.classroomCode, 0); if ((x.modules || []).length + (x.games || []).length + (x.sims || []).length) extrasByClass.set(x.classroomCode, extrasByClass.get(x.classroomCode) + 1); });
    const classSummaries = {};
    const classUids = {};   // code -> the learners counted for it (Today reuses the list)
    for (const cl of raw.classrooms) {
        // Never the class's own teacher, nor any teacher who joined as a member (AA-68).
        const uids = [...(members.get(cl.code) || [])].filter((uid) => uid !== cl.teacherUid && !testUids.has(uid) && !T.uids.has(uid));
        classUids[cl.code] = uids;
        const assigned = [...(cl.assignedModules || []), ...(cl.assignedGames || []), ...(cl.assignedSims || [])];
        const items = {}; let done = 0, started = 0;
        for (const id of assigned.slice(0, 60)) {
            const c = courseByRegId[id]; let s = 0, d = 0;
            for (const uid of uids) {
                if (c) { const x = U.get(uid) && U.get(uid).st[c.id]; if (x && x.status !== 'not_started') s++; if (x && x.status === 'completed') d++; } else if (offDone.has(`${uid}|${id}`)) { s++; if (offDone.get(`${uid}|${id}`)) d++; }
            }
            items[safeKey(id)] = { started: s, completed: d }; done += d; started += s;
        }
        classSummaries[cl.code] = {
            code: cl.code, teacherUid: cl.teacherUid || null, students: uids.length,
            active7: uids.filter((uid) => U.get(uid) && M.isActive(U.get(uid).rec, now, 7)).length,
            assigned: assigned.length, assignedSlots: assigned.length * uids.length, started, completed: done, items,
            activeMs: (() => { const set = new Set(uids); return M.timeOnScreen(sessionsAll.filter((s) => set.has(s.uid))); })(),
        };
    }
    const planByUid = new Map(raw.plans.map((p) => [p.uid, p]));
    const isPro = (uid) => { const p = planByUid.get(uid); return !!p && p.plan === 'pro' && toMs(p.proUntil) > now; };
    const classesByTeacher = new Map();
    raw.classrooms.forEach((cl) => { if (!cl.teacherUid) return; if (!classesByTeacher.has(cl.teacherUid)) classesByTeacher.set(cl.teacherUid, []); classesByTeacher.get(cl.teacherUid).push(cl); });
    const STAGES = ['signed_up', 'consent', 'class_created', 'first_student', 'first_assignment', 'pro'];
    // Who counts as a teacher in the funnel (and in People's onboarding steps, ON1).
    const accountByUid = new Map((raw.accounts || []).map((a) => [a.uid, a]));
    const isTeacherish = (u) => isTeacherAccount(u, classesByTeacher.has(u.uid), accountByUid.get(u.uid) || null);
    const teacherRows = users.filter(isTeacherish).map((u) => {
        const cls = classesByTeacher.get(u.uid) || [];
        const has = {
            signed_up: true, consent: !!(u.teacherConsent && u.teacherConsent.acceptedAt), class_created: cls.length > 0,
            first_student: cls.some((c) => (classSummaries[c.code] || {}).students > 0),
            first_assignment: cls.some((c) => (c.assignedModules || []).length + (c.assignedGames || []).length + (c.assignedSims || []).length > 0 || (extrasByClass.get(c.code) || 0) > 0),
            pro: isPro(u.uid),
        };
        // Where they stopped: the first step they have not done (Pro can be bought at any point).
        const stopped = STAGES.find((s) => !has[s]) || 'done';
        return { uid: u.uid, name: u.displayName || '', email: u.email || '', has, stopped, classes: cls.length, students: cls.reduce((a, c) => a + ((classSummaries[c.code] || {}).students || 0), 0), lastLoginMs: toMs(u.lastLogin) };
    });
    const teachers = {
        stages: STAGES.map((s) => ({ stage: s, count: teacherRows.filter((t) => t.has[s]).length })),
        stopped: Object.fromEntries([...STAGES, 'done'].map((s) => [s, teacherRows.filter((t) => t.stopped === s).length])),
        total: teacherRows.length, rows: teacherRows.sort((a, b) => b.lastLoginMs - a.lastLoginMs).slice(0, 1500),
    };

    // ---- LEARNING (aggregates only; a class under MIN_CLASS students is never shown alone) ----
    const classOf = new Map(); members.forEach((set, code) => set.forEach((uid) => { if (!classOf.has(uid)) classOf.set(uid, code); }));
    const stories = {};
    for (const story of ESPANOL) {
        // Checks carry the version they were asked in (`v`; none means 1). A slot can ask something else in a new
        // version (La Habana's slot 2, AA-267), so only the newest version is averaged; `older` says how many aren't.
        const saved = progress.filter((p) => p.slug === story.module).flatMap((p) => [p, ...(p.v1 ? [{ ...p, checks: p.v1.checks }] : [])])
            .filter((p) => p.checks && Array.isArray(p.checks.emb) && Array.isArray(p.checks.adu) && p.checks.aduDone);
        const verOf = (p) => Math.floor(Number(p.checks.v) || 1);
        const newest = Math.max(1, ...saved.map(verOf));
        const rows = saved.filter((p) => verOf(p) === newest);
        const n = Math.max(0, ...rows.map((p) => Math.max(p.checks.emb.length, p.checks.adu.length)));
        const right = (v) => (v === 1 || v === true ? 1 : 0);
        const skills = Array.from({ length: n }, (_, i) => ({ item: i + 1, n: rows.filter((p) => p.checks.emb[i] != null && p.checks.adu[i] != null).length, emb: rows.filter((p) => right(p.checks.emb[i])).length, adu: rows.filter((p) => right(p.checks.adu[i])).length }));
        const tot = (p, k) => p.checks[k].reduce((a, v) => a + right(v), 0);
        const perClass = new Map();
        rows.forEach((p) => { const code = classOf.get(p.uid); if (!code) return; if (!perClass.has(code)) perClass.set(code, []); perClass.get(code).push(p); });
        const presented = raw.presented.filter((p) => p.story === story.module && !testUids.has(p.teacherUid));
        const rub = raw.rubrics.filter((x) => x.story === story.module && !testUids.has(x.uid) && x.levels && typeof x.levels === 'object');
        const dist = { 0: 0, 1: 0, 2: 0 };
        rub.forEach((x) => Object.values(x.levels).forEach((v) => { if (v === 0 || v === 1 || v === 2) dist[v]++; }));
        stories[story.module] = {
            name: story.name, students: rows.length, older: saved.length - rows.length, items: n,
            embAvg: rows.length ? Number(mean(rows.map((p) => tot(p, 'emb'))).toFixed(2)) : null, aduAvg: rows.length ? Number(mean(rows.map((p) => tot(p, 'adu'))).toFixed(2)) : null,
            skills,
            classes: [...perClass.entries()].filter(([, list]) => list.length >= MIN_CLASS).map(([code, list]) => ({ code, students: list.length, embAvg: Number(mean(list.map((p) => tot(p, 'emb'))).toFixed(2)), aduAvg: Number(mean(list.map((p) => tot(p, 'adu'))).toFixed(2)) })).slice(0, 300),
            hiddenClasses: [...perClass.values()].filter((list) => list.length < MIN_CLASS).length,
            presentedSessions: presented.length, presentedClasses: new Set(presented.map((p) => p.classroomCode)).size,
            classModeSessions: sessionsAll.filter((s) => s.stream === 'espanol' && s.module === story.module && s.summary && s.summary.mode === 'class').length,
            rubric: { students: rub.length, dist },
        };
    }
    const learning = { minClass: MIN_CLASS, stories, simPresent: Object.fromEntries(SIMS.map((sim) => [sim.stream, simulations.ranges[0].items[sim.stream].classN])) };

    // Source groups (Growth's "Where they come from", and each article's sources on Blog).
    const GROUP_OF = { tpt: 'tpt', facebook: 'facebook', fb: 'facebook', blog: 'blog', 'teacher-invite': 'invite', email: 'direct', direct: 'direct', 'not recorded': 'unknown' };
    const CHANNEL_KEYS = new Set(['instagram', 'youtube', 'linkedin', 'tiktok', 'pinterest']);
    const groupOf = (key) => { const k = String(key || '').toLowerCase(); if (GROUP_OF[k]) return GROUP_OF[k]; if (CHANNEL_KEYS.has(k)) return 'channels'; if (k.startsWith('site: ')) return /facebook\.com$|fb\.com$/.test(k) ? 'facebook' : /teacherspayteachers/.test(k) ? 'tpt' : 'sites'; return 'other'; };
    const GROUP_LABEL = { tpt: 'TPT', facebook: 'Facebook', blog: 'Blog', invite: 'Teacher invite', direct: 'Direct / email', channels: 'Other channels', sites: 'Other websites', other: 'Other tags', unknown: 'Not recorded' };

    // ---- BLOG (How I build articles, AA-41) ----
    // Per article and range: views (pageviews_daily on its own path), reads and votes
    // (article_daily: anonymous +1 counters), the Lab / historia sessions its "Try it in class"
    // link started (source src=blog, campaign = slug) and the teachers whose account was created
    // in a session that read it (users.signupSource "article:<slug>"). Counts only.
    const ARTICLES = catalog.ARTICLES || [];
    const adRows = (raw.articleDaily || []).filter((d) => d && typeof d.slug === 'string' && /^\d{4}-\d\d-\d\d$/.test(d.day || ''));
    const slugs = [...ARTICLES.map((x) => x.slug)];
    adRows.forEach((d) => { if (!slugs.includes(d.slug)) slugs.push(d.slug); });   // an article since removed still reports
    const AD_FIELDS = ['reads', 'up', 'down', 'down_too_long', 'down_not_what_i_needed', 'down_already_knew', 'try_clicks'];
    const n = (v) => (typeof v === 'number' && v > 0 ? v : 0);
    const signupMs = (u) => toMs(u.teacherConsent && u.teacherConsent.acceptedAt) || toMs(u.lastLogin);
    // Growth > Channels' groups, with the smaller ones (other channels, websites and tags, not
    // recorded) as one "other"; pageview.js's devices under the names Insider shows.
    const BLOG_SOURCES = ['facebook', 'tpt', 'blog', 'direct', 'other'];
    const BLOG_DEVICE = { mobile: 'phone', tablet: 'tablet', desktop: 'laptop' };
    const blog = { sources: BLOG_SOURCES, articles: slugs.map((slug) => { const a = ARTICLES.find((x) => x.slug === slug); return { slug, title: a ? a.title : slug, label: a ? a.label : '' }; }), ranges: {} };
    for (const r of RANGES) {
        const a = since(r), fromDay = r ? dayKey(a) : '';
        const rows = {};
        let hubViews = 0;
        pageviews.forEach((p) => { if (p.day >= fromDay && p.path === '/how-i-build/') hubViews += p.count; });
        for (const slug of slugs) {
            const path = `/how-i-build/${slug}/`;
            const pv = pageviews.filter((p) => p.day >= fromDay && p.path === path);
            const views = pv.reduce((x, p) => x + p.count, 0);
            // BL1 (AA-103): the article's detail view. Views by day (only days with a view;
            // Insider fills the gaps), by source group and by device. Re-read from the same
            // pageviews_daily rows: counts only, nothing new stored about a reader.
            const byDay = {}, bySource = Object.fromEntries(BLOG_SOURCES.map((k) => [k, 0])), byDevice = Object.fromEntries(Object.values(BLOG_DEVICE).map((k) => [k, 0]));
            pv.forEach((p) => {
                byDay[p.day] = (byDay[p.day] || 0) + p.count;
                const g = groupOf(pvKey(p));
                bySource[BLOG_SOURCES.includes(g) ? g : 'other'] += p.count;
                if (BLOG_DEVICE[p.device]) byDevice[BLOG_DEVICE[p.device]] += p.count;
            });
            const c = Object.fromEntries(AD_FIELDS.map((f) => [f, 0]));
            adRows.filter((d) => d.slug === slug && d.day >= fromDay).forEach((d) => AD_FIELDS.forEach((f) => { c[f] += n(d[f]); }));
            const ss = sessionsAll.filter((x) => x.startMs >= a && x.source && x.source.src === 'blog' && x.source.utmCampaign === slug);
            const signups = users.filter((u) => u.signupSource === `article:${slug}` && signupMs(u) >= a).length;
            rows[slug] = { views, ...c, readRate: views ? pct(c.reads, views) : null, sessions: ss.length, finished: ss.filter((x) => M.isFinished(x)).length, signups, byDay, bySource, byDevice };
        }
        blog.ranges[r] = { hubViews, rows };
    }

    // ---- DAILY (one document per UTC day) ----
    const days = {};
    const day = (ms) => { const k = dayKey(ms); return days[k] || (days[k] = { date: k, sessions: 0, coreSessions: 0, launches: 0, completions: 0, activeMs: 0, newLearners: 0, uids: new Set(), byModule: {}, bySource: {}, device: {}, entry: {} }); };
    sessionsAll.forEach((s) => {
        if (!s.startMs) return; const d = day(s.startMs);
        const fin = M.isFinished(s);
        d.sessions++; if ((s.stream || 'core') === 'core') d.coreSessions++; d.activeMs += M.timeOnScreen(s); if (fin) d.completions++; if (s.uid) d.uids.add(s.uid);
        const m = safeKey(s.module || 'unknown'); (d.byModule[m] || (d.byModule[m] = { sessions: 0, completed: 0 })).sessions++; if (fin) d.byModule[m].completed++;
        bump(d.bySource, safeKey(sourceKey(s))); bump(d.device, safeKey(s.device || 'unknown')); bump(d.entry, safeKey(s.entry || 'unknown'));
    });
    launches.forEach((l) => { if (l.ms) day(l.ms).launches++; });
    // Welcome-screen picks (/welcome/student/, /welcome/teacher/, AA-45) are clicks, not page views.
    pageviews.forEach((p) => { if (/^\d{4}-\d\d-\d\d$/.test(p.day) && !isPick(p)) { const d = day(Date.parse(`${p.day}T12:00:00Z`)); d.views = (d.views || 0) + p.count; } });
    // New learners by the day of their first learning action ever (AA-77; was newUsers by lastLogin).
    learners.forEach((u) => { const first = M.firstActionMs(u.rec); if (first) day(first).newLearners++; });
    const daily = Object.values(days).map((d) => { const { uids, ...rest } = d; return { ...rest, learners: uids.size }; });

    // ---- TODAY (AA-72) ----
    // Five figures for the last 7 days, each beside the SAME figure computed as of a week ago
    // (metrics.js recordAsOf: the record as it stood then), so the change from last week never
    // needs a second definition. Plus the three busiest modules this week, by learners.
    const WEEK = 7 * DAY, then = now - WEEK;
    const activeAt = (rec, t) => M.isActive(t === now ? rec : M.recordAsOf(rec, t), t, 7);
    const learnersActiveAt = (t) => learners.filter((u) => activeAt(u.rec, t)).length;
    const classesActiveAt = (t) => Object.values(classUids).filter((uids) => uids.some((uid) => U.get(uid) && activeAt(U.get(uid).rec, t))).length;
    // Teachers signed up: a teacher account whose teacher terms were accepted in the window
    // (the first step of the teacher funnel). Test teachers are already out of `users`.
    const consentMs = (u) => toMs(u.teacherConsent && u.teacherConsent.acceptedAt);
    const teachersIn = (a, b) => users.filter((u) => { const t = consentMs(u); return t >= a && t < b; }).length;
    const figure = (cur, prev) => ({ cur, prev });
    // Busiest modules: learners with a session on the module this week (every stream), and
    // how many of them finished it this week (a finished session, or a finished score row).
    const nameByModule = {}, linkByModule = {};
    COURSES.forEach((c) => { nameByModule[c.id] = c.name; linkByModule[c.id] = `#/courses/${c.id}`; });
    GAMES.forEach((g) => { if (!nameByModule[g.module]) nameByModule[g.module] = g.name; if (!linkByModule[g.module]) linkByModule[g.module] = `#/games/${g.module}`; });
    SIMS.forEach((x) => { nameByModule[x.stream] = nameByModule[x.id] = x.name; linkByModule[x.stream] = linkByModule[x.id] = `#/simulations/${x.stream}`; });
    ESPANOL.forEach((x) => { nameByModule[x.module] = x.name; linkByModule[x.module] = `#/espanol/${x.module}`; });
    VIDEOS.forEach((x) => { nameByModule[x.module] = x.name; linkByModule[x.module] = `#/module/${x.module}`; });
    const moduleByName = {};
    [...COURSES.map((c) => [c.gameNames, c.id]), ...GAMES.map((g) => [g.gameNames, g.module]), ...ESPANOL.map((x) => [x.gameNames, x.module])].forEach(([names, id]) => names.forEach((n) => { if (!moduleByName[n]) moduleByName[n] = id; }));
    const busy = new Map();   // module -> { learners: Set, finished: Set }
    const slot = (m) => busy.get(m) || busy.set(m, { learners: new Set(), finished: new Set() }).get(m);
    // AA-125: only a registry module is a module. The Help Center's own sessions (module and
    // stream 'help') were listed here as a busy "module" from AA-72 to AA-125.
    const isModule = (m) => !!m && Object.prototype.hasOwnProperty.call(nameByModule, m);
    sessionsAll.forEach((s) => { if (!s.uid || s.startMs < then || s.stream === 'help' || !isModule(s.module)) return; const b = slot(s.module); b.learners.add(s.uid); if (M.isFinished(s)) b.finished.add(s.uid); });
    scoresAll.forEach((s) => { const m = moduleByName[s.gameName]; if (!m || !s.uid || s.ms < then || !M.isFinished(s) || !busy.has(m)) return; const b = busy.get(m); if (b.learners.has(s.uid)) b.finished.add(s.uid); });
    const busiest = [...busy.entries()].map(([m, b]) => ({ module: safeKey(m), name: nameByModule[m] || m, link: linkByModule[m] || '#/courses', learners: b.learners.size, finished: b.finished.size, finishedPct: pct(b.finished.size, b.learners.size) }))
        .sort((x, y) => y.learners - x.learners || y.finished - x.finished || x.name.localeCompare(y.name)).slice(0, 3);
    // FINISHES (AA-125, 2026-12-19): plays of ANY registry module (lab, Challenge, game, practice
    // game, simulation, Español story) that reached their last screen in [a, b). A play is one
    // session id (per learner): its session and its score row are the same play, finished when
    // either is. From AA-72 (2026-12-09) to AA-125 Today used finishesIn(), the Overview's
    // Completions, which counts the core lab/Challenge funnel only, so a week of The Dig (stream
    // 'dig') read 0 while Busiest modules beside it showed 19 finished. Every learner Busiest
    // modules counts as finished has a finished play here, so Finishes >= any one module's
    // finished (todayIntegrity below; scripts/check-invariants.js [today]).
    const moduleOfSession = (s) => (s.stream === 'help' ? null : isModule(s.module) ? s.module : moduleByName[s.gameName] || null);
    const finishPlaysIn = (a, b = Infinity) => {
        const plays = new Map(); let loose = 0;
        const add = (key, fin) => { if (!key) { if (fin) loose++; return; } plays.set(key, plays.get(key) || fin); };
        sessionsAll.forEach((s) => { if (s.startMs >= a && s.startMs < b && moduleOfSession(s)) add(s.sessionId && `${s.uid}|${s.sessionId}`, M.isFinished(s)); });
        scoresAll.forEach((s) => { if (s.ms >= a && s.ms < b && moduleByName[s.gameName]) add(s.sessionId && `${s.uid}|${s.sessionId}`, M.isFinished(s)); });
        return loose + [...plays.values()].filter(Boolean).length;
    };
    const today = {
        windowDays: 7,
        figures: {
            activeLearners: figure(learnersActiveAt(now), learnersActiveAt(then)),
            newLearners: figure(learners.filter((u) => M.isNew(u.rec, now, 7)).length, learners.filter((u) => M.isNew(M.recordAsOf(u.rec, then), then, 7)).length),
            finishes: figure(finishPlaysIn(then), finishPlaysIn(then - WEEK, then)),
            classesActive: figure(classesActiveAt(now), classesActiveAt(then)),
            teachersSignedUp: figure(teachersIn(then, Infinity), teachersIn(then - WEEK, then)),
        },
        busiest,
    };
    // DR1 (AA-124): the same five figures for the last 7, 30 and 90 days, with nothing to compare
    // them to: insider_summary/days gives the page every range and its previous one, and
    // scripts/check-invariants.js [days] holds the days to these.
    today.ranges = Object.fromEntries([7, 30, 90].map((r) => [r, {
        activeLearners: learners.filter((u) => M.isActive(u.rec, now, r)).length,
        newLearners: learners.filter((u) => M.isNew(u.rec, now, r)).length,
        finishes: finishPlaysIn(now - r * DAY),
        classesActive: Object.values(classUids).filter((uids) => uids.some((uid) => U.get(uid) && M.isActive(U.get(uid).rec, now, r))).length,
        teachersSignedUp: teachersIn(now - r * DAY, Infinity),
    }]));
    today.integrity = { alarms: todayIntegrity(today, registryModuleIds(catalog)) };

    // ---- MODULES (AA-73): Insider's Learning table, one row per registry module ----
    // Every lab, Challenge, game, practice game, simulation and Español story, with the same
    // columns. A LEARNER of a module in a range is a learner with any session, score or saved
    // progress on it in that range; FINISHED is of those learners, finished at any time
    // (metrics.js isFinished, or a story's own saved finished flag); MASTERED is metrics.js
    // isMastered over their scores (null where the module has no rule: "not measured yet");
    // TIME is the median, per learner, of their time on screen on it in the range
    // (metrics.js timeOnScreen). STEPS: each learner's furthest step (a finish counts as the
    // last); `funnel[k-1]` learners reached step k, and `drop` is the step most of them
    // stopped at without finishing. RATING: course_feedback rows on the module in the range.
    // QUESTIONS: per lab and Challenge, every answer's count on the first try and over all
    // tries (mc-derive questionSplits: the same function Insider's "who picked it" list
    // runs live), from scenario_attempts; per simulation, each prediction's first reveal
    // (right when it matched). Present-mode answers are left out of both, as are teachers'
    // and test accounts' (they never reach `attemptsAll` / `events`).
    const attemptsAll = (raw.attempts || []).filter(keep()).map((a) => ({ ...a, ms: toMs(a.timestamp) }));
    const gameNameBySession = new Map(raw.scores.map((s) => [`${s.uid}|${s.sessionId}`, s.gameName]));
    const moduleData = catalog.moduleData || {};
    const metaByGame = {};
    Object.values(moduleData).forEach((m) => (m.gameNames || []).forEach((g) => { metaByGame[g] = m; }));
    const pickNames = (list) => new Set(list.filter(Boolean));
    const defs = [
        ...COURSES.filter((c) => !c.retired).map((c) => ({ c, id: c.id, type: c.type, link: c.type === 'game' ? `#/games/${c.id}` : `#/courses/${c.id}`,
            ss: sessions.filter((s) => s.course === c), sc: scores.filter((s) => s.course === c), pr: progress.filter((p) => p.course === c) })),
        ...OFF_FUNNEL_COURSES.filter((c) => !c.retired).map((c) => { const g = new Set(c.gameNames); return { c, id: c.id, type: c.practiceFor ? 'practice' : 'game', link: c.id === 'take-the-bait' ? '#/takethebait' : `#/games/${c.id}`,
            ss: sessionsAll.filter((s) => s.module === c.id), sc: scoresAll.filter((s) => g.has(s.gameName)), pr: progress.filter((p) => p.slug === c.id) }; }),
        ...SIMS.map((x) => ({ c: { id: x.stream, registryId: x.id, name: x.name, pack: null, stepsTotal: x.stepsTotal, gameNames: x.gameNames || [x.name], mastery: null }, id: x.stream, type: 'sim', link: `#/simulations/${x.stream}`, sim: x,
            // pr: a simulation's saved place and finish, all there is with activity details off (AA-192).
            ss: sessionsAll.filter((s) => s.stream === x.stream), sc: [], pr: progress.filter((p) => p.slug === x.id) })),
        ...ESPANOL.map((x) => { const g = new Set(x.gameNames); return { c: { id: x.module, registryId: x.module, name: x.name, pack: null, stepsTotal: x.stepsTotal, gameNames: x.gameNames, mastery: x.mastery || null }, id: x.module, type: 'story', link: `#/espanol/${x.module}`,
            ss: sessionsAll.filter((s) => s.stream === 'espanol' && s.module === x.module), sc: scoresAll.filter((s) => g.has(s.gameName)), pr: progress.filter((p) => p.slug === x.module) }; }),
        // Watch + Answer videos (AA-129): stream 'video', one module id per episode. A step is a
        // quarter watched (25/50/75/95%); finished is watch-answer.js's own rule.
        ...VIDEOS.map((x) => ({ c: { id: x.module, registryId: x.module, name: x.name, pack: null, stepsTotal: x.stepsTotal, gameNames: x.gameNames, mastery: null }, id: x.module, type: 'video', link: `#/module/${x.module}`,
            ss: sessionsAll.filter((s) => s.stream === 'video' && s.module === x.module), sc: [], pr: [] })),
    ];
    // RATING RATE (RT1, AA-101; students on both sides since AA-119, 2026-12-18; definitions in
    // docs/data-dictionary.md §10): RATERS, the solo finishers below who rated the module in the
    // range (their latest rating, RT3: one per student even when the module has several
    // gameNames) ÷ SOLO FINISHERS, the distinct students (uid required) with a solo finish in
    // the range. A SOLO FINISH is a finished session that started in the range and is not a
    // class play (a story whose class vote was opened, summary.mode 'class', or a simulation
    // session with a Present-mode event). soloFinishPlays counts those sessions (plays: replays
    // count again); it was soloFinishes until AA-119, and Insider still reads that name for
    // rollups written before. Teachers and test accounts are already out of d.ss. null under
    // MIN_RATE_FINISHES students: Insider shows "—" rather than a rate off 1 or 2 students.
    // Take the Bait counts a Level 5 win (completed), the only finish that asks for a rating.
    const classPlay = new Set(events.filter((e) => e.meta && (e.meta.mode === 'class' || (e.event === 'present_mode' && e.meta.on === true)) && e.sessionId).map((e) => e.sessionId));
    const isClassPlay = (s) => (s.summary && s.summary.mode === 'class') || classPlay.has(s.sessionId);
    const perByRow = new Map();   // row id -> what LEARNERS below lists (BI1, AA-121)
    const moduleRows = defs.map((d) => {
        const { c } = d, N = c.stepsTotal || 0;
        const names = pickNames([...c.gameNames, c.id, c.name, ...d.ss.map((s) => s.gameName)]);
        const fb = latestPerStudent(feedback.filter((f) => isRating(f.rating) && names.has(f.gameName)), () => d.id, (f) => f.ms);
        const per = new Map();   // uid -> { acts, done, step, scores, sessions }
        const L = (uid) => per.get(uid) || per.set(uid, { last: 0, done: false, step: 0, scores: [], sessions: [] }).get(uid);
        d.ss.forEach((s) => { if (!s.uid) return; const x = L(s.uid); x.last = Math.max(x.last, s.startMs, s.lastMs || 0); x.sessions.push(s); if (M.isFinished(s)) x.done = true; x.step = Math.max(x.step, s.maxStep || 0); });
        d.sc.forEach((s) => { if (!s.uid) return; const x = L(s.uid); x.last = Math.max(x.last, s.ms); x.scores.push(s); if (M.isFinished(s)) x.done = true; });
        d.pr.forEach((p) => { if (!p.uid) return; const x = L(p.uid); x.last = Math.max(x.last, p.ms); if (p.finished === true || p.completed === true) x.done = true; if (c.progressStep) x.step = Math.max(x.step, c.progressStep(p)); });
        // Teachers are already out of every source above; a profile that is not a learner
        // (a test account in the plain variant) never got here either.
        per.forEach((x) => { if (x.done && N) x.step = N; });
        const ranges = {};
        for (const r of RANGES) {
            const a = since(r);
            const ls = [...per.values()].filter((x) => x.last >= a);
            const done = ls.filter((x) => x.done).length;
            const times = ls.map((x) => M.timeOnScreen(x.sessions.filter((s) => s.startMs >= a))).filter((t) => t > 0);
            const funnel = N && N <= 60 ? Array.from({ length: N }, (_, k) => ls.filter((x) => x.step >= k + 1).length) : [];
            let drop = null;
            for (let k = 1; k <= N; k++) {
                const n = ls.filter((x) => !x.done && x.step === k).length;
                if (n && (!drop || n > drop.n)) drop = { step: k, n };
            }
            const rated = fb.filter((f) => f.ms >= a);
            const solo = d.ss.filter((s) => s.startMs >= a && M.isFinished(s) && !isClassPlay(s));
            const soloFinishPlays = solo.length;
            const soloUids = new Set(solo.map((s) => s.uid).filter(Boolean)), soloFinishers = soloUids.size;
            // RATERS: of those solo finishers, the ones with a rating saved in the range. Every
            // rating still counts toward the average (ratingCount); a student who rated after a
            // class play, or after a finish before the range, is not a rater of this range.
            const raters = rated.filter((f) => soloUids.has(f.uid)).length;
            ranges[r] = {
                learners: ls.length, finished: done,
                mastered: c.mastery ? ls.filter((x) => M.isMastered(c, x.scores) === true).length : null,
                medianMs: times.length ? median(times) : null,
                funnel, drop,
                rating: rated.length ? Number(mean(rated.map((f) => f.rating)).toFixed(1)) : null, ratingCount: rated.length,
                ratingDist: Object.fromEntries([1, 2, 3, 4, 5].map((k) => [k, rated.filter((f) => Math.round(f.rating) === k).length])),
                soloFinishPlays, soloFinishers, raters,
                ratingRate: soloFinishers >= MIN_RATE_FINISHES ? Number((raters / soloFinishers).toFixed(3)) : null,
            };
        }
        perByRow.set(safeKey(d.id), { d, c, per, fb });
        return { id: safeKey(d.id), registryId: c.registryId || d.id, name: c.name, type: d.type, pack: c.pack || null, stepsTotal: N, link: d.link, mastery: !!c.mastery, ranges };
    });
    const questions = {};
    const rowMeta = new Map();   // row id -> its Mission Control module data (LEARNERS below)
    // Labs and Challenges: scenario_attempts, each found by its parent game_scores doc's gameName.
    const attemptsByMeta = new Map();
    attemptsAll.forEach((a) => {
        const meta = metaByGame[gameNameBySession.get(`${a.uid}|${a.sessionId}`)];
        if (!meta || !a.uid) return;
        if (!attemptsByMeta.has(meta.id)) attemptsByMeta.set(meta.id, new Map());
        const byUid = attemptsByMeta.get(meta.id);
        if (!byUid.has(a.uid)) byUid.set(a.uid, []);
        byUid.get(a.uid).push(a);
    });
    if (catalog.questionSplits && catalog.attemptsByStep) {
        attemptsByMeta.forEach((byUid, id) => {
            const meta = moduleData[id];
            const row = moduleRows.find((m) => m.id === safeKey(meta.slug) || m.registryId === meta.id);
            if (!row) return;
            rowMeta.set(row.id, meta);
            const students = [...byUid.entries()].map(([uid, rows]) => ({ uid, modules: { [meta.id]: { attempts: catalog.attemptsByStep(meta, rows) } } }));
            questions[row.id] = { kind: 'answers', ranges: Object.fromEntries(RANGES.map((r) => [r, catalog.questionSplits(meta, students, { since: since(r) })])) };
        });
    }
    // Simulations: the first reveal at each prediction step, per learner, outside Present mode.
    for (const sim of SIMS) {
        const ev = events.filter((e) => e.stream === sim.stream && e.meta && e.uid).map((e) => ({ ...e, ms: toMs(e.ts) || e.clientTs || 0 })).sort((x, y) => x.ms - y.ms);
        const classS = new Set(ev.filter((e) => e.meta.mode === 'class' || (e.event === 'present_mode' && e.meta.on === true)).map((e) => e.sessionId));
        const first = new Map();   // uid|step -> { ms, matched }
        ev.forEach((e) => { if (!simEvent(sim, 'reveal', e) || e.meta.step == null || classS.has(e.sessionId)) return; const k = `${e.uid}|${e.meta.step}`; if (!first.has(k)) first.set(k, { step: Number(e.meta.step), ms: e.ms, matched: !!e.meta.matched }); });
        if (!first.size) continue;
        questions[safeKey(sim.stream)] = { kind: 'predictions', ranges: Object.fromEntries(RANGES.map((r) => {
            const a = since(r), by = new Map();
            first.forEach((v) => { if (v.ms < a) return; const q = by.get(v.step) || by.set(v.step, { key: `|${v.step}`, step: v.step, number: v.step, title: '', graded: true, options: [], firstStudents: 0, firstRight: 0 }).get(v.step); q.firstStudents++; if (v.matched) q.firstRight++; });
            return [r, [...by.values()].sort((x, y) => x.firstRight / x.firstStudents - y.firstRight / y.firstStudents || x.step - y.step)];
        })) };
    }
    // Watch + Answer videos (AA-129): per video and range, from its own events (stream 'video'),
    // learners only (teachers and test accounts are already out of `events`); Present mode
    // sends nothing on the student stream, so it never counts here. Per learner: the highest
    // quarter reached (video_progress pct), the mode they started in (video_start), and their
    // LATEST answer at each stop (video_stop_answer: choices are option ids, correct on a
    // check). quartiles[k] = learners reaching 25/50/75/95%; stops[id] = { answered, counts
    // {option: n}, right (checks; null on a reflection), skipped }; modes = learners per mode.
    for (const v of VIDEOS) {
        const ev = events.filter((e) => e.stream === 'video' && e.module === v.module && e.meta && e.uid).map((e) => ({ ...e, ms: toMs(e.ts) || e.clientTs || 0 })).sort((x, y) => x.ms - y.ms);
        if (!ev.length) continue;
        questions[safeKey(v.module)] = { kind: 'video', ranges: Object.fromEntries(RANGES.map((r) => {
            const a = since(r);
            const per = new Map();   // uid -> { pct, mode, answers: { stop: { choices, correct } }, skipped: Set }
            const P = (uid) => per.get(uid) || per.set(uid, { pct: 0, mode: null, answers: {}, skipped: new Set() }).get(uid);
            ev.forEach((e) => {
                if (e.ms < a) return;
                const x = P(e.uid);
                if (e.event === 'video_start') x.mode = String(e.meta.mode || x.mode || '');
                else if (e.event === 'video_progress') x.pct = Math.max(x.pct, Number(e.meta.pct) || 0);
                else if (e.event === 'video_complete') x.pct = Math.max(x.pct, 95);
                else if (e.event === 'video_stop_answer' && e.meta.stop) { x.answers[e.meta.stop] = { choices: Array.isArray(e.meta.choices) ? e.meta.choices.map(String) : [], correct: typeof e.meta.correct === 'boolean' ? e.meta.correct : null }; x.skipped.delete(e.meta.stop); }
                else if (e.event === 'video_stop_skip' && e.meta.stop && !x.answers[e.meta.stop]) x.skipped.add(String(e.meta.stop));
            });
            const learners = [...per.values()];
            const stops = {};
            learners.forEach((x) => {
                Object.entries(x.answers).forEach(([id, ans]) => {
                    const st = stops[safeKey(id)] || (stops[safeKey(id)] = { answered: 0, counts: {}, right: null, skipped: 0 });
                    st.answered++;
                    ans.choices.forEach((c) => { st.counts[safeKey(c)] = (st.counts[safeKey(c)] || 0) + 1; });
                    if (ans.correct !== null) st.right = (st.right || 0) + (ans.correct ? 1 : 0);
                });
                x.skipped.forEach((id) => { const st = stops[safeKey(id)] || (stops[safeKey(id)] = { answered: 0, counts: {}, right: null, skipped: 0 }); st.skipped++; });
            });
            const modes = {};
            learners.forEach((x) => { if (x.mode) modes[safeKey(x.mode)] = (modes[safeKey(x.mode)] || 0) + 1; });
            return [r, { learners: learners.length, quartiles: [25, 50, 75, 95].map((q) => learners.filter((x) => x.pct >= q).length), stops, modes }];
        })) };
    }
    // ---- LEARNERS (BI1, AA-121): the students behind every module tile ----
    // One compact row per learner per module, from the SAME `per` map the tile counts above
    // were taken from, so a list filtered to a range is the tile (public/insider/drill.js
    // tileTotals; scripts/check-invariants.js [drill] holds them equal on a fixture). Keys:
    //   u  uid            c  class code ('' when none)     l  last activity (ms)
    //   d  finished?      n  finished plays                s  furthest step (N when finished)
    //   t  { range: time on screen in that range (ms) }, only ranges with time
    //   m  mastered (true / false; null with no rule)   dev  the device most of their sessions used
    //   cm true when any of their sessions was a class play (Present mode, a class vote)
    //   sf start of their latest solo finish (ms; 0 when none): the rating rate's solo finishers
    //   ft [right, of] graded first tries (labs, Challenges, simulation predictions)
    //   q  { question number: 1 right on the first try, 2 right later, 0 not right }
    // ratings: [{ u: uid, r: stars, ms: savedMs }], the latest per student (the tile's ratingCount
    // source). Objects, not [uid, stars, ms]: Firestore refuses an array inside an array.
    // Insider shows names from its own users read; this document holds uids, never a name.
    // Admin-read-only like every insider_summary document (firestore.rules #17).
    const learnersByRow = {};
    perByRow.forEach(({ d, c, per, fb }, id) => {
        const meta = rowMeta.get(id) || null;
        const byUid = meta ? attemptsByMeta.get(meta.id) : null;
        const simFirst = new Map();   // uid -> { number: right? }
        if (d.type === 'sim') {
            const ev = events.filter((e) => e.stream === d.sim.stream && e.meta && e.uid).map((e) => ({ ...e, ms: toMs(e.ts) || e.clientTs || 0 })).sort((x, y) => x.ms - y.ms);
            const classS = new Set(ev.filter((e) => e.meta.mode === 'class' || (e.event === 'present_mode' && e.meta.on === true)).map((e) => e.sessionId));
            ev.forEach((e) => { if (!simEvent(d.sim, 'reveal', e) || e.meta.step == null || classS.has(e.sessionId)) return; const m = simFirst.get(e.uid) || simFirst.set(e.uid, {}).get(e.uid); if (!(e.meta.step in m)) m[e.meta.step] = e.meta.matched ? 1 : 0; });
        }
        const rows = [];
        per.forEach((x, uid) => {
            const u = U.get(uid) || {};
            const lastSess = [...x.sessions].sort((a, b) => b.startMs - a.startMs)[0];
            const devs = {}; x.sessions.forEach((s) => bump(devs, s.device || 'unknown'));
            const t = {};
            for (const r of RANGES) { const ms = M.timeOnScreen(x.sessions.filter((s) => s.startMs >= since(r))); if (ms > 0) t[r] = ms; }
            const solo = x.sessions.filter((s) => M.isFinished(s) && !isClassPlay(s)).map((s) => s.startMs);
            const row = {
                u: uid, c: String(u.classroomCode || (lastSess && lastSess.classroomCode) || ''), l: x.last, d: x.done,
                n: x.sessions.filter((s) => M.isFinished(s)).length + x.scores.filter((s) => M.isFinished(s) && !x.sessions.some((ss) => ss.sessionId && ss.sessionId === s.sessionId)).length,
                s: x.step, t, m: c.mastery ? M.isMastered(c, x.scores) === true : null,
                dev: Object.entries(devs).sort((a, b) => b[1] - a[1])[0]?.[0] || 'unknown',
                cm: x.sessions.some(isClassPlay), sf: solo.length ? Math.max(...solo) : 0,
            };
            let q = null;
            if (byUid && byUid.has(uid) && catalog.questionSplits) {
                q = {};
                catalog.questionSplits(meta, [{ uid, modules: { [meta.id]: { attempts: catalog.attemptsByStep(meta, byUid.get(uid)) } } }]).forEach((qq) => { if (qq.graded && qq.firstStudents) q[qq.number] = qq.firstRight ? 1 : (qq.allRight ? 2 : 0); });
            } else if (simFirst.has(uid)) q = simFirst.get(uid);
            if (q && Object.keys(q).length) { row.q = q; const v = Object.values(q); row.ft = [v.filter((k) => k === 1).length, v.length]; }
            rows.push(row);
        });
        learnersByRow[id] = { rows, ratings: fb.map((f) => ({ u: f.uid, r: f.rating, ms: f.ms })) };
    });
    const learnersOut = { asOf: now, modules: learnersByRow };
    // A Firestore document holds 1 MiB. Should the lists outgrow ~900 KB, the per-question
    // marks go first (the panels that need them say so); the tile lists stay whole.
    if (JSON.stringify(learnersOut).length > 900e3) { Object.values(learnersByRow).forEach((m) => m.rows.forEach((r) => { delete r.q; })); learnersOut.trimmed = 'q'; }

    // AA-119: impossible numbers, as plain-English alarms (Insider → Ops → Data health), and how
    // many stored ratings were not 1 to 5. Live modules only: retired ones are not in defs.
    const modules = { rows: moduleRows, questions, integrity: { alarms: ratingIntegrity(moduleRows), ratingsIgnored } };

    // ---- GROWTH (AA-73): one funnel and one table of sources, per range ----
    // FUNNEL: page views -> teachers who accepted the teacher terms -> classes created ->
    // those classes with a learner's session or score in the range -> Pro teachers among
    // the teachers who created those classes (Insider has no school record: one Pro teacher
    // stands for one Pro school). Revenue is added on the page from Channels' own data.
    // SOURCES: grouped into TPT, Facebook, Blog, Direct / email and the other channels (the
    // Channels page's platforms), with page views, sessions, teacher sign-ups and classes.
    // A teacher is credited to the source of their How I Build article or to Teacher invite
    // (signupSource "article:" / "invite:"), else
    // of their earliest tracked visit (a session of theirs, teacher rows included), else
    // "not recorded".
    const firstVisit = new Map();   // uid -> earliest session (any role)
    raw.sessions.filter(real).forEach((s) => { const ms = toMs(s.startedAt); const f = firstVisit.get(s.uid); if (s.uid && ms && (!f || ms < f.ms)) firstVisit.set(s.uid, { ms, key: sourceKey(s) }); });
    const teacherGroup = (u) => (u && String(u.signupSource || '').startsWith('article:') ? 'blog' : String((u && u.signupSource) || '').startsWith('invite:') ? 'invite' : firstVisit.has(u && u.uid) ? groupOf(firstVisit.get(u.uid).key) : 'unknown');
    const userBy = new Map(users.map((u) => [u.uid, u]));
    const realClasses = raw.classrooms.filter((cl) => !testUids.has(cl.teacherUid));
    const growth = { groups: GROUP_LABEL, ranges: {} };
    for (const r of RANGES) {
        const a = since(r), fromDay = r ? dayKey(a) : '';
        const newTeachers = users.filter((u) => consentMs(u) >= a && consentMs(u) > 0);
        const newClasses = realClasses.filter((cl) => toMs(cl.createdAt) >= a && (r === 0 || toMs(cl.createdAt) > 0));
        const activeUid = new Set([...sessionsAll.filter((s) => s.startMs >= a).map((s) => s.uid), ...scoresAll.filter((s) => s.ms >= a).map((s) => s.uid)]);
        const activeClasses = newClasses.filter((cl) => (classUids[cl.code] || []).some((uid) => activeUid.has(uid)));
        const proTeachers = new Set(activeClasses.map((cl) => cl.teacherUid).filter((uid) => uid && isPro(uid)));
        const views = pageviews.filter((p) => p.day >= fromDay && !isPick(p));
        const g = {};
        const G = (k) => g[k] || (g[k] = { group: k, label: GROUP_LABEL[k], views: 0, sessions: 0, teacherSignups: 0, classes: 0, keys: new Set() });
        views.forEach((p) => { const k = pvKey(p); G(groupOf(k)).views += p.count; G(groupOf(k)).keys.add(k); });
        sessionsAll.filter((s) => s.startMs >= a).forEach((s) => { const k = sourceKey(s); G(groupOf(k)).sessions++; G(groupOf(k)).keys.add(k); });
        newTeachers.forEach((u) => { G(teacherGroup(u)).teacherSignups++; });
        newClasses.forEach((cl) => { G(teacherGroup(userBy.get(cl.teacherUid) || { uid: cl.teacherUid })).classes++; });
        growth.ranges[r] = {
            funnel: { visits: views.reduce((x, p) => x + p.count, 0), teacherSignups: newTeachers.length, classesCreated: newClasses.length, classesActive: activeClasses.length, proTeachers: proTeachers.size },
            sources: Object.values(g).map((x) => ({ ...x, keys: [...x.keys].slice(0, 30) })).sort((x, y) => y.views - x.views || y.sessions - x.sessions || y.teacherSignups - x.teacherSignups),
        };
    }

    // ---- DAYS (DR1, AA-124, 2026-12-19): every figure Today, Growth and Learning show, per UTC day ----
    // So Insider can show any range (This week, 7 / 30 / 90 days, Custom…) and the previous range
    // of the same length without a live read. A count that adds up across days (new learners,
    // teacher sign-ups, visits, a rating's sum) is a number per day. A count of DIFFERENT things
    // (learners, classes, plays) does not add up across days (one student on three days is one
    // learner), so each day lists the things themselves as small integers, and the page counts
    // the UNION of the days in its range (public/insider/range.js). The integers are numbered
    // afresh by each run and mean nothing outside it: no uid, class code or session id is
    // written. For a range that ends on the rollup's own day, the union over its days is the
    // fixed-range figure above (scripts/check-invariants.js [days] holds that for 7, 30 and 90
    // days). Medians do not combine: each day keeps its own (md), and a custom range shows the
    // median of the daily medians, labelled "≈". Definitions: docs/data-dictionary.md §10b.
    // HF3 (AA-131): this part must never stop the run. Should it throw, daysOut is null, the
    // error is kept (daysError), and run() writes everything else and records it for Data health.
    let daysOut = null, daysError = null;
    try {
    const idx = () => { const m = new Map(); return (k) => (m.has(k) ? m.get(k) : (m.set(k, m.size), m.size - 1)); };
    const uidN = idx(), classN = idx(), playN = idx(), teacherN = idx();
    const DD = {};
    const dd = (ms) => { const k = dayKey(ms); return DD[k] || (DD[k] = { al: new Set(), nl: 0, fp: new Set(), fl: 0, ca: new Set(), ts: 0, v: 0, cc: new Set(), gc: new Set(), src: {}, mod: {}, bz: {} }); };
    const S2 = (o, k) => o[k] || (o[k] = new Set());
    // Active learners and classes with activity: a learning action (metrics.js sessionActionMs,
    // a score's lastUpdated) on the day. A learner is active in a range when any of their
    // actions falls in it, which is metrics.js isActive for a range ending now.
    const actionDays = (rec) => new Set([...rec.sessions.map((s) => M.sessionActionMs(s)), ...rec.scores.map((s) => toMs(s.lastUpdated))].filter((ms) => ms > 0).map(dayKey));
    const actByUid = new Map();
    U.forEach((u) => actByUid.set(u.uid, actionDays(u.rec)));
    learners.forEach((u) => { actByUid.get(u.uid).forEach((k) => dd(Date.parse(k)).al.add(uidN(u.uid))); const first = M.firstActionMs(u.rec); if (first) dd(first).nl++; });
    Object.entries(classUids).forEach(([code, uids]) => uids.forEach((uid) => (actByUid.get(uid) || []).forEach((k) => dd(Date.parse(k)).ca.add(classN(code)))));
    users.forEach((u) => { const t = consentMs(u); if (t) dd(t).ts++; });
    // Finishes: a play (uid | session id) with a finished session or score on the day.
    const finRow = (ms, key, fin) => { if (!fin || !ms) return; if (key) dd(ms).fp.add(playN(key)); else dd(ms).fl++; };
    sessionsAll.forEach((s) => { if (moduleOfSession(s)) finRow(s.startMs, s.sessionId && `${s.uid}|${s.sessionId}`, M.isFinished(s)); });
    scoresAll.forEach((s) => { if (moduleByName[s.gameName]) finRow(s.ms, s.sessionId && `${s.uid}|${s.sessionId}`, M.isFinished(s)); });
    // Busiest modules: learners with a session on the module that day (bz.l), and learners with a
    // finished session or score on it that day (bz.f); finished in a range is f ∩ l.
    const bzNames = {};
    const bzSlot = (ms, m) => { const k = safeKey(m); bzNames[k] = [nameByModule[m] || m, linkByModule[m] || '#/courses']; const o = dd(ms).bz; return o[k] || (o[k] = { l: new Set(), f: new Set() }); };
    sessionsAll.forEach((s) => { if (!s.uid || !s.startMs || s.stream === 'help' || !isModule(s.module)) return; const b = bzSlot(s.startMs, s.module); b.l.add(uidN(s.uid)); if (M.isFinished(s)) b.f.add(uidN(s.uid)); });
    scoresAll.forEach((s) => { const m = moduleByName[s.gameName]; if (!m || !s.uid || !s.ms || !M.isFinished(s) || !isModule(m)) return; bzSlot(s.ms, m).f.add(uidN(s.uid)); });
    // Growth: visits (page views, not the welcome picks), classes created, classes with a
    // learner's session or score, and the sources table, all by the same rules as `growth`.
    const srcSlot = (ms, g) => { const o = dd(ms).src; return o[g] || (o[g] = { v: 0, s: 0, t: 0, c: 0 }); };
    pageviews.forEach((p) => { if (isPick(p) || !/^\d{4}-\d\d-\d\d$/.test(p.day)) return; const ms = Date.parse(`${p.day}T12:00:00Z`); dd(ms).v += p.count; srcSlot(ms, groupOf(pvKey(p))).v += p.count; });
    sessionsAll.forEach((s) => { if (s.startMs) srcSlot(s.startMs, groupOf(sourceKey(s))).s++; });
    users.forEach((u) => { const t = consentMs(u); if (t) srcSlot(t, teacherGroup(u)).t++; });
    const classTeacher = [], proTeachers = new Set();
    realClasses.forEach((cl) => {
        const t = toMs(cl.createdAt); if (!t) return;
        const n = classN(cl.code); dd(t).cc.add(n); srcSlot(t, teacherGroup(userBy.get(cl.teacherUid) || { uid: cl.teacherUid })).c++;
        classTeacher[n] = cl.teacherUid ? teacherN(cl.teacherUid) : -1;
        if (cl.teacherUid && isPro(cl.teacherUid)) proTeachers.add(teacherN(cl.teacherUid));
    });
    const growthActive = new Map();   // uid -> days with a session started or a score saved
    const gA = (uid, ms) => { if (!uid || !ms) return; if (!growthActive.has(uid)) growthActive.set(uid, new Set()); growthActive.get(uid).add(dayKey(ms)); };
    sessionsAll.forEach((s) => gA(s.uid, s.startMs)); scoresAll.forEach((s) => gA(s.uid, s.ms));
    realClasses.forEach((cl) => { if (!toMs(cl.createdAt)) return; (classUids[cl.code] || []).forEach((uid) => (growthActive.get(uid) || []).forEach((k) => dd(Date.parse(k)).gc.add(classN(cl.code)))); });
    // Learning: per module, the same learners / finished / solo finishers / raters as `modules`.
    perByRow.forEach(({ d, per, fb }, id) => {
        const prByUid = new Map();
        d.pr.forEach((p) => { if (!p.uid) return; if (!prByUid.has(p.uid)) prByUid.set(p.uid, []); prByUid.get(p.uid).push(p.ms); });
        const slot = (ms) => { const o = dd(ms).mod; return o[id] || (o[id] = { l: new Set(), f: new Set(), s: new Set(), r: new Set(), rs: 0, rc: 0, sp: 0, t: new Map() }); };
        per.forEach((x, uid) => {
            const moments = [...x.sessions.map((s) => Math.max(s.startMs, s.lastMs || 0)), ...x.scores.map((s) => s.ms), ...(prByUid.get(uid) || [])];
            new Set(moments.filter((ms) => ms > 0).map(dayKey)).forEach((k) => { const o = slot(Date.parse(k)); o.l.add(uidN(uid)); if (x.done) o.f.add(uidN(uid)); });
            const byDay = new Map();
            x.sessions.forEach((s) => { if (!s.startMs) return; const k = dayKey(s.startMs); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(s); });
            byDay.forEach((ss, k) => { const ms = M.timeOnScreen(ss); if (ms > 0) slot(Date.parse(k)).t.set(uid, ms); });
        });
        d.ss.forEach((s) => { if (s.startMs && s.uid && M.isFinished(s) && !isClassPlay(s)) { const o = slot(s.startMs); o.s.add(uidN(s.uid)); o.sp++; } });
        d.ss.forEach((s) => { if (s.startMs && !s.uid && M.isFinished(s) && !isClassPlay(s)) slot(s.startMs).sp++; });
        fb.forEach((f) => { if (!f.ms) return; const o = slot(f.ms); o.rs += f.rating; o.rc++; if (f.uid) o.r.add(uidN(f.uid)); });
    });
    const arr = (s) => [...s].sort((a, b) => a - b);
    const days2 = {};
    Object.keys(DD).sort().forEach((k) => {
        const x = DD[k], o = {};
        if (x.al.size) o.al = arr(x.al); if (x.nl) o.nl = x.nl; if (x.fp.size) o.fp = arr(x.fp); if (x.fl) o.fl = x.fl;
        if (x.ca.size) o.ca = arr(x.ca); if (x.ts) o.ts = x.ts; if (x.v) o.v = x.v; if (x.cc.size) o.cc = arr(x.cc); if (x.gc.size) o.gc = arr(x.gc);
        if (Object.keys(x.src).length) o.src = x.src;
        const mod = {};
        Object.entries(x.mod).forEach(([id, m]) => {
            const t = [...m.t.values()];
            mod[id] = { l: arr(m.l), ...(m.f.size ? { f: arr(m.f) } : {}), ...(m.s.size ? { s: arr(m.s) } : {}), ...(m.r.size ? { r: arr(m.r) } : {}), ...(m.rc ? { rs: m.rs, rc: m.rc } : {}), ...(m.sp ? { sp: m.sp } : {}), ...(t.length ? { md: median(t) } : {}) };
        });
        if (Object.keys(mod).length) o.mod = mod;
        const bz = {};
        Object.entries(x.bz).forEach(([m, b]) => { bz[m] = { l: arr(b.l), ...(b.f.size ? { f: arr(b.f) } : {}) }; });
        if (Object.keys(bz).length) o.bz = bz;
        if (Object.keys(o).length) days2[k] = o;
    });
    daysOut = { asOfDay: dayKey(now), days: days2, classTeacher: classTeacher.map((t) => (t === undefined ? -1 : t)), pro: arr(proTeachers), modules: bzNames };
    } catch (e) { daysError = `computing the days: ${(e && e.message) || e}`; }

    // ---- PEOPLE (ON1, AA-100): each person's onboarding journey, for Insider → People ----
    const people2 = withTest ? [] : peopleRows({ raw, users, U, T, M, now, classesByTeacher, classUids, extrasByClass, isTeacherish, moduleName: moduleNamer(catalog) });

    // ---- THE HAPPY PATH (MH1, AA-138): stage funnels, check-in response rate, Again? counts ----
    const pathPeople = withTest ? peopleRows({ raw, users, U, T, M, now, classesByTeacher, classUids, extrasByClass, isTeacherish }) : people2;
    const path = happyPath({ raw, real, testUids, U, T, M, now, people: pathPeople, classesByTeacher, classUids, bySlug, byGameName });
    // Each class's teacher sees how many teachers answered Again? per module (counts only), so her
    // check-in knows when Time may be asked (mission-control/checkin.js). Without test data, like
    // every class_summary.
    Object.values(classSummaries).forEach((c) => { c.checkinAgain = path.againByModule; });
    delete path.againByModule;

    // ---- TOTALS (AA-193): the exact figures behind functions/totals.js, which rounds and hides
    // before anything is written. Never written as they are. Everyone who learned, visitors with
    // no profile too (games and simulations make none); teachers and test accounts are out.
    // RETURNING: learned in the range, and on two or more different days ever.
    const totals = (() => {
        const acts = [...U.values()].filter((u) => u.orphan || isLearner(u)).map((u) => {
            const at = [...u.rec.sessions.map((s) => ({ ms: s.startMs || s.lastMs, done: M.isFinished(s) })), ...u.rec.scores.map((s) => ({ ms: toMs(s.lastUpdated), done: M.isFinished(s) }))].filter((x) => x.ms > 0);
            return { at, last: Math.max(0, ...at.map((x) => x.ms)), days: new Set(at.map((x) => dayKey(x.ms))).size };
        }).filter((x) => x.last > 0);
        const overall = Object.fromEntries(RANGES.map((r) => {
            const a = since(r), ls = acts.filter((x) => x.last >= a), rated = feedback.filter((f) => f.uid && isRating(f.rating) && f.ms >= a);
            return [r, {
                learners: ls.length, finished: ls.filter((x) => x.at.some((y) => y.done && y.ms >= a)).length, returning: ls.filter((x) => x.days >= 2).length,
                raters: new Set(rated.map((f) => f.uid)).size, rating: rated.length ? mean(rated.map((f) => f.rating)) : null,
            }];
        }));
        const real2 = raw.classrooms.filter((c) => !testUids.has(c.teacherUid));
        return { overall, teachers: overview.users.byType.Teacher || 0, classes: real2.length, classesOfFive: real2.filter((c) => classSummaries[c.code].students >= MIN_CLASS).length };
    })();
    return { totals, overview, path, games, simulations, espanol, sources, teachers, learning, blog, today, modules, growth, days: daysOut, daysError, learners: learnersOut, classSummaries, daily, teacherHidden, people: people2 };
}

/* PEOPLE ROWS (ON1, AA-100, 2026-12-11). One row per non-test profile (users/{uid}), for
   Insider → People's Joined, Last active, Visits and Onboarding columns and the drawer's
   "Getting started" timeline. COUNTS AND STEP DATES ONLY: no list of visits or sign-ins is
   ever stored (tests/… and functions/test/rollups.test.js check the shape).

     uid, role ('teacher' | 'student'), via ('google' | 'code' | 'email' | 'guest')
     createdMs      the Auth account's creation (a student with no account: their first visit)
     lastSignInMs   the Auth account's last sign-in, or null
     lastActiveMs   a student: metrics.js lastActionMs; a teacher: their last sign-in or own visit
     visits30       sessions started in the last 30 days (a teacher: their own, kept apart from
                    every learner figure as everywhere else)
     days30         distinct UTC days in the last 30 days with a learning action (a teacher: a visit)
     weeks          8 numbers, oldest first: days active in each of the last 8 weeks
     startModule    a student: the module of their first learning action (a registry name), or null
     steps          per step: a ms date, 'unknown' (done, no date kept) or null (not yet)
       teacher  join (Auth created), terms (teacherConsent.acceptedAt), class (earliest
                classrooms.createdAt of theirs), student (earliest classroom_members.joinedAt
                in their classes), assign (earliest classrooms.firstAssignedAt; 'unknown' when a
                class has assignments and no date), active (the latest learning action of a
                learner in one of their classes, when within 7 days)
       student  join, start (first LEARNING ACTION, metrics.js firstActionMs: a visit with no
                learning action is not a start), finish (first finished, metrics.js isFinished),
                klass (earliest classroom_members.joinedAt), save (a save code or Google on the
                Auth account: 'unknown', no date is kept) */
const TEACHER_STEPS = ['join', 'terms', 'class', 'student', 'assign', 'active'];
const STUDENT_STEPS = ['join', 'start', 'finish', 'klass', 'save'];
/* A session's or score's module name, from the registry (the names Insider's other pages
   show): by registry id or telemetry module, a simulation's stream, or a game_scores
   gameName. null when the registry doesn't know it. */
function moduleNamer(catalog) {
    const byKey = new Map(), byStream = new Map();
    const put = (k, name) => { if (k && name && !byKey.has(k)) byKey.set(k, name); };
    [...(catalog.COURSES || []), ...(catalog.OFF_FUNNEL_COURSES || []), ...(catalog.GAMES || []), ...(catalog.ESPANOL || []), ...(catalog.VIDEOS || [])].forEach((c) => {
        [c.id, c.module, c.registryId, ...(c.gameNames || [])].forEach((k) => put(k, c.name));
    });
    (catalog.SIMS || []).forEach((c) => { [c.id, ...(c.gameNames || [])].forEach((k) => put(k, c.name)); if (c.stream) byStream.set(c.stream, c.name); });
    return (r) => (r && (byKey.get(r.module) || byKey.get(r.gameName) || byStream.get(r.stream))) || null;
}

function peopleRows({ raw, users, U, T, M, now, classesByTeacher, classUids, extrasByClass, isTeacherish, moduleName = () => null }) {
    const accounts = new Map((raw.accounts || []).map((a) => [a.uid, a]));
    const minMs = (list) => { const v = list.filter((x) => typeof x === 'number' && x > 0); return v.length ? Math.min(...v) : null; };
    const D30 = now - 30 * DAY, WEEK = 7 * DAY;
    // Days active: a Set of UTC day keys per uid, from the given moments.
    const weeksOf = (moments) => {
        const w = new Array(8).fill(0), seen = new Set();
        moments.forEach((ms) => {
            if (!ms || ms > now) return;
            const i = 7 - Math.floor((now - ms) / WEEK);
            if (i < 0 || i > 7) return;
            const k = dayKey(ms);
            if (seen.has(k)) return;
            seen.add(k); w[i]++;
        });
        return w;
    };
    const days30Of = (moments) => new Set(moments.filter((ms) => ms >= D30 && ms <= now).map(dayKey)).size;
    // classroom_members.joinedAt per uid and per class code (the earliest).
    const joinedByUid = new Map(), joinedByCode = new Map();
    raw.members.forEach((m) => {
        const t = toMs(m.joinedAt);
        if (!m.uid || !m.classroomCode) return;
        if (!joinedByUid.has(m.uid)) joinedByUid.set(m.uid, []);
        joinedByUid.get(m.uid).push(t);
        if (!joinedByCode.has(m.classroomCode)) joinedByCode.set(m.classroomCode, []);
        if (!T.uids.has(m.uid)) joinedByCode.get(m.classroomCode).push(t);
    });
    // A teacher's own visits (previews, Presentar), which never reach a learner figure.
    const ownSessions = new Map();
    (raw.sessions || []).forEach((s) => {
        if (!s.uid || s.isTest === true || isTestVisit(s) || !T.isTeacherRow(s)) return;
        if (!ownSessions.has(s.uid)) ownSessions.set(s.uid, []);
        ownSessions.get(s.uid).push(s);
    });
    const hasAssignments = (cl) => (cl.assignedModules || []).length + (cl.assignedGames || []).length + (cl.assignedSims || []).length > 0 || (extrasByClass.get(cl.code) || 0) > 0;
    const rows = [];
    for (const u of users) {
        const acct = accounts.get(u.uid) || null;
        const teacher = isTeacherish(u);
        const lastSignInMs = (acct && acct.lastSignInMs) || null;
        let row;
        if (teacher) {
            const cls = classesByTeacher.get(u.uid) || [];
            const own = ownSessions.get(u.uid) || [];
            const ownStarts = own.map((s) => toMs(s.startedAt)).filter(Boolean);
            const kidsJoined = cls.flatMap((cl) => joinedByCode.get(cl.code) || []);
            const anyStudent = cls.some((cl) => (classUids[cl.code] || []).length > 0);
            const assigned = cls.filter(hasAssignments);
            const assignDates = cls.map((cl) => toMs(cl.firstAssignedAt)).filter(Boolean);
            const undated = assigned.some((cl) => !toMs(cl.firstAssignedAt));
            const learnerLast = Math.max(0, ...cls.flatMap((cl) => (classUids[cl.code] || []).map((uid) => (U.get(uid) ? M.lastActionMs(U.get(uid).rec) : 0))));
            const consent = toMs(u.teacherConsent && u.teacherConsent.acceptedAt);
            const createdMs = (acct && acct.createdMs) || null;
            const steps = {
                join: createdMs || 'unknown',
                terms: consent || (u.teacherConsent ? 'unknown' : null),
                class: cls.length ? (minMs(cls.map((cl) => toMs(cl.createdAt))) || 'unknown') : null,
                student: anyStudent ? (minMs(kidsJoined) || 'unknown') : null,
                assign: undated ? 'unknown' : (minMs(assignDates) || (assigned.length ? 'unknown' : null)),
                active: learnerLast && now - learnerLast <= 7 * DAY ? learnerLast : null,
            };
            row = {
                uid: u.uid, role: 'teacher', via: viaOf(u, acct), createdMs, lastSignInMs,
                ...(acct && acct.authName ? { authName: acct.authName } : {}),
                lastActiveMs: Math.max(lastSignInMs || 0, toMs(u.lastLogin), ...own.map((s) => Math.max(toMs(s.lastSeenAt), toMs(s.startedAt)))) || null,
                visits30: ownStarts.filter((ms) => ms >= D30 && ms <= now).length,
                days30: days30Of(ownStarts), weeks: weeksOf(ownStarts), steps,
            };
        } else {
            const x = U.get(u.uid);
            const rec = x ? x.rec : { sessions: [], scores: [] };
            const starts = rec.sessions.map((s) => toMs(s.startedAt)).filter(Boolean);
            const actions = [...rec.sessions.map((s) => M.sessionActionMs(s)), ...rec.scores.map((s) => toMs(s.lastUpdated))].filter(Boolean);
            const finishedAt = minMs([...rec.sessions.filter((s) => M.isFinished(s)).map((s) => M.sessionActionMs(s) || toMs(s.startedAt)), ...rec.scores.filter((s) => M.isFinished(s)).map((s) => toMs(s.lastUpdated))]);
            const anyFinished = rec.sessions.some((s) => M.isFinished(s)) || rec.scores.some((s) => M.isFinished(s));
            const firstStart = minMs(starts);
            const createdMs = (acct && acct.createdMs) || firstStart || null;
            // STARTED = the first LEARNING ACTION (metrics.js firstActionMs, Insider's "New"
            // rule; the same actions as Last active), not the first visit: a session opened by a
            // tap with nothing done is a visit, not a start. startModule names what it was in.
            const firstAction = M.firstActionMs(rec) || null;
            const firstHit = !firstAction ? null
                : rec.sessions.find((s) => M.firstActionMs({ sessions: [s], scores: [] }) === firstAction)
                || rec.scores.find((s) => toMs(s.lastUpdated) === firstAction) || null;
            const inClass = joinedByUid.has(u.uid) || !!u.classroomCode;
            const via = viaOf(u, acct);
            row = {
                uid: u.uid, role: 'student', via, createdMs, lastSignInMs,
                ...(u.activityOff === true || u.activityOffDevice === true ? { activityOff: true } : {}),   // AA-192
                lastActiveMs: M.lastActionMs(rec) || null,
                startModule: firstHit ? moduleName(firstHit) : null,
                visits30: starts.filter((ms) => ms >= D30 && ms <= now).length,
                days30: days30Of(actions), weeks: weeksOf(actions),
                steps: {
                    join: createdMs || 'unknown',
                    start: firstAction,
                    finish: anyFinished ? (finishedAt || 'unknown') : null,
                    klass: inClass ? (minMs(joinedByUid.get(u.uid) || []) || 'unknown') : null,
                    save: via === 'code' || via === 'google' ? 'unknown' : null,
                },
            };
        }
        rows.push(row);
    }
    return rows.sort((a, b) => (b.createdMs || 0) - (a.createdMs || 0) || (a.uid < b.uid ? -1 : 1));
}
/* THE HAPPY PATH (MH1, AA-138, 2026-12-19). insider_summary/path (and test_path): the Happy Path
   Map's five teacher stages and five student stages, per UTC day of each person's first stage,
   for Insider → Growth → Happy path, plus the teacher check-in response rate for Data health.
   The stage definitions are metrics.js's (teacherPath, studentPath, pathDays); this finds each
   person's moments. COUNTS ONLY: per day, how many reached each stage and the gaps between
   stages, never who (no uid, class code or session id). Like days_* (HF3, AA-131), each funnel's
   days are ONE JSON string, so the document is a few index entries whatever its size; a day's
   gap list over PATH_GAPS_MAX is thinned evenly (its median barely moves).

     teachers, students   JSON strings of metrics.pathDays()
     checkins             { days: 30, shown, answered, dismissed }: Mission Control's check-in
                          actions on the teacher stream (t_action checkin_*) in the last 30 days
     badges               { days: 30, earned, students, nextClicks, opens } (SB1, AA-141): the skill
                          badges in the last 30 days, for stage 5 "Own my growth": badge_earned
                          events, the students who earned one, badge_next_click and myskills_open.
                          Counts only, never which skill or who.
     rescue               { sent, opened, gotStudent } (RN1, AA-182): rescue notes ever sent, the
                          classes whose note's button was pressed (t_action rescue_open), and the
                          classes a student joined within 14 days of the note. Classes since deleted
                          are not in it.
   againByModule (on class_summary, not here): module id -> teacher check-ins that answered Again?. */
const PATH_GAPS_MAX = 200;
const BADGE_EVENTS = ['badge_earned', 'badge_next_click', 'myskills_open'];
const CHECKIN_ACTIONS = { checkin_shown: 'shown', checkin_answered: 'answered', checkin_dismissed: 'dismissed' };
function thinGaps(days) {
    Object.values(days).forEach((d) => Object.keys(d.g || {}).forEach((id) => {
        const l = d.g[id];
        if (l.length <= PATH_GAPS_MAX) return;
        const s = [...l].sort((a, b) => a - b), step = s.length / PATH_GAPS_MAX;
        d.g[id] = Array.from({ length: PATH_GAPS_MAX }, (_, i) => s[Math.floor(i * step)]);
    }));
    return days;
}
function happyPath({ raw, real, testUids, U, T, M, now, people, classesByTeacher, classUids, bySlug, byGameName }) {
    const isHelp = (s) => M.isHelpSession(s);
    // ---- teachers ----
    const tActions = (raw.tActions || []).filter((e) => e && e.uid && real(e) && e.meta && e.meta.action).map((e) => ({ ...e, ms: toMs(e.ts) || Number(e.clientTs) || 0 }));
    const assignedBy = new Map();
    tActions.filter((e) => e.meta.action === 'content_assigned').forEach((e) => { if (!assignedBy.has(e.uid)) assignedBy.set(e.uid, []); assignedBy.get(e.uid).push(e.ms); });
    // A teacher's own lesson visits (a preview, Presentar): any non-test session that is a
    // teacher row (a teacher profile's, or one marked role 'teacher', so a teacher visitor with no
    // account counts too).
    const previewBy = new Map();
    (raw.sessions || []).forEach((s) => {
        if (!s.uid || !real(s) || !T.isTeacherRow(s) || isHelp(s) || !(s.module || s.stream)) return;
        const ms = toMs(s.startedAt); if (!ms) return;
        previewBy.set(s.uid, Math.min(previewBy.get(s.uid) || Infinity, ms));
    });
    // Each learner's finishes, as { ms, visit }.
    const finishesOf = (rec) => [
        ...rec.sessions.filter((s) => !isHelp(s) && M.isFinished(s)).map((s) => ({ ms: M.sessionActionMs(s) || toMs(s.startedAt), visit: s.sessionId || s.id })),
        ...rec.scores.filter((s) => M.isFinished(s)).map((s) => ({ ms: toMs(s.lastUpdated), visit: s.sessionId || s.id })),
    ].filter((x) => x.ms > 0);
    const joinedAt = new Map();   // `${code}|${uid}` -> ms
    (raw.members || []).forEach((m) => { if (m.classroomCode && m.uid) joinedAt.set(`${m.classroomCode}|${m.uid}`, toMs(m.joinedAt)); });
    const teacherRows = people.filter((r) => r.role === 'teacher');
    const seen = new Set(teacherRows.map((r) => r.uid));
    const teachers = teacherRows.map((r) => {
        let results = null;
        for (const cl of classesByTeacher.get(r.uid) || []) {
            for (const uid of classUids[cl.code] || []) {
                const x = U.get(uid); if (!x) continue;
                const from = joinedAt.get(`${cl.code}|${uid}`) || 0;
                finishesOf(x.rec).forEach((f) => { if (f.ms >= from && (results === null || f.ms < results)) results = f.ms; });
            }
        }
        return M.teacherPath({ signUpMs: r.createdMs, previewMs: previewBy.get(r.uid) || null, studentMs: (r.steps && r.steps.student) || null, resultsMs: results, assignedMs: assignedBy.get(r.uid) || [], lastActiveMs: r.lastActiveMs }, now);
    });
    // Teacher visitors with no teacher profile row: Try it at most.
    previewBy.forEach((ms, uid) => { if (!seen.has(uid) && !testUids.has(uid)) teachers.push(M.teacherPath({ previewMs: ms }, now)); });

    // ---- students ----
    const regOf = (s) => (s.module && bySlug[s.module] && bySlug[s.module].registryId) || s.module || null;
    const assignedTo = new Map();   // uid -> Set(registry id)
    const add = (uid, ids) => { if (!assignedTo.has(uid)) assignedTo.set(uid, new Set()); ids.forEach((id) => assignedTo.get(uid).add(id)); };
    (raw.classrooms || []).forEach((cl) => {
        const ids = [...(cl.assignedModules || []), ...(cl.assignedGames || []), ...(cl.assignedSims || [])];
        (classUids[cl.code] || []).forEach((uid) => add(uid, ids));
    });
    (raw.assignments || []).forEach((x) => { if (x.uid) add(x.uid, [...(x.modules || []), ...(x.games || []), ...(x.sims || [])]); });
    const viaBy = new Map(people.filter((r) => r.role === 'student').map((r) => [r.uid, r.via]));
    const students = [];
    U.forEach((x, uid) => {
        if (T.uids.has(uid) || testUids.has(uid) || x.role === 'teacher') return;
        // Activity details off (AA-192): this path is made of visits, and theirs aren't recorded.
        // Counted, they would sit at "started" for ever, so they are left out of it.
        if (x.activityOff === true || x.activityOffDevice === true) return;
        const mine = assignedTo.get(uid) || new Set();
        let unassigned = null;
        x.rec.sessions.forEach((s) => {
            if (isHelp(s)) return;
            const id = regOf(s), ms = M.firstActionMs({ sessions: [s], scores: [] });
            if (!id || !ms || mine.has(id)) return;
            if (unassigned === null || ms < unassigned) unassigned = ms;
        });
        const via = viaBy.get(uid);
        students.push(M.studentPath({ startMs: M.firstActionMs(x.rec), finishes: finishesOf(x.rec), saved: via === 'code' || via === 'google', unassignedMs: unassigned }));
    });

    // ---- check-ins ----
    const since = now - 30 * DAY;
    const checkins = { days: 30, shown: 0, answered: 0, dismissed: 0 };
    tActions.forEach((e) => { const k = CHECKIN_ACTIONS[e.meta.action]; if (k && e.ms >= since && e.ms <= now) checkins[k]++; });
    // ---- skill badges (SB1, AA-141) ----
    const badges = { days: 30, earned: 0, students: 0, nextClicks: 0, opens: 0 };
    const earners = new Set();
    (raw.badgeEvents || []).forEach((e) => {
        if (!e || !e.uid || !real(e) || testUids.has(e.uid) || T.uids.has(e.uid)) return;
        const ms = toMs(e.ts) || Number(e.clientTs) || 0;
        if (ms < since || ms > now) return;
        if (e.event === 'badge_earned') { badges.earned++; earners.add(e.uid); }
        else if (e.event === 'badge_next_click') badges.nextClicks++;
        else if (e.event === 'myskills_open') badges.opens++;
    });
    badges.students = earners.size;
    // ---- Teach it live (AA-188) ----  live classes run, and how many different teachers ran one.
    const liveRuns = tActions.filter((e) => e.meta.action === 'live_start' && !testUids.has(e.uid) && e.ms <= now);
    const liveOf = (list) => ({ classes: list.length, teachers: new Set(list.map((e) => e.uid)).size });
    const live = { days: 30, ...liveOf(liveRuns.filter((e) => e.ms >= since)), all: liveOf(liveRuns) };
    // ---- rescue notes (RN1, AA-182) ----
    const noted = (raw.rescueNotes || []).filter((n) => n && n.code && toMs(n.sentAt) && !testUids.has(n.uid));
    const openedCodes = new Set(tActions.filter((e) => e.meta.action === 'rescue_open').map((e) => e.meta.classCode));
    const rescue = {
        sent: noted.length,
        opened: noted.filter((n) => openedCodes.has(n.code)).length,
        gotStudent: noted.filter((n) => {
            const at = toMs(n.sentAt);
            return (raw.members || []).some((m) => m.classroomCode === n.code && m.uid !== n.uid && !testUids.has(m.uid) && toMs(m.joinedAt) > at && toMs(m.joinedAt) <= at + 14 * DAY);
        }).length,
    };
    const againByModule = {};
    (raw.checkins || []).forEach((c) => {
        if (!c || !c.moduleId || testUids.has(c.teacherUid) || c.again === undefined) return;
        const k = safeKey(c.moduleId); againByModule[k] = (againByModule[k] || 0) + 1;
    });
    return {
        teachers: JSON.stringify(thinGaps(M.pathDays(M.TEACHER_PATH, teachers))),
        students: JSON.stringify(thinGaps(M.pathDays(M.STUDENT_PATH, students))),
        checkins, againByModule, badges, rescue, live,
    };
}

const PEOPLE_CHUNK = 400;
function bump2(map, k) { map.set(k, (map.get(k) || 0) + 1); }

// ---------------------------------------------------------------------------------------
// The job: read everything (streamed, so no query is ever capped), compute, write.
// ---------------------------------------------------------------------------------------
// loadArticles: the How I build articles in hub order (generated by scripts/build-how-i-build.js,
// copied into functions/shared/ by scripts/sync-functions-shared.js).
const defaultArticles = async () => require('./shared/how-i-build-articles.json').articles;
const SUMMARY_DOCS = ['overview', 'games', 'simulations', 'espanol', 'sources', 'teachers', 'learning', 'blog', 'today', 'modules', 'growth', 'learners', 'path'];
// The with-test-data variant's documents: insider_summary/test_overview, ..., test_meta.
const TEST_PREFIX = 'test_';
// DR1 (AA-124): insider_summary/days_0 .. days_3 (and test_days_*), the per-day figures, newest
// days first. Part 0 also carries the run's small tables (classTeacher, pro, modules). Every
// part is written on every run, so a part the days no longer fill is emptied; days that fit in
// none of the DAYS_PARTS parts are left out, oldest first, and part 0 says from when
// (`trimmedBefore`: the newest day left out; every day up to and including it is missing).
//
// HF3 (AA-131, 2026-12-19): each part holds its figures as ONE JSON string, `json` ({days,
// classTeacher?, pro?, modules?}), read back by public/insider/range.js mergeParts. Written as
// maps, every number in every day's lists was a Firestore index entry: at production size
// (~65k documents) days_0 needed ~99,000 and Firestore refuses a document with more than
// 40,000 ("too many index entries for entity"), so AA-124's first live run failed. A string is
// two entries whatever its length. Each part's string stays under DAYS_PART_BYTES (UTF-8);
// Firestore's limit is 1 MiB a document.
const DAYS_PARTS = 4;
const DAYS_PART_BYTES = 700000;
function daysParts(daysOut, partBytes = DAYS_PART_BYTES) {
    const { days, asOfDay, ...tables } = daysOut;
    const keys = Object.keys(days).sort().reverse();
    const bodies = Array.from({ length: DAYS_PARTS }, (_, i) => (i === 0 ? { ...tables, days: {} } : { days: {} }));
    let i = 0, size = Buffer.byteLength(JSON.stringify(bodies[0])), trimmedBefore = null;
    for (const k of keys) {
        const n = Buffer.byteLength(JSON.stringify(days[k])) + k.length + 4;
        if (size + n > partBytes) { i++; size = 16; }
        if (i >= DAYS_PARTS) { trimmedBefore = k; break; }
        bodies[i].days[k] = days[k]; size += n;
    }
    return bodies.map((b, part) => ({ part, parts: DAYS_PARTS, ...(part === 0 ? { asOfDay, trimmedBefore } : {}), json: JSON.stringify(b) }));
}
function createRollups({ db, appId, FieldValue, loadCatalog, loadArticles = defaultArticles, auth = null, now = Date.now, log = console }) {
    const root = db.collection('artifacts').doc(appId);
    async function all(query, map) {
        const out = [];
        for await (const d of query.stream()) out.push(map(d));
        return out;
    }
    const sub = (d) => ({ uid: d.ref.parent.parent.id, ...d.data() });
    // A collection group matches that collection name under ANY path, so keep this app's only.
    const prefix = `artifacts/${appId}/`;
    const group = async (name, map) => (await all(db.collectionGroup(name), (d) => (d.ref.path.startsWith(prefix) ? map(d) : null))).filter(Boolean);
    async function read() {
        const col = (n) => root.collection(n);
        const [users, sessions, scores, launches, progress, feedback, classrooms, members, assignments, plans, presented, rubrics, levelEnds, pageviews, articleDaily, attempts, checkins, tActions, badgeEvents, rescueNotes] = await Promise.all([
            all(col('users'), (d) => ({ uid: d.id, ...d.data() })),
            all(col('sessions'), (d) => ({ id: d.id, ...d.data() })),
            group('game_scores', (d) => ({ ...sub(d), sessionId: d.id })),
            group('launches', sub),
            group('module_progress', (d) => ({ ...sub(d), slug: d.id })),
            all(col('course_feedback'), (d) => d.data()),
            all(col('classrooms'), (d) => ({ code: d.id, ...d.data() })),
            all(col('classroom_members'), (d) => d.data()),
            all(col('classroom_assignments'), (d) => d.data()),
            all(col('teacher_plans'), (d) => ({ uid: d.id, ...d.data() })),
            group('presented_sessions', (d) => d.data()),
            group('rubric_scores', (d) => d.data()),
            // Take the Bait's finished levels: the one thing the Games table needs from events.
            all(col('events').where('event', '==', 'level_end'), (d) => d.data()),
            all(col('pageviews_daily'), (d) => d.data()),
            all(col('article_daily'), (d) => d.data()),
            // Every graded answer in a lab or Challenge (AA-73: Learning's answer splits). Its
            // path is users/{uid}/game_scores/{sessionId}/scenario_attempts/{n}.
            group('scenario_attempts', (d) => ({ uid: d.ref.parent.parent.parent.parent.id, sessionId: d.ref.parent.parent.id, ...d.data() })),
            // MH1 (AA-138): the teacher check-ins (one per class per module, a small collection) and
            // the teacher stream's actions (t_action: assignments and check-ins), for the happy path.
            all(col('teacher_checkins'), (d) => d.data()),
            all(col('events').where('event', '==', 't_action'), (d) => d.data()),
            // SB1 (AA-141): the skill badges' three events, counted for the student path's stage 5.
            Promise.all(BADGE_EVENTS.map((ev) => all(col('events').where('event', '==', ev), (d) => d.data()))).then((l) => l.flat()),
            // RN1 (AA-182): one row per rescue note sent, a small collection.
            all(col('rescue_notes'), (d) => d.data()),
        ]);
        return { users, sessions, scores, launches, progress, feedback, classrooms, members, assignments, plans, presented, rubrics, events: levelEnds, pageviews, articleDaily, attempts, checkins, tActions, badgeEvents, rescueNotes };
    }
    // Firebase Auth's account dates (ON1): created, last sign-in, and how the account signs in.
    // 1,000 per page, every page. Without Auth (tests, or a permission error) People falls
    // back to the first session for "Joined" and says the account dates are missing.
    async function readAccounts() {
        if (!auth) return { accounts: null, error: 'no Auth client' };
        const out = []; let token;
        try {
            do {
                const page = await auth.listUsers(1000, token);
                page.users.forEach((u) => out.push({
                    uid: u.uid, email: u.email ? u.email.toLowerCase() : '',
                    createdMs: toMs(u.metadata && u.metadata.creationTime) || Date.parse((u.metadata && u.metadata.creationTime) || '') || 0,
                    lastSignInMs: Date.parse((u.metadata && u.metadata.lastSignInTime) || '') || 0,
                    providers: (u.providerData || []).map((p) => p.providerId),
                    // The Google (or other provider) account's own name: only a teacher's row
                    // keeps it (AA-116b), so Insider can show it when the profile holds a nickname.
                    authName: String(u.displayName || '').slice(0, 80),
                }));
                token = page.pageToken;
            } while (token);
        } catch (e) {
            log.error('insiderRollup: listUsers failed, People uses first sessions for Joined', e);
            return { accounts: null, error: e.message || String(e) };
        }
        return { accounts: out, error: null };
    }
    // The simulations' own events (Present mode, guess matched): one equality query per stream.
    async function readSimEvents(catalog) {
        // Plus the Watch + Answer videos' stream (AA-129), one more query for every episode.
        const streams = [...catalog.SIMS.map((sim) => sim.stream), ...((catalog.VIDEOS || []).length ? ['video'] : [])];
        const lists = await Promise.all(streams.map((st) => all(root.collection('events').where('stream', '==', st), (d) => d.data())));
        return lists.flat();
    }

    // One variant's days_0..3 (HF3): each part its own write, so one refused part does not stop
    // the others. Returns null, or what went wrong (at most 300 characters).
    async function writeDays(S, o, prefix, m) {
        const errs = [];
        if (o.daysError || !o.days) errs.push(o.daysError || 'no days were computed');
        else {
            let parts = [];
            try { parts = daysParts(o.days); } catch (e) { errs.push(`splitting the days: ${e.message || e}`); }
            for (const d of parts) {
                try { await S.doc(`${prefix}days_${d.part}`).set({ ...d, ...m }); } catch (e) { errs.push(`${prefix}days_${d.part}: ${e.message || e}`); }
            }
        }
        return errs.length ? errs.join(' | ').slice(0, 300) : null;
    }
    async function writeTotals(o, catalog, asOf) {
        try {
            const docs = TOTALS.buildTotals(o);
            const bad = TOTALS.problems(docs, TOTALS.ourWords(o.modules, catalog.moduleData));
            if (bad.length) return `${bad.length} problem(s): ${bad.slice(0, 3).join('; ')}`.slice(0, 300);
            for (const [k, d] of Object.entries(docs)) await root.collection('insider_totals').doc(k).set({ ...d, asOf });
            return null;
        } catch (e) { return String(e.message || e).slice(0, 300); }
    }
    async function run({ full = false, by = 'schedule' } = {}) {
        const t0 = now();
        const catalog = { ...(await loadCatalog()), ARTICLES: await loadArticles() };
        // Mission Control's question code and step words (AA-73), from functions/shared/.
        if (!catalog.moduleData) catalog.moduleData = (await import('./shared/module-data.mjs')).MODULE_DATA;
        if (!catalog.questionSplits) ({ questionSplits: catalog.questionSplits, attemptsByStep: catalog.attemptsByStep } = await import('./shared/mc-derive.mjs'));
        if (!catalog.lead) catalog.lead = await import('./shared/lead-core.mjs');   // AA-174
        const raw = await read();
        raw.events = [...raw.events, ...await readSimEvents(catalog)];
        const docsRead = Object.values(raw).reduce((a, l) => a + l.length, 0);
        const acc = await readAccounts();
        raw.accounts = acc.accounts || [];
        const out = compute(raw, catalog, t0);
        // The "Show test data" variant (AA-77): the same figures with test accounts and visits in.
        const outTest = compute(raw, catalog, t0, { withTest: true });
        // teacherRowsDropped (AA-68): how many teacher rows were left out; Insider's strip
        // shows the sessions among them as "N teacher visits left out".
        const meta = { asOf: t0, docsRead, by, teacherRowsDropped: out.teacherHidden.rows, teacherSessionsDropped: out.teacherHidden.sessions, updatedAt: FieldValue.serverTimestamp() };
        const metaTest = { ...meta, withTest: true, teacherRowsDropped: outTest.teacherHidden.rows, teacherSessionsDropped: outTest.teacherHidden.sessions };
        const w = db.bulkWriter();
        // A bulk writer does not stop for a write that fails (too large a document, say): it
        // only rejects that one write's promise. Each is kept and checked below, so a run
        // that lost a document fails loudly instead of reporting success with a page missing.
        const lost = [];
        const put = (ref, data) => { w.set(ref, data).catch((e) => lost.push(`${ref.path}: ${e.message}`)); };
        const S = root.collection('insider_summary');
        for (const k of SUMMARY_DOCS) put(S.doc(k), { ...out[k], ...meta });
        for (const k of SUMMARY_DOCS) put(S.doc(TEST_PREFIX + k), { ...outTest[k], ...metaTest });
        // Every day on the first run (or when asked); afterwards the last 35, which are the only
        // days whose sessions can still change.
        const first = full || !(await S.doc('meta').get()).exists;
        const cut = new Date(t0 - 35 * DAY).toISOString().slice(0, 10);
        const days = first ? out.daily : out.daily.filter((d) => d.date >= cut);
        days.forEach((d) => put(root.collection('insider_daily').doc(d.date), { ...d, asOf: t0 }));
        Object.values(out.classSummaries).forEach((c) => put(root.collection('class_summary').doc(c.code), { ...c, asOf: t0 }));
        // People (ON1): chunks of at most PEOPLE_CHUNK rows, so no document nears 1 MB. A chunk
        // the people no longer fill (someone was deleted) is removed.
        const P = root.collection('insider_people');
        const chunkIds = [];
        for (let i = 0; i * PEOPLE_CHUNK < out.people.length; i++) {
            const id = `c${String(i).padStart(3, '0')}`;
            chunkIds.push(id);
            put(P.doc(id), { rows: out.people.slice(i * PEOPLE_CHUNK, (i + 1) * PEOPLE_CHUNK), chunk: i, asOf: t0, accountDates: !acc.error });
        }
        for (const ref of await P.listDocuments()) if (!chunkIds.includes(ref.id)) w.delete(ref).catch((e) => lost.push(`${ref.path}: ${e.message}`));
        const tookMs = now() - t0;
        await w.close();
        if (lost.length) throw new Error(`insiderRollup: ${lost.length} document(s) were not written. ${lost.slice(0, 5).join(' | ')}`);
        // The per-day documents (DR1) on their own, after everything else is in (HF3, AA-131): a
        // failure here is recorded in meta.daysError (Ops → Data health) and never fails the run.
        const daysError = await writeDays(S, out, '', meta) || await writeDays(S, outTest, TEST_PREFIX, metaTest);
        if (daysError) log.error(`insiderRollup: the per-day documents were not written: ${daysError}`);
        // Totals only (AA-193): what an AI tool may read. Checked before it is written: a set with
        // any problem is not written at all, the last good one stays, and Data health says so.
        const totalsError = await writeTotals(out, catalog, t0);
        if (totalsError) log.error(`insiderRollup: the totals documents were not written: ${totalsError}`);
        // Last, and only when everything else is in: meta is what tells Insider a rollup exists.
        await S.doc(TEST_PREFIX + 'meta').set({ ...metaTest, tookMs, ...(daysError ? { daysError } : {}) });
        // The run-time baseline (ON1): the first run that writes People sets it, and Data health
        // warns when a run takes more than a minute longer than that.
        const prevMeta = (await S.doc('meta').get()).data() || null;
        const baselineMs = prevMeta && typeof prevMeta.baselineMs === 'number' ? prevMeta.baselineMs : tookMs;
        await S.doc('meta').set({ ...meta, tookMs, baselineMs, days: days.length, classes: Object.keys(out.classSummaries).length, people: out.people.length, accountDates: !acc.error, ...(totalsError ? { totalsError } : {}), ...(acc.error ? { accountDatesError: String(acc.error).slice(0, 300) } : {}), ...(daysError ? { daysError } : {}) });
        log.info(`insiderRollup: ${docsRead} docs read, ${days.length} day(s), ${Object.keys(out.classSummaries).length} class(es), ${tookMs} ms (${by})`);
        return { asOf: t0, docsRead, days: days.length, classes: Object.keys(out.classSummaries).length, people: out.people.length, tookMs, ...(daysError ? { daysError } : {}), ...(totalsError ? { totalsError } : {}) };
    }
    return { run };
}

module.exports = { daysParts, DAYS_PARTS, isRating, ratingIntegrity, todayIntegrity, registryModuleIds, MIN_RATE_FINISHES, isTeacherAccount, viaOf, SAVE_DOMAIN, createRollups, compute, termStart, RANGES, MIN_CLASS, SUMMARY_DOCS, TEST_PREFIX, PEOPLE_CHUNK, TEACHER_STEPS, STUDENT_STEPS };
