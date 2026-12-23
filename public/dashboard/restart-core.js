// START A NEW SEMESTER: THE RULES (AA-185, RK1, approved by William 2026-12-23).
// No DOM, no Firestore: /dashboard/nextstep.js draws the card (in the Next step card's place, last
// in line, so only one card ever shows), /dashboard/restart.js draws the three-step sheet and
// /mission-control/teacher.js reads and writes. tests/restart-kit.test.mjs runs this file.
//
// What is stored: users/{uid}.restartKit = { window, choice: 'keep' | 'done', at } on the teacher's
// own profile, so "Keep my class" (or a finished restart) hides the card for that window on every
// device she signs in on. Nothing about a student.
import { suggest, SUBJECTS } from './focus-core.js';

// THE WINDOWS: the only place the dates live. Month and day, first and last day included, in the
// teacher's own time zone, every year.
export const WINDOWS = [
    { id: 'january', from: [1, 4], to: [2, 12] },
    { id: 'fall', from: [8, 1], to: [9, 30] },
];

// The window `now` is in: { id: '2027-january', start (ms), end (ms, exclusive) } or null.
export function windowAt(now = Date.now(), windows = WINDOWS) {
    const y = new Date(now).getFullYear();
    for (const w of windows) {
        const start = new Date(y, w.from[0] - 1, w.from[1]).getTime();
        const end = new Date(y, w.to[0] - 1, w.to[1] + 1).getTime();
        if (now >= start && now < end) return { id: `${y}-${w.id}`, start, end };
    }
    return null;
}

// Does the card show? in: { t: { students (count), createdAt (ms; 0 = a class from before we kept
// the date), readOnly, pro, classes (count) }, record: users/{uid}.restartKit, asStudent, busy
// (another card is up, or not known yet), now }. out: null or { window }.
// A free teacher left with several classes (her Pro ended) can't be given another, so no card.
export function restartCard({ t, record, asStudent, busy, now = Date.now() } = {}) {
    if (!t || asStudent || busy || t.readOnly || !(t.students > 0)) return null;
    const w = windowAt(now);
    if (!w || (t.createdAt || 0) >= w.start) return null;
    if (record && record.window === w.id) return null;
    return canStart(t) ? { window: w.id } : null;
}
// Pro makes another class; Free replaces her one class.
export const canStart = (t) => !!t && !t.readOnly && (!!t.pro || (t.classes || 0) <= 1);

// STEP 3: three first lessons. The Dig, Start It, Plan It, Finish It, and the one that fits: her
// focus skills through focus-core.js suggest() (the focus sheet's own picker), else her class type
// turned into skills that same picker knows, else where most teachers start.
export const FIRST = ['the-dig', 'start-it'];
export const SUBJECT_FOCUS = {
    'Advisory / SEL': { skills: ['sel.social.right-room', 'sel.self.pause-reply'] },
    Counselor: { skills: ['sel.social.right-room', 'sel.self.pause-reply'] },
    'Tech / Digital literacy': { skills: ['dc.safety.spot-scam', 'dc.security.passwords'] },
    ELA: { skills: ['dc.info.check-source', 'dc.ethics.credit-creators'] },
    'Library / Media': { skills: ['dc.info.check-source', 'dc.ethics.credit-creators'] },
    'Social studies': { skills: ['dc.info.check-source', 'dc.info.check-accuracy'] },
    Science: { skills: ['dc.info.check-accuracy'] },
    Math: { packs: ['real-world-ready'] },
    Spanish: { id: 'el-viaje' },
};
export function firstLessons({ focus, teaching, catalog, registry = [], packs = [] } = {}) {
    const live = (id) => registry.some((m) => m.id === id && !m.retired && !m.hidden);
    const ctx = { catalog, registry, packs };
    const subject = teaching && SUBJECTS.includes(teaching.subject) ? teaching.subject : '';
    const out = FIRST.filter(live).map((id) => ({ id, why: id }));
    const add = (id, why) => { if (id && live(id) && !out.some((x) => x.id === id)) { out.push({ id, why }); return true; } return false; };
    const has = focus && ((focus.skills || []).length || (focus.packs || []).length);
    const best = (f) => (suggest(f, ctx).find((x) => !x.popular) || {}).id;
    if (has && add(best(focus), 'focus')) return out;
    const m = SUBJECT_FOCUS[subject];
    if (m && add(m.id || best(m), 'subject')) return out;
    add((suggest({ notSure: true }, ctx)[0] || {}).id, 'popular');
    return out;
}

// The new class's name to start from. Free: the old name, since the old class goes. Pro: the old
// class stays, so the term is added ("Period 3 · Spring 2027"), replacing an earlier term.
export const NAME_MAX = 60;
export function freshName(name, pro, now = Date.now()) {
    const old = String(name || '').trim();
    if (!pro) return old.slice(0, NAME_MAX);
    const d = new Date(now);
    // From December on, the class she is making is the spring's; from July, the fall's.
    const [term, y] = d.getMonth() === 11 ? ['Spring', d.getFullYear() + 1] : d.getMonth() >= 6 ? ['Fall', d.getFullYear()] : ['Spring', d.getFullYear()];
    const end = ` \u00b7 ${term} ${y}`;
    const root = old.replace(/\s*\u00b7\s*(Spring|Fall) \d{4}$/, '');
    return root ? root.slice(0, NAME_MAX - end.length).trimEnd() + end : end.slice(3);
}
