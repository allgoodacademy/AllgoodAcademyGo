// INSIDER DRILL-DOWNS (BI1, AA-121, 2026-12-19). Unit checks for public/insider/drill.js (the
// lists behind each module tile), public/insider/insights.js (What needs attention) against
// its written rules in docs/insider-insights.md, the What the numbers mean page's terms against
// docs/data-dictionary.md, and the canvas file's no-network promise. The tile-equals-list check
// over a whole rollup run is check-invariants [drill] (scripts/lib/drill-check.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import * as DR from '../public/insider/drill.js';
import * as INS from '../public/insider/insights.js';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const DAY = 86400000, NOW = Date.parse('2026-12-18T20:00:00Z');

// A small module: 6 learners in two classes, one 40 days ago, a replay, a class play, ratings.
const mod = {
    rows: [
        { u: 'a', c: 'K1', l: NOW - 1 * DAY, d: true, n: 2, s: 4, t: { 7: 600000, 30: 900000, 90: 900000, 0: 900000 }, sf: NOW - 1 * DAY, dev: 'desktop', ft: [3, 4] },
        { u: 'b', c: 'K1', l: NOW - 2 * DAY, d: true, n: 1, s: 4, t: { 7: 300000, 30: 300000, 90: 300000, 0: 300000 }, sf: NOW - 2 * DAY, dev: 'phone' },
        { u: 'c', c: 'K1', l: NOW - 3 * DAY, d: false, s: 2, t: { 7: 120000, 30: 120000, 90: 120000, 0: 120000 }, dev: 'desktop' },
        { u: 'd', c: 'K2', l: NOW - 10 * DAY, d: true, n: 1, s: 4, t: { 30: 1200000, 90: 1200000, 0: 1200000 }, cm: true, dev: 'tablet' },
        { u: 'e', c: '', l: NOW - 12 * DAY, d: false, s: 1, t: { 30: 30000, 90: 30000, 0: 30000 } },
        { u: 'f', c: 'K2', l: NOW - 40 * DAY, d: true, n: 1, s: 4, t: { 90: 500000, 0: 500000 }, sf: NOW - 40 * DAY },
    ],
    ratings: [{ u: 'a', r: 5, ms: NOW - DAY }, { u: 'd', r: 3, ms: NOW - 9 * DAY }, { u: 'f', r: 4, ms: NOW - 40 * DAY }],
};

test('inRange keeps learners whose last activity is in the range, with that range\'s time', () => {
    assert.equal(DR.inRange(mod, '7', NOW).length, 3);
    assert.equal(DR.inRange(mod, '30', NOW).length, 5);
    assert.equal(DR.inRange(mod, '0', NOW).length, 6);
    assert.equal(DR.inRange(mod, '30', NOW).find((x) => x.u === 'a').time, 900000);
});

test('tileTotals recomputes every tile figure from the list', () => {
    const t = DR.tileTotals(mod, '30', NOW, { stepsTotal: 4 });
    assert.equal(t.learners, 5);
    assert.equal(t.finished, 3);
    assert.equal(t.mastered, null, 'no mastery rule: null, not 0');
    assert.deepEqual(t.funnel, [5, 4, 3, 3]);
    assert.deepEqual(t.drop, { step: 1, n: 1 }, 'the earliest of the largest groups, as the rollup picks it');
    assert.equal(t.medianMs, 300000);
    assert.equal(t.ratingCount, 2);
    assert.equal(t.rating, 4);
    assert.equal(t.soloFinishers, 2, 'a class play is not a solo finish');
    assert.equal(t.raters, 1, 'a rater who finished in class is not a solo rater');
    assert.deepEqual(DR.tileDiffs({ ...t }, mod, '30', NOW, { stepsTotal: 4 }), []);
    const off = DR.tileDiffs({ ...t, learners: 6 }, mod, '30', NOW, { stepsTotal: 4 });
    assert.deepEqual(off, [{ key: 'learners', tile: 6, list: 5 }]);
});

test('the detail-page splits add up to the tile', () => {
    const rows = DR.inRange(mod, '30', NOW);
    const f = DR.finishedSplit(rows, 4);
    assert.equal(f.finishers.length, 3);
    assert.equal(f.again, 1, 'who finished more than once');
    assert.equal(f.finishers.length + f.stopped.reduce((n, g) => n + g.list.length, 0), rows.length);
    const tm = DR.timeSplit(rows);
    assert.equal(tm.all, 300000);
    assert.equal(tm.students[0].u, 'd', 'longest first');
    const w = DR.worksFor(rows);
    for (const k of ['byClass', 'byDevice', 'byMode']) assert.equal(w[k].reduce((n, x) => n + x.learners, 0), rows.length, k);
    assert.deepEqual(w.byMode.map((x) => x.key).sort(), ['class', 'solo']);
    const rs = DR.ratingSplit(rows, DR.ratingsIn(mod, '30', NOW));
    assert.equal(rs.rated.length, 2);
    assert.deepEqual(rs.notRated.map((x) => x.u), ['b'], 'finishers who did not rate');
});

test('periodFit: 20 minutes or less fits, 21 to 35 is a full period, longer is two', () => {
    assert.equal(DR.periodFit(20 * 60000).band, 'fits');
    assert.equal(DR.periodFit(28 * 60000).band, 'long');
    assert.equal(DR.periodFit(36 * 60000).band, 'two');
    assert.equal(DR.periodFit(0), null);
});

test('classGrid puts assigned modules first and marks finished, stopped and not started', () => {
    const g = DR.classGrid(['a', 'c', 'z'], { modules: { m1: mod, m0: { rows: [{ u: 'z', l: NOW, d: false, s: 3 }] } } }, ['m1']);
    assert.deepEqual(g.cols, ['m1', 'm0']);
    assert.deepEqual(g.rows[0].cells.m1, { done: true, n: 2 });
    assert.deepEqual(g.rows[1].cells.m1, { step: 2 });
    assert.equal(g.rows[1].cells.m0, undefined);
    assert.deepEqual(DR.studentModules('a', { modules: { m1: mod } }).map((x) => x.id), ['m1']);
});

test('initials hide names until Show names', () => {
    assert.equal(DR.initials('Maya Ortiz'), 'M.O.');
    assert.equal(DR.initials('Leo'), 'L.');
    assert.equal(DR.initials(''), '?');
});

test('questionsAcross: hardest by first try, gains by eventually minus first try', () => {
    const q = (number, firstRight, firstStudents, allRight) => ({ number, graded: true, firstRight, firstStudents, allRight, allStudents: firstStudents, options: [] });
    const out = DR.questionsAcross({ m1: { kind: 'lab', ranges: { 30: [q(1, 1, 4, 4), q(2, 3, 4, 3), q(3, 0, 2, 2)] } } }, [{ id: 'm1', name: 'M' }], '30');
    assert.equal(out.total, 2, 'under 3 students left out');
    assert.equal(out.hardest[0].q.number, 1);
    assert.deepEqual(out.gains.map((x) => x.q.number), [1]);
});

// ---- What needs attention: the code against docs/insider-insights.md ----
test('every written rule is in insights.js with the same id, seat and wording, and nothing else', () => {
    const md = read('docs/insider-insights.md');
    const rows = md.split('\n').filter((l) => /^\| \d+ \| `/.test(l)).map((l) => l.split('|').map((c) => c.trim()).filter(Boolean));
    const doc = rows.map(([, id, seat, rule]) => ({ id: id.replace(/`/g, ''), seat, test: rule }));
    assert.equal(doc.length, 8, 'seven rules from BI1 (AA-121) and the teacher pulse from TF1 (AA-123)');
    assert.deepEqual(INS.RULES.map(({ id, seat, test: t }) => ({ id, seat, test: t })), doc);
    assert.match(md, new RegExp(`floor of ${INS.MIN_LEARNERS} learners`, 'i'));
});

test('each rule fires at its threshold and not below it', () => {
    const row = (id, x, extra = {}) => ({ id, name: id, stepsTotal: 4, ranges: { 30: { learners: 0, finished: 0, funnel: [], ...x } }, ...extra });
    const cards = (r, L) => INS.attention({ rows: [r] }, L || null).map((c) => c.rule);
    // 1: 3 of 10 stop at step 3 (30%); 2: 3 of 10 leave at step 1.
    assert.deepEqual(cards(row('a', { learners: 10, finished: 5, funnel: [10, 10, 10, 7] })), ['stop-step']);
    assert.deepEqual(cards(row('b', { learners: 10, finished: 7, funnel: [10, 7, 7, 7] })), ['step1-drop']);
    assert.deepEqual(cards(row('b2', { learners: 10, finished: 8, funnel: [10, 8, 8, 8] })), [], '20% is under 25%');
    assert.ok(cards(row('c', { learners: 8, finished: 1, medianMs: 40000, funnel: [8, 8, 8, 8] })).includes('click-through'));
    assert.ok(cards(row('d', { learners: 5, finished: 0, funnel: [5, 5, 5, 5] })).includes('zero-finish'));
    assert.ok(!cards(row('d2', { learners: 4, finished: 0, funnel: [4, 4, 4, 4] })).includes('zero-finish'), 'under 5 learners');
    assert.deepEqual(cards(row('e', { learners: 6, finished: 6, medianMs: 26 * 60000, funnel: [6, 6, 6, 6] })), ['long']);
    assert.deepEqual(cards(row('f', { learners: 6, finished: 6, soloFinishers: 5, ratingCount: 0, funnel: [6, 6, 6, 6] })), ['unrated']);
    const L = { asOf: NOW, modules: { g: { rows: [...'abcde'].map((u) => ({ u, c: 'K1', l: NOW, d: false, s: 4 })).concat([...'fghijklmno'].map((u) => ({ u, c: 'K2', l: NOW, d: true, s: 4 }))) } } };
    const g = INS.attention({ rows: [row('g', { learners: 15, finished: 10, funnel: [15, 15, 15, 15] })] }, L);
    const behind = g.find((c) => c.rule === 'class-behind');
    assert.ok(behind, 'K1 finished 0% against 67% overall');
    assert.equal(behind.href, '#/module/g/learners?class=K1');
    assert.equal(g.filter((c) => c.rule === 'class-behind').length, 1, 'K2 is ahead, not behind');
    for (const c of g) assert.ok(c.seat && c.doThis && c.href.startsWith('#/module/'));
});

test('rule 8 (teacher-pulse) fires at two "Too long" or "Too hard" check-ins in 30 days, not at one or older ones', () => {
    const DAY = 86400000;
    const ck = (moduleId, time, level, daysAgo) => ({ moduleId, time, level, again: 'maybe', ms: NOW - daysAgo * DAY });
    const pulse = (rows) => INS.attention({ rows: [{ id: 'the-dig', name: 'The Dig', ranges: {} }] }, null, { checkins: rows, nowMs: NOW }).filter((c) => c.rule === 'teacher-pulse');
    assert.equal(pulse([ck('the-dig', 'long', 'right', 1)]).length, 0, 'one is not a pattern');
    assert.equal(pulse([ck('the-dig', 'long', 'hard', 1)]).length, 0, 'one check-in saying both counts once');
    const two = pulse([ck('the-dig', 'long', 'right', 1), ck('the-dig', 'right', 'hard', 10), ck('the-dig', 'right', 'right', 2)]);
    assert.equal(two.length, 1);
    assert.equal(two[0].name, 'The Dig');
    assert.equal(two[0].href, '#/module/the-dig');
    assert.match(two[0].text, /2 of 3 teacher check-ins: 1 said too long and 1 said too hard/);
    assert.equal(pulse([ck('the-dig', 'long', 'right', 1), ck('the-dig', 'long', 'right', 31)]).length, 0, 'older than 30 days');
    assert.equal(pulse([ck('the-dig', 'long', 'right', 1), ck('water-cycle', 'long', 'right', 1)]).length, 0, 'one per module');
});

// ---- What the numbers mean: generated from the dictionary ----
test('public/insider/terms.js is current with docs/data-dictionary.md', () => {
    const r = spawnSync(process.execPath, ['scripts/build-insider-terms.js', '--check'], { cwd: new URL('.', root), encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr || r.stdout);
});
test('every tile info link names a term on the What the numbers mean page', async () => {
    const { TERMS } = await import('../public/insider/terms.js');
    const ids = new Set(TERMS.map((t) => t.id));
    const html = read('public/insider/index.html');
    const tiles = /const TILES = (\[.*\]);/.exec(html);
    assert.ok(tiles, 'index.html has no const TILES = [...]');
    const used = [...JSON.parse(tiles[1].replace(/'/g, '"')).map((t) => t[2]), ...[...html.matchAll(/infoLink\('([a-z-]+)'/g)].map((m) => m[1])];
    assert.ok(used.length >= 5);
    for (const id of used) assert.ok(ids.has(id), `infoLink('${id}') has no term in docs/data-dictionary.md §10`);
});

// ---- The canvas: one file, no network ----
test('the canvas file makes no Firebase network call and loads scripts only inline or from a CDN', () => {
    const f = 'docs/canvas/insider-canvas.html';
    assert.ok(existsSync(new URL(f, root)), 'run npm run build:insider-canvas');
    const html = read(f);
    assert.doesNotMatch(html, /gstatic\.com/);
    assert.doesNotMatch(html, /firestore\.googleapis\.com/);
    for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)) {
        assert.match(m[1], /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)\//, `script src ${m[1]}`);
    }
    assert.match(html, /Canvas · sample data run through the real Insider code\./);
});
