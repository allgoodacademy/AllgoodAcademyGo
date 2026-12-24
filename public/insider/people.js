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
   rollup's isTeacherAccount, when the page has it); `opts.authName` is the teacher's own
   Firebase Auth (Google) account name, which the rollup's insider_people row and the New users
   callable carry since AA-116b.
     teacher: their real name (the profile's displayName, else their Auth account's name, when
              not a generated nickname), else their email, else the nickname, else "Teacher".
     student: their nickname (displayName), else "—". */
export function displayNameOf(u, opts = {}) {
    if (!u) return '—';
    const teacher = opts.teacher !== undefined ? !!opts.teacher : isTeacher(u);
    const shown = u.displayName !== undefined ? u.displayName : u.name;
    if (!teacher) return String(shown || '').trim() || '—';
    return realNameOf(u, opts) || realEmail(u.email) || String(shown || '').trim() || 'Teacher';
}
// A teacher's real name, or '' when there is none anywhere (no email, no nickname).
export function realNameOf(u, opts = {}) {
    if (!u) return '';
    const shown = u.displayName !== undefined ? u.displayName : u.name;
    return personName(shown) || personName(opts.authName);
}
// A name is a person's when it is not a nickname, a placeholder or an address.
const personName = (n) => { const s = realName(n); return s && !s.includes('@') ? s : ''; };

/* THE SECOND LINE UNDER A TEACHER'S NAME (AA-116b). Their email, when the line above is their
   real name; when the line above IS their email (no real name anywhere), the email is not said
   twice: the line says how they sign in instead ("Signed in with Google"). `opts.via` is the
   rollup's / New users' sign-in kind (google | email | code | guest). */
const SIGNED_IN = { google: 'Signed in with Google', email: 'Signed in with email', code: 'Signed in with a save code', guest: 'Not signed in (guest)' };
export function signInLineOf(u, opts = {}) {
    if (opts.via && SIGNED_IN[opts.via]) return SIGNED_IN[opts.via];
    return realEmail(u && u.email) ? 'Signed in with email' : 'No email on this account';
}
export function secondLineOf(u, opts = {}) {
    const email = realEmail(u && u.email);
    return realNameOf(u, opts) && email ? email : signInLineOf(u, opts);
}
// "Brave Hawk 62" when the account's displayName is one startSession() made up, else ''.
export const autoNicknameOf = (u) => (u && isGeneratedNickname(u.displayName) ? String(u.displayName) : '');

/* A CLASS BY NAME. The class's own name, else "<teacher>'s class", with the code kept apart so
   the page can set it small after the name ("Ms. Belcher's class · L7TKWQ"). `teacherName`
   must be the teacher's REAL name (realNameOf): a class name is never built from a nickname
   ("Brave Hawk 62's class") or an email ("kb@school.org's class", AA-116b). With neither the
   class's own name nor a real teacher name it is "Class L7TKWQ". */
export function classLabel(cl, teacherName = '') {
    if (!cl) return { name: '', code: '' };
    const code = String(cl.code || '');
    const own = String(cl.name || '').trim();
    if (own) return { name: own, code };
    const t = personName(teacherName) || personName(cl.teacherName);
    // "Class L7TKWQ" already holds its code: it is not set again after the name.
    return t ? { name: `${t}'s class`, code } : { name: `Class ${code}`, code: '' };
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
const daysWord = (d) => (d <= 0 ? 'since today' : d === 1 ? 'since yesterday' : `${d} days`);
export function studentWhere(ob) {
    if (!ob) return { tone: 'none', text: 'Not in the rollup yet: their steps appear after its next run.' };
    if (ob.nextKey === 'done') return { tone: 'done', text: 'All set: started and finished a module, in a class, progress saved.' };
    const what = STUDENT_AT[ob.nextKey] || String(ob.label || ob.nextKey);
    return { tone: ob.tone === 'amber' ? 'amber' : 'teal', text: `${what}${ob.days !== null && ob.days !== undefined ? ` · ${daysWord(ob.days)}` : ''}` };
}

// Mission Control's itemStatus in three words.
export function statusWord(st) {
    if (!st) return 'Not started';
    // AA-192: with activity details off, an item with no finish is unknown, not "Not started".
    return st.done ? 'Finished' : st.started ? 'In progress' : st.unknown ? 'No details' : 'Not started';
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
        if (p.finished === true || p.completed === true) r.finished = true;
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

/* POSSIBLE DUPLICATES IN A CLASS (AA-140, DS1, 2026-12-20). The trap: a saved student on a new
   device types the class code instead of her save code and joins as a second, empty student.
   Two rows of one class are flagged together when:
     - they have the same nickname (case and spacing ignored; a generated "Swift Falcon 42" or a
       placeholder name is no one's, so it never matches),
     - they joined on different days (UTC), and
     - one of the two has had no learning action since the later of the two joined.
   `students`: [{ uid, name, joinedMs, lastMs }] (joinedMs 0 = unknown: never flagged).
   Returns Map uid -> [the uids it may duplicate]. It only flags: nothing is merged (no merge
   tool in this build). */
const DAY_MS = 864e5;
export function possibleDuplicates(students = []) {
    const key = (n) => { const s = String(n || '').replace(/\s+/g, ' ').trim(); return realName(s) ? s.toLowerCase() : ''; };
    const groups = new Map();
    for (const st of students) {
        const k = key(st && st.name);
        if (!k || !(st.joinedMs > 0)) continue;
        (groups.get(k) || groups.set(k, []).get(k)).push(st);
    }
    const out = new Map();
    const flag = (a, b) => { (out.get(a.uid) || out.set(a.uid, []).get(a.uid)).push(b.uid); };
    for (const list of groups.values()) {
        for (let i = 0; i < list.length; i++) {
            for (let j = i + 1; j < list.length; j++) {
                const [a, b] = list[i].joinedMs <= list[j].joinedMs ? [list[i], list[j]] : [list[j], list[i]];
                if (Math.floor(a.joinedMs / DAY_MS) === Math.floor(b.joinedMs / DAY_MS)) continue;
                if (Math.min(a.lastMs || 0, b.lastMs || 0) >= b.joinedMs) continue;
                flag(a, b); flag(b, a);
            }
        }
    }
    return out;
}

/* TEST ACCOUNTS (AA-169). They are listed only with "Show test data" on, or the Test filter
   picked. 'every' is the page's own view of all rows, used to keep a selection. */
export function shownPeople(rows, { showTest = false, filter = 'all' } = {}) {
    return showTest || filter === 'test' || filter === 'every' ? rows : rows.filter((r) => !r.test);
}

/* The New users panel's data (adminNewUsers) without test accounts: rows, total and counts. */
export function withoutTestAccounts(data, { showTest = false } = {}) {
    if (showTest || !data || !Array.isArray(data.rows)) return data;
    const counts = { ...data.counts };
    const rows = data.rows.filter((r) => { if (!r.isTest) return true; counts[r.role] = (counts[r.role] || 0) - 1; return false; });
    return { ...data, rows, counts, total: data.total - (data.rows.length - rows.length) };
}
