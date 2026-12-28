// THE MY SKILLS BAR, THE RULES (AA-206, IC1; design "My skills panel v2.1", approved by William
// 2026-12-24). Pure: no DOM, no Firebase, so tests/my-skills.test.mjs imports this file. The bar and
// its panel are /dashboard/my-skills.js; what each view draws is /dashboard/my-skills-views.js.
//
// ONE SOURCE OF NUMBERS. Every number comes from the one loadBadges() answer (/js/skill-badges.js),
// the read My badges and the lesson tiles use, through chart() below: the closed bar, Chart, Growth
// and Cards all draw from what it returns. "Where next" is nextFor() (derive.js nextForSkill()).
// This file only sorts, groups and words what those say. No skill is ever compared with another
// student's.
//
// WHICH SKILLS: earnableSkills() (two lessons that count for badges check them, worked out from
// the registry), plus any the student already earned. A hard-feelings skill is never one of them.
import { NEED, AREAS, NO_BADGE, badgeable, earnableSkills, countable, openModules, canFinish, secondChance, itemSkills } from '../js/skill-badges-core.js';

export const PICKS = 3;                      // goals offered at a time
export const VIEWS = ['chart', 'growth', 'cards'];
export const MARK = 5;                       // the next mark is always this many skills on, at most
// The areas, in the design's order (AREAS is the badges' own order).
export const AREA_ORDER = ['safe', 'people', 'ai', 'info', 'name', 'self', 'es', 'money', 'science', 'device'];

/* What the dashboard (window.agDash) knows about this student: their teachers' assignments and
   focus skills, what they opened. nextFor() takes assigned and startedPacks. */
export function studentFacts(d) {
    const classes = (d.classes && d.classes.length) ? d.classes : (d.classInfo ? [d.classInfo] : []);
    const uniq = (a) => [...new Set(a.filter(Boolean))];
    const opened = d.status ? [...d.status.keys()] : [];
    const reg = new Map((d.registry || []).map((m) => [m.id, m]));
    return {
        inClass: classes.length > 0,
        assigned: uniq(classes.flatMap((c) => (c.items || []).map((it) => it.id))),
        focus: uniq(classes.flatMap((c) => (c.focus && c.focus.skills) || [])),
        opened,
        startedPacks: uniq(opened.map((id) => reg.get(id) && reg.get(id).pack)),
    };
}

const RANK = { earned: 0, 'on-its-way': 1, 'not-yet': 2 };

/* The whole chart: { skills, earned, near, areas }.
     skills   every skill that counts (badgeStates entries), earned first
     near     on its way, with a lesson or a second chance left that can finish it ("one lesson away")
     areas    [{ area, skills (earned, then on its way, then not yet), done, near, total }], in AREA_ORDER.
              An area with nothing to earn yet (one lesson so far, like Using a computer) has no row. */
export function chart(all) {
    const skills = countable(all.states, earnableSkills(all.registry, all.catalog));
    const earned = skills.filter((b) => b.state === 'earned');
    const near = skills.filter((b) => b.state === 'on-its-way' && canFinish(b, all));
    const areas = AREA_ORDER.map((id) => AREAS.find((a) => a.id === id)).concat(AREAS.filter((a) => !AREA_ORDER.includes(a.id))).map((area) => {
        const mine = skills.filter((b) => b.area === area.id).sort((a, b) => RANK[a.state] - RANK[b.state]);
        return { area, skills: mine, done: mine.filter((b) => b.state === 'earned').length, near: mine.filter((b) => near.includes(b)).length, total: mine.length };
    }).filter((a) => a.total);
    return { skills, earned, near, areas };
}

/* The one lesson that could finish every skill that is one lesson away, or null. The teacher's
   own assignment first, then registry order. */
export function finishesAll(near, all, f = {}) {
    if (!near.length) return null;
    const lists = near.map((b) => openModules(b, all.registry, all.answered));
    const both = lists[0].filter((m) => lists.every((l) => l.includes(m)));
    const id = both.find((m) => (f.assigned || []).includes(m)) || both[0];
    return all.registry.find((m) => m.id === id) || null;
}

/* THE NEXT MARK. Marks are 5 apart, and the last one is every skill there is.
     { at, left, from, all }   from: the mark before, so at - from dots are drawn
     all: there is nothing left to earn */
export function nextMark(earned, total) {
    if (earned >= total) return { at: total, left: 0, from: total, all: total > 0 };
    const from = Math.floor(earned / MARK) * MARK;
    const at = Math.min(from + MARK, total);
    return { at, left: at - earned, from, all: false };
}

/* THE CHART'S THREE QUESTIONS. Each sorts the areas (ties keep AREA_ORDER: the sort is stable) and
   answers in one sentence worked out from the numbers: { order, hi: [area ids], lead, rest }. */
export const QUESTIONS = [
    { id: 'strongest', words: 'Where am I strongest?', by: (a) => a.done },
    { id: 'closest', words: 'What\'s closest?', by: (a) => a.near },
    { id: 'room', words: 'Where\'s the most room to grow?', by: (a) => a.total - a.done },
];
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const many = (n) => `${n} ${n === 1 ? 'skill' : 'skills'}`;
export function answer(c, id, finisher = '') {
    const q = QUESTIONS.find((x) => x.id === id) || QUESTIONS[0];
    const order = [...c.areas].sort((x, y) => q.by(y) - q.by(x));
    const say = (lead, rest = '', hi = []) => ({ order, hi: hi.map((a) => a.area.id), lead, rest });
    const top = order.filter((a) => q.by(a) > 0 && q.by(a) === q.by(order[0]));
    const names = list(top.map((a) => a.area.name));
    const left = c.skills.length - c.earned.length;
    if (q.id === 'room') {
        if (!left) return say('You\'ve earned every skill.');
        const a = top[0];
        const n = q.by(a);
        const close = top.length === 1 && a.near ? ` You're one lesson from ${a.near === n ? (n === 1 ? 'it' : 'all of them') : `${a.near} of them`}.` : '';
        return say(`${names}.`, `${top.length > 1 ? `Each has ${many(n)}` : `It has ${many(n)}`} you haven't earned yet.${close}`, top);
    }
    if (q.id === 'closest' && c.near.length) {
        const n = c.near.length;
        return say(`${many(n)} ${n === 1 ? 'is' : 'are'} one lesson away.`, finisher ? `${finisher} covers ${n === 1 ? 'it' : n === 2 ? 'both' : `all ${n}`}.` : '', order.filter((a) => a.near));
    }
    if (!c.earned.length) return say('Nothing to compare yet.', 'Earn your first skill and this chart starts answering.');
    if (q.id === 'closest') return left ? say('Nothing is one lesson away right now.', 'Any new lesson can get you closer.') : say('You\'ve earned every skill.');
    return say(`${names}.`, top.length > 1 ? `You've earned ${many(top[0].done)} in each.` : `You've earned ${top[0].done} of its ${many(top[0].total)}.`, top);
}

/* GROWTH OVER TIME, from earnedAt alone (badgeStates). A skill with no usable date still counts: it
   is part of the line's starting height, so the last point is always the earned count.
     range   'all' since the first one, or 'weeks' the last 4 weeks
     tz      a time zone name; left out on the page, which means the student's own
   { t0, t1, base (earned before t0), points: [{ t, n, b }], total } */
export const DAY = 864e5;
export function growth(earned, { now = Date.now(), range = 'all' } = {}) {
    const good = (b) => Number.isFinite(b.earnedAt) && b.earnedAt > 0;
    const dated = earned.filter(good).map((b) => ({ b, t: Math.min(b.earnedAt, now) })).sort((x, y) => x.t - y.t);
    let t0 = now - 28 * DAY;
    if (range !== 'weeks' && dated.length) t0 = dated[0].t - Math.max(2 * DAY, (now - dated[0].t) * 0.15);
    const undated = earned.length - dated.length;
    const inside = dated.filter((d) => d.t >= t0);
    const base = undated + dated.length - inside.length;
    return { t0, t1: now, base, points: inside.map((d, k) => ({ ...d, n: base + k + 1 })), total: earned.length };
}
const monthKey = (t, tz) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Number(p.year) * 12 + Number(p.month) - 1;
};
/* Earned this month and last month: { now, before, name, beforeName }. */
export function months(earned, { now = Date.now(), tz } = {}) {
    const m = monthKey(now, tz);
    const keys = earned.filter((b) => Number.isFinite(b.earnedAt) && b.earnedAt > 0).map((b) => monthKey(b.earnedAt, tz));
    const name = (k) => new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(Math.floor(k / 12), k % 12, 15));
    return { now: keys.filter((k) => k === m).length, before: keys.filter((k) => k === m - 1).length, name: name(m), beforeName: name(m - 1) };
}
/* Medals that would sit on each other become one with a count. Each group is drawn at its newest
   point; walking back from there keeps every two groups at least `gap` apart. */
export function group(points, xOf, gap) {
    const out = [];
    for (const p of [...points].reverse()) {
        const g = out[0];
        if (g && g.x - xOf(p) < gap) g.points.unshift(p);
        else out.unshift({ x: xOf(p), n: p.n, points: [p] });
    }
    return out;
}

/* WHICH VIEWS ARE ON (site-config.js SKILL_VIEWS) and which one opens: the last one used on this
   device when it is still on, else Chart, else the first that is on. */
export function viewsOn(config) {
    const on = VIEWS.filter((v) => !Array.isArray(config) || config.includes(v));
    return on.length ? on : ['chart'];
}
export const openingView = (saved, on) => (on.includes(saved) ? saved : on.includes('chart') ? 'chart' : on[0]);

/* May this skill be a goal at all (the hard-feelings skills never), and be offered as a new one? */
export const goalable = (id, catalog) => !NO_BADGE.has(id) && badgeable(id, catalog);
/* Every goal worth offering, best first: the class's focus skills, then on its way, then a mix of
   areas. Never one that is earned, or that no unanswered lesson or question could finish. */
export function goalOrder(all, f = {}, not = '') {
    const c = chart(all);
    const ok = c.skills.filter((b) => b.id !== not && goalable(b.id, all.catalog) && canFinish(b, all));
    const has = new Map(ok.map((b) => [b.id, b]));
    const out = [];
    const add = (b) => { if (b && !out.includes(b)) out.push(b); };
    (f.focus || []).forEach((id) => add(has.get(id)));
    ok.filter((b) => b.state === 'on-its-way').forEach(add);
    const rows = c.areas.map((a) => ok.filter((b) => b.area === a.area.id && b.state === 'not-yet'));
    for (let k = 0; rows.some((r) => r[k]); k += 1) rows.forEach((r) => add(r[k]));
    return out;
}
export function picks(order, page = 0) {
    if (order.length <= PICKS) return order.slice();
    return Array.from({ length: PICKS }, (_, k) => order[(page * PICKS + k) % order.length]);
}

const ms = (v) => (v == null ? 0 : typeof v === 'number' ? v : typeof v.toMillis === 'function' ? v.toMillis() : typeof v.seconds === 'number' ? v.seconds * 1000 : 0);
/* A stored goal ({ skill, at }) as the page reads it, or null when it is not one we can show. */
export function readGoal(raw, all) {
    if (!raw || typeof raw.skill !== 'string' || !goalable(raw.skill, all.catalog)) return null;
    const b = all.states.find((x) => x.id === raw.skill);
    return b ? { skill: raw.skill, at: ms(raw.at) || Date.now(), b } : null;
}

/* Did the newest answer about this skill since the goal was picked miss on the first try? */
export function missedSince(goal, all) {
    if (goal.b.state === 'earned') return false;
    const items = itemSkills(all.registry);
    const tries = all.firstTries.filter((t) => t.ms >= goal.at && (items.get(`${t.module}|${t.key}`) || []).includes(goal.skill)).sort((a, b) => b.ms - a.ms);
    return tries.length > 0 && !tries[0].right;
}
/* "Review the lesson part": the Case that teaches a second question's skill, in the Lab among the
   lessons it is about. { row, href } or null. A returning student lands on that Case (lab-end.js). */
export function reviewOf(question, all) {
    const row = ((question && question.lessons) || []).map((id) => all.registry.find((m) => m.id === id)).find((m) => m && m.type === 'lab' && !m.hidden && !m.retired);
    const key = row && Object.keys(row.items || {}).find((k) => (row.items[k].skills || []).includes(question.skill));
    return key == null ? null : { row, href: `${row.url}#case=${Number(key) + 1}` };
}
export { canFinish, secondChance, NEED };
