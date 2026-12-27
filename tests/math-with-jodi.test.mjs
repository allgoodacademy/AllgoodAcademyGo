// MATH WITH JODI (AA-227), the parts that need no browser: the page's lists agree with the site's, every question can be opened
// again from its link, what Insider makes of the events, and a quick pass of the math checks. In npm test.
// The browser walks: tests/math-with-jodi-walk.test.mjs and tests/math-with-jodi-sweep.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { build, buildLive } from '../scripts/build-math-lessons.mjs';
import * as MQ from '../public/insider/math.js';

const { G, H, MODS, LEVELS } = createRequire(import.meta.url)('../scripts/lib/math-with-jodi.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), json = (p) => JSON.parse(read(p));
const cat = MQ.catalogue(json('public/data/math-with-jodi.json'));

test('10 levels, 73 lessons, 219 skills, and the site says the same', () => {
    assert.deepEqual([LEVELS.length, MODS.length, G.skills.length], [10, 73, 219]);
    const row = json('public/data/modules-registry.json').modules.find((m) => m.id === 'math-with-jodi');
    assert.equal(read('public/data/math-with-jodi.json'), build(), 'stale: npm run build:math-lessons');
    assert.ok(MODS.every((m) => /^[a-z]{2,20}$/.test(m.id)), 'firestore.rules holds the ids of config/math_lessons to this shape');
});
// AA-281: the math topic is the name; a farm name never stands without it.
test('a teacher can tell what is taught: every level and lesson has its topic, and the registry names levels by it', () => {
    const row = json('public/data/modules-registry.json').modules.find((m) => m.id === 'math-with-jodi'), data = json('public/data/math-with-jodi.json');
    assert.deepEqual(row.levels.map((l) => [l.key, l.name]), LEVELS.map((l) => [String(l.n), `Level ${l.n}: ${l.sub}`]));
    assert.deepEqual(row.levels.map((l) => l.slug), ['hayfield', 'barn-workshop', 'feed-store', 'garden-stand', 'creek', 'scale-house', 'fence-line', 'county-fair', 'long-road', 'barn-raising'], 'links and saved work use these: never rename one');
    for (const l of data.levels) assert.ok(l.topic && /^Grades? \d/.test(l.grades), `level ${l.n}`);
    for (const m of MODS) assert.ok(m.topic && m.topic.trim() === m.topic, `${m.id} has a topic`);
    assert.equal(new Set(MODS.map((m) => m.topic)).size, 73); assert.deepEqual(data.lessons.map((l) => [l.id, l.topic]), MODS.map((m) => [m.id, m.topic]));
    assert.deepEqual(MQ.switches(null, cat).map((l) => l.name), LEVELS.map((l) => l.sub), 'Insider too');
    const farm = LEVELS.map((l) => l.name);
    for (const p of ['public/data/modules-registry.json', 'functions/shared/modules-registry.json', 'public/data/search-index.json', 'public/data/simulations.json', 'public/help/help-data.js', 'docs/playbook/math-with-jodi.md', 'public/for-teachers/standards/index.html']) for (const f of farm) assert.ok(!read(p).includes(f), `${p} says "${f}"`);
});
// AA-282: a lesson is one live class, always in the same five parts, and the report reads the questions from a generated file.
test('Teach it live: every lesson has its two votes, one right answer each, in plain characters for the report', () => {
    const src = read('public/data/math-with-jodi-live.json'), row = json('public/data/modules-registry.json').modules.find((m) => m.id === 'math-with-jodi'); assert.equal(src, buildLive(), 'stale: npm run build:math-lessons'); assert.deepEqual([row.classFormat, row.liveStopsFrom], ['live', '/data/math-with-jodi-live.json']);
    for (const m of MODS) { assert.deepEqual(m.beats.map((b) => b.k), ['ask', 'show', 'words', 'do', 'ask'], m.id); for (const b of m.beats.filter((x) => x.k === 'ask')) assert.deepEqual([b.opts.length === 3 || b.opts.length === 4, b.opts.filter((o) => o[1]).length], [true, 1], m.id); assert.ok(m.id.length <= 18, 'a live record holds the lesson and the stop'); }
    const lessons = JSON.parse(src).lessons; assert.equal(lessons.flatMap((l) => l.stops).length, 146); assert.doesNotMatch(lessons.flatMap((l) => [l.name, l.topic, l.ask, l.watch, ...l.stops.map((s) => s.title)]).join('\n'), /[{}]|<\/?[a-z]|&[a-z]+;|\^/, 'no markup reaches a report');
    assert.equal(H.plain('{1 3/4} of 10<sup>−2</sup> &lt; x<sup>2</sup>'), '1 3/4 of 10⁻² < x²');
    assert.doesNotMatch(read('public/jsh/math-with-jodi/js/live.js'), /teach\.(ask|watch)/, 'her notes are never on the board');
});
test('public words: math practice by skill, and no claim we cannot back', () => {
    const row = json('public/data/modules-registry.json').modules.find((m) => m.id === 'math-with-jodi'), sim = json('public/data/simulations.json').simulations.find((m) => m.id === 'math-with-jodi');
    const card = read('public/jsh/index.html').split('<li').find((a) => a.includes('/jsh/math-with-jodi/')).split('</li>')[0], head = read('public/jsh/math-with-jodi/index.html').split('</head>')[0].replace(/<!--[\s\S]*?-->/g, '');
    for (const t of [JSON.stringify(row.shareCopy), JSON.stringify(sim), card, head]) assert.doesNotMatch(t, /curriculum|master(ed|y)|score|research|proven|approved|checked by|family|farm/i);
    assert.equal(sim.blurb, '73 short math lessons, from whole numbers to right triangles. Practice that fits the student.');
});
test('a question opens again from its number, the same to the letter', () => {
    for (const id of G.skills) for (const t of [1, 2, 3]) for (const n of [7, 123456, 999999999]) { G.seed(n); const a = JSON.stringify(G.make(id, t)); Math.random(); G.seed(n); assert.equal(JSON.stringify(G.make(id, t)), a, `${id} ${t} ${n}`); } G.unseed();
});
test('the math is right: a quick pass of the three checks (npm run test:math-with-jodi-math is the long one)', () => {
    for (const [f, ...a] of [['whole', '60'], ['rest', '20'], ['words', '3', '12']]) execFileSync(process.execPath, [new URL(`../scripts/math-with-jodi/check-${f}.js`, import.meta.url).pathname, ...a], { stdio: 'pipe' });
});

const S = 'math.fraction.divide', ev = (event, uid, ms, meta) => ({ event, uid, ms, meta: { item: S, level: 2, seed: 5, reason: 'answer', match: 0, ...meta } });
test('Insider, Reported: grouped by skill and version, most different people first, the newest question to open', () => {
    const r = MQ.reported([...Array.from({ length: 5 }, (_, i) => ev('sim_report', 'one', i, { item: 'factors:2', level: 0, seed: 0, reason: 'picture' })), ev('sim_report', 'a', 10, { answer: '3/4' }), ev('sim_report', 'b', 30, { seed: 9, reason: 'words', answer: 'choice 2' }), ev('sim_report', 'b', 20, {}), ev('sim_report', 'a', 5, { level: 1 }), ev('sim_check', 'a', 5, {})], cat);
    assert.deepEqual(r.map((x) => [x.key, x.people, x.count]), [[`${S}~2`, 2, 3], ['factors:2', 1, 5], [`${S}~1`, 1, 1]]);
    assert.deepEqual([r[0].at, r[0].href, r[0].answer, r[0].reasons], [30, `/jsh/math-with-jodi/#q=${S}~2~9`, 'Choice 2', [{ label: 'My answer should be right', n: 2 }, { label: 'The question is confusing', n: 1 }]]);
    assert.equal(r[1].href, '/jsh/math-with-jodi/#q=factors:2'); assert.equal(MQ.reported([ev('sim_report', 'a', 10, {})], cat, { since: 11 }).length, 0);
});
test('Insider: what a browser made up never becomes a row, a label or a link', () => {
    for (const m of [{ item: '"><img src=x>' }, { item: 'nope:1' }, { item: 'factors:9' }, { item: 'constructor' }, { level: 4 }, { level: '2~1' }, { seed: 1.5 }, { seed: -1 }, { seed: 1e9 }, { seed: 'x' }, { item: null }]) assert.deepEqual(MQ.reported([ev('sim_report', 'a', 1, m)], cat), [], JSON.stringify(m));
    const r = MQ.reported([ev('sim_report', 'a', 1, { reason: '<b>', answer: 'my name is Sam' }), { event: 'sim_report', uid: 'b', ms: 1 }], cat); assert.deepEqual([r.length, r[0].answer, r[0].reasons[0].label], [1, '', 'Something else is off']);
    const app = read('public/jsh/math-with-jodi/js/app.js'); for (const [k, l] of Object.entries(MQ.REASONS)) assert.ok(app.includes(`['${k}', '${l}']`), `the page's own words for ${k}`);
});
test('Insider, Most missed: ten different students, under 40% right, first answers only, worst first', () => {
    const many = (id, n, right, level = 2) => Array.from({ length: n }, (_, i) => ev('sim_check', `s${i}`, 100, { item: id, level, match: i < right ? 1 : 0, seed: 50 + i }));
    const rows = [...many(S, 10, 3), ...many('math.whole.compare', 10, 4), ...many('math.whole.build', 9, 0), ...many('math.fraction.divide', 20, 1, 3)];
    // One student's later answers, right or wrong, change nothing.
    for (let i = 0; i < 40; i++) rows.push(ev('sim_check', 's9', 200 + i, { match: 1 }));
    const r = MQ.mostMissed(rows, cat); assert.deepEqual(r.map((x) => [x.key, x.students, x.right, x.rate]), [[`${S}~3`, 20, 1, 5], [`${S}~2`, 10, 3, 30]]);
    assert.match(r[1].href, /~5[3-9]$/, 'a sample somebody missed'); assert.deepEqual(MQ.mostMissed(many(S, 1, 0).flatMap((e) => Array(30).fill(e)), cat), [], 'one student many times is one student');
});
test('Insider, on or off: every lesson under its level, and an id that is not ours is dropped', () => {
    const l = MQ.switches({ off: ['factors', 'nope'] }, cat); assert.equal(l.flatMap((x) => x.lessons).length, 73); assert.deepEqual(l.flatMap((x) => x.lessons.filter((y) => !y.on).map((y) => y.id)), ['factors']); assert.equal(l[0].off, 1);
    assert.ok(MQ.switches(undefined, cat).every((x) => !x.off), 'nothing saved: every lesson is on');
});
