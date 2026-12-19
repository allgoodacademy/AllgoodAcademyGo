// AA-125 (2026-12-19): Insider → Today read "Finishes 0, down 100% from 13 last week" while
// Busiest modules beside it showed The Dig with 19 finished this week, and listed the Help
// Center ("help") as a module. Reproduced on the rollup's own code (functions/rollups.js
// compute) over scripts/lib/today-check.mjs's fixture, shaped like that week.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fixture, catalog, NOW, check } from '../scripts/lib/today-check.mjs';
const require = createRequire(import.meta.url);
const R = require('../functions/rollups.js');

const today = () => R.compute(fixture(), catalog, NOW).today;

test('Finishes counts every module, so a week of The Dig is not 0', () => {
    const t = today();
    const dig = t.busiest.find((b) => b.module === 'the-dig');
    assert.ok(dig, 'The Dig is in Busiest modules');
    assert.equal(dig.finished, 7);
    assert.ok(t.figures.finishes.cur >= dig.finished, `Finishes ${t.figures.finishes.cur} must be >= The Dig's ${dig.finished} finished`);
    // 8 Dig plays (a finished twice) + 2 story plays this week; last week, 3 lab plays, one of
    // them with its score row (the same play, counted once). Test account and teacher: out.
    assert.deepEqual(t.figures.finishes, { cur: 10, prev: 3 });
});

test('the Help Center is never a module in Busiest modules', () => {
    const t = today();
    assert.ok(!t.busiest.some((b) => b.module === 'help' || /help/i.test(b.name)), JSON.stringify(t.busiest));
    const known = R.registryModuleIds(catalog);
    t.busiest.forEach((b) => assert.ok(known.has(b.module), `${b.module} is a registry module`));
});

test('todayIntegrity raises plain-English alarms for both breaks, and none on the fixture', () => {
    assert.deepEqual(today().integrity.alarms, []);
    const known = R.registryModuleIds(catalog);
    assert.ok(!known.has('help'));
    const bad = R.todayIntegrity({ figures: { finishes: { cur: 0, prev: 13 } }, busiest: [
        { module: 'the-dig', name: 'The Dig', learners: 27, finished: 19 },
        { module: 'help', name: 'help', learners: 5, finished: 0 },
    ] }, known);
    assert.deepEqual(bad.map((a) => a.text), [
        "Today: The Dig has 19 finished this week, but This week's Finishes is only 0",
        'Today lists "help" in Busiest modules, but it is not a module in the registry',
    ]);
    assert.deepEqual(check().breaks, []);
});
