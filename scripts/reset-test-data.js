#!/usr/bin/env node
// ONE-TIME test-data reset for Social Intelligence v2 (AA-37, 2026-11-29). DELETES DATA.
// William approved it; it cannot be undone. It runs from
// .github/workflows/reset-test-data.yml (workflow_dispatch), dry run first.
//
// What it deletes, and nothing else:
//   (a) ALL Social Intelligence data, for every user. William confirmed every existing
//       record is test data (v1 is replaced by v2, so there are no versions to keep apart):
//         artifacts/{appId}/sessions                 where module   == 'social-intelligence'
//         artifacts/{appId}/events                   where module   == 'social-intelligence'
//         artifacts/{appId}/users/*/game_scores/*    where gameName == 'Social Intelligence'
//           (and each one's scenario_attempts subcollection: the per-Case answers/scores)
//         artifacts/{appId}/users/*/module_progress/social-intelligence
//         artifacts/{appId}/users/*/continuity_bank/social-intelligence
//         artifacts/{appId}/course_feedback          where gameName == 'Social Intelligence'
//           (the end-of-lab rating and its optional comment)
//   (b) every classroom EXCEPT the one(s) owned by --keep-owner-email:
//         artifacts/{appId}/classrooms/{code}        (the doc id IS the join code)
//           and its subcollections (presented_sessions, rubric_scores)
//         artifacts/{appId}/classroom_members        where classroomCode == code (the roster)
//         artifacts/{appId}/classroom_assignments    where classroomCode == code
//
// What it never touches: accounts (Auth users and users/{uid} docs), any other module's
// data, Stripe/Pro records (teacher_plans, teacher_pro_use, stripe_*, teacher_free_class),
// and the hourly rollup docs (insider_summary, insider_daily, class_summary, ...): the next
// rollup recomputes them. A teacher_free_class marker that names a deleted class is
// reported, not changed, since it is a plan record.
//
// Safety: if --keep-owner-email resolves to no account, or that account owns no
// classroom, it stops before deleting anything (otherwise "every classroom except
// theirs" would mean every classroom).
//
// Usage (dry run is the default and writes nothing):
//   node scripts/reset-test-data.js --keep-owner-email=someone@example.com
//   node scripts/reset-test-data.js --keep-owner-email=someone@example.com --live
//   ... --app-id=allgood-academy --summary=$GITHUB_STEP_SUMMARY
// Credential: GOOGLE_APPLICATION_CREDENTIALS (a service account), or the emulators via
// FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST (tests/reset-test-data.test.mjs).
'use strict';
const fs = require('fs');
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

const MODULE = 'social-intelligence';
const GAME_NAME = 'Social Intelligence';
const BATCH = 400;

function parseArgs(argv) {
  const a = { live: false, appId: 'allgood-academy', keepOwnerEmail: '', summary: '', project: '' };
  for (const raw of argv) {
    if (raw === '--live') a.live = true;
    else if (raw === '--dry-run') a.live = false;
    else if (raw.startsWith('--app-id=')) a.appId = raw.slice(9);
    else if (raw.startsWith('--keep-owner-email=')) a.keepOwnerEmail = raw.slice(19).trim().toLowerCase();
    else if (raw.startsWith('--summary=')) a.summary = raw.slice(10);
    else if (raw.startsWith('--project=')) a.project = raw.slice(10);
    else throw new Error(`Unknown argument: ${raw}`);
  }
  if (!a.keepOwnerEmail || !a.keepOwnerEmail.includes('@')) throw new Error('--keep-owner-email=<the email whose classroom is kept> is required');
  return a;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const emulated = !!process.env.FIRESTORE_EMULATOR_HOST;
  if (emulated) initializeApp({ projectId: args.project || process.env.GCLOUD_PROJECT || args.appId });
  else initializeApp({ credential: applicationDefault(), ...(args.project ? { projectId: args.project } : {}) });
  const db = getFirestore();
  const auth = getAuth();
  const root = db.collection('artifacts').doc(args.appId);
  const usersPrefix = `artifacts/${args.appId}/users/`;

  // ---------------- (a) Social Intelligence ----------------
  const si = {}; // label -> [DocumentReference]
  const add = (label, refs) => { si[label] = (si[label] || []).concat(refs); };

  add('sessions', (await root.collection('sessions').where('module', '==', MODULE).get()).docs.map((d) => d.ref));
  add('events', (await root.collection('events').where('module', '==', MODULE).get()).docs.map((d) => d.ref));
  add('course_feedback', (await root.collection('course_feedback').where('gameName', '==', GAME_NAME).get()).docs.map((d) => d.ref));
  // Collection-group scans are unfiltered on purpose: a filtered collection-group query
  // needs an index this project doesn't have. Scoped to this app's users by path.
  const scores = (await db.collectionGroup('game_scores').get()).docs
    .filter((d) => d.ref.path.startsWith(usersPrefix) && d.get('gameName') === GAME_NAME);
  add('game_scores', scores.map((d) => d.ref));
  for (const s of scores) add('game_scores/*/scenario_attempts', (await s.ref.collection('scenario_attempts').get()).docs.map((d) => d.ref));
  for (const sub of ['module_progress', 'continuity_bank']) {
    add(sub, (await db.collectionGroup(sub).get()).docs
      .filter((d) => d.id === MODULE && d.ref.path.startsWith(usersPrefix)).map((d) => d.ref));
  }

  // ---------------- (b) classrooms ----------------
  const keepUids = new Set();
  try { keepUids.add((await auth.getUserByEmail(args.keepOwnerEmail)).uid); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
  for (const d of (await root.collection('users').where('email', '==', args.keepOwnerEmail).get()).docs) keepUids.add(d.id);
  if (!keepUids.size) throw new Error(`No account found for --keep-owner-email. Nothing was deleted.`);

  const classrooms = (await root.collection('classrooms').get()).docs;
  const kept = classrooms.filter((c) => keepUids.has(c.get('teacherUid')));
  const doomed = classrooms.filter((c) => !keepUids.has(c.get('teacherUid')));
  if (!kept.length) throw new Error(`The --keep-owner-email account owns no classroom, so "every classroom except theirs" would be every classroom. Nothing was deleted.`);

  const cls = { classrooms: [], 'classrooms/*/subcollections': [], classroom_members: [], classroom_assignments: [] };
  for (const c of doomed) {
    cls.classrooms.push(c.ref);
    for (const sub of await c.ref.listCollections()) {
      cls['classrooms/*/subcollections'].push(...(await sub.listDocuments()));
    }
    cls.classroom_members.push(...(await root.collection('classroom_members').where('classroomCode', '==', c.id).get()).docs.map((d) => d.ref));
    cls.classroom_assignments.push(...(await root.collection('classroom_assignments').where('classroomCode', '==', c.id).get()).docs.map((d) => d.ref));
  }
  const doomedCodes = new Set(doomed.map((c) => c.id));
  const staleFreeMarkers = (await root.collection('teacher_free_class').get()).docs.filter((d) => doomedCodes.has(d.get('firstClassCode'))).length;

  // ---------------- report ----------------
  const counts = {};
  for (const [k, v] of Object.entries(si)) counts[k] = v.length;
  for (const [k, v] of Object.entries(cls)) counts[k] = v.length;
  const describe = (c) => ({ code: c.id, name: c.get('name') || '(no name)', teacher: c.get('teacherName') || c.get('teacherUid') || '?' });
  const result = {
    mode: args.live ? 'LIVE' : 'DRY RUN',
    appId: args.appId,
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    classroomsDeleted: doomed.map(describe),
    classroomsKept: kept.map(describe),
    teacherFreeClassMarkersNamingADeletedClass: staleFreeMarkers,
  };

  const lines = [];
  lines.push(`## Social Intelligence test-data reset: ${result.mode}`);
  lines.push('');
  lines.push(args.live ? 'These documents were deleted.' : 'Nothing was written. These documents WOULD be deleted by a live run.');
  lines.push('');
  lines.push('| Collection | Documents |', '|---|---:|');
  for (const [k, v] of Object.entries(counts)) lines.push(`| ${k} | ${v} |`);
  lines.push(`| **total** | **${result.total}** |`, '');
  lines.push(`### Classrooms ${args.live ? 'deleted' : 'that would be deleted'} (${doomed.length})`);
  for (const c of result.classroomsDeleted) lines.push(`- ${c.name} (code ${c.code}, teacher ${c.teacher})`);
  if (!doomed.length) lines.push('- none');
  lines.push('', `### Classrooms kept (${kept.length})`);
  for (const c of result.classroomsKept) lines.push(`- ${c.name} (code ${c.code}, teacher ${c.teacher})`);
  if (staleFreeMarkers) lines.push('', `Note: ${staleFreeMarkers} teacher_free_class marker(s) name a deleted class. They are plan records and are left alone.`);
  const text = lines.join('\n');
  console.log(text);
  if (args.summary) fs.appendFileSync(args.summary, text + '\n');

  // ---------------- delete (live only) ----------------
  if (args.live) {
    // Children before parents, so nothing is ever orphaned mid-run.
    const order = [
      ...si['game_scores/*/scenario_attempts'], ...si.game_scores, ...si.module_progress, ...si.continuity_bank,
      ...si.sessions, ...si.events, ...si.course_feedback,
      ...cls['classrooms/*/subcollections'], ...cls.classroom_members, ...cls.classroom_assignments, ...cls.classrooms,
    ];
    for (let i = 0; i < order.length; i += BATCH) {
      const b = db.batch();
      for (const ref of order.slice(i, i + BATCH)) b.delete(ref);
      await b.commit();
    }
    console.log(`\nDeleted ${order.length} documents.`);
  }
  console.log('RESULT ' + JSON.stringify(result));
}

main().then(() => process.exit(0)).catch((e) => { console.error(`reset-test-data: ${e.message}`); process.exit(1); });
