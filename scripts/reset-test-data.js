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
//
// REPORT ONLY for any other module (AA-38, 2026-11-30): --module=privacy-security counts that
// module's documents the same way and says WHO made them (William's account or classes, a
// test classroom deleted on Nov 29, a guest, or anybody else), so a rebuild can decide
// between replacing its old Mission Control choices and versioning them. It never touches
// classrooms, and it refuses --live: deleting another module's data needs its own sign-off.
//   node scripts/reset-test-data.js --module=privacy-security --keep-owner-email=someone@example.com
'use strict';
const fs = require('fs');
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

const SI = 'social-intelligence';
// Report-only modules: module id -> the gameName its game_scores/course_feedback carry.
const GAME_NAMES = { 'social-intelligence': 'Social Intelligence', 'privacy-security': 'Privacy & Security' };
// The 14 test classrooms the live Social Intelligence reset deleted on 2026-11-29 (Actions
// run 46307000035). A student whose profile still names one of them is test data.
const DELETED_TEST_CLASSES = new Set(['2MNEFP', '2RP878', '3XLPR8', '3Z33YP', '6LA3NY', '9BAWQ4', 'A3EV4Y', 'FX3YCD', 'GMYSJB', 'H56RBA', 'QMD8L7', 'RHDMJJ', 'SKM49J', 'WVXP4U']);
const BATCH = 400;
let MODULE = SI;
let GAME_NAME = GAME_NAMES[SI];

function parseArgs(argv) {
  const a = { live: false, appId: 'allgood-academy', keepOwnerEmail: '', summary: '', project: '', module: SI };
  for (const raw of argv) {
    if (raw === '--live') a.live = true;
    else if (raw === '--dry-run') a.live = false;
    else if (raw.startsWith('--app-id=')) a.appId = raw.slice(9);
    else if (raw.startsWith('--keep-owner-email=')) a.keepOwnerEmail = raw.slice(19).trim().toLowerCase();
    else if (raw.startsWith('--summary=')) a.summary = raw.slice(10);
    else if (raw.startsWith('--project=')) a.project = raw.slice(10);
    else if (raw.startsWith('--module=')) a.module = raw.slice(9);
    else throw new Error(`Unknown argument: ${raw}`);
  }
  if (!a.keepOwnerEmail || !a.keepOwnerEmail.includes('@')) throw new Error('--keep-owner-email=<the email whose classroom is kept> is required');
  if (!GAME_NAMES[a.module]) throw new Error(`--module must be one of ${Object.keys(GAME_NAMES).join(', ')}`);
  if (a.module !== SI && a.live) throw new Error(`--module=${a.module} is report-only: it never deletes. Nothing was deleted.`);
  return a;
}

// Who made a module's documents. Read-only: it writes nothing anywhere.
async function reportOnly(args) {
  initializeApp(process.env.FIRESTORE_EMULATOR_HOST
    ? { projectId: args.project || process.env.GCLOUD_PROJECT || args.appId }
    : { credential: applicationDefault(), ...(args.project ? { projectId: args.project } : {}) });
  const db = getFirestore();
  const root = db.collection('artifacts').doc(args.appId);
  const usersPrefix = `artifacts/${args.appId}/users/`;
  const uidOf = (ref) => ref.path.slice(usersPrefix.length).split('/')[0];
  const byUid = {}; // uid -> { sessions, events, game_scores, scenario_attempts, module_progress, continuity_bank, course_feedback }
  const bump = (uid, k, n = 1) => { const u = byUid[uid || '(none)'] = byUid[uid || '(none)'] || {}; u[k] = (u[k] || 0) + n; };

  for (const d of (await root.collection('sessions').where('module', '==', MODULE).get()).docs) bump(d.get('uid'), 'sessions');
  for (const d of (await root.collection('events').where('module', '==', MODULE).get()).docs) bump(d.get('uid'), 'events');
  for (const d of (await root.collection('course_feedback').where('gameName', '==', GAME_NAME).get()).docs) bump(d.get('uid') || d.get('userId'), 'course_feedback');
  const scores = (await db.collectionGroup('game_scores').get()).docs
    .filter((d) => d.ref.path.startsWith(usersPrefix) && d.get('gameName') === GAME_NAME);
  for (const s of scores) {
    bump(uidOf(s.ref), 'game_scores');
    bump(uidOf(s.ref), 'scenario_attempts', (await s.ref.collection('scenario_attempts').get()).size);
  }
  for (const sub of ['module_progress', 'continuity_bank']) {
    for (const d of (await db.collectionGroup(sub).get()).docs) if (d.id === MODULE && d.ref.path.startsWith(usersPrefix)) bump(uidOf(d.ref), sub);
  }

  // Classify each uid from its profile. William's own classes are the ones he still owns.
  const keepUids = new Set((await root.collection('users').where('email', '==', args.keepOwnerEmail).get()).docs.map((d) => d.id));
  try { keepUids.add((await getAuth().getUserByEmail(args.keepOwnerEmail)).uid); } catch (e) { /* no Auth match */ }
  const williamClasses = new Set((await root.collection('classrooms').get()).docs.filter((c) => keepUids.has(c.get('teacherUid'))).map((c) => c.id));
  const KINDS = {
    william: "William's account, or a student in one of his classes",
    testClass: 'a student in a test classroom deleted on 2026-11-29',
    staff: 'an @allgoodacademy.com account',
    guest: 'a guest (anonymous, no class)',
    other: 'anybody else: possibly a real student',
    gone: 'no profile (account deleted, or no uid on the record)',
  };
  const rows = [];
  for (const [uid, c] of Object.entries(byUid)) {
    const p = uid === '(none)' ? null : await root.collection('users').doc(uid).get();
    const u = p && p.exists ? p.data() : null;
    const email = String((u && u.email) || '').toLowerCase();
    const code = (u && u.classroomCode) || '';
    let kind = 'gone';
    if (u) {
      if (keepUids.has(uid) || email === args.keepOwnerEmail || williamClasses.has(code)) kind = 'william';
      else if (DELETED_TEST_CLASSES.has(code)) kind = 'testClass';
      else if (email.endsWith('@allgoodacademy.com')) kind = 'staff';
      else if (u.isGuest === true || (!email && !code)) kind = 'guest';
      else kind = 'other';
    }
    rows.push({ kind, role: (u && u.role) || '?', code: code || '-', domain: email ? email.split('@')[1] : '-', ...c });
  }
  const COLS = ['sessions', 'events', 'game_scores', 'scenario_attempts', 'module_progress', 'continuity_bank', 'course_feedback'];
  const total = (k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const lines = [`## ${GAME_NAME}: who made the existing records (REPORT ONLY, nothing written)`, ''];
  lines.push(`| ${COLS.join(' | ')} |`, `|${COLS.map(() => '---:').join('|')}|`, `| ${COLS.map(total).join(' | ')} |`, '');
  lines.push('### By kind of account', '', '| Kind | Accounts | Sessions | Answers (scenario_attempts) |', '|---|---:|---:|---:|');
  for (const [k, label] of Object.entries(KINDS)) {
    const rs = rows.filter((r) => r.kind === k);
    if (rs.length) lines.push(`| ${label} | ${rs.length} | ${rs.reduce((n, r) => n + (r.sessions || 0), 0)} | ${rs.reduce((n, r) => n + (r.scenario_attempts || 0), 0)} |`);
  }
  lines.push('', '### Every account (no names or emails; email domain only)', '', `| Kind | Role | Class | Email domain | ${COLS.join(' | ')} |`, `|---|---|---|---|${COLS.map(() => '---:').join('|')}|`);
  for (const r of rows.sort((a, b) => a.kind.localeCompare(b.kind))) lines.push(`| ${r.kind} | ${r.role} | ${r.code} | ${r.domain} | ${COLS.map((k) => r[k] || 0).join(' | ')} |`);
  const real = rows.filter((r) => ['other', 'guest', 'gone'].includes(r.kind));
  lines.push('', real.length
    ? `**${real.length} account(s) are not William's or a deleted test class** (kinds other / guest / gone). Treat their records as possibly real.`
    : '**Every record belongs to William or a deleted test classroom.**');
  const text = lines.join('\n');
  console.log(text);
  if (args.summary) fs.appendFileSync(args.summary, text + '\n');
  console.log('RESULT ' + JSON.stringify({ module: MODULE, accounts: rows.length, possiblyReal: real.length }));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  MODULE = args.module; GAME_NAME = GAME_NAMES[MODULE];
  if (MODULE !== SI) return reportOnly(args);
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
