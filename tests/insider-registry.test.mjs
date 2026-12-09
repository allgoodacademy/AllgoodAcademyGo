// Insider builds its module lists from the shared registry (public/insider/registry.js).
// Run: node --test tests/insider-registry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCatalog } from '../public/insider/registry.js';

const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));
const cat = buildCatalog(registry);
const course = (id) => cat.COURSES.find((c) => c.id === id);

test('every lab, Challenge and visible game is a course; streamed games stay off-funnel', () => {
  const want = registry.modules.filter((m) => ['lab', 'challenge', 'game'].includes(m.type) && !m.hidden);
  assert.equal(cat.COURSES.length + cat.OFF_FUNNEL_COURSES.length, want.length);
  assert.deepEqual(cat.OFF_FUNNEL_COURSES.map((c) => c.id), ['take-the-bait', 'ser-o-estar']);
  assert.ok(!cat.COURSES.some((c) => c.offFunnel));
  assert.ok(!course('pattern-lab'), 'a hidden module has no course');
});

test('a Challenge is complete at its registry badge threshold', () => {
  const ddc = course('digital-decisions');
  assert.equal(ddc.name, 'Digital Decisions Challenge');
  assert.deepEqual(ddc.launchNames, ['Digital Decisions']);
  const t = registry.modules.find((m) => m.id === 'ddc').badgeThreshold;
  assert.equal(ddc.isComplete({ finalScore: t }), true);
  assert.equal(ddc.isComplete({ finalScore: t - 1 }), false);
  assert.equal(ddc.isComplete({ completed: true }), false, 'a live Challenge needs the score');
  assert.equal(ddc.progressStep({ answeredScenarioScores: { a: 1, b: 2 } }), 2);
});

test('the retired Challenge keeps its old completion rules', () => {
  const j = course('jolenes-lemonade');
  assert.equal(j.isComplete({ complete: true }), true);
  assert.equal(j.isComplete({ finalScore: 800 }), true);
  assert.equal(j.isComplete({ finalScore: 799 }), false);
  assert.ok(j.launchNames.includes('Jolenes Lemonade'));
});

test('labs and games', () => {
  const lab = course('privacy-security');
  assert.equal(lab.stepsTotal, 7);
  assert.equal(lab.scoreOf({ percentage: 90 }), null);
  assert.equal(lab.progressStep({ highestUnlocked: 2 }), 3);
  assert.equal(lab.isComplete({ completed: true }), true);
  const game = course('read-the-signal');
  assert.equal(game.progressStep({ completed: true }), 10);
  assert.equal(game.scoreOf({ percentage: 70 }), 70);
});

test('simulations, stories and the Games list', () => {
  assert.equal(cat.SIMS.length, registry.modules.filter((m) => m.type === 'sim').length);
  assert.ok(cat.SIMS.every((s) => s.stream && s.prefix && s.stepsTotal > 0));
  assert.ok(cat.ESPANOL.every((s) => s.gates > 0 && s.forks.length > 0), 'every story has its Puertas and fork labels');
  const pl = cat.GAMES.find((g) => g.module === 'pattern-lab');
  assert.equal(pl.url, null, 'Pattern Lab is reported but never linked');
  assert.equal(cat.GAMES.find((g) => g.module === 'take-the-bait').detail, '#/takethebait');
  assert.ok(cat.GAMES.some((g) => g.module === 'digital-decisions' && g.kind === 'Challenge'));
  assert.ok(!cat.GAMES.some((g) => g.module === 'jolenes-lemonade'));
});

test('Insider never opens a native browser dialog (alert / confirm / prompt)', () => {
  const src = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const hits = [...src.matchAll(/(^|[^.\w])(alert|confirm|prompt)\s*\(/g)].map((m) => m[2]);
  assert.deepEqual(hits, [], 'use askConfirm / askText / tell (the in-page modal) instead');
});

test('everything under /insider/ is served no-cache, so the page and its scripts cannot go out of step', () => {
  const fb = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const rule = fb.hosting.headers.find((h) => h.source === '/insider/**');
  assert.ok(rule && rule.headers.some((x) => x.key === 'Cache-Control' && /no-cache/.test(x.value)));
});

test('forkPath: a student\'s saved path as the Español page\'s words (Prompt HF)', async () => {
  const { forkPath } = await import('../public/insider/registry.js');
  const st = (id) => cat.ESPANOL.find((x) => x.module === id);
  assert.deepEqual(forkPath(st('el-viaje'), { f1: 'recepcion', f2: 'dia', f3: 'tacos+agua' }).map((f) => f.pick), ['recepción', 'un día normal', '2 dishes']);
  assert.deepEqual(forkPath(st('el-mundial'), { f1: 'super' }).map((f) => f.pick), ['el súper']);
  assert.deepEqual(forkPath(st('la-selva'), { f1: 'colibries' }).map((f) => f.pick), ['los colibríes']);
  assert.deepEqual(forkPath(st('la-habana'), { f1: 'carro' }).map((f) => f.pick), ['el carro viejo']);
  assert.deepEqual(forkPath(st('la-habana'), { f1: null }), [], 'a fork not reached is left out');
  assert.deepEqual(forkPath(st('la-habana'), null), []);
  for (const s of cat.ESPANOL) for (const f of s.forks) if (!f.count) assert.equal(f.keys.length, f.opts.length, `${s.module} ${f.id}: one key per option`);
});
