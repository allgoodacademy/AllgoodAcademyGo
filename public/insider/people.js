// PEOPLE: NAMES, CLASS LABELS AND PROFILE LINKS (AA-116, PP1, 2026-12-18). The pure part of
// Insider's two profile pages (#/teachers/<uid>, #/students/<uid>) and of every place a name is
// shown. No DOM, no Firestore: the page (index.html) hands it what the store holds, and
// tests/insider-people.test.mjs runs it directly.
//
// Why: on Dec 18 William asked "why do teachers show Brave Hawk 62 instead of their name or
// email". startSession() gives every new visitor a made-up nickname, a teacher included, and
// Insider showed displayName as is. A teacher is now shown by their real name, else their email;
// the nickname moves to the profile's Account section as "Nickname (auto)". Students keep their
// nickname: they have no email, by design.
import { itemStatus, toMillis } from '../mission-control/derive.js';
import { missionStudent, itemMaker, classAssignments } from './teacher-profile.js';
import { isFinished, timeOnScreen } from '../js/metrics.js';

// THE NICKNAME RULE. A copy of public/js/auth-core.js isGeneratedNickname() and its two word
// lists: Insider does not load auth-core.js (it signs in on its own and auth-core starts a
// student session on import). tests/insider-people.test.mjs reads auth-core.js and fails if
// the lists drift.
export const NICK_ADJECTIVES = ['Swift', 'Brave', 'Clever', 'Quiet', 'Bold', 'Curious', 'Bright', 'Calm', 'Sharp', 'Steady'];
export const NICK_ANIMALS = ['Falcon', 'Otter', 'Panther', 'Fox', 'Owl', 'Wolf', 'Hawk', 'Lynx', 'Heron', 'Badger'];
export function isGeneratedNickname(name) {
    const m = /^(\w+) (\w+) (\d{2})$/.exec(String(name || ''));
    return !!m && NICK_ADJECTIVES.includes(m[1]) && NICK_ANIMALS.includes(m[2]);
}
// Placeholder names that are no one's name (index.html GENERIC_NAMES).
export const PLACEHOLDER_NAMES = ['Agent Learner', 'Guest', 'Learner', 'Agent', 'Anonymous'];

// A save code's synthetic email (…@save.allgoodacademy.com) is not an address anyone reads.
export const SAVE_DOMAIN = '@save.allgoodacademy.com';
export const realEmail = (email) => { const e = String(email || '').trim(); return e && !e.toLowerCase().endsWith(SAVE_DOMAIN) ? e : ''; };

const isTeacher = (u) => !!u && (u.role === 'teacher' || u.isTeacher === true);
const realName = (n) => { const s = String(n || '').trim(); return s && !isGeneratedNickname(s) && !PLACEHOLDER_NAMES.includes(s) ? s : ''; };

/* ONE NAME FOR A PERSON, everywhere in Insider (People, Teachers, New users, Today, class pages,
   Inbox, the profiles). `u` is a users/{uid} profile, or anything with displayName / email /
   role (a New users row: { name, email, role }). `opts.teacher` overrides the role (the
   rollup's isTeacherAccount, when the page has it).
     teacher: their real name (the profile's displayName, or Auth's name as the New users panel
              lists it, when that is not a generated nickname), else their email, else the
              nickname, else "Teacher".
     student: their nickname (displayName), else "—". */
export function displayNameOf(u, opts = {}) {
    if (!u) return '—';
    const teacher = opts.teacher !== undefined ? !!opts.teacher : isTeacher(u);
    const shown = u.displayName !== undefined ? u.displayName : u.name;
    if (!teacher) return String(shown || '').trim() || '—';
    return realName(shown) || realName(opts.authName) || realEmail(u.email) || String(shown || '').trim() || 'Teacher';
}
// The second line under a teacher's name: their email, always (even when the email is also the
// name shown above it: "The email is always the second line", AA-116).
export function emailLineOf(u) {
    return realEmail(u && u.email);
}
// "Brave Hawk 62" when the account's displayName is one startSession() made up, else ''.
export const autoNicknameOf = (u) => (u && isGeneratedNickname(u.displayName) ? String(u.displayName) : '');

/* A CLASS BY NAME. The class's own name, else "<teacher>'s class", with the code kept apart so
   the page can set it small after the name ("Ms. Belcher's class · L7TKWQ"). `teacherName`
   is displayNameOf(the teacher), so a nickname never becomes "Brave Hawk 62's class"; when the
   teacher is not loaded, the class doc's own teacherName is used unless it is a nickname. */
export function classLabel(cl, teacherName = '') {
    if (!cl) return { name: '', code: '' };
    const code = String(cl.code || '');
    const own = String(cl.name || '').trim();
    if (own) return { name: own, code };
    const t = String(teacherName || '').trim() || realName(cl.teacherName);
    return { name: t ? `${t}'s class` : `Class ${code}`, code };
}
export const classLabelText = (cl, teacherName) => { const l = classLabel(cl, teacherName); return l.code ? `${l.name} · ${l.code}` : l.name; };

/* PROFILE LINKS. #/teachers/<uid> or #/students/<uid>. #/people/<uid> and #/users/<uid> (old
   links, the Inbox) redirect to one of them by role. */
export const profileHref = (uid, teacher) => `#/${teacher ? 'teachers' : 'students'}/${encodeURIComponent(String(uid || ''))}`;

/* WHERE A STUDENT IS, IN ONE SENTENCE (the teacher's is teacher-profile.js whereSentence). `ob`
   is Insider's onboarding() for the student's rollup row, or null. */
const STUDENT_AT = {
    start: "Hasn't started a module yet",
    finish: 'Started a module, nothing finished yet',
    klass: 'Not in a class yet',
    save: 'Progress not saved yet',
};
const daysWord = (d) => (d <= 0 ? 'since today' : d === 1 ? '1 day' : `${d} days`);
export function studentWhere(ob) {
    if (!ob) return { tone: 'none', text: 'Not in the rollup yet: their steps appear after its next run.' };
    if (ob.nextKey === 'done') return { tone: 'done', text: 'All set: started and finished a module, in a class, progress saved.' };
    const what = STUDENT_AT[ob.nextKey] || String(ob.label || ob.nextKey);
    return { tone: ob.tone === 'amber' ? 'amber' : 'teal', text: `${what}${ob.days !== null && ob.days !== undefined ? ` · ${daysWord(ob.days)}` : ''}` };
}

// Mission Control's itemStatus in three words.
export function statusWord(st) {
    if (!st) return 'Not started';
    return st.done ? 'Finished' : st.started ? 'In progress' : 'Not started';
}

/* A STUDENT'S WORK, PER CLASS. For each class they are in, what it was assigned (classAssignments)
   with the student's own status by Mission Control's itemStatus (the same rule as the class
   page) and the due day.
     record   { uid, name, sessions, scores, progress }: the student's own records
     classes  [{ cl, teacherName }]: the classes/{code} docs they belong to */
export function studentWork({ record, classes = [], registryById = new Map(), moduleData = {}, now = Date.now() }) {
    const itemOf = itemMaker(registryById, moduleData);
    return classes.map(({ cl, teacherName = '' }) => {
        const s = missionStudent(record, cl, moduleData, itemOf, now);
        const items = classAssignments(cl).map(({ id, due }) => {
            const it = itemOf(id);
            const st = itemStatus(s, it);
            return { id, due, name: it.name, type: it.kind || it.type, status: statusWord(st), label: st && st.label ? st.label : statusWord(st) };
        });
        return { code: cl.code, label: classLabel(cl, teacherName), teacherUid: cl.teacherUid || '', items };
    });
}

/* THE MODULES A PERSON ACTUALLY OPENED, newest first: a module with at least one session,
   score record or saved progress. Never a row per module in the catalogue: a module nobody
   opened is not listed (the old drawer's 25-row "Not started" table is gone).
     records  { sessions, scores, progress }
     moduleOf(row)  the module id of a game_scores row (its gameName → module), or null
     stepsOf(id)    the module's step count, or 0 when it has none
   Each row: { id, sessions, furthest, steps, finished, best, activeMs, lastMs }. */
export function openedModules({ sessions = [], scores = [], progress = [] }, { moduleOf = () => null, stepsOf = () => 0 } = {}) {
    const by = new Map();
    const get = (id) => by.get(id) || by.set(id, { id, sessions: 0, furthest: 0, steps: 0, finished: false, best: null, activeMs: 0, lastMs: 0 }).get(id);
    const ms = (...v) => Math.max(0, ...v.map((x) => toMillis(x) || (typeof x === 'number' ? x : 0)));
    sessions.forEach((x) => {
        const id = x.module || x.stream; if (!id) return;
        const r = get(id);
        r.sessions++;
        r.activeMs += timeOnScreen([x]) || 0;
        r.furthest = Math.max(r.furthest, Number(x.maxStep) || 0);
        r.steps = Math.max(r.steps, Number(x.stepsTotal) || 0);
        if (isFinished(x)) r.finished = true;
        r.lastMs = Math.max(r.lastMs, ms(x.lastMs, x.startMs, x.lastSeenAt, x.startedAt));
    });
    scores.forEach((x) => {
        const id = moduleOf(x); if (!id) return;
        const r = get(id);
        const pct = typeof x.percentage === 'number' ? x.percentage : null;
        if (pct !== null) r.best = r.best === null ? pct : Math.max(r.best, pct);
        if (isFinished(x)) r.finished = true;
        r.lastMs = Math.max(r.lastMs, ms(x.ms, x.lastUpdated));
    });
    progress.forEach((p) => {
        const id = p.slug; if (!id) return;
        const r = get(id);
        r.furthest = Math.max(r.furthest, Number(p.step) || Number(p.maxStep) || 0);
        if (p.finished === true) r.finished = true;
        r.lastMs = Math.max(r.lastMs, ms(p.ms, p.lastUpdated));
    });
    return [...by.values()].map((r) => {
        const steps = r.steps || stepsOf(r.id) || 0;
        return { ...r, steps, furthest: r.finished && steps ? steps : r.furthest };
    }).sort((a, b) => b.lastMs - a.lastMs || (a.id < b.id ? -1 : 1));
}

/* BREADCRUMB. People › <teacher> › <class · code> › <student>. `trail` is [{ label, href }]; the
   last one is the page itself (no href, aria-current="page" when drawn). */
export function crumbs({ teacher = null, klass = null, person = null }) {
    const out = [{ label: 'People', href: '#/people' }];
    if (teacher) out.push({ label: teacher.label, href: teacher.href });
    if (klass) out.push({ label: klass.label, href: klass.href });
    if (person) out.push({ label: person.label, href: person.href });
    // The page itself is the last crumb.
    out[out.length - 1] = { ...out[out.length - 1], href: null };
    return out;
}
