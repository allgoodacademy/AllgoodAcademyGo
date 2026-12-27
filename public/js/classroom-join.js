// Shared "join a Task Force by its code" logic, and the list of what that Task Force has
// assigned. One copy, used by:
//   - /join/ (public/join/index.html) — the permanent join page printed on classroom walls
//     and in the TPT facilitation guide.
//   - / (the dashboard) — the "Assigned to me" list.
//
// Before this file existed the only join logic was window.joinClassroom inline in the
// dashboard, five clicks deep, and the wall poster told students a lesson would ask for the
// code — none did (UAT 2026-09-27, §4). Moving it here is what lets /join/ exist without a
// second copy of the membership rules drifting away from the first.
//
// Requires /js/auth-core.js to have loaded first (window.AuthCore), same as every page.
// Joining is a class code plus a nickname — the only thing a student is ever asked.
//
// Data model (firestore.rules #5, #6b, #6c):
//   classrooms/{code}                  get: any signed-in user (so a code can be checked)
//   classroom_members/{code}_{uid}     the membership; deterministic id, so joining twice is
//                                      the same document, never a second roster row.
//                                      `nickname` (AA-151, MC1): the name this class's teacher
//                                      sees. One per class, so joining class B never renames
//                                      the student in class A. Rows from before MC1 have none:
//                                      readers fall back to users/{uid}.displayName.
//   users/{uid}.classroomCode          legacy single-class mirror, students only: since MC1 it
//                                      means "the class joined most recently". The student's
//                                      Home reads every membership (watchMyClasses), not this.
//   users/{uid}.displayName            the student's own name on their Home; the most recent
//                                      nickname typed. Teachers read the membership's nickname.
//   classroom_assignments/{code}_{uid} per-student extras on top of the class-wide set
//   classroom_members/{code}_{uid}     .joinSource: 'gc' when THIS membership was made from a
//                                      Google Classroom post (AA-150); absent otherwise.
//   users/{uid}.joinSource             'gc' when the student joined their current class
//                                      (classroomCode) from a Google Classroom post (AA-136);
//                                      absent otherwise. Removed when they join another class.

import {
    doc, getDoc, getDocs, setDoc, collection, query, where, serverTimestamp, onSnapshot, deleteField,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { loadRegistry } from '/js/skill-routing.js';
import { effectiveAssignment, extrasFromDoc, GAME_MINUTES, SIM_MINUTES } from '/mission-control/derive.js';
import { looksLikeSaveCode } from '/js/join-question.js';

const { db, appId, auth } = window.AuthCore;

// ONE ITEM PER ESTAMPA (AA-118, ES1b). A teacher assigns an Estampa once ("Assign all 3 levels"),
// which stores each nivel's own id (in assignedSims, like any story), so reports and rules stay
// per nivel. A student sees ONE item for it: the niveles of a series place (registry `series`)
// are grouped under the place's row in /data/espanol.json `series`, whose level map opens at
// their next unfinished nivel (?next=1). Loaded once per page, like the registry.
let seriesPromise = null;
function loadSeries() {
    if (!seriesPromise) {
        seriesPromise = fetch('/data/espanol.json', { cache: 'no-cache' })
            .then((r) => (r.ok ? r.json() : {}))
            .then((d) => (Array.isArray(d && d.series) ? d.series : []))
            .catch(() => []);
    }
    return seriesPromise;
}
function groupSeries(items, byId, series) {
    const out = [];
    const groups = new Map();
    for (const it of items) {
        const m = byId.get(it.id);
        const s = m && m.type === 'story' && m.series && series.find((r) => r.series && r.series.id === m.series.id && r.series.place === m.series.place && r.url);
        if (!s) { out.push(it); continue; }
        let g = groups.get(s.id);
        if (!g) {
            const n = [...byId.values()].filter((x) => x.series && x.series.id === m.series.id && x.series.place === m.series.place && x.url && !x.retired && !x.hidden).length;
            g = { id: s.id, name: s.name, type: 'story', typeLabel: `Estampa · ${n} levels`, url: `${s.url}?next=1`, minutes: null, extra: it.extra, due: it.due, niveles: [] };
            groups.set(s.id, g);
            out.push(g);
        }
        g.niveles.push(it.id);
        g.extra = g.extra && it.extra;
        g.due = g.due || it.due;
    }
    return out;
}

// Codes come off a whiteboard, a projector or a phone keyboard that capitalises the first
// letter and inserts spaces. Case, spaces and dashes never matter.
export function normalizeClassCode(raw) {
    return String(raw || '').toUpperCase().replace(/[\s\-_.]/g, '');
}

// The same shape firestore.rules #6b accepts for a membership's classroomCode. Anything
// else can never be a real code, so it is answered without a network round trip.
const CODE_SHAPE = /^[A-Z0-9]{1,64}$/;

// The name a student is shown for a class. Mirrors how Mission Control titles the class
// for its teacher (and on the printed poster), so both sides of the room read the same
// words. `name` is honoured first for when classes can be named; nothing sets it yet.
export function classroomDisplayName(data) {
    if (!data) return 'Task Force';
    if (data.name) return String(data.name);
    return data.teacherName ? `${data.teacherName} — Task Force` : 'Task Force';
}

// Friendly, plain-language errors — a student reads these, not an engineer. Generated
// codes never contain O, 0, I or 1 (see generateClassroomCode on the dashboard), which is
// the commonest misreading of a code on a board, so say so when it would help.
function notFoundMessage(code) {
    const ambiguous = /[O0I1]/.test(code);
    return ambiguous
        ? `We couldn't find a class with the code ${code}. Class codes never use the letters O or I, or the numbers 0 or 1 — check the board and try again.`
        : `We couldn't find a class with the code ${code}. Check the board and try again, or ask your teacher.`;
}

// What a student calls themselves in a class. Shown to their teacher in Mission Control
// and nowhere else. 1-24 characters; the hint on /join/ asks for a nickname or first name
// and no last names.
export const NICKNAME_MAX = 24;
export function normalizeNickname(raw) {
    return String(raw || '').replace(/\s+/g, ' ').trim();
}

// Every Task Force code this uid belongs to. A list query on uid == me is what rule #6b
// grants; a direct get of a membership that does not exist would be denied instead.
function membershipsQuery(uid) {
    return query(collection(db, 'artifacts', appId, 'classroom_members'), where('uid', '==', uid));
}
export async function myMemberships(uid) {
    return (await myMembershipRows(uid)).map((r) => r.code);
}
// The same list with each class's nickname (AA-151): [{ code, nickname, joinedAt }], where
// nickname is '' on a row from before MC1 and joinedAt is ms (0 while the server stamps it).
export async function myMembershipRows(uid) {
    const snap = await getDocs(membershipsQuery(uid));
    return membershipRowsOf(snap.docs.map((d) => d.data()));
}
export function membershipRowsOf(list) {
    const out = [];
    for (const m of list || []) {
        if (!m || !m.classroomCode || out.some((r) => r.code === m.classroomCode)) continue;
        const t = m.joinedAt;
        const joinedAt = !t ? 0 : (typeof t.toMillis === 'function' ? t.toMillis() : (typeof t === 'number' ? t : (t.seconds ? t.seconds * 1000 : 0)));
        out.push({ code: m.classroomCode, nickname: typeof m.nickname === 'string' ? m.nickname : '', joinedAt });
    }
    return out;
}

// SEVERAL CLASSES (AA-151, MC1): the one line a student sees when a join puts them in a
// second (or third…) class. Nothing for a first class or a re-join.
export function classCountLine(n) {
    if (!(n >= 2)) return '';
    return n === 2
        ? "You're now in 2 classes. Your work shows up for both teachers."
        : `You're now in ${n} classes. Your work shows up for all your teachers.`;
}

/**
 * Joins the Task Force with this code, under this nickname. The student's anonymous
 * session (and everything they have already done in it) is what joins — nothing else is
 * asked and no account is made.
 *
 * Returns { ok: true, code, classroom, name, nickname, alreadyMember, classCount, user }
 * (classCount: how many classes this student is in now, this one included; AA-151)
 *      or { ok: false, reason: 'empty' | 'format' | 'save_code' | 'nickname' | 'not_found' | 'error', message }.
 */
// Where a join came from (AA-136): the one value we keep. Anything but 'gc' is no source.
export const JOIN_SOURCES = ['gc'];
export function joinSourceOf(raw) { return JOIN_SOURCES.includes(raw) ? raw : null; }

// GO STRAIGHT INTO THE LESSON (AA-136): /join/?…&go=<moduleId>. Only a module id from the
// registry, with a same-site path, is ever followed; anything else (unknown, retired, an
// outside address) is null and the student sees the usual joined screen.
export function goTarget(raw, registry) {
    const id = String(raw || '');
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(id) || !Array.isArray(registry)) return null;
    const m = registry.find((x) => x && x.id === id);
    if (!m || m.retired || typeof m.url !== 'string') return null;
    if (!/^\/(?![\/\\])/.test(m.url)) return null;   // a path on this site, never //host or a scheme
    return { id: m.id, name: m.name, url: m.url, ...(m.assignByLevel ? { byLevel: true } : {}) };
}

export async function joinClassroom(rawCode, { nickname, source } = {}) {
    // A SAVE CODE IN THE CLASS BOX (AA-140): three words and four digits is a save code, not a
    // class code. Said so before any network, and never joined or sent anywhere: the page
    // offers to open it as a save code instead (reason 'save_code').
    if (looksLikeSaveCode(rawCode)) {
        return { ok: false, reason: 'save_code', message: "That looks like a save code, not a class code." };
    }
    const code = normalizeClassCode(rawCode);
    if (!code) return { ok: false, reason: 'empty', message: 'Type the class code from the board first.' };
    if (!CODE_SHAPE.test(code)) {
        return { ok: false, reason: 'format', message: 'Class codes are just letters and numbers — check the board and try again.' };
    }
    const name = normalizeNickname(nickname);
    if (!name || name.length > NICKNAME_MAX) {
        return { ok: false, reason: 'nickname', message: `Type a nickname or first name (up to ${NICKNAME_MAX} letters).` };
    }

    try {
        const user = await window.AuthCore.startSession();
        if (!user) throw new Error('no session');

        const classroomSnap = await getDoc(doc(db, 'artifacts', appId, 'classrooms', code));
        if (!classroomSnap.exists()) return { ok: false, reason: 'not_found', message: notFoundMessage(code) };
        const classroom = classroomSnap.data();

        let rows = [];
        try { rows = await myMembershipRows(user.uid); } catch (e) { /* treat as new */ }
        const mine = rows.find((r) => r.code === code);
        const alreadyMember = !!mine;

        const meSnap = await getDoc(doc(db, 'artifacts', appId, 'users', user.uid));
        const me = meSnap.exists() ? meSnap.data() : {};
        const isTeacher = me.role === 'teacher';
        const prevCode = !isTeacher && typeof me.classroomCode === 'string' ? me.classroomCode : null;
        const prevName = normalizeNickname(me.displayName);
        const member = (c) => doc(db, 'artifacts', appId, 'classroom_members', `${c}_${user.uid}`);

        // BEFORE the profile's name changes (AA-151): a class this student is already in keeps
        // the name its teacher has been seeing. A membership from before MC1 has no nickname
        // (its teacher read the profile's), and a student from before the join table has only
        // the profile's classroomCode: both get a row of their own carrying the old name, so
        // joining this class renames nobody and drops nobody off the other teacher's roster.
        // Best-effort: a failure here never stops the join.
        if (!isTeacher) {
            const oldName = prevName && prevName.length <= 60 ? prevName : '';
            const keep = oldName && oldName !== name ? rows.filter((r) => r.code !== code && !r.nickname).map((r) => r.code) : [];
            const legacy = prevCode && prevCode !== code && CODE_SHAPE.test(prevCode) && !rows.some((r) => r.code === prevCode) ? prevCode : null;
            const legacyRow = { classroomCode: legacy, uid: user.uid, joinedAt: serverTimestamp(), ...(oldName ? { nickname: oldName } : {}) };
            const done = await Promise.all([
                ...keep.map((c) => setDoc(member(c), { classroomCode: c, uid: user.uid, nickname: oldName }, { merge: true })),
                ...(legacy ? [setDoc(member(legacy), legacyRow, { merge: true }).then(() => 'legacy')] : []),
            ].map((p) => p.catch((e) => { console.warn('[ClassroomJoin] could not keep the other class', e && e.code); return null; })));
            if (done.includes('legacy')) rows.push({ code: legacy, nickname: oldName, joinedAt: 0 });
        }

        // Deterministic id: re-joining is the same document, so it can never add a second
        // roster row. A re-join keeps the original joinedAt and only updates the nickname.
        // joinSource (AA-150, MH2): 'gc' on the membership too, so a Classroom join is tied to the
        // class it was for (with classroomCode and joinedAt: { source, classCode, at }). Written
        // only with a new membership: a student already in the class did not join from the post.
        const src = joinSourceOf(source);
        if (!alreadyMember) {
            await setDoc(member(code), {
                classroomCode: code,
                uid: user.uid,
                joinedAt: serverTimestamp(),
                nickname: name,
                ...(src ? { joinSource: src } : {}),
            }, { merge: true });
        } else if (mine.nickname !== name) {
            await setDoc(member(code), { classroomCode: code, uid: user.uid, nickname: name }, { merge: true });
        }

        // The profile carries the student's own name (shown on their Home) and the legacy
        // classroomCode mirror, which now means "the class joined most recently". A teacher's
        // own classroomCode means "the class I teach", so a teacher joining someone else's
        // class keeps theirs.
        // joinSource (AA-136): 'gc' for a join from a Google Classroom post. A join from anywhere
        // else into a DIFFERENT class removes it, so it always describes the current class.
        const sourceField = src ? { joinSource: src } : (prevCode && prevCode !== code ? { joinSource: deleteField() } : {});
        if (!isTeacher) await window.AuthCore.writeStudentProfile(user, { displayName: name, classroomCode: code, ...sourceField });

        // A student in a class never needs the dashboard's welcome screen again (AA-45).
        try { if (!localStorage.getItem('ag_role')) localStorage.setItem('ag_role', 'student'); } catch (e) { /* storage blocked */ }
        const classCount = new Set([...rows.map((r) => r.code), code]).size;
        return { ok: true, code, classroom, name: classroomDisplayName(classroom), nickname: name, alreadyMember, classCount, user };
    } catch (e) {
        console.error('[ClassroomJoin] join failed', e);
        return { ok: false, reason: 'error', message: "Something went wrong joining the class. Check your internet connection and try again." };
    }
}

// Lesson order a student should meet them in: a game first (it's the diagnostic, and it
// routes into the lesson that teaches what it found), then the lessons, then the Challenge
// that tests the whole pack. The assignment arrays themselves carry no cross-type order.
// A simulation (2026-11-25) comes last: it is its own activity, not part of a pack's sequence.
// 'story' (2026-11-27): an Español story. Assigned in assignedSims, beside the simulations.
// 'video' (AA-129): a Watch + Answer video. Assigned in assignedSims too, with its mode.
// Your Move (AA-262, registry `assignByLevel`): a sim that can be assigned whole or one level at a time. The level's
// slug rides in the same `mode` map a video's does; the item then carries `level`, and its name, link and time are that level's.
const TYPE_ORDER = { game: 0, lab: 1, challenge: 2, sim: 3, story: 4, video: 5 };
const TYPE_LABEL = { game: 'Game', lab: 'Lesson', challenge: 'Challenge', sim: 'Simulation', story: 'Español story', video: 'Video' };
const VIDEO_MINUTES = 4;

/* How a teacher asked students to use a video (AA-129): the class doc's assignedMode or a
   student's extras doc's `mode`, { itemId: 'answer' | 'watch' | 'choose' }. Anything else in it
   is ignored; a video with no entry is 'answer' (the default, /js/watch-core.js resolveMode). */
const MODES = new Set(['answer', 'watch', 'choose']);
function modeMap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, v] of Object.entries(raw)) if (MODES.has(v)) out[k] = v;
    return out;
}
// The one level this student was asked for, or null for the whole game.
function levelOf(m, raw) {
    const slug = m.assignByLevel && raw && typeof raw === 'object' ? raw[m.id] : '';
    return (slug && (m.levels || []).find((l) => l.slug === slug)) || null;
}

/* A due-date map ({ itemId: 'YYYY-MM-DD' }) from the class doc's assignedDue or a student's
   extras doc's due (AA-58). Anything else in it is ignored. */
function dueMap(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    for (const [k, v] of Object.entries(raw)) if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[k] = v;
    return out;
}

// The student's per-student extras for this class: a query, not a get. Rule #6c is written
// against resource.data, and a get of a student's extras document that doesn't exist would be
// denied, not empty. loadAssignedItems reads it once; watchAssignedItems listens to it.
function extrasQuery(code, uid) {
    return query(
        collection(db, 'artifacts', appId, 'classroom_assignments'),
        where('uid', '==', uid),
        where('classroomCode', '==', code),
    );
}

const levelFields = (m, l) => (l ? { level: l.slug, name: `${m.name}: ${l.name}`, url: `${m.url}?level=${l.slug}`, ...(Number(l.minutes) > 0 ? { minutes: Number(l.minutes) } : {}) } : {});

// The one place a class doc + an extras doc + the registry become the student's list. Both
// loadAssignedItems (one read) and watchAssignedItems (live) call it, so the two can't drift.
// `extrasData` is the extras document's data, or null when there is none (or it can't be read).
function buildAssigned(code, classroom, extrasData, registry, series = []) {
    const extras = extrasData ? extrasFromDoc(extrasData) : null;
    const extraDue = extrasData ? dueMap(extrasData.due) : {};
    const classModules = Array.isArray(classroom.assignedModules) ? classroom.assignedModules : [];
    const classGames = Array.isArray(classroom.assignedGames) ? classroom.assignedGames : [];
    const classSims = Array.isArray(classroom.assignedSims) ? classroom.assignedSims : [];
    const merged = effectiveAssignment({ classModules, classGames, classSims, extras });
    const extraIds = new Set([...merged.extraModules, ...merged.extraGames, ...merged.extraSims]);
    const classDue = dueMap(classroom.assignedDue);
    const classMode = modeMap(classroom.assignedMode);
    const extraMode = extrasData ? modeMap(extrasData.mode) : {};

    const byId = new Map(registry.map((m) => [m.id, m]));
    const items = [...merged.games, ...merged.modules, ...merged.sims]
        .map((id) => byId.get(id))
        .filter((m) => m && m.url && !m.retired)
        .map((m) => ({
            id: m.id,
            name: m.name,
            type: m.type,
            typeLabel: m.shelf === 'skills-labs' ? 'Skills Lab' : m.shelf === 'your-move' ? 'Decision-making game' : m.shelf === 'schoolhouse' ? m.subject : TYPE_LABEL[m.type] || 'Activity',
            url: m.url,
            // A row's own durationMinutes wins (¿Ser o estar? is 5); else the type's default.
            minutes: Number(m.durationMinutes) > 0 ? Number(m.durationMinutes)
                : (m.type === 'game' ? GAME_MINUTES : (m.type === 'sim' ? SIM_MINUTES : (m.type === 'video' ? VIDEO_MINUTES : null))),
            // A Challenge played by topic says its own time ("About 10 min a topic", AA-176).
            ...(m.type === 'challenge' && m.minutes ? { minutesText: m.minutes } : {}),
            extra: extraIds.has(m.id),
            // Optional due date (AA-58), 'YYYY-MM-DD': the student's own one, else the class's.
            due: (extraIds.has(m.id) ? extraDue[m.id] : classDue[m.id]) || '',
            // A video's mode (AA-129): the student's own, else the class's, else 'answer'.
            ...(m.type === 'video' ? { mode: (extraIds.has(m.id) ? extraMode[m.id] : classMode[m.id]) || 'answer' } : {}),
            ...levelFields(m, levelOf(m, extraIds.has(m.id) ? extrasData && extrasData.mode : classroom.assignedMode)),
        }))
        .sort((a, b) => (TYPE_ORDER[a.type] ?? 9) - (TYPE_ORDER[b.type] ?? 9));

    return { code, classroom, name: classroomDisplayName(classroom), items: groupSeries(items, byId, series) };
}

/**
 * Everything assigned to this student in this Task Force: the class-wide modules, games AND
 * simulations, plus any per-student extras. Games live in classrooms.assignedGames and
 * simulations in classrooms.assignedSims, separate arrays from assignedModules (see
 * saveAssignments in Mission Control) — reading only assignedModules is what made the
 * dashboard drop every assigned game, and would drop every assigned simulation.
 *
 * Returns { code, classroom, name, items: [{ id, name, type, typeLabel, url, minutes, extra, due, mode?, level? }] }
 * or null when the class does not exist. An id the registry no longer lists, or one with
 * no live page, is left out rather than rendered as a link to nowhere.
 */
export async function loadAssignedItems(rawCode, uid) {
    const code = normalizeClassCode(rawCode);
    if (!code) return null;
    const classroomSnap = await getDoc(doc(db, 'artifacts', appId, 'classrooms', code));
    if (!classroomSnap.exists()) return null;

    let extrasData = null;
    if (uid) {
        try {
            const snap = await getDocs(extrasQuery(code, uid));
            if (!snap.empty) extrasData = snap.docs[0].data();
        } catch (e) {
            console.warn('[ClassroomJoin] per-student extras unavailable — showing the class set', e);
        }
    }
    const [registry, series] = await Promise.all([loadRegistry(), loadSeries()]);
    return buildAssigned(code, classroomSnap.data(), extrasData, registry, series);
}

/**
 * LIVE ASSIGNMENTS (AA-113, LA1). loadAssignedItems, kept up to date: a student who joined
 * before their teacher assigned anything sees the assignment the moment it is saved, without
 * reloading. On Dec 17, 2026, 28 students in two classes joined a minute or more before The
 * Dig was assigned, kept looking at "Your teacher hasn't assigned anything yet", and 27 of
 * them never opened it: students don't reload.
 *
 * Two listeners: the class doc classrooms/{code} (rule #5: get, any signed-in user) and the
 * same extras query as above (rule #6c). onChange(result) is called with what
 * loadAssignedItems would return (null once the class doesn't exist), first when both have
 * answered, then on every change. If the extras listener is denied or fails, it carries on
 * with the class set, the way loadAssignedItems does. onError(e), if given, is called when the
 * class listener itself fails (it is then stopped); otherwise that is a console warning.
 *
 * Returns an unsubscribe function, which stops both listeners. No polling: Firestore pushes.
 * Cost: a first read of the class doc and the extras query (1 read each, 1 for an empty
 * query), then 1 read per change to either. See the AA-113 PR for a class period's count.
 */
export function watchAssignedItems(rawCode, uid, onChange, onError) {
    const code = normalizeClassCode(rawCode);
    let stopped = false;
    const stops = [];
    const stop = () => { stopped = true; stops.splice(0).forEach((f) => { try { f(); } catch (e) { /* already gone */ } }); };
    if (!code) { Promise.resolve().then(() => { if (!stopped) onChange(null); }); return stop; }

    let registry = null;        // loaded once, not on every change
    let series = [];            // espanol.json's series rows (AA-118), loaded with it
    let classroom;              // undefined: not heard yet; null: the class doesn't exist
    let extrasData = uid ? undefined : null;
    const emit = () => {
        if (stopped || registry === null || classroom === undefined || extrasData === undefined) return;
        onChange(classroom ? buildAssigned(code, classroom, extrasData, registry, series) : null);
    };

    Promise.all([loadRegistry(), loadSeries()]).then(([r, s]) => { series = s; registry = r; emit(); });

    stops.push(onSnapshot(doc(db, 'artifacts', appId, 'classrooms', code), (snap) => {
        classroom = snap.exists() ? snap.data() : null;
        emit();
    }, (e) => {
        if (stopped) return;
        stop();
        if (onError) onError(e);
        else console.warn('[ClassroomJoin] live class listener stopped', e);
    }));

    if (uid) {
        stops.push(onSnapshot(extrasQuery(code, uid), (snap) => {
            extrasData = snap.empty ? null : snap.docs[0].data();
            emit();
        }, (e) => {
            // Denied or failed: the class set is still right for everyone without extras.
            if (stopped) return;
            console.warn('[ClassroomJoin] per-student extras unavailable — showing the class set', e);
            extrasData = null;
            emit();
        }));
    }
    return stop;
}

/**
 * EVERY CLASS (AA-151, MC1). The student's Home lists what each of their teachers assigned, not
 * only the class in the profile's single classroomCode: a student whose math teacher and
 * advisory teacher both share lessons sees both, under each teacher.
 *
 * Listens to the student's memberships (classroom_members where uid == me, rule #6b) and runs
 * one watchAssignedItems per class. `legacyCode` (the profile's classroomCode) is added when no
 * membership names it, for students from before the join table, but never once a membership has
 * named it: when that one goes (AA-187: their teacher removed them), the class goes too, live.
 * onChange(classes) is called
 * once every class has answered, then on every change, with
 *   [{ code, nickname, joinedAt, assigned }]   assigned: what watchAssignedItems gives, or null
 *                                                once that class no longer exists
 * in the order the student joined them (oldest first). If the membership listener is denied or
 * fails, it carries on with legacyCode alone, the way the Home worked before MC1.
 * Returns an unsubscribe function that stops every listener.
 * Cost: one listener on the memberships (1 read per membership, then 1 per change) plus the
 * two per class that watchAssignedItems already costs.
 */
export function watchMyClasses(uid, onChange, { legacyCode = null, onError } = {}) {
    let stopped = false;
    let legacy = normalizeClassCode(legacyCode);
    const per = new Map();          // code -> { stop, assigned (undefined until heard) }
    let rows = null;                // membership rows; null until the listener answers
    const stopAll = () => { per.forEach((p) => { try { p.stop(); } catch (e) { /* gone */ } }); per.clear(); };
    const emit = () => {
        if (stopped || rows === null) return;
        const list = rows.slice();
        if (legacy && !list.some((r) => r.code === legacy)) list.push({ code: legacy, nickname: '', joinedAt: 1 });   // from before the join table: the oldest
        if ([...per.values()].some((p) => p.assigned === undefined)) return;
        onChange(list
            .filter((r) => per.has(r.code))
            .sort((a, b) => (a.joinedAt || Number.MAX_SAFE_INTEGER) - (b.joinedAt || Number.MAX_SAFE_INTEGER))   // 0: just joined, stamp pending
            .map((r) => ({ code: r.code, nickname: r.nickname, joinedAt: r.joinedAt, assigned: per.get(r.code).assigned })));
    };
    const sync = () => {
        const want = new Set(rows.map((r) => r.code));
        if (legacy) want.add(legacy);
        for (const [c, p] of per) if (!want.has(c)) { p.stop(); per.delete(c); }
        for (const c of want) {
            if (per.has(c)) continue;
            const p = { assigned: undefined, stop: () => {} };
            per.set(c, p);
            p.stop = watchAssignedItems(c, uid, (assigned) => { p.assigned = assigned; emit(); }, (e) => {
                console.warn('[ClassroomJoin] a class listener stopped', c, e && e.code);
                if (p.assigned === undefined) p.assigned = null;
                emit();
                if (onError) onError(e, c);
            });
        }
        emit();
    };
    const stopMembers = onSnapshot(membershipsQuery(uid), (snap) => {
        rows = membershipRowsOf(snap.docs.map((d) => d.data()));
        if (rows.some((r) => r.code === legacy)) legacy = '';   // a real membership: from here on it alone decides
        sync();
    }, (e) => {
        if (stopped) return;
        console.warn('[ClassroomJoin] memberships unavailable — showing the profile\'s class only', e && e.code);
        rows = [];
        sync();
    });
    return () => { stopped = true; try { stopMembers(); } catch (e) { /* gone */ } stopAll(); };
}

/* The items in `next` that were not in `prev` (both lists of items as above): what "New from
   your teacher" names. Nothing is new on the first answer (prev null): that is the list. */
export function newAssignedItems(prev, next) {
    if (!prev || !next) return [];
    const had = new Set(prev.map((it) => it.id));
    return next.filter((it) => !had.has(it.id));
}

/* "New from your teacher: The Dig." / "… The Dig and Read the Signal." / "… A, B and C."
   With a teacher's name (a student in several classes, AA-151): "New from Ms. Rivera: The Dig." */
export function newFromTeacherLine(items, teacher) {
    const names = (items || []).map((it) => it.name);
    if (!names.length) return '';
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    return `New from ${teacher ? String(teacher) : 'your teacher'}: ${list}.`;
}

window.ClassroomJoin = {
    normalizeClassCode, normalizeNickname, NICKNAME_MAX, classroomDisplayName, joinClassroom, loadAssignedItems, watchAssignedItems, watchMyClasses, newAssignedItems, newFromTeacherLine, myMemberships, myMembershipRows, classCountLine,
};
