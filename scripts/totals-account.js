#!/usr/bin/env node
// Switches the TOTALS ACCOUNT on or off (AA-193 TO1): the login an AI tool uses. It sets the
// custom claim `totals` on ONE existing email-and-password account, and firestore.rules
// (isTotalsAccount) then lets that account read insider_totals and use Insider's Channels forms,
// and nothing else. Creates no account and never sees a password. How to: docs/totals-account.md.
//
//   TOTALS_EMAIL=... node scripts/totals-account.js on|off
//
// Credentials: GOOGLE_APPLICATION_CREDENTIALS, like report-teacher-accounts.js. Run from GitHub:
// Actions → "Totals account" → Run workflow. Prints no email, uid or name.
//
// Refuses an account that is anyone's: an admin, a student's save-code account, one that signs in
// with anything but a password, or one with a profile, a class or a plan here.
'use strict';

const APP_ID = 'allgood-academy';
const ADMIN_EMAILS = ['balgood93@gmail.com', 'learning@allgoodacademy.com'];

async function switchTotals({ auth, db, email, on, appId = APP_ID }) {
  const e = String(email || '').trim().toLowerCase();
  if (!e.includes('@')) throw new Error('No email was given.');
  if (ADMIN_EMAILS.includes(e)) throw new Error('That is an administrator\'s account. The totals account must be its own login.');
  let user;
  try { user = await auth.getUserByEmail(e); } catch (err) {
    throw new Error(err.code === 'auth/user-not-found' ? 'No account has that email. Create it in the Firebase console first.' : `Could not look up the account (${err.code || 'error'}).`);
  }
  const claims = { ...(user.customClaims || {}) };
  if (on) {
    if (e.endsWith('@save.allgoodacademy.com')) throw new Error('That is a student\'s save-code account.');
    const ways = (user.providerData || []).map((p) => p.providerId);
    if (ways.length !== 1 || ways[0] !== 'password') throw new Error('The totals account must sign in with an email and password, and nothing else.');
    const root = db.collection('artifacts').doc(appId);
    const [profile, plan, classes, joined] = await Promise.all([
      root.collection('users').doc(user.uid).get(), root.collection('teacher_plans').doc(user.uid).get(),
      root.collection('classrooms').where('teacherUid', '==', user.uid).limit(1).get(), root.collection('classroom_members').where('uid', '==', user.uid).limit(1).get(),
    ]);
    if (profile.exists || plan.exists || !classes.empty || !joined.empty) throw new Error('That account is already someone\'s on the site. Use a new one.');
    claims.totals = true;
  } else delete claims.totals;
  await auth.setCustomUserClaims(user.uid, claims);
  // Signed-in browsers keep the old answer for up to an hour otherwise.
  await auth.revokeRefreshTokens(user.uid);
  return on ? 'On. Sign in at /insider/ under "Totals account".' : 'Off. The account can no longer open Insider. A browser already signed in stops within an hour.';
}
module.exports = { switchTotals };

if (require.main === module) {
  const mode = process.argv[2];
  if (!['on', 'off'].includes(mode)) { console.error('Usage: TOTALS_EMAIL=... node scripts/totals-account.js on|off'); process.exit(1); }
  const { initializeApp, applicationDefault } = require('firebase-admin/app');
  initializeApp({ credential: applicationDefault(), projectId: APP_ID });
  switchTotals({ auth: require('firebase-admin/auth').getAuth(), db: require('firebase-admin/firestore').getFirestore(), email: process.env.TOTALS_EMAIL, on: mode === 'on' })
    .then((m) => console.log(m)).catch((err) => { console.error(`Not changed: ${err.message}`); process.exit(1); });
}
