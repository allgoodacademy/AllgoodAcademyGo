// Emulator test for scripts/reset-test-data.js (AA-37's one-time reset).
//   npm run test:reset      (starts the auth + firestore emulators, runs this file)
// Proves: a dry run writes nothing and reports per-collection counts and the classroom
// names; a live run deletes exactly those documents and keeps the named owner's classroom,
// every other module's data, accounts, plan records and rollup docs; and an owner email
// that matches no account stops the run before anything is deleted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = 'reset-test';
const APP = 'allgood-academy';
const FS = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const skip = !FS || !AUTH ? 'needs the auth + firestore emulators (npm run test:reset)' : false;

let db, auth;
const A = (p) => db.doc(`artifacts/${APP}/${p}`);

function run(...args) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/reset-test-data.js'), '--project=' + PROJECT, ...args], {
    env: { ...process.env, GCLOUD_PROJECT: PROJECT }, encoding: 'utf8',
  });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT '));
  return { code: r.status, out: r.stdout + r.stderr, result: line ? JSON.parse(line.slice(7)) : null };
}

async function allPaths() {
  const out = [];
  async function walk(ref) {
    for (const col of await ref.listCollections()) {
      for (const d of await col.listDocuments()) {
        const snap = await d.get();
        if (snap.exists) out.push(d.path);
        await walk(d);
      }
    }
  }
  await walk(db.doc(`artifacts/${APP}`));
  return out.sort();
}

async function seed() {
  await fetch(`http://${FS}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await auth.createUser({ uid: 'T_KEEP', email: 'keep-owner@example.test' });
  await auth.createUser({ uid: 'T_OTHER', email: 'other@example.test' });
  const sets = {
    'users/T_KEEP': { role: 'teacher', email: 'keep-owner@example.test' },
    'users/T_OTHER': { role: 'teacher', email: 'other@example.test' },
    'users/S1': { role: 'student' },
    'users/S2': { role: 'student' },
    // classrooms: one kept, two deleted (one with presented sessions + rubric scores)
    'classrooms/KEEP1': { teacherUid: 'T_KEEP', name: 'Founder class' },
    'classrooms/KEEP1/presented_sessions/p1': { story: 'el-viaje' },
    'classrooms/OTH1': { teacherUid: 'T_OTHER', name: 'Test period 4' },
    'classrooms/OTH1/rubric_scores/S1_el-viaje': { uid: 'S1' },
    'classrooms/OTH1/presented_sessions/p2': { story: 'la-selva' },
    'classrooms/OTH2': { teacherUid: 'T_OTHER', name: 'Test period 6' },
    'classroom_members/KEEP1_S1': { classroomCode: 'KEEP1', uid: 'S1' },
    'classroom_members/OTH1_S1': { classroomCode: 'OTH1', uid: 'S1' },
    'classroom_members/OTH1_S2': { classroomCode: 'OTH1', uid: 'S2' },
    'classroom_members/OTH2_S2': { classroomCode: 'OTH2', uid: 'S2' },
    'classroom_assignments/KEEP1_S1': { classroomCode: 'KEEP1', uid: 'S1', modules: [], games: [] },
    'classroom_assignments/OTH1_S2': { classroomCode: 'OTH1', uid: 'S2', modules: [], games: [] },
    // plan records and rollups: never touched
    'teacher_free_class/T_OTHER': { firstClassCode: 'OTH1' },
    'teacher_plans/T_OTHER': { plan: 'pro' },
    'class_summary/OTH1': { students: 2 },
    'insider_summary/latest': { n: 1 },
    // Social Intelligence data (all deleted)
    'users/S1/game_scores/si_a': { gameName: 'Social Intelligence', completed: true },
    'users/S1/game_scores/si_a/scenario_attempts/scenario_1': { scenarioIndex: 1, choiceIndex: 2, score: 3 },
    'users/S1/game_scores/si_a/scenario_attempts/scenario_2': { scenarioIndex: 2, choiceIndex: 1, score: 3 },
    'users/S2/game_scores/si_b': { gameName: 'Social Intelligence' },
    'users/S1/module_progress/social-intelligence': { v: 2, highestUnlocked: 3 },
    'users/S1/continuity_bank/social-intelligence': { creditStory: 'yep', firstExploredReaction: 'dm' },
    'sessions/si_s1': { module: 'social-intelligence', uid: 'S1' },
    'sessions/si_s2': { module: 'social-intelligence', uid: 'S2' },
    'events/si_e1': { module: 'social-intelligence', event: 'choice' },
    'events/si_e2': { module: 'social-intelligence', event: 'audio_mode' },
    'events/si_e3': { module: 'social-intelligence', event: 'step' },
    'course_feedback/si_f1': { gameName: 'Social Intelligence', rating: 4, feedback: 'test' },
    // other modules' data (kept)
    'users/S1/game_scores/ps_a': { gameName: 'Privacy & Security', completed: true },
    'users/S1/game_scores/ps_a/scenario_attempts/scenario_1': { scenarioIndex: 1, choiceIndex: 0, score: 0 },
    'users/S1/module_progress/privacy-security': { highestUnlocked: 2 },
    'users/S2/continuity_bank/privacy-security': { x: 1 },
    'sessions/ps_s1': { module: 'privacy-security', uid: 'S1' },
    'events/ps_e1': { module: 'privacy-security', event: 'choice' },
    'course_feedback/ps_f1': { gameName: 'Privacy & Security', rating: 5 },
  };
  for (const [p, data] of Object.entries(sets)) await A(p).set(data);
  return Object.keys(sets).map((p) => `artifacts/${APP}/${p}`).sort();
}

const DOOMED = [
  'classrooms/OTH1', 'classrooms/OTH1/rubric_scores/S1_el-viaje', 'classrooms/OTH1/presented_sessions/p2', 'classrooms/OTH2',
  'classroom_members/OTH1_S1', 'classroom_members/OTH1_S2', 'classroom_members/OTH2_S2', 'classroom_assignments/OTH1_S2',
  'users/S1/game_scores/si_a', 'users/S1/game_scores/si_a/scenario_attempts/scenario_1', 'users/S1/game_scores/si_a/scenario_attempts/scenario_2',
  'users/S2/game_scores/si_b', 'users/S1/module_progress/social-intelligence', 'users/S1/continuity_bank/social-intelligence',
  'sessions/si_s1', 'sessions/si_s2', 'events/si_e1', 'events/si_e2', 'events/si_e3', 'course_feedback/si_f1',
].map((p) => `artifacts/${APP}/${p}`).sort();

test('reset-test-data: dry run, safety stop, then live', { skip }, async () => {
  initializeApp({ projectId: PROJECT });
  db = getFirestore();
  auth = getAuth();
  const seeded = await seed();
  assert.deepEqual(await allPaths(), seeded, 'seeded exactly what the test lists');

  // Dry run: counts + classroom names, and not one write.
  const dry = run('--keep-owner-email=Keep-Owner@example.test');
  assert.equal(dry.code, 0, dry.out);
  assert.equal(dry.result.mode, 'DRY RUN');
  assert.deepEqual(dry.result.counts, {
    sessions: 2, events: 3, course_feedback: 1, game_scores: 2, 'game_scores/*/scenario_attempts': 2,
    module_progress: 1, continuity_bank: 1,
    classrooms: 2, 'classrooms/*/subcollections': 2, classroom_members: 3, classroom_assignments: 1,
  });
  assert.equal(dry.result.total, DOOMED.length);
  assert.deepEqual(dry.result.classroomsDeleted.map((c) => c.name).sort(), ['Test period 4', 'Test period 6']);
  assert.deepEqual(dry.result.classroomsKept.map((c) => c.name), ['Founder class']);
  assert.equal(dry.result.teacherFreeClassMarkersNamingADeletedClass, 1);
  assert.match(dry.out, /Nothing was written/);
  assert.match(dry.out, /Test period 4 \(code OTH1/);
  assert.deepEqual(await allPaths(), seeded, 'a dry run writes nothing');

  // An owner email with no account stops before anything is deleted, even live.
  const bad = run('--keep-owner-email=nobody@example.test', '--live');
  assert.equal(bad.code, 1);
  assert.match(bad.out, /No account found/);
  assert.deepEqual(await allPaths(), seeded, 'the safety stop deleted nothing');

  // Live: exactly the dry run's documents go; everything else stays.
  const live = run('--keep-owner-email=keep-owner@example.test', '--live');
  assert.equal(live.code, 0, live.out);
  assert.deepEqual(live.result.counts, dry.result.counts);
  const after = await allPaths();
  assert.deepEqual(after, seeded.filter((p) => !DOOMED.includes(p)), 'exactly the reported documents were deleted');
  for (const keep of ['classrooms/KEEP1', 'classrooms/KEEP1/presented_sessions/p1', 'classroom_members/KEEP1_S1',
    'users/S1/game_scores/ps_a/scenario_attempts/scenario_1', 'teacher_free_class/T_OTHER', 'class_summary/OTH1', 'users/T_OTHER']) {
    assert.ok(after.includes(`artifacts/${APP}/${keep}`), `${keep} kept`);
  }
  assert.equal((await auth.listUsers()).users.length, 2, 'no account deleted');

  // Running it again finds nothing left to delete.
  const again = run('--keep-owner-email=keep-owner@example.test');
  assert.equal(again.result.total, 0);
});
