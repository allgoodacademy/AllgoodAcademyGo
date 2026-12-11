// Seeds the LOCAL Firebase emulators (never production) for ON1 (AA-100): teachers and
// students at every onboarding step (functions/test/people-fixture.js, the same fixture the
// functions tests use), with Auth accounts whose creation and last sign-in are backdated
// (importUsers), then runs the real hourly rollup (functions/rollups.js) so insider_people/*
// is written exactly as production writes it.
//
//   firebase emulators:start --only auth,firestore --project allgood-academy
//   node scripts/uat/seed-people.mjs
//   then open http://127.0.0.1:<port>/insider/?emu=1#/people and call
//   window.__insiderSignIn('learning@allgoodacademy.com')
//
// Refuses to run unless both *_EMULATOR_HOST variables point at localhost.
import { createRequire } from 'node:module';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
for (const k of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
  if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env[k])) throw new Error(`${k} must point at a local emulator`);
}

const require = createRequire(import.meta.url);
const { peopleFixture } = require('../../functions/test/people-fixture.js');
const { createRollups } = require('../../functions/rollups.js');

const APP = 'allgood-academy';
initializeApp({ projectId: APP });
const db = getFirestore();
const auth = getAuth();
const root = db.collection('artifacts').doc(APP);
const NOW = Date.now();
const fx = peopleFixture(NOW, (ms) => Timestamp.fromMillis(ms));

// Auth accounts, backdated. A save-code student gets its synthetic email and a password provider.
const imported = fx.accounts.map((a) => ({
  uid: a.uid,
  ...(a.email ? { email: a.email } : {}),
  metadata: { creationTime: new Date(a.createdMs).toUTCString(), lastSignInTime: new Date(a.lastSignInMs).toUTCString() },
  ...(a.providers.includes('google.com') ? { providerData: [{ providerId: 'google.com', uid: `g-${a.uid}`, email: a.email }] } : {}),
}));
await auth.deleteUsers(imported.map((u) => u.uid)).catch(() => {});
const res = await auth.importUsers(imported);
if (res.failureCount) console.warn('importUsers failures:', res.errors.map((e) => `${e.index}: ${e.error.message}`).join('; '));

const w = db.bulkWriter();
fx.users.forEach(({ uid, ...d }) => w.set(root.collection('users').doc(uid), { lastLogin: Timestamp.fromMillis(NOW - 86400000), ...d }));
fx.classrooms.forEach(({ code, ...d }) => w.set(root.collection('classrooms').doc(code), d));
fx.members.forEach((m) => w.set(root.collection('classroom_members').doc(`${m.classroomCode}_${m.uid}`), m));
fx.sessions.forEach((s) => w.set(root.collection('sessions').doc(s.sessionId), s));
await w.close();

const loadCatalog = async () => (await import('../../functions/shared/insider-registry.mjs')).buildCatalog(require('../../functions/shared/modules-registry.json'));
const out = await createRollups({ db, appId: APP, FieldValue, loadCatalog, auth, log: console }).run({ by: 'seed-people' });
console.log(`seeded ${fx.users.length} profiles, ${fx.classrooms.length} classes; rollup wrote ${out.people} People rows in ${out.tookMs} ms`);
