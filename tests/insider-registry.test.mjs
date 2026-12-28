// Insider builds its module lists from the shared registry (public/insider/registry.js).
// Run: node --test tests/insider-registry.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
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

test('a Challenge: finishing is metrics.js isFinished; its badge threshold is its mastery rule (AA-77)', () => {
  const ddc = course('digital-decisions');
  assert.equal(ddc.name, 'Digital Decisions Challenge');
  assert.deepEqual(ddc.launchNames, ['Digital Decisions Challenge', 'Digital Decisions']);   // the name until AA-176
  const t = registry.modules.find((m) => m.id === 'ddc').badgeThreshold;
  assert.deepEqual(ddc.mastery, { field: 'finalScore', atLeast: t });
  assert.equal(ddc.isComplete, undefined, 'no per-course finish rule: finished is completed === true everywhere');
  assert.equal(cat.metrics.isFinished({ completed: true, finalScore: t - 13 }), true, 'all scenarios answered at 55 is finished');
  assert.equal(cat.metrics.isMastered(ddc, [{ completed: true, finalScore: t, lastUpdated: 1 }]), true);
  assert.equal(cat.metrics.isMastered(ddc, [{ completed: true, finalScore: t - 1, lastUpdated: 1 }]), false);
  assert.equal(ddc.progressStep({ answeredScenarioScores: { a: 1, b: 2 } }), 2);
});

test('Jolene\'s Lemonade is a sim again (AA-155): no course row; the old Challenge\'s complete flag still reads as finished', () => {
  assert.equal(course('jolenes-lemonade'), undefined);
  assert.equal(cat.metrics.isFinished({ complete: true }), true);
  const s = cat.SIMS.find((x) => x.stream === 'lemon');
  assert.ok(s, 'Jolene\'s Lemonade is in Insider SIMS on the lemon stream');
  assert.equal(s.stepsTotal, 9);
});

test('labs and games: no mastery rule yet ("not measured yet")', () => {
  const lab = course('privacy-security');
  assert.equal(lab.stepsTotal, 7);
  assert.equal(lab.scoreOf({ percentage: 90 }), null);
  assert.equal(lab.progressStep({ highestUnlocked: 2 }), 3);
  assert.equal(lab.mastery, null);
  assert.equal(cat.metrics.isMastered(lab, [{ completed: true }]), null);
  const game = course('read-the-signal');
  assert.equal(game.progressStep({ completed: true }), 10);
  assert.equal(game.scoreOf({ percentage: 70 }), 70);
  assert.equal(game.mastery, null);
  assert.deepEqual(cat.GAMES.find((g) => g.module === 'digital-decisions').mastery, { field: 'finalScore', atLeast: registry.modules.find((m) => m.id === 'ddc').badgeThreshold });
  assert.equal(cat.GAMES.find((g) => g.module === 'read-the-signal').mastery, null);
});

test('simulations, stories and the Games list', () => {
  assert.equal(cat.SIMS.length, registry.modules.filter((m) => m.type === 'sim').length);
  assert.ok(cat.SIMS.every((s) => s.stream && s.prefix && s.stepsTotal > 0));
  // El amanecer (EA-B) is a film with stops, and an Estampas nivel (AA-115, a registry row with
  // `series`) has checks and a fork but no Puertas: neither has Puertas or fork labels to report.
  // Nor has an Español course (AA-268, a row with `course`).
  const series = new Set(registry.modules.filter((m) => m.type === 'story' && (m.series || m.course)).map((m) => m.id));
  assert.ok(cat.ESPANOL.filter((s) => s.module !== 'el-amanecer' && !series.has(s.module)).every((s) => s.gates > 0 && s.forks.length > 0), 'every Puerta story has its Puertas and fork labels');
  assert.deepEqual(cat.ESPANOL.filter((s) => !s.gates && !series.has(s.module)).map((s) => s.module), ['el-amanecer'], 'only El amanecer, the Estampas niveles and the courses have no Puertas');
  assert.ok(series.size >= 3 && [...series].every((id) => cat.ESPANOL.some((s) => s.module === id && !s.gates)), 'every Estampas nivel is in the catalog, with no Puertas');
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

// Since AA-137 (CB1) the page is no-cache and each deploy loads its scripts under new ?v= URLs
// (scripts/stamp-asset-versions.js), which is what keeps them in step; tests/asset-versions.test.mjs
// checks the headers as a whole.
test('Insider\'s page is served no-cache and loads every script under a versioned URL, so the two cannot go out of step', async () => {
  const fb = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const noCache = (src) => fb.hosting.headers.some((h) => h.source === src && h.headers.some((x) => x.key === 'Cache-Control' && /no-cache/.test(x.value)));
  assert.ok(noCache('/insider{,/}') && noCache('**/*.html') && noCache('/**/'));
  const { stampTree } = createRequire(import.meta.url)('../scripts/stamp-asset-versions.js');
  const root = fileURLToPath(new URL('../public/', import.meta.url));
  const r = stampTree(root);
  const page = r.out.get(join(root, 'insider/index.html')).text;
  const refs = [...page.matchAll(/(['"])((?:\/|\.\.?\/)[^'"]+\.(?:js|css)(?:\?[^'"]*)?)\1/g)].map((m) => m[2]);
  assert.ok(refs.length > 3);
  for (const u of refs) assert.match(u, /\?v=[0-9a-f]{10}$/, u);
});

test('puertasOf: a story in its second version has its own four stops by name, then the first version\'s (AA-267, AA-286, AA-287, AA-288)', async () => {
  const st = (id) => cat.ESPANOL.find((x) => x.module === id);
  assert.deepEqual(st('la-habana').puertas.map((p) => [p.n, p.v, p.label]), [
    [5, 2, 'La cena'], [6, 2, 'El mango'], [3, 2, 'El wifi'], [4, 2, 'Yoel'],
    [1, 1, 'Puerta 1, first version'], [2, 1, 'Puerta 2, first version'], [3, 1, 'Puerta 3, first version'], [4, 1, 'Puerta 4, first version']]);
  assert.deepEqual(st('la-selva').puertas.map((p) => [p.n, p.v, p.label]), [
    [5, 2, 'En la roca'], [6, 2, 'En la puerta'], [7, 2, 'La hora de comer'], [8, 2, 'La carreta'],
    [1, 1, 'Puerta 1, first version'], [2, 1, 'Puerta 2, first version'], [3, 1, 'Puerta 3, first version'], [4, 1, 'Puerta 4, first version']]);
  assert.deepEqual(st('el-mundial').puertas.map((p) => [p.n, p.v, p.label]), [
    [6, 2, 'En el hostal'], [7, 2, 'En el tren'], [8, 2, 'En el estadio'], [9, 2, 'El final'],
    ...[1, 2, 3, 4, 5].map((n) => [n, 1, `Puerta ${n}, first version`])], 'its first version had five');
  assert.deepEqual(st('el-viaje').puertas.map((p) => [p.n, p.v, p.label]), [
    [6, 2, 'La maleta'], [7, 2, 'La camisa'], [8, 2, 'El elote'], [9, 2, 'El correo'],
    ...[1, 2, 3, 4, 5].map((n) => [n, 1, `Puerta ${n}, first version`])], 'so did El Viaje\'s');
  const { puertasOf } = await import('../public/insider/registry.js');
  assert.deepEqual(puertasOf({ id: 'one', gates: 2 }).map((p) => [p.n, p.v]), [[1, 0], [2, 0]], 'a story with one version counts every answer');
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

// AA-68: the teacher rule Insider's derive() and the hourly rollup both run.
import { createRequire } from 'node:module';
import { teacherActivity } from '../public/insider/registry.js';
const F = createRequire(import.meta.url)('./fixtures/teacher-activity.cjs');

test('teacher activity: the rule removes exactly the teacher rows from every learner source', () => {
  const all = F.withTeacher(), only = F.learners();
  const T = teacherActivity(all.users, all.sessions);
  assert.deepEqual([...T.uids].sort(), ['t1', 't2']);
  let dropped = 0;
  for (const k of ['sessions', 'scores', 'launches', 'progress', 'feedback', 'events']) {
    const kept = all[k].filter((x) => !T.isTeacherRow(x));
    dropped += all[k].length - kept.length;
    assert.deepEqual(kept, only[k], `${k}: only the learners' rows are left`);
  }
  assert.equal(dropped, F.TEACHER_ROWS);
  assert.equal(T.sessionIds.size, F.TEACHER_SESSIONS);
  // A row linked only by its session id (a game_scores doc's id is its session id).
  assert.equal(T.isTeacherRow({ uid: 'someone', sessionId: 'tp2' }), true);
  assert.equal(T.isTeacherRow({ uid: 'k1', sessionId: 'ks1' }), false);
  assert.equal(teacherActivity([], []).isTeacherRow({ role: 'teacher' }), true, 'with no profiles loaded, the row\'s own role still decides');
});

test('teacher activity: derive() runs the rule on every learner source, and the rollup uses the same function', () => {
  const html = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');
  const derive = html.slice(html.indexOf('function derive()'), html.indexOf('function buildStoryIndex()'));
  assert.ok(/teacherActivity\(store\.rows\('users'\)/.test(derive), 'derive() builds the rule from the profiles');
  // Every learner source goes through L(); only Messages, Help and teacher check-ins (TF1, AA-123:
  // a teacher's own words about a module, never learner activity) may still use R().
  const rCalls = [...derive.matchAll(/\bR\(([^)]*\)?)\)/g)].map((m) => m[1]).filter((a) => a && a !== 'k');   // not R's own definition, L()'s body or prose
  assert.deepEqual(rCalls.filter((a) => !/^'messages'$|^'teacher_checkins'$|evOf\('module', 'help'\)/.test(a)), [], `R() left on a learner source: ${rCalls.join(', ')}`);
  for (const src of ["L('sessions')", "L('game_scores')", "L('launches')", "L('module_progress')", "L('course_feedback')", "L('events')", 'L(TTB_KEYS[0])', 'L(TTB_KEYS[1])']) assert.ok(derive.includes(src), `derive() reads ${src}`);
  const rollups = readFileSync(new URL('../functions/rollups.js', import.meta.url), 'utf8');
  assert.ok(rollups.includes('catalog.teacherActivity('), 'compute() runs the shared rule');
  const shared = readFileSync(new URL('../functions/shared/insider-registry.mjs', import.meta.url), 'utf8');
  assert.ok(shared.includes('export function teacherActivity('), 'functions/shared has the same rule (sync-functions-shared.js)');
});
