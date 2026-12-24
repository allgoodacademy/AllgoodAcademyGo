// THE MY SKILLS BAR, THE RULES (AA-206, IC1): public/dashboard/my-skills-core.js and the additions
// to skill-badges-core.js it stands on. No browser: the walk is tests/my-skills-bar-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { badgeStates, answeredSet, modulesBySkill, earnableSkills, countable, badgeable, skipsBadges, NO_BADGE, NEED } from '../public/js/skill-badges-core.js';
import { nextForSkill } from '../public/mission-control/derive.js';
import { META } from '../public/js/event-meta.js';
import { chart, boxes, insight, finishesAll, goalOrder, picks, readGoal, missedSince, lessonsFor, studentFacts, goalable, AREA_ORDER, BOXES_MAX, PICKS } from '../public/dashboard/my-skills-core.js';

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
    assert.deepEqual(c.areas.map((a) => a.area.id), AREA_ORDER, 'every area has a row, in the design\'s order');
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

test('the closed bar draws at most nine boxes and keeps some of each kind', () => {
    assert.deepEqual(boxes(4, 3), { full: 4, half: 3 });
    for (const [e, n] of [[12, 5], [30, 1], [9, 9], [2, 20], [0, 12]]) {
        const b = boxes(e, n);
        assert.ok(b.full + b.half <= BOXES_MAX, `${e}, ${n}`);
        assert.ok(b.half >= 1 && (e === 0 || b.full >= 1), `${e}, ${n}: ${JSON.stringify(b)}`);
    }
});

test('the one sentence is true: the last part only when one lesson can finish them all', () => {
    const near = tryAt('privacy-security', SCAM, true);
    const all = world(near);
    const c = chart(all);
    assert.ok(c.near.some((b) => b.id === SCAM));
    const fin = finishesAll(c.near, all);
    assert.equal(fin && fin.id, 'ddc');
    assert.match(insight(c, 'Digital Decisions Challenge'), /^Your first one is one lesson away\. Digital Decisions Challenge could finish it\.$|^\d+ are one lesson away\. Digital Decisions Challenge could finish (both|all \d+)\.$/);
    // A skill the Challenge does not check breaks "all of them".
    const other = [...earnableSkills(registry, catalog)].find((id) => !keysOf('ddc', id).length);
    const mod = registry.find((m) => m.items && !m.retired && !skipsBadges(m) && !m.skillRole && keysOf(m.id, other).length);
    const two = world([...near, ...tryAt(mod.id, other, true)]);
    const f2 = finishesAll(chart(two).near, two);
    if (f2) assert.ok(chart(two).near.every((b) => keysOf(f2.id, b.id).length), 'whatever it names checks every one');
    assert.doesNotMatch(insight({ earned: [1], near: [1, 2] }, ''), /could finish/);
    assert.equal(insight({ earned: [1, 2, 3, 4], near: [1, 2, 3] }, 'X'), 'You can say 4 things now. 3 more are one lesson away. X could finish all 3.');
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
    assert.equal(lessonsFor(b, all, {}, nextFor).filter((l) => !l.done).length, 0);
});

test('a line\'s two lessons are different ones, and Start goes where My badges would send them', () => {
    const all = world(tryAt('privacy-security', SCAM, true));
    const b = all.states.find((x) => x.id === SCAM);
    const two = lessonsFor(b, all, {}, nextFor);
    assert.deepEqual(two.map((l) => [l.module, l.done]), [['privacy-security', true], [nextFor(b, all).module, false]]);
    const none = world();
    const fresh = lessonsFor(none.states.find((x) => x.id === SCAM), none, {}, nextFor);
    assert.equal(new Set(fresh.map((l) => l.module)).size, NEED);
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
    for (const k of ['skill', 'from', 'source', 'moduleId']) assert.ok(k in META || (META.keys && META.keys.includes(k)) || JSON.stringify(META).includes(`"${k}"`), k);
    const bar = read('public/dashboard/my-skills.js');
    const core = read('public/dashboard/my-skills-core.js');
    for (const src of [bar, core]) assert.doesNotMatch(src.replace(/^\s*(\/\/|\*|\/\*).*$/gm, ''), /master(ed|y)|\bper ?cent\b|\brank(ed|ing)\b|<input|<textarea|contenteditable/i);
    assert.match(read('public/js/auth-core.js'), /async function setSkillGoal\(skill\)[\s\S]{0,200}activityAllowed\(user\)/, 'the one save path asks about activity tracking first');
    assert.match(read('firestore.rules'), /function skillGoalOk\(before\)/);
    const dict = read('docs/data-dictionary.md');
    for (const e of ['goal_set', 'goal_start', 'goal_earned', 'goal_cleared', 'skills_bar_show', 'skills_bar_open']) { assert.ok(bar.includes(`'${e}'`), e); assert.ok(dict.includes(`\`${e}\``), `${e} is in the data dictionary`); }
});
