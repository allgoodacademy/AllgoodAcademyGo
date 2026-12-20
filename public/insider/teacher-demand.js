/* TEACHER DEMAND (FS2, AA-135, 2026-12-20). The pure part of Insider's #/teachers/demand page:
   what teachers tell us about their classes (FS1, AA-134), which skills they pick, what they
   ask for that we don't have, and whether they assign the Lab that teaches what they picked.
   William's question: "What should we build next, and is what we have reaching the teachers
   who want it?" No DOM, no Firestore. Tests: tests/insider-teacher-demand.test.mjs.

   TEACHER DATA ONLY. Everything here is a class document's ids and dates, a teacher's own
   profile (users/{uid}.teaching.{code}) and the teacher stream's focus events. The one figure
   that touches student work, "Right on the first try", is a share handed in already summed
   (classSplit below, over Mission Control's own skillSplits); no student is named or listed.

   WHICH CLASSES. A class counts when it was MADE in the range (classrooms.createdAt; a class
   with no date only in All time) and its teacher is not a test account (users.isTest), unless
   Show test data is on. Every figure but the funnel's two event cards is over those classes. */
import { labSkills, liveLabs, TOPIC_NAMES } from '/dashboard/focus-core.js';

export const WARN_BELOW = 0.5;        // Said vs. did under half: the warn pill
export const MIN_STUDENTS = 5;        // fewer students than this: "Not enough yet"
export const NOTICE_SUBJECT = 'You asked. We built it.';   // functions/teacher-messages.js sends it

const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const pctOf = (n, of) => (of ? Math.round((n / of) * 100) : 0);
// What a class was assigned (lessons, games, simulations and stories), as ids.
export const assignedIds = (cl) => [...new Set([...arr(cl && cl.assignedModules), ...arr(cl && cl.assignedGames), ...arr(cl && cl.assignedSims)])];

// The class type a teacher saved for one class, or null. `gap` is trimmed; that is the whole
// match rule for "Wanted, not built yet" (exact text after trimming, no fuzzy matching).
export function teachingOf(user, code) {
    const t = user && user.teaching && typeof user.teaching === 'object' ? user.teaching[code] : null;
    if (!t || typeof t !== 'object') return null;
    const gap = typeof t.gap === 'string' ? t.gap.trim() : '';
    // Marked built (Mark built, below) for THIS wording: a teacher who later writes a new ask
    // is asking again.
    const built = !!gap && typeof t.gapBuiltAs === 'string' && !!t.gapBuiltAs && String(t.gapBuiltFor || '').trim() === gap;
    return { subject: typeof t.subject === 'string' ? t.subject : '', grades: arr(t.grades), gap, built, builtAs: built ? t.gapBuiltAs : '' };
}

// The classes the page counts: made in [fromMs, toMs] (null: no bound), test teachers left out.
export function classesIn(classes = [], users = {}, { fromMs = null, toMs = null, showTest = false } = {}) {
    return classes.filter((cl) => {
        if (!cl || !cl.code) return false;
        const u = users[cl.teacherUid];
        if (!showTest && ((u && u.isTest === true) || cl.isTest === true)) return false;
        const ms = Number(cl.createdMs) || 0;
        if (fromMs == null && toMs == null) return true;
        if (!ms) return false;
        return (fromMs == null || ms >= fromMs) && (toMs == null || ms <= toMs);
    });
}

const bars = (counts, order = null) => Object.entries(counts)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || (order ? order.indexOf(a.label) - order.indexOf(b.label) : a.label.localeCompare(b.label)));

/* One class's first tries on each skill, from Mission Control's own skillSplits (derive.js),
   over the Labs the class was ASSIGNED that tag their steps with skills: exactly the Skills
   card's rule (teacher.js skillItems), so a class's numbers here are its Reports → Skills
   numbers. Returns { skillId: { right, checks, students } }.
     skillSplits  derive.js skillSplits       moduleData  module-data.js MODULE_DATA
     registry     the registry's modules      students    as choicesFor reads them */
export function classSplit(skillSplits, moduleData, registry, cl, students = []) {
    const assigned = new Set(assignedIds(cl));
    const items = {};
    (registry || []).forEach((m) => { if (m.items && !m.series && !m.retired && assigned.has(m.id) && moduleData[m.id]) items[m.id] = m.items; });
    const out = {};
    if (!Object.keys(items).length || !students.length) return out;
    skillSplits(moduleData, items, students).skills.forEach((k) => { out[k.id] = { right: k.right, checks: k.checks, students: k.students }; });
    return out;
}

/* The page's figures.
     classes   [{ code, teacherUid, createdMs, focus, assignedModules, assignedGames, assignedSims }]
     users     { uid: { isTest, teaching, name } } (the teachers; anyone else is ignored)
     registry  the registry's modules          catalog  skills.json ({ skills })
     splits    { code: classSplit() } for the classes whose students were read (others: none)
     events    the teacher stream's rows ({ uid, event, meta, ms }) for the funnel
     packNames { packId: name } for a topic with no name of its own (derive.js PACK_NAMES)
     fromMs / toMs  the range (null: All time)  showTest  keep test teachers */
export function demand({ classes = [], users = {}, registry = [], catalog = {}, splits = {}, events = [], packNames = {}, fromMs = null, toMs = null, showTest = false } = {}) {
    const sk = (catalog && catalog.skills) || {};
    const labs = liveLabs(registry);
    const teaches = new Map(labs.map((m) => [m.id, labSkills(m)]));
    const list = classesIn(classes, users, { fromMs, toMs, showTest });
    const n = list.length;
    const rows = list.map((cl) => {
        const f = cl.focus && typeof cl.focus === 'object' ? cl.focus : {};
        const skills = arr(f.skills).filter((id) => sk[id]);
        const packs = arr(f.packs);
        return { cl, t: teachingOf(users[cl.teacherUid], cl.code), skills, packs, notSure: !skills.length && !packs.length && f.notSure === true, assigned: new Set(assignedIds(cl)) };
    });

    const told = rows.filter((r) => r.t && (r.t.subject || r.t.grades.length));
    const picked = rows.filter((r) => r.skills.length || r.packs.length);
    const withSkills = rows.filter((r) => r.skills.length);
    const notSure = rows.filter((r) => r.notSure);
    const asked = rows.filter((r) => r.t && r.t.gap);
    const built = asked.filter((r) => r.t.built);
    const tiles = {
        classes: n, teachers: new Set(list.map((cl) => cl.teacherUid).filter(Boolean)).size,
        told: told.length, toldPct: pctOf(told.length, n),
        picked: picked.length, pickedPct: pctOf(picked.length, n),
        // Skills per class: over the classes that picked at least one skill (topics are not skills).
        avgSkills: withSkills.length ? withSkills.reduce((a, r) => a + r.skills.length, 0) / withSkills.length : null,
        notSure: notSure.length,
        asked: asked.length, built: built.length,
    };

    const count = (lists) => { const c = {}; lists.forEach((l) => l.forEach((x) => { c[x] = (c[x] || 0) + 1; })); return c; };
    const subjects = bars(count(told.filter((r) => r.t.subject).map((r) => [r.t.subject])));
    const grades = bars(count(told.map((r) => r.t.grades)), ['3\u20135', '6\u20138', '9\u201312']);
    const packName = (id) => TOPIC_NAMES[id] || packNames[id] || id;
    const topics = bars(count(rows.map((r) => r.packs.map(packName))));

    // Skills: every skill a counted class picked, most picked first.
    const bySkill = new Map();
    rows.forEach((r) => r.skills.forEach((id) => { if (!bySkill.has(id)) bySkill.set(id, []); bySkill.get(id).push(r); }));
    const skills = [...bySkill.entries()].map(([id, rs]) => {
        const taught = labs.filter((m) => teaches.get(m.id).has(id));
        const did = rs.filter((r) => taught.some((m) => r.assigned.has(m.id)));
        // Class-weighted: every picking class's first tries pooled, so a class with more
        // checks weighs more. Under MIN_STUDENTS students across them: not enough yet.
        let right = 0, checks = 0, students = 0;
        rs.forEach((r) => { const s = (splits[r.cl.code] || {})[id]; if (s) { right += s.right; checks += s.checks; students += s.students; } });
        const enough = students >= MIN_STUDENTS && checks > 0;
        return {
            id, name: sk[id].name, classes: rs.length, codes: rs.map((r) => r.cl.code),
            taughtIn: taught.map((m) => ({ id: m.id, name: m.name })),
            did: did.length, low: did.length / rs.length < WARN_BELOW,
            share: enough ? right / checks : null, students, enough,
        };
    }).sort((a, b) => b.classes - a.classes || a.name.localeCompare(b.name));

    // Wanted, not built yet: the asks still open, one row per exact wording.
    const byText = new Map();
    asked.filter((r) => !r.t.built).forEach((r) => {
        if (!byText.has(r.t.gap)) byText.set(r.t.gap, { text: r.t.gap, asks: [] });
        byText.get(r.t.gap).asks.push({ uid: r.cl.teacherUid, code: r.cl.code, subject: r.t.subject, grades: r.t.grades });
    });
    const gaps = [...byText.values()].map((g) => ({
        ...g, count: g.asks.length,
        teachers: [...new Set(g.asks.map((a) => a.uid))],
        labels: [...new Set(g.asks.map((a) => classType(a)))],
    })).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

    return { tiles, subjects, grades, topics, skills, gaps, funnel: funnel(rows, events, users, { fromMs, toMs, showTest, classes, n, told: told.length }), codes: list.map((cl) => cl.code) };
}

// "Advisory / SEL · 6–8": what the teacher said the class is, or the words for nothing said.
export function classType({ subject, grades }) {
    const parts = [subject, (grades || []).join(', ')].filter(Boolean);
    return parts.length ? parts.join(' \u00b7 ') : 'Class type not given';
}

/* WHERE TEACHERS ANSWER. Three asks, each skippable.
     classType  of the classes made, how many have a class type (the sheet's optional chips)
     nextStep   teachers who opened the focus sheet from the Next step card's step 3
                (t_action focus_open, source 'nextstep') in the range: how many saved there
                (focus_save), how many pressed "Not now" (focus_later), and how many of the
                savers have a class whose focus is "Not sure yet"
     comms      the same for the Comms ask (source 'comms'): opened it, then picked
   The two event cards count TEACHERS (an event carries no class), test teachers left out. */
function funnel(rows, events, users, { fromMs, toMs, showTest, classes, n, told }) {
    const who = { nextstep: { open: new Set(), save: new Set(), later: new Set() }, comms: { open: new Set(), save: new Set(), later: new Set() } };
    (events || []).forEach((e) => {
        if (!e || e.event !== 't_action' || !e.uid || !e.meta) return;
        const src = who[e.meta.source], kind = { focus_open: 'open', focus_save: 'save', focus_later: 'later' }[e.meta.action];
        if (!src || !kind) return;
        const u = users[e.uid];
        if (!showTest && u && u.isTest === true) return;
        const ms = Number(e.ms) || 0;
        if ((fromMs != null && ms < fromMs) || (toMs != null && ms > toMs)) return;
        src[kind].add(e.uid);
    });
    // "Not sure yet" is a saved focus, so it is read off the teacher's classes, any age.
    const unsure = new Set((classes || []).filter((cl) => cl.focus && cl.focus.notSure === true && !arr(cl.focus.skills).length && !arr(cl.focus.packs).length).map((cl) => cl.teacherUid));
    const card = (s) => {
        // Saved or "Not now" without a recorded open still opened it: count them in.
        const opened = new Set([...s.open, ...s.save, ...s.later]);
        return { opened: opened.size, saved: s.save.size, later: [...s.later].filter((u) => !s.save.has(u)).length, notSure: [...s.save].filter((u) => unsure.has(u)).length };
    };
    return { classType: { answered: told, of: n, skipped: n - told }, nextStep: card(who.nextstep), comms: card(who.comms) };
}

/* MARK BUILT. What the form sends for one wanted-not-built row: one request per teacher who
   asked (each with every class of hers that carries the wording), for the audited
   adminMessageTeachers callable's template mode. Nothing typed is sent: the server writes the
   notice from the module's registry name. */
export function builtRequests(gap, moduleId) {
    const byUid = new Map();
    ((gap && gap.asks) || []).forEach((a) => { if (!a.uid) return; if (!byUid.has(a.uid)) byUid.set(a.uid, []); if (!byUid.get(a.uid).includes(a.code)) byUid.get(a.uid).push(a.code); });
    return [...byUid.entries()].map(([uid, codes]) => ({ to: { kind: 'teacher', uid }, template: { kind: 'gap_built', codes, moduleId } }));
}
// The modules "Built as" can name: everything live with a page, Labs first, then by name.
export function builtChoices(registry = []) {
    const order = ['lab', 'challenge', 'game', 'practice', 'sim', 'story', 'video'];
    const rank = (t) => { const i = order.indexOf(t); return i < 0 ? 99 : i; };
    return (registry || []).filter((m) => m && m.id && m.url && !m.retired && !m.hidden)
        .map((m) => ({ id: m.id, name: m.name, type: m.type || '' }))
        .sort((a, b) => rank(a.type) - rank(b.type) || a.name.localeCompare(b.name));
}

export const sharePct = (x) => `${Math.round(x * 100)}%`;
