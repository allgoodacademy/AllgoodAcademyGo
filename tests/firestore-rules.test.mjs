// Firestore security-rules tests. Run against the Firestore emulator:
//   node tests/firestore-rules.test.mjs
// (scripts/run-rules-tests.sh starts the emulator and invokes this.)
//
// The case this file exists for is GUEST SELF-PROMOTION: rules #4 and #6 used to decide
// "is this person a teacher" by reading role and classroomCode off the requester's own
// profile document, which rule #2 let them write. One merge write turned any signed-in
// visitor — including an anonymous guest — into a teacher with a full classroom roster.
import {
  initializeTestEnvironment, assertFails, assertSucceeds,
} from '@firebase/rules-unit-testing';
import { updateDoc,
  doc, getDoc, setDoc, deleteDoc, collection, collectionGroup, getDocs, query, where, orderBy, limit,
  writeBatch, Timestamp, serverTimestamp, addDoc, deleteField,
} from 'firebase/firestore';
import { readFileSync, readdirSync } from 'node:fs';

const APP = 'allgood-academy';
const U = (db, uid) => doc(db, 'artifacts', APP, 'users', uid);
const CLASS = (db, code) => doc(db, 'artifacts', APP, 'classrooms', code);
const PROGRESS = (db, uid, slug) => doc(db, 'artifacts', APP, 'users', uid, 'module_progress', slug);
const MEMBER = (db, code, uid) => doc(db, 'artifacts', APP, 'classroom_members', `${code}_${uid}`);
const PLAN = (db, uid) => doc(db, 'artifacts', APP, 'teacher_plans', uid);
const MARKER = (db, uid) => doc(db, 'artifacts', APP, 'teacher_free_class', uid);
// Mission Control's create-a-class write (since the Pro plan, 2026-11-25): the classroom and
// the teacher's free-class marker in ONE batch, so the class-create rule can see the marker
// with getAfter. A Pro teacher's later classes carry no marker (withMarker: false).
function createClass(db, uid, code, data, { withMarker = true } = {}) {
  const b = writeBatch(db);
  b.set(CLASS(db, code), { teacherUid: uid, createdAt: 2, ...data });
  if (withMarker) b.set(MARKER(db, uid), { firstClassCode: code, createdAt: 2 });
  return b.commit();
}

let passed = 0, failed = 0;
async function it(name, fn) {
  try { await fn(); console.log(`  ok   ${name}`); passed++; }
  catch (e) { console.log(`  FAIL ${name}\n       ${e.message.split('\n')[0]}`); failed++; }
}

const env = await initializeTestEnvironment({
  projectId: 'allgood-rules-test',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'), host: '127.0.0.1', port: 8080 },
});

// Seed: a real teacher who owns classroom KM7QPD, and a student in it.
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(CLASS(db, 'KM7QPD'), { teacherUid: 'teacher_1', teacherName: 'Ms Real', createdAt: 1 });
  await setDoc(U(db, 'teacher_1'), { role: 'teacher', classroomCode: 'KM7QPD', displayName: 'Ms Real', email: 't@school.org' });
  await setDoc(U(db, 'student_1'), { role: 'student', classroomCode: 'KM7QPD', displayName: 'Arctic Fox Trot', ageTier: 'under13', recruitCode: 'arctic-fox-trot' });
  await setDoc(PROGRESS(db, 'student_1', 'social-intelligence'), { highestUnlocked: 6 });
  await setDoc(U(db, 'guest_1'), { role: 'student', isGuest: true, displayName: 'Sunny Bear Glide' });
  // One doc in every collection Insider reads, so an allowed query returns a row rather
  // than being indistinguishable from a denied one.
  await setDoc(doc(db, 'artifacts', APP, 'messages', 'm1'), { senderUid: 'student_1', timestamp: 1 });
  await setDoc(doc(db, 'artifacts', APP, 'course_feedback', 'f1'), { uid: 'student_1', timestamp: 1, rating: 5 });
  await setDoc(doc(db, 'artifacts', APP, 'topic_selections', 't1'), { uid: 'student_1', timestamp: 1, category: 'Money', ageTier: 'under13' });
  await setDoc(doc(db, 'artifacts', APP, 'recruit_codes', 'arctic-fox-trot'), { uid: 'student_1' });
  await setDoc(doc(db, 'artifacts', APP, 'sessions', 's1'), { uid: 'student_1', module: 'social-intelligence', startedAt: 1 });
  await setDoc(doc(db, 'artifacts', APP, 'events', 'e1'), { uid: 'student_1', event: 'module_open', ts: 1 });
  await setDoc(doc(db, 'artifacts', APP, 'users', 'student_1', 'launches', 'l1'), { courseName: 'Digital Decisions' });
  await setDoc(doc(db, 'artifacts', APP, 'users', 'student_1', 'game_scores', 'g1'), { gameName: 'Social Intelligence', completed: true });
  await setDoc(doc(db, 'artifacts', APP, 'users', 'student_1', 'game_scores', 'g1', 'scenario_attempts', '0'), { score: 3 });

  // student_1 above is the LEGACY membership shape: a classroomCode on the profile and no
  // join-table document, because they joined before classroom_members existed. The two below
  // are the shapes joinClassroom() actually produces today, and the sessions grant has to
  // reach all three or time-on-task silently disappears for whoever is in the missing one.
  //
  //   member_1 — a normal modern join: classroom_members doc AND the mirrored classroomCode.
  //   multi_1  — the shape ONLY the join table can express: their profile classroomCode
  //              points at a second teacher's classroom (they joined that one later), so the
  //              legacy fallback cannot authorize teacher_1 and the join table must.
  await setDoc(CLASS(db, 'ZZ9XYZ'), { teacherUid: 'teacher_2', teacherName: 'Mr Other', createdAt: 1 });
  await setDoc(U(db, 'teacher_2'), { role: 'teacher', classroomCode: 'ZZ9XYZ', displayName: 'Mr Other', email: 'o@school.org' });
  await setDoc(U(db, 'member_1'), { role: 'student', classroomCode: 'KM7QPD', displayName: 'Nimble Otter Dash' });
  await setDoc(MEMBER(db, 'KM7QPD', 'member_1'), { classroomCode: 'KM7QPD', uid: 'member_1', joinedAt: 1 });
  await setDoc(doc(db, 'artifacts', APP, 'sessions', 's_member'), { uid: 'member_1', module: 'privacy-security', startedAt: 1, activeMs: 4000 });
  await setDoc(U(db, 'multi_1'), { role: 'student', classroomCode: 'ZZ9XYZ', displayName: 'Copper Heron Wave' });
  await setDoc(MEMBER(db, 'KM7QPD', 'multi_1'), { classroomCode: 'KM7QPD', uid: 'multi_1', joinedAt: 1 });
  await setDoc(doc(db, 'artifacts', APP, 'sessions', 's_multi'), { uid: 'multi_1', module: 'social-intelligence', startedAt: 1, activeMs: 7000 });
});

const guest = env.authenticatedContext('guest_1', { provider_id: 'anonymous' }).firestore();
const teacher = env.authenticatedContext('teacher_1', { email: 't@school.org' }).firestore();
const student = env.authenticatedContext('student_1').firestore();
const admin = env.authenticatedContext('admin_1', { email: 'balgood93@gmail.com', email_verified: true }).firestore();

console.log('\nTHE EXPLOIT — an anonymous guest must not become a teacher');
// MH2 (AA-150): a Classroom join is tagged on its own membership row, joinSource 'gc' and nothing else.
await it('student CAN join with joinSource gc on the membership (a Google Classroom link)', async () => {
  const kid = env.authenticatedContext('gc_kid_1').firestore();
  await assertSucceeds(setDoc(MEMBER(kid, 'KM7QPD', 'gc_kid_1'), { classroomCode: 'KM7QPD', uid: 'gc_kid_1', joinedAt: 1, joinSource: 'gc' }));
});
await it('student CANNOT put any other joinSource on a membership', async () => {
  const kid = env.authenticatedContext('gc_kid_2').firestore();
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'gc_kid_2'), { classroomCode: 'KM7QPD', uid: 'gc_kid_2', joinedAt: 1, joinSource: 'google' }));
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'gc_kid_2'), { classroomCode: 'KM7QPD', uid: 'gc_kid_2', joinedAt: 1, joinSource: { source: 'gc' } }));
});
await it('student CANNOT add any field beyond joinSource to a membership', async () => {
  const kid = env.authenticatedContext('gc_kid_3').firestore();
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'gc_kid_3'), { classroomCode: 'KM7QPD', uid: 'gc_kid_3', joinedAt: 1, joinSource: 'gc', googleEmail: 'x@y.z' }));
});
await it('guest CANNOT merge role:teacher + someone else\'s classroomCode onto its own profile', async () => {
  await assertFails(setDoc(U(guest, 'guest_1'), { role: 'teacher', classroomCode: 'KM7QPD' }, { merge: true }));
});
await it('guest CANNOT set role:teacher even for a classroom code that does not exist', async () => {
  await assertFails(setDoc(U(guest, 'guest_1'), { role: 'teacher', classroomCode: 'ZZZZZZ' }, { merge: true }));
});
await it('guest CANNOT read another student\'s profile', async () => {
  await assertFails(getDoc(U(guest, 'student_1')));
});
await it('guest CANNOT list the classroom roster', async () => {
  await assertFails(getDocs(query(collection(guest, 'artifacts', APP, 'users'),
    where('classroomCode', '==', 'KM7QPD'), where('role', '==', 'student'))));
});
await it('guest CANNOT read another student\'s module_progress', async () => {
  await assertFails(getDoc(PROGRESS(guest, 'student_1', 'social-intelligence')));
});
await it('guest CANNOT self-promote by writing role alone, without a classroomCode', async () => {
  await assertFails(setDoc(U(guest, 'guest_1'), { role: 'teacher' }, { merge: true }));
});

console.log('\nSTILL WORKS — the flows auth-core.js and the dashboard actually use');
await it('guest CAN write its own profile (startSession shape: a nickname, nothing else)', async () => {
  await assertSucceeds(setDoc(U(guest, 'guest_1'),
    { displayName: 'Swift Otter 42', email: null, isGuest: true, role: 'student', lastLogin: 1 }, { merge: true }));
});
await it('guest CAN write its own module_progress', async () => {
  await assertSucceeds(setDoc(PROGRESS(guest, 'guest_1', 'social-intelligence'), { highestUnlocked: 3 }));
});
await it('student CAN join a real classroom by code', async () => {
  await assertSucceeds(setDoc(U(student, 'student_1'), { classroomCode: 'KM7QPD' }, { merge: true }));
});
await it('an anonymous session CAN join with a class code + nickname (/join/ shape)', async () => {
  const nick = env.authenticatedContext('nick_1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertSucceeds(setDoc(MEMBER(nick, 'KM7QPD', 'nick_1'), { classroomCode: 'KM7QPD', uid: 'nick_1', joinedAt: 1 }));
  await assertSucceeds(setDoc(U(nick, 'nick_1'), { displayName: 'Maya', email: null, isGuest: true, role: 'student', classroomCode: 'KM7QPD' }, { merge: true }));
});
await it('...and CANNOT join a class code that does not exist', async () => {
  const nick = env.authenticatedContext('nick_2', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(MEMBER(nick, 'NOPE99', 'nick_2'), { classroomCode: 'NOPE99', uid: 'nick_2', joinedAt: 1 }));
  await assertFails(setDoc(U(nick, 'nick_2'), { displayName: 'Maya', role: 'student', classroomCode: 'NOPE99' }, { merge: true }));
});
// AA-151 (MC1): a nickname per class, on the membership.
await it('MC1: a student CAN store a nickname on their own membership, and change it on a re-join', async () => {
  const kid = env.authenticatedContext('mc1_kid', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertSucceeds(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', joinedAt: 1, nickname: 'Maya R' }));
  await assertSucceeds(setDoc(MEMBER(kid, 'ZZ9XYZ', 'mc1_kid'), { classroomCode: 'ZZ9XYZ', uid: 'mc1_kid', joinedAt: 2, nickname: 'Maya' }));
  await assertSucceeds(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 'Mayita' }, { merge: true }));
  await assertSucceeds(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 'x'.repeat(60) }, { merge: true }));
});
await it('MC1: ...and CANNOT store an empty, over-long or non-string nickname, or any other new field', async () => {
  const kid = env.authenticatedContext('mc1_kid', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: '' }, { merge: true }));
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 'x'.repeat(61) }, { merge: true }));
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 7 }, { merge: true }));
  await assertFails(setDoc(MEMBER(kid, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 'Maya', lastName: 'Rivera' }, { merge: true }));
});
await it('MC1: nobody CAN write a nickname on someone else\'s membership (not another student, not the teacher)', async () => {
  const other = env.authenticatedContext('mc1_other', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(MEMBER(other, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 'Rude' }, { merge: true }));
  await assertFails(setDoc(MEMBER(other, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_other', nickname: 'Rude' }, { merge: true }));
  await assertFails(setDoc(MEMBER(teacher, 'KM7QPD', 'mc1_kid'), { classroomCode: 'KM7QPD', uid: 'mc1_kid', nickname: 'Renamed' }, { merge: true }));
});
await it('MC1: each class\'s teacher CAN read the nickname on their own roster row, not the other class\'s', async () => {
  await assertSucceeds(getDoc(MEMBER(teacher, 'KM7QPD', 'mc1_kid')));
  await assertFails(getDoc(MEMBER(teacher, 'ZZ9XYZ', 'mc1_kid')));
});
await it('teacher CAN read a student profile in their own classroom', async () => {
  await assertSucceeds(getDoc(U(teacher, 'student_1')));
});
await it('teacher CAN list their own roster', async () => {
  await assertSucceeds(getDocs(query(collection(teacher, 'artifacts', APP, 'users'),
    where('classroomCode', '==', 'KM7QPD'), where('role', '==', 'student'))));
});
await it('teacher CAN read a student\'s module_progress in their own classroom', async () => {
  await assertSucceeds(getDoc(PROGRESS(teacher, 'student_1', 'social-intelligence')));
});

console.log('\nBECOME-A-TEACHER — a teacher sign-in (Google or email), never anonymous, classroom-first');
// Google signed in directly, and Google linked onto an earlier anonymous session (what
// AuthCore.teacherGoogleSignIn does when the browser already has one): both carry
// google.com in firebase.identities, which is what the rule reads.
const googleTeacher = env.authenticatedContext('gteach_1', { email: 'g@school.org', firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['1001'], email: ['g@school.org'] } } }).firestore();
const linkedTeacher = env.authenticatedContext('gteach_2', { email: 'l@school.org', firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['1002'] } } }).firestore();
const passwordUser = env.authenticatedContext('pw_1', { email: 'pw@school.org', firebase: { sign_in_provider: 'password', identities: { email: ['pw@school.org'] } } }).firestore();
await it('a Google-signed-in user CAN become teacher of a classroom they just created (Mission Control order)', async () => {
  await assertSucceeds(createClass(googleTeacher, 'gteach_1', 'NEWCODE', { teacherName: 'Ms Google' }));
  await assertSucceeds(setDoc(U(googleTeacher, 'gteach_1'), { role: 'teacher', classroomCode: 'NEWCODE' }, { merge: true }));
});
await it('...and so CAN an anonymous session that linked Google first', async () => {
  await assertSucceeds(createClass(linkedTeacher, 'gteach_2', 'LINK01', { teacherName: 'Mr Linked' }));
  await assertSucceeds(setDoc(U(linkedTeacher, 'gteach_2'), { role: 'teacher', classroomCode: 'LINK01' }, { merge: true }));
});
await it('...and that new teacher STILL cannot read the other classroom\'s roster', async () => {
  await assertFails(getDocs(query(collection(googleTeacher, 'artifacts', APP, 'users'),
    where('classroomCode', '==', 'KM7QPD'), where('role', '==', 'student'))));
  await assertFails(getDoc(U(googleTeacher, 'student_1')));
});
await it('an anonymous session CANNOT create a classroom', async () => {
  await assertFails(setDoc(CLASS(guest, 'ANON01'), { teacherUid: 'guest_1', teacherName: 'Sunny', createdAt: 2 }));
});
await it('an email/password teacher account CAN create a classroom and become its teacher', async () => {
  await assertSucceeds(createClass(passwordUser, 'pw_1', 'PASS01', { teacherName: 'Pw' }));
  await assertSucceeds(setDoc(U(passwordUser, 'pw_1'), { role: 'teacher', classroomCode: 'PASS01' }, { merge: true }));
});
await it('a token with some OTHER provider and no Google/email identity CANNOT create a classroom', async () => {
  const phoneOnly = env.authenticatedContext('ph_1', { firebase: { sign_in_provider: 'phone', identities: { phone: ['+15555550100'] } } }).firestore();
  await assertFails(setDoc(CLASS(phoneOnly, 'PHON01'), { teacherUid: 'ph_1', teacherName: 'Ph', createdAt: 2 }));
});
await it('an anonymous session CANNOT become teacher even of a classroom it owns', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(CLASS(ctx.firestore(), 'ANON02'), { teacherUid: 'guest_1', teacherName: 'Sunny', createdAt: 2 });
  });
  await assertFails(setDoc(U(guest, 'guest_1'), { role: 'teacher', classroomCode: 'ANON02' }, { merge: true }));
});
await it('an EXISTING teacher who never used Google still works: profile writes and assigning', async () => {
  // teacher_1's token has no google.com identity (they predate the teacher-sign-in rule).
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { displayName: 'Ms Real', lastLogin: 2 }, { merge: true }));
  await assertSucceeds(setDoc(CLASS(teacher, 'KM7QPD'), { lastReviewedAt: 2 }, { merge: true }));
  await assertSucceeds(getDocs(query(collection(teacher, 'artifacts', APP, 'users'),
    where('classroomCode', '==', 'KM7QPD'), where('role', '==', 'student'))));
});
await it('user CANNOT hijack an existing classroom by overwriting its teacherUid', async () => {
  await assertFails(setDoc(CLASS(guest, 'KM7QPD'), { teacherUid: 'guest_1' }, { merge: true }));
});

console.log('\nCROSS-TENANT — a real teacher of one classroom is not a teacher of another');
await it('teacher_1 CANNOT read a student in a classroom they do not own', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'OTHER1'), { teacherUid: 'teacher_2' });
    await setDoc(U(db, 'student_2'), { role: 'student', classroomCode: 'OTHER1', displayName: 'Bold Owl Dash' });
  });
  await assertFails(getDoc(U(teacher, 'student_2')));
});

console.log('\nROSTER LIST — the query Mission Control actually loads with (rule #4 list path)');
// Why this section exists: `list` and `get` used to share one condition on rule #4, and that
// condition takes the `{userId}` path wildcard. On a LIST the rule is matched against the
// COLLECTION, so `{userId}` is unbound — null — and every branch raised a null-value error
// before returning a verdict. `list` was therefore denied for every teacher, Mission Control
// loads by listing the roster, and the page died with a full-page permission error in
// production. The suite did not catch it because it only ever tested per-document `get`,
// which was never broken. Everything below tests the QUERY.
const rosterQuery = (db, code) => getDocs(query(collection(db, 'artifacts', APP, 'users'),
  where('classroomCode', '==', code), where('role', '==', 'student')));

// A brand-new teacher with a freshly created classroom and ZERO students — the exact state
// the production failure was reported from. An empty result must come back as an empty
// result, not as a denial: there is no document for the rule to pass or fail on, so this is
// the one case a per-document condition can never be rescued by seeding data.
await it('a brand-new teacher with an EMPTY classroom CAN list their roster', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'EMPTY1'), { teacherUid: 'teacher_empty', teacherName: 'Ms New', createdAt: 1 });
    await setDoc(U(db, 'teacher_empty'), { role: 'teacher', classroomCode: 'EMPTY1', displayName: 'Ms New' });
  });
  const newTeacher = env.authenticatedContext('teacher_empty', { email: 'new@school.org' }).firestore();
  const snap = await assertSucceeds(rosterQuery(newTeacher, 'EMPTY1'));
  if (snap.docs.length !== 0) throw new Error(`expected an empty roster, got ${snap.docs.length}`);
});

await it('a teacher WITH students lists them, and gets every member back', async () => {
  const snap = await assertSucceeds(rosterQuery(teacher, 'KM7QPD'));
  const uids = snap.docs.map((d) => d.id).sort();
  // student_1 (legacy: classroomCode only) and member_1 (modern: mirrored code + join doc)
  // both carry classroomCode KM7QPD on their profile, so both are reachable by this query.
  // multi_1 is deliberately NOT here — their profile code points at ZZ9XYZ — and is covered
  // by the join-table case below.
  for (const want of ['member_1', 'student_1']) {
    if (!uids.includes(want)) throw new Error(`roster missing ${want}: got ${uids.join(',')}`);
  }
});

// The list path reaches legacy/mirrored members only. Anyone the join table alone can
// express is discovered from classroom_members and read with a per-document get, where the
// wildcard IS bound — so the two paths together have to cover the whole roster, and this
// asserts the half the query cannot see is still reachable the other way.
await it('a join-table-only member is NOT in the query but IS readable by get', async () => {
  const snap = await assertSucceeds(rosterQuery(teacher, 'KM7QPD'));
  if (snap.docs.map((d) => d.id).includes('multi_1')) {
    throw new Error('multi_1 should not match a query on their own classroomCode');
  }
  await assertSucceeds(getDocs(query(collection(teacher, 'artifacts', APP, 'classroom_members'),
    where('classroomCode', '==', 'KM7QPD'))));
  await assertSucceeds(getDoc(U(teacher, 'multi_1')));
});

// The negative case, proven by a real denied query rather than asserted in a comment.
await it('a teacher CANNOT list the roster of a classroom they do not teach', async () => {
  await assertFails(rosterQuery(teacher, 'ZZ9XYZ'));
});
await it('the other classroom\'s teacher CANNOT list THIS roster either', async () => {
  const other = env.authenticatedContext('teacher_2', { email: 'o@school.org' }).firestore();
  await assertSucceeds(rosterQuery(other, 'ZZ9XYZ'));
  await assertFails(rosterQuery(other, 'KM7QPD'));
});
await it('a guest CANNOT list any roster, including one that exists', async () => {
  await assertFails(rosterQuery(guest, 'KM7QPD'));
});
await it('a student CANNOT list the roster of their own classroom', async () => {
  await assertFails(rosterQuery(student, 'KM7QPD'));
});

// "Rules are not filters": the grant is per returned document, so a query that widens past
// what the rule allows must fail outright rather than quietly returning the allowed subset.
await it('a teacher CANNOT drop the classroomCode filter and enumerate all students', async () => {
  await assertFails(getDocs(query(collection(teacher, 'artifacts', APP, 'users'),
    where('role', '==', 'student'))));
});
await it('a teacher CANNOT drop the role filter (their own teacher profile would come back)', async () => {
  await assertFails(getDocs(query(collection(teacher, 'artifacts', APP, 'users'),
    where('classroomCode', '==', 'KM7QPD'))));
});
await it('a teacher CANNOT list the users collection unfiltered', async () => {
  await assertFails(getDocs(collection(teacher, 'artifacts', APP, 'users')));
});

// Document-access budget. The rule resolves classroomOwnedBy against the SAME classroom path
// for every document the query returns, and rules cache lookups per path within a request,
// so this is O(1) accesses however wide the roster is. A rule doing a get() per returned
// document would pass at 1 student and start failing somewhere past a handful — quietly, and
// only in the classrooms big enough to hit it, which is the failure mode rule #10b describes.
await it('a WIDE roster still lists — the grant is O(1) document accesses, not O(students)', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'BIG001'), { teacherUid: 'teacher_big', teacherName: 'Mr Big', createdAt: 1 });
    await setDoc(U(db, 'teacher_big'), { role: 'teacher', classroomCode: 'BIG001', displayName: 'Mr Big' });
    for (let i = 0; i < 30; i++) {
      await setDoc(U(db, `big_${i}`), { role: 'student', classroomCode: 'BIG001', displayName: `Agent ${i}` });
    }
  });
  const bigTeacher = env.authenticatedContext('teacher_big', { email: 'big@school.org' }).firestore();
  const snap = await assertSucceeds(rosterQuery(bigTeacher, 'BIG001'));
  if (snap.docs.length !== 30) throw new Error(`expected 30 students, got ${snap.docs.length}`);
});

// The self-assertion that rule #2's hardening was about. A guest can put a classroomCode on
// their OWN profile (that is join-by-code), which lands them on that roster — and must still
// buy them nothing: they cannot read the roster, and they cannot read a classmate.
// Runs as its own uid rather than reusing guest_1: joining KM7QPD by code genuinely makes
// this account a member of that roster, and the shared guest context is asserted against
// elsewhere in this file.
await it('a student writing a classroomCode onto their own profile gains no read access', async () => {
  const joiner = env.authenticatedContext('joiner_1', { provider_id: 'anonymous' }).firestore();
  await assertSucceeds(setDoc(U(joiner, 'joiner_1'),
    { role: 'student', classroomCode: 'KM7QPD', displayName: 'Keen Lynx Turn' }, { merge: true }));
  await assertFails(rosterQuery(joiner, 'KM7QPD'));
  await assertFails(getDoc(U(joiner, 'student_1')));
});

console.log('\nPER-STUDENT EXTRAS — only the teacher assigns, only the student and teacher read (rule #6c)');
// Why this collection exists at all: the obvious design is a map on the classroom document,
// and rule #5 grants `get` there to ANY signed-in user (so a student can validate a code
// before joining). Per-student assignments there would be readable by every classmate. The
// tests below are what keep that boundary honest.
const ASSIGN = (db, code, uid) => doc(db, 'artifacts', APP, 'classroom_assignments', `${code}_${uid}`);
const assignmentsFor = (db, code) => getDocs(query(
  collection(db, 'artifacts', APP, 'classroom_assignments'), where('classroomCode', '==', code)));
const extrasDoc = (code, uid, modules = ['money-as-a-skill'], games = []) =>
  ({ classroomCode: code, uid, modules, games, updatedAt: 1 });

await it('a teacher CAN assign an extra module to one of their own students', async () => {
  await assertSucceeds(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'), extrasDoc('KM7QPD', 'student_1')));
});
await it('...and re-saving it is an ordinary idempotent update, not a second create', async () => {
  await assertSucceeds(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'),
    extrasDoc('KM7QPD', 'student_1', ['money-as-a-skill', 'reading-the-room'], ['money-moves']), { merge: true }));
});
await it('a teacher CAN read back one student\'s extras', async () => {
  const snap = await assertSucceeds(getDoc(ASSIGN(teacher, 'KM7QPD', 'student_1')));
  if (!snap.exists()) throw new Error('expected the assignment document to exist');
});
await it('a teacher CAN list every extra assignment in their own classroom', async () => {
  const snap = await assertSucceeds(assignmentsFor(teacher, 'KM7QPD'));
  if (!snap.docs.length) throw new Error('expected at least one assignment row');
});
await it('...and that list works for a classroom with NO extras assigned yet', async () => {
  // The rule #4 failure mode in miniature: a list whose condition touched the {assignmentId}
  // wildcard would error on null before returning a verdict, and an empty result is the case
  // seeding data can never rescue.
  const newTeacher = env.authenticatedContext('teacher_empty', { email: 'new@school.org' }).firestore();
  const snap = await assertSucceeds(assignmentsFor(newTeacher, 'EMPTY1'));
  if (snap.docs.length !== 0) throw new Error(`expected no rows, got ${snap.docs.length}`);
});

await it('the STUDENT can read their own extras', async () => {
  await assertSucceeds(getDoc(ASSIGN(student, 'KM7QPD', 'student_1')));
});
await it('a student CANNOT read a CLASSMATE\'s extras', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(ASSIGN(ctx.firestore(), 'KM7QPD', 'member_1'), extrasDoc('KM7QPD', 'member_1'));
  });
  await assertFails(getDoc(ASSIGN(student, 'KM7QPD', 'member_1')));
});
await it('a student CANNOT enumerate the classroom\'s assignments to see everyone\'s', async () => {
  await assertFails(assignmentsFor(student, 'KM7QPD'));
});
await it('a guest CANNOT read a student\'s extras, or list them', async () => {
  await assertFails(getDoc(ASSIGN(guest, 'KM7QPD', 'student_1')));
  await assertFails(assignmentsFor(guest, 'KM7QPD'));
});

// The write side is the mirror image of #6b: a membership is the student's act, an
// assignment is the teacher's and nobody else's.
await it('a student CANNOT assign work to THEMSELVES', async () => {
  await assertFails(setDoc(ASSIGN(student, 'KM7QPD', 'student_1'),
    extrasDoc('KM7QPD', 'student_1', ['ddc'])));
});
await it('a student CANNOT assign work to a CLASSMATE', async () => {
  await assertFails(setDoc(ASSIGN(student, 'KM7QPD', 'member_1'), extrasDoc('KM7QPD', 'member_1')));
});
await it('a guest CANNOT assign work to anyone', async () => {
  await assertFails(setDoc(ASSIGN(guest, 'KM7QPD', 'student_1'), extrasDoc('KM7QPD', 'student_1')));
});
await it('a teacher of ANOTHER classroom cannot assign into this one, or read its extras', async () => {
  const other = env.authenticatedContext('teacher_2', { email: 'o@school.org' }).firestore();
  await assertFails(setDoc(ASSIGN(other, 'KM7QPD', 'student_1'), extrasDoc('KM7QPD', 'student_1')));
  await assertFails(getDoc(ASSIGN(other, 'KM7QPD', 'student_1')));
  await assertFails(assignmentsFor(other, 'KM7QPD'));
});

// Shape constraints. The doc ID is pinned so a teacher cannot file one student's extras
// under another's ID, and the field list is closed so this document can never grow a field
// something else authorizes on.
await it('the document ID must match the classroomCode + uid it claims', async () => {
  await assertFails(setDoc(doc(teacher, 'artifacts', APP, 'classroom_assignments', 'KM7QPD_wrong'),
    extrasDoc('KM7QPD', 'student_1')));
});
await it('a field outside the allowed set is DENIED', async () => {
  await assertFails(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'),
    { ...extrasDoc('KM7QPD', 'student_1'), role: 'teacher' }));
});
await it('modules and games must both be lists', async () => {
  await assertFails(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'),
    { classroomCode: 'KM7QPD', uid: 'student_1', modules: 'money-as-a-skill', games: [], updatedAt: 1 }));
});
await it('an unbounded module list is DENIED', async () => {
  await assertFails(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'),
    extrasDoc('KM7QPD', 'student_1', Array.from({ length: 101 }, (_, i) => `m${i}`))));
});
// Due dates (AA-58): an optional `due` map on the extras doc, item id -> 'YYYY-MM-DD'.
await it('a teacher CAN give one student\'s extra a due date (due map)', async () => {
  await assertSucceeds(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'),
    { ...extrasDoc('KM7QPD', 'student_1'), due: { 'money-as-a-skill': '2026-12-12' } }));
});
await it('...and an extras doc with no due map still saves (older docs keep validating)', async () => {
  await assertSucceeds(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'), extrasDoc('KM7QPD', 'student_1')));
});
await it('due must be a map, not a list or a string', async () => {
  await assertFails(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'), { ...extrasDoc('KM7QPD', 'student_1'), due: ['2026-12-12'] }));
  await assertFails(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'), { ...extrasDoc('KM7QPD', 'student_1'), due: '2026-12-12' }));
});
await it('an unbounded due map is DENIED', async () => {
  await assertFails(setDoc(ASSIGN(teacher, 'KM7QPD', 'student_1'),
    { ...extrasDoc('KM7QPD', 'student_1'), due: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`m${i}`, '2026-12-12'])) }));
});
await it('a student CANNOT give themselves (or move) a due date', async () => {
  await assertFails(setDoc(ASSIGN(student, 'KM7QPD', 'student_1'),
    { ...extrasDoc('KM7QPD', 'student_1'), due: { 'money-as-a-skill': '2027-06-01' } }));
});
await it('the class doc\'s assignedDue map: the teacher CAN set and clear it, a student CANNOT', async () => {
  const CLS = (db) => doc(db, 'artifacts', APP, 'classrooms', 'KM7QPD');
  await assertSucceeds(setDoc(CLS(teacher), { assignedDue: { 'money-as-a-skill': '2026-12-12' } }, { merge: true }));
  await assertSucceeds(setDoc(CLS(teacher), { assignedDue: { 'money-as-a-skill': deleteField() } }, { merge: true }));
  await assertFails(setDoc(CLS(student), { assignedDue: { 'money-as-a-skill': '2027-06-01' } }, { merge: true }));
});
await it('a teacher CAN clear a student\'s extras by deleting the row', async () => {
  await assertSucceeds(deleteDoc(ASSIGN(teacher, 'KM7QPD', 'member_1')));
});
await it('a student CANNOT delete their own extras to unassign themselves', async () => {
  await assertFails(deleteDoc(ASSIGN(student, 'KM7QPD', 'student_1')));
});

console.log('\nMISSION CONTROL — a teacher reads their own students\' telemetry sessions, nobody else\'s');
const SESSIONS = (db) => collection(db, 'artifacts', APP, 'sessions');
// The page queries one uid at a time on purpose: pinned to a single uid the rule's user and
// classroom lookups resolve the same two paths for every document returned, so the query
// stays inside the ten-document-access budget however many sessions that student has.
const sessionsFor = (db, uid) => getDocs(query(SESSIONS(db), where('uid', '==', uid)));

await it('teacher CAN read a session belonging to a student in their own classroom', async () => {
  await assertSucceeds(sessionsFor(teacher, 'student_1'));
});
await it('...and that read actually returns the row, not an empty allowed result', async () => {
  const snap = await sessionsFor(teacher, 'student_1');
  if (snap.empty) throw new Error('query allowed but returned nothing — the grant is not matching');
});
await it('teacher CAN read the sessions of a student who joined via classroom_members', async () => {
  // The legacy classroomCode fallback would also authorize this one, so it is the weaker of
  // the two modern cases — but it is the shape almost every real member has, and nothing
  // covered it before.
  const snap = await sessionsFor(teacher, 'member_1');
  if (snap.empty) throw new Error('query allowed but returned nothing — the join-table grant is not matching');
});
await it('teacher CAN read sessions of a member whose OWN classroomCode points elsewhere', async () => {
  // The case that isolates the join table: multi_1's profile says classroom ZZ9XYZ, which
  // teacher_1 does not own, so isLegacySingleClassroomStudent() must fail and the read can
  // only succeed through classroom_members. If this denies, a teacher loses time-on-task for
  // every agent who belongs to more than one Task Force.
  const snap = await sessionsFor(teacher, 'multi_1');
  if (snap.empty) throw new Error('query allowed but returned nothing — the join-table grant is not matching');
});
await it('the OTHER classroom\'s teacher CANNOT read those sessions without a membership', async () => {
  // teacher_2 owns ZZ9XYZ and multi_1's profile names that code, but multi_1 has no
  // classroom_members doc for it — so the join table denies and the legacy fallback is the
  // only thing that could allow it. Pins the blast radius of the fallback staying in place.
  await assertFails(sessionsFor(env.authenticatedContext('teacher_2', { email: 'o@school.org' }).firestore(), 'member_1'));
});
await it('teacher CAN still read a session with many documents for one student', async () => {
  // Guards the document-access budget: the rule must not re-resolve its lookups per row.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (let i = 0; i < 12; i++) {
      await setDoc(doc(db, 'artifacts', APP, 'sessions', `bulk_${i}`), { uid: 'student_1', module: 'privacy-security', startedAt: i, activeMs: 1000 });
    }
  });
  const snap = await sessionsFor(teacher, 'student_1');
  if (snap.size < 12) throw new Error(`expected at least 12 sessions, got ${snap.size}`);
});
await it('teacher CANNOT read sessions of a student in a classroom they do not own', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'artifacts', APP, 'sessions', 's_other'), { uid: 'student_2', module: 'digital-citizenship', startedAt: 1 });
  });
  await assertFails(sessionsFor(teacher, 'student_2'));
});
await it('teacher CANNOT enumerate the whole sessions collection', async () => {
  // The grant is per-student by construction; an unfiltered list must stay admin-only.
  await assertFails(getDocs(SESSIONS(teacher)));
});
await it('teacher CANNOT read another TEACHER\'s own sessions', async () => {
  // The rule requires the session owner to be role:'student', so a teacher's own module
  // visits are not readable by a peer even inside the same classroom.
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'artifacts', APP, 'sessions', 's_teach'), { uid: 'teacher_1', module: 'ddc', startedAt: 1 });
  });
  await assertFails(sessionsFor(teacher, 'teacher_1'));
});
await it('a guest CANNOT read a student\'s sessions by pinning the uid', async () => {
  await assertFails(sessionsFor(guest, 'student_1'));
});
await it('a student CANNOT read a classmate\'s sessions', async () => {
  await assertFails(sessionsFor(student, 'student_2'));
});
await it('teacher still CANNOT write or delete a session', async () => {
  await assertFails(setDoc(doc(teacher, 'artifacts', APP, 'sessions', 's1'), { uid: 'student_1', activeMs: 999 }, { merge: true }));
});
console.log('\nRETIRED game_sessions — the four games write through the shared pipe now');
// The root-level `game_sessions` collection and its two match blocks were deleted when the
// games moved onto /js/telemetry.js. Nothing writes there any more, and the catch-all deny
// at the bottom of firestore.rules must be what answers anything that tries.
const GAME_SESSION = (db) => doc(db, 'game_sessions', 'anything');
await it('a signed-in student CANNOT create a game_sessions document any more', async () => {
  await assertFails(setDoc(GAME_SESSION(student), {
    game: 'read-the-signal', sessionId: 's', uid: 'student_1', scenariosPlayed: 10, correct: 7,
  }));
});
await it('a guest CANNOT create one either', async () => {
  await assertFails(setDoc(GAME_SESSION(guest), { game: 'money-moves', uid: 'guest_1' }));
});
await it('a teacher CANNOT read game_sessions (the old rule 11b grant is gone)', async () => {
  await assertFails(getDocs(query(collection(teacher, 'game_sessions'), where('uid', '==', 'student_1'))));
});
await it('a game session IS recordable at the shared path instead', async () => {
  // The replacement path, exercised the way telemetry.js writes it — including the
  // `summary` map the games attach, which is what Mission Control reads back.
  await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'sessions', 'game_s1'), {
    uid: 'student_1', module: 'read-the-signal', gameName: 'Read the Signal', startedAt: 1,
    summary: { game: 'read-the-signal', scenariosPlayed: 10, correct: 7, categories: { phishing: { played: 5, correct: 2 } } },
  }));
});
await it('...and a choice event carrying a skill tag is accepted by the events rule', async () => {
  await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'events', 'game_e1'), {
    uid: 'student_1', module: 'read-the-signal', gameName: 'Read the Signal',
    sessionId: 'game_s1', event: 'choice', step: 3,
    meta: { scenarioIndex: 2, correct: false, category: 'phishing' }, ts: 1, clientTs: 1,
  }));
});

await it('a Pattern Lab session and event are accepted, carrying the `stream` tag', async () => {
  // Ticket 5: Pattern Lab writes through the SAME pipe, tagged so Insider can exclude it.
  // Rule #11's hasOnly() allowlist is what decides whether a new top-level field is
  // writable at all — a `stream` missing from that list would be denied in production
  // with nothing but a console warning, and the calibration data would silently be zero.
  await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'sessions', 'pl_s1'), {
    uid: 'student_1', module: 'pattern-lab', gameName: 'Pattern Lab', stream: 'pattern-lab',
    startedAt: 1, stepsTotal: 9,
    summary: { stream: 'pattern-lab', grade: 6, itemsAnswered: 9, bySubtest: { 'number-series': { served: 1, correct: 1 } } },
  }));
  await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'events', 'pl_e1'), {
    uid: 'student_1', module: 'pattern-lab', gameName: 'Pattern Lab', stream: 'pattern-lab',
    sessionId: 'pl_s1', event: 'choice', step: 3,
    meta: { itemId: 'ns-04', subtest: 'number-series', level: 13, correct: false, chosen: 2, answer: 1 },
    ts: 1, clientTs: 1,
  }));
});

// THE REPORTING CONTRACT v1 (AA-80): an event's meta carries only allowlisted keys
// (public/js/event-meta.js; firestore.rules #11 META KEYS), each a short string, a number, a
// boolean or null, so no typed text can ride along. A few named keys may hold a short list or
// a flat map. telemetry.js cleans meta to this shape (cleanMeta) before writing.
console.log('\nEVENTS META (AA-80) — allowlisted keys, simple values');
const { cleanMeta, META } = await import('../public/js/event-meta.js');
const EV = (id, meta, extra = {}) => setDoc(doc(student, 'artifacts', APP, 'events', id), {
  schema: 1, uid: 'student_1', module: 'test-lab', gameName: 'Test Lab', stream: 'core',
  sessionId: 's_meta', event: 'choice', step: 1, meta, ts: 1, clientTs: 1, ...extra,
});
await it('an allowlisted key passes (with schema: 1)', async () => {
  await assertSucceeds(EV('meta_ok', { scenarioIndex: 2, choiceIndex: 1, score: 3, correct: true, category: 'phishing', labVersion: null }));
});
await it('an unknown key fails', async () => {
  await assertFails(EV('meta_unknown', { scenarioIndex: 2, studentNote: 'hi' }));
});
await it('a long string fails (at most 120 characters)', async () => {
  await assertSucceeds(EV('meta_120', { question: 'x'.repeat(META.maxString) }));
  await assertFails(EV('meta_121', { question: 'x'.repeat(META.maxString + 1) }));
});
await it('a list or a map fails on a key not named for one; passes on one that is', async () => {
  await assertFails(EV('meta_list_bad', { question: ['a', 'b'] }));
  await assertFails(EV('meta_map_bad', { question: { a: 1 } }));
  await assertSucceeds(EV('meta_list_ok', { cardsReal: [true, false], techniques: ['urgency'] }));
  await assertSucceeds(EV('meta_map_ok', { picks: { a: 'ser', b: 'estar' } }));
  await assertFails(EV('meta_list_long', { items: Array.from({ length: META.maxList + 1 }, (_, i) => i) }));
});
await it(`more than ${META.maxKeys} keys fails`, async () => {
  const keys = META.keys.filter((k) => !META.listKeys.includes(k) && !META.mapKeys.includes(k));
  const meta = (n) => Object.fromEntries(keys.slice(0, n).map((k) => [k, 1]));
  await assertSucceeds(EV('meta_max', meta(META.maxKeys)));
  await assertFails(EV('meta_over', meta(META.maxKeys + 1)));
});
await it('the rules\' copy of the allowlist is the one in public/js/event-meta.js (a key from each end of it passes)', async () => {
  await assertSucceeds(EV('meta_first', { [META.keys[0]]: 1, [META.keys[META.keys.length - 1]]: 'x' }));
});
await it(`the largest meta telemetry.js can write passes: ${META.maxKeys} keys, ${META.maxStructured} of them lists or maps`, async () => {
  // The rules engine's per-request expression budget is the real ceiling (see firestore.rules #11).
  const plainKeys = META.keys.filter((k) => !META.listKeys.includes(k) && !META.mapKeys.includes(k));
  const structured = [...META.mapKeys, ...META.listKeys].slice(0, META.maxStructured);
  const meta = {};
  for (const k of structured) meta[k] = META.mapKeys.includes(k) ? { a: 'x'.repeat(META.maxString) } : ['x'.repeat(META.maxString)];
  for (const k of plainKeys.slice(-(META.maxKeys - structured.length))) meta[k] = 'x'.repeat(META.maxString);
  if (Object.keys(meta).length !== META.maxKeys) throw new Error('the fixture should have maxKeys keys');
  await assertSucceeds(EV('meta_biggest', meta));
});
await it('meta must be a map, and schema a number', async () => {
  await assertFails(EV('meta_string', 'free text'));
  await assertFails(EV('schema_str', { score: 1 }, { schema: 'v1' }));
});
await it('what telemetry.js writes always passes: cleanMeta of a messy meta', async () => {
  const messy = {
    scenarioIndex: 1, choiceIndex: 0, score: 3, question: 'q'.repeat(400), studentNote: 'typed', nested: { a: 1 },
    res: [{ pick: 1, right: true }, { pick: 2, right: false }], flags: { hits: 2, extras: 0, flagged: ['a', 'b'] },
    picks: { a: 'ser' }, cardsReal: [true], q: 'how do I assign', missing: undefined,
  };
  await assertSucceeds(EV('meta_clean', cleanMeta(messy)));
});
await it('an event without meta still passes (nothing to check)', async () => {
  await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'events', 'meta_none'), { uid: 'student_1', module: 'test-lab', event: 'module_open', ts: 1 }));
});

await it('teacher CAN read a classroom student\'s scenario_attempts (the drill-down)', async () => {
  // Rule #6 already covers this; asserted here because Mission Control's step-by-step
  // breakdown is unreadable without it, and #6 is the rule a future roster change is most
  // likely to touch.
  await assertSucceeds(getDocs(collection(teacher, 'artifacts', APP, 'users', 'student_1', 'game_scores', 'g1', 'scenario_attempts')));
});

// Insider (public/insider/index.html) is one Promise.all of ten reads. A source the rules
// deny does not fail loudly — safe() swallows it, the page renders with that source empty,
// and the amber strip is the only tell. `users` was denied for two days after the privilege
// fix split rule #2, because the admin's list grant had been riding on that rule's
// zero-segment {document=**} match. So assert every source, not just the interesting ones.
console.log('\nINSIDER — the admin allowlist can read every source loadEverything() asks for');
// COURSE FEEDBACK (RT3, AA-105): one document per student per module, {uid}_{slug}, written
// with set(…, merge); the last save wins. Create and update only your own id and uid; an
// update may change only rating, source and updatedAt. Stars only (AA-193): no comment. Read and delete: admin only.
console.log('\nCOURSE FEEDBACK — one rating per student per module, last save wins');
const FB = (db, id) => doc(db, 'artifacts', APP, 'course_feedback', id);
const fbRow = (uid, extra = {}) => ({ uid, name: 'Anonymous', gameName: 'El Mundial', rating: 4, feedback: '', source: 'lesson', timestamp: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
await it('a student CAN create their own rating at {uid}_{slug}', async () => {
  await assertSucceeds(setDoc(FB(student, 'student_1_el-mundial'), fbRow('student_1'), { merge: true }));
});
await it('a student CAN change their own rating (4 → 5) on the same document', async () => {
  await assertSucceeds(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'student_1', gameName: 'El Mundial', rating: 5, source: 'lesson', updatedAt: serverTimestamp() }, { merge: true }));
});
await it('AA-193: a student CANNOT add a comment to their own rating', async () => {
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'student_1', gameName: 'El Mundial', rating: 5, feedback: 'Me gustó', source: 'lesson', updatedAt: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'student_1', feedback: 'Me gustó' }, { merge: true }));
});
await it('AA-193: a student CANNOT create a rating that carries a comment, in any field', async () => {
  const id = 'student_1_la-selva', g = { gameName: 'La selva' };
  await assertFails(setDoc(FB(student, id), fbRow('student_1', { ...g, feedback: 'hello' }), { merge: true }));
  await assertFails(setDoc(FB(student, id), fbRow('student_1', { ...g, feedback: 'hello', rating: null }), { merge: true }));
  await assertFails(setDoc(FB(student, id), fbRow('student_1', { ...g, comment: 'hello' }), { merge: true }));
  await assertFails(setDoc(FB(student, id), fbRow('student_1', { ...g, source: 'I liked it' }), { merge: true }));
  await assertFails(setDoc(FB(student, id), fbRow('student_1', { ...g, name: 'x'.repeat(101) }), { merge: true }));
  await assertFails(setDoc(FB(student, id), fbRow('student_1', { gameName: 'x'.repeat(101) }), { merge: true }));
  for (const rating of [0, 6, 2.5, null, 'five']) await assertFails(setDoc(FB(student, id), fbRow('student_1', { ...g, rating }), { merge: true }));
  await assertSucceeds(setDoc(FB(student, id), fbRow('student_1', g), { merge: true }));
});
await it('AA-193: a comment saved before is kept when the student changes the star, and cannot be edited', async () => {
  await env.withSecurityRulesDisabled((ctx) => setDoc(FB(ctx.firestore(), 'student_1_old-one'), { uid: 'student_1', name: 'A', gameName: 'Old One', rating: null, feedback: 'from before', source: 'lesson', timestamp: 1, updatedAt: 1 }));
  await assertSucceeds(setDoc(FB(student, 'student_1_old-one'), { uid: 'student_1', gameName: 'Old One', rating: 3, source: 'lesson', updatedAt: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(FB(student, 'student_1_old-one'), { uid: 'student_1', rating: 3, feedback: 'new words' }, { merge: true }));
  if ((await getDoc(FB(admin, 'student_1_old-one'))).data().feedback !== 'from before') throw new Error('the old comment changed');
});
await it('a guest (anonymous) CAN create and update their own', async () => {
  await assertSucceeds(setDoc(FB(guest, 'guest_1_take-the-bait'), fbRow('guest_1', { gameName: 'Take the Bait', source: 'end-prompt' }), { merge: true }));
  await assertSucceeds(setDoc(FB(guest, 'guest_1_take-the-bait'), { uid: 'guest_1', gameName: 'Take the Bait', rating: 2, source: 'end-prompt', updatedAt: serverTimestamp() }, { merge: true }));
});
await it('a student CANNOT create a rating under another student\'s id', async () => {
  await assertFails(setDoc(FB(guest, 'student_1_el-viaje'), fbRow('guest_1'), { merge: true }));
});
await it('a student CANNOT create one at their own id with another uid in it', async () => {
  await assertFails(setDoc(FB(guest, 'guest_1_el-viaje'), fbRow('student_1'), { merge: true }));
});
await it('a student CANNOT change another student\'s rating', async () => {
  await assertFails(setDoc(FB(guest, 'student_1_el-mundial'), { uid: 'student_1', gameName: 'El Mundial', rating: 1, source: 'lesson', updatedAt: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(FB(guest, 'student_1_el-mundial'), { uid: 'guest_1', rating: 1 }, { merge: true }));
});
await it('a student CANNOT squat on a longer uid\'s prefix (id suffix is a slug, no underscore)', async () => {
  const s = env.authenticatedContext('student').firestore();
  await assertFails(setDoc(FB(s, 'student_1_the-dig'), fbRow('student'), { merge: true }));
});
await it('a random id (the pre-RT3 addDoc shape) is no longer accepted', async () => {
  await assertFails(addDoc(collection(student, 'artifacts', APP, 'course_feedback'), fbRow('student_1')));
  await assertFails(setDoc(FB(student, 'f2'), fbRow('student_1')));
});
await it('an update CANNOT change uid', async () => {
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'guest_1' }, { merge: true }));
});
await it('an update CANNOT change gameName', async () => {
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'student_1', gameName: 'El Viaje', rating: 3 }, { merge: true }));
});
await it('an update CANNOT rewrite the first-save timestamp or the name', async () => {
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'student_1', rating: 3, timestamp: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), { uid: 'student_1', rating: 3, name: 'Someone' }, { merge: true }));
});
await it('the full first-save row on an EXISTING doc is refused (AuthCore then retries as an update)', async () => {
  await assertFails(setDoc(FB(student, 'student_1_el-mundial'), fbRow('student_1', { rating: 3 }), { merge: true }));
});
await it('a student CANNOT update a pre-RT3 random-id row, even their own', async () => {
  await assertFails(setDoc(FB(student, 'f1'), { uid: 'student_1', rating: 1 }, { merge: true }));
});
await it('a student CANNOT read or delete their own rating; an admin can', async () => {
  await assertFails(getDoc(FB(student, 'student_1_el-mundial')));
  await assertFails(deleteDoc(FB(student, 'student_1_el-mundial')));
  await assertFails(getDocs(collection(student, 'artifacts', APP, 'course_feedback')));
  const got = await assertSucceeds(getDoc(FB(admin, 'student_1_el-mundial')));
  if (got.data().rating !== 5 || got.data().feedback !== '') throw new Error('expected rating 5 and no comment');
});
await it('a signed-out visitor CANNOT write a rating', async () => {
  const anon = env.unauthenticatedContext().firestore();
  await assertFails(setDoc(FB(anon, 'student_1_x'), fbRow('student_1'), { merge: true }));
});

// WHAT STUDENTS THOUGHT (2026-12-29, /js/opina.js, docs/ratings.md): the reasons on a rating, and a thumb per activity.
console.log('\nTHUMBS AND REASONS: fixed values only, your own only, read by nobody but an admin');
const U1_NAME = 'Español, Level 1 · Unidad 1: ¡Hola!', U1_STARS = 'student_1_espanol-level-1-unidad-1-hola';
await it('a rating CAN carry its reasons, and they change with the star', async () => {
  await assertSucceeds(setDoc(FB(student, U1_STARS), fbRow('student_1', { gameName: U1_NAME, rating: 5, kind: 'best', why: [] }), { merge: true }));
  const up = (x) => setDoc(FB(student, U1_STARS), { uid: 'student_1', gameName: U1_NAME, source: 'lesson', updatedAt: serverTimestamp(), ...x }, { merge: true });
  await assertSucceeds(up({ rating: 5, kind: 'best', why: ['videos', 'talking'] }));
  await assertSucceeds(up({ rating: 2, kind: 'fix', why: ['hard'] }));
  for (const bad of [{ rating: 5, kind: 'fix', why: ['hard'] }, { rating: 3, kind: 'best', why: ['games'] }, { rating: 3, kind: 'fix', why: ['games'] }, { rating: 3, kind: 'fix', why: ['it was sad'] },
    { rating: 3, kind: 'fix', why: ['hard', 'long', 'easy'] }, { rating: 3, kind: 'fix', why: ['hard', 'hard'] }, { rating: 3, kind: 'fix', why: 'hard' }, { rating: 3, kind: 'other', why: [] }, { rating: 3, kind: 'fix', why: [], note: 'hi' }]) await assertFails(up(bad));
});
await it('a new rating with only half of a reason, or a made-up one, is refused', async () => {
  for (const bad of [{ kind: 'best' }, { why: ['hard'] }, { kind: 'fix', why: [1] }]) await assertFails(setDoc(FB(student, 'student_1_half'), fbRow('student_1', bad)));
});
const THUMBS = 'student_1_espanol-n1-u1-thumbs';
const thumbRow = (thumbs, x = {}) => ({ uid: 'student_1', unit: 'espanol-n1-u1', thumbs, timestamp: serverTimestamp(), updatedAt: serverTimestamp(), ...x });
const thumbMore = (thumbs, x = {}) => ({ uid: 'student_1', unit: 'espanol-n1-u1', thumbs, updatedAt: serverTimestamp(), ...x });
await it('a thumb that is not a known item, not 0 or 1, or carries anything else is refused', async () => {
  for (const t of [{ cp: 1 }, { p1: 1 }, { nope: 1 }, { v1: 2 }, { v1: -1 }, { v1: 'yes' }, { v1: true }, { v1: null }, { v1: { a: 1 } }, {}, 'v1', { v1: 1, note: 'hi' }]) await assertFails(setDoc(FB(student, THUMBS), thumbRow(t)));
  for (const x of [{ note: 'hi' }, { rating: 5 }, { gameName: 'x' }, { unit: 'espanol-n1-u2' }, { unit: 'ddc' }, { timestamp: 'today' }]) await assertFails(setDoc(FB(student, THUMBS), thumbRow({ v1: 1 }, x)));
  await assertFails(setDoc(FB(student, 'student_1_ddc-thumbs'), thumbRow({ v1: 1 }, { unit: 'ddc' })));
});
await it('a student CAN save a thumb and add more, and sending the same one again is fine', async () => {
  await assertSucceeds(setDoc(FB(student, THUMBS), thumbRow({ v1: 1 }), { merge: true }));
  await assertFails(setDoc(FB(student, THUMBS), thumbRow({ e1: 0 }), { merge: true }));   // a new timestamp: AuthCore goes again without one
  await assertSucceeds(setDoc(FB(student, THUMBS), thumbMore({ e1: 0 }), { merge: true }));
  await assertSucceeds(setDoc(FB(student, THUMBS), thumbMore({ e1: 0 }), { merge: true }));
  await assertSucceeds(setDoc(FB(student, 'student_1_espanol-n1-u2-thumbs'), thumbRow({ p1: 1 }, { unit: 'espanol-n1-u2' }), { merge: true }));
});
await it('a saved thumb CANNOT be changed, taken back or turned into something else', async () => {
  await assertFails(setDoc(FB(student, THUMBS), thumbMore({ v1: 0 }), { merge: true }));
  await assertFails(setDoc(FB(student, THUMBS), thumbMore({ v1: 0, g1: 1 }), { merge: true }));
  await assertFails(updateDoc(FB(student, THUMBS), { thumbs: { g1: 1 } }));
  await assertFails(updateDoc(FB(student, THUMBS), { 'thumbs.v1': deleteField() }));
  await assertFails(setDoc(FB(student, THUMBS), { rating: 5 }, { merge: true }));
  await assertFails(setDoc(FB(student, THUMBS), { uid: 'student_1', unit: 'espanol-n1-u2', updatedAt: serverTimestamp() }, { merge: true }));
  await assertFails(deleteDoc(FB(student, THUMBS)));
});
await it('nobody writes another student\'s thumbs, and a rating can\'t sit where thumbs go', async () => {
  await assertFails(setDoc(FB(student, 'guest_1_espanol-n1-u1-thumbs'), thumbRow({ v1: 1 }, { uid: 'guest_1' })));
  await assertFails(setDoc(FB(student, 'guest_1_espanol-n1-u1-thumbs'), thumbRow({ v1: 1 })));
  await assertFails(setDoc(FB(env.unauthenticatedContext().firestore(), THUMBS), thumbMore({ g1: 1 }), { merge: true }));
  await assertFails(setDoc(FB(student, 'student_1_x-thumbs'), fbRow('student_1')));
});
await it('a student and a teacher CANNOT read thumbs or reasons; an admin can', async () => {
  for (const who of [student, teacher]) for (const id of [THUMBS, U1_STARS]) await assertFails(getDoc(FB(who, id)));
  await assertFails(getDocs(query(collection(teacher, 'artifacts', APP, 'course_feedback'), where('unit', '==', 'espanol-n1-u1'))));
  const t = (await assertSucceeds(getDoc(FB(admin, THUMBS)))).data().thumbs;
  if (JSON.stringify(Object.entries(t).sort()) !== '[["e1",0],["v1",1]]') throw new Error(JSON.stringify(t));
});

// TOPIC SELECTIONS (Comms pass one). Same shape as course_feedback: a student may file a
// selection for THEMSELVES and read none of them back. Not student-readable is the point,
// not an oversight — a list of what a child says they are bad at is a behavioural record
// about a minor, and nothing in the product reads it back to them.
console.log('\nTOPIC SELECTIONS — create for yourself, read by nobody but an admin');
const TOPICS = (db) => collection(db, 'artifacts', APP, 'topic_selections');
await it('a student CAN file a topic selection under their own uid', async () => {
  await assertSucceeds(setDoc(doc(TOPICS(student), 'mine'), { uid: 'student_1', category: 'Money', timestamp: 2 }));
});
await it('a student CANNOT file one under someone ELSE uid', async () => {
  await assertFails(setDoc(doc(TOPICS(student), 'forged'), { uid: 'teacher_1', category: 'Money', timestamp: 2 }));
});
await it('a guest CANNOT file one under another uid either', async () => {
  await assertFails(setDoc(doc(TOPICS(guest), 'forged2'), { uid: 'student_1', category: 'Money', timestamp: 2 }));
});
await it('a student CANNOT read back their OWN topic selection', async () => {
  await assertFails(getDoc(doc(TOPICS(student), 't1')));
});
await it('a student CANNOT enumerate topic selections', async () => {
  await assertFails(getDocs(TOPICS(student)));
});
await it('a TEACHER cannot read topic selections, even for their own student', async () => {
  await assertFails(getDocs(TOPICS(teacher)));
  await assertFails(getDoc(doc(TOPICS(teacher), 't1')));
});
await it('an admin CAN read a topic selection', async () => {
  await assertSucceeds(getDoc(doc(TOPICS(admin), 't1')));
});

const INSIDER_SOURCES = {
  users: db => getDocs(collection(db, 'artifacts', APP, 'users')),
  classrooms: db => getDocs(collection(db, 'artifacts', APP, 'classrooms')),
  messages: db => getDocs(query(collection(db, 'artifacts', APP, 'messages'), orderBy('timestamp', 'desc'), limit(300))),
  course_feedback: db => getDocs(query(collection(db, 'artifacts', APP, 'course_feedback'), orderBy('timestamp', 'desc'), limit(1000))),
  topic_selections: db => getDocs(query(collection(db, 'artifacts', APP, 'topic_selections'), orderBy('timestamp', 'desc'), limit(1000))),
  launches: db => getDocs(collectionGroup(db, 'launches')),
  game_scores: db => getDocs(collectionGroup(db, 'game_scores')),
  scenario_attempts: db => getDocs(collectionGroup(db, 'scenario_attempts')),
  module_progress: db => getDocs(collectionGroup(db, 'module_progress')),
  sessions: db => getDocs(query(collection(db, 'artifacts', APP, 'sessions'), orderBy('startedAt', 'desc'), limit(5000))),
  events: db => getDocs(query(collection(db, 'artifacts', APP, 'events'), orderBy('ts', 'desc'), limit(3000))),
  recruit_codes: db => getDocs(collection(db, 'artifacts', APP, 'recruit_codes')),
};
for (const [name, read] of Object.entries(INSIDER_SOURCES)) {
  await it(`admin CAN read ${name}`, async () => { await assertSucceeds(read(admin)); });
}
await it('a signed-in non-admin CANNOT enumerate the users collection', async () => {
  await assertFails(getDocs(collection(guest, 'artifacts', APP, 'users')));
  await assertFails(getDocs(collection(teacher, 'artifacts', APP, 'users')));
});
await it('a signed-in non-admin CANNOT read the telemetry sources', async () => {
  await assertFails(getDocs(collection(guest, 'artifacts', APP, 'sessions')));
  await assertFails(getDocs(collection(guest, 'artifacts', APP, 'events')));
  await assertFails(getDocs(collectionGroup(guest, 'game_scores')));
});

// RECRUIT CODES (identity reset, 2026-11-23) — read-only until the 2027-06-30 sunset.
// The one thing the legacy restore needs is a single-document get by the exact code;
// nothing may create or change a code, and only the admin may enumerate them.
console.log('\nRECRUIT CODES — read-only: exact-code get only, no list, no writes');
const CODE = (db, code) => doc(db, 'artifacts', APP, 'recruit_codes', code);
const CODES = (db) => collection(db, 'artifacts', APP, 'recruit_codes');
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(CODE(db, 'arctic-fox-trot-4821'), { uid: 'recruit_new', displayName: 'Arctic Fox Trot 4821', avatar: 'owl', progress: { 'social-intelligence': { highestUnlocked: 4 } }, classroomCode: 'KM7QPD', createdAt: 1, updatedAt: 1 });
  await setDoc(CODE(db, 'sunny-bear-glide'), { uid: 'recruit_old', displayName: 'Sunny Bear Glide', avatar: 'bee', progress: {}, createdAt: 1, updatedAt: 1 });
});
const recruitNew = env.authenticatedContext('recruit_new', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const freshDevice = env.authenticatedContext('fresh_device', { firebase: { sign_in_provider: 'anonymous' } }).firestore();

await it('a signed-in session CAN get one code by its exact id (the restore read), new format', async () => {
  await assertSucceeds(getDoc(CODE(freshDevice, 'arctic-fox-trot-4821')));
});
await it('...and an OLD-format (word-word-word, no suffix) code too', async () => {
  await assertSucceeds(getDoc(CODE(freshDevice, 'sunny-bear-glide')));
});
await it('a signed-out visitor CANNOT get a code', async () => {
  await assertFails(getDoc(CODE(env.unauthenticatedContext().firestore(), 'sunny-bear-glide')));
});
await it('a non-admin CANNOT list the recruit_codes collection', async () => {
  await assertFails(getDocs(CODES(freshDevice)));
  await assertFails(getDocs(CODES(teacher)));
});
await it('a non-admin CANNOT query recruit_codes, even for codes that point at themselves', async () => {
  await assertFails(getDocs(query(CODES(recruitNew), where('uid', '==', 'recruit_new'))));
  await assertFails(getDocs(query(CODES(freshDevice), limit(1))));
});
await it('nobody CAN create a code any more, even naming themselves as its owner', async () => {
  await assertFails(setDoc(CODE(freshDevice, 'brave-owl-dash-1234'), { uid: 'fresh_device', displayName: 'Brave Owl Dash 1234', progress: {}, createdAt: 2, updatedAt: 2 }));
});
await it('the code\'s own owner CANNOT update it (no more progress mirroring)', async () => {
  await assertFails(setDoc(CODE(recruitNew, 'arctic-fox-trot-4821'),
    { progress: { 'social-intelligence': { highestUnlocked: 5 } }, updatedAt: 2 }, { merge: true }));
});
await it('another session CANNOT move a code\'s uid pointer (the old redemption write)', async () => {
  await assertFails(setDoc(CODE(freshDevice, 'sunny-bear-glide'), { uid: 'fresh_device', updatedAt: 3 }, { merge: true }));
});
await it('a non-admin CANNOT delete a code; the admin CAN (deletion requests)', async () => {
  await assertFails(deleteDoc(CODE(freshDevice, 'sunny-bear-glide')));
  await assertSucceeds(deleteDoc(CODE(admin, 'sunny-bear-glide')));
});

// THE RESTORE WRITES — what AuthCore.restoreFromRecruitCode / restoreFromAccount do with
// what they read: all of it lands under the CURRENT session's own uid, so it needs no rule
// beyond the ones a normal student already has.
console.log('\nLEGACY RESTORE — copies land under the current session only');
await it('a fresh session CAN copy restored progress into its own module_progress', async () => {
  await assertSucceeds(setDoc(PROGRESS(freshDevice, 'fresh_device', 'social-intelligence'), { highestUnlocked: 4, lastUpdated: 2 }));
});
await it('...rejoin the class the code pointed at, and take the restored name', async () => {
  await assertSucceeds(setDoc(MEMBER(freshDevice, 'KM7QPD', 'fresh_device'), { classroomCode: 'KM7QPD', uid: 'fresh_device', joinedAt: 2 }));
  await assertSucceeds(setDoc(U(freshDevice, 'fresh_device'),
    { displayName: 'Arctic Fox Trot 4821', email: null, isGuest: true, role: 'student', classroomCode: 'KM7QPD' }, { merge: true }));
});
await it('...but CANNOT write into the old account it restored from', async () => {
  await assertFails(setDoc(PROGRESS(freshDevice, 'student_1', 'social-intelligence'), { highestUnlocked: 1 }));
});

// STUDENT SAVE (2026-11-24) — a student who saves with a save code links an email/password
// credential at save.allgoodacademy.com onto their anonymous uid (public/js/student-save.js).
// That puts 'email' in the token's identities, so the rules must still treat them as a
// student: same uid, same progress, same class, and no way to become a teacher.
console.log('\nSTUDENT SAVE — a save code keeps the same student and is never a teacher sign-in');
const SAVE_EMAIL = 's0123456789abcdef0123456789abcdef01234567@save.allgoodacademy.com';
const saved = env.authenticatedContext('member_1', { email: SAVE_EMAIL, firebase: { sign_in_provider: 'password', identities: { email: [SAVE_EMAIL] } } }).firestore();
await it('a save-code session (same uid) CAN still write its own profile name and progress', async () => {
  await assertSucceeds(setDoc(U(saved, 'member_1'), { displayName: 'Maya' }, { merge: true }));
  await assertSucceeds(setDoc(PROGRESS(saved, 'member_1', 'privacy-security'), { highestUnlocked: 3 }, { merge: true }));
});
await it('...and keeps its class membership: its teacher can still read its profile', async () => {
  await assertSucceeds(getDoc(U(teacher, 'member_1')));
});
await it('a save-code session CANNOT create a classroom', async () => {
  await assertFails(setDoc(CLASS(saved, 'SAVE01'), { teacherUid: 'member_1', teacherName: 'Maya', createdAt: 2 }));
});
await it('a save-code session CANNOT become teacher even of a classroom it owns', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(CLASS(ctx.firestore(), 'SAVE02'), { teacherUid: 'member_1', teacherName: 'Maya', createdAt: 2 });
  });
  await assertFails(setDoc(U(saved, 'member_1'), { role: 'teacher', classroomCode: 'SAVE02' }, { merge: true }));
});
await it('a look-alike domain is NOT excluded (only save.allgoodacademy.com is)', async () => {
  const other = env.authenticatedContext('pw_2', { email: 'x@notsave.allgoodacademy.com.evil.org', firebase: { sign_in_provider: 'password', identities: { email: ['x@notsave.allgoodacademy.com.evil.org'] } } }).firestore();
  await assertSucceeds(createClass(other, 'pw_2', 'PASS02', { teacherName: 'Pw' }));
});

// DISPLAY NAME LENGTH (Ticket 2) — displayName on the profile doc is otherwise
// unconstrained free text a student could put in front of their teacher in Mission
// Control. 60 chars is well over the longest real value (a recruit-code-derived name).
console.log('\nPROFILE displayName — length-capped, characters unrestricted');
await it('a normal displayName write still succeeds', async () => {
  await assertSucceeds(setDoc(U(guest, 'guest_1'), { displayName: 'Sunny Bear Glide' }, { merge: true }));
});
await it('a recruit-code-derived displayName (with the new numeric suffix) still succeeds', async () => {
  await assertSucceeds(setDoc(U(guest, 'guest_1'), { displayName: 'Arctic Fox Trot 4821' }, { merge: true }));
});
await it('a displayName over 60 characters is DENIED', async () => {
  await assertFails(setDoc(U(guest, 'guest_1'), { displayName: 'x'.repeat(61) }, { merge: true }));
});
await it('a displayName at exactly 60 characters succeeds', async () => {
  await assertSucceeds(setDoc(U(guest, 'guest_1'), { displayName: 'x'.repeat(60) }, { merge: true }));
});

// ═══════════════════════════════════════════════════════════════════════════════════════
// MISSION CONTROL PRO (2026-11-25): the drill-down's events grant, more than one class, the
// Pro plan and the free plan's one-class limit.
// ═══════════════════════════════════════════════════════════════════════════════════════
const EVENTS = (db) => collection(db, 'artifacts', APP, 'events');
const CLASSES = (db) => collection(db, 'artifacts', APP, 'classrooms');
const FUTURE = () => Timestamp.fromMillis(Date.now() + 365 * 24 * 3600 * 1000);
const PAST = () => Timestamp.fromMillis(Date.now() - 24 * 3600 * 1000);
const gIdent = (uid, email) => ({ email, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': [uid], email: [email] } } });

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  // A student in teacher_2's class only.
  await setDoc(U(db, 'other_student'), { role: 'student', classroomCode: 'ZZ9XYZ', displayName: 'Quiet Lynx' });
  await setDoc(MEMBER(db, 'ZZ9XYZ', 'other_student'), { classroomCode: 'ZZ9XYZ', uid: 'other_student', joinedAt: 1 });
  for (const [id, uid] of [['ev_member', 'member_1'], ['ev_multi', 'multi_1'], ['ev_legacy', 'student_1'], ['ev_other', 'other_student']]) {
    await setDoc(doc(db, 'artifacts', APP, 'events', id), { uid, module: 'privacy-security', event: 'choice', meta: { scenarioIndex: 1, choiceIndex: 0, score: 3 }, ts: 1 });
  }
  // teacher_1 also owns a second class (as if created while on Pro).
  await setDoc(CLASS(db, 'KM7SEC'), { teacherUid: 'teacher_1', teacherName: 'Ms Real', createdAt: 3 });
});

console.log('\nEVENTS (11b) — a teacher reads their own students\' events, one student at a time');
await it('teacher CAN read a modern member\'s events (where uid == member)', async () => {
  await assertSucceeds(getDocs(query(EVENTS(teacher), where('uid', '==', 'member_1'))));
});
await it('teacher CAN read a member\'s events for THIS TERM only (uid == member, ts >= term start)', async () => {
  await assertSucceeds(getDocs(query(EVENTS(teacher), where('uid', '==', 'member_1'), where('ts', '>=', 0))));
});
await it('teacher CAN read a multi-class member\'s events (join-table only)', async () => {
  await assertSucceeds(getDocs(query(EVENTS(teacher), where('uid', '==', 'multi_1'))));
});
await it('teacher CAN read a legacy single-field student\'s events', async () => {
  await assertSucceeds(getDocs(query(EVENTS(teacher), where('uid', '==', 'student_1'))));
});
await it('teacher CANNOT read events of a student in ANOTHER teacher\'s class', async () => {
  await assertFails(getDocs(query(EVENTS(teacher), where('uid', '==', 'other_student'))));
  await assertFails(getDoc(doc(teacher, 'artifacts', APP, 'events', 'ev_other')));
});
await it('the other teacher CANNOT read teacher_1\'s students\' events', async () => {
  const t2 = env.authenticatedContext('teacher_2', { email: 'o@school.org' }).firestore();
  await assertFails(getDocs(query(EVENTS(t2), where('uid', '==', 'member_1'))));
  await assertSucceeds(getDocs(query(EVENTS(t2), where('uid', '==', 'other_student'))));
});
await it('teacher CANNOT run an unfiltered (class-wide or whole-site) events query', async () => {
  await assertFails(getDocs(query(EVENTS(teacher), limit(5))));
});
await it('teacher CANNOT write, edit or delete a student\'s event', async () => {
  await assertFails(setDoc(doc(teacher, 'artifacts', APP, 'events', 'ev_member'), { uid: 'member_1', event: 'x' }));
  await assertFails(deleteDoc(doc(teacher, 'artifacts', APP, 'events', 'ev_member')));
});
await it('a student reads NOTHING new: not their own events, not a classmate\'s', async () => {
  const m = env.authenticatedContext('member_1').firestore();
  await assertFails(getDocs(query(EVENTS(m), where('uid', '==', 'member_1'))));
  await assertFails(getDocs(query(EVENTS(m), where('uid', '==', 'multi_1'))));
  await assertFails(getDoc(doc(m, 'artifacts', APP, 'events', 'ev_member')));
  await assertFails(getDoc(PLAN(m, 'teacher_1')));
  await assertFails(getDocs(query(CLASSES(m), where('teacherUid', '==', 'teacher_1'))));
});
await it('a STUDENT whose profile names their class is NOT their classmates\' teacher (pre-existing hole, closed)', async () => {
  // member_1's own profile says classroomCode KM7QPD. Before myTaughtClassroomCode() the
  // rules took that as "the class I teach" and opened every classmate to them.
  const m = env.authenticatedContext('member_1').firestore();
  await assertFails(getDoc(U(m, 'multi_1')));
  await assertFails(getDoc(PROGRESS(m, 'student_1', 'social-intelligence')));
  await assertFails(getDocs(query(collection(m, 'artifacts', APP, 'sessions'), where('uid', '==', 'multi_1'))));
});
await it('an anonymous guest CANNOT read any event', async () => {
  await assertFails(getDocs(query(EVENTS(guest), where('uid', '==', 'member_1'))));
});

console.log('\nCLASS LIST — a teacher lists only their own classes');
await it('teacher CAN list classrooms where teacherUid == their own uid', async () => {
  const snap = await assertSucceeds(getDocs(query(CLASSES(teacher), where('teacherUid', '==', 'teacher_1'))));
  if (snap.size < 2) throw new Error(`expected both of teacher_1's classes, got ${snap.size}`);
});
await it('teacher CANNOT list another teacher\'s classes', async () => {
  await assertFails(getDocs(query(CLASSES(teacher), where('teacherUid', '==', 'teacher_2'))));
});
await it('teacher CANNOT list every classroom', async () => {
  await assertFails(getDocs(query(CLASSES(teacher), limit(10))));
});

console.log('\nACTIVE CLASS — users/{uid}.classroomCode can only name a class this teacher owns');
await it('teacher CAN switch their active class to another class they own', async () => {
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { classroomCode: 'KM7SEC' }, { merge: true }));
});
await it('...and every join-table grant follows it: the old class\'s join-table-only member is out of reach', async () => {
  // multi_1 is in KM7QPD by join table only (their profile names ZZ9XYZ), so nothing but the
  // active class reaches them. (A legacy student whose own profile names one of this
  // teacher's classes stays readable through the legacy fallback whichever class is active:
  // they are still this teacher's student.)
  await assertFails(getDocs(query(EVENTS(teacher), where('uid', '==', 'multi_1'))));
  await assertFails(getDoc(U(teacher, 'multi_1')));
});
await it('teacher CAN switch back', async () => {
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { classroomCode: 'KM7QPD' }, { merge: true }));
  await assertSucceeds(getDoc(U(teacher, 'multi_1')));
});
await it('teacher CANNOT point their active class at ANOTHER teacher\'s class', async () => {
  await assertFails(setDoc(U(teacher, 'teacher_1'), { classroomCode: 'ZZ9XYZ' }, { merge: true }));
});
await it('...nor by dropping to role student in the same write', async () => {
  await assertFails(setDoc(U(teacher, 'teacher_1'), { role: 'student', classroomCode: 'ZZ9XYZ' }, { merge: true }));
});
await it('a STUDENT can still join any class that exists (unchanged)', async () => {
  await assertSucceeds(setDoc(U(student, 'student_1'), { classroomCode: 'ZZ9XYZ' }, { merge: true }));
  await assertSucceeds(setDoc(U(student, 'student_1'), { classroomCode: 'KM7QPD' }, { merge: true }));
});

console.log('\nTEACHER PLANS (13) — only the admin grants Pro; a teacher reads their own');
const freeT = env.authenticatedContext('free_1', gIdent('2001', 'free@school.org')).firestore();
const proT = env.authenticatedContext('pro_1', gIdent('2002', 'pro@school.org')).firestore();
await it('a teacher CANNOT grant themselves Pro', async () => {
  await assertFails(setDoc(PLAN(freeT, 'free_1'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'me', note: '' }));
});
await it('the admin CAN grant Pro with an end date', async () => {
  await assertSucceeds(setDoc(PLAN(admin, 'pro_1'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'balgood93@gmail.com', note: 'UAT', updatedAt: 1 }));
});
await it('the admin CANNOT write a plan value other than free/pro, or an unknown field', async () => {
  await assertFails(setDoc(PLAN(admin, 'pro_2'), { plan: 'platinum', proUntil: FUTURE(), grantedBy: 'x', note: '' }));
  await assertFails(setDoc(PLAN(admin, 'pro_2'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'x', note: '', isAdmin: true }));
});
await it('a teacher CAN read their own plan, and CANNOT read anyone else\'s', async () => {
  await assertSucceeds(getDoc(PLAN(proT, 'pro_1')));
  await assertFails(getDoc(PLAN(freeT, 'pro_1')));
});
await it('a teacher CANNOT edit or delete their plan once granted', async () => {
  await assertFails(setDoc(PLAN(proT, 'pro_1'), { proUntil: Timestamp.fromMillis(Date.now() + 9e12) }, { merge: true }));
  await assertFails(deleteDoc(PLAN(proT, 'pro_1')));
});
// MONTHLY OR YEARLY (AA-34): the plan may say how long one payment buys, and whether the
// teacher has had the once-only money-back refund. Still admin-only.
const MONTH = () => Timestamp.fromMillis(Date.now() + 31 * 24 * 3600 * 1000);
await it('the admin CAN set a monthly plan (interval month, one month out) and refundedBefore', async () => {
  await assertSucceeds(setDoc(PLAN(admin, 'month_1'), { plan: 'pro', proUntil: MONTH(), grantedBy: 'balgood93@gmail.com', note: 'Monthly', interval: 'month', refundedBefore: false, updatedAt: 1 }));
  await assertSucceeds(setDoc(PLAN(admin, 'month_1'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'balgood93@gmail.com', note: 'Yearly', interval: 'year', refundedBefore: true, updatedAt: 1 }));
});
await it('the admin CANNOT write an interval other than month/year, or a non-bool refundedBefore', async () => {
  await assertFails(setDoc(PLAN(admin, 'month_2'), { plan: 'pro', proUntil: MONTH(), grantedBy: 'x', note: '', interval: 'week' }));
  await assertFails(setDoc(PLAN(admin, 'month_2'), { plan: 'pro', proUntil: MONTH(), grantedBy: 'x', note: '', refundedBefore: 'no' }));
});
await it('a teacher CANNOT give themselves a monthly plan, or change their plan length or refund flag', async () => {
  await assertFails(setDoc(PLAN(freeT, 'free_1'), { plan: 'pro', proUntil: MONTH(), grantedBy: 'stripe', note: 'Stripe cs_fake', interval: 'month', updatedAt: 1 }));
  await assertFails(setDoc(PLAN(proT, 'pro_1'), { interval: 'month' }, { merge: true }));
  await assertFails(setDoc(PLAN(proT, 'pro_1'), { refundedBefore: false }, { merge: true }));
});

// PRO USE (13b, AA-34): the teacher's own "last used Pro" stamps, for the refund check.
const USE = (db, uid) => doc(db, 'artifacts', APP, 'teacher_pro_use', uid);
await it('a teacher CAN stamp their own Pro use with the server time, and add a stamp later', async () => {
  await assertSucceeds(setDoc(USE(proT, 'pro_1'), { lastMissionControlAt: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(USE(proT, 'pro_1'), { lastGuideAt: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(USE(proT, 'pro_1'), { lastMissionControlAt: serverTimestamp() }, { merge: true }));
  await assertSucceeds(getDoc(USE(proT, 'pro_1')));
});
await it('a teacher CANNOT back-date, wipe or delete a Pro-use stamp, or add another field', async () => {
  await assertFails(setDoc(USE(proT, 'pro_1'), { lastMissionControlAt: Timestamp.fromMillis(Date.now() - 90 * 24 * 3600 * 1000) }, { merge: true }));
  await assertFails(setDoc(USE(proT, 'pro_1'), { lastProClassAt: serverTimestamp() }));   // a full set drops the other stamps
  await assertFails(deleteDoc(USE(proT, 'pro_1')));
  await assertFails(setDoc(USE(proT, 'pro_1'), { note: 'x' }, { merge: true }));
});
await it('nobody else reads or writes a teacher\'s Pro use; the admin reads and lists it', async () => {
  await assertFails(getDoc(USE(freeT, 'pro_1')));
  await assertFails(setDoc(USE(freeT, 'pro_1'), { lastGuideAt: serverTimestamp() }, { merge: true }));
  await assertFails(getDocs(collection(proT, 'artifacts', APP, 'teacher_pro_use')));
  await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'teacher_pro_use')));
  await assertSucceeds(getDoc(USE(admin, 'pro_1')));
});
await it('only the admin can list plans (Insider\'s Pro teachers list)', async () => {
  await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'teacher_plans')));
  await assertFails(getDocs(collection(proT, 'artifacts', APP, 'teacher_plans')));
});

console.log('\nFREE PLAN — one class, enforced in the rules');
await it('a free teacher CAN create their first class (with its marker, one batch)', async () => {
  await assertSucceeds(createClass(freeT, 'free_1', 'FREE01', { teacherName: 'Ms Free' }));
  await assertSucceeds(setDoc(U(freeT, 'free_1'), { role: 'teacher', classroomCode: 'FREE01' }, { merge: true }));
});
await it('a free teacher\'s SECOND create is DENIED (with or without a marker)', async () => {
  await assertFails(createClass(freeT, 'free_1', 'FREE02', { teacherName: 'Ms Free' }));
  await assertFails(createClass(freeT, 'free_1', 'FREE03', { teacherName: 'Ms Free' }, { withMarker: false }));
});
await it('...still DENIED after editing their own profile (clearing the class, re-asserting teacher)', async () => {
  await assertSucceeds(setDoc(U(freeT, 'free_1'), { classroomCode: '__none__' }, { merge: true }));
  await assertSucceeds(setDoc(U(freeT, 'free_1'), { proUntil: 9e15, plan: 'pro', classroomCount: 0 }, { merge: true }));
  await assertFails(createClass(freeT, 'free_1', 'FREE04', { teacherName: 'Ms Free' }));
  await assertFails(createClass(freeT, 'free_1', 'FREE05', { teacherName: 'Ms Free' }, { withMarker: false }));
  await assertSucceeds(setDoc(U(freeT, 'free_1'), { classroomCode: 'FREE01' }, { merge: true }));
});
await it('a teacher CANNOT delete, edit or replace their free-class marker', async () => {
  await assertFails(deleteDoc(MARKER(freeT, 'free_1')));
  await assertFails(setDoc(MARKER(freeT, 'free_1'), { firstClassCode: 'FREE01', createdAt: 9 }));
});
await it('a first class with NO marker is DENIED (the marker is what records it)', async () => {
  const fresh = env.authenticatedContext('free_2', gIdent('2003', 'f2@school.org')).firestore();
  await assertFails(createClass(fresh, 'free_2', 'FRE201', { teacherName: 'X' }, { withMarker: false }));
});
await it('a marker naming somebody else\'s class is DENIED', async () => {
  const fresh = env.authenticatedContext('free_3', gIdent('2004', 'f3@school.org')).firestore();
  await assertFails(setDoc(MARKER(fresh, 'free_3'), { firstClassCode: 'KM7QPD', createdAt: 1 }));
});
await it('a teacher whose class predates the plan CAN backfill their own marker, and only for their class', async () => {
  await assertFails(setDoc(MARKER(teacher, 'teacher_1'), { firstClassCode: 'ZZ9XYZ', createdAt: 1 }));
  await assertSucceeds(setDoc(MARKER(teacher, 'teacher_1'), { firstClassCode: 'KM7QPD', createdAt: 1 }));
});
await it('assigning still works on a free teacher\'s own class, including simulations', async () => {
  await assertSucceeds(setDoc(CLASS(freeT, 'FREE01'), { assignedModules: ['ddc'], assignedGames: [], assignedSims: ['water-cycle'] }, { merge: true }));
});

console.log('\nPRO — any number of classes; when it lapses, extras go read-only and nothing is deleted');
await it('a Pro teacher CAN create a first, second and third class', async () => {
  await assertSucceeds(createClass(proT, 'pro_1', 'PRO001', { teacherName: 'Mr Pro' }));
  await assertSucceeds(setDoc(U(proT, 'pro_1'), { role: 'teacher', classroomCode: 'PRO001' }, { merge: true }));
  await assertSucceeds(createClass(proT, 'pro_1', 'PRO002', { teacherName: 'Mr Pro' }, { withMarker: false }));
  await assertSucceeds(createClass(proT, 'pro_1', 'PRO003', { teacherName: 'Mr Pro' }, { withMarker: false }));
});
await it('...and switch between them', async () => {
  await assertSucceeds(setDoc(U(proT, 'pro_1'), { classroomCode: 'PRO003' }, { merge: true }));
  await assertSucceeds(setDoc(U(proT, 'pro_1'), { classroomCode: 'PRO002' }, { merge: true }));
});
await it('...and assign to an extra class, class-wide and per student', async () => {
  await assertSucceeds(setDoc(CLASS(proT, 'PRO002'), { assignedSims: ['snowball'] }, { merge: true }));
  await assertSucceeds(setDoc(ASSIGN(proT, 'PRO002', 'kid_9'), { classroomCode: 'PRO002', uid: 'kid_9', modules: [], games: [], sims: ['snowball'], updatedAt: 1 }));
});
await it('per-student extras reject a malformed sims field', async () => {
  await assertFails(setDoc(ASSIGN(proT, 'PRO002', 'kid_8'), { classroomCode: 'PRO002', uid: 'kid_8', modules: [], games: [], sims: 'snowball', updatedAt: 1 }));
});
await it('when Pro EXPIRES: the extra classes are still readable and listable', async () => {
  await assertSucceeds(setDoc(PLAN(admin, 'pro_1'), { plan: 'pro', proUntil: PAST(), grantedBy: 'balgood93@gmail.com', note: 'lapsed', updatedAt: 2 }));
  await assertSucceeds(getDoc(CLASS(proT, 'PRO002')));
  const snap = await assertSucceeds(getDocs(query(CLASSES(proT), where('teacherUid', '==', 'pro_1'))));
  if (snap.size !== 3) throw new Error(`expected all 3 classes still there, got ${snap.size}`);
  await assertSucceeds(setDoc(U(proT, 'pro_1'), { classroomCode: 'PRO003' }, { merge: true }));
});
await it('...but read-only: assigning to an extra class is DENIED', async () => {
  await assertFails(setDoc(CLASS(proT, 'PRO002'), { assignedSims: [] }, { merge: true }));
  await assertFails(setDoc(ASSIGN(proT, 'PRO002', 'kid_9'), { classroomCode: 'PRO002', uid: 'kid_9', modules: ['ddc'], games: [], updatedAt: 2 }));
  await assertFails(deleteDoc(CLASS(proT, 'PRO002')));
});
await it('...the free class keeps working', async () => {
  await assertSucceeds(setDoc(CLASS(proT, 'PRO001'), { assignedModules: ['ddc'] }, { merge: true }));
});
await it('...and a new class is DENIED until Pro is renewed', async () => {
  await assertFails(createClass(proT, 'pro_1', 'PRO004', { teacherName: 'Mr Pro' }, { withMarker: false }));
  await assertSucceeds(setDoc(PLAN(admin, 'pro_1'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'balgood93@gmail.com', note: 'renewed', updatedAt: 3 }));
  await assertSucceeds(setDoc(CLASS(proT, 'PRO002'), { assignedSims: [] }, { merge: true }));
});

console.log('\nDELETING A CLASS — the teacher may, except their free class');
await it('a Pro teacher CAN delete an extra class (its extras first, then the class)', async () => {
  await assertSucceeds(setDoc(U(proT, 'pro_1'), { classroomCode: 'PRO001' }, { merge: true }));
  await assertSucceeds(deleteDoc(ASSIGN(proT, 'PRO002', 'kid_9')));
  await assertSucceeds(deleteDoc(CLASS(proT, 'PRO002')));
});
await it('a teacher CANNOT delete their free class (the one the marker names), Pro or not', async () => {
  await assertFails(deleteDoc(CLASS(proT, 'PRO001')));
  await assertFails(deleteDoc(CLASS(freeT, 'FREE01')));
});
// AA-181 (DL1): teacherDeleteClass (Admin SDK) removes the class and its marker together.
await it('a free teacher whose class was deleted CAN create a new one; a second is still DENIED', async () => {
  const again = env.authenticatedContext('free_dl1', gIdent('2181', 'dl1@school.org')).firestore();
  await assertSucceeds(createClass(again, 'free_dl1', 'DLONE1', { teacherName: 'Ms Again' }));
  await assertFails(createClass(again, 'free_dl1', 'DLONE2', { teacherName: 'Ms Again' }));
  await env.withSecurityRulesDisabled(async (c) => {
    const b = writeBatch(c.firestore());
    b.delete(CLASS(c.firestore(), 'DLONE1')); b.delete(MARKER(c.firestore(), 'free_dl1'));
    await b.commit();
  });
  await assertSucceeds(createClass(again, 'free_dl1', 'DLONE2', { teacherName: 'Ms Again' }));
  await assertFails(createClass(again, 'free_dl1', 'DLONE3', { teacherName: 'Ms Again' }));
  await assertFails(createClass(again, 'free_dl1', 'DLONE4', { teacherName: 'Ms Again' }, { withMarker: false }));
});
await it('a teacher CANNOT delete somebody else\'s class', async () => {
  await assertFails(deleteDoc(CLASS(proT, 'KM7QPD')));
  await assertFails(deleteDoc(CLASS(freeT, 'PRO003')));
});
await it('a student CANNOT delete their class', async () => {
  await assertFails(deleteDoc(CLASS(env.authenticatedContext('student_1', { firebase: { sign_in_provider: 'anonymous' } }).firestore(), 'KM7QPD')));
});

console.log('\nSTRIPE (15) — only the webhook function writes; the admin may read unmatched payments');
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'artifacts', APP, 'stripe_events', 'evt_1'), { type: 'checkout.session.completed', uid: 'pro_1', result: 'pro_extended' });
  await setDoc(doc(db, 'artifacts', APP, 'stripe_customers', 'cus_1'), { uid: 'pro_1' });
  await setDoc(doc(db, 'artifacts', APP, 'stripe_unmatched', 'evt_2'), { email: 'x@y.org', amount: 4900, reason: 'no_account' });
});
const STRIPE = (db, c, id) => doc(db, 'artifacts', APP, c, id);
await it('a teacher CANNOT read stripe_events, stripe_customers or stripe_unmatched (get or list)', async () => {
  for (const c of ['stripe_events', 'stripe_customers', 'stripe_unmatched']) {
    await assertFails(getDoc(STRIPE(proT, c, c === 'stripe_events' ? 'evt_1' : c === 'stripe_customers' ? 'cus_1' : 'evt_2')));
    await assertFails(getDocs(collection(proT, 'artifacts', APP, c)));
  }
});
await it('a teacher CANNOT write any Stripe collection', async () => {
  await assertFails(setDoc(STRIPE(proT, 'stripe_events', 'evt_fake'), { uid: 'pro_1' }));
  await assertFails(setDoc(STRIPE(proT, 'stripe_customers', 'cus_fake'), { uid: 'pro_1' }));
  await assertFails(setDoc(STRIPE(proT, 'stripe_unmatched', 'evt_fake'), { email: 'a@b.org' }));
});
await it('a teacher CANNOT write teacher_plans (not even to extend a plan they have)', async () => {
  await assertFails(setDoc(PLAN(proT, 'pro_1'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'stripe', note: 'Stripe cs_fake', updatedAt: 1 }));
  await assertFails(setDoc(PLAN(freeT, 'free_1'), { plan: 'pro', proUntil: FUTURE(), grantedBy: 'stripe', note: 'Stripe cs_fake', updatedAt: 1 }));
});
await it('an anonymous student CANNOT read any Stripe collection', async () => {
  const anon = env.authenticatedContext('anon_s', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(getDocs(collection(anon, 'artifacts', APP, 'stripe_unmatched')));
  await assertFails(getDoc(STRIPE(anon, 'stripe_customers', 'cus_1')));
});
await it('the admin CAN read stripe_unmatched and stripe_events (Insider) but CANNOT write them, nor read stripe_customers', async () => {
  await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'stripe_unmatched')));
  await assertFails(setDoc(STRIPE(admin, 'stripe_unmatched', 'evt_3'), { email: 'a@b.org' }));
  await assertFails(deleteDoc(STRIPE(admin, 'stripe_unmatched', 'evt_2')));
  await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'stripe_events')));
  await assertFails(setDoc(STRIPE(admin, 'stripe_events', 'evt_admin'), { uid: 'x' }));
  await assertFails(getDocs(collection(admin, 'artifacts', APP, 'stripe_customers')));
});

// PRODUCT UPDATES + WEEKLY REPORT (2026-11-25). Teacher email choices live on the teacher's
// own profile: writable by them, by nobody else.
await it('a teacher CAN set productUpdates and weeklyReport on their own profile', async () => {
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { productUpdates: { optedIn: true, source: 'setup', updatedAt: 1 }, weeklyReport: false }, { merge: true }));
});
await it('nobody else CAN set productUpdates on a teacher profile (not a student, not another teacher)', async () => {
  const other = env.authenticatedContext('student_1').firestore();
  await assertFails(setDoc(U(other, 'teacher_1'), { productUpdates: { optedIn: true, source: 'setup', updatedAt: 1 } }, { merge: true }));
  const anon = env.authenticatedContext('anon_pu', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(U(anon, 'teacher_1'), { productUpdates: { optedIn: true, source: 'settings', updatedAt: 1 } }, { merge: true }));
});

// TEACHER EMAILS (AA-40, 2026-11-30). weeklyReport: the teacher's own choice, own doc only,
// true/false only. welcomeSentAt / classCodeEmailSentAt: written only by the functions.
await it('a teacher CAN turn their own weeklyReport off and on again', async () => {
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { weeklyReport: false }, { merge: true }));
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { weeklyReport: true }, { merge: true }));
});
await it('weeklyReport CANNOT be anything but true or false', async () => {
  await assertFails(setDoc(U(teacher, 'teacher_1'), { weeklyReport: 'off' }, { merge: true }));
  await assertFails(setDoc(U(teacher, 'teacher_1'), { weeklyReport: { on: false } }, { merge: true }));
});
await it('nobody else CAN set weeklyReport on a teacher profile (not another teacher, not a student, not anonymous)', async () => {
  const other = env.authenticatedContext('teacher_2', { email: 'o@school.org' }).firestore();
  await assertFails(setDoc(U(other, 'teacher_1'), { weeklyReport: false }, { merge: true }));
  await assertFails(setDoc(U(env.authenticatedContext('student_1').firestore(), 'teacher_1'), { weeklyReport: false }, { merge: true }));
  await assertFails(setDoc(U(env.authenticatedContext('anon_wr', { firebase: { sign_in_provider: 'anonymous' } }).firestore(), 'teacher_1'), { weeklyReport: false }, { merge: true }));
  await assertFails(setDoc(U(env.unauthenticatedContext().firestore(), 'teacher_1'), { weeklyReport: false }, { merge: true }));
});
await it('a teacher CANNOT write welcomeSentAt or classCodeEmailSentAt on their own profile', async () => {
  await assertFails(setDoc(U(teacher, 'teacher_1'), { welcomeSentAt: 1 }, { merge: true }));
  await assertFails(setDoc(U(teacher, 'teacher_1'), { classCodeEmailSentAt: 1 }, { merge: true }));
});
await it('a new profile CANNOT be created already carrying an email stamp', async () => {
  const fresh = env.authenticatedContext('fresh_stamp', { email: 'f@school.org', firebase: { identities: { 'google.com': ['1'] } } }).firestore();
  await assertFails(setDoc(U(fresh, 'fresh_stamp'), { role: 'student', welcomeSentAt: 1 }));
  await assertFails(setDoc(U(fresh, 'fresh_stamp'), { role: 'student', classCodeEmailSentAt: 1 }));
  await assertSucceeds(setDoc(U(fresh, 'fresh_stamp'), { role: 'student', weeklyReport: true }));
});
await it('a stamp the function wrote CANNOT be changed or cleared by the teacher, but the rest of the profile still saves', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(U(ctx.firestore(), 'teacher_1'), { welcomeSentAt: 111, classCodeEmailSentAt: 222 }, { merge: true });
  });
  await assertFails(setDoc(U(teacher, 'teacher_1'), { welcomeSentAt: 999 }, { merge: true }));
  await assertFails(setDoc(U(teacher, 'teacher_1'), { classCodeEmailSentAt: deleteField() }, { merge: true }));
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { lastLogin: 5, displayName: 'Ms Real' }, { merge: true }));
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { weeklyReport: false }, { merge: true }));
});

// RESCUE NOTES (RN1, AA-182). helpNotes: the teacher's own choice. rescueNoteAt and rescue_notes:
// written only by functions/rescue-notes.js; clearing either would bring a second note.
await it('a teacher CAN turn their own helpNotes off and on (true/false only); nobody else CAN', async () => {
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { helpNotes: false }, { merge: true }));
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { helpNotes: true }, { merge: true }));
  await assertFails(setDoc(U(teacher, 'teacher_1'), { helpNotes: 'off' }, { merge: true }));
  await assertFails(setDoc(U(env.authenticatedContext('student_1').firestore(), 'teacher_1'), { helpNotes: false }, { merge: true }));
});
await it('rescueNoteAt CANNOT be set, moved or cleared by the teacher; the rest of the profile still saves', async () => {
  await assertFails(setDoc(U(teacher, 'teacher_1'), { rescueNoteAt: 1 }, { merge: true }));
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(U(ctx.firestore(), 'teacher_1'), { rescueNoteAt: 111 }, { merge: true }); });
  await assertFails(setDoc(U(teacher, 'teacher_1'), { rescueNoteAt: 999 }, { merge: true }));
  await assertFails(setDoc(U(teacher, 'teacher_1'), { rescueNoteAt: deleteField() }, { merge: true }));
  await assertSucceeds(setDoc(U(teacher, 'teacher_1'), { helpNotes: true, lastLogin: 6 }, { merge: true }));
});
await it('rescue_notes: no browser CAN read or write the log, the class\'s teacher and the admin included', async () => {
  const R = (d) => doc(d, 'artifacts', APP, 'rescue_notes', 'KM7QPD');
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(R(ctx.firestore()), { uid: 'teacher_1', code: 'KM7QPD', sentAt: 1 }); });
  for (const who of [teacher, student, guest, admin]) {
    await assertFails(getDoc(R(who)));
    await assertFails(setDoc(R(who), { uid: 'teacher_1' }));
    await assertFails(deleteDoc(R(who)));
  }
});

// DELETION REQUESTS (AA-75, 2026-12-09). users/{uid}.deletionRequestedAt is set and cleared
// only by the adminUpdateUser callable (Admin SDK; functions/test/admin-users.test.js covers
// it). The owner can neither set nor clear it; the rest of their profile still saves.
await it('the owner CANNOT set deletionRequestedAt on their own profile (student, guest or teacher)', async () => {
  await assertFails(setDoc(U(student, 'student_1'), { deletionRequestedAt: serverTimestamp() }, { merge: true }));
  await assertFails(setDoc(U(guest, 'guest_1'), { deletionRequestedAt: 1 }, { merge: true }));
  await assertFails(setDoc(U(teacher, 'teacher_1'), { deletionRequestedAt: 1 }, { merge: true }));
  const fresh = env.authenticatedContext('fresh_del', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(U(fresh, 'fresh_del'), { role: 'student', deletionRequestedAt: 1 }));
  await assertSucceeds(setDoc(U(fresh, 'fresh_del'), { role: 'student' }));
});
await it('a logged deletion request CANNOT be cleared or moved by the owner; the admin write (Admin SDK) can, and the rest of the profile still saves', async () => {
  // What adminUpdateUser does: an Admin SDK write, which these rules never see.
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(U(ctx.firestore(), 'student_1'), { deletionRequestedAt: Timestamp.fromMillis(1000) }, { merge: true });
  });
  await assertFails(setDoc(U(student, 'student_1'), { deletionRequestedAt: deleteField() }, { merge: true }));
  await assertFails(setDoc(U(student, 'student_1'), { deletionRequestedAt: Timestamp.fromMillis(5000) }, { merge: true }));
  await assertFails(setDoc(U(admin, 'student_1'), { deletionRequestedAt: deleteField() }, { merge: true }), 'not from a browser, not even the admin');
  await assertSucceeds(setDoc(U(student, 'student_1'), { displayName: 'Arctic Fox Trot' }, { merge: true }));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(U(ctx.firestore(), 'student_1'), { deletionRequestedAt: deleteField() }, { merge: true });
    const after = (await getDoc(U(ctx.firestore(), 'student_1'))).data();
    if ('deletionRequestedAt' in after) throw new Error('the admin write did not clear it');
  });
});

// TEACHER NOTICES (AA-75). Insider's Message teachers: only the named teacher, signed in as a
// teacher, reads their notice. Never a student, not even one a notice names; nobody writes.
const NOTICE = (db, id) => doc(db, 'artifacts', APP, 'teacher_notices', id);
await it('teacher_notices: the named teacher CAN read their own notices; another teacher, a student and a guest CANNOT', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(NOTICE(ctx.firestore(), 'n_t1'), { toUid: 'teacher_1', sendId: 's1', subject: 'Hello', body: 'From William', sentAt: 1 });
    await setDoc(NOTICE(ctx.firestore(), 'n_t2'), { toUid: 'teacher_2', sendId: 's1', subject: 'Hello', body: 'From William', sentAt: 1 });
    // Belt and braces: even a notice naming a student (the function refuses to write one).
    await setDoc(NOTICE(ctx.firestore(), 'n_s1'), { toUid: 'student_1', sendId: 's1', subject: 'Hello', body: 'From William', sentAt: 1 });
    await setDoc(NOTICE(ctx.firestore(), 'n_g1'), { toUid: 'guest_1', sendId: 's1', subject: 'Hello', body: 'From William', sentAt: 1 });
  });
  const t1 = env.authenticatedContext('teacher_1', { email: 't@school.org', firebase: { identities: { email: ['t@school.org'] }, sign_in_provider: 'password' } }).firestore();
  const Q = (db, uid) => query(collection(db, 'artifacts', APP, 'teacher_notices'), where('toUid', '==', uid));
  await assertSucceeds(getDoc(NOTICE(t1, 'n_t1')));
  await assertSucceeds(getDocs(Q(t1, 'teacher_1')));
  await assertFails(getDoc(NOTICE(t1, 'n_t2')));
  await assertFails(getDocs(collection(t1, 'artifacts', APP, 'teacher_notices')));
  await assertFails(getDoc(NOTICE(student, 'n_s1')));
  await assertFails(getDocs(Q(student, 'student_1')));
  await assertFails(getDoc(NOTICE(guest, 'n_g1')));
  await assertFails(getDocs(Q(guest, 'guest_1')));
  // A teacher's uid without a teacher sign-in (an anonymous session) reads nothing either.
  const anonT = env.authenticatedContext('teacher_1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(getDoc(NOTICE(anonT, 'n_t1')));
  await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'teacher_notices')));
});
await it('teacher_notices: nobody CAN write one from a browser, the admin and the named teacher included', async () => {
  const t1 = env.authenticatedContext('teacher_1', { email: 't@school.org', firebase: { identities: { email: ['t@school.org'] }, sign_in_provider: 'password' } }).firestore();
  const row = { toUid: 'teacher_1', sendId: 's2', subject: 'x', body: 'y', sentAt: 1 };
  for (const db of [admin, t1, student, guest]) {
    await assertFails(setDoc(NOTICE(db, 'n_new'), row));
    await assertFails(deleteDoc(NOTICE(db, 'n_t1')));
  }
  await assertFails(addDoc(collection(student, 'artifacts', APP, 'teacher_notices'), { ...row, toUid: 'student_1' }));
});

// TEACHER CONTACTS (CH1, AA-184). Insider's Contact history: what the team logged about contacting
// a teacher. The admin allowlist only; never the teacher it names, a student or a visitor.
const CONTACT = (db, id) => doc(db, 'artifacts', APP, 'teacher_contacts', id);
const contactRow = (x = {}) => ({ uid: 'teacher_1', at: Timestamp.fromMillis(Date.now() - 864e5), channel: 'email', subject: 'Hello', note: 'A note', replied: false, repliedAt: null, by: 'balgood93@gmail.com', createdAt: serverTimestamp(), ...x });
const teacherCtx = () => env.authenticatedContext('teacher_1', { email: 't@school.org', firebase: { identities: { email: ['t@school.org'] }, sign_in_provider: 'password' } }).firestore();
await it('teacher_contacts: the admin CAN log, mark replied, edit and delete a contact', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'artifacts', APP, 'users', 'ct_teacher'), { role: 'teacher' });
    await setDoc(doc(ctx.firestore(), 'artifacts', APP, 'users', 'ct_consented'), { teacherConsent: { version: 'v1' } });
    await setDoc(doc(ctx.firestore(), 'artifacts', APP, 'users', 'ct_student'), { role: 'student' });
  });
  await assertSucceeds(setDoc(CONTACT(admin, 'c1'), contactRow({ uid: 'ct_teacher' })));
  await assertSucceeds(setDoc(CONTACT(admin, 'c2'), contactRow({ uid: 'ct_consented', channel: 'in_person', note: '' })));
  await assertSucceeds(setDoc(CONTACT(admin, 'c1'), { replied: true, repliedAt: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(CONTACT(admin, 'c1'), { subject: 'Hello again', channel: 'phone' }, { merge: true }));
  await assertSucceeds(getDocs(query(collection(admin, 'artifacts', APP, 'teacher_contacts'), where('uid', '==', 'ct_teacher'))));
  await assertSucceeds(deleteDoc(CONTACT(admin, 'c2')));
});
await it('teacher_contacts: the named teacher, a student, a guest and a signed-out visitor CANNOT read, write or delete one', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(CONTACT(ctx.firestore(), 'c_t1'), { ...contactRow(), createdAt: Timestamp.now() }); });
  for (const db of [teacherCtx(), student, guest, env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(CONTACT(db, 'c_t1')));
    await assertFails(getDocs(query(collection(db, 'artifacts', APP, 'teacher_contacts'), where('uid', '==', 'teacher_1'))));
    await assertFails(setDoc(CONTACT(db, 'c_new'), contactRow({ uid: 'ct_teacher' })));
    await assertFails(setDoc(CONTACT(db, 'c_t1'), { replied: true, repliedAt: serverTimestamp() }, { merge: true }));
    await assertFails(deleteDoc(CONTACT(db, 'c_t1')));
  }
});
await it('teacher_contacts: a contact about a student, an unknown uid, or with a wrong field CANNOT be saved', async () => {
  const bad = [{ uid: 'ct_student' }, { uid: 'nobody_here' }, { uid: '' }, { uid: 5 }, { channel: 'fax' }, { subject: '' }, { subject: 'x'.repeat(121) }, { note: 'x'.repeat(501) }, { note: 7 },
    { at: 'yesterday' }, { at: Timestamp.fromMillis(Date.now() + 3 * 864e5) }, { by: 'someone@else.org' }, { createdAt: Timestamp.fromMillis(1) }, { replied: true }, { replied: 'yes' }, { repliedAt: Timestamp.now() }, { extra: 1 }];
  for (const x of bad) await assertFails(setDoc(CONTACT(admin, 'c_bad'), contactRow({ uid: 'ct_teacher', ...x })));
  const { note, ...missing } = contactRow({ uid: 'ct_teacher' });
  await assertFails(setDoc(CONTACT(admin, 'c_bad'), missing));
  // Whose it is, who logged it and when never change.
  for (const x of [{ uid: 'ct_consented' }, { by: 'someone@else.org' }, { createdAt: serverTimestamp() }, { note: 'x'.repeat(501) }]) await assertFails(setDoc(CONTACT(admin, 'c1'), x, { merge: true }));
});
await it("weekly_report_log: the admin CAN read it; nobody else can, and nobody writes it from a browser", async () => {
  const LOG = (db) => doc(db, 'artifacts', APP, 'weekly_report_log', '2026-12-18_teacher_1');
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(LOG(ctx.firestore()), { uid: 'teacher_1', week: '2026-12-18', at: 1, by: 'schedule', classes: 1 }); });
  await assertSucceeds(getDocs(query(collection(admin, 'artifacts', APP, 'weekly_report_log'), where('uid', '==', 'teacher_1'))));
  await assertFails(setDoc(LOG(admin), { uid: 'teacher_1' }));
  for (const db of [teacherCtx(), student, guest]) { await assertFails(getDoc(LOG(db))); await assertFails(setDoc(LOG(db), { uid: 'teacher_1' })); }
});

// VISIT SOURCE on sessions (2026-11-25): short tokens only, fixed after create.
const SESS = (db, id) => doc(db, 'artifacts', APP, 'sessions', id);
await it('a session CAN carry a valid source map', async () => {
  const me = env.authenticatedContext('src_ok', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertSucceeds(setDoc(SESS(me, 'src_s1'), { uid: 'src_ok', module: 'watercycle', source: { src: 'email', utmCampaign: 'outreach-2026-11', refHost: 'l.facebook.com' } }));
});
await it('a session CANNOT carry a long, oddly-shaped or extra-field source', async () => {
  const me = env.authenticatedContext('src_bad', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(SESS(me, 'src_s2'), { uid: 'src_bad', source: { src: 'x'.repeat(500) } }));
  await assertFails(setDoc(SESS(me, 'src_s3'), { uid: 'src_bad', source: { src: 'Has Spaces@mail' } }));
  await assertFails(setDoc(SESS(me, 'src_s4'), { uid: 'src_bad', source: { src: 'email', email: 'kid@school.org' } }));
});
await it('a session source CANNOT be changed after the session is created', async () => {
  const me = env.authenticatedContext('src_ok', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertFails(setDoc(SESS(me, 'src_s1'), { source: { src: 'facebook' } }, { merge: true }));
  await assertSucceeds(setDoc(SESS(me, 'src_s1'), { activeMs: 5000 }, { merge: true }));
});

console.log('\nONE DASHBOARD (2026-11-27) — a student on /dashboard/ cannot read what the teacher views read');
// Mission Control now runs inside /dashboard/, the page every student loads. The teacher
// module is only imported for a teacher, but hiding it is not the protection: these are the
// reads /mission-control/teacher.js makes, tried by a student IN THE SAME CLASS (member_1,
// an anonymous session, as every student is). Every one must be denied by the rules.
{
  const kid = env.authenticatedContext('member_1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await it('a student CANNOT read a classmate\'s profile or the teacher\'s', async () => {
    await assertFails(getDoc(U(kid, 'student_1')));
    await assertFails(getDoc(U(kid, 'teacher_1')));
  });
  await it('a student CANNOT list the roster (either query the class view loads with)', async () => {
    await assertFails(getDocs(query(collection(kid, 'artifacts', APP, 'users'),
      where('classroomCode', '==', 'KM7QPD'), where('role', '==', 'student'))));
    await assertFails(getDocs(query(collection(kid, 'artifacts', APP, 'classroom_members'),
      where('classroomCode', '==', 'KM7QPD'))));
  });
  await it('a student CANNOT read a classmate\'s progress, scores or attempts', async () => {
    await assertFails(getDocs(collection(kid, 'artifacts', APP, 'users', 'student_1', 'module_progress')));
    await assertFails(getDocs(collection(kid, 'artifacts', APP, 'users', 'student_1', 'game_scores')));
    await assertFails(getDocs(collection(kid, 'artifacts', APP, 'users', 'student_1', 'game_scores', 'g1', 'scenario_attempts')));
  });
  await it('a student CANNOT read a classmate\'s sessions or events (Reports, Students)', async () => {
    await assertFails(getDocs(query(collection(kid, 'artifacts', APP, 'sessions'), where('uid', '==', 'student_1'))));
    await assertFails(getDocs(query(collection(kid, 'artifacts', APP, 'events'), where('uid', '==', 'student_1'))));
  });
  await it('a student CANNOT list the class\'s per-student extras', async () => {
    await assertFails(getDocs(query(collection(kid, 'artifacts', APP, 'classroom_assignments'),
      where('classroomCode', '==', 'KM7QPD'))));
  });
  await it('a student CANNOT read the teacher\'s plan, free-class marker or class list', async () => {
    await assertFails(getDoc(PLAN(kid, 'teacher_1')));
    await assertFails(getDoc(MARKER(kid, 'teacher_1')));
    await assertFails(getDocs(query(collection(kid, 'artifacts', APP, 'classrooms'), where('teacherUid', '==', 'teacher_1'))));
  });
  await it('a student CANNOT assign from a card (write the class\'s assigned fields)', async () => {
    await assertFails(setDoc(CLASS(kid, 'KM7QPD'), { assignedModules: ['social-intelligence'] }, { merge: true }));
    await assertFails(setDoc(CLASS(kid, 'KM7QPD'), { assignedSims: ['watercycle'] }, { merge: true }));
  });
  await it('...while the class\'s teacher CAN (the card Assign / Assigned ✓ write)', async () => {
    await assertSucceeds(setDoc(CLASS(teacher, 'KM7QPD'), { assignedModules: ['social-intelligence'], assignedSims: ['watercycle'] }, { merge: true }));
    await assertSucceeds(setDoc(CLASS(teacher, 'KM7QPD'), { assignedModules: [], assignedSims: [] }, { merge: true }));
  });
  await it('a student CAN still read their own class (what "Assigned by your teacher" needs)', async () => {
    await assertSucceeds(getDoc(CLASS(kid, 'KM7QPD')));
  });
}

// ════════════════════════════════════════════════════════════════════════════════
// ESPAÑOL STORIES (2026-11-27). No rule changed: the stories write the shapes every other
// activity writes. These pin acceptance criteria 1b and 2: a student in the class plays a
// story (session + summary on the 'espanol' stream, choice events, a game_scores record,
// module_progress for resume) using only their own session, and the class's teacher can read
// all of it, one student at a time; another teacher and a classmate cannot.
// ════════════════════════════════════════════════════════════════════════════════
console.log('\nESPAÑOL — a class member plays El Mundial / El Viaje; their teacher reads it');
{
  const kid = env.authenticatedContext('member_1', { provider_id: 'anonymous' }).firestore();
  const t2 = env.authenticatedContext('teacher_2', { email: 'o@school.org' }).firestore();
  const classmate = env.authenticatedContext('multi_1').firestore();
  const SESS = (db, id) => doc(db, 'artifacts', APP, 'sessions', id);
  const SCORE = (db, uid, id) => doc(db, 'artifacts', APP, 'users', uid, 'game_scores', id);
  const evt = (module, gameName, sessionId, event, meta, step) => ({
    uid: 'member_1', role: 'student', isGuest: true, module, gameName, stream: 'espanol', sessionId,
    event, step, meta, device: 'desktop', entry: 'dashboard', ts: Timestamp.now(), clientTs: Date.now(),
  });
  for (const [module, gameName, steps, sid, gates, path] of [
    ['el-mundial', 'El Mundial', 10, 'es_mundial_1', { 1: 1, 2: 0, 3: 1, 4: 1, 5: 1 }, { f1: 'metro' }],
    ['el-viaje', 'El Viaje', 12, 'es_viaje_1', { 1: 1, 2: 0, 3: 1, 4: 1, 5: 1 }, { f1: 'tienda', f2: 'dia', f3: 'tacos+agua' }],
  ]) {
    await it(`${gameName}: the student writes its session on the 'espanol' stream, with the summary`, async () => {
      await assertSucceeds(setDoc(SESS(kid, sid), {
        uid: 'member_1', role: 'student', isGuest: true, module, gameName, stream: 'espanol', sessionId: sid,
        stepsTotal: steps, startedAt: Timestamp.now(), lastSeenAt: Timestamp.now(), activeMs: 0, maxStep: 2,
        completed: false, device: 'desktop', entry: 'dashboard', source: { src: 'test' },
      }));
      await assertSucceeds(setDoc(SESS(kid, sid), { maxStep: steps, completed: true, activeMs: 1800000, summary: { gates, path, mode: 'solo', score: 4 } }, { merge: true }));
    });
    await it(`${gameName}: the student writes Puerta, fork and completion events`, async () => {
      await assertSucceeds(setDoc(doc(kid, 'artifacts', APP, 'events', `${sid}_g2`), evt(module, gameName, sid, 'choice', { scenarioIndex: 2, choiceIndex: 1, score: gates[2], category: 'gate' }, 5)));
      await assertSucceeds(setDoc(doc(kid, 'artifacts', APP, 'events', `${sid}_f1`), evt(module, gameName, sid, 'choice', { scenarioIndex: 'f1', choiceIndex: 1, category: 'fork' }, 3)));
      await assertSucceeds(setDoc(doc(kid, 'artifacts', APP, 'events', `${sid}_done`), evt(module, gameName, sid, 'module_complete', { finalScore: 4, percentage: 80, activeMs: 1800000 }, steps)));
    });
    await it(`${gameName}: the student writes game_scores and module_progress (resume) under their own uid`, async () => {
      await assertSucceeds(setDoc(SCORE(kid, 'member_1', sid), { gameName, completed: true, score: 4, finalScore: 4, maxScore: 5, lastUpdated: Timestamp.now() }, { merge: true }));
      await assertSucceeds(setDoc(PROGRESS(kid, 'member_1', module), { v: '1.9', finished: true, state: JSON.stringify({ done: { 1: 1, 2: 1 } }), lastUpdated: Timestamp.now() }, { merge: true }));
    });
    await it(`${gameName}: the class's teacher CAN read the completion, the summary (Puerta 2 = ${gates[2]}, the path) and the events`, async () => {
      const ss = await assertSucceeds(getDocs(query(collection(teacher, 'artifacts', APP, 'sessions'), where('uid', '==', 'member_1'))));
      const mine = ss.docs.map((d) => d.data()).find((d) => d.sessionId === sid);
      if (!mine || mine.completed !== true || mine.summary.gates[2] !== gates[2] || mine.summary.path.f1 !== path.f1) throw new Error(`summary not readable as written: ${JSON.stringify(mine && mine.summary)}`);
      const ev = await assertSucceeds(getDocs(query(EVENTS(teacher), where('uid', '==', 'member_1'))));
      const g2 = ev.docs.map((d) => d.data()).find((e) => e.sessionId === sid && e.event === 'choice' && e.meta.scenarioIndex === 2);
      if (!g2 || g2.stream !== 'espanol' || g2.meta.score !== gates[2]) throw new Error('Puerta 2 choice event not readable');
      const sc = await assertSucceeds(getDocs(collection(teacher, 'artifacts', APP, 'users', 'member_1', 'game_scores')));
      if (!sc.docs.some((d) => d.data().gameName === gameName && d.data().completed === true)) throw new Error('game_scores completion not readable');
      await assertSucceeds(getDoc(PROGRESS(teacher, 'member_1', module)));
    });
    await it(`${gameName}: another teacher CANNOT read any of it`, async () => {
      await assertFails(getDocs(query(collection(t2, 'artifacts', APP, 'sessions'), where('uid', '==', 'member_1'))));
      await assertFails(getDocs(query(EVENTS(t2), where('uid', '==', 'member_1'))));
      await assertFails(getDoc(SCORE(t2, 'member_1', sid)));
    });
    await it(`${gameName}: a classmate CANNOT read any of it`, async () => {
      await assertFails(getDoc(SESS(classmate, sid)));
      await assertFails(getDocs(query(EVENTS(classmate), where('uid', '==', 'member_1'))));
      await assertFails(getDoc(SCORE(classmate, 'member_1', sid)));
      await assertFails(getDoc(PROGRESS(classmate, 'member_1', module)));
    });
  }
  await it('a story event CANNOT carry a field outside the events allowlist (e.g. a name)', async () => {
    await assertFails(setDoc(doc(kid, 'artifacts', APP, 'events', 'es_bad'), { ...evt('el-mundial', 'El Mundial', 'es_mundial_1', 'ev_start', {}, 1), name: 'Sofía' }));
  });
  await it('the teacher CAN assign a story beside the simulations (assignedSims, per-student sims)', async () => {
    await assertSucceeds(setDoc(CLASS(teacher, 'KM7QPD'), { assignedSims: ['el-mundial', 'el-viaje'] }, { merge: true }));
    await assertSucceeds(setDoc(CLASS(teacher, 'KM7QPD'), { assignedSims: [] }, { merge: true }));
  });
}

// ── Presented sessions (Presentar en clase, rule #6d, 2026-11-27) ─────────────────────────
// One class-level document per time a teacher ran a story on the projector. Written and read
// by the class's own teacher only.
console.log('\nPresented sessions (Presentar en clase):');
{
  const PRES = (db, code) => collection(db, 'artifacts', APP, 'classrooms', code, 'presented_sessions');
  const session = (over = {}) => ({
    v: 1, story: 'el-mundial', classroomCode: 'KM7QPD', teacherUid: 'teacher_1', createdAt: serverTimestamp(),
    puertas: { 1: { rows: [{ key: null, mode: 'quick', quick: 'A', pick: 'A', right: true }, { key: '1', mode: 'exact', counts: { A: 18, B: 6 }, pick: 'A', right: true }] } },
    forks: { f1: 'plaza' }, checks: null, ...over,
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'OTHER9'), { teacherUid: 'teacher_other', createdAt: 1 });
    await setDoc(U(db, 'teacher_other'), { role: 'teacher', classroomCode: 'OTHER9', displayName: 'Mr Other' });
    await setDoc(doc(PRES(db, 'KM7QPD'), 'seeded'), { ...session(), createdAt: Timestamp.now() });
  });
  const other = env.authenticatedContext('teacher_other', { email: 'o@school.org' }).firestore();
  await it('the class\'s teacher CAN save a presented session to their own class', async () => {
    await assertSucceeds(addDoc(PRES(teacher, 'KM7QPD'), session()));
  });
  await it('the class\'s teacher CAN read and list their presented sessions', async () => {
    await assertSucceeds(getDoc(doc(PRES(teacher, 'KM7QPD'), 'seeded')));
    await assertSucceeds(getDocs(PRES(teacher, 'KM7QPD')));
  });
  await it('a student in the class CANNOT read or list presented sessions', async () => {
    await assertFails(getDoc(doc(PRES(student, 'KM7QPD'), 'seeded')));
    await assertFails(getDocs(PRES(student, 'KM7QPD')));
  });
  await it('a student CANNOT write a presented session', async () => {
    await assertFails(addDoc(PRES(student, 'KM7QPD'), session({ teacherUid: 'student_1' })));
    await assertFails(addDoc(PRES(student, 'KM7QPD'), session()));
  });
  await it('another teacher CANNOT read, list or write this class\'s presented sessions', async () => {
    await assertFails(getDoc(doc(PRES(other, 'KM7QPD'), 'seeded')));
    await assertFails(getDocs(PRES(other, 'KM7QPD')));
    await assertFails(addDoc(PRES(other, 'KM7QPD'), session({ teacherUid: 'teacher_other' })));
  });
  await it('a presented session CANNOT name another class, another teacher, or carry extra fields (e.g. names)', async () => {
    await assertFails(addDoc(PRES(teacher, 'KM7QPD'), session({ classroomCode: 'OTHER9' })));
    await assertFails(addDoc(PRES(teacher, 'KM7QPD'), session({ teacherUid: 'teacher_other' })));
    await assertFails(addDoc(PRES(teacher, 'KM7QPD'), session({ students: ['Sofía'] })));
    await assertFails(addDoc(PRES(teacher, 'KM7QPD'), session({ createdAt: Timestamp.fromMillis(1) })));
  });
  await it('a presented session CANNOT be edited after it is saved', async () => {
    await assertFails(setDoc(doc(PRES(teacher, 'KM7QPD'), 'seeded'), { story: 'el-viaje' }, { merge: true }));
  });
  await it('a guest CANNOT read presented sessions', async () => {
    await assertFails(getDocs(PRES(guest, 'KM7QPD')));
  });
}

// ── Postcard rubric taps (Embarque → Aduana, rule #6e, 2026-11-27) ────────────────────────
console.log('\nPostcard rubric taps:');
{
  const RUB = (db, code, id) => doc(db, 'artifacts', APP, 'classrooms', code, 'rubric_scores', id);
  const taps = (over = {}) => ({ uid: 'student_1', story: 'el-mundial', classroomCode: 'KM7QPD', teacherUid: 'teacher_1', levels: { 0: 2, 1: 1 }, updatedAt: serverTimestamp(), ...over });
  const other = env.authenticatedContext('teacher_other', { email: 'o@school.org' }).firestore();
  const member = env.authenticatedContext('member_1').firestore();
  await it('the class\'s teacher CAN save, change and read rubric taps for a student', async () => {
    await assertSucceeds(setDoc(RUB(teacher, 'KM7QPD', 'student_1_el-mundial'), taps()));
    await assertSucceeds(setDoc(RUB(teacher, 'KM7QPD', 'student_1_el-mundial'), taps({ levels: { 0: 2, 1: 2, 2: 0 } })));
    await assertSucceeds(getDoc(RUB(teacher, 'KM7QPD', 'student_1_el-mundial')));
    await assertSucceeds(getDocs(collection(teacher, 'artifacts', APP, 'classrooms', 'KM7QPD', 'rubric_scores')));
  });
  await it('a student CANNOT read their own rubric taps, a classmate\'s, or the list', async () => {
    await assertFails(getDoc(RUB(student, 'KM7QPD', 'student_1_el-mundial')));
    await assertFails(getDoc(RUB(member, 'KM7QPD', 'student_1_el-mundial')));
    await assertFails(getDocs(collection(student, 'artifacts', APP, 'classrooms', 'KM7QPD', 'rubric_scores')));
  });
  await it('a student CANNOT write rubric taps', async () => {
    await assertFails(setDoc(RUB(student, 'KM7QPD', 'student_1_el-mundial'), taps({ levels: { 0: 2, 1: 2, 2: 2, 3: 2 } })));
  });
  await it('another teacher CANNOT read or write this class\'s rubric taps', async () => {
    await assertFails(getDoc(RUB(other, 'KM7QPD', 'student_1_el-mundial')));
    await assertFails(setDoc(RUB(other, 'KM7QPD', 'student_1_el-mundial'), taps({ teacherUid: 'teacher_other' })));
  });
  await it('rubric taps CANNOT carry anything else (e.g. the postcard text), or sit at the wrong id', async () => {
    await assertFails(setDoc(RUB(teacher, 'KM7QPD', 'student_1_el-mundial'), taps({ text: 'Querida familia…' })));
    await assertFails(setDoc(RUB(teacher, 'KM7QPD', 'someone_else'), taps()));
    await assertFails(setDoc(RUB(teacher, 'KM7QPD', 'student_1_el-mundial'), taps({ classroomCode: 'OTHER9' })));
  });
}

// ADMIN AUDIT LOG + TEST FLAG (2026-11-28, rule #16 and isTestOk).
{
  console.log('\nADMIN AUDIT (16) — admin read-only; nobody writes it from a browser');
  const AUDIT = (db, id) => doc(db, 'artifacts', APP, 'admin_audit', id);
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(AUDIT(ctx.firestore(), 'a1'), { action: 'adminCreateUser', targetUids: ['x'], fieldsChanged: ['email'], by: 'learning@allgoodacademy.com', at: 1 });
  });
  const unverified = env.authenticatedContext('fake_admin', { email: 'balgood93@gmail.com', email_verified: false }).firestore();
  await it('the admin CAN read and list the audit log', async () => {
    await assertSucceeds(getDoc(AUDIT(admin, 'a1')));
    await assertSucceeds(getDocs(query(collection(admin, 'artifacts', APP, 'admin_audit'), orderBy('at', 'desc'), limit(200))));
  });
  await it('the admin CANNOT create, edit or delete an audit row', async () => {
    await assertFails(setDoc(AUDIT(admin, 'a2'), { action: 'x', targetUids: [], fieldsChanged: [], by: 'me', at: 1 }));
    await assertFails(setDoc(AUDIT(admin, 'a1'), { action: 'edited' }, { merge: true }));
    await assertFails(deleteDoc(AUDIT(admin, 'a1')));
  });
  await it('a teacher, a student, a guest and an unverified "admin" CANNOT read or write it', async () => {
    for (const db of [teacher, student, guest, unverified]) {
      await assertFails(getDoc(AUDIT(db, 'a1')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'admin_audit')));
      await assertFails(setDoc(AUDIT(db, 'a3'), { action: 'x' }));
    }
  });

  console.log('\nTEST FLAG — isTest on sessions and events');
  await it('a session and an event MAY carry isTest: true', async () => {
    await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'sessions', 'test_s1'), { uid: 'student_1', module: 'social-intelligence', startedAt: 1, isTest: true }));
    await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'events', 'test_e1'), { uid: 'student_1', module: 'social-intelligence', event: 'step', isTest: true, ts: 1 }));
  });
  await it('isTest must be a boolean, and cannot change once the session exists', async () => {
    await assertFails(setDoc(doc(student, 'artifacts', APP, 'sessions', 'test_s2'), { uid: 'student_1', startedAt: 1, isTest: 'yes' }));
    await assertFails(setDoc(doc(student, 'artifacts', APP, 'events', 'test_e2'), { uid: 'student_1', event: 'step', isTest: 1, ts: 1 }));
    await assertFails(setDoc(doc(student, 'artifacts', APP, 'sessions', 'test_s1'), { isTest: false }, { merge: true }));
    await assertSucceeds(setDoc(doc(student, 'artifacts', APP, 'sessions', 'test_s1'), { activeMs: 5 }, { merge: true }));
  });
  await it('an event still CANNOT carry a field outside the list (e.g. a name)', async () => {
    await assertFails(setDoc(doc(student, 'artifacts', APP, 'events', 'test_e3'), { uid: 'student_1', event: 'step', isTest: true, displayName: 'Sam', ts: 1 }));
  });
}

// ROLLUPS (2026-11-28, rule #17).
{
  console.log('\nROLLUPS (17) — insider_summary / insider_daily admin-only; class_summary for the class\'s own teacher');
  const SUM = (db, id) => doc(db, 'artifacts', APP, 'insider_summary', id);
  const DAYDOC = (db, id) => doc(db, 'artifacts', APP, 'insider_daily', id);
  const CLS = (db, code) => doc(db, 'artifacts', APP, 'class_summary', code);
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(SUM(db, 'overview'), { asOf: 1 });
    await setDoc(DAYDOC(db, '2026-11-28'), { date: '2026-11-28', sessions: 3 });
    await setDoc(CLS(db, 'KM7QPD'), { code: 'KM7QPD', students: 2, completed: 1 });
    await setDoc(doc(db, 'artifacts', APP, 'classrooms', 'OTHER9'), { teacherUid: 'teacher_other' });
    await setDoc(CLS(db, 'OTHER9'), { code: 'OTHER9', students: 9 });
  });
  await it('the admin CAN read the summaries, the daily documents and every class summary', async () => {
    await assertSucceeds(getDoc(SUM(admin, 'overview')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'insider_summary')));
    await assertSucceeds(getDocs(query(collection(admin, 'artifacts', APP, 'insider_daily'), orderBy('date', 'desc'), limit(90))));
    await assertSucceeds(getDoc(CLS(admin, 'OTHER9')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'class_summary')));
  });
  await it('a teacher, a student and a guest CANNOT read insider_summary or insider_daily', async () => {
    for (const db of [teacher, student, guest]) {
      await assertFails(getDoc(SUM(db, 'overview')));
      await assertFails(getDoc(SUM(db, 'teachers')));
      await assertFails(getDoc(DAYDOC(db, '2026-11-28')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'insider_daily')));
    }
  });
  await it('a teacher CAN read the summary of a class they own, and no other class\'s', async () => {
    await assertSucceeds(getDoc(CLS(teacher, 'KM7QPD')));
    await assertFails(getDoc(CLS(teacher, 'OTHER9')));
    await assertFails(getDocs(collection(teacher, 'artifacts', APP, 'class_summary')));
  });
  await it('a student in the class and a guest CANNOT read a class summary', async () => {
    await assertFails(getDoc(CLS(student, 'KM7QPD')));
    await assertFails(getDoc(CLS(guest, 'KM7QPD')));
  });
  await it('NOBODY can write a rollup from a browser, the admin included', async () => {
    for (const db of [admin, teacher, student]) {
      await assertFails(setDoc(SUM(db, 'overview'), { asOf: 2 }));
      await assertFails(setDoc(DAYDOC(db, '2026-11-29'), { sessions: 1 }));
      await assertFails(setDoc(CLS(db, 'KM7QPD'), { students: 99 }));
      await assertFails(deleteDoc(CLS(db, 'KM7QPD')));
    }
  });
}

// PEOPLE (#17c, ON1, AA-100): insider_people admin-read-only, nobody writes it from a browser;
// classrooms.firstAssignedAt set once, by the class's own teacher, as the server's time.
{
  console.log('\nPEOPLE (17c) — insider_people admin-read-only; firstAssignedAt set once by the class\'s teacher');
  const PPL = (db, id) => doc(db, 'artifacts', APP, 'insider_people', id);
  // A teacher with no free-class marker (so both classes are writable on their plan).
  const faT = env.authenticatedContext('teacher_fa1', { email: 'fa1@school.org' }).firestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(PPL(db, 'c000'), { rows: [{ uid: 'student_1', role: 'student', createdMs: 1, visits30: 2, days30: 1, weeks: [0, 0, 0, 0, 0, 0, 0, 1], steps: { join: 1 } }], chunk: 0, asOf: 1 });
    await setDoc(CLASS(db, 'FAONE1'), { teacherUid: 'teacher_fa1', teacherName: 'Ms First', createdAt: 1 });
    await setDoc(CLASS(db, 'FAOLD1'), { teacherUid: 'teacher_fa1', teacherName: 'Ms First', createdAt: 1, assignedModules: ['ddc'] });
  });
  await it('the admin CAN read insider_people (one chunk and the whole collection)', async () => {
    await assertSucceeds(getDoc(PPL(admin, 'c000')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'insider_people')));
  });
  await it('a teacher, a student and a guest CANNOT read insider_people', async () => {
    for (const db of [teacher, student, guest]) {
      await assertFails(getDoc(PPL(db, 'c000')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'insider_people')));
    }
  });
  await it('NOBODY can write or delete insider_people from a browser, the admin included', async () => {
    for (const db of [admin, teacher, student, guest]) {
      await assertFails(setDoc(PPL(db, 'c000'), { rows: [] }));
      await assertFails(setDoc(PPL(db, 'c999'), { rows: [] }));
      await assertFails(setDoc(PPL(db, 'c000'), { rows: [] }, { merge: true }));
      await assertFails(deleteDoc(PPL(db, 'c000')));
    }
  });
  await it('the class\'s teacher CAN set firstAssignedAt (server time) with the first assignment', async () => {
    await assertSucceeds(setDoc(CLASS(faT, 'FAONE1'), { assignedModules: ['ddc'], firstAssignedAt: serverTimestamp() }, { merge: true }));
  });
  await it('firstAssignedAt CANNOT change once set: not a new server time, not a typed time, not removed', async () => {
    await assertFails(setDoc(CLASS(faT, 'FAONE1'), { assignedGames: ['money-moves'], firstAssignedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(CLASS(faT, 'FAONE1'), { firstAssignedAt: Timestamp.fromMillis(1) }, { merge: true }));
    await assertFails(setDoc(CLASS(faT, 'FAONE1'), { firstAssignedAt: deleteField() }, { merge: true }));
  });
  await it('a later assignment that leaves firstAssignedAt alone still saves', async () => {
    await assertSucceeds(setDoc(CLASS(faT, 'FAONE1'), { assignedGames: ['money-moves'] }, { merge: true }));
    await assertSucceeds(setDoc(CLASS(faT, 'FAONE1'), { name: 'Period 3' }, { merge: true }));
  });
  await it('firstAssignedAt must be the server time: a typed (backdated) time is refused', async () => {
    await assertFails(setDoc(CLASS(faT, 'FAOLD1'), { firstAssignedAt: Timestamp.fromMillis(1000) }, { merge: true }));
    await assertFails(setDoc(CLASS(faT, 'FAOLD1'), { firstAssignedAt: 5 }, { merge: true }));
  });
  await it('another teacher, a student and a guest CANNOT set firstAssignedAt on a class', async () => {
    for (const db of [teacher, student, guest]) await assertFails(setDoc(CLASS(db, 'FAOLD1'), { firstAssignedAt: serverTimestamp() }, { merge: true }));
  });
  await it('a class CANNOT be created with firstAssignedAt already on it (the same create without it succeeds)', async () => {
    const fresh = env.authenticatedContext('teacher_fa2', { email: 'fa2@school.org', firebase: { sign_in_provider: 'password', identities: { email: ['fa2@school.org'] } } }).firestore();
    await assertFails(createClass(fresh, 'teacher_fa2', 'FANEW1', { firstAssignedAt: serverTimestamp() }));
    await assertSucceeds(createClass(fresh, 'teacher_fa2', 'FANEW1', {}));
  });
}

// RETENTION (#17b, AA-86): the all-time totals admin-read-only; the admin may change only the mode.
{
  console.log('\nRETENTION (17b) — insider_alltime admin-read-only; config/retention: the admin may set the mode, nothing else');
  const AT = (db, id) => doc(db, 'artifacts', APP, 'insider_alltime', id);
  const CFG = (db, id = 'retention') => doc(db, 'artifacts', APP, 'config', id);
  const by = 'balgood93@gmail.com';
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(AT(db, 'folded'), { students: 3 });
    await setDoc(AT(db, 'live'), { students: 9, asOf: 1 });
  });
  await it('the admin CAN read the all-time totals; a teacher, a student and a guest CANNOT', async () => {
    await assertSucceeds(getDoc(AT(admin, 'folded')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'insider_alltime')));
    for (const db of [teacher, student, guest]) { await assertFails(getDoc(AT(db, 'live'))); await assertFails(getDocs(collection(db, 'artifacts', APP, 'insider_alltime'))); }
  });
  await it('NOBODY writes the all-time totals from a browser, the admin included', async () => {
    for (const db of [admin, teacher, student]) { await assertFails(setDoc(AT(db, 'folded'), { students: 0 })); await assertFails(deleteDoc(AT(db, 'live'))); }
  });
  await it('the admin CAN set the mode to preview or delete, signed as themselves', async () => {
    await assertSucceeds(setDoc(CFG(admin), { mode: 'preview', updatedAt: serverTimestamp(), updatedBy: by }));
    await assertSucceeds(setDoc(CFG(admin), { mode: 'delete', updatedAt: serverTimestamp(), updatedBy: by }, { merge: true }));
    await assertSucceeds(getDoc(CFG(admin)));
  });
  await it('the mode CANNOT be anything else, and the admin CANNOT write lastRun or another config doc', async () => {
    await assertFails(setDoc(CFG(admin), { mode: 'now', updatedAt: serverTimestamp(), updatedBy: by }, { merge: true }));
    await assertFails(setDoc(CFG(admin), { mode: 'delete', updatedBy: 'someone@else.org' }, { merge: true }));
    await assertFails(setDoc(CFG(admin), { lastRun: { deleted: 0 } }, { merge: true }));
    await assertFails(setDoc(CFG(admin, 'other'), { mode: 'preview', updatedBy: by }));
    await assertFails(deleteDoc(CFG(admin)));
  });
  await it('the admin CAN change the mode when the job has already written lastRun', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(CFG(ctx.firestore()), { lastRun: { expired: 1 } }, { merge: true }); });
    await assertSucceeds(setDoc(CFG(admin), { mode: 'preview', updatedAt: serverTimestamp(), updatedBy: by }, { merge: true }));
  });
  await it('a teacher, a student and a guest CANNOT read or set the mode', async () => {
    for (const db of [teacher, student, guest]) { await assertFails(getDoc(CFG(db))); await assertFails(setDoc(CFG(db), { mode: 'delete', updatedBy: by }, { merge: true })); }
  });
}

// PAGE-VIEW COUNTERS (#18) and REACH / REVENUE (#19), 2026-11-28.
{
  console.log('\nMATH WITH JODI (AA-227) — config/math_lessons: anyone reads it, only the admin writes it, lesson ids and a time only');
  await it('a visitor with no sign-in, a guest, a student and a teacher CAN read which lessons are off; they CANNOT list config', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'artifacts', APP, 'config', 'math_lessons'), { off: ['factors'], updatedAt: new Date() }));
    for (const db of [env.unauthenticatedContext().firestore(), guest, student, teacher]) {
      await assertSucceeds(getDoc(doc(db, 'artifacts', APP, 'config', 'math_lessons')));
      await assertFails(getDoc(doc(db, 'artifacts', APP, 'config', 'retention')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'config')));
    }
  });
  await it('the admin CAN switch a lesson off and on; nobody else can', async () => {
    const at = (db) => doc(db, 'artifacts', APP, 'config', 'math_lessons');
    await assertSucceeds(setDoc(at(admin), { off: ['factors', 'place'], updatedAt: serverTimestamp() }));
    await assertSucceeds(setDoc(at(admin), { off: [], updatedAt: serverTimestamp() }));
    for (const db of [env.unauthenticatedContext().firestore(), guest, student, teacher]) await assertFails(setDoc(at(db), { off: ['place'], updatedAt: serverTimestamp() }));
  });
  await it('it can hold no words, no person and no other field, and it cannot be deleted', async () => {
    const at = doc(admin, 'artifacts', APP, 'config', 'math_lessons');
    for (const bad of [{ off: ['Hello there'], updatedAt: serverTimestamp() }, { off: 'place', updatedAt: serverTimestamp() }, { off: [], updatedAt: serverTimestamp(), updatedBy: 'x@example.com' }, { off: [] }, { off: [], updatedAt: new Date(0) }, { off: Array(101).fill('place'), updatedAt: serverTimestamp() }]) await assertFails(setDoc(at, bad));
    await assertFails(deleteDoc(at));
  });

  console.log('\nPAGE VIEWS (18) — anyone may add exactly 1 to a well-formed counter; only the admin reads');
  const today = new Date().toISOString().slice(0, 10);
  const PV = (db, id) => doc(db, 'artifacts', APP, 'pageviews_daily', id);
  const anonymous = env.unauthenticatedContext().firestore();
  const row = (over = {}) => ({ day: today, path: '/espanol/el-viaje/', src: 'facebook', utmSource: '', utmMedium: '', utmCampaign: 'fall', refHost: '', device: 'mobile', count: 1, ...over });
  const idOf = (r) => [r.day, r.path === '/' ? 'home' : r.path.replace(/^\/|\/$/g, '').replace(/\//g, '~'), r.src || '-', r.utmSource || '-', r.utmMedium || '-', r.utmCampaign || '-', r.refHost || '-', r.device].join('_');
  await it('a signed-out visitor CAN create a counter at 1 and then add exactly 1', async () => {
    const r = row();
    await assertSucceeds(setDoc(PV(anonymous, idOf(r)), r));
    await assertSucceeds(setDoc(PV(anonymous, idOf(r)), { ...r, count: 2 }));
    await assertSucceeds(setDoc(PV(guest, idOf(r)), { ...r, count: 3 }));
    const home = row({ path: '/', src: '', utmCampaign: '', refHost: 'google.com', device: 'desktop' });
    await assertSucceeds(setDoc(PV(anonymous, idOf(home)), home));
  });
  // AA-45: the dashboard at / counts its welcome screen
  // (/welcome/) and the role pick (/welcome/student/, /welcome/teacher/) as virtual paths
  // through the same counter. All these ids pass as they are.
  await it('/about/ and the welcome paths /welcome/, /welcome/student/ and /welcome/teacher/ CAN be counted', async () => {
    for (const path of ['/about/', '/welcome/', '/welcome/student/', '/welcome/teacher/']) {
      const r = row({ path, src: '', utmCampaign: '', device: 'desktop' });
      await assertSucceeds(setDoc(PV(anonymous, idOf(r)), r));
      await assertSucceeds(setDoc(PV(anonymous, idOf(r)), { ...r, count: 2 }));
    }
  });
  // WL1 (AA-89): the welcome path's new virtual paths, up to four segments deep
  // (/welcome/remind/teacher/signup/). No rules change: they fit #18's path pattern.
  await it('the WL1 welcome paths (join, tour, remind, switch) CAN be counted', async () => {
    for (const path of ['/welcome/join/', '/welcome/tour/1/', '/welcome/tour/skip/', '/welcome/remind/teacher/',
      '/welcome/remind/teacher/signup/', '/welcome/remind/student/save/', '/welcome/switch/student/',
      '/welcome/lead/the-dig/', '/welcome/lead/start-it/play/']) {
      const r = row({ path, src: '', utmCampaign: '', device: 'mobile' });
      await assertSucceeds(setDoc(PV(anonymous, idOf(r)), r));
      await assertSucceeds(setDoc(PV(anonymous, idOf(r)), { ...r, count: 2 }));
    }
  });
  await it('a counter CANNOT start above 1, jump, go down or have its fields changed', async () => {
    const r = row({ device: 'tablet' });
    await assertFails(setDoc(PV(anonymous, idOf(r)), { ...r, count: 50 }));
    await assertSucceeds(setDoc(PV(anonymous, idOf(r)), r));
    await assertFails(setDoc(PV(anonymous, idOf(r)), { ...r, count: 3 }));
    await assertFails(setDoc(PV(anonymous, idOf(r)), { ...r, count: 0 }));
    await assertFails(setDoc(PV(anonymous, idOf(r)), { ...r, count: 2, path: '/simulations/' }));
    await assertFails(deleteDoc(PV(anonymous, idOf(r))));
  });
  await it('a counter CANNOT carry anything else: a uid, free text, a query string, an odd path, device or day', async () => {
    const bad = [
      { uid: 'student_1' }, { note: 'hello' }, { src: 'Has Spaces' }, { src: 'x'.repeat(41) }, { path: '/espanol/?name=sam' },
      { path: 'https://evil.example/' }, { device: 'watch' }, { day: '2020-01-01' }, { refHost: 'google.com/search?q=secret' },
    ];
    for (const over of bad) { const r = row(over); await assertFails(setDoc(PV(anonymous, idOf(r).replace(/[/?:]/g, '~')), r)); }
    const r = row({ device: 'desktop' });
    await assertFails(setDoc(PV(anonymous, 'some-other-id'), r));   // the id must be the one its fields give
    const { refHost, ...missing } = r;
    await assertFails(setDoc(PV(anonymous, idOf(r)), missing));
  });
  await it('only the admin CAN read the counters', async () => {
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'pageviews_daily')));
    for (const db of [anonymous, guest, student, teacher]) {
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'pageviews_daily')));
      await assertFails(getDoc(PV(db, idOf(row()))));
    }
  });

  console.log('\nARTICLE COUNTERS (18b, AA-41) — anyone may add exactly 1 to one counter for today; only the admin reads');
  const AD = (db, id) => doc(db, 'artifacts', APP, 'article_daily', id);
  const adId = (slug, day = today) => `${day}_${slug}`;
  const COUNTERS = ['reads', 'up', 'down', 'down_too_long', 'down_not_what_i_needed', 'down_already_knew', 'try_clicks'];
  await it('a signed-out reader CAN create today\'s counter with one field at 1, then add exactly 1 to one field at a time', async () => {
    const id = adId('teaching-ser-vs-estar');
    await assertSucceeds(setDoc(AD(anonymous, id), { day: today, slug: 'teaching-ser-vs-estar', reads: 1 }));
    await assertSucceeds(setDoc(AD(anonymous, id), { up: 1 }, { merge: true }));
    await assertSucceeds(setDoc(AD(guest, id), { reads: 2 }, { merge: true }));
    for (const f of ['down', 'down_too_long', 'down_not_what_i_needed', 'down_already_knew', 'try_clicks']) await assertSucceeds(setDoc(AD(anonymous, id), { [f]: 1 }, { merge: true }));
    await assertSucceeds(setDoc(AD(anonymous, id), { try_clicks: 2 }, { merge: true }));
  });
  await it('a counter CANNOT start above 1, start with two fields, jump, go down, or move two fields at once', async () => {
    const id = adId('mistakes-that-teach');
    await assertFails(setDoc(AD(anonymous, id), { day: today, slug: 'mistakes-that-teach', reads: 5 }));
    await assertFails(setDoc(AD(anonymous, id), { day: today, slug: 'mistakes-that-teach', reads: 1, up: 1 }));
    await assertFails(setDoc(AD(anonymous, id), { day: today, slug: 'mistakes-that-teach', reads: 0 }));
    await assertFails(setDoc(AD(anonymous, id), { day: today, slug: 'mistakes-that-teach' }));
    await assertSucceeds(setDoc(AD(anonymous, id), { day: today, slug: 'mistakes-that-teach', up: 1 }));
    await assertFails(setDoc(AD(anonymous, id), { up: 3 }, { merge: true }));
    await assertFails(setDoc(AD(anonymous, id), { up: 0 }, { merge: true }));
    await assertFails(setDoc(AD(anonymous, id), { up: 2, reads: 1 }, { merge: true }));
    await assertFails(setDoc(AD(anonymous, id), { reads: 1.5 }, { merge: true }));
    await assertFails(setDoc(AD(anonymous, id), { slug: 'teaching-ser-vs-estar' }, { merge: true }));
    await assertFails(deleteDoc(AD(anonymous, id)));
    await assertFails(setDoc(AD(admin, id), { up: 99 }, { merge: true }));
  });
  await it('a counter CANNOT carry an extra field, a uid, free text, another day, an odd slug or a mismatched id', async () => {
    const slug = 'digital-citizenship-lessons';
    for (const over of [{ uid: 'student_1' }, { note: 'hello' }, { sessionId: 'abc' }, { ip: '10.0.0.1' }]) await assertFails(setDoc(AD(anonymous, adId(slug)), { day: today, slug, reads: 1, ...over }));
    await assertFails(setDoc(AD(anonymous, adId(slug, '2020-01-01')), { day: '2020-01-01', slug, reads: 1 }));
    await assertFails(setDoc(AD(anonymous, adId('Has Spaces')), { day: today, slug: 'Has Spaces', reads: 1 }));
    await assertFails(setDoc(AD(anonymous, adId('x'.repeat(61))), { day: today, slug: 'x'.repeat(61), reads: 1 }));
    await assertFails(setDoc(AD(anonymous, 'some-other-id'), { day: today, slug, reads: 1 }));
    await assertFails(setDoc(AD(anonymous, adId(slug)), { day: today, slug, views: 1 }));
    await assertSucceeds(setDoc(AD(anonymous, adId(slug)), { day: today, slug, reads: 1 }));
    await assertFails(setDoc(AD(anonymous, adId(slug)), { extra: 'x' }, { merge: true }));
    await assertFails(setDoc(AD(anonymous, adId(slug)), { day: today, slug, reads: 2, up: 0 }));
  });
  await it('only the admin CAN read article counters', async () => {
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'article_daily')));
    for (const db of [anonymous, guest, student, teacher]) {
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'article_daily')));
      await assertFails(getDoc(AD(db, adId('teaching-ser-vs-estar'))));
    }
  });
  await it('signupSource: written once as "article:<slug>" or "invite:<lesson id>" on your own profile, never changed, removed or forged', async () => {
    const t = env.authenticatedContext('signup_t1', { email: 's1@school.org', firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['2001'] } } }).firestore();
    const ref = (db, uid) => doc(db, 'artifacts', APP, 'users', uid);
    await assertSucceeds(setDoc(ref(t, 'signup_t1'), { displayName: 'Ms. S', email: 's1@school.org', isGuest: false, role: 'student', signupSource: 'article:mistakes-that-teach' }));
    await assertFails(setDoc(ref(t, 'signup_t1'), { signupSource: 'article:teaching-ser-vs-estar' }, { merge: true }));
    await assertFails(setDoc(ref(t, 'signup_t1'), { signupSource: deleteField() }, { merge: true }));
    await assertSucceeds(setDoc(ref(t, 'signup_t1'), { displayName: 'Ms. Smith' }, { merge: true }));
    const t2 = env.authenticatedContext('signup_t2', { email: 's2@school.org' }).firestore();
    await assertSucceeds(setDoc(ref(t2, 'signup_t2'), { displayName: 'T2', role: 'student' }));
    for (const bad of ['facebook', 'article:', 'article:Has Spaces', 'article:x?y', 'article:' + 'x'.repeat(61)]) await assertFails(setDoc(ref(t2, 'signup_t2'), { signupSource: bad }, { merge: true }));
    await assertFails(setDoc(ref(t2, 'signup_t2'), { signupSource: 7 }, { merge: true }));
    await assertSucceeds(setDoc(ref(t2, 'signup_t2'), { signupSource: 'article:digital-citizenship-lessons' }, { merge: true }));
    await assertFails(setDoc(ref(t, 'signup_t2'), { signupSource: 'article:mistakes-that-teach' }, { merge: true }));
    // AA-186 (IC1): "invite:<lesson id>", under the same rule: that form only, once.
    const t3 = env.authenticatedContext('signup_t3', { email: 's3@school.org' }).firestore();
    await assertSucceeds(setDoc(ref(t3, 'signup_t3'), { displayName: 'T3', role: 'student' }));
    for (const bad of ['invite:', 'invite:The Dig', 'invite:the-dig:ms-rivera', 'invite:s@school.org', 'teacher:the-dig', 'xinvite:the-dig', 'invite:' + 'x'.repeat(62)]) await assertFails(setDoc(ref(t3, 'signup_t3'), { signupSource: bad }, { merge: true }));
    await assertFails(setDoc(ref(t, 'signup_t3'), { signupSource: 'invite:the-dig' }, { merge: true }));
    await assertSucceeds(setDoc(ref(t3, 'signup_t3'), { signupSource: 'invite:the-dig' }, { merge: true }));
    await assertFails(setDoc(ref(t3, 'signup_t3'), { signupSource: 'invite:start-it' }, { merge: true }));
    await assertFails(setDoc(ref(t3, 'signup_t3'), { signupSource: deleteField() }, { merge: true }));
  });

  console.log('\nREACH AND REVENUE (19) — typed in by the admin; numbers only');
  const SW = (db, id) => doc(db, 'artifacts', APP, 'social_weekly', id);
  const TPT = (db, id) => doc(db, 'artifacts', APP, 'tpt_monthly', id);
  await it('the admin CAN save and read a week of social numbers and a month of TPT', async () => {
    await assertSucceeds(setDoc(SW(admin, '2026-W48'), { week: '2026-W48', platforms: { facebook: { posts: 3, reach: 1200, followers: 410, clicks: 37 } }, updatedAt: serverTimestamp(), updatedBy: 'balgood93@gmail.com' }));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'social_weekly')));
    await assertSucceeds(setDoc(TPT(admin, '2026-11'), { month: '2026-11', units: 14, gross: 56, net: 44.8, note: '', updatedAt: serverTimestamp(), updatedBy: 'balgood93@gmail.com' }));
    await assertSucceeds(getDoc(TPT(admin, '2026-11')));
  });
  await it('a malformed id, a wrong shape or a negative number is refused', async () => {
    await assertFails(setDoc(SW(admin, 'week-48'), { week: 'week-48', platforms: {} }));
    await assertFails(setDoc(SW(admin, '2026-W49'), { week: '2026-W48', platforms: {} }));
    await assertFails(setDoc(SW(admin, '2026-W49'), { week: '2026-W49', platforms: {}, secret: 'x' }));
    await assertFails(setDoc(TPT(admin, '2026-12'), { month: '2026-12', units: -1, gross: 0, net: 0 }));
    await assertFails(setDoc(TPT(admin, '2026-12'), { month: '2026-12', units: 1, gross: 'lots', net: 0 }));
  });
  await it('nobody else can read or write them, and channels_daily is never writable from a browser', async () => {
    for (const db of [teacher, student, guest]) {
      await assertFails(getDoc(SW(db, '2026-W48')));
      await assertFails(getDoc(TPT(db, '2026-11')));
      await assertFails(setDoc(SW(db, '2026-W50'), { week: '2026-W50', platforms: {} }));
      await assertFails(setDoc(TPT(db, '2026-10'), { month: '2026-10', units: 1, gross: 1, net: 1 }));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'channels_daily')));
    }
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'channels_daily')));
    await assertFails(setDoc(doc(admin, 'artifacts', APP, 'channels_daily', '2026-11-28_ga4'), { users: 1 }));
  });
  // AA-96: TPT snapshots, one document per date.
  const SNAP = (db, id) => doc(db, 'artifacts', APP, 'tpt_snapshots', id);
  const snap = (over = {}) => ({ date: '2026-12-10', schemaVersion: 1, source: 'manual', listings: 16, pageviews: 624, downloads: 490, wishlists: 15, sales: 0, reviews: 1, rating: 4, followers: 37, actions: [{ text: 'Watch La selva: 11 views, 1 download', done: false, doneAt: null }], savedAt: serverTimestamp(), savedBy: 'balgood93@gmail.com', ...over });
  await it('tpt_snapshots: the admin CAN save, re-save, tick a next action and read a snapshot', async () => {
    await assertSucceeds(setDoc(SNAP(admin, '2026-12-10'), snap()));
    await assertSucceeds(setDoc(SNAP(admin, '2026-12-10'), snap({ source: 'agent', rating: 4.5, columns: ['Product', 'Views'], rows: [{ c: ['La selva', 11] }] })));
    await assertSucceeds(setDoc(SNAP(admin, '2026-12-10'), { actions: [{ text: 'Watch La selva: 11 views, 1 download', done: true, doneAt: Timestamp.now() }] }, { merge: true }));
    await assertSucceeds(getDoc(SNAP(admin, '2026-12-10')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'tpt_snapshots')));
    await assertSucceeds(setDoc(SNAP(admin, '2026-12-11'), snap({ date: '2026-12-11', actions: [] })));
  });
  await it('tpt_snapshots: a bad id, a wrong date, a negative or fractional count, a rating past 5, 4 actions or an extra field is refused', async () => {
    await assertFails(setDoc(SNAP(admin, '2026-12'), snap({ date: '2026-12' })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap()));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', pageviews: -1 })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', downloads: 1.5 })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', followers: '37' })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', rating: 5.5 })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', schemaVersion: 2 })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', source: 'bot' })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', actions: ['a', 'b', 'c', 'd'].map(text => ({ text, done: false, doneAt: null })) })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', actions: [{ text: 'x', done: 'yes' }] })));
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), snap({ date: '2026-12-12', studentName: 'x' })));
    const { listings, ...noListings } = snap({ date: '2026-12-12' });
    await assertFails(setDoc(SNAP(admin, '2026-12-12'), noListings));
  });
  await it('tpt_snapshots: nobody but the admin can read or write them, an unverified admin email included', async () => {
    const fake = env.authenticatedContext('fake_admin_tpt', { email: 'balgood93@gmail.com', email_verified: false }).firestore();
    for (const db of [teacher, student, guest, fake, env.unauthenticatedContext().firestore()]) {
      await assertFails(getDoc(SNAP(db, '2026-12-10')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'tpt_snapshots')));
      await assertFails(setDoc(SNAP(db, '2026-12-09'), snap({ date: '2026-12-09' })));
      await assertFails(setDoc(SNAP(db, '2026-12-10'), { actions: [] }, { merge: true }));
      await assertFails(deleteDoc(SNAP(db, '2026-12-10')));
    }
  });
  // AA-99: one document per TPT listing, keyed by its TPT product ID (or "t-" + title).
  const LST = (db, id) => doc(db, 'artifacts', APP, 'tpt_listings', id);
  const listing = (over = {}) => ({ schemaVersion: 1, title: 'La selva class playbook', hub: 'Spanish', paid: false, aliases: [], notes: [], firstSeen: '2026-12-10', lastSeen: '2026-12-10', removedOn: null, updatedAt: serverTimestamp(), ...over });
  await it('tpt_listings: the admin CAN create, rename, mark removed, add notes, change hub and paid, and read listings', async () => {
    await assertSucceeds(setDoc(LST(admin, '18577989'), listing()));
    await assertSucceeds(setDoc(LST(admin, 't-the-dig-guide'), listing({ title: 'The Dig guide', hub: 'Simulations' })));
    await assertSucceeds(setDoc(LST(admin, '18577989'), listing({ title: 'La selva playbook', aliases: ['La selva class playbook'], lastSeen: '2026-12-15' })));
    await assertSucceeds(setDoc(LST(admin, '18577989'), listing({ removedOn: '2026-12-18', lastSeen: '2026-12-15' })));
    await assertSucceeds(setDoc(LST(admin, '18577989'), { notes: [{ date: '2026-12-11', text: 'Cover redone' }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertSucceeds(setDoc(LST(admin, '18577989'), { notes: [{ date: '2026-12-11', text: 'Cover redone' }, { date: '2026-12-12', text: 'In Note to Followers' }], updatedAt: serverTimestamp() }, { merge: true }));
    const n29 = Array.from({ length: 29 }, (_, i) => ({ date: '2026-12-11', text: `Note ${i}` }));
    await assertSucceeds(setDoc(LST(admin, '18577969'), listing()));
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(LST(ctx.firestore(), '18577969'), { notes: n29 }, { merge: true }); });
    await assertSucceeds(setDoc(LST(admin, '18577969'), { notes: [...n29, { date: '2026-12-12', text: 'Note 29' }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(LST(admin, '18577969'), { notes: [...n29, { date: '2026-12-12', text: 'Note 29' }, { date: '2026-12-12', text: 'Note 30' }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertSucceeds(setDoc(LST(admin, '18577989'), { hub: 'Other', paid: true, updatedAt: serverTimestamp() }, { merge: true }));
    await assertSucceeds(setDoc(LST(admin, '18500658'), listing({ title: 'Simulation Facilitator Guides Bundle', hub: 'Simulations', paid: true, aliases: Array.from({ length: 10 }, (_, i) => `Old title ${i}`) })));
    await assertSucceeds(getDoc(LST(admin, '18577989')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'tpt_listings')));
  });
  await it('tpt_listings: a bad key, an unknown hub, 11 aliases, a 31st note, a note on create, a long or undated note, a rewritten note, a missing field or an extra field is refused', async () => {
    await assertFails(setDoc(LST(admin, 'La selva'), listing()));
    await assertFails(setDoc(LST(admin, 'x-123'), listing()));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ hub: 'Math' })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ paid: 'no' })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ title: '' })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ schemaVersion: 2 })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ aliases: Array.from({ length: 11 }, (_, i) => `Old ${i}`) })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ aliases: [42] })));
    // A listing is created with no notes; they are added one at a time afterwards.
    await assertFails(setDoc(LST(admin, '18577990'), listing({ notes: [{ date: '2026-12-11', text: 'x' }] })));
    await assertSucceeds(setDoc(LST(admin, '18577993'), listing()));
    const add = (n) => setDoc(LST(admin, '18577993'), { notes: [n], updatedAt: serverTimestamp() }, { merge: true });
    await assertFails(add({ date: '2026-12-11', text: 'x'.repeat(201) }));
    await assertFails(add({ date: '2026-12-11', text: '' }));
    await assertFails(add({ text: 'no date' }));
    await assertFails(add({ date: 'Dec 11', text: 'x' }));
    await assertFails(add({ date: '2026-12-11', text: 'x', by: 'someone' }));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ firstSeen: '12/10/2026' })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ removedOn: 'yesterday' })));
    await assertFails(setDoc(LST(admin, '18577990'), listing({ buyerEmail: 'x@y.org' })));
    // An update may only append one note and must leave the earlier ones as they were.
    await assertSucceeds(setDoc(LST(admin, '18577992'), listing()));
    await assertSucceeds(setDoc(LST(admin, '18577992'), { notes: [{ date: '2026-12-11', text: 'First' }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(LST(admin, '18577992'), { notes: [{ date: '2026-12-11', text: 'Rewritten' }, { date: '2026-12-12', text: 'Second' }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(LST(admin, '18577992'), { notes: [{ date: '2026-12-11', text: 'First' }, { date: '2026-12-12', text: 'x'.repeat(201) }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(LST(admin, '18577992'), { notes: [{ date: '2026-12-11', text: 'First' }, { date: '2026-12-12', text: 'a' }, { date: '2026-12-12', text: 'b' }], updatedAt: serverTimestamp() }, { merge: true }));
    await assertFails(setDoc(LST(admin, '18577992'), { hub: 'Math', updatedAt: serverTimestamp() }, { merge: true }));
    const { lastSeen, ...noLastSeen } = listing();
    await assertFails(setDoc(LST(admin, '18577990'), noLastSeen));
  });
  await it('tpt_listings: nobody but the admin can read or write them, an unverified admin email included', async () => {
    const fake = env.authenticatedContext('fake_admin_tl', { email: 'balgood93@gmail.com', email_verified: false }).firestore();
    for (const db of [teacher, student, guest, fake, env.unauthenticatedContext().firestore()]) {
      await assertFails(getDoc(LST(db, '18577989')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'tpt_listings')));
      await assertFails(setDoc(LST(db, '18577991'), listing()));
      await assertFails(setDoc(LST(db, '18577989'), { hub: 'Labs', updatedAt: serverTimestamp() }, { merge: true }));
      await assertFails(deleteDoc(LST(db, '18577989')));
    }
  });
  await it('channel_config: the admin CAN save the GA4 property IDs (digits only) and read the status; nobody else, and never the status', async () => {
    const CFG = (db, id) => doc(db, 'artifacts', APP, 'channel_config', id);
    await assertSucceeds(setDoc(CFG(admin, 'main'), { ga4Product: '123456789', ga4Marketing: '', updatedAt: serverTimestamp(), updatedBy: 'balgood93@gmail.com' }));
    await assertSucceeds(getDoc(CFG(admin, 'main')));
    await assertSucceeds(getDoc(CFG(admin, 'status')));
    await assertFails(setDoc(CFG(admin, 'main'), { ga4Product: 'G-EN4M7T3BLQ' }));
    await assertFails(setDoc(CFG(admin, 'main'), { ga4Product: '1', apiKey: 'secret' }));
    await assertFails(setDoc(CFG(admin, 'status'), { sources: {} }));
    for (const db of [teacher, student, guest]) { await assertFails(getDoc(CFG(db, 'main'))); await assertFails(setDoc(CFG(db, 'main'), { ga4Product: '1' })); }
  });
  // 19. The Insider Playbook (AA-33): the compiled entries and the Help-signal verdicts.
  await it('playbook: the admin CAN read the compiled Playbook; nobody can write it from a browser, the admin included', async () => {
    const PB = (db) => doc(db, 'artifacts', APP, 'insider', 'playbook');
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(PB(ctx.firestore()), { version: 1, entries: [{ id: 'x' }] }); });
    await assertSucceeds(getDoc(PB(admin)));
    await assertFails(setDoc(PB(admin), { version: 1, entries: [] }));
    await assertFails(deleteDoc(PB(admin)));
  });
  await it('playbook: a signed-out visitor, a teacher, a student and a guest CANNOT read the Playbook or the signals doc', async () => {
    const nobody = env.unauthenticatedContext().firestore();
    // An unverified account claiming an admin email is not the admin.
    const fake = env.authenticatedContext('fake_admin', { email: 'balgood93@gmail.com', email_verified: false }).firestore();
    for (const db of [nobody, teacher, student, guest, fake]) {
      await assertFails(getDoc(doc(db, 'artifacts', APP, 'insider', 'playbook')));
      await assertFails(getDoc(doc(db, 'artifacts', APP, 'insider', 'playbook_signals')));
      await assertFails(getDocs(collection(db, 'artifacts', APP, 'insider')));
    }
  });
  await it('playbook_signals: the admin CAN save verdicts (and read them back); malformed or foreign writes are refused', async () => {
    const SIG = (db, id = 'playbook_signals') => doc(db, 'artifacts', APP, 'insider', id);
    const ok = { verdicts: { 'search:print roster': 'UI fix', 'article:lost-progress': 'Write help' }, updatedAt: serverTimestamp(), updatedBy: 'balgood93@gmail.com' };
    await assertSucceeds(setDoc(SIG(admin), ok));
    await assertSucceeds(getDoc(SIG(admin)));
    await assertFails(setDoc(SIG(admin), { ...ok, uid: 'student_1' }));
    await assertFails(setDoc(SIG(admin), { ...ok, verdicts: 'UI fix' }));
    await assertFails(setDoc(SIG(admin), { ...ok, updatedBy: 'someone@else.org' }));
    await assertFails(setDoc(SIG(admin), { ...ok, updatedAt: 5 }));
    await assertFails(setDoc(SIG(admin, 'other_doc'), ok));
    await assertFails(deleteDoc(SIG(admin)));
    for (const db of [teacher, student, guest]) await assertFails(setDoc(SIG(db), { ...ok, updatedBy: 't@school.org' }));
  });
  // AA-193 (TO1): a student can't message us. Adults can: a visitor on a public form (an anonymous
  // session with no profile), and a teacher.
  const M = (db) => collection(db, 'artifacts', APP, 'messages');
  const anon = (uid, ageMin = 0) => env.authenticatedContext(uid, { auth_time: Math.floor(Date.now() / 1000) - ageMin * 60, firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore();
  await it('messages: a student CANNOT create one, however they are signed in and whatever source they claim', async () => {
    const save = env.authenticatedContext('student_1', { email: 'abc@save.allgoodacademy.com', firebase: { sign_in_provider: 'password', identities: { email: ['abc@save.allgoodacademy.com'] } } }).firestore();
    const google = env.authenticatedContext('student_1', { email: 'kid@gmail.com', firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['1'], email: ['kid@gmail.com'] } } }).firestore();
    for (const [db, uid] of [[student, 'student_1'], [guest, 'guest_1'], [anon('student_1'), 'student_1'], [anon('guest_1'), 'guest_1'], [save, 'student_1'], [google, 'student_1']]) {
      for (const source of ['Dashboard', 'Español hub', 'About', 'For teachers', 'Allgood OS landing page', "Jodi's Schoolhouse: Reading the Room"]) {
        await assertFails(addDoc(M(db), { senderUid: uid, senderName: 'Sunny Bear', senderEmail: null, message: 'hi', source, timestamp: serverTimestamp(), isGuest: true }));
      }
    }
  });
  await it('messages: a session with no profile that has been open a while (a game or simulation) CANNOT create one', async () => {
    for (const source of ['About', 'For teachers', 'Allgood OS landing page']) await assertFails(addDoc(M(anon('sim_player', 6)), { senderUid: 'sim_player', message: 'hi', source, timestamp: serverTimestamp(), isGuest: true }));
  });
  await it('messages: a teacher CAN still write to the team, with a class or with the terms accepted', async () => {
    const tt = (uid) => env.authenticatedContext(uid, { email: `${uid}@school.org`, firebase: { sign_in_provider: 'password', identities: { email: [`${uid}@school.org`] } } }).firestore();
    await env.withSecurityRulesDisabled((ctx) => setDoc(U(ctx.firestore(), 'msg_terms'), { role: 'student', isGuest: false, teacherConsent: { version: 'v1', acceptedAt: 1 } }));
    for (const uid of ['teacher_1', 'msg_terms']) await assertSucceeds(addDoc(M(tt(uid)), { senderUid: uid, senderName: 'Ms Real', senderEmail: `${uid}@school.org`, message: 'A bug', source: 'Dashboard', timestamp: serverTimestamp(), isGuest: false }));
    await assertFails(addDoc(M(tt('teacher_1')), { senderUid: 'msg_terms', message: 'x', source: 'Dashboard', timestamp: serverTimestamp() }));
    await assertFails(addDoc(M(tt('nobody_yet')), { senderUid: 'nobody_yet', message: 'x', source: 'Dashboard', timestamp: serverTimestamp() }));
  });
  await it('messages: the Allgood OS contact form CAN still send (an adult visitor, no profile)', async () => {
    await assertSucceeds(addDoc(M(anon('visitor_os')), { senderUid: 'visitor_os', senderName: 'A Buyer', senderEmail: 'buyer@example.com', message: 'Tell me more', source: 'Allgood OS landing page', page: 'https://allgoodacademy.com/allgoodos/', referrer: null, timestamp: serverTimestamp(), isGuest: true }));
    await assertFails(addDoc(M(anon('visitor_os')), { senderUid: 'visitor_os', message: 'x', source: 'Dashboard', timestamp: serverTimestamp() }));
  });
  await it('messages: an anonymous visitor CAN send a contact-form message with replyTo, teaches and pilot; malformed extras are refused', async () => {
    const guest = anon('visitor_1');
    const base = { senderUid: 'visitor_1', senderName: 'Guest', senderEmail: null, message: 'Hi William', source: 'About', timestamp: serverTimestamp(), isGuest: true };
    await assertSucceeds(addDoc(M(guest), base));
    await assertSucceeds(addDoc(M(guest), { ...base, replyTo: 't@school.org', teaches: '7th grade science', pilot: true }));
    await assertFails(addDoc(M(guest), { ...base, senderUid: 'student_1' }));
    await assertFails(addDoc(M(guest), { ...base, pilot: 'yes' }));
    await assertFails(addDoc(M(guest), { ...base, teaches: 'x'.repeat(201) }));
    await assertFails(addDoc(M(guest), { ...base, replyTo: 'x'.repeat(255) }));
    await assertFails(addDoc(M(guest), { ...base, replyTo: 42 }));
    await assertFails(getDocs(M(guest)));
  });
}

// ═══════════════════════════════════════════════════════════════════════════════════════
// AA-117 (TA1): THE TEACHER STREAM. Only a signed-in, non-anonymous teacher writes a
// stream: 'teacher' event; only the admin reads one; no teacher reads another teacher's
// events through 11b, not even one who joined their class as a member.
// ═══════════════════════════════════════════════════════════════════════════════════════
console.log('\nTEACHER STREAM (AA-117) — teachers write their own path; only the admin reads it');
{
  const pw = (uid, email) => env.authenticatedContext(uid, { email, firebase: { sign_in_provider: 'password', identities: { email: [email] } } }).firestore();
  const t1 = pw('teacher_1', 't@school.org');
  const t2 = pw('teacher_2', 'o@school.org');
  const kid = pw('student_1', 'kid@notsave.example');
  const anonT = env.authenticatedContext('anon_teacher', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(U(db, 'anon_teacher'), { role: 'teacher', classroomCode: 'KM7QPD', displayName: 'Anon' });
    // teacher_2 joined teacher_1's class as a member (it happens: AA-68's fixture has one).
    await setDoc(MEMBER(db, 'KM7QPD', 'teacher_2'), { classroomCode: 'KM7QPD', uid: 'teacher_2', joinedAt: 1 });
    await setDoc(doc(db, 'artifacts', APP, 'events', 'tev_t2'), { uid: 'teacher_2', role: 'teacher', isGuest: false, stream: 'teacher', module: 'mission-control', event: 't_view', meta: { view: 'mc:assign' }, ts: 5 });
    await setDoc(doc(db, 'artifacts', APP, 'events', 'tev_t2_learn'), { uid: 'teacher_2', role: 'teacher', stream: 'core', module: 'privacy-security', event: 'choice', meta: { score: 3 }, ts: 6 });
  });
  const TEV = (uid, extra = {}) => ({ schema: 1, uid, role: 'teacher', isGuest: false, module: 'mission-control', stream: 'teacher', sessionId: 'tv_1', event: 't_action', step: 0, meta: { action: 'content_assigned', scope: 'class', count: 1, items: ['the-dig'] }, device: 'desktop', ts: serverTimestamp(), clientTs: 1, ...extra });
  await it('a signed-in teacher CAN write their own teacher-stream event (allowlisted meta)', async () => {
    await assertSucceeds(addDoc(EVENTS(t1), TEV('teacher_1')));
    await assertSucceeds(addDoc(EVENTS(t1), TEV('teacher_1', { event: 't_view_end', meta: { view: 'mc:assign', ms: 5000 } })));
    await assertSucceeds(addDoc(EVENTS(t1), TEV('teacher_1', { event: 't_preview', module: 'the-dig', meta: { present: false } })));
    // MH2 (AA-150): share_gc's method and classCode, content_assigned's classCode.
    await assertSucceeds(addDoc(EVENTS(t1), TEV('teacher_1', { meta: { action: 'share_gc', itemId: 'the-dig', outcome: 'opened', method: 'window', classCode: 'KM7QPD' } })));
    await assertSucceeds(addDoc(EVENTS(t1), TEV('teacher_1', { meta: { action: 'content_assigned', scope: 'class', count: 1, itemId: 'the-dig', classCode: 'KM7QPD' } })));
  });
  await it('a student uid CANNOT write a teacher-stream event, even claiming role: teacher', async () => {
    await assertFails(addDoc(EVENTS(kid), TEV('student_1')));
    await assertFails(addDoc(EVENTS(student), TEV('student_1')));
    await assertFails(addDoc(EVENTS(guest), TEV('guest_1')));
  });
  await it('an anonymous session CANNOT write one, even when its profile says teacher', async () => {
    await assertFails(addDoc(EVENTS(anonT), TEV('anon_teacher')));
  });
  await it('a teacher-stream event must say role: teacher and isGuest: false, and be the writer\'s own', async () => {
    await assertFails(addDoc(EVENTS(t1), TEV('teacher_1', { role: 'student' })));
    await assertFails(addDoc(EVENTS(t1), TEV('teacher_1', { isGuest: true })));
    await assertFails(addDoc(EVENTS(t1), TEV('teacher_2')));
    await assertFails(addDoc(EVENTS(t1), TEV('teacher_1', { meta: { action: 'x', typedText: 'hello' } })));
  });
  await it('...and every other stream is unchanged: a student still writes their own learning events', async () => {
    await assertSucceeds(addDoc(EVENTS(kid), { uid: 'student_1', role: 'student', module: 'privacy-security', stream: 'core', event: 'choice', meta: { score: 3 }, ts: serverTimestamp() }));
  });
  await it('a teacher CANNOT read another teacher\'s events, even one who joined their class as a member', async () => {
    await assertFails(getDoc(doc(t1, 'artifacts', APP, 'events', 'tev_t2')));
    await assertFails(getDoc(doc(t1, 'artifacts', APP, 'events', 'tev_t2_learn')));
    await assertFails(getDocs(query(EVENTS(t1), where('uid', '==', 'teacher_2'))));
    await assertFails(getDocs(query(EVENTS(t1), where('uid', '==', 'teacher_2'), where('stream', '==', 'teacher'))));
    await assertFails(getDocs(query(EVENTS(t2), where('uid', '==', 'teacher_1'), where('stream', '==', 'teacher'))));
  });
  await it('...a teacher cannot read back even their own teacher-stream events (admin only)', async () => {
    await assertFails(getDocs(query(EVENTS(t1), where('uid', '==', 'teacher_1'), where('stream', '==', 'teacher'))));
  });
  await it('...while their students\' events stay readable one student at a time (11b unchanged for students)', async () => {
    await assertSucceeds(getDocs(query(EVENTS(t1), where('uid', '==', 'member_1'))));
    await assertSucceeds(getDocs(query(EVENTS(t1), where('uid', '==', 'student_1'))));
  });
  await it('the admin CAN read a teacher\'s teacher-stream events (Insider\'s profile query)', async () => {
    await assertSucceeds(getDocs(query(EVENTS(admin), where('uid', '==', 'teacher_2'), where('stream', '==', 'teacher'), orderBy('ts', 'desc'), limit(500))));
    await assertSucceeds(getDoc(doc(admin, 'artifacts', APP, 'events', 'tev_t2')));
  });
}

// TEACHER CHECK-INS (TF1, AA-123, 2026-12-19, rule #7c). A teacher writes one check-in per class
// per module, only for a class they own, and nobody but the admin reads one back. The Inbox copy
// (a message with kind 'checkin') must name the sender's own check-in.
{
  const CK = (db, id) => doc(db, 'artifacts', APP, 'teacher_checkins', id);
  const MSGS = (db) => collection(db, 'artifacts', APP, 'messages');
  const tok = (uid) => ({ email: `${uid}@school.org`, firebase: { sign_in_provider: 'password', identities: { email: [`${uid}@school.org`] } } });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'CKIN01'), { teacherUid: 'ck_teacher', teacherName: 'Ms Check', createdAt: 1 });
    await setDoc(U(db, 'ck_teacher'), { role: 'teacher', classroomCode: 'CKIN01', displayName: 'Ms Check' });
    await setDoc(CLASS(db, 'CKIN02'), { teacherUid: 'ck_other', teacherName: 'Mr Other', createdAt: 1 });
    await setDoc(U(db, 'ck_other'), { role: 'teacher', classroomCode: 'CKIN02', displayName: 'Mr Other' });
    await setDoc(CK(db, 'CKIN02_ai-companions'), { teacherUid: 'ck_other', classCode: 'CKIN02', moduleId: 'ai-companions', time: 'long', level: 'hard', again: 'no', createdAt: 1 });
  });
  const me = env.authenticatedContext('ck_teacher', tok('ck_teacher')).firestore();
  const other = env.authenticatedContext('ck_other', tok('ck_other')).firestore();
  // MH1 (AA-138): one row per check-in (the survey standard), so `row` carries Level only.
  const row = (code, moduleId, extra = {}) => ({ teacherUid: 'ck_teacher', classCode: code, moduleId, level: 'right', comment: 'Two periods, not one.', createdAt: serverTimestamp(), ...extra });

  await it('teacher_checkins: a teacher CAN write one check-in for their own class, with its Inbox message and the class state, in one batch', async () => {
    const b = writeBatch(me);
    b.set(CK(me, 'CKIN01_the-dig'), row('CKIN01', 'the-dig'));
    b.set(doc(MSGS(me)), { senderUid: 'ck_teacher', senderName: 'Ms Check', source: 'Teacher check-in', kind: 'checkin', checkinId: 'CKIN01_the-dig', moduleId: 'the-dig', classCode: 'CKIN01', message: 'Check-in: The Dig', timestamp: serverTimestamp() });
    b.set(CLASS(me, 'CKIN01'), { checkins: { 'the-dig': 'sent' } }, { merge: true });
    await assertSucceeds(b.commit());
  });
  await it('...but CANNOT write a second one for the same class and module (create only)', async () => {
    await assertFails(setDoc(CK(me, 'CKIN01_the-dig'), row('CKIN01', 'the-dig', { level: 'easy' })));
  });
  await it("...and CANNOT write one for another teacher's class, or in another teacher's name", async () => {
    await assertFails(setDoc(CK(me, 'CKIN02_the-dig'), row('CKIN02', 'the-dig')));
    await assertFails(setDoc(CK(me, 'CKIN01_water-cycle'), row('CKIN01', 'water-cycle', { teacherUid: 'ck_other' })));
    await assertFails(setDoc(CK(other, 'CKIN01_water-cycle'), { ...row('CKIN01', 'water-cycle'), teacherUid: 'ck_other' }));
  });
  await it('...and CANNOT write a mismatched id, an answer outside the three, a long comment, an extra field or a client time', async () => {
    await assertFails(setDoc(CK(me, 'CKIN01_other-id'), row('CKIN01', 'the-dig')));
    await assertFails(setDoc(CK(me, 'CKIN01_water-cycle'), row('CKIN01', 'water-cycle', { level: 'forever' })));
    await assertFails(setDoc(CK(me, 'CKIN01_water-cycle'), row('CKIN01', 'water-cycle', { comment: 'x'.repeat(501) })));
    await assertFails(setDoc(CK(me, 'CKIN01_water-cycle'), row('CKIN01', 'water-cycle', { studentUid: 'student_1' })));
    await assertFails(setDoc(CK(me, 'CKIN01_water-cycle'), row('CKIN01', 'water-cycle', { createdAt: 5 })));
    await assertSucceeds(setDoc(CK(me, 'CKIN01_water-cycle'), row('CKIN01', 'water-cycle', { comment: 'x'.repeat(500) })));
  });
  await it('MH1: a check-in carries exactly ONE of time, level and again (the survey standard)', async () => {
    const one = (k, v, mod = 'ai-companions') => { const r = row('CKIN01', mod); delete r.level; return { ...r, [k]: v }; };
    await assertFails(setDoc(CK(me, 'CKIN01_ai-companions'), { ...row('CKIN01', 'ai-companions'), again: 'yes' }), 'two rows');
    await assertFails(setDoc(CK(me, 'CKIN01_ai-companions'), { ...row('CKIN01', 'ai-companions'), time: 'long', again: 'yes' }), 'all three');
    const none = row('CKIN01', 'ai-companions'); delete none.level;
    await assertFails(setDoc(CK(me, 'CKIN01_ai-companions'), none), 'no row');
    await assertFails(setDoc(CK(me, 'CKIN01_ai-companions'), one('again', 'sometimes')), 'a value outside the three');
    await assertSucceeds(setDoc(CK(me, 'CKIN01_ai-companions'), one('again', 'maybe')));
    await assertSucceeds(setDoc(CK(me, 'CKIN01_creating-with-ai'), one('time', 'short', 'creating-with-ai')));
  });
  await it('...a student, a guest and an anonymous session with a teacher uid CANNOT write one', async () => {
    const anonT = env.authenticatedContext('ck_teacher', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
    await assertFails(setDoc(CK(anonT, 'CKIN01_money-moves'), row('CKIN01', 'money-moves')));
    await assertFails(setDoc(CK(student, 'CKIN01_money-moves'), row('CKIN01', 'money-moves', { teacherUid: 'student_1' })));
    await assertFails(setDoc(CK(guest, 'CKIN01_money-moves'), row('CKIN01', 'money-moves', { teacherUid: 'guest_1' })));
  });
  await it("teacher_checkins: a teacher CANNOT read anyone's check-ins, their own included; nobody but the admin reads or deletes", async () => {
    await assertFails(getDoc(CK(me, 'CKIN01_the-dig')));
    await assertFails(getDoc(CK(me, 'CKIN02_ai-companions')));
    await assertFails(getDocs(collection(me, 'artifacts', APP, 'teacher_checkins')));
    await assertFails(getDocs(query(collection(me, 'artifacts', APP, 'teacher_checkins'), where('teacherUid', '==', 'ck_teacher'))));
    await assertFails(getDoc(CK(student, 'CKIN01_the-dig')));
    await assertFails(deleteDoc(CK(me, 'CKIN01_the-dig')));
    await assertSucceeds(getDocs(collection(admin, 'artifacts', APP, 'teacher_checkins')));
    await assertSucceeds(getDoc(CK(admin, 'CKIN02_ai-companions')));
  });
  await it("messages: a check-in message CANNOT name another teacher's check-in or one that does not exist", async () => {
    const m = (checkinId) => ({ senderUid: 'ck_teacher', source: 'Teacher check-in', kind: 'checkin', checkinId, message: 'x', timestamp: 1 });
    await assertFails(addDoc(MSGS(me), m('CKIN02_ai-companions')));
    await assertFails(addDoc(MSGS(me), m('CKIN01_nope')));
    await assertFails(addDoc(MSGS(me), { ...m('CKIN01_the-dig'), kind: 'other' }));
    await assertFails(addDoc(MSGS(student), { ...m('CKIN01_the-dig'), senderUid: 'student_1' }));
    // A teacher's plain note (no kind) is unchanged; a visitor can't claim a check-in.
    await assertSucceeds(addDoc(MSGS(me), { senderUid: 'ck_teacher', message: 'hello', source: 'Dashboard', timestamp: 1 }));
    const v = env.authenticatedContext('ck_visitor', { auth_time: Math.floor(Date.now() / 1000), firebase: { sign_in_provider: 'anonymous' } }).firestore();
    await assertFails(addDoc(MSGS(v), { ...m('CKIN01_the-dig'), senderUid: 'ck_visitor', source: 'About' }));
  });
}

console.log('\nVIDEO TALLIES (AA-129) — a class member adds one answer per stop; counts only');
{
  const TALLY = (db, code, id) => doc(db, 'artifacts', APP, 'classrooms', code, 'video_tallies', id);
  const member = env.authenticatedContext('member_1').firestore();
  const outsider = env.authenticatedContext('guest_1', { provider_id: 'anonymous' }).firestore();
  // The page's write: the member's own progress flag and the tally, in one batch.
  const answer = (db, uid, stop, picks, { flag = true, n = 1, id } = {}) => {
    const b = writeBatch(db);
    if (flag) b.set(PROGRESS(db, uid, 'wybdt-ep2'), { tallied: { [stop]: true } }, { merge: true });
    b.set(TALLY(db, 'KM7QPD', id || `wybdt-ep2_${stop}`), {
      video: 'wybdt-ep2', stop, n, counts: Object.fromEntries(picks.map((k) => [k, 1])), updatedAt: serverTimestamp(),
    }, { merge: true });
    return b.commit();
  };
  await it('a class member CAN add their answer to a stop (the first one creates the tally)', async () => {
    await assertSucceeds(answer(member, 'member_1', 's1', ['half']));
  });
  await it('...but CANNOT add the same stop twice (their tallied flag is already set)', async () => {
    await assertFails(answer(member, 'member_1', 's1', ['half'], { n: 2 }));
  });
  await it('another member adds theirs: n goes up by exactly 1', async () => {
    const multi = env.authenticatedContext('multi_1').firestore();
    await assertFails(answer(multi, 'multi_1', 's1', ['not-much'], { n: 5 }));
    await assertSucceeds(answer(multi, 'multi_1', 's1', ['not-much'], { n: 2 }));
  });
  await it('without setting their own tallied flag in the same write, it is DENIED', async () => {
    await assertFails(answer(member, 'member_1', 's2', ['stored'], { flag: false }));
  });
  await it('a field outside { video, stop, n, counts, updatedAt } is DENIED (no uid, no name)', async () => {
    const b = writeBatch(member);
    b.set(PROGRESS(member, 'member_1', 'wybdt-ep2'), { tallied: { s3: true } }, { merge: true });
    b.set(TALLY(member, 'KM7QPD', 'wybdt-ep2_s3'), { video: 'wybdt-ep2', stop: 's3', n: 1, counts: { quiz: 1 }, uid: 'member_1', updatedAt: serverTimestamp() });
    await assertFails(b.commit());
  });
  await it('the document id must be <video>_<stop>', async () => {
    await assertFails(answer(member, 'member_1', 's4', ['d7'], { id: 'wybdt-ep2_s9' }));
  });
  await it('someone outside the class CANNOT add to it or read it', async () => {
    await assertFails(answer(outsider, 'guest_1', 's1', ['half'], { n: 3 }));
    await assertFails(getDoc(TALLY(outsider, 'KM7QPD', 'wybdt-ep2_s1')));
  });
  await it('a member and the class\'s teacher CAN read the tally; another teacher CANNOT', async () => {
    await assertSucceeds(getDoc(TALLY(member, 'KM7QPD', 'wybdt-ep2_s1')));
    await assertSucceeds(getDoc(TALLY(teacher, 'KM7QPD', 'wybdt-ep2_s1')));
    // (teacher_2 joined this class as a member in an earlier fixture, so a third teacher here.)
    const t3 = env.authenticatedContext('teacher_video_3', { email: 'v3@school.org' }).firestore();
    await assertFails(getDoc(TALLY(t3, 'KM7QPD', 'wybdt-ep2_s1')));
  });
  await it('only the class\'s teacher CAN delete a tally', async () => {
    await assertFails(deleteDoc(TALLY(member, 'KM7QPD', 'wybdt-ep2_s1')));
    await assertSucceeds(deleteDoc(TALLY(teacher, 'KM7QPD', 'wybdt-ep2_s1')));
  });
  await it('a teacher CAN store how one student should use an assigned video (extras `mode` map)', async () => {
    const ref = doc(teacher, 'artifacts', APP, 'classroom_assignments', 'KM7QPD_member_1');
    await assertSucceeds(setDoc(ref, { classroomCode: 'KM7QPD', uid: 'member_1', modules: [], games: [], sims: ['wybdt-ep2'], mode: { 'wybdt-ep2': 'watch' }, updatedAt: 1 }));
    await assertFails(setDoc(ref, { classroomCode: 'KM7QPD', uid: 'member_1', modules: [], games: [], sims: ['wybdt-ep2'], mode: 'watch', updatedAt: 1 }));
    await assertFails(setDoc(doc(member, 'artifacts', APP, 'classroom_assignments', 'KM7QPD_member_1'), { classroomCode: 'KM7QPD', uid: 'member_1', modules: [], games: [], sims: ['wybdt-ep2'], mode: { 'wybdt-ep2': 'choose' }, updatedAt: 1 }));
  });
  await it('a student event CAN carry the video meta keys (pct, stop, choices, stopsAnswered, rate)', async () => {
    await assertSucceeds(setDoc(doc(member, 'artifacts', APP, 'events', 'ev_video_1'), { uid: 'member_1', role: 'student', isGuest: true, module: 'wybdt-ep2', gameName: 'Why You Forget What You Studied', stream: 'video', sessionId: 'sv1', event: 'video_stop_answer', step: 1, meta: { stop: 's3', choices: ['quiz', 'spread'], correct: true }, device: 'desktop', entry: 'dashboard', ts: Timestamp.now(), clientTs: Date.now() }));
  });
}


console.log('\nTEACH IT LIVE (6g, AA-188) — one record the teacher runs, one ballot per student, counts kept');
{
  const at = (db, ...p) => doc(db, 'artifacts', APP, 'classrooms', 'KM7QPD', ...p);
  const member = env.authenticatedContext('member_1', { provider_id: 'anonymous' }).firestore();
  const mate = env.authenticatedContext('multi_1').firestore();
  const outsider = env.authenticatedContext('live_out', { provider_id: 'anonymous' }).firestore();
  const t3 = env.authenticatedContext('teacher_live_3', { email: 'l3@school.org' }).firestore();
  const uidT = (await getDoc(doc(teacher, 'artifacts', APP, 'classrooms', 'KM7QPD'))).data().teacherUid;
  const RUN = 'abcdefgh2345';
  const rec = (o = {}) => ({ v: 1, run: RUN, lesson: 'the-dig', teacherUid: uidT, group: 'mixed', stops: ['meet', 'cut'], order: { meet: ['same', 'no', 'cliff', 'cant'], cut: ['older', 'younger', 'same'] },
    stop: 0, stopId: 'meet', phase: 'vote', round: 1, done: 0, counts: {}, until: 0, startedAt: serverTimestamp(), changedAt: serverTimestamp(), ...o });
  const vote = (o = {}) => ({ run: RUN, stop: 'meet', round: 1, pick: 'B', pace: '', at: serverTimestamp(), ...o });
  const join = (o = {}) => vote({ stop: '', round: 0, pick: '', ...o });
  const LIVE = (db) => at(db, 'live', 'now');
  const BAL = (db, uid) => at(db, 'live_ballots', uid);
  await it('no ballot before the class is live', async () => { await assertFails(setDoc(BAL(member, 'member_1'), join())); });
  await it('the class\'s teacher CAN start and move a live class; a student and another teacher CANNOT', async () => {
    await assertFails(setDoc(LIVE(member), rec()));
    await assertFails(setDoc(LIVE(t3), rec()));
    await assertFails(setDoc(LIVE(t3), rec({ teacherUid: 'teacher_live_3' })));
    await assertSucceeds(setDoc(LIVE(teacher), rec({ phase: 'lobby' })));
    await assertSucceeds(setDoc(LIVE(teacher), rec()));
    await assertFails(updateDoc(LIVE(member), { phase: 'end', changedAt: serverTimestamp() }));
    await assertFails(deleteDoc(LIVE(member)));
  });
  await it('the record takes no other field, phase, teacher or clock', async () => {
    for (const o of [{ name: 'Mia' }, { phase: 'party' }, { teacherUid: 'x' }, { changedAt: new Date(2030, 1, 1) }, { lesson: 'Not an id!' }, { group: 'free text here' }]) await assertFails(setDoc(LIVE(teacher), rec(o)));
    await assertFails(setDoc(at(teacher, 'live', 'other'), rec()));
  });
  await it('members and the teacher CAN read the record; an outsider and another teacher CANNOT', async () => {
    await assertSucceeds(getDoc(LIVE(member))); await assertSucceeds(getDoc(LIVE(teacher)));
    await assertFails(getDoc(LIVE(outsider))); await assertFails(getDoc(LIVE(t3)));
  });
  await it('a member CAN join, vote and change it; nobody can vote in a class they aren\'t in', async () => {
    await assertSucceeds(setDoc(BAL(member, 'member_1'), join()));
    await assertSucceeds(setDoc(BAL(member, 'member_1'), vote()));
    await assertSucceeds(setDoc(BAL(member, 'member_1'), vote({ pick: 'D' })));
    await assertFails(setDoc(BAL(outsider, 'live_out'), join()));
    await assertFails(setDoc(BAL(outsider, 'live_out'), vote()));
  });
  await it('a ballot is a letter this stop has, for the stop and round that are open, and nothing else', async () => {
    for (const o of [{ stop: 'cut' }, { round: 2 }, { pick: 'E' }, { pick: 'no' }, { run: 'zzzzzzzz2345' }, { name: 'Mia' }, { pace: 'mesa' }, { at: new Date(2030, 1, 1) }]) await assertFails(setDoc(BAL(member, 'member_1'), vote(o)));
  });
  await it('a student CANNOT read, change or delete another student\'s ballot, or list them', async () => {
    await assertFails(getDoc(BAL(mate, 'member_1')));
    await assertFails(setDoc(BAL(mate, 'member_1'), vote()));
    await assertFails(deleteDoc(BAL(mate, 'member_1')));
    await assertFails(getDocs(collection(member, 'artifacts', APP, 'classrooms', 'KM7QPD', 'live_ballots')));
    await assertSucceeds(getDoc(BAL(member, 'member_1')));
  });
  await it('the class\'s teacher CAN list the ballots and CANNOT cast or change one; another teacher sees none', async () => {
    const q = (db) => query(collection(db, 'artifacts', APP, 'classrooms', 'KM7QPD', 'live_ballots'), where('run', '==', RUN));
    await assertSucceeds(getDocs(q(teacher))); await assertFails(getDocs(q(t3))); await assertFails(getDoc(BAL(t3, 'member_1')));
    await assertFails(setDoc(BAL(teacher, 'member_1'), vote()));
  });
  await it('no vote once voting is closed, a three-answer stop has no D, and pace only counts on their own', async () => {
    await assertSucceeds(setDoc(LIVE(teacher), rec({ phase: 'count' })));
    await assertFails(setDoc(BAL(member, 'member_1'), vote()));
    await assertSucceeds(setDoc(LIVE(teacher), rec({ stop: 1, stopId: 'cut' })));
    await assertFails(setDoc(BAL(member, 'member_1'), vote({ stop: 'cut', pick: 'D' })));
    await assertSucceeds(setDoc(BAL(member, 'member_1'), vote({ stop: 'cut', pick: 'C' })));
    await assertFails(updateDoc(BAL(member, 'member_1'), { pace: 'mesa', at: serverTimestamp() }));
    await assertSucceeds(setDoc(LIVE(teacher), rec({ stop: 1, stopId: 'cut', phase: 'own' })));
    await assertSucceeds(updateDoc(BAL(member, 'member_1'), { pace: 'mesa', at: serverTimestamp() }));
    await assertFails(updateDoc(BAL(member, 'member_1'), { pace: 'done', pick: 'A', at: serverTimestamp() }));
    await assertFails(setDoc(BAL(mate, 'multi_1'), vote({ stop: 'cut', pick: 'A', pace: 'done' })));
  });
  await it('3 hours without a change, or End class, and nobody can write a ballot', async () => {
    const old = new Date(Date.now() - 3 * 3600e3 - 60000);
    await env.withSecurityRulesDisabled((c) => updateDoc(LIVE(c.firestore()), { phase: 'vote', changedAt: old }));
    await assertFails(setDoc(BAL(member, 'member_1'), join()));
    await assertSucceeds(setDoc(LIVE(teacher), rec({ phase: 'end' })));
    await assertFails(setDoc(BAL(member, 'member_1'), join()));
  });
  await it('kept counts: the teacher writes and reads them, a student never does, and no student id fits', async () => {
    const R = (db) => at(db, 'live_results', RUN);
    const res = (o = {}) => ({ v: 1, lesson: 'the-dig', classroomCode: 'KM7QPD', teacherUid: uidT, group: 'mixed', here: 24, counts: { meet: { r1: { no: 9, same: 15 } } }, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...o });
    await assertFails(setDoc(R(member), res())); await assertFails(setDoc(R(t3), res({ teacherUid: 'teacher_live_3' })));
    await assertFails(setDoc(R(teacher), res({ uids: ['member_1'] })));
    await assertSucceeds(setDoc(R(teacher), res())); await assertSucceeds(getDoc(R(teacher)));
    await assertFails(getDoc(R(member))); await assertFails(getDoc(R(t3)));
    await assertSucceeds(deleteDoc(BAL(teacher, 'member_1')));
  });
}


console.log('\nSKILL BADGES (11c, AA-141) — a student reads back their own Español answers, nothing else');
{
  const member = env.authenticatedContext('member_1').firestore();
  const multi = env.authenticatedContext('multi_1').firestore();
  const teacher1 = env.authenticatedContext('teacher_1').firestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'artifacts', APP, 'events', 'ev_es_member'), { uid: 'member_1', module: 'estampas-heredia-n1', stream: 'espanol', event: 'choice', meta: { itemId: 'n1-c1', firstTry: true, correct: true }, ts: 1 });
    await setDoc(doc(db, 'artifacts', APP, 'events', 'ev_es_multi'), { uid: 'multi_1', module: 'estampas-heredia-n1', stream: 'espanol', event: 'choice', meta: { itemId: 'n1-c1', firstTry: true, correct: false }, ts: 1 });
    await setDoc(doc(db, 'artifacts', APP, 'events', 'ev_es_member_hint'), { uid: 'member_1', module: 'estampas-heredia-n1', stream: 'espanol', event: 'estampas_hint_open', meta: {}, ts: 1 });
  });
  const pinned = (db, uid) => query(EVENTS(db), where('uid', '==', uid), where('event', '==', 'choice'), where('stream', '==', 'espanol'), where('module', 'in', ['estampas-heredia-n1', 'estampas-heredia-n2']));
  await it('a student CAN read their own Español choice events (the badge query: uid, choice, espanol)', async () => {
    const snap = await assertSucceeds(getDocs(pinned(member, 'member_1')));
    if (snap.size !== 1) throw new Error(`expected member_1's one Estampas answer, got ${snap.size}`);
    await assertSucceeds(getDoc(doc(member, 'artifacts', APP, 'events', 'ev_es_member')));
  });
  await it('a student CANNOT read a classmate\'s Español answers, by query or by id', async () => {
    await assertFails(getDocs(pinned(member, 'multi_1')));
    await assertFails(getDoc(doc(member, 'artifacts', APP, 'events', 'ev_es_multi')));
  });
  await it('a student CANNOT read any other event of their own (another stream, another event name)', async () => {
    await assertFails(getDoc(doc(member, 'artifacts', APP, 'events', 'ev_member')));
    await assertFails(getDoc(doc(member, 'artifacts', APP, 'events', 'ev_es_member_hint')));
    await assertFails(getDocs(query(EVENTS(member), where('uid', '==', 'member_1'), where('stream', '==', 'espanol'))));
  });
  await it('11b unchanged: the class\'s teacher still reads one student\'s events; multi_1 reads only their own', async () => {
    await assertSucceeds(getDocs(query(EVENTS(teacher1), where('uid', '==', 'member_1'))));
    await assertSucceeds(getDocs(pinned(multi, 'multi_1')));
  });
  await it('a student event CAN carry `skill` (badge_earned), and the My skills note needs no session', async () => {
    await assertSucceeds(setDoc(doc(member, 'artifacts', APP, 'events', 'ev_badge_1'), { schema: 1, uid: 'member_1', role: 'student', isGuest: true, module: 'privacy-security', gameName: 'Privacy & Security', stream: 'core', sessionId: 's_b1', event: 'badge_earned', meta: { skill: 'dc.security.passwords' }, device: 'desktop', ts: Timestamp.now(), clientTs: Date.now() }));
    await assertSucceeds(setDoc(doc(member, 'artifacts', APP, 'events', 'ev_badge_2'), { schema: 1, uid: 'member_1', role: 'student', isGuest: true, module: 'my-skills', gameName: 'My skills', stream: 'skills', event: 'badge_next_click', meta: { skill: 'dc.security.passwords', moduleId: 'ddc' }, device: 'desktop', ts: Timestamp.now(), clientTs: Date.now() }));
  });
}

// THE SKILL GOAL (AA-206): users/{uid}.skillGoal = { skill, at }, the student's own pick.
{
  console.log('\nSKILL GOAL (AA-206)');
  const kid = env.authenticatedContext('goal_kid', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  const newbie = env.authenticatedContext('goal_new', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  const stranger = env.authenticatedContext('goal_other', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  const teacher2 = env.authenticatedContext('goal_teacher_2', { email: 'other-teacher@school.org' }).firestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'GOAL22'), { teacherUid: 'goal_teacher_2', teacherName: 'Mr Other', createdAt: 1 });
    await setDoc(U(db, 'goal_teacher_2'), { role: 'teacher', classroomCode: 'GOAL22' });
    await setDoc(U(db, 'goal_kid'), { role: 'student', classroomCode: 'KM7QPD', displayName: 'Goal Kid' });
    await setDoc(MEMBER(db, 'KM7QPD', 'goal_kid'), { classroomCode: 'KM7QPD', uid: 'goal_kid', joinedAt: 1 });
  });
  const set = (db, skillGoal, uid = 'goal_kid') => setDoc(U(db, uid), { skillGoal }, { merge: true });
  const good = { skill: 'dc.safety.spot-scam', at: serverTimestamp() };
  await it('a student sets, changes and clears their own goal', async () => {
    await assertSucceeds(set(kid, good));
    await assertSucceeds(set(kid, { skill: 'sel.self.pause-reply', at: serverTimestamp() }));
    await assertSucceeds(setDoc(U(kid, 'goal_kid'), { lastLogin: 3 }, { merge: true }));
    await assertSucceeds(set(kid, deleteField()));
    await assertSucceeds(set(kid, good));
  });
  await it('a new student\'s first profile write may carry one', async () => {
    await assertSucceeds(setDoc(U(newbie, 'goal_new'), { role: 'student', skillGoal: good }));
  });
  await it('nothing but a short skill id and the server\'s time', async () => {
    for (const skill of ['I want to stop fighting', 'spot-scam', 'DC.safety.spot-scam', 'dc.safety.spot scam', `dc.${'a'.repeat(60)}`, '', 7, null]) await assertFails(set(kid, { skill, at: serverTimestamp() }));
    await assertFails(setDoc(U(kid, 'goal_kid'), { skillGoal: 'dc.safety.spot-scam' }, { merge: true }));
    await assertFails(setDoc(U(kid, 'goal_kid'), { role: 'student', classroomCode: 'KM7QPD', skillGoal: { skill: 'dc.safety.spot-scam' } }));
    await assertFails(set(kid, { ...good, note: 'typed words' }));
    await assertFails(set(kid, { ...good, at: 5 }));
    await assertFails(set(kid, { ...good, at: Timestamp.fromMillis(1) }));
  });
  await it('nobody else sets or clears it: a stranger, the class\'s teacher, another teacher', async () => {
    for (const db of [stranger, teacher, teacher2]) {
      await assertFails(set(db, good));
      await assertFails(set(db, deleteField()));
    }
  });
  await it('the class\'s teacher reads it; a stranger and another teacher cannot', async () => {
    const got = await assertSucceeds(getDoc(U(teacher, 'goal_kid')));
    if (got.data().skillGoal.skill !== 'dc.safety.spot-scam') throw new Error('the teacher did not get the goal');
    await assertFails(getDoc(U(stranger, 'goal_kid')));
    await assertFails(getDoc(U(teacher2, 'goal_kid')));
  });
  await it('with activityOff no goal can be set, and the rest of the profile still saves', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(U(ctx.firestore(), 'goal_kid'), { activityOff: true }, { merge: true }));
    await assertFails(set(kid, { skill: 'dc.info.check-source', at: serverTimestamp() }));
    await assertSucceeds(setDoc(U(kid, 'goal_kid'), { lastLogin: 4 }, { merge: true }));
    await assertSucceeds(set(kid, deleteField()));
    await assertFails(set(kid, good));
  });
}

// TRY IT AGAIN (AA-208): users/{uid}/second_tries/{question id}, the student's own, written once.
{
  console.log('\nTRY IT AGAIN (AA-208)');
  const as = (uid, claims = { firebase: { sign_in_provider: 'anonymous' } }) => env.authenticatedContext(uid, claims).firestore();
  const kid = as('try_kid'), stranger = as('try_other'), teacher2 = as('try_teacher_2', { email: 'try-other@school.org' });
  const T = (db, id, uid = 'try_kid') => doc(db, 'artifacts', APP, 'users', uid, 'second_tries', id);
  const good = () => ({ skill: 'dc.security.sign-out', lesson: 'ddc', choice: 1, right: true, at: serverTimestamp() });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(CLASS(db, 'TRYS22'), { teacherUid: 'try_teacher_2', teacherName: 'Mr Other', createdAt: 1 });
    await setDoc(U(db, 'try_teacher_2'), { role: 'teacher', classroomCode: 'TRYS22' });
    await setDoc(U(db, 'try_kid'), { role: 'student', classroomCode: 'KM7QPD', displayName: 'Try Kid' });
    await setDoc(MEMBER(db, 'KM7QPD', 'try_kid'), { classroomCode: 'KM7QPD', uid: 'try_kid', joinedAt: 1 });
  });
  await it('a student saves their own answer, once: no second write, no change, no delete', async () => {
    await assertSucceeds(setDoc(T(kid, 'security-sign-out-1'), good()));
    await assertFails(setDoc(T(kid, 'security-sign-out-1'), good()));
    await assertFails(setDoc(T(kid, 'security-sign-out-1'), { right: false }, { merge: true }));
    await assertFails(deleteDoc(T(kid, 'security-sign-out-1')));
    await assertSucceeds(setDoc(T(kid, 'security-sign-out-2'), { ...good(), choice: 0, right: false }));
  });
  await it('exactly those fields and shapes, nothing typed, nothing under it', async () => {
    const { right, ...noRight } = good();
    for (const bad of [{ ...good(), note: 'typed words' }, noRight, { ...good(), skill: 'I want to sign out' }, { ...good(), skill: 7 }, { ...good(), lesson: 'My lesson!' }, { ...good(), lesson: 'a'.repeat(61) },
      { ...good(), choice: 3 }, { ...good(), choice: -1 }, { ...good(), choice: '1' }, { ...good(), choice: 1.5 }, { ...good(), right: 'yes' }, { ...good(), at: 5 }, { ...good(), at: Timestamp.fromMillis(1) }]) await assertFails(setDoc(T(kid, 'money-fair-split-1'), bad));
    await assertFails(setDoc(T(kid, 'Some typed words'), good()));
    await assertFails(setDoc(doc(kid, 'artifacts', APP, 'users', 'try_kid', 'second_tries', 'x', 'more', 'y'), { a: 1 }));
  });
  await it('nobody else writes one: a stranger, the class\'s teacher, another teacher', async () => {
    for (const db of [stranger, teacher, teacher2]) {
      await assertFails(setDoc(T(db, 'money-fair-split-1'), good()));
      await assertFails(deleteDoc(T(db, 'security-sign-out-1')));
    }
  });
  await it('the student and the class\'s teacher read them; a stranger and another teacher cannot', async () => {
    for (const db of [kid, teacher]) {
      await assertSucceeds(getDoc(T(db, 'security-sign-out-1')));
      await assertSucceeds(getDocs(collection(db, 'artifacts', APP, 'users', 'try_kid', 'second_tries')));
    }
    for (const db of [stranger, teacher2]) await assertFails(getDoc(T(db, 'security-sign-out-1')));
  });
  await it('with activityOff none can be saved; everything else under the profile still can', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(U(ctx.firestore(), 'try_kid'), { activityOff: true }, { merge: true }));
    await assertFails(setDoc(T(kid, 'money-fair-split-1'), good()));
    await assertSucceeds(setDoc(doc(kid, 'artifacts', APP, 'users', 'try_kid', 'module_progress', 'ddc'), { completed: true }));
    await assertSucceeds(deleteDoc(doc(kid, 'artifacts', APP, 'users', 'try_kid', 'module_progress', 'ddc')));
  });
}

// ACTIVITY DETAILS OFF (AA-192). activityOff is server-only; with it on, the activity record
// can't be written (an old tab or a cached script included), and progress still can.
{
  console.log('\nACTIVITY OFF (AA-192)');
  const kid = env.authenticatedContext('off_1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  const A = (db, ...p) => doc(db, 'artifacts', APP, ...p);
  const flag = (v) => env.withSecurityRulesDisabled((ctx) => setDoc(U(ctx.firestore(), 'off_1'), { activityOff: v }, { merge: true }));
  const session = { uid: 'off_1', module: 'ddc', startedAt: 1 };
  const event = { schema: 1, uid: 'off_1', role: 'student', isGuest: true, module: 'ddc', gameName: 'x', stream: 'core', sessionId: 'so1', event: 'step', step: 1, device: 'desktop', clientTs: 1 };
  const activity = (n) => [
    ['session', () => setDoc(A(kid, 'sessions', `so_${n}`), session)],
    ['event', () => setDoc(A(kid, 'events', `eo_${n}`), event)],
    ['launch', () => setDoc(A(kid, 'users', 'off_1', 'launches', `lo_${n}`), { courseName: 'x' })],
    ['answer', () => setDoc(A(kid, 'users', 'off_1', 'game_scores', 'g1', 'scenario_attempts', `ao_${n}`), { score: 1 })],
    ['rating', () => setDoc(A(kid, 'course_feedback', `off_1_m${n}`), { uid: 'off_1', gameName: 'The Dig', rating: 5 })],
    ['thumb', () => setDoc(A(kid, 'course_feedback', `off_1_espanol-n1-u${1 + (n % 2)}-thumbs`), { uid: 'off_1', unit: `espanol-n1-u${1 + (n % 2)}`, thumbs: { [['v1', 'v1', 'e1'][n]]: 1 }, ...(n < 2 ? { timestamp: serverTimestamp() } : {}), updatedAt: serverTimestamp() }, { merge: true })],
  ];
  const progress = () => Promise.all([
    assertSucceeds(setDoc(PROGRESS(kid, 'off_1', 'ddc'), { highestUnlocked: 3 }, { merge: true })),
    assertSucceeds(setDoc(A(kid, 'users', 'off_1', 'game_scores', 'g1'), { completed: true }, { merge: true })),
    assertSucceeds(setDoc(U(kid, 'off_1'), { lastLogin: 2 }, { merge: true })),
    assertSucceeds(getDoc(PROGRESS(kid, 'off_1', 'ddc'))),
  ]);
  await it('a visitor with no profile yet records activity as before', async () => {
    for (const [, write] of activity(0)) await assertSucceeds(write());
  });
  await it('no browser can set activityOff: not on create, not on update, not the class teacher, not an admin', async () => {
    await assertFails(setDoc(U(kid, 'off_1'), { role: 'student', activityOff: true }));
    await assertFails(setDoc(U(kid, 'off_1'), { role: 'student', activityOff: false }));
    await assertSucceeds(setDoc(U(kid, 'off_1'), { role: 'student', displayName: 'Quiet Fox', classroomCode: 'KM7QPD' }));
    await assertFails(setDoc(U(kid, 'off_1'), { activityOff: true }, { merge: true }));
    await assertFails(setDoc(U(teacher, 'off_1'), { activityOff: true }, { merge: true }));
    await assertFails(setDoc(U(admin, 'off_1'), { activityOff: true }, { merge: true }));
  });
  await it('no browser can clear or change activityOff once it is set', async () => {
    await flag(true);
    await assertFails(setDoc(U(kid, 'off_1'), { activityOff: false }, { merge: true }));
    await assertFails(setDoc(U(kid, 'off_1'), { activityOff: deleteField() }, { merge: true }));
    await assertFails(setDoc(U(kid, 'off_1'), { role: 'student', displayName: 'Quiet Fox' }), 'a whole-document write would drop it');
    await assertFails(setDoc(U(admin, 'off_1'), { activityOff: false }, { merge: true }));
  });
  for (const [name, write] of activity(1)) await it(`with activityOff, a new ${name} is refused`, async () => { await assertFails(write()); });
  await it('with activityOff, an open session or an old rating cannot be updated either', async () => {
    await assertFails(setDoc(A(kid, 'sessions', 'so_0'), { activeMs: 9 }, { merge: true }));
    await assertFails(setDoc(A(kid, 'course_feedback', 'off_1_m0'), { rating: 1 }, { merge: true }));
  });
  await it('with activityOff, the place, the score and the rest of the profile still save', progress);
  await it('one student\'s activityOff never stops another', async () => {
    await assertSucceeds(setDoc(A(student, 'sessions', 'so_other'), { uid: 'student_1', module: 'ddc', startedAt: 1 }));
  });
  await it('turned back on, new activity is recorded again', async () => {
    await flag(false);
    for (const [, write] of activity(2)) await assertSucceeds(write());
  });
  await it('activityOffDevice: the student\'s own true or false, never text, and it stops nothing here', async () => {
    await assertSucceeds(setDoc(U(kid, 'off_1'), { activityOffDevice: true }, { merge: true }));
    await assertFails(setDoc(U(kid, 'off_1'), { activityOffDevice: 'mum asked' }, { merge: true }));
    await assertFails(setDoc(U(teacher, 'off_1'), { activityOffDevice: false }, { merge: true }));
    await assertSucceeds(setDoc(U(kid, 'off_1'), { activityOffDevice: false }, { merge: true }));
  });
}

// ------------------------------------------------------------------------------------------
// THE TOTALS ACCOUNT (AA-193, rules 17d and 19): reads insider_totals and uses the Channels
// forms. Everything else is refused, its own profile, session, rating and message too.
{
  console.log('\nTHE TOTALS ACCOUNT (AA-193)');
  const A = (db, ...p) => doc(db, 'artifacts', APP, ...p);
  const C = (db, ...p) => collection(db, 'artifacts', APP, ...p);
  const TOKEN = { email: 'totals@example.com', firebase: { sign_in_provider: 'password', identities: { email: ['totals@example.com'] } } };
  const bot = env.authenticatedContext('totals_1', { ...TOKEN, totals: true }).firestore();
  const plain = env.authenticatedContext('totals_2', { ...TOKEN, email: 'someone@example.com' }).firestore();
  // Made-up rows in every place a person's data lives, some of them the account's own.
  const HOLDS = ['users', 'sessions', 'events', 'messages', 'course_feedback', 'classrooms', 'classroom_members', 'classroom_assignments', 'class_summary', 'insider_summary', 'insider_people', 'insider_daily',
    'insider_alltime', 'config', 'insider', 'teacher_plans', 'teacher_free_class', 'teacher_pro_use', 'teacher_checkins', 'teacher_contacts', 'teacher_notices', 'rescue_notes', 'stripe_events', 'stripe_unmatched',
    'admin_audit', 'topic_selections', 'recruit_codes', 'pageviews_daily', 'article_daily', 'channels_daily', 'channel_config'];
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const c of HOLDS) for (const id of ['tot_x', 'totals_1']) await setDoc(A(db, c, id), { uid: 'totals_1', teacherUid: 'totals_1', senderUid: 'totals_1', toUid: 'totals_1', rating: 4, feedback: 'made up', timestamp: 1 });
    await setDoc(A(db, 'users', 'totals_1', 'game_scores', 'g'), { gameName: 'x' });
    await setDoc(A(db, 'users', 'totals_1', 'game_scores', 'g', 'scenario_attempts', '0'), { score: 3 });
    await setDoc(A(db, 'users', 'totals_1', 'module_progress', 'ddc'), { step: 1 });
    await setDoc(A(db, 'users', 'totals_1', 'launches', 'l'), { courseName: 'x' });
    for (const k of ['overview', 'modules', 'questions']) await setDoc(A(db, 'insider_totals', k), { asOf: 1 });
  });
  await it('it reads the totals documents; so does the admin', async () => {
    for (const db of [bot, admin]) { await assertSucceeds(getDoc(A(db, 'insider_totals', 'overview'))); await assertSucceeds(getDocs(C(db, 'insider_totals'))); }
  });
  await it('nobody else reads them, the same login without the claim included, and nobody writes them', async () => {
    for (const db of [plain, teacher, student, guest, env.unauthenticatedContext().firestore()]) await assertFails(getDoc(A(db, 'insider_totals', 'overview')));
    for (const db of [bot, admin]) await assertFails(setDoc(A(db, 'insider_totals', 'overview'), { asOf: 2 }));
  });
  for (const c of HOLDS) await it(`it can't read ${c}: not one, not its own, not the list`, async () => {
    await assertFails(getDoc(A(bot, c, 'tot_x'))); await assertFails(getDoc(A(bot, c, 'totals_1'))); await assertFails(getDocs(C(bot, c)));
    await assertFails(getDocs(query(C(bot, c), where('uid', '==', 'totals_1')))); await assertFails(getDocs(query(C(bot, c), where('teacherUid', '==', 'totals_1'))));
  });
  await it("it can't read scores, answers, progress or launches, by path or as a group", async () => {
    for (const p of [['game_scores', 'g'], ['game_scores', 'g', 'scenario_attempts', '0'], ['module_progress', 'ddc'], ['launches', 'l']]) await assertFails(getDoc(A(bot, 'users', 'totals_1', ...p)));
    for (const g of ['game_scores', 'scenario_attempts', 'module_progress', 'launches']) await assertFails(getDocs(collectionGroup(bot, g)));
  });
  await it("it can't make itself a profile, a class, a session, an event, a rating or a message", async () => {
    await assertFails(setDoc(U(bot, 'totals_1'), { role: 'student', displayName: 'x' })); await assertFails(createClass(bot, 'totals_1', 'TOTBOT', {}));
    await assertFails(setDoc(A(bot, 'sessions', 'tb'), { uid: 'totals_1', module: 'ddc', startedAt: 1 })); await assertFails(setDoc(A(bot, 'events', 'tb'), { uid: 'totals_1', event: 'x', ts: 1 }));
    await assertFails(setDoc(A(bot, 'course_feedback', 'totals_1_ddc'), { uid: 'totals_1', rating: 5, feedback: '', gameName: 'x', source: 'ddc' }));
    await assertFails(addDoc(C(bot, 'messages'), { senderUid: 'totals_1', text: 'hi', source: 'About' }));
    await assertFails(setDoc(MEMBER(bot, 'KM7QPD', 'totals_1'), { classroomCode: 'KM7QPD', uid: 'totals_1' }));
    await assertFails(setDoc(A(bot, 'channel_config', 'main'), { ga4Product: '1' }));
  });
  const SNAP = { date: '2026-12-22', schemaVersion: 1, source: 'agent', listings: 1, pageviews: 2, downloads: 1, wishlists: 0, sales: 0, reviews: 0, followers: 1, actions: [], savedAt: Timestamp.now(), savedBy: 'totals@example.com' };
  const FORMS = [['social_weekly', '2026-W51', { week: '2026-W51', platforms: { facebook: { posts: 2 } } }], ['tpt_monthly', '2026-11', { month: '2026-11', units: 1, gross: 5, net: 3 }], ['tpt_snapshots', '2026-12-22', SNAP],
    ['tpt_listings', '123', { schemaVersion: 1, title: 'x', hub: 'Labs', paid: false, aliases: [], notes: [], firstSeen: '2026-12-22', lastSeen: '2026-12-22', removedOn: null, updatedAt: Timestamp.now() }]];
  for (const [c, id, data] of FORMS) await it(`Channels: it reads and saves ${c}, within the same limits, and can't delete`, async () => {
    await assertSucceeds(setDoc(A(bot, c, id), data)); await assertSucceeds(setDoc(A(bot, c, id), data)); await assertSucceeds(getDocs(C(bot, c)));
    await assertFails(setDoc(A(bot, c, id), { ...data, student: 'x' })); await assertFails(deleteDoc(A(bot, c, id)));
    await assertFails(setDoc(A(plain, c, id), data)); await assertSucceeds(deleteDoc(A(admin, c, id)));
  });
}

// ------------------------------------------------------------------------------------------
// SIZE LIMITS (AA-212): messages, sessions and topic_selections take only their writers' fields,
// each capped. Every current writer's row still saves, at its largest; an oversized one doesn't.
// ------------------------------------------------------------------------------------------
{
  console.log('\nSIZE LIMITS (AA-212) — every current writer still saves; an oversized row does not');
  const BIG = 'x'.repeat(20000);
  const C = (db, c) => collection(db, 'artifacts', APP, c);
  const tok = (uid) => ({ email: `${uid}@school.org`, firebase: { sign_in_provider: 'password', identities: { email: [`${uid}@school.org`] } } });
  const visitor = (uid) => env.authenticatedContext(uid, { auth_time: Math.floor(Date.now() / 1000), firebase: { sign_in_provider: 'anonymous', identities: {} } }).firestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(CLASS(ctx.firestore(), 'SIZE01'), { teacherUid: 'size_t', teacherName: 'Ms Size', createdAt: 1 });
    await setDoc(U(ctx.firestore(), 'size_t'), { role: 'teacher', classroomCode: 'SIZE01', displayName: 'Ms Size' });
  });
  const t = env.authenticatedContext('size_t', tok('size_t')).firestore();

  // ---- messages: AuthCore.messageRow (Comms, the contact form), /allgoodos/message.js, a check-in.
  const comms = { senderUid: 'size_t', senderName: 'Ms Size', senderEmail: 'size_t@school.org', message: 'A bug', source: 'Dashboard', timestamp: serverTimestamp(), isGuest: false };
  const typed = 'ñ'.repeat(4000);
  const form = { senderUid: 'size_v', senderName: 'Guest', senderEmail: null, source: 'Contact', timestamp: serverTimestamp(), isGuest: true,
    message: `${typed}\n\nWhat I teach: ${'x'.repeat(200)}\nI'd pilot this with my class: yes`, replyTo: `${'a'.repeat(108)}@example.com`, teaches: 'x'.repeat(200), pilot: true };
  const os = { senderUid: 'size_o', senderName: 'x'.repeat(100), senderEmail: 'x'.repeat(200), message: 'x'.repeat(4000), source: 'Allgood OS landing page', page: 'x'.repeat(500), referrer: 'x'.repeat(500), timestamp: serverTimestamp(), isGuest: true };
  await it('messages: Comms, the contact form and the Allgood OS form still send, at the longest each allows', async () => {
    await assertSucceeds(addDoc(C(t, 'messages'), comms));
    await assertSucceeds(addDoc(C(t, 'messages'), { ...comms, message: typed }));
    await assertSucceeds(addDoc(C(t, 'messages'), { ...form, senderUid: 'size_t', senderEmail: 'size_t@school.org', isGuest: false }));   // a signed-in teacher on the contact form
    await assertSucceeds(addDoc(C(visitor('size_v'), 'messages'), form));
    await assertSucceeds(addDoc(C(visitor('size_o'), 'messages'), os));
    await assertSucceeds(addDoc(C(visitor('size_o'), 'messages'), { ...os, referrer: null }));
  });
  await it('messages: a check-in\'s Inbox copy still sends, with the longest comment', async () => {
    const b = writeBatch(t);
    const checkinId = 'SIZE01_the-question-decides-the-answer';
    b.set(doc(t, 'artifacts', APP, 'teacher_checkins', checkinId), { teacherUid: 'size_t', classCode: 'SIZE01', moduleId: 'the-question-decides-the-answer', level: 'right', comment: 'x'.repeat(500), createdAt: serverTimestamp() });
    b.set(doc(C(t, 'messages')), { senderUid: 'size_t', senderName: 'Ms Size', senderEmail: 'size_t@school.org', source: 'Teacher check-in', kind: 'checkin', checkinId, moduleId: 'the-question-decides-the-answer', classCode: 'SIZE01',
      message: `Check-in: The Question Decides the Answer with Period 4\nLevel: Just right\n\n${'x'.repeat(500)}`, timestamp: serverTimestamp(), isGuest: false });
    await assertSucceeds(b.commit());
  });
  await it('messages: a message over the limit, any other oversized field, or a field no writer sends is refused', async () => {
    await assertFails(addDoc(C(t, 'messages'), { ...comms, message: 'x'.repeat(4301) }));
    await assertFails(addDoc(C(visitor('size_v'), 'messages'), { ...form, message: BIG }));
    for (const k of ['senderName', 'senderEmail', 'source', 'page', 'referrer', 'moduleId', 'classCode', 'checkinId']) await assertFails(addDoc(C(t, 'messages'), { ...comms, [k]: BIG }));
    for (const extra of [{ note: 'x' }, { isGuest: BIG }, { timestamp: BIG }, { message: ['a'] }, { message: null }]) await assertFails(addDoc(C(t, 'messages'), { ...comms, ...extra }));
  });

  // ---- topic_selections: AuthCore.recordTopicSelection (kept, not called).
  const topic = { uid: 'student_1', category: 'Money', moduleId: 'money-moves', moduleName: 'Money Moves', source: 'comms', timestamp: serverTimestamp() };
  await it('topic_selections: a normal pick saves; an oversized one, or one with another field, does not', async () => {
    await assertSucceeds(addDoc(C(student, 'topic_selections'), topic));
    await assertSucceeds(addDoc(C(student, 'topic_selections'), { ...topic, moduleId: null, moduleName: null }));
    for (const k of ['category', 'moduleId', 'moduleName', 'source', 'timestamp']) await assertFails(addDoc(C(student, 'topic_selections'), { ...topic, [k]: BIG }));
    await assertFails(addDoc(C(student, 'topic_selections'), { ...topic, note: 'x' }));
  });

  // ---- sessions: telemetry.js sessionFields() on open, flushSession() after.
  const open = (module, stream = 'core') => ({ schema: 1, uid: 'student_1', role: 'student', isGuest: true, module, gameName: `The ${module} page`, stream, sessionId: `session_1766600000000_${module}`,
    stepsTotal: 10, startedAt: serverTimestamp(), lastSeenAt: serverTimestamp(), activeMs: 0, maxStep: 0, completed: false, device: 'desktop', entry: 'dashboard',
    source: { src: 'x'.repeat(40), utmSource: 'x'.repeat(40), utmMedium: 'x'.repeat(40), utmCampaign: 'x'.repeat(40), refHost: 'x'.repeat(40) } });
  const flush = (summary) => ({ lastSeenAt: serverTimestamp(), activeMs: 123456, maxStep: 10, completed: true, lastActionAt: serverTimestamp(), ...(summary ? { summary } : {}) });
  const ten = (row) => Array.from({ length: 10 }, (_, i) => row(i));
  const cats = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`A long category name ${i}`, { played: 1, correct: 1 }]));
  const why = { signal: 'behavior-pattern', category: 'tone-under-emotion', matchedModuleId: 'conflict-has-a-winner', matchedPack: 'real-world-ready', tagStatus: 'reviewed', destination: '/jsh/real-world-ready-lab/conflict-has-a-winner/', behaviorPattern: 'spread-misinformation', resolverReason: 'resolver-unavailable' };
  const checks = { form: 'A', emb: [1, 0, 1, 1, 0], adu: [1, 1, 1, 1, 1] };
  const tally = { served: 9, correct: 4 };
  // One sample per page that sends a summary, its fullest: path under public/ -> [module, stream, summary].
  const sim = { predictionsMatched: 2, hintsUsed: 1, attemptsStep3: 4, explanationBest: true, transferBest: false };
  const SAMPLES = {
    'simulations/watercycle/index.html': ['water-cycle', 'water-cycle', sim],
    'simulations/the-dig/index.html': ['the-dig', 'dig', { predictionsMatched: 5, cases: 7, checkPassed: true }],
    'educational-games/jolenes-lemonade-challenge/index.html': ['jolenes-lemonade', 'lemon', { predictionsMatched: 5, days: 7, checksMatched: 2 }],
    'espanol/el-viaje/player.js': ['el-viaje', 'espanol', { v: 2, gates: { 6: 1, 7: 0, 8: 1, 9: 1 }, mode: 'live', score: 3, checks: { v: 2, form: 'A', emb: [1, 0, 1, 1], adu: [1, 1, 1, 1], tr: [1, 0], embDone: true, aduDone: true, trDone: true } }],
    'espanol/la-selva/player.js': ['la-selva', 'espanol', { v: 2, gates: { 5: 1, 6: 0, 7: 1, 8: 1 }, mode: 'live', score: 3, checks: { v: 2, form: 'A', emb: [1, 0, 1, 1], adu: [1, 1, 1, 1], tr: [1, 0], embDone: true, aduDone: true, trDone: true } }],
    'espanol/la-habana/player.js': ['la-habana', 'espanol', { v: 2, gates: { 5: 1, 6: 0, 3: 1, 4: 1 }, mode: 'live', score: 3, checks: { v: 2, form: 'A', emb: [1, 0, 1, 1], adu: [1, 1, 1, 1], tr: [1, 0], embDone: true, aduDone: true, trDone: true } }],
    'espanol/el-mundial/player.js': ['el-mundial', 'espanol', { v: 2, gates: { 6: 1, 7: 0, 8: 1, 9: 1 }, mode: 'live', score: 3, checks: { v: 2, form: 'A', emb: [1, 0, 1, 1], adu: [1, 1, 1, 1], tr: [1, 0], embDone: true, aduDone: true, trDone: true } }],
    'js/espanol-checks.js': ['el-viaje', 'espanol', { checks: { form: 'B', emb: [], adu: [] } }],
    'espanol/el-amanecer/index.html': ['el-amanecer', 'espanol', { score: 6, repaso: 9 }],
    'espanol/ser-o-estar/index.html': ['ser-o-estar', 'espanol', { scenariosPlayed: 10, correct: 7, clickedDeeperLink: true,
      soe: { v: 1, items: ten((i) => `p${i}a`), picks: ten((i) => (i % 2 ? 'ser' : 'estar')), matched: ten((i) => i % 2), pairsShown: ['p1', 'p2', 'p3'], pairsBoth: ['p1'], classMode: false } }],
    'js/estampas-player.js': ['estampas-heredia-n1', 'espanol', { firstTryCorrect: 8, itemsTotal: 10, mode: 'class' }],
    'js/watch-answer.js': ['video-one', 'video', { watchedPct: 100, mode: 'answer', stopsAnswered: 3 }],
    'educational-games/before-you-send/index.html': ['before-you-send', 'core', { game: 'before-you-send', finalScore: 80, scenariosPlayed: 10, choices: { send: 3, edit: 5, delete: 2 }, correct: 8, categories: cats(5), routingReason: why, clickedDeeperLink: true,
      scenarios: ten((i) => ({ id: `bys-long-id-${i}`, category: 'escalation-language', choice: 'delete', bestChoice: 'edit', correct: false, timeUsed: 12.5, readsUsed: 2 })) }],
    'educational-games/the-rumor-mill/index.html': ['the-rumor-mill', 'core', { game: 'the-rumor-mill', finalScore: 80, scenariosPlayed: 10, correct: 8, choices: { forward: 3, verify: 5, stop: 2 }, misinfoForwarded: 1, truthStopped: 1, verifyUsed: 5, categories: cats(3), routingReason: why, clickedDeeperLink: true,
      scenarios: ten((i) => ({ id: `rm-long-id-${i}`, category: 'misinformation', truth: false, choice: 'forward', correct: false, verifyUsed: true, timeUsed: 12.5 })) }],
    'educational-games/money-moves/index.html': ['money-moves', 'core', { game: 'money-moves', finalScore: 80, scenariosPlayed: 10, correct: 8, categories: cats(10), routingReason: why, clickedDeeperLink: true }],
    'educational-games/read-the-signal/index.html': ['read-the-signal', 'core', { game: 'read-the-signal', outcome: 'completed', scenariosPlayed: 10, correct: 8, wrong: 2, livesLost: 2, categories: cats(6), routingReason: why, clickedDeeperLink: true,
      scenarios: ten((i) => ({ id: `rts-long-id-${i}`, answer: 'not-safe', correct: true, category: 'safe-recognition' })) }],
    'educational-games/pattern-lab/index.html': ['pattern-lab', 'pattern-lab', { stream: 'pattern-lab', grade: 6, itemsAnswered: 27, bySubtest: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`subtest-name-${i}`, { ...tally, l11: tally, l12: tally, l13: tally }])) }],
    'educational-games/takethebait/index.html': ['take-the-bait', 'take-the-bait', { scenariosPlayed: 6, correct: 5, categories: cats(6), ttb: { level: 5, won: true, luresSeen: 4, luresDodged: 3, baitTechniques: ['Fake Urgency', 'Too Good to Be True'], stars: 3 } }],
  };
  const S = (id) => doc(student, 'artifacts', APP, 'sessions', id);
  await it('sessions: a visit with no summary opens, is rewritten and finishes (every lesson and Challenge)', async () => {
    await assertSucceeds(setDoc(S('sz_plain'), open('social-intelligence')));
    await assertSucceeds(setDoc(S('sz_plain'), flush(), { merge: true }));
    await assertSucceeds(setDoc(S('sz_test'), { ...open('help', 'help'), isTest: true, stepsTotal: null, source: {} }));   // Help has no steps; a test account
    await assertSucceeds(setDoc(S('sz_whole'), { ...open('the-dig', 'dig'), ...flush(SAMPLES['simulations/the-dig/index.html'][2]) }));   // opened after a sign-in change: counters carried over
  });
  for (const [page, [module, stream, summary]] of Object.entries(SAMPLES)) await it(`sessions: ${page} saves its fullest visit`, async () => {
    const id = `sz_${page.replace(/\W+/g, '_')}`;
    await assertSucceeds(setDoc(S(id), open(module, stream)));
    await assertSucceeds(setDoc(S(id), flush(summary), { merge: true }));
  });
  await it('sessions: every page that sends a summary has a sample here (add one, and its rule, with a new page)', async () => {
    const root = new URL('../public/', import.meta.url);
    const found = readdirSync(root, { recursive: true }).map((f) => f.replace(/\\/g, '/'))
      .filter((f) => /\.(js|mjs|html)$/.test(f) && !/^(insider|help|demo|mission-control)\//.test(f) && f !== 'js/telemetry.js')
      .filter((f) => /(complete\w*['"]?\s*[(,][^;]{0,400}?[{,\s]summary\s*[:}])|(\b(?:Telemetry|TM|tm|t)\.summary\()/.test(readFileSync(new URL(f, root), 'utf8')));
    const missing = found.filter((f) => !SAMPLES[f]), gone = Object.keys(SAMPLES).filter((f) => !found.includes(f));
    if (missing.length || gone.length) throw new Error(`no sample for: ${missing.join(', ') || 'none'}; no longer sends one: ${gone.join(', ') || 'none'}`);
  });
  await it('sessions: a plain figure saves under any name, the ones that usually hold a list or a map included; a long string does not', async () => {
    for (const k of ['gates', 'path', 'choices', 'routingReason', 'checks', 'categories', 'scenarios', 'soe', 'ttb', 'bySubtest', 'anythingElse']) {
      const ref = S(`plain_${k}`);
      await assertSucceeds(setDoc(ref, { ...open('the-dig'), summary: { [k]: 1 } }));
      for (const v of ['short', true, null, 2.5]) await assertSucceeds(setDoc(ref, flush({ [k]: v }), { merge: true }));
      await assertFails(setDoc(ref, flush({ [k]: 'x'.repeat(1001) }), { merge: true }));
      await assertFails(setDoc(ref, flush({ [k]: [{ a: ['b'] }] }), { merge: true }));
    }
  });
  await it('sessions: an oversized field, or one telemetry.js does not send, is refused when it opens and after', async () => {
    const bad = [...['role', 'module', 'gameName', 'stream', 'sessionId', 'device', 'entry', 'schema', 'activeMs', 'maxStep', 'stepsTotal', 'completed', 'isGuest', 'startedAt', 'lastSeenAt', 'lastActionAt', 'summary', 'note'].map((k) => ({ [k]: BIG })), { note: 'x' }];
    for (const b of bad) {
      await assertFails(setDoc(S('sz_bad'), { ...open('ddc'), ...b }));
      await assertFails(setDoc(S('sz_plain'), b, { merge: true }));
    }
  });
  await it('sessions: an oversized or oddly shaped summary is refused, at every depth', async () => {
    const list = Array(3000).fill('x');
    const bad = [{ outcome: BIG }, { [BIG.slice(0, 1200)]: 1 }, { anything: { a: 1 } }, { anything: ['a'] }, Object.fromEntries(list.map((_, i) => [`k${i}`, i])),
      { gates: { 1: BIG } }, { gates: { [BIG.slice(0, 1200)]: 1 } }, { gates: Object.fromEntries(list.map((_, i) => [i, 1])) }, { gates: BIG }, { path: { f1: BIG } }, { path: { f1: { a: BIG } } },
      { checks: { form: BIG } }, { checks: { emb: Array(20).fill('x'.repeat(200)) } }, { checks: { emb: Array(5000).fill(1) } }, { checks: { emb: [BIG] } },
      { categories: { a: { played: BIG } } }, { categories: { [BIG.slice(0, 1200)]: { played: 1 } } }, { categories: cats(11) }, { categories: BIG }, { categories: { a: BIG } },
      { bySubtest: { a: { l11: { served: BIG } } } }, { bySubtest: { a: { l11: BIG } } }, { bySubtest: { a: { served: { a: BIG } } } }, { bySubtest: cats(10) },
      { scenarios: ten(() => ({ id: BIG })) }, { scenarios: list }, { scenarios: ten(() => BIG) }, { scenarios: [...ten(() => ({ id: 'a' })), { id: 'b' }] }, { scenarios: ten(() => ({ id: { a: BIG } })) }, { scenarios: BIG },
      { choices: { send: BIG } }, { choices: BIG }, { routingReason: { signal: BIG } }, { routingReason: { signal: [BIG] } },
      { soe: { items: [BIG] } }, { soe: { picks: list } }, { soe: { items: [{ a: BIG }] } }, { soe: { matched: [BIG] } },
      { ttb: { baitTechniques: [BIG] } }, { ttb: { level: BIG } }];
    for (const summary of bad) {
      try { await assertFails(setDoc(S('sz_bad2'), { ...open('ddc'), summary })); } catch (e) { throw new Error(`saved: ${JSON.stringify(summary).slice(0, 90)}`); }
      await assertFails(setDoc(S('sz_plain'), { summary }, { merge: true }));
    }
  });
}

await env.cleanup();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
