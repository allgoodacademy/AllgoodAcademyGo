// TRY IT AGAIN, THE RULES (AA-208, TA1): public/js/skill-badges-core.js secondChance(), canFinish() and
// what a second chance does to badgeStates(), what each view draws for it, and that no number a
// teacher sees moves. No browser: the walk is tests/my-skills-bar-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { badgeStates, answeredSet, modulesBySkill, secondChance, canFinish, secondTriesFrom, missedLessons, itemSkills, finishNews, firstTriesFromAttempts } from '../public/js/skill-badges-core.js';
import { chart, goalOrder, reviewOf } from '../public/dashboard/my-skills-core.js';
import { DRAW, areaHTML, tryHTML, NOT_YET } from '../public/dashboard/my-skills-views.js';
import { skillSplits } from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('public/data/modules-registry.json')).modules;
const catalog = JSON.parse(read('public/data/skills.json')).skills;
const questions = JSON.parse(read('public/data/second-questions.json')).questions;
const OUT = 'dc.security.sign-out', HINTS = 'dc.ai.hints-not-answers', PASS = 'dc.security.passwords';
const NY = 'America/New_York', HOUR = 36e5, DAY = 24 * HOUR;
const T = Date.parse('2026-12-10T15:00:00-05:00');
const keys = (mod, skill) => Object.entries(registry.find((m) => m.id === mod).items).filter(([, it]) => it.skills.includes(skill)).map(([k]) => k);
const ft = (module, skill, right, ms, n = 0) => ({ module, key: keys(module, skill)[n], right, ms });
const st = (id, lesson, right, ms, skill = OUT) => ({ id, skill, lesson, choice: 0, right, ms });
const world = (firstTries, secondTries = [], qs = questions) => ({ registry, catalog, firstTries, secondTries, questions: qs, answered: answeredSet(firstTries), bySkill: modulesBySkill(registry), states: badgeStates({ firstTries, secondTries, registry, catalog }) });
const of = (all, id = OUT) => all.states.find((b) => b.id === id);
const ask = (all, now, id = OUT, tz = NY) => { const c = secondChance(of(all, id), all, { now, tz }); return c && c.left ? [c.lesson, c.question.id, c.ready] : c; };

test('the approved questions are the approved questions: no word changed', () => {
    // sha256 of the file William approved Dec 24, 2026. A new or changed question needs his yes, then this line.
    assert.equal(createHash('sha256').update(read('public/data/second-questions.json').trimEnd()).digest('hex'), 'bbdc788284fca52353a1e055b6874f73b6fb766d02b797df1bc7db9083cc174e');
});

test('missed one lesson: not the same day, ready the next, and right fills that lesson', () => {
    const tries = [ft('privacy-security', OUT, true, T - 9 * DAY), ft('ddc', OUT, false, T)];
    const all = world(tries);
    assert.deepEqual(ask(all, T + HOUR), ['ddc', 'security-sign-out-1', false]);
    assert.deepEqual(ask(all, T + DAY), ['ddc', 'security-sign-out-1', true]);
    assert.equal(canFinish(of(all), all), true, 'one lesson away still, though no lesson is left');
    assert.ok(chart(all).near.some((b) => b.id === OUT));
    assert.ok(goalOrder(all).some((b) => b.id === OUT), 'and it can be the mission');
    const won = world(tries, [st('security-sign-out-1', 'ddc', true, T + DAY)]);
    const b = of(won);
    assert.deepEqual([b.state, b.have, b.earnedAt], ['earned', 2, T + DAY], 'dated the day of the second chance');
    assert.deepEqual(b.shownIn.map((s) => [s.module, s.second]), [['privacy-security', undefined], ['ddc', 'security-sign-out-1']]);
    assert.equal(ask(won, T + 5 * DAY), null, 'earned: nothing more is offered');
    assert.deepEqual(won.firstTries, tries); assert.deepEqual([...won.answered], [...all.answered], 'first tries are as they were');
    assert.deepEqual(finishNews(won.states, 'ddc', T).earned, [], 'not a finish screen\'s moment');
});

test('missed both: the one missed first is filled first, the other on another day', () => {
    const tries = [ft('ddc', OUT, false, T - 3 * DAY), ft('privacy-security', OUT, false, T)];
    assert.deepEqual(missedLessons(OUT, tries, itemSkills(registry)).map((l) => l.lesson), ['ddc', 'privacy-security']);
    assert.deepEqual(ask(world(tries), T + HOUR), ['ddc', 'security-sign-out-1', false], 'the newest miss is today');
    assert.deepEqual(ask(world(tries), T + DAY), ['ddc', 'security-sign-out-1', true]);
    const one = world(tries, [st('security-sign-out-1', 'ddc', true, T + DAY)]);
    assert.deepEqual([of(one).state, of(one).have], ['on-its-way', 1]);
    assert.deepEqual(ask(one, T + DAY + HOUR), ['privacy-security', 'security-sign-out-2', false], 'one question per skill per day');
    assert.deepEqual(ask(one, T + 2 * DAY), ['privacy-security', 'security-sign-out-2', true]);
    const two = world(tries, [...one.secondTries, st('security-sign-out-2', 'privacy-security', true, T + 2 * DAY)]);
    assert.deepEqual([of(two).state, of(two).earnedAt], ['earned', T + 2 * DAY]);
});

test('missed, then another item right in the same lesson: that lesson counts already, and is never added to', () => {
    assert.ok(keys('aic', HINTS).length > 1);
    const tries = [ft('aic', HINTS, false, T), ft('aic', HINTS, true, T + HOUR, 1)];
    assert.equal(ask(world(tries), T + 3 * DAY, HINTS), null);
    const forced = world(tries, [st('ai-hints-not-answers-1', 'aic', true, T + 2 * DAY, HINTS)]);
    assert.deepEqual([of(forced, HINTS).have, of(forced, HINTS).shownIn[0].second], [1, undefined]);
    // The other way round: a second chance first, the other item right later. Still one lesson, and never a later date.
    const later = world([ft('aic', HINTS, false, T), ft('aic', HINTS, true, T + 5 * DAY, 1)], [st('ai-hints-not-answers-1', 'aic', true, T + 2 * DAY, HINTS)]);
    assert.deepEqual([of(later, HINTS).have, of(later, HINTS).shownIn[0].ms], [1, T + 2 * DAY]);
});

test('a later day is a calendar day where the student is: midnight, a month, a year, a new time zone, clocks changing', () => {
    const at = (iso) => world([ft('ddc', OUT, false, Date.parse(iso))]);
    const ready = (miss, now, tz = NY) => ask(at(miss), Date.parse(now), OUT, tz)[2];
    assert.equal(ready('2026-12-10T23:58:00-05:00', '2026-12-10T23:59:59-05:00'), false);
    assert.equal(ready('2026-12-10T23:58:00-05:00', '2026-12-11T00:00:01-05:00'), true, 'two minutes later, the next day');
    assert.equal(ready('2026-12-10T00:01:00-05:00', '2026-12-10T23:59:00-05:00'), false, 'nearly 24 hours, the same day');
    assert.equal(ready('2026-11-30T20:00:00-05:00', '2026-12-01T07:00:00-05:00'), true, 'a month change');
    assert.equal(ready('2026-12-31T20:00:00-05:00', '2027-01-01T07:00:00-05:00'), true, 'a year change');
    assert.equal(ready('2026-12-10T20:00:00-05:00', '2026-12-10T21:00:00-05:00', 'UTC'), false, 'both are Dec 11 in UTC');
    assert.equal(ready('2026-12-10T20:00:00-05:00', '2026-12-10T22:00:00-05:00', 'America/Los_Angeles'), false, 'flew west: still the 10th there');
    assert.equal(ready('2026-12-10T20:00:00-05:00', '2026-12-10T22:00:00-05:00', 'Europe/Madrid'), false, 'flew east: both read as the 11th');
    assert.equal(ready('2026-10-31T23:30:00-04:00', '2026-11-01T00:30:00-04:00'), true, 'the night the clocks change');
    assert.equal(ready('2026-12-12T12:00:00-05:00', '2026-12-10T12:00:00-05:00'), false, 'a clock that is behind');
});

test('not yet: a different question, another day; then none left, and it is never offered again', () => {
    const tries = [ft('privacy-security', OUT, true, T - 9 * DAY), ft('ddc', OUT, false, T)];
    const one = world(tries, [st('security-sign-out-1', 'ddc', false, T + DAY)]);
    assert.deepEqual([of(one).state, of(one).have], ['on-its-way', 1], 'nothing is filled');
    assert.deepEqual(ask(one, T + DAY + HOUR), ['ddc', 'security-sign-out-2', false]);
    assert.deepEqual(ask(one, T + 2 * DAY), ['ddc', 'security-sign-out-2', true]);
    const none = world(tries, [...one.secondTries, st('security-sign-out-2', 'ddc', false, T + 2 * DAY)]);
    assert.deepEqual(ask(none, T + 30 * DAY), { left: 0 });
    assert.equal(canFinish(of(none), none), false);
    assert.equal(goalOrder(none).some((b) => b.id === OUT), false, 'another mission is offered instead');
});

test('nothing is offered: earned, no question about the skill, nothing missed, no questions, or second tries we could not read', () => {
    const missed = [ft('ddc', OUT, false, T)];
    assert.equal(ask(world([ft('privacy-security', PASS, true, T), ft('ddc', PASS, false, T)]), T + DAY, PASS), null, 'no question about it');
    assert.equal(ask(world([]), T + DAY), null);
    assert.equal(ask(world([ft('ddc', OUT, true, T)]), T + DAY), null, 'right, not missed');
    assert.equal(ask(world(missed, [], []), T + DAY), null, 'off, or the file did not load');
    assert.equal(ask({ ...world(missed), secondTries: null }, T + DAY), null);
    for (const [firstTries] of [[missed]]) assert.equal(of(world(firstTries, [st('security-sign-out-1', 'privacy-security', true, T + DAY)])).have, 0, 'never for a lesson that was not answered');
});

test('stored answers are read back, times in any shape, oldest first', () => {
    const got = secondTriesFrom([{ id: 'b', skill: OUT, lesson: 'ddc', choice: 2, right: true, at: { toMillis: () => T + 5 } }, { id: 'a', skill: OUT, lesson: 'ddc', choice: 1, right: false, at: T }, { id: 'c' }, null, { id: 'd', skill: OUT, lesson: 'ddc', choice: 0, right: 'yes', at: null }], T + 9);
    assert.deepEqual(got.map((t) => [t.id, t.choice, t.right, t.ms]), [['a', 1, false, T], ['b', 2, true, T + 5], ['d', 0, false, T + 9]]);
});

test('a teacher\'s numbers are the same before and after a second chance', () => {
    const row = registry.find((m) => m.id === 'ddc'), meta = MODULE_DATA.ddc;
    const student = (n, extra = {}) => ({ uid: `s${n}`, raw: { ...extra, row: {}, progress: {}, sessions: [], gameSessions: [], events: null, scores: [{ id: 'p', gameName: meta.gameNames[0] }],
        attempts: Object.keys(row.items).map((k) => ({ scoreId: 'p', gameName: meta.gameNames[0], scenarioIndex: Number(k) + (meta.indexBase || 0), score: (Number(k) + n) % 3 ? 3 : 1, choiceIndex: 0, labVersion: meta.labVersion, challengeVersion: 'dd-v3', timestamp: T + Number(k) })) } });
    const cls = [0, 1, 2, 3, 4, 5].map((n) => student(n));
    const after = [0, 1, 2, 3, 4, 5].map((n) => student(n, { secondTries: questions.map((q) => st(q.id, 'ddc', true, T + DAY, q.skill)) }));
    const split = (l) => skillSplits(MODULE_DATA, { ddc: row.items }, l);
    const a = split(cls);
    assert.ok(a.skills.find((k) => k.id === OUT), 'it is in the report');
    assert.deepEqual(JSON.parse(JSON.stringify(split(after))), JSON.parse(JSON.stringify(a)));
    assert.deepEqual(firstTriesFromAttempts(meta, after[0].raw.attempts), firstTriesFromAttempts(meta, cls[0].raw.attempts));
    // Second chances are read in one place in Mission Control: the goal's count in the student's panel.
    assert.doesNotMatch(read('public/mission-control/derive.js') + read('public/mission-control/results-file.js') + read('functions/rollups.js') + read('functions/weekly-report.js'), /second_?tries/i);
    assert.equal(read('public/mission-control/teacher.js').match(/raw\.secondTries/g).length, 2, 'goalHave() only');
});

test('the views: Try it again in the skill\'s own line, "opens tomorrow" on the day, and no word that grades', () => {
    const tries = [ft('ddc', OUT, false, T)];
    const draw = (all, now, line = '') => {
        const c = chart(all);
        return { all, c, goal: null, finisher: '', name: (id) => catalog[id].studentName, canDo: (id) => catalog[id].canDo, lesson: (r) => r.name, next: () => null, can: () => true,
            again: (b) => secondChance(b, all, { now, tz: NY }), review: (q) => reviewOf(q, all), triedToday: () => false, ui: { ask: 'strongest', range: 'all', sel: 'safe', all: false, area: 'safe', line } };
    };
    const next = draw(world(tries), T + DAY), today = draw(world(tries), T + HOUR, OUT);
    for (const f of [(M) => areaHTML(M, M.ui), (M) => DRAW.cards(M, M.ui)]) assert.match(f(next), /data-mk-try="dc\.security\.sign-out"[^>]*aria-label="Try it again: Sign out">Try it again</);
    assert.doesNotMatch(areaHTML(today, today.ui), /data-mk-try/);
    assert.match(areaHTML(today, today.ui), /Not there yet, and that's okay\. A new question opens tomorrow\.[\s\S]*href="\/jsh\/digital-decisions-lab\/privacy-security\/#case=6"/);
    for (const q of questions) {
        const r = reviewOf(q, { registry });
        const lab = registry.find((m) => m.id === q.lessons[0]);
        assert.ok(lab.type === 'lab' && r.href.startsWith(lab.url), q.id);
        assert.ok(read(`public${lab.url}index.html`).includes(`id="page-${r.href.split('=')[1]}"`), `${q.id}: the Case is there`);
        assert.match(read(`public${lab.url}index.html`), /LabEnd\.caseAsked\(/, `${lab.id} opens on the Case it is asked for`);
        q.choices.forEach((c, k) => {
            const done = { choice: k, right: c.score === 3 };
            const h = tryHTML(next, { q, done, b: { state: 'on-its-way' }, count: 1, left: 1 });
            assert.ok(done.right ? h.includes('That\'s the one.') : h.includes(NOT_YET));
            assert.equal(h.includes('Come back another day for a different question.'), !done.right);
            const ours = h.replace(/<p>[^<]*<\/p>|<div class="mk-op[\s\S]*?<\/div>/g, '');
            assert.doesNotMatch(ours, /\bwrong\b|\bclose\b|\bscore|master/i);
        });
    }
});
