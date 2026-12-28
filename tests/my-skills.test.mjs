// THE MY SKILLS BAR, THE RULES (AA-206, IC1): public/dashboard/my-skills-core.js and the additions
// to skill-badges-core.js it stands on. No browser: the walk is tests/my-skills-bar-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { badgeStates, answeredSet, modulesBySkill, earnableSkills, countable, badgeable, skipsBadges, NO_BADGE, NEED, secondChance } from '../public/js/skill-badges-core.js';
import { nextForSkill } from '../public/mission-control/derive.js';
import { META } from '../public/js/event-meta.js';
import { reviewOf, chart, answer, growth, months, group, nextMark, viewsOn, openingView, finishesAll, goalOrder, picks, readGoal, missedSince, studentFacts, goalable, AREA_ORDER, VIEWS, DAY, PICKS } from '../public/dashboard/my-skills-core.js';
import { DRAW, markHTML, lineChart, areaHTML } from '../public/dashboard/my-skills-views.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('public/data/modules-registry.json')).modules;
const catalog = JSON.parse(read('public/data/skills.json')).skills;
const T = Date.UTC(2026, 11, 18, 15);
const keysOf = (mod, skill) => Object.entries(registry.find((m) => m.id === mod).items).filter(([, it]) => (it.skills || []).includes(skill)).map(([k]) => k);
const world = (firstTries = []) => ({ registry, catalog, firstTries, answered: answeredSet(firstTries), bySkill: modulesBySkill(registry), states: badgeStates({ firstTries, registry, catalog }) });
const tryAt = (module, skill, right, ms = T) => keysOf(module, skill).map((key) => ({ module, key, right, ms }));
// skill-badges.js nextFor(), without the browser.
const nextFor = (b, all, f = {}) => (b.state === 'earned' ? null : nextForSkill(b.id, { registry: all.registry, skills: all.catalog, assigned: f.assigned || [], startedPacks: f.startedPacks || [],
    answered: all.answered, skipModules: new Set(b.shownIn.map((s) => s.module)), allow: (row) => !skipsBadges(row) }));
// The areas a skill can be earned in today: Using a computer (AA-220) and Science (AA-292, AA-293) have no skill yet that two lessons check, so they wait.
const ROWS = AREA_ORDER.filter((id) => !['device', 'science'].includes(id));
const SCAM = 'dc.safety.spot-scam';

test('only skills two different badge-counting lessons check are counted, worked out from the registry', () => {
    const can = earnableSkills(registry, catalog);
    const by = modulesBySkill(registry);
    assert.ok(can.size > 0 && can.size < world().states.length, 'some badgeable skills have only one lesson');
    for (const id of can) { assert.ok(by.get(id).length >= NEED || by.get(id).size >= NEED, id); assert.ok(badgeable(id, catalog)); }
    for (const id of NO_BADGE) assert.equal(can.has(id), false);
    const c = chart(world());
    assert.equal(c.skills.length, can.size, 'the chart draws those and no others');
    assert.equal(c.areas.reduce((n, a) => n + a.total, 0), can.size);
    assert.deepEqual(c.areas.map((a) => a.area.id), ROWS, 'every area with something to earn has a row, in the design\'s order');
    assert.ok(c.areas.every((a) => a.total > 0), 'and never an empty one');
    assert.equal(countable(world().states, can).length, can.size, 'My badges counts the same');
});

test('a class-totals-only or hard-feelings skill is never a goal, stored or offered', () => {
    const all = world();
    const never = Object.keys(catalog).filter((id) => NO_BADGE.has(id) || catalog[id].classTotalsOnly);
    assert.ok(never.length);
    for (const id of never) { assert.equal(goalable(id, catalog), false, id); assert.equal(readGoal({ skill: id, at: T }, all), null); }
    const offered = goalOrder(all, { focus: never }).map((b) => b.id);
    assert.equal(offered.some((id) => never.includes(id)), false);
});

// ---- made-up students: the first n skills of the chart, each right in its first two lessons ----
const EARNABLE = ROWS.flatMap((id) => chart(world()).areas.find((a) => a.area.id === id).skills.map((b) => b.id));
const badge = (id, state, earnedAt = null) => ({ ...world().states.find((b) => b.id === id), state, have: state === 'earned' ? NEED : state === 'on-its-way' ? 1 : 0, earnedAt, shownIn: [] });
// A loadBadges() answer with these skills earned (on these dates) and these on their way.
function student(dates, way = 0) {
    const all = world();
    const got = new Map(dates.map((t, k) => [EARNABLE[k], badge(EARNABLE[k], 'earned', t)]));
    EARNABLE.slice(dates.length, dates.length + way).forEach((id) => got.set(id, badge(id, 'on-its-way')));
    return { ...all, states: all.states.map((b) => got.get(b.id) || b) };
}
const NOW = Date.UTC(2026, 11, 24, 18);
// Second chances (AA-208): signing out, right in the Lab (or missed there too), missed in the Challenge
// 20 days ago, then these answers [right, days ago], in the questions' order.
const OUT = 'dc.security.sign-out';
const QUESTIONS = JSON.parse(read('public/data/second-questions.json')).questions;
function again(answers, lab = true) {
    const firstTries = [...tryAt('privacy-security', OUT, lab, NOW - 30 * DAY), ...tryAt('ddc', OUT, false, NOW - 20 * DAY)];
    const secondTries = answers.map(([right, d], k) => ({ id: `security-sign-out-${k + 1}`, skill: OUT, lesson: lab ? 'ddc' : 'privacy-security', choice: 0, right, ms: NOW - d * DAY }));
    return { ...world(firstTries), secondTries, questions: QUESTIONS, states: badgeStates({ firstTries, secondTries, registry, catalog }) };
}
const ago = (d) => NOW - d * DAY;
const STUDENTS = {
    'nothing yet': student([]), 'one skill': student([ago(3)], 2), 'four skills': student([ago(34), ago(21), ago(13), ago(6)], 3),
    'twelve skills': student(Array.from({ length: 12 }, (_, k) => ago(200 - k * 15)), 1),
    'every skill': student(EARNABLE.map((_, k) => ago(400 - k * 7))),
    'two the same day': student([ago(9), ago(2), ago(2) + 60000]), 'only on its way': student([], 3),
    'a missing date': student([ago(20), null, NaN, ago(1)], 1),
    'one earned on a second chance': again([[true, 1]]), 'one lesson on a second chance': again([[true, 1]], false), 'missed twice, questions gone': again([[false, 3], [false, 1]]), 'a question waiting': again([[false, 0]]),
};
const model = (all, goal = null) => ({ all, c: chart(all), goal, finisher: '', seen: false, name: (id) => catalog[id].studentName, canDo: (id) => catalog[id].canDo, lesson: (r) => r.name, next: (b) => nextFor(b, all), can: () => true, again: (b) => secondChance(b, all, { now: NOW, tz: 'UTC' }), review: (q) => reviewOf(q, all), triedToday: () => false });
const UI = { ask: 'strongest', range: 'all', sel: 'safe', all: false, area: '', line: '' };
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('one source of numbers: Chart, Growth, Cards, the bar and My badges say the same totals', () => {
    for (const [who, all] of Object.entries(STUDENTS)) {
        const M = model(all);
        const bar = M.c.earned.length;
        const badges = countable(all.states, earnableSkills(all.registry, all.catalog));   // mybadges.js's own count
        const want = [badges.filter((b) => b.state === 'earned').length, badges.length];
        assert.deepEqual([bar, M.c.skills.length], want, `${who}: the bar and My badges`);
        const sums = (html, re) => [...html.matchAll(re)].reduce((n, m) => [n[0] + Number(m[1]), n[1] + Number(m[2])], [0, 0]);
        assert.deepEqual(sums(DRAW.chart(M, UI), /class="c">(\d+) of (\d+)</g), want, `${who}: Chart, as written`);
        assert.deepEqual(sums(DRAW.growth(M, UI), /class="c">(\d+) of (\d+)</g), want, `${who}: Growth's areas, as written`);
        assert.deepEqual(sums(DRAW.cards(M, UI), /class="num">(\d+) <small>of (\d+)</g), want, `${who}: Cards, as written`);
        assert.equal(DRAW.chart(M, UI).split('</ul>')[0].split('mk-sg e"').length - 1, want[0], `${who}: Chart's gold boxes`);
        assert.equal(Number(/data-n="earned"><b>(\d+)/.exec(DRAW.growth(M, UI))[1]), want[0], `${who}: Growth's number`);
        for (const range of ['all', 'weeks']) {
            const svg = lineChart(M, { ...UI, range }, 800);
            if (want[0]) assert.equal(Number(/data-last="(\d+)"/.exec(svg)[1]), want[0], `${who}: Growth's line, ${range}`);
        }
        const near = M.c.areas.reduce((n, a) => n + a.near, 0);
        assert.equal(near, M.c.near.length, `${who}: one lesson away`);
        for (const v of VIEWS) assert.doesNotMatch(text(DRAW[v](M, UI)) + text(markHTML(M.c)), /NaN|undefined|null|Invalid/, `${who}: ${v}`);
    }
});

test('Growth: ends at the earned count and never goes down; a missing date never breaks it', () => {
    for (const [who, all] of Object.entries(STUDENTS)) {
        const { earned } = chart(all);
        for (const range of ['all', 'weeks']) {
            const g = growth(earned, { now: NOW, range });
            const ns = [g.base, ...g.points.map((p) => p.n)];
            assert.equal(ns[ns.length - 1], earned.length, `${who}, ${range}: the last point`);
            for (let k = 1; k < ns.length; k += 1) { assert.equal(ns[k], ns[k - 1] + 1); if (k > 1) assert.ok(g.points[k - 1].t >= g.points[k - 2].t); }
            assert.ok(g.t0 < g.t1 && g.points.every((p) => p.t >= g.t0 && p.t <= g.t1), `${who}, ${range}: inside the chart`);
        }
    }
    assert.equal(growth(chart(STUDENTS['a missing date']).earned, { now: NOW }).base, 2, 'the two with no date are where the line starts');
    assert.equal(growth([badge(SCAM, 'earned', NOW + DAY)], { now: NOW }).points[0].t, NOW, 'a clock ahead of ours lands on today');
});

test('months: across a month, a year, and in the student\'s own time zone', () => {
    const at = (...iso) => iso.map((x) => badge(SCAM, 'earned', Date.parse(x)));
    const pick = (m) => [m.now, m.before, m.name, m.beforeName];
    assert.deepEqual(pick(months(at('2026-11-20T15:00Z', '2026-12-03T15:00Z', '2026-12-11T15:00Z', '2026-12-18T15:00Z'), { now: NOW, tz: 'UTC' })), [3, 1, 'December', 'November']);
    assert.deepEqual(pick(months(at('2026-12-31T20:00Z', '2027-01-01T20:00Z', '2026-01-05T20:00Z'), { now: Date.parse('2027-01-09T12:00Z'), tz: 'UTC' })), [1, 1, 'January', 'December'], 'a year change; last January is not this one');
    // 3 AM UTC on December 1 is still November 30 in Atlanta, and already December in Madrid.
    const edge = at('2026-12-01T03:00Z');
    assert.deepEqual(pick(months(edge, { now: NOW, tz: 'America/New_York' })).slice(0, 2), [0, 1]);
    assert.deepEqual(pick(months(edge, { now: NOW, tz: 'Europe/Madrid' })).slice(0, 2), [1, 0]);
    assert.deepEqual(pick(months([badge(SCAM, 'earned', null), badge(SCAM, 'earned', NaN)], { now: NOW, tz: 'UTC' })).slice(0, 2), [0, 0]);
});

test('Growth\'s medals never sit on each other: they become one with a count', () => {
    const same = lineChart(model(STUDENTS['two the same day']), UI, 800);
    assert.deepEqual([...same.matchAll(/data-count="(\d+)"/g)].map((m) => Number(m[1])), [1, 2]);
    for (const w of [260, 700, 1100]) {
        const html = lineChart(model(STUDENTS['every skill']), UI, w);
        const xs = [...html.matchAll(/left:(-?[\d.]+)px/g)].map((m) => Number(m[1]));
        for (let k = 1; k < xs.length; k += 1) assert.ok(xs[k] - xs[k - 1] >= 43.8, `${w}: ${xs[k - 1]}, ${xs[k]}`);
        assert.equal([...html.matchAll(/data-count="(\d+)"/g)].reduce((n, m) => n + Number(m[1]), 0), EARNABLE.length, `${w}: every skill is in one`);
    }
    assert.deepEqual(group([], () => 0, 44), []);
});

test('the next mark goes up by five, and ends at every skill there is', () => {
    const left = (e, t = 51) => { const m = nextMark(e, t); return [m.at, m.left, m.at - m.from]; };
    assert.deepEqual([left(0), left(4), left(5), left(49), left(50)], [[5, 5, 5], [5, 1, 5], [10, 5, 5], [50, 1, 5], [51, 1, 1]]);
    assert.equal(nextMark(51, 51).all, true);
    assert.match(text(markHTML(chart(STUDENTS['every skill']))), /^ ?Every skill earned\. ?$/);
    assert.match(text(markHTML(chart(STUDENTS['four skills']))), /1 more to reach 5 skills/);
});

test('the chart\'s answers are worked out: the lead area, the rows it names, ties in AREA_ORDER', () => {
    const c4 = chart(STUDENTS['four skills']);
    const s = answer(c4, 'strongest');
    const best = Math.max(...c4.areas.map((a) => a.done));
    assert.ok(s.hi.length && s.hi.every((id) => c4.areas.find((a) => a.area.id === id).done === best));
    assert.ok(s.lead.startsWith(c4.areas.find((a) => a.area.id === s.hi[0]).area.name));
    const near = answer(c4, 'closest', 'Digital Decisions Challenge');
    assert.equal(`${near.lead} ${near.rest}`, `${c4.near.length} skills are one lesson away. Digital Decisions Challenge covers ${c4.near.length === 2 ? 'both' : `all ${c4.near.length}`}.`);
    assert.deepEqual(near.hi.slice().sort(), [...new Set(c4.near.map((b) => b.area))].sort());
    const room = answer(c4, 'room');
    const most = Math.max(...c4.areas.map((a) => a.total - a.done));
    assert.ok(room.rest.includes(`${most} skills`) && room.hi.every((id) => { const a = c4.areas.find((x) => x.area.id === id); return a.total - a.done === most; }));
    for (const id of ['strongest', 'closest']) {
        const none = answer(chart(STUDENTS['nothing yet']), id);
        assert.equal(`${none.lead} ${none.rest}`, 'Nothing to compare yet. Earn your first skill and this chart starts answering.');
        assert.deepEqual([none.hi, none.order.map((a) => a.area.id)], [[], ROWS]);
    }
    assert.equal(answer(chart(STUDENTS['every skill']), 'room').lead, 'You\'ve earned every skill.');
    // The Challenge is named only when it checks every one of them.
    const all = world(tryAt('privacy-security', SCAM, true));
    assert.equal(finishesAll(chart(all).near, all).id, 'ddc');
});

test('a view that is off, or a saved choice we do not know, opens one that is on', () => {
    assert.deepEqual([viewsOn(undefined), viewsOn([]), viewsOn(['cards', 'nope']), viewsOn(['cards', 'chart'])], [VIEWS, ['chart'], ['cards'], ['chart', 'cards']]);
    assert.deepEqual([openingView(null, VIEWS), openingView('<b>', VIEWS), openingView('growth', VIEWS), openingView('chart', ['growth', 'cards'])], ['chart', 'chart', 'growth', 'growth']);
    assert.match(read('public/js/site-config.js'), /SKILL_VIEWS = \['chart', 'growth', 'cards'\]/);
});

test('goals are offered: the class\'s focus, then on its way, then a mix of areas; three at a time', () => {
    const all = world(tryAt('privacy-security', SCAM, true));
    const order = goalOrder(all, { focus: ['sel.self.pause-reply'] });
    assert.equal(order[0].id, 'sel.self.pause-reply');
    assert.equal(order[1].state, 'on-its-way');
    const fresh = goalOrder(world());
    assert.equal(new Set(fresh.slice(0, 8).map((b) => b.area)).size, 8, 'the first eight are eight areas');
    assert.equal(picks(order, 0).length, PICKS);
    assert.equal(picks(order, 1).some((b) => picks(order, 0).includes(b)), false, '"Show me 3 others" shows others');
    assert.equal(goalOrder(all, {}, SCAM).some((b) => b.id === SCAM), false, 'never the goal they already have');
});

test('a skill no unanswered lesson can finish is not offered, and says nothing about a lesson that is not there', () => {
    // Every lesson that checks it was answered, all wrong the first time.
    const mods = registry.filter((m) => m.items && !m.retired && !skipsBadges(m) && keysOf(m.id, SCAM).length).map((m) => m.id);
    const all = world(mods.flatMap((m) => tryAt(m, SCAM, false)));
    assert.equal(goalOrder(all).some((b) => b.id === SCAM), false);
    const b = all.states.find((x) => x.id === SCAM);
    assert.equal(nextFor(b, all), null);
    assert.match(areaHTML({ ...model(all), can: () => false }, { ...UI, area: b.area, line: SCAM }), /No other lesson checks this one yet\./);
});

test('missed since the goal was picked: the newest first try decides, older ones do not', () => {
    const goal = (all, at) => readGoal({ skill: SCAM, at }, all);
    const missed = world(tryAt('privacy-security', SCAM, false, T + 1000));
    assert.equal(missedSince(goal(missed, T), missed), true);
    assert.equal(missedSince(goal(missed, T + 5000), missed), false, 'answered before the goal was picked');
    const then = world([...tryAt('privacy-security', SCAM, false, T + 1000), ...tryAt('ddc', SCAM, true, T + 2000)]);
    assert.equal(missedSince(goal(then, T), then), false);
    assert.equal(readGoal({ skill: 'no.such-skill', at: T }, missed), null, 'a retired skill is no goal');
    assert.equal(readGoal('typed words', missed), null);
});

test('studentFacts reads one class, several, or none', () => {
    const d = { classes: [{ items: [{ id: 'a' }], focus: { skills: [SCAM] } }, { items: [{ id: 'a' }, { id: 'b' }] }], status: new Map([['privacy-security', {}]]), registry };
    const f = studentFacts(d);
    assert.deepEqual([f.inClass, f.assigned, f.focus, f.opened], [true, ['a', 'b'], [SCAM], ['privacy-security']]);
    assert.equal(studentFacts({ classes: [], registry }).inClass, false);
});

test('the wiring: allowed event keys, one save path, words a student may read', () => {
    for (const k of ['view', 'skill', 'from', 'source', 'moduleId']) assert.ok(k in META || (META.keys && META.keys.includes(k)) || JSON.stringify(META).includes(`"${k}"`), k);
    const bar = read('public/dashboard/my-skills.js');
    const core = read('public/dashboard/my-skills-core.js');
    const views = read('public/dashboard/my-skills-views.js');
    for (const src of [bar, core, views]) assert.doesNotMatch(src.replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''), /master(ed|y)|\bper ?cent\b|\brank(ed|ing)\b|<input|<textarea|contenteditable/i);
    assert.match(read('public/js/auth-core.js'), /async function setSkillGoal\(skill\)[\s\S]{0,200}activityAllowed\(user\)/, 'the one save path asks about activity tracking first');
    assert.match(read('firestore.rules'), /function skillGoalOk\(before\)/);
    const dict = read('docs/data-dictionary.md');
    for (const e of ['goal_set', 'goal_start', 'goal_earned', 'goal_cleared', 'skills_bar_show', 'skills_bar_open', 'skills_view']) { assert.ok(bar.includes(`'${e}'`), e); assert.ok(dict.includes(`\`${e}\``), `${e} is in the data dictionary`); }
    assert.doesNotMatch(read('public/dashboard/my-skills.css').replace(/\/\*[\s\S]*?\*\//g, ''), /dashed|dotted/, 'no dashed boxes');
    assert.doesNotMatch(views.replace(/^\s*\/\/.*$/gm, ''), /dasharray|sb-dash/);
    assert.doesNotMatch(bar.replace(/^\s*(\/\/).*$|\/\/ .*$/gm, ''), /[Mm]y goal|your goal|Set a goal|a goal /, 'students read "mission"');
});
