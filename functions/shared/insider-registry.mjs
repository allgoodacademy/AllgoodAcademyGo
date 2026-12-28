// GENERATED COPY of public/insider/registry.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.
// Insider's module lists, built from the shared registry (public/data/modules-registry.json).
//
// Until 2026-11-28 Insider kept four hand-written lists (COURSES, SIMS, ESPANOL, GAMES) that
// had to be edited every time a module shipped, and one of them had drifted: the Digital
// Decisions Challenge counted as complete at 80 points while the page awards its badge at 68.
// Now the registry is the only list. What stays here is presentation only: labels, the
// funnel's bucket size, and the names of each Español fork's options.
//
// Plain ES module whose one import is the metric definitions (/js/metrics.js: pure, no
// imports of its own), so the browser page and Node (scripts/check-modules.js,
// tests/insider-registry.test.mjs, the rollup through functions/shared/) run the same code.
// scripts/sync-functions-shared.js rewrites that import for functions/shared/.
import * as metrics from './metrics.mjs';

const CATEGORY = { challenge: 'Challenge', lab: 'Lab', game: 'Game' };

// PRESENTATION ONLY -------------------------------------------------------------------
// Funnel bucket: a 28-step Challenge shows "≥ 5, ≥ 10, …" instead of 28 rows.
const STEP_BUCKET = { 'digital-decisions': 5, 'rwr-challenge': 4, 'rtt-challenge': 4 };
// A game with its own detail page.
const GAME_DETAIL = { 'take-the-bait': '#/takethebait' };
// The Español forks: what each option is called on the Español page. A story with no entry
// here still reports everything else; its fork chart is simply empty.
// `keys` are the values the story saves in its summary / module_progress path (S.path),
// in the same order as `opts` (the choiceIndex of its fork event).
const STORY_FORKS = {
    'el-viaje': [{ id: 'f1', label: 'Fork 1 · la ropa', opts: ['tienda', 'recepción', 'Valeria'], keys: ['tienda', 'recepcion', 'valeria'] }, { id: 'f2', label: 'Fork 2 · tu pregunta', opts: ['un día normal', 'el proyecto', 'la ciudad'], keys: ['dia', 'proyecto', 'ciudad'] }, { id: 'f3', label: 'Fork 3 · el pedido', count: 'dishes' }],
    'el-mundial': [{ id: 'f1', label: 'Fork · un día en Moscú', opts: ['la Plaza Roja', 'el metro', 'el súper'], keys: ['plaza', 'metro', 'super'] }],
    'la-selva': [{ id: 'f1', label: 'Fork · tu camino', opts: ['la carreta', 'los colibríes'], keys: ['carreta', 'colibries'] }],
    'la-habana': [{ id: 'f1', label: 'Fork · mañana libre', opts: ['el carro viejo', 'la playa'], keys: ['carro', 'playa'] }],
};

// One student's fork path, as words: [{ label, pick }] for each fork they reached, from a
// saved path ({ f1: 'tienda', f2: 'dia', f3: 'tacos+agua' }). A key with no entry is shown as
// saved; a count fork ("el pedido") shows how many were picked.
export function forkPath(story, path) {
    if (!story || !path || typeof path !== 'object') return [];
    return (story.forks || []).map((f) => {
        const v = path[f.id];
        if (v === null || v === undefined || v === '') return null;
        if (f.count) return { label: f.label, pick: `${String(v).split('+').filter(Boolean).length} ${f.count}` };
        const i = (f.keys || []).indexOf(String(v));
        return { label: f.label, pick: i >= 0 ? f.opts[i] : String(v) };
    }).filter(Boolean);
}
// -------------------------------------------------------------------------------------

const num = (v) => (typeof v === 'number' ? v : null);

// The scored Puertas of a story, as the bars of its first-try chart: [{ n, v, label }]. A story in a later
// version (`storyVersion`: La Habana, AA-267) lists its own stops first, by name, then the first version's
// Puertas (`firstGates` of them, 4 when absent; El Mundial had 5, AA-287); `v` is the version whose answers each bar counts. 0: the story has only ever had one.
export function puertasOf(m) {
    if (!num(m.storyVersion)) return Array.from({ length: num(m.gates) || 0 }, (_, i) => ({ n: i + 1, v: 0, label: `Puerta ${i + 1}` }));
    const own = Object.entries(m.items || {}).filter(([k, it]) => /^puerta:\d+$/.test(k) && it && !it.retired).map(([k, it]) => ({ n: Number(k.slice(7)), v: num(m.storyVersion), label: it.name || `Puerta ${k.slice(7)}` }));
    return [...own, ...Array.from({ length: num(m.firstGates) || 4 }, (_, i) => i + 1).map((n) => ({ n, v: 1, label: `Puerta ${n}, first version` }))];
}

// One registry entry (lab, Challenge or game) as an Insider course.
//   id          the module's Telemetry.init({ module }) = sessions.module = module_progress id
//   gameNames   game_scores.gameName / course_feedback.gameName
//   launchNames users/{uid}/launches.courseName (the dashboard launch button writes `name`)
function courseFrom(m) {
    const id = m.telemetryModule || m.id;
    const steps = num(m.stepsTotal) || 0;
    // FINISHED and MASTERED are metrics.js's (AA-77): finished is completed === true whatever
    // the score; a Challenge's badge threshold is its mastery rule, not its finish line.
    let scoreOf, progressStep;
    if (m.type === 'challenge') {
        scoreOf = (d) => (typeof d.percentage === 'number' ? d.percentage : null);
        progressStep = (p) => Object.keys(p.answeredScenarioScores || {}).length;
    } else if (m.type === 'lab') {
        scoreOf = () => null;
        progressStep = (p) => (typeof p.highestUnlocked === 'number' ? p.highestUnlocked + 1 : 0);
    } else {
        scoreOf = (d) => (typeof d.percentage === 'number' ? d.percentage : null);
        progressStep = m.stream ? () => 0 : (p) => (p.completed === true ? steps : 0);
    }
    return {
        id, registryId: m.id, name: m.reportName || m.name, type: m.type, category: CATEGORY[m.type] || m.type,
        pack: m.pack || null, retired: !!m.retired,
        // A practice game names the Español story it practises (AA-66); Learning types it 'practice'.
        practiceFor: m.practiceFor || null,
        gameNames: Array.isArray(m.gameNames) && m.gameNames.length ? m.gameNames : [m.name],
        launchNames: [...new Set([m.name, ...(Array.isArray(m.launchNames) ? m.launchNames : [])])],
        stepsTotal: steps, stepLabel: m.stepLabel || 'steps reached', stepBucket: STEP_BUCKET[id] || 1,
        scored: m.type === 'challenge' || !!m.stream,
        // A game on its own telemetry stream stays out of every core figure.
        offFunnel: !!m.stream,
        // The module's mastery rule ({ field, atLeast }), or null: "not measured yet".
        mastery: metrics.masteryRule(m),
        scoreOf, progressStep,
    };
}

/* TEACHER ACTIVITY IS NOT LEARNER ACTIVITY (AA-68). A teacher previewing a Lab or presenting
   a story writes the same sessions, scores and progress a student does. Insider's rollup
   (functions/rollups.js compute()) and its live view (index.html derive()) both drop those
   rows at the door, before any learner figure, with this one rule, like test data:
   a row is teacher activity when its uid belongs to a profile with role 'teacher', when the
   row itself says role: 'teacher' (telemetry copies it from the profile), or when it belongs
   to such a session (same session id: a game_scores doc's id is its session id).
   users: profiles ({ uid, role }); sessions: every session row that could be a teacher's. */
export function teacherActivity(users = [], sessions = []) {
    const uids = new Set(users.filter((u) => u && u.uid && u.role === 'teacher').map((u) => u.uid));
    const sessionIds = new Set();
    sessions.forEach((s) => { const id = s && (s.sessionId || s.id); if (id && (uids.has(s.uid) || s.role === 'teacher')) sessionIds.add(id); });
    const isTeacherRow = (x) => !!x && (uids.has(x.uid) || x.role === 'teacher' || (!!x.sessionId && sessionIds.has(x.sessionId)));
    return { uids, sessionIds, isTeacherRow };
}

export function buildCatalog(registryJson) {
    const modules = (registryJson && Array.isArray(registryJson.modules)) ? registryJson.modules : [];
    const lessons = modules.filter((m) => m.type === 'lab' || m.type === 'challenge');
    const games = modules.filter((m) => m.type === 'game');
    // Hidden modules (Pattern Lab) have no course: they are outside the funnel by design.
    const all = [...lessons, ...games.filter((g) => !g.hidden)].map(courseFrom);
    const COURSES = all.filter((c) => !c.offFunnel);
    const OFF_FUNNEL_COURSES = all.filter((c) => c.offFunnel);
    const SIMS = modules.filter((m) => m.type === 'sim' && !m.retired).map((m) => ({
        id: m.id, stream: m.stream, name: m.name, url: m.url, prefix: m.eventPrefix, stepsTotal: num(m.stepsTotal) || 0,
        // The first version's own prefix (The Snowball's sb_, AA-291): its older events stay readable beside the new ones.
        ...(m.oldEventPrefix ? { oldPrefix: m.oldEventPrefix } : {}),
        checks: Object.entries(m.items || {}).filter(([, it]) => it && it.label).map(([key, it]) => ({ key, label: it.label })),
        gameNames: Array.isArray(m.gameNames) && m.gameNames.length ? m.gameNames : [m.name],
    }));
    const ESPANOL = modules.filter((m) => m.type === 'story' && !m.retired).map((m) => ({
        module: m.id, name: m.name, url: m.url, stepsTotal: num(m.stepsTotal) || 0,
        gameNames: Array.isArray(m.gameNames) && m.gameNames.length ? m.gameNames : [m.name],
        gates: num(m.gates) || 0, firstGates: num(m.firstGates) || num(m.gates) || 0, forks: STORY_FORKS[m.id] || [],
        version: num(m.storyVersion) || 0, puertas: puertasOf(m),
        // The story's mastery rule, or null: "not measured yet" (La Habana has one, AA-74).
        mastery: metrics.masteryRule(m),
    }));
    // Watch + Answer videos (AA-129): stream 'video', matched by module id like the stories. The stops
    // (ids, kinds, options, answers) come from each video's watch.json, which Insider fetches itself.
    const VIDEOS = modules.filter((m) => m.type === 'video' && !m.retired).map((m) => ({
        module: m.id, name: m.name, url: m.url, stepsTotal: num(m.stepsTotal) || 0,
        gameNames: Array.isArray(m.gameNames) && m.gameNames.length ? m.gameNames : [m.name],
        series: m.series ? { id: m.series.id, name: m.series.name, episode: m.series.episode } : null,
        mastery: null,
    }));
    // Every game (hidden ones too: Pattern Lab is reported, never linked) plus the live Challenges.
    const GAMES = [
        ...games.map((m) => ({ m, kind: 'Game' })),
        ...modules.filter((m) => m.type === 'challenge' && !m.retired).map((m) => ({ m, kind: 'Challenge' })),
    ].map(({ m, kind }) => {
        const module = m.telemetryModule || m.id;
        return {
            module, name: m.reportName || m.name, kind, url: m.hidden ? null : m.url,
            gameNames: Array.isArray(m.gameNames) && m.gameNames.length ? m.gameNames : [m.name],
            stepsTotal: num(m.stepsTotal), mastery: metrics.masteryRule(m), ...(GAME_DETAIL[module] ? { detail: GAME_DETAIL[module] } : {}),
        };
    });
    return { COURSES, OFF_FUNNEL_COURSES, SIMS, ESPANOL, VIDEOS, GAMES, teacherActivity, metrics };
}

// The data-only view of the catalog (no functions), for scripts/check-modules.js.
export function catalogData(registryJson) {
    const c = buildCatalog(registryJson);
    const plain = (list) => list.map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v !== 'function')));
    return { COURSES: plain(c.COURSES), OFF_FUNNEL_COURSES: plain(c.OFF_FUNNEL_COURSES), SIMS: c.SIMS, ESPANOL: c.ESPANOL, VIDEOS: c.VIDEOS, GAMES: c.GAMES };
}
