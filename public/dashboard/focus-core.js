// CLASS FOCUS SKILLS: THE RULES (AA-134, FS1, approved by William in the mockup 2026-12-19).
// No DOM, no Firestore: /dashboard/focus.js draws the sheet, the teacher's Home strip and the
// Comms ask; /dashboard/showcase.js draws the students' "<Teacher> wants you to work on:" pills;
// /mission-control/teacher.js writes. tests/focus-skills.test.mjs runs this file.
//
// What a teacher picks, and where it is kept:
//   classrooms/{code}.focus = { skills: [skillId…] (≤3), packs: [packId…], notSure, setAt }
//       ids only; students in the class read it (their Home), so nothing about the teacher.
//   users/{uid}.teaching.{code} = { subject, grades[], gap, at }
//       the optional class type and "something that isn't here" line: the teacher's own profile,
//       never the class (any signed-in user can get a class by its code).
//
// The skills come from the one catalog (public/data/skills.json, AA-130): the non-es.* skills
// that a live lab's registry `items` use. A pack whose labs carry no `items` yet is a "topic"
// (pick it and we suggest its first Lab); it drops out of that list once its labs are tagged.
export const MAX = 3;
export const SUBJECTS = ['Advisory / SEL', 'Tech / Digital literacy', 'ELA', 'Science', 'Social studies', 'Math', 'Library / Media', 'Counselor', 'Spanish', 'Homeschool', 'Other'];
export const GRADES = ['3\u20135', '6\u20138', '9\u201312'];
export const GAP_MAX = 140;
// "Not sure yet" and an empty match: where most teachers start.
export const POPULAR = 'social-intelligence';

// The sheet's groups, in the reference's order. A tagged skill missing here still shows,
// under "More skills", so a new skill in the catalog is never unpickable.
export const GROUPS = [
    { name: 'Getting along', ids: ['sel.social.right-room', 'sel.social.clear-ask', 'sel.social.upstander', 'sel.self.pause-reply'] },
    { name: 'Staying safe online', ids: ['dc.safety.spot-scam', 'dc.safety.data-grab', 'dc.privacy.app-permissions', 'dc.security.passwords', 'dc.security.sign-out', 'dc.safety.report-block'] },
    { name: 'Checking what\u2019s true', ids: ['dc.info.check-source', 'dc.info.check-accuracy', 'dc.info.verify-citations', 'dc.info.verify-before-acting', 'dc.ethics.credit-creators'] },
    { name: 'What you post', ids: ['dc.brand.audience', 'dc.brand.fix-at-source'] },
    // AA-142: the AI Decisions labs' skills (Check AI sources stays under Checking what's true).
    { name: 'Using AI well', ids: ['dc.ai.hints-not-answers', 'dc.ai.task-purpose', 'sel.self.quiz-yourself', 'dc.ai.follow-class-rule', 'dc.ai.check-claims', 'dc.ai.keep-fix-drop',
        'dc.ai.agreeable-vs-helpful', 'dc.ai.built-to-keep-you', 'dc.privacy.chatbot-details', 'dc.privacy.enough-to-help', 'dc.privacy.friends-info', 'sel.self.trusted-adult', 'dc.ai.likeness-consent', 'dc.ai.say-how-ai-helped', 'dc.ai.include-with-check'] },
    // AA-204: the Real World Ready labs' skills, under each lab's own topic name (registry `topic`).
    { name: 'Money', ids: ['fin.money.fair-split', 'fin.money.pressure-sale', 'fin.money.real-price', 'fin.money.terms-first', 'fin.money.enough', 'fin.money.ask', 'fin.save.growth', 'fin.save.start-early', 'fin.credit.payoff'] },
    { name: 'Science', ids: ['sci.space.not-distance', 'sci.space.predict-season', 'sci.space.latitude', 'sci.eco.predator-loss', 'sci.eco.predict-place'] },
    { name: 'Handling conflict', ids: ['sel.conflict.third-option', 'sel.conflict.effective-over-right', 'sel.conflict.name-pattern', 'sel.conflict.stay-out', 'sel.conflict.repair'] },
    { name: 'Reading the room', ids: ['sel.social.check-the-read', 'sel.social.more-than-first-impression', 'sel.social.not-about-me', 'sel.social.adjust-live', 'sel.social.check-in-gently'] },
];
// A topic's name in the sheet and on students' Home (else the pack's own name).
export const TOPIC_NAMES = { 'ai-decisions': 'Using AI well', 'real-world-ready': 'Money, conflict, reading the room', 'room-to-think': 'Thinking it through' };

const live = (m) => m && m.url && !m.retired && !m.hidden;
const isEs = (id) => /^es\./.test(id);
const uniq = (a) => [...new Set(a)];

// The skills one registry row teaches (its `items`, every step).
export function labSkills(row) {
    const out = new Set();
    Object.values((row && row.items) || {}).forEach((it) => ((it && it.skills) || []).forEach((s) => { if (!isEs(s)) out.add(s); }));
    return out;
}
export const liveLabs = (registry) => (registry || []).filter((m) => live(m) && m.type === 'lab');

// Every skill a teacher can pick: in the catalog, not Spanish, taught by a live lab.
export function pickable(catalog, registry) {
    const sk = (catalog && catalog.skills) || {};
    const used = new Set();
    liveLabs(registry).forEach((m) => labSkills(m).forEach((s) => used.add(s)));
    return [...used].filter((id) => sk[id]);
}
export function groups(catalog, registry) {
    const can = new Set(pickable(catalog, registry));
    const placed = new Set();
    const out = GROUPS.map((g) => ({ name: g.name, ids: g.ids.filter((id) => can.has(id) && (placed.add(id), true)) })).filter((g) => g.ids.length);
    const rest = [...can].filter((id) => !placed.has(id));
    if (rest.length) out.push({ name: 'More skills', ids: rest });
    return out;
}

// Packs with live labs and no tagged skills yet, in the dashboard's pack order.
export function topics(registry, packs) {
    const labs = liveLabs(registry);
    return (packs || []).map((p) => {
        const mine = labs.filter((m) => m.pack === p.id);
        if (!mine.length || mine.some((m) => labSkills(m).size)) return null;
        return { id: p.id, name: TOPIC_NAMES[p.id] || p.name, pack: p.name, lab: mine[0].id };
    }).filter(Boolean);
}

export const hasFocus = (f) => !!(f && (((f.skills || []).length) || ((f.packs || []).length) || f.notSure));

// The focus as it may be saved: at most 3 catalog skills a lab teaches, packs that exist in the
// registry, "not sure" only on its own. Anything else is dropped (the client's validation).
export function clean(f, catalog, registry) {
    const can = new Set(pickable(catalog, registry));
    const packIds = new Set((registry || []).filter(live).map((m) => m.pack).filter(Boolean));
    const skills = uniq(((f && f.skills) || []).filter((id) => typeof id === 'string' && can.has(id))).slice(0, MAX);
    const packs = uniq(((f && f.packs) || []).filter((id) => typeof id === 'string' && packIds.has(id)));
    return { skills, packs, notSure: !skills.length && !packs.length && !!(f && f.notSure) };
}

// The class type, as it may be saved on the teacher's profile.
export function cleanTeaching(t) {
    const subject = SUBJECTS.includes(t && t.subject) ? t.subject : '';
    const grades = GRADES.filter((g) => ((t && t.grades) || []).includes(g));
    const gap = String((t && t.gap) || '').replace(/\s+/g, ' ').trim().slice(0, GAP_MAX);
    return { subject, grades, gap };
}

// Which Labs to suggest, best first: ranked by how many picked skills each teaches, ties by
// pack order and then registry order; then each picked topic's first Lab; "not sure" (or no
// match) is Social Intelligence. Each: { id, hit: [skillId…] } | { id, topic } | { id, popular }.
export function suggest(f, { catalog, registry, packs } = {}) {
    const out = [];
    const skills = (f && f.skills) || [];
    const reg = registry || [];
    const packAt = (id) => { const k = (packs || []).findIndex((p) => p.id === id); return k < 0 ? 99 : k; };
    if (skills.length) {
        liveLabs(reg).forEach((m) => {
            const teaches = labSkills(m);
            const hit = skills.filter((s) => teaches.has(s));
            if (hit.length) out.push({ id: m.id, hit, order: [packAt(m.pack), reg.indexOf(m)] });
        });
        out.sort((a, b) => b.hit.length - a.hit.length || a.order[0] - b.order[0] || a.order[1] - b.order[1]);
        out.forEach((x) => delete x.order);
    }
    const tps = topics(reg, packs);
    // A pack picked as a topic before its labs were tagged (AI Decisions, until AA-142) still
    // suggests its first live Lab.
    const topicOf = (pid) => tps.find((x) => x.id === pid) || (() => {
        const first = liveLabs(reg).find((m) => m.pack === pid);
        const p = (packs || []).find((x) => x.id === pid);
        return first ? { id: pid, name: TOPIC_NAMES[pid] || (p && p.name) || pid, pack: p ? p.name : pid, lab: first.id } : null;
    })();
    ((f && f.packs) || []).forEach((pid) => { const t = topicOf(pid); if (t && !out.some((x) => x.id === t.lab)) out.push({ id: t.lab, topic: t }); });
    if (!out.length && f && (f.notSure || skills.length)) out.push({ id: POPULAR, popular: true });
    return out;
}
// The words on the first suggestion's tag: Best match, Start here (a tie), Most teachers start here.
export function lead(list) {
    const a = list && list[0];
    if (!a) return '';
    if (a.popular) return 'Most teachers start here';
    const b = list[1];
    return b && a.hit && b.hit && a.hit.length === b.hit.length ? 'Start here' : 'Best match';
}

// The pills: skill names (student wording for students) and topic names for packs.
export function pills(f, { catalog, registry, packs, student = false } = {}) {
    const sk = (catalog && catalog.skills) || {};
    const tps = topics(registry, packs);
    const out = ((f && f.skills) || []).filter((id) => sk[id]).map((id) => ({ id, name: student ? (sk[id].studentName || sk[id].name) : sk[id].name, canDo: sk[id].canDo || '' }));
    ((f && f.packs) || []).forEach((pid) => {
        const t = tps.find((x) => x.id === pid);
        const p = (packs || []).find((x) => x.id === pid);
        out.push({ id: pid, name: t ? t.name : (TOPIC_NAMES[pid] || (p && p.name) || pid), canDo: '' });
    });
    return out;
}

// Next step card, step 3 (nextstep-core.js): which Lab teaches the focus best.
export function bestLab(f, ctx) { const s = suggest(f, ctx)[0]; return s ? s.id : ''; }

/* THE COMMS FALLBACK (one templated ask, teachers only). Shown only when all are true:
     a signed-in teacher with a class she can change; the class has no focus;
     the Next step card isn't already asking (it's hidden, she pressed "Not now" on the sheet,
       or she has assigned something);
     not stopped (two "Not now"s stop it until she assigns a module she hadn't before);
     the weekly cap shared with the check-in (mission-control/checkin.js askAllowed).
   in: { teacher, readOnly, code, className, focus, nsHidden, assigned: [ids], asks, allowed } */
export function commsAsk({ teacher, readOnly, code, className, focus, nsHidden, assigned = [], asks = {}, allowed = true }) {
    if (!teacher || readOnly || !code || hasFocus(focus)) return null;
    const later = Number(asks.focusLater) || 0;
    if (!(nsHidden || later > 0 || assigned.length)) return null;
    if (stopped(asks, assigned)) return null;
    if (!allowed) return null;
    return { id: `focus-ask-${code}`, title: `What is ${className || 'your class'} working on this term?`,
        body: 'Pick 1\u20133 skills in about a minute. Their Home shows them first, and we\u2019ll suggest the lesson that teaches them.' };
}
// Two "Not now"s stop the ask until a module that wasn't assigned at the second one is.
export function stopped(asks = {}, assigned = []) {
    if ((Number(asks.focusLater) || 0) < 2) return false;
    const had = new Set(asks.focusStopIds || []);
    return !assigned.some((id) => !had.has(id));
}
// What "Not now" on the sheet stores (classrooms/{code}.asks).
export function laterPatch(asks = {}, assigned = []) {
    const had = Number(asks.focusLater) || 0;
    // Stopped, then a new module assigned: the count starts again from one.
    const n = had >= 2 && !stopped(asks, assigned) ? 1 : had + 1;
    return n >= 2 ? { focusLater: 2, focusStopIds: [...assigned] } : { focusLater: n };
}
