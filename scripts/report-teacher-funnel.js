#!/usr/bin/env node
// Read-only breakdown of who Insider's teacher funnel counts as a teacher (ON1 follow-up,
// 2026-12-11). Writes nothing to Firestore or Auth. Prints counts only: no uid, no email,
// no name, so the output is safe to paste into a PR.
//
//   node scripts/report-teacher-funnel.js
//
// Needs firebase-admin and a service account via GOOGLE_APPLICATION_CREDENTIALS, like
// report-teacher-accounts.js; runs from GitHub as the second step of "Teacher accounts report".
//
// It takes everyone the rollup counted as a teacher BEFORE this fix (the `old` rule below,
// from functions/rollups.js) and puts each in the first bucket that fits, then shows how many
// the new rule (functions/rollups.js isTeacherAccount) keeps (rows starting "kept:").

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

const APP_ID = 'allgood-academy';
const SAVE_DOMAIN = '@save.allgoodacademy.com';
const ADMIN_EMAILS = new Set(['learning@allgoodacademy.com', 'balgood93@gmail.com']);
const RESET_MS = Date.parse('2026-11-23T00:00:00Z'); // identity reset: students stopped signing in

const oldRule = (u, ownsClass) => u.role === 'teacher' || !!u.teacherConsent || ownsClass
  || !!(u.email && !String(u.email).endsWith(SAVE_DOMAIN) && u.isGuest === false && !u.ageTier);

async function main() {
  initializeApp({ credential: applicationDefault(), projectId: APP_ID });
  const db = getFirestore();
  const base = db.collection('artifacts').doc(APP_ID);
  const [usersSnap, classesSnap, membersSnap] = await Promise.all([
    base.collection('users').get(), base.collection('classrooms').get(), base.collection('classroom_members').get(),
  ]);
  const owns = new Set(classesSnap.docs.map((d) => d.data().teacherUid).filter(Boolean));
  const memberOf = new Set(membersSnap.docs.map((d) => d.data().uid).filter(Boolean));
  const accounts = new Map();
  let token;
  do {
    const page = await getAuth().listUsers(1000, token);
    page.users.forEach((a) => accounts.set(a.uid, a));
    token = page.pageToken;
  } while (token);

  const { isTeacherAccount } = require('../functions/rollups.js');
  const counted = usersSnap.docs.map((d) => ({ uid: d.id, ...d.data() })).filter((u) => oldRule(u, owns.has(u.uid)));
  const buckets = new Map();
  const add = (k) => buckets.set(k, (buckets.get(k) || 0) + 1);
  const keep = new Map();
  let consent = 0, kept = 0;

  for (const u of counted) {
    const a = accounts.get(u.uid);
    const providers = a ? a.providerData.map((p) => p.providerId) : [];
    const email = String(u.email || (a && a.email) || '').toLowerCase();
    const createdMs = a ? Date.parse(a.metadata.creationTime) : 0;
    const [sess, scores] = await Promise.all([
      base.collection('sessions').where('uid', '==', u.uid).limit(20).get(),
      base.collection('users').doc(u.uid).collection('game_scores').limit(1).get(),
    ]);
    const learnerSessions = sess.docs.filter((d) => d.data().role !== 'teacher').length;
    if (u.teacherConsent) consent++;
    let k;
    if (u.isTest === true || ADMIN_EMAILS.has(email) || email.endsWith('@allgoodacademy.com')) k = 'test or admin account';
    else if (u.teacherConsent && (u.role === 'teacher' || owns.has(u.uid))) k = 'teacher: accepted the terms, has a class';
    else if (u.teacherConsent) k = 'teacher: accepted the terms, no class yet';
    else if (u.role === 'teacher' || owns.has(u.uid)) k = 'teacher with a class, no terms recorded (before the terms screen)';
    else if (!a) k = 'profile with no sign-in account (account deleted)';
    else if (u.recruitCode || u.avatar || u.ageTier) k = 'legacy student account (pre-2026-11 Recruit or 13+ sign-in)';
    else if (u.classroomCode || memberOf.has(u.uid)) k = 'student in a class (not a teacher)';
    else if (learnerSessions > 0 || !scores.empty) k = createdMs && createdMs < RESET_MS
      ? 'learner activity, account from before the identity reset (old student sign-in)'
      : 'learner activity, signed in since the reset (student or teacher trying the site)';
    else if (createdMs && createdMs < RESET_MS) k = 'signed in before the identity reset, no activity (old student or teacher sign-in)';
    else k = 'teacher sign-in since the reset, never accepted the terms';
    add(k);
    const p = providers.includes('google.com') ? 'Google' : providers.includes('password') ? 'email + password' : providers.length ? providers.join('+') : 'no provider';
    const kk = `${k} · ${p}`;
    keep.set(kk, (keep.get(kk) || 0) + 1);
    const acct = a ? { email: a.email || '', providers, lastSignInMs: Date.parse(a.metadata.lastSignInTime) || 0 } : null;
    if (isTeacherAccount(u, owns.has(u.uid), acct)) { kept++; const kk2 = `kept: ${k}`; keep.set(kk2, (keep.get(kk2) || 0) + 1); }
  }

  const lines = [];
  lines.push(`## Teacher funnel: who the old rule counted`);
  lines.push('');
  lines.push(`Counted as teachers by the old rule: **${counted.length}** (accepted the terms: ${consent}; never accepted: ${counted.length - consent}).`);
  lines.push('');
  lines.push('| Bucket | Accounts |');
  lines.push('|---|---|');
  [...buckets].sort((x, y) => y[1] - x[1]).forEach(([k, n]) => lines.push(`| ${k} | ${n} |`));
  lines.push('');
  lines.push('| Bucket · sign-in provider | Accounts |');
  lines.push('|---|---|');
  [...keep].sort((x, y) => (x[0] < y[0] ? -1 : 1)).forEach(([k, n]) => lines.push(`| ${k} | ${n} |`));
  lines.push('');
  lines.push(`Counted as teachers by the new rule (isTeacherAccount in functions/rollups.js): **${kept}** (test and admin accounts included here; Insider leaves them out of the funnel).`);
  console.log(lines.join('\n'));
}

main().catch((e) => { console.error(e); process.exit(1); });
