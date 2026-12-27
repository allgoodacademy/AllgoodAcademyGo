// MATH QUESTIONS (AA-227): Insider > Ops > Feedback > Math questions. What students flagged, what most of them miss, and which
// Math with Jodi lessons are off. Pure: rows in, plain objects out (tests/math-with-jodi.test.mjs). The page does the reading,
// the escaping and the one write (config/math_lessons).
//
// An event's meta is whatever a browser sent (firestore.rules checks its shape, not its sense), so every id, version and seed is
// checked against public/data/math-with-jodi.json before it becomes a label or a link.

export const PAGE = '/jsh/math-with-jodi/';
export const REASONS = { answer: 'My answer should be right', words: 'The question is confusing', picture: 'The picture looks wrong', other: 'Something else is off' };
// Most missed: starting cut-offs, to be moved once there are enough answers to judge them by.
export const FEW = 10;
export const LOW = 40;

export function catalogue(data) {
    const levels = new Map(((data && data.levels) || []).map((l) => [l.n, l.topic]));   // what it teaches, not the page's farm name (AA-281)
    const lessons = new Map(((data && data.lessons) || []).map((l) => [l.id, l]));
    const skills = new Map(((data && data.skills) || []).map((s) => [s.id, s]));
    return { levels, lessons, skills };
}

// Which question an event is about, or null when it is not one of ours.
export function questionOf(meta, cat) {
    const m = meta || {}, item = String(m.item || ''), level = Number(m.level), seed = Number(m.seed);
    const part = /^([a-z]{2,20}):(\d)$/.exec(item);
    if (part) {
        const l = cat.lessons.get(part[1]);
        if (!l || Number(part[2]) < 1 || Number(part[2]) > l.parts) return null;
        return { key: item, item, lesson: l.id, label: l.name, sub: `Lesson, part ${part[2]} of ${l.parts}`, href: `${PAGE}#q=${item}` };
    }
    const s = cat.skills.get(item);
    if (!s || ![1, 2, 3].includes(level) || !Number.isInteger(seed) || seed < 0 || seed >= 1e9) return null;
    const l = cat.lessons.get(s.lesson);
    return { key: `${item}~${level}`, item, level, lesson: s.lesson, label: s.name, sub: `${l ? l.name : s.lesson} · version ${level} of 3`, href: `${PAGE}#q=${item}~${level}~${seed}` };
}
const answerOf = (a) => { const t = String(a == null ? '' : a).slice(0, 60); return /^(choice \d|\d by \d|[-−\d., /<]{1,60})$/.test(t) ? t.replace(/^choice/, 'Choice') : ''; };

// REPORTED: one row per question kind, the most different people first. The link opens the newest one sent.
export function reported(events, cat, { since = 0, ms = (e) => e.ms } = {}) {
    const by = new Map();
    for (const e of events || []) {
        const at = ms(e) || 0, q = questionOf(e.meta, cat);
        if (e.event !== 'sim_report' || !q || at < since) continue;
        const r = by.get(q.key) || { ...q, at: 0, count: 0, who: new Set(), reasons: {}, answer: '' };
        r.count += 1; if (e.uid) r.who.add(e.uid);
        const why = Object.hasOwn(REASONS, e.meta.reason) ? e.meta.reason : 'other'; r.reasons[why] = (r.reasons[why] || 0) + 1;
        if (at >= r.at) { r.at = at; r.href = q.href; r.answer = answerOf(e.meta.answer); }
        by.set(q.key, r);
    }
    return [...by.values()].map(({ who, ...r }) => ({ ...r, people: who.size, reasons: Object.entries(r.reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: REASONS[k], n })) }))
        .sort((a, b) => b.people - a.people || b.count - a.count || b.at - a.at);
}

// MOST MISSED: each student's earliest answer to each skill and version, FEW or more students, under LOW percent right, worst
// first. One student who practices a lot counts once. The sample link opens a question somebody missed.
export function mostMissed(events, cat, { since = 0, ms = (e) => e.ms, few = FEW, low = LOW } = {}) {
    const first = new Map();
    for (const e of events || []) {
        const at = ms(e) || 0, m = e.meta || {};
        if (e.event !== 'sim_check' || !e.uid || at < since || ![0, 1, true, false].includes(m.match)) continue;
        const q = questionOf(m, cat); if (!q || !q.level) continue;
        const k = `${q.key}|${e.uid}`, x = first.get(k);
        if (!x || at < x.at) first.set(k, { at, q, right: !!m.match });
    }
    const by = new Map();
    for (const { at, q, right } of first.values()) {
        const r = by.get(q.key) || { ...q, students: 0, right: 0, missedAt: -1 };
        r.students += 1; if (right) r.right += 1; else if (at > r.missedAt) { r.missedAt = at; r.href = q.href; }
        by.set(q.key, r);
    }
    return [...by.values()].map((r) => ({ ...r, rate: Math.round((r.right / r.students) * 100), exact: r.right / r.students }))
        .filter((r) => r.students >= few && r.exact * 100 < low).sort((a, b) => a.exact - b.exact || b.students - a.students);
}

// ON OR OFF: every lesson under its level. An id the page does not have is dropped, as the page itself drops it.
export function switches(offDoc, cat) {
    const off = new Set((offDoc && Array.isArray(offDoc.off) ? offDoc.off : []).filter((x) => cat.lessons.has(x)));
    return [...cat.levels].map(([n, name]) => { const lessons = [...cat.lessons.values()].filter((l) => l.level === n).map((l) => ({ id: l.id, name: l.name, topic: l.topic, on: !off.has(l.id) })); return { n, name, lessons, off: lessons.filter((l) => !l.on).length }; });
}
