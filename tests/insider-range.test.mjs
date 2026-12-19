// DR1 (AA-124, 2026-12-19): Insider's one range control and comparison wording
// (public/insider/range.js). The rollup half is held by scripts/check-invariants.js [days].
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as RG from '../public/insider/range.js';

test('the comparison line names the earlier figure, the same way everywhere', () => {
    assert.equal(RG.compareLine(31, 26, 'last week').text, 'Up 19% · last week: 26');
    assert.equal(RG.compareLine(4, 7, 'last week').text, 'Down 43% · last week: 7');
    assert.equal(RG.compareLine(55, 41, 'previous 30 days').text, 'Up 34% · previous 30 days: 41');
    assert.equal(RG.compareLine(1250, 1000, 'previous 7 days').text, 'Up 25% · previous 7 days: 1,000');
    // No change, and nothing last week.
    assert.deepEqual(RG.compareLine(26, 26, 'last week'), { kind: 'same', icon: 'minus', text: 'No change · last week: 26' });
    assert.equal(RG.compareLine(0, 0, 'last week').text, 'No change · last week: 0');
    assert.deepEqual(RG.compareLine(3, 0, 'last week'), { kind: 'new', icon: 'sparkles', text: 'New · last week: nothing' });
    assert.equal(RG.compareLine(0, 5, 'previous 90 days').text, 'Down 100% · previous 90 days: 5');
    // Never the old "from N last week" wording, which read as "N weeks".
    for (const [c, p] of [[31, 26], [4, 7], [3, 0], [2, 2]]) assert.doesNotMatch(RG.compareLine(c, p, 'last week').text, /from \d/);
    // Nothing to compare with: no line.
    assert.equal(RG.compareLine(5, null).text, '');
    // Words and an icon, never colour alone.
    assert.equal(RG.compareLine(2, 1).icon, 'arrow-up-right');
    assert.equal(RG.compareLine(1, 2).icon, 'arrow-down-right');
});

test('choices parse, round-trip through the hash and are remembered per page', () => {
    for (const s of ['week', '7', '30', '90', 'all', 'custom:2026-12-01..2026-12-14']) assert.equal(RG.choiceString(RG.parseChoice(s)), s);
    assert.deepEqual(RG.parseChoice('custom:2026-12-14..2026-12-01'), { kind: 'custom', from: '2026-12-01', to: '2026-12-14' });
    for (const bad of ['', '14', 'custom:2026-02-30..2026-03-01', 'custom:yesterday', null]) assert.equal(RG.parseChoice(bad), null);
    assert.equal(RG.hashWithRange('#/today', { kind: '30' }), '#/today?range=30');
    assert.equal(RG.hashWithRange('#/module/dig/learners?class=ABC', { kind: 'week' }), '#/module/dig/learners?class=ABC&range=week');
    assert.equal(RG.hashWithRange('#/today?range=30', null), '#/today');
    const h = RG.hashWithRange('#/growth', { kind: 'custom', from: '2026-12-01', to: '2026-12-14' });
    assert.equal(h, '#/growth?range=custom:2026-12-01..2026-12-14');
    assert.deepEqual(RG.rangeFromHash(h), { kind: 'custom', from: '2026-12-01', to: '2026-12-14' });
    assert.equal(RG.rangeFromHash('#/today'), null);
    const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    RG.saveChoice(storage, 'today', { kind: '90' }); RG.saveChoice(storage, 'growth', { kind: 'week' });
    assert.deepEqual(RG.readChoice(storage, 'today'), { kind: '90' });
    assert.deepEqual(RG.readChoice(storage, 'growth'), { kind: 'week' });
    assert.equal(RG.readChoice(storage, 'people'), null);
    assert.equal(RG.readChoice({ getItem() { throw new Error('blocked'); } }, 'today'), null);
});

test('every range compares with the previous range of the same length, and says so', () => {
    // Custom Dec 1–14 compares with Nov 17–30.
    const c = RG.bounds({ kind: 'custom', from: '2026-12-01', to: '2026-12-14' }, '2026-12-19');
    assert.deepEqual([c.from, c.to, c.days, c.prevFrom, c.prevTo, c.prevLabel], ['2026-12-01', '2026-12-14', 14, '2026-11-17', '2026-11-30', 'previous 14 days']);
    assert.equal(c.label, 'Dec 1 – Dec 14, 2026');
    const t = RG.bounds({ kind: '30' }, '2026-12-19');
    assert.deepEqual([t.from, t.to, t.prevFrom, t.prevTo, t.label, t.prevLabel], ['2026-11-20', '2026-12-19', '2026-10-21', '2026-11-19', 'last 30 days', 'previous 30 days']);
    // This week: Monday to the rollup's day (2026-12-19 is a Saturday), against the same days last week.
    const w = RG.bounds({ kind: 'week' }, '2026-12-19');
    assert.deepEqual([w.from, w.to, w.days, w.prevFrom, w.prevTo, w.prevLabel], ['2026-12-14', '2026-12-19', 6, '2026-12-07', '2026-12-12', 'last week']);
    assert.equal(RG.bounds({ kind: 'week' }, '2026-12-14').days, 1);   // a Monday
    assert.equal(RG.bounds({ kind: 'custom', from: '2026-12-05', to: '2026-12-05' }, '2026-12-19').prevLabel, 'the day before');
    assert.equal(RG.bounds({ kind: 'all' }, '2026-12-19'), null);
    assert.equal(RG.fixedKey({ kind: '30' }), '30');
    assert.equal(RG.fixedKey({ kind: 'all' }), '0');
    assert.equal(RG.fixedKey({ kind: 'week' }), null);
    assert.equal(RG.coveringFixed('2026-12-14', '2026-12-19'), '7');
    assert.equal(RG.coveringFixed('2026-12-01', '2026-12-19'), '30');
    assert.equal(RG.coveringFixed('2025-01-01', '2026-12-19'), '0');
});

// One student (0) active on three days, another (1) on one: two learners, not four.
const D = RG.mergeParts([
    { part: 0, parts: 2, asOfDay: '2026-12-03', classTeacher: [5, 6], pro: [5], modules: { dig: ['The Dig', '#/simulations/dig'] }, days: {
        '2026-12-03': { al: [0], nl: 0, ca: [0], fp: [10], v: 4, gc: [0], src: { tpt: { v: 4, s: 1, t: 0, c: 0 } }, mod: { dig: { l: [0], f: [0], s: [0], r: [0], rs: 5, rc: 1, sp: 1, md: 300 } }, bz: { dig: { l: [0], f: [0] } } },
        '2026-12-02': { al: [0, 1], nl: 1, ts: 1, fp: [10, 11], fl: 1, ca: [0, 1], cc: [0], src: { tpt: { v: 0, s: 2, t: 1, c: 1 } }, mod: { dig: { l: [0, 1], f: [0], s: [1], r: [1], rs: 3, rc: 1, sp: 1, md: 100 } }, bz: { dig: { l: [0, 1], f: [0, 1] } } },
    } },
    { part: 1, parts: 2, days: { '2026-12-01': { al: [0], nl: 1, mod: { dig: { l: [0], md: 200 } }, bz: { dig: { l: [0] } } } } },
]);

test('a range counts different things once and adds the rest', () => {
    const t = RG.todayFigures(D, '2026-12-01', '2026-12-03');
    assert.equal(t.activeLearners, 2);
    assert.equal(t.newLearners, 2);
    assert.equal(t.finishes, 3);   // plays 10 and 11, once each, plus one play with no session id
    assert.equal(t.classesActive, 2);
    assert.equal(t.teachersSignedUp, 1);
    assert.deepEqual(t.busiest, [{ module: 'dig', name: 'The Dig', link: '#/simulations/dig', learners: 2, finished: 2, finishedPct: 100 }]);
    const g = RG.growthFigures(D, '2026-12-01', '2026-12-03', { tpt: 'TPT' });
    assert.deepEqual(g.funnel, { visits: 4, teacherSignups: 1, classesCreated: 1, classesActive: 1, proTeachers: 1 });
    assert.deepEqual(g.sources.map((x) => [x.label, x.views, x.sessions, x.teacherSignups, x.classes]), [['TPT', 4, 3, 1, 1]]);
    const m = RG.moduleFigures(D, '2026-12-01', '2026-12-03', { minRate: 1 }).dig;
    assert.equal(m.learners, 2);
    assert.equal(m.finished, 1);
    assert.equal(m.soloFinishers, 2);
    assert.equal(m.raters, 2);
    assert.equal(m.rating, 4);
    assert.equal(m.ratingCount, 2);
    assert.equal(m.ratingRate, 1);
    // The median of the daily medians, labelled approximate.
    assert.equal(m.medianMs, 200);
    assert.equal(m.approx, true);
    // A one-day range.
    assert.equal(RG.todayFigures(D, '2026-12-03', '2026-12-03').activeLearners, 1);
    // Outside the stored days: zeros, not errors.
    assert.equal(RG.todayFigures(D, '2025-01-01', '2025-01-07').activeLearners, 0);
    assert.equal(RG.covers(D, '2025-01-01'), true);
    assert.equal(RG.covers({ ...D, trimmedBefore: '2026-11-30' }, '2026-11-30'), false);
});

test('Insider shows no comparison in the old wording', () => {
    const page = fs.readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');
    assert.doesNotMatch(page, /from \$\{[^}]+\} last week/);
    assert.doesNotMatch(page, /Same as last week/);
    assert.match(page, /RG\.compareLine\(/);
});
