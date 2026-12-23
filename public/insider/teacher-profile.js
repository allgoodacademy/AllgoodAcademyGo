// THE TEACHER PROFILE (AA-114, TP1, 2026-12-18). Insider's #/teachers/<uid> page and the
// cleaned-up class page (#/classrooms/<code>) answer one question: how far did this teacher
// get, and where are they stuck? This file is the pure part: no DOM, no Firestore. The page
// (index.html) hands it what the store already holds; tests/insider-teacher-profile.test.mjs
// runs it directly.
//
// ONE DEFINITION, NOT A COPY. Started and finished per assignment are Mission Control's own
// itemStatus() (derive.js), over the same student shape Mission Control builds
// (studentFromRaw): a simulation reads its own stream (simProgress), a game its sessions'
// summaries, a lesson its step data and game_scores, and finished is metrics.js isFinished.
// So "started 3 of 17" here is the number the teacher sees in their own Reports.
import {
    studentFromRaw, itemFromRegistry, itemStatus, assignmentForStudent,
    gameSessionsFromTelemetry, soeSessionsFromScores, toMillis,
} from '../mission-control/derive.js';
import { lastActionMs } from '../js/metrics.js';

const DAY = 864e5;

// #/teachers/<x>: a "Where they are now" step filter (the onboarding next-step keys, 'done',
// and Today's 'stuck'), or a teacher's uid. A uid is never one of these words.
export const TEACHER_FILTER_WORDS = ['terms', 'class', 'student', 'assign', 'active', 'done', 'stuck'];
export const isTeacherFilter = (x) => TEACHER_FILTER_WORDS.includes(String(x || ''));
// #/teachers/<page>: a page of its own under Teachers (FS2, AA-135: Teacher demand). Checked
// before a uid is, so #/teachers/demand never opens a teacher's profile.
export const TEACHER_PAGES = ['demand'];
export const isTeacherPage = (x) => TEACHER_PAGES.includes(String(x || ''));

// What a class was assigned, in Mission Control's order (lessons, games, then simulations
// and stories), each with its optional due day from the class doc's assignedDue map.
export function classAssignments(cl = {}) {
    const due = cl.assignedDue && typeof cl.assignedDue === 'object' ? cl.assignedDue : {};
    const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
    const out = [];
    [...arr(cl.assignedModules), ...arr(cl.assignedGames), ...arr(cl.assignedSims)].forEach((id) => {
        if (!out.some((x) => x.id === id)) out.push({ id, due: typeof due[id] === 'string' ? due[id] : null });
    });
    return out;
}

/* One student as Mission Control sees them (teacher.js loadStudent → studentFromRaw), from
   the records Insider already holds: their sessions (every stream), game_scores and
   module_progress rows. `progress` may be an array of { slug, ... } rows or a map. */
export function missionStudent({ uid, name = '', sessions = [], scores = [], progress = [] }, classroom, moduleData, itemOf, now = Date.now()) {
    const prog = Array.isArray(progress) ? Object.fromEntries(progress.filter((p) => p && p.slug).map((p) => [p.slug, p])) : (progress || {});
    const fromSessions = gameSessionsFromTelemetry(sessions);
    const raw = {
        row: { uid, displayName: name }, scores, attempts: [], progress: prog, sessions,
        gameSessions: fromSessions.concat(soeSessionsFromScores(scores, fromSessions)),
    };
    return studentFromRaw(raw, assignmentForStudent(classroom, null, moduleData), moduleData, now, itemOf);
}

// itemOf(id) as Mission Control writes it: the registry entry, shaped by itemFromRegistry.
export const itemMaker = (registryById, moduleData) => (id) => itemFromRegistry(registryById.get(id), id, moduleData);

/* ONE CLASS, SUMMED UP (the teacher profile's class card and the class page's header line).
     cl        the classrooms/{code} document ({ code, name, createdAt, firstAssignedAt, assigned*, assignedDue })
     students  the roster, teachers already left out: [{ uid, name, joinedMs, sessions, scores, progress }]
               joinedMs is when they joined (the rollup's classroom_members date), 0 when unknown
   Returns counts and dates only: students joined (first and last join), each assignment with
   its due day and started / finished N of M, the last student activity (metrics.js
   lastActionMs), and the "assigned after N joined, none opened it" warning. */
export function classSummary({ cl = {}, students = [], registryById = new Map(), moduleData = {}, now = Date.now() }) {
    const itemOf = itemMaker(registryById, moduleData);
    const assigned = classAssignments(cl);
    const ms = students.map((st) => ({ st, s: missionStudent(st, cl, moduleData, itemOf, now) }));
    const n = students.length;
    const items = assigned.map(({ id, due }) => {
        const it = itemOf(id);
        const per = ms.map(({ st, s }) => ({ uid: st.uid, ...itemStatus(s, it) }));
        return {
            id, due, name: it.name, type: it.kind || it.type, n,
            started: per.filter((x) => x.started || x.done).length,
            finished: per.filter((x) => x.done).length,
            per: Object.fromEntries(per.map((x) => [x.uid, x])),
        };
    });
    const joins = students.map((st) => st.joinedMs).filter((t) => typeof t === 'number' && t > 0);
    const lastActivityMs = Math.max(0, ...students.map((st) => lastActionMs({ sessions: st.sessions || [], scores: st.scores || [] }) || 0));
    // AA-116: the last activity on ASSIGNED work only (a session of an assigned module or its
    // stream, or a score of one of its games), so "active today" means active on what was set.
    const assignedIds = new Set(assigned.map((x) => x.id));
    const gameNames = new Set(assigned.flatMap(({ id }) => itemOf(id).gameNames || []));
    const onAssigned = (x) => assignedIds.has(x.module) || assignedIds.has(x.stream);
    const lastAssignedMs = Math.max(0, ...students.map((st) => lastActionMs({ sessions: (st.sessions || []).filter(onAssigned), scores: (st.scores || []).filter((x) => gameNames.has(x.gameName)) }) || 0));
    // ASSIGNED AFTER STUDENTS JOINED. The class doc keeps one date, firstAssignedAt (set once,
    // when the first thing was assigned). Students who joined before it were in the class with
    // nothing to do; if none of the class has opened anything assigned since, say so.
    const firstAssignedMs = toMillis(cl.firstAssignedAt);
    const joinedBefore = firstAssignedMs ? joins.filter((t) => t < firstAssignedMs).length : 0;
    const anyOpened = items.some((x) => x.started > 0);
    const warning = items.length && joinedBefore > 0 && !anyOpened
        ? { joinedBefore, text: `Assigned after ${joinedBefore} student${joinedBefore === 1 ? '' : 's'} joined. None ${n === 1 ? 'has' : 'have'} opened it yet.` }
        : null;
    return {
        code: cl.code, name: cl.name || '', createdMs: toMillis(cl.createdAt), firstAssignedMs,
        joined: n, joinDatesKnown: joins.length,
        firstJoinedMs: joins.length ? Math.min(...joins) : 0, lastJoinedMs: joins.length ? Math.max(...joins) : 0,
        items, lastActivityMs, lastAssignedMs, warning,
    };
}

// "4 days" / "since yesterday" / "since today". `d` is calendarDays(), not 24-hour blocks.
const daysWord = (d) => (d <= 0 ? 'since today' : d === 1 ? 'since yesterday' : `${d} days`);
const ago = (ms, now) => { const d = calendarDays(ms, now); return d <= 0 ? 'active today' : d === 1 ? 'active yesterday' : `active ${d} days ago`; };
/* DAYS BETWEEN TWO MOMENTS BY THE CALENDAR (AA-116b): midnight to midnight in the viewer's own
   time zone, so a step made Dec 17 at 7 pm is "yesterday" on Dec 18 at 9 am, not "today" (the
   old Math.floor((now - ms) / DAY) said 0 for anything under 24 hours). Daylight-saving days are
   rounded away. null when there is no moment. */
export function calendarDays(fromMs, nowMs = Date.now()) {
    if (!fromMs) return null;
    const midnight = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
    return Math.max(0, Math.round((midnight(nowMs) - midnight(fromMs)) / DAY));
}
const STUCK_AT = {
    terms: 'teacher terms not accepted',
    class: 'no class yet',
    student: 'class made, no students yet',
    assign: 'students joined, nothing assigned',
    active: 'assigned, students quiet this week',
};
/* WHERE THEY ARE, IN ONE SENTENCE. `ob` is Insider's onboarding() for the teacher's rollup
   row (or null); `classes` their classSummary()s. "Stuck at: class made, no students yet ·
   4 days" (days since their last step), or "All set: 17 students, 1 assignment, active
   today." The step comes from the rollup, the counts from the live roster: the page says so. */
export function whereSentence(ob, classes = [], now = Date.now()) {
    if (!ob) return { tone: 'none', text: 'Not in the rollup yet: their steps appear after its next run.' };
    const students = classes.reduce((a, c) => a + c.joined, 0);
    const assignments = classes.reduce((a, c) => a + c.items.length, 0);
    if (ob.nextKey === 'done') {
        // AA-116: "All set" needs a student to have opened something assigned. The rollup's
        // "students active" step counts any learning action, so a class busy on something else
        // read "All set" while nobody had opened The Dig (L7TKWQ, Dec 18).
        const items = classes.flatMap((c) => c.items || []);
        if (items.length && !items.some((x) => x.started > 0)) {
            const names = [...new Set(items.map((x) => x.name))];
            const what = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} or ${names[1]}` : `any of the ${names.length} assignments`;
            return { tone: 'amber', text: `Students joined · nobody has opened ${what} yet` };
        }
        const last = Math.max(0, ...classes.map((c) => c.lastAssignedMs || 0));
        const any = Math.max(0, ...classes.map((c) => c.lastActivityMs || 0));
        const parts = [`${students} student${students === 1 ? '' : 's'}`, `${assignments} assignment${assignments === 1 ? '' : 's'}`];
        if (last) parts.push(`${ago(last, now)} on assigned work`);
        else if (any) parts.push(`${ago(any, now)}, on something not assigned`);
        return { tone: 'done', text: `All set: ${parts.join(', ')}.` };
    }
    const what = STUCK_AT[ob.nextKey] || String(ob.label || ob.nextKey).toLowerCase();
    return { tone: ob.tone === 'amber' ? 'amber' : 'teal', text: `Stuck at: ${what}${ob.days !== null && ob.days !== undefined ? ` · ${daysWord(ob.days)}` : ''}` };
}

/* WHERE THEY CAME FROM (Growth's "Where they come from" rule, functions/rollups.js
   teacherGroup): the How I Build article or teacher's invite they signed up from, else the source of their
   earliest visit Insider holds, else "Not recorded". `sessions` are the teacher's own. */
const GROUP_LABEL = { tpt: 'TPT', facebook: 'Facebook', blog: 'Blog', invite: 'Teacher invite', direct: 'Direct / email', channels: 'Other channels', sites: 'Other websites', other: 'Other tags', unknown: 'Not recorded' };
const GROUP_OF = { tpt: 'tpt', facebook: 'facebook', fb: 'facebook', blog: 'blog', 'teacher-invite': 'invite', email: 'direct', direct: 'direct', 'not recorded': 'unknown' };
const CHANNEL_KEYS = new Set(['instagram', 'youtube', 'linkedin', 'tiktok', 'pinterest']);
// AA-186 (IC1): a link one teacher sent another (/dashboard/invite-core.js linkFor) is a source of
// its own, "teacher-invite". A visit that also says ?src= is that source (?src=test stays a test).
const inviteKey = (o) => (!o.src && o.utmSource === 'teacher' && o.utmMedium === 'invite' ? 'teacher-invite' : '');
export function sourceKey(s) {
    const o = s && s.source;
    if (!o || typeof o !== 'object') return 'not recorded';
    return inviteKey(o) || o.src || o.utmSource || (o.refHost ? `site: ${o.refHost}` : 'direct');
}
export function groupOf(key) {
    const k = String(key || '').toLowerCase();
    if (GROUP_OF[k]) return GROUP_OF[k];
    if (CHANNEL_KEYS.has(k)) return 'channels';
    if (k.startsWith('site: ')) return /facebook\.com$|fb\.com$/.test(k) ? 'facebook' : /teacherspayteachers/.test(k) ? 'tpt' : 'sites';
    return 'other';
}
export function teacherSource(user = {}, sessions = []) {
    const sig = String(user.signupSource || '');
    if (sig.startsWith('article:')) return { group: 'blog', label: GROUP_LABEL.blog, detail: `How I Build: ${sig.slice(8)}` };
    if (sig.startsWith('invite:')) return { group: 'invite', label: GROUP_LABEL.invite, detail: `Lesson: ${sig.slice(7)}` };
    const first = sessions.filter((s) => toMillis(s.startedAt)).sort((a, b) => toMillis(a.startedAt) - toMillis(b.startedAt))[0];
    if (!first) return { group: 'unknown', label: GROUP_LABEL.unknown, detail: '' };
    const key = sourceKey(first), g = groupOf(key);
    return { group: g, label: GROUP_LABEL[g], detail: key === 'not recorded' || key === 'direct' ? '' : key };
}
