// THE MY SKILLS BAR, THE RULES (AA-206, IC1, design "I Can panel v1.2", the slim bar, approved by
// William 2026-12-24). Pure: no DOM, no Firebase, so tests/my-skills.test.mjs imports this file.
// The bar and its panel are /dashboard/my-skills.js.
//
// NO SECOND WAY TO COUNT. Every number here comes from loadBadges() (/js/skill-badges.js), the read
// My badges and the lesson tiles use, and "where next" is nextFor() (derive.js nextForSkill()),
// passed in as `nextFor`. This file only sorts, groups and words what those say.
//
// WHICH SKILLS: earnableSkills() (two lessons that count for badges check them, worked out from
// the registry), plus any the student already earned. A hard-feelings skill is never one of them.
import { NEED, AREAS, areaOf, NO_BADGE, badgeable, earnableSkills, countable, openModules, canStillEarn, itemSkills } from '../js/skill-badges-core.js';

export const BOXES_MAX = 9;                  // small boxes on the closed bar
export const PICKS = 3;                      // goals offered at a time
// The chart's rows, in the design's order (AREAS is the badges' own order).
export const AREA_ORDER = ['safe', 'people', 'ai', 'info', 'name', 'self', 'es', 'money'];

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

const RANK = { 'on-its-way': 0, 'not-yet': 1, earned: 2 };

/* The whole chart: { skills, earned, near, areas }.
     skills   every skill that counts (badgeStates entries), earned first
     near     on its way, with a lesson left that can finish it ("one lesson away")
     areas    [{ area, skills (closest to finished first), done, total }], in AREA_ORDER */
export function chart(all) {
    const skills = countable(all.states, earnableSkills(all.registry, all.catalog));
    const earned = skills.filter((b) => b.state === 'earned');
    const near = skills.filter((b) => b.state === 'on-its-way' && canStillEarn(b, all.registry, all.answered));
    const areas = AREA_ORDER.map((id) => AREAS.find((a) => a.id === id)).concat(AREAS.filter((a) => !AREA_ORDER.includes(a.id))).map((area) => {
        const mine = skills.filter((b) => b.area === area.id).sort((a, b) => RANK[a.state] - RANK[b.state]);
        return { area, skills: mine, done: mine.filter((b) => b.state === 'earned').length, total: mine.length };
    });
    return { skills, earned, near, areas };
}

/* The closed bar's boxes: earned, then one lesson away, at most BOXES_MAX and never hiding every
   box of a kind the words beside it name. */
export function boxes(nEarned, nNear) {
    if (nEarned + nNear <= BOXES_MAX) return { full: nEarned, half: nNear };
    const half = Math.min(nNear, Math.max(3, BOXES_MAX - nEarned));
    return { full: BOXES_MAX - half, half };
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

/* "You can say 4 things now. 3 more are one lesson away. X could finish all 3." */
export function insight({ earned, near }, finisher = '') {
    if (!earned.length && !near.length) return 'Every box is one skill. Tap a row to see what you could learn to say.';
    const e = earned.length;
    const n = near.length;
    const out = [];
    if (e) out.push(`You can say ${e} ${e === 1 ? 'thing' : 'things'} now.`);
    if (n) out.push(e ? `${n} more ${n === 1 ? 'is' : 'are'} one lesson away.` : `${n === 1 ? 'Your first one is' : `${n} are`} one lesson away.`);
    if (n && finisher) out.push(`${finisher} could finish ${n === 1 ? 'it' : n === 2 ? 'both' : `all ${n}`}.`);
    return out.join(' ');
}

/* The two lessons behind one line: where it was shown, then where to go. [{ row, module, done }].
   Fewer than NEED when no other lesson can count. */
export function lessonsFor(b, all, f, nextFor) {
    const byId = (id) => all.registry.find((m) => m.id === id) || { id, name: id, url: '' };
    const out = b.shownIn.map((s) => ({ module: s.module, row: byId(s.module), done: true }));
    let at = { ...b, state: 'not-yet' };
    while (b.state !== 'earned' && out.length < NEED) {
        const n = nextFor(at, all, f);
        if (!n) break;
        out.push({ module: n.module, row: n.row, done: false });
        at = { ...at, shownIn: [...at.shownIn, { module: n.module }] };
    }
    return out;
}

/* May this skill be a goal at all (the hard-feelings skills never), and be offered as a new one? */
export const goalable = (id, catalog) => !NO_BADGE.has(id) && badgeable(id, catalog);
/* Every goal worth offering, best first: the class's focus skills, then on its way, then a mix of
   areas. Never one that is earned, or that no unanswered lesson could finish. */
export function goalOrder(all, f = {}, not = '') {
    const c = chart(all);
    const ok = c.skills.filter((b) => b.id !== not && goalable(b.id, all.catalog) && canStillEarn(b, all.registry, all.answered));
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
export { areaOf, canStillEarn, NEED };
