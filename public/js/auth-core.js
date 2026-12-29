// Shared Firebase auth/identity module for every Allgood Academy page.
//
// The identity model (founder decision, 2026-11-23 — see docs/insider-analytics.md and the
// Decisions & Context Log, "Identity model reset"):
//
//   - STUDENTS NEVER SIGN IN. Every visitor gets a silent anonymous Firebase session the
//     moment a page loads (startSession), and everything just plays. Progress lives in that
//     session on that device. No name, email, age or code is asked before content.
//   - A student joins a teacher's class with a class code + a nickname (/join/ or the
//     dashboard, see /js/classroom-join.js).
//   - OPTIONAL SAVE (2026-11-24): from the dashboard, and only if they ask, a student can
//     keep their progress across devices with a save code or (13+) Google. That LINKS a
//     sign-in onto this same anonymous user — same uid, same progress — and lives in
//     /js/student-save.js, not here. Nothing is ever asked before content.
//   - TEACHERS ARE THE ONLY PEOPLE WHO SIGN IN — with Google (teacherGoogleSignIn) or, for a
//     teacher without Google, an email and password (teacherEmailSignIn) — from one place:
//     "Teacher sign in" -> /mission-control/. A teacher accepts the consent notice once
//     before their first class is created.
//
// Every page loads this file (`<script type="module" src="/js/auth-core.js">`) instead of
// inlining its own Firebase config, so a policy or schema change happens in one place.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
    getAuth, signInAnonymously, onAuthStateChanged, updateProfile, signOut,
    GoogleAuthProvider, signInWithPopup, signInWithCredential, linkWithPopup, updateCurrentUser,
    EmailAuthProvider, linkWithCredential, createUserWithEmailAndPassword,
    signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
    getFirestore, doc, setDoc, getDoc, getDocs, addDoc, collection, serverTimestamp, deleteField,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { deviceOff } from '/js/activity-off.js';

const firebaseConfig = {
    apiKey: "AIzaSyAf2SO8xovrApl52udUUoR1n9WBnERr_ko",
    authDomain: "allgood-academy.firebaseapp.com",
    projectId: "allgood-academy",
    storageBucket: "allgood-academy.firebasestorage.app",
    messagingSenderId: "978829044870",
    appId: "1:978829044870:web:6c780f64230a77ad0ab507",
    measurementId: "G-EN4M7T3BLQ"
};
const appId = 'allgood-academy';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- ROUTING HINTS (localStorage, this domain only). Neither is an auth check; nothing
// real is gated on them — firestore.rules decides every access.
//   ag_signed_in : this browser has a session, so it is not a new visitor (join-question.js, the welcome screen).
//   ag_account   : this browser's session is a real (non-anonymous) account — a teacher,
//                  or a legacy account. The dashboard's GA4 snippet loads only behind it,
//                  so no anonymous (student) session ever loads Google Analytics.
const SIGNED_IN_KEY = 'ag_signed_in';
const ACCOUNT_KEY = 'ag_account';

function setFlag(key) { try { localStorage.setItem(key, '1'); } catch (e) { /* ignore */ } }
function markSignedIn() { setFlag(SIGNED_IN_KEY); }
function markAccount() { setFlag(ACCOUNT_KEY); }
function clearSignedIn() {
    try { localStorage.removeItem(SIGNED_IN_KEY); localStorage.removeItem(ACCOUNT_KEY); } catch (e) { /* ignore */ }
}

// --- FIRST INTERACTION. Resolves on the visitor's first tap or keypress (or when a page
// calls markEngaged(), e.g. telemetry's first step). Telemetry opens its session document
// and startSession() writes the student's profile only after this, so a visit that never
// touches the page is not a "session" or a "user" in Insider — the same population the
// old tap-to-power-up screen produced, which keeps the numbers comparable across the
// 2026-11 cutover (docs/insider-analytics.md).
let resolveEngaged;
const engaged = new Promise((resolve) => { resolveEngaged = resolve; });
function markEngaged() { if (resolveEngaged) { resolveEngaged(); resolveEngaged = null; } }
['pointerdown', 'keydown'].forEach((type) => {
    document.addEventListener(type, markEngaged, { once: true, capture: true, passive: true });
});

const ADJECTIVES = ['Swift', 'Brave', 'Clever', 'Quiet', 'Bold', 'Curious', 'Bright', 'Calm', 'Sharp', 'Steady'];
const ANIMALS = ['Falcon', 'Otter', 'Panther', 'Fox', 'Owl', 'Wolf', 'Hawk', 'Lynx', 'Heron', 'Badger'];

// True for a name startSession() made up ("Swift Falcon 42"), i.e. the student has not
// told us what to call them yet. The dashboard asks once, for joining a class or saving.
function isGeneratedNickname(name) {
    const m = /^(\w+) (\w+) (\d{2})$/.exec(String(name || ''));
    return !!m && ADJECTIVES.includes(m[1]) && ANIMALS.includes(m[2]);
}

function randomNickname() {
    const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const n = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
    const num = Math.floor(Math.random() * 90 + 10);
    return `${a} ${n} ${num}`;
}

// AA-192: uid -> is activity tracking off for this account. Only once really read (getAccount).
const accountOff = new Map();

function userRef(uid) {
    return doc(db, 'artifacts', appId, 'users', uid);
}

function moduleProgressRef(uid, moduleSlug) {
    return doc(db, 'artifacts', appId, 'users', uid, 'module_progress', moduleSlug);
}

// One doc per student per module — same shape as module_progress, just a different
// subcollection — meant to hold what that student told Jodi during that module, for a later
// GoodBlock to reference back (jodi-character-bible.md: "callbacks are load-bearing").
// Covered by the owner read/write rule on artifacts/{appId}/users/{userId}/{document=**}.
//
// NOT CALLED. Retired 2026-12-09 (AA-79): no lesson read it, so the four Digital Decisions
// labs stopped writing it. The labs still keep their own copy of these answers in
// module_progress. Kept, with the rule, so the path does not have to be rebuilt: the first
// lesson that reads callbacks restores one line per lab, in the same PR, calling
// window.AuthCore.recordContinuityEntry('<lab slug>', key, value) where the lab sets the
// answer (`git log -S recordContinuityEntry` shows the lines that were removed).
function continuityBankRef(uid, moduleSlug) {
    return doc(db, 'artifacts', appId, 'users', uid, 'continuity_bank', moduleSlug);
}

async function recordContinuityEntry(moduleSlug, key, value) {
    const user = auth.currentUser;
    if (!user) return;
    try {
        await setDoc(continuityBankRef(user.uid, moduleSlug), {
            [key]: value,
            lastUpdated: serverTimestamp(),
        }, { merge: true });
    } catch (e) {
        console.error('[AuthCore] recordContinuityEntry failed', e);
    }
}

// --- TEST VISITS (AA-199, UT2). A visit opened with ?src=test is ours (CLAUDE.md, "Test accounts on
// the live site"). An account MADE during one is remembered here, by uid, and its first profile is
// written with isTest: true, whatever its name, so Insider hides it. Only the account itself
// counts: a returning student (even one with no profile yet), a saved student or a teacher who
// opens a test link was made elsewhere, so nothing about them changes. Nothing here ever clears a mark.
//   - The tag lives in ag_src (the nav's visit source), so it lasts as the tester moves around. It
//     is put there here too: some pages have no nav, and a tab first opened without the tag
//     already holds another source.
//   - The uid is in localStorage, so a first tap in a new tab, which has no ag_src, still marks.
// Exactly "test" or "test-…": a campaign called "testimonials" is a real visit.
const TEST_ACCOUNT_KEY = 'ag_test_account';
const TEST_VISIT = (() => {
    const isTest = (v) => /^test(-|$)/i.test(String(v || ''));
    let tagged = false;
    try {
        tagged = isTest(new URLSearchParams(window.location.search).get('src'));
        const from = JSON.parse(sessionStorage.getItem('ag_src') || 'null') || {};
        if (isTest(from.src)) return true;
        if (tagged) sessionStorage.setItem('ag_src', JSON.stringify({ ...from, src: 'test' }));
    } catch (e) { /* storage blocked: this page's own address still counts */ }
    return tagged;
})();
let testAccount = null;
function noteNewAccount(user) {
    if (!TEST_VISIT) return;
    testAccount = user.uid;
    try { localStorage.setItem(TEST_ACCOUNT_KEY, user.uid); } catch (e) { /* this page still knows */ }
}
function madeOnTestVisit(uid) {
    if (testAccount === uid) return true;
    try { return localStorage.getItem(TEST_ACCOUNT_KEY) === uid; } catch (e) { return false; }
}

// --- AUTH READY: await Firebase's first onAuthStateChanged callback. Bounded so a dropped
// network during state determination degrades to "no session yet", never a hung page.
function waitForAuthReady(timeoutMs = 8000) {
    return new Promise((resolve) => {
        if (auth.currentUser) { resolve(auth.currentUser); return; }
        let settled = false;
        let unsub;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            if (unsub) unsub();
            console.warn('[AuthCore] auth state did not resolve in time; proceeding as signed-out.');
            resolve(null);
        }, timeoutMs);
        unsub = onAuthStateChanged(auth, (user) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (unsub) unsub();
            resolve(user);
        });
    });
}

// --- A SESSION WITH NO PROFILE: a Firebase uid and nothing else. Pattern Lab uses this
// directly (it must never create a users/{uid} document — see its own page). Reuses an
// existing session on this browser rather than ever creating a second one.
// One sign-in at a time (AA-140 follow-up): two callers on a browser with no session yet
// (/join/'s "No, I'm new" count and the Join button a moment later) used to sign in twice,
// making two anonymous students; the second replaced the first mid-write, so Firestore's open
// channel failed with a 400 and the first write landed under a uid nobody uses. Now every
// caller shares the one sign-in in flight.
let anonSignIn = null;
async function anonymousSessionOnly() {
    const existing = await waitForAuthReady();
    if (existing) return existing;
    if (auth.currentUser) return auth.currentUser;
    if (!anonSignIn) {
        // AA-197: "no answer in 8 seconds" is not "nobody is signed in". A new student made then
        // replaces the teacher, or the student with a save, whose session was still being checked.
        // signInAnonymously() waits for that same check anyway, so asking first costs no time.
        anonSignIn = auth.authStateReady()
            .then(() => auth.currentUser || signInAnonymously(auth).then((cred) => { noteNewAccount(cred.user); return cred.user; }))
            .finally(() => { anonSignIn = null; });
    }
    return anonSignIn;
}

// The student's users/{uid} profile: a nickname and nothing identifying. Never renames a
// session that already has a name, never touches role (a teacher keeps theirs), and adds
// only the fields passed in `fields` (a /join/ nickname, a restored classroomCode).
// Writes are queued one after another so the first-interaction write can never read an
// old name and then land on top of a nickname the student just typed.
let profileQueue = Promise.resolve();
function writeStudentProfile(user, fields = {}) {
    const run = profileQueue.then(() => doWriteStudentProfile(user, fields));
    profileQueue = run.catch(() => {});
    return run;
}

// --- ONE CHANGE TO THE SIGN-IN AT A TIME (AA-197). Linking a password (a save code, a teacher's
// email account) ends the session's older tokens on the server. A nickname write (updateProfile)
// sent with the old token but read after the link is refused (TOKEN_EXPIRED), and the SDK answers
// that by signing the student out, just as their save landed. So a link waits for a nickname write
// already on its way, and a nickname write waits for a link. No time limit here: the SDK gives up
// on a hung call itself, and going ahead early is what loses the session.
let accountQueue = Promise.resolve();
function accountChange(change) {
    const run = accountQueue.then(change);
    accountQueue = run.catch(() => {});
    return run;
}

// A GOOGLE LINK CAN'T WAIT ITS TURN (AA-200): the browser blocks a popup that doesn't open on the
// click itself, and nothing else may wait for it either (the window can sit open for minutes while
// the student joins a class). So once Google's link has landed, any nickname write that crossed it is
// left to finish. If one was refused and the SDK signed this person out, the account just linked
// (same uid, its new tokens) is put back, and the nickname is sent again. Call it straight from the
// click, before any await. Every Google link on this browser's session goes through here.
let refusedName = null; // { uid, displayName }: a nickname write the server turned away
async function linkGoogle(user, provider) {
    const linked = (await linkWithPopup(user, provider)).user;
    await accountQueue;   // a write that starts after this carries the new token
    if (!auth.currentUser || auth.currentUser.uid !== linked.uid) await updateCurrentUser(auth, linked);
    if (refusedName && refusedName.uid === linked.uid) setAccountName(auth.currentUser, refusedName.displayName);   // never holds up the save
    return auth.currentUser;
}

// The nickname on the sign-in itself (the profile document has it already). Never throws.
async function setAccountName(user, displayName) {
    refusedName = null;
    try {
        await accountChange(() => updateProfile(user, { displayName }));
    } catch (e) {
        if (e.code === 'auth/user-token-expired') refusedName = { uid: user.uid, displayName };
        console.error('[AuthCore] updateProfile failed', e);
    }
}

async function doWriteStudentProfile(user, fields) {
    const ref = userRef(user.uid);
    const snap = await getDoc(ref);
    const data = snap.exists() ? snap.data() : {};
    const displayName = fields.displayName || data.displayName || user.displayName || randomNickname();
    await setDoc(ref, {
        // A real account (a teacher, a legacy 13+ account) keeps its own email and flags.
        ...(user.isAnonymous ? { email: null, isGuest: true } : {}),
        ...(data.role ? {} : { role: 'student' }),
        lastLogin: serverTimestamp(),
        ...fields,
        ...(teacherShouldKnow(data, fields) ? { activityOffDevice: true } : {}),   // AA-192
        // AA-199: a new guest made on a test visit. Only as the profile is created, never later.
        ...(!snap.exists() && user.isAnonymous && madeOnTestVisit(user.uid) ? { isTest: true } : {}),
        displayName,
    }, { merge: true });
    if (user.displayName !== displayName) await setAccountName(user, displayName);
    return displayName;
}

// --- THE STUDENT ENTRY POINT. Every lesson, game, hub and the dashboard call this on page
// load. No screen, no question: it resolves to a user as soon as Firebase has one, so a
// returning student's saved progress can load straight away. The profile document is
// written on the first interaction (see `engaged` above). A failure here must never block
// content: callers treat a null user as "play without saving".
async function startSession() {
    let user;
    try {
        user = await anonymousSessionOnly();
    } catch (e) {
        console.error('[AuthCore] startSession failed', e);
        return null;
    }
    markSignedIn();
    if (user.isAnonymous) {
        engaged.then(() => writeStudentProfile(user)).catch((e) => console.error('[AuthCore] profile write failed', e));
    } else if (deviceOff() === true) {
        // A saved student's profile is not rewritten on a visit; the note for their teacher still is.
        noteDeviceOff(user).catch((e) => console.warn('[AuthCore] activity-off note not saved', e && e.code));
    }
    return user;
}

// --- TEACHER SIGN IN: Google, or email and password. Both link onto this browser's
// existing anonymous session when there is one, so a teacher who used the site anonymously
// (including the handful of pre-2026-09 anonymous Task Force Leaders) keeps their uid, role
// and class. If the account already exists, they sign into that account instead.
async function finishTeacherSignIn(user) {
    const ref = userRef(user.uid);
    const snap = await getDoc(ref);
    const data = snap.exists() ? snap.data() : {};
    const displayName = user.displayName || data.displayName || (user.email ? user.email.split('@')[0] : 'Teacher');
    if (user.displayName !== displayName) await setAccountName(user, displayName);
    // SIGN-UP ATTRIBUTION (AA-41). A teacher account created in a browser session that read a
    // How I build article (/js/article.js keeps its slug in sessionStorage ag_article) is
    // marked signupSource "article:<slug>", once. "Created" = this profile has never finished
    // a teacher sign-in before. firestore.rules allows the field once, in that exact form.
    // AA-186 (IC1): a visit that came in by another teacher's invite link (the nav keeps its tags
    // in sessionStorage ag_src) is "invite:<lesson id>" instead, and wins over an article read later.
    // It says which lesson was shared, never who shared it.
    let signupSource = null;
    if (!data.signupSource && !(data.isGuest === false && data.email)) {
        try {
            const isSlug = (v) => typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 60;
            const from = JSON.parse(sessionStorage.getItem('ag_src') || 'null') || {};
            const slug = sessionStorage.getItem('ag_article');
            if (!from.src && from.utmSource === 'teacher' && from.utmMedium === 'invite' && isSlug(from.utmCampaign)) signupSource = `invite:${from.utmCampaign}`;
            else if (isSlug(slug)) signupSource = `article:${slug}`;
        } catch (e) { /* storage blocked: no attribution */ }
    }
    await setDoc(ref, {
        displayName,
        email: user.email || null,
        isGuest: false,
        ...(data.role ? {} : { role: 'student' }),
        ...(signupSource ? { signupSource } : {}),
        lastLogin: serverTimestamp(),
    }, { merge: true });
    markSignedIn();
    markAccount();
    return user;
}

// Google. Reuses the popup's credential when the account already exists (a second popup
// after an await is usually blocked).
async function teacherGoogleSignIn() {
    const provider = new GoogleAuthProvider();
    const current = auth.currentUser;
    let user;
    if (current && current.isAnonymous) {
        try {
            user = await linkGoogle(current, provider);
        } catch (e) {
            if (e.code !== 'auth/credential-already-in-use') throw e;
            user = (await signInWithCredential(auth, GoogleAuthProvider.credentialFromError(e))).user;
        }
    } else {
        user = (await signInWithPopup(auth, provider)).user;
    }
    return finishTeacherSignIn(user);
}

// Email and password, for a teacher without Google. mode 'create' makes the account (linked
// onto this browser's anonymous session when there is one); mode 'signin' signs into an
// existing one. Firebase's own errors (auth/email-already-in-use, auth/invalid-credential,
// auth/weak-password, ...) are thrown to the caller, which words them for a person.
// AA-213: a NEW account's password has at least MIN_PASSWORD characters. Signing in never checks
// the length, so a shorter password made before this keeps working. A student's save code goes
// through student-save.js, not here.
const MIN_PASSWORD = 12;
async function teacherEmailSignIn(email, password, mode) {
    let user;
    if (mode === 'create') {
        if (String(password || '').length < MIN_PASSWORD) throw Object.assign(new Error(`The password needs at least ${MIN_PASSWORD} characters.`), { code: 'auth/weak-password' });
        const current = auth.currentUser;
        user = current && current.isAnonymous
            ? (await accountChange(() => linkWithCredential(current, EmailAuthProvider.credential(email, password)))).user
            : (await createUserWithEmailAndPassword(auth, email, password)).user;
    } else {
        user = (await signInWithEmailAndPassword(auth, email, password)).user;
    }
    await finishTeacherSignIn(user);
    // Never holds up or fails the sign-up: Mission Control's reminder can send it again.
    if (mode === 'create') sendTeacherConfirmEmail().catch((e) => console.warn('[AuthCore] confirm-your-email link not sent', e && e.code));
    return user;
}

// CONFIRM YOUR EMAIL (AA-213). A teacher's email-and-password account gets a link by email when it
// is made. Until it's opened, Mission Control shows a reminder (teacher.js paintConfirm). Nothing is
// locked; only a new account's Friday report waits for it (functions/weekly-report.js).
// The address still to confirm, or null: Google has already confirmed its own, and a student's save
// code is no mailbox.
function emailToConfirm(user = auth.currentUser) {
    if (!user || user.isAnonymous || !user.email || user.emailVerified || /@save\.allgoodacademy\.com$/i.test(user.email)) return null;
    const providers = user.providerData.map((p) => p.providerId);
    return providers.includes('password') && !providers.includes('google.com') ? user.email : null;
}
async function sendTeacherConfirmEmail() {
    if (emailToConfirm()) await sendEmailVerification(auth.currentUser, { url: 'https://allgoodacademy.com/mission-control/' });
}
// Asks the server again, for a teacher coming back from the link. True once nothing is left to confirm.
async function recheckTeacherEmail() {
    if (auth.currentUser) await auth.currentUser.reload();
    return !emailToConfirm();
}

function teacherPasswordReset(email) {
    return sendPasswordResetEmail(auth, email);
}

async function getAccount(uid) {
    const snap = await getDoc(userRef(uid));
    const data = snap.exists() ? snap.data() : {};
    accountOff.set(uid, data.activityOff === true);   // AA-192: the newest answer, for activityAllowed()
    return {
        role: data.role || 'student',
        // The teacher terms were accepted (Mission Control, before the first class exists).
        teacherTerms: !!data.teacherConsent,
        displayName: data.displayName || null,
        classroomCode: data.classroomCode || null,
        // A student who saved their progress (student-save.js) is no longer an anonymous
        // Firebase user but is still a guest: their profile keeps isGuest: true, so
        // telemetry and analytics treat them exactly as before they saved.
        isGuest: data.isGuest === true,
        // A test account: marked by an admin in Insider (Users), by its UAT-TEST name
        // (functions/test-mark.js), or as made on a test visit (above). Telemetry copies
        // it onto sessions and events so Insider can leave test visits out of its figures.
        isTest: data.isTest === true,
        // AA-192: activity tracking is off for this student (admin only, firestore.rules #2), or
        // was turned off on a browser they use (activityOffDevice, for their teacher's note).
        activityOff: data.activityOff === true,
        activityOffDevice: data.activityOffDevice === true,
    };
}

// --- ACTIVITY TRACKING OFF (AA-192, PO1). May this browser record activity for this account?
// /js/activity-off.js says what activity is. Telemetry has the same gate inside; this is for every
// other activity write (launches, attempts, ratings, join_q) and for what depends on them (rating
// cards, skill badges). FAILS CLOSED: an account that can't be read resolves false, and is asked
// again next time. A readable answer is kept for the page; if the account is switched off after
// that, firestore.rules refuse the write.
async function activityAllowed(user = auth.currentUser) {
    if (deviceOff() !== false) return false;
    if (!user) return true;   // no account yet: there is nothing to have been switched off
    if (!accountOff.has(user.uid)) {
        try { await getAccount(user.uid); } catch (e) { return false; }
    }
    return !accountOff.get(user.uid) && deviceOff() === false;
}

// THE STUDENT'S SKILL GOAL (AA-206, IC1): users/{uid}.skillGoal = { skill, at }, a skill id from
// /data/skills.json and when it was picked, never typed text (firestore.rules skillGoalOk). null
// clears it. Their class's teacher can see it. With activity tracking off nothing is written and
// this resolves false: /dashboard/my-skills.js keeps the goal in that browser instead.
async function setSkillGoal(skill) {
    const user = auth.currentUser;
    if (!user || !(await activityAllowed(user))) return false;
    await writeStudentProfile(user, { skillGoal: skill ? { skill, at: serverTimestamp() } : deleteField() });
    return true;
}

// One answer in a lab or Challenge: game_scores/{sessionId}/scenario_attempts/{key}. Activity, so
// gated. The game_scores document itself is progress and is each page's own write.
async function saveAttempt(sessionId, key, data) {
    const user = auth.currentUser;
    if (!user || !sessionId || !(await activityAllowed(user))) return false;
    await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'game_scores', sessionId, 'scenario_attempts', key), {
        ...data, timestamp: serverTimestamp(),
    });
    return true;
}

// The browser's switch, for the class teacher's note: users/{uid}.activityOffDevice, true or false
// and nothing else. Written only for a student in a class whose browser has the switch on; cleared
// only by turning it back on (/privacy.html), never by another device.
const teacherShouldKnow = (data, fields = {}) => deviceOff() === true && data.role !== 'teacher'
    && !!(fields.classroomCode || data.classroomCode) && data.activityOffDevice !== true;
async function noteDeviceOff(user) {
    const snap = await getDoc(userRef(user.uid));
    if (snap.exists() && teacherShouldKnow(snap.data())) await setDoc(userRef(user.uid), { activityOffDevice: true }, { merge: true });
}
async function clearDeviceOff() {
    const user = auth.currentUser;
    if (!user) return;
    const snap = await getDoc(userRef(user.uid));
    if (snap.exists() && snap.data().activityOffDevice === true) await setDoc(userRef(user.uid), { activityOffDevice: false }, { merge: true });
}

// The legacy restore ("Have an old code?") that copied a pre-2026-11 Recruit Code's or old
// account's progress into this session was removed on 2026-11-25 (founder decision: very
// few students used the old sign-ins). Old accounts and recruit_codes are untouched.

async function hasAcceptedTeacherConsent(uid) {
    const snap = await getDoc(userRef(uid));
    return !!(snap.exists() && snap.data().teacherConsent && snap.data().teacherConsent.version === 'v1');
}

async function recordTeacherConsent(uid) {
    await setDoc(userRef(uid), {
        teacherConsent: { acceptedAt: serverTimestamp(), version: 'v1' }
    }, { merge: true });
}

// A teacher's choice about occasional product-update emails (/privacy.html, "How we use it").
// Opt-in only: a teacher with no productUpdates field has not been asked and is NOT opted in.
// Lives on the teacher's own profile, which only they can write (firestore.rules #2).
async function setProductUpdates(uid, optedIn, source) {
    await setDoc(userRef(uid), {
        productUpdates: { optedIn: !!optedIn, source: source === 'setup' ? 'setup' : 'settings', updatedAt: serverTimestamp() }
    }, { merge: true });
}

// The Friday class report email (AA-40): on unless weeklyReport is false. The same field the
// one-click link in each report sets (functions/weekly-report.js). Own profile only.
async function setWeeklyReport(uid, on) {
    await setDoc(userRef(uid), { weeklyReport: !!on }, { merge: true });
}

// The note about a class with no students yet (AA-182): on unless helpNotes is false. The same
// field its off link sets (functions/rescue-notes.js). Own profile only.
async function setHelpNotes(uid, on) {
    await setDoc(userRef(uid), { helpNotes: !!on }, { merge: true });
}

// --- MESSAGE HQ: flat top-level collection, tagged by portal ---
// ADULTS ONLY (AA-193, 2026-12-24). A student can't message us, and firestore.rules #7 refuses
// it. Two writers are left: a signed-in teacher (sendMessage, from Comms), and a visitor on an
// adult page's form (sendVisitorMessage, below, and /allgoodos/message.js).
// replyTo (optional): an address the sender typed so the founder can answer. Unverified, so it is kept apart from
// senderEmail (the signed-in account's own address). teaches / pilot (optional, AA-32): the
// shared adult-page form (/js/contact-form.js) asks "What do you teach?" and "I'd pilot this
// with my class". Messages from the adult pages are also emailed to
// learning@ by the espanolIdeaEmail Cloud Function (functions/espanol-idea-email.js).
async function sendMessage(message) {
    const user = auth.currentUser;
    if (!user || !message.text) return;
    await addDoc(collection(db, 'artifacts', appId, 'messages'), messageRow(user, message));
}
function messageRow(user, { text, source, replyTo, teaches, pilot }) {
    const reply = typeof replyTo === 'string' ? replyTo.trim() : '';
    const teach = typeof teaches === 'string' ? teaches.trim() : '';
    return {
        senderUid: user.uid,
        senderName: user.displayName || 'Guest',
        senderEmail: user.email || null,
        message: text,
        source: source || 'Unknown portal',
        timestamp: serverTimestamp(),
        isGuest: !!user.isAnonymous,
        ...(reply ? { replyTo: reply.slice(0, 254) } : {}),
        ...(teach ? { teaches: teach.slice(0, 200) } : {}),
        ...(pilot === true ? { pilot: true } : {}),
    };
}

// The adult pages' form (/js/contact-form.js). A signed-in teacher's message comes from their own
// account. Everyone else's comes from a throwaway anonymous session of its own (a second, named
// Firebase app, in memory, as /allgoodos/message.js does): never this browser's session, which may
// be a student's. It is signed in fresh for each send and has no profile, which is how
// firestore.rules #7 tells a visitor from a student.
let visitorApp = null;
async function sendVisitorMessage(message) {
    if (!message || !message.text) return;
    const user = await waitForAuthReady();
    if (user && !user.isAnonymous) {
        let account = null;
        try { account = await getAccount(user.uid); } catch (e) { /* send as a visitor */ }
        if (canMessageTeam(user, account)) { await sendMessage(message); return; }
    }
    if (!visitorApp) {
        visitorApp = import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js').then(({ initializeAuth, inMemoryPersistence }) => {
            const own = initializeApp(firebaseConfig, 'visitor-message');
            return { auth: initializeAuth(own, { persistence: inMemoryPersistence }), db: getFirestore(own) };
        }).catch((e) => { visitorApp = null; throw e; });
    }
    const v = await visitorApp;
    if (v.auth.currentUser) await signOut(v.auth);
    const visitor = (await signInAnonymously(v.auth)).user;
    await addDoc(collection(v.db, 'artifacts', appId, 'messages'), messageRow(visitor, message));
}

// May this account write to the team? The same test as firestore.rules #7: a teacher sign-in
// (never a student's save code) whose profile has a class or the accepted teacher terms.
function canMessageTeam(user, account) {
    return !!(user && !user.isAnonymous && account && (account.role === 'teacher' || account.teacherTerms)
        && !/@save\.allgoodacademy\.com$/i.test(user.email || ''));
}

// --- COURSE FEEDBACK: flat top-level collection, separate from game_scores ---
// No age field: since the 2026-11 identity reset every student session is treated as a
// child's, so a parent's deletion request is answered by uid (Insider's delete tool), the
// same way for everyone.
//
// NO SILENT FAILURES (RT1, AA-101, 2026-12-11). Until then this returned without a word when
// the page had no signed-in session, and a rejected write surfaced nowhere (the lessons did
// not await it; the story box and the corner prompt swallowed it), so "0 ratings" could not
// be told apart from "the write failed". Now:
//   - no session yet: wait for the page's own one (the same anonymous session every page
//     starts on load) before giving up;
//   - any failure is logged to the console and reported as one telemetry `error` event
//     carrying only codes (failReason 'rating_<code>', source), never the rating;
//   - a write the server has not confirmed in RATING_ACK_MS is reported as
//     'rating_unconfirmed' (it may still land: Firestore keeps retrying it while the tab is open).
// Resolves true once the row is written, false otherwise. It never throws, so no caller can
// leave an unhandled rejection behind.
// ONE RATING PER STUDENT PER MODULE, THE LAST SAVE WINS (RT3, AA-105, 2026-12-11). Until RT3
// every save was a new row (addDoc), so a student who tapped 4 then 5 on the corner card left
// two ratings. Now each student has one document per module, course_feedback/{uid}_{slug}
// (feedbackDocId: the gameName lowercased, accents dropped, anything outside a-z0-9 a hyphen),
// written with set(…, { merge: true }):
//   - the FIRST write from this page sends the full row (uid, name, gameName, rating, feedback '',
//     source, timestamp, updatedAt). If the document already exists (the student rated this
//     module on an earlier visit), firestore.rules #8 treats that as an update, which may not
//     touch timestamp or name, and refuses it; the save then goes again as an update;
//   - every later write sends only what an update may change: rating, source, updatedAt.
// STARS ONLY (AA-193, 2026-12-24): a student can't type to us, so nothing here takes a comment
// and the rules refuse one. A comment saved before that stays on its row; a new star never
// touches it.
// Writes to one document go one after another (ratingChain), so a refused-then-retried first
// write can never land after a newer one. Rows written before RT3 have random ids and stay;
// the rollup and scripts/rating-audit.js count the latest row per student and module.
const RATING_ACK_MS = 20000;
function reportRatingFailure(code, source, err) {
    const reason = 'rating_' + String(code || 'unknown').replace(/[^a-z0-9_-]/gi, '_').slice(0, 60);
    console.error(`[AuthCore] rating not saved (${reason})`, err || '');
    try {
        if (window.Telemetry && window.Telemetry.error) window.Telemetry.error({ failReason: reason, source: source || 'lesson' });
    } catch (e) { /* reporting must never throw */ }
}

// The id charset firestore.rules #8 checks the prefix of: `${uid}_` then the module's slug.
function feedbackDocId(uid, gameName) {
    const slug = String(gameName || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'module';
    return `${uid}_${slug}`;
}

const ratingSeen = new Set();      // doc ids this page has already written (or tried to)
const ratingChain = new Map();     // doc id -> the promise of its last write

async function writeWithAck(ref, data, source) {
    let timer = null;
    try {
        const write = setDoc(ref, data, { merge: true });
        const late = new Promise((resolve) => { timer = setTimeout(() => resolve('late'), RATING_ACK_MS); });
        if (await Promise.race([write, late]) === 'late') {
            reportRatingFailure('unconfirmed', source);
            await write;   // it can still land; nothing more to report if it does
        }
    } finally {
        if (timer) clearTimeout(timer);
    }
}

// THE RATING RULE (AA-119, 2026-12-18). A rating is a whole number from 1 to 5. Anything else
// (0, a fraction, 6, a string, null) is NOT a rating and is never stored as one. A call without one
// saves nothing and returns false. The rollup applies the same rule to rows already stored (functions/rollups.js, isRating) and Data health counts the rest.
function isRating(n) { return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5; }

// WHY, IN FIXED CHOICES (/js/opina.js, 2026-12-29). A rating may also say what was best (5 stars) or what got in the way
// (1 to 4): `kind` 'best' or 'fix', and `why`, up to two ids from that kind's list. Never typed. Rule #8 holds the lists.
// A box that doesn't ask sends neither, and its rows are as they were.
const reasons = ({ kind, why }) => (kind ? { kind, why: (Array.isArray(why) ? why : []).slice(0, 2) } : {});

async function submitCourseFeedback({ gameName, rating, source, kind, why }) {
    // Nothing to save. Not a lost save (no `error` event): the UI sent no star.
    if (!isRating(rating)) { console.warn('[AuthCore] not saved: no rating (1 to 5)'); return false; }
    let user = auth.currentUser;
    if (!user) {
        try { user = await anonymousSessionOnly(); } catch (e) { user = null; }
    }
    if (!user) { reportRatingFailure('no_session', source); return false; }
    // AA-192: activity tracking is off (or can't be told): not saved, and not a failure to report.
    if (!(await activityAllowed(user))) { console.info('[AuthCore] rating not saved: activity tracking is off'); return false; }
    const id = feedbackDocId(user.uid, gameName);
    const ref = doc(db, 'artifacts', appId, 'course_feedback', id);
    const first = !ratingSeen.has(id);
    ratingSeen.add(id);
    const run = async () => {
        try {
            if (first) {
                try {
                    await writeWithAck(ref, buildFeedbackRow(user, { gameName, rating, source, kind, why }), source);
                    return true;
                } catch (e) {
                    // Rated on an earlier visit: the full row is an update the rules refuse.
                    if (!e || e.code !== 'permission-denied') throw e;
                }
            }
            await writeWithAck(ref, buildFeedbackUpdate(user, { gameName, rating, source, kind, why }), source);
            return true;
        } catch (e) {
            reportRatingFailure((e && e.code) || 'write_failed', source, e);
            return false;
        }
    };
    const prev = ratingChain.get(id) || Promise.resolve();
    const next = prev.then(run, run);
    ratingChain.set(id, next);
    return next;
}

function buildFeedbackRow(user, { gameName, rating, source, kind, why }) {
    return {
        uid: user.uid,
        name: user.displayName || 'Anonymous',
        gameName,
        rating,
        feedback: '',   // always empty (AA-193); the field stays so every row has one shape
        // Where the rating was collected. Every row today is 'lesson' — the end-of-GoodBlock
        // star panel — but Comms will eventually be able to ask for a rating too, and once
        // two sources write here a row with no source is indistinguishable from a lesson
        // rating that predates the second one. Defaulted here rather than passed by each of
        // the seven GoodBlocks so there is one place to change and no call site can forget.
        source: source || 'lesson',
        ...reasons({ kind, why }),
        timestamp: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
}
// What an update may change (firestore.rules #8): rating, source, kind, why, updatedAt. uid and
// gameName go along unchanged so the merged document still passes the uid check.
function buildFeedbackUpdate(user, { gameName, rating, source, kind, why }) {
    return { uid: user.uid, gameName, rating, source: source || 'lesson', ...reasons({ kind, why }), updatedAt: serverTimestamp() };
}

// A THUMB ON ONE ACTIVITY (/js/opina.js, 2026-12-29). v is 1 (up) or 0 (down). One document per student per unit,
// course_feedback/{uid}_{unit}-thumbs { uid, unit, thumbs: { item: 0 | 1 }, timestamp, updatedAt }: beside the ratings, so it is
// admin-only, goes with the student or the class, and is cleaned up at 2 years, as they are. It has no `rating` and no
// `gameName`, so nothing that counts ratings counts it. The rules take only a known item, and never change one already saved.
// Same promises as a rating: never while activity tracking is off, never throws, and a lost save is reported by its code only.
async function saveThumb({ unit, item, v }) {
    if (!unit || !item || (v !== 0 && v !== 1)) return false;
    let user = auth.currentUser;
    if (!user) { try { user = await anonymousSessionOnly(); } catch (e) { user = null; } }
    if (!user) { reportRatingFailure('no_session', 'thumb'); return false; }
    if (!(await activityAllowed(user))) return false;
    const id = `${user.uid}_${unit}-thumbs`;
    const ref = doc(db, 'artifacts', appId, 'course_feedback', id);
    const row = { uid: user.uid, unit, thumbs: { [item]: v }, updatedAt: serverTimestamp() };
    const run = async () => {
        try {
            // The first thumb makes the document. If it is already there (another visit), the rules refuse a new
            // timestamp, and it goes again without one.
            if (!ratingSeen.has(id)) {
                try { await writeWithAck(ref, { ...row, timestamp: serverTimestamp() }, 'thumb'); ratingSeen.add(id); return true; }
                catch (e) { if (!e || e.code !== 'permission-denied') throw e; }
            }
            await writeWithAck(ref, row, 'thumb');
            ratingSeen.add(id);
            return true;
        } catch (e) { reportRatingFailure((e && e.code) || 'write_failed', 'thumb', e); return false; }
    };
    const next = (ratingChain.get(id) || Promise.resolve()).then(run, run);
    ratingChain.set(id, next);
    return next;
}

// SAVE ON TAP (RT3). The rating UIs call this on every star tap: it waits RATING_DEBOUNCE_MS
// for the next tap, so a quick 4 → 5 is one write of 5, then saves. `delayMs: 0`
// saves now. Every call for one module shares the pending save, and each caller's
// promise resolves with its result. Leaving the page (pagehide, or the tab going hidden)
// sends whatever is pending at once, so the final tap is never lost.
const RATING_DEBOUNCE_MS = 600;
const ratingPending = new Map();   // gameName -> { args, timer, waiters }
function saveCourseRating(args, { delayMs = RATING_DEBOUNCE_MS } = {}) {
    const key = String(args.gameName || '');
    const p = ratingPending.get(key) || { args: {}, timer: null, waiters: [] };
    // The newest tap wins.
    // A value that is not a rating (AA-119: a 0 from "no star picked") never replaces a real tap.
    p.args = { ...p.args, ...Object.fromEntries(Object.entries(args).filter(([k, v]) => v !== undefined && (k !== 'rating' || isRating(v)))) };
    ratingPending.set(key, p);
    const done = new Promise((resolve) => p.waiters.push(resolve));
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(() => flushCourseRating(key), Math.max(0, delayMs));
    return done;
}
function flushCourseRating(key) {
    const p = ratingPending.get(key);
    if (!p) return;
    ratingPending.delete(key);
    if (p.timer) clearTimeout(p.timer);
    submitCourseFeedback(p.args).then((ok) => p.waiters.forEach((w) => w(ok)));
}
function flushCourseRatings() { [...ratingPending.keys()].forEach(flushCourseRating); }
window.addEventListener('pagehide', flushCourseRatings);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushCourseRatings(); });

// --- TOPIC SELECTIONS: what a student said they want to get better at ---------------
// NOT CALLED. Retired 2026-12-09 (AA-79): nothing read it. Comms no longer records the
// topic a student picks. Existing documents are still deleted on request
// (functions/admin-users.js) and at 2 years (upkeep.js); keep that handling until the
// last one has aged out.
//
// Flat and top-level, exactly like course_feedback above and for the same reasons.
//
// Deliberately NOT student-readable (see firestore.rules): a student picking "money"
// three times in a week is a behavioural record about a child, and nothing in the
// product needs to read it back to them. Create-for-self, admin-read, same as feedback.
async function recordTopicSelection({ category, moduleId, moduleName }) {
    const user = auth.currentUser;
    if (!user || !category) return;
    await addDoc(collection(db, 'artifacts', appId, 'topic_selections'), {
        uid: user.uid,
        category,
        moduleId: moduleId || null,
        moduleName: moduleName || null,
        source: 'comms',
        timestamp: serverTimestamp(),
    });
}

// --- COMMS: the student's own copy of a note they sent -----------------------------
// Lives under the student's own profile subtree, which rule 2b already makes
// owner-read/owner-write, so it needs no firestore.rules change.
//
// Why a separate receipt at all, when the note itself is already written to
// artifacts/{appId}/messages: that collection is admin-read ONLY. A student cannot read
// back a single thing they sent. Without a copy they can read, Comms has no way to show
// an acknowledgement item, because it cannot see that the note exists.
//
// An acknowledgement confirms the note REACHED HQ, which is true at the moment of writing
// and is what the copy says. There is no "a person has read this" state: until 2026-12-09
// (AA-79) a readAt field was written null and never set or read, so it was dropped.
// A real read receipt needs an admin write into the student's subtree, and rule 2b grants
// admins read and delete but not write: that is a rules change. Older receipts may still
// carry readAt: null; nothing reads it.
function commsReceiptsRef(uid) {
    return collection(db, 'artifacts', appId, 'users', uid, 'comms_receipts');
}

async function recordCommsReceipt({ text, source }) {
    const user = auth.currentUser;
    if (!user || !text) return;
    try {
        await addDoc(commsReceiptsRef(user.uid), {
            excerpt: String(text).slice(0, 140),
            source: source || 'Unknown portal',
            sentAt: serverTimestamp(),
        });
    } catch (e) {
        console.error('[AuthCore] recordCommsReceipt failed', e);
    }
}

async function loadCommsReceipts() {
    const user = auth.currentUser;
    if (!user) return [];
    try {
        const snap = await getDocs(commsReceiptsRef(user.uid));
        const rows = [];
        snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
        // Sorted client-side rather than with orderBy() so this needs no composite index
        // and no extra import; a student's own receipt count is small by construction.
        rows.sort((a, b) => (msOf(b.sentAt) - msOf(a.sentAt)));
        return rows;
    } catch (e) {
        console.error('[AuthCore] loadCommsReceipts failed', e);
        return [];
    }
}

// serverTimestamp() resolves to a Firestore Timestamp on read, but is null for the
// moment between a local write and the server round trip. Treat that as "just now".
function msOf(ts) {
    if (!ts) return Date.now();
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
    return Date.now();
}

function commsStateRef(uid) {
    return doc(db, 'artifacts', appId, 'users', uid, 'comms_state', 'state');
}

async function loadCommsRead() {
    const user = auth.currentUser;
    if (!user) return null;
    try {
        const snap = await getDoc(commsStateRef(user.uid));
        const data = snap.exists() ? snap.data() : {};
        return Array.isArray(data.readIds) ? data.readIds : [];
    } catch (e) {
        console.error('[AuthCore] loadCommsRead failed', e);
        return null;
    }
}

async function saveCommsRead(readIds) {
    const user = auth.currentUser;
    if (!user) return;
    try {
        await setDoc(commsStateRef(user.uid), {
            readIds: Array.isArray(readIds) ? readIds.slice(-200) : [],
            lastUpdated: serverTimestamp(),
        }, { merge: true });
    } catch (e) {
        console.error('[AuthCore] saveCommsRead failed', e);
    }
}

// --- MODULE PROGRESS: one canonical doc per student per module, so a returning
// visit (new tab, next day) can restore real progress instead of starting cold.
// Deliberately NOT per-session — the existing game_scores/{sessionId} docs are a
// fresh doc every page load, which is fine as a visit log but useless as "what
// has this student actually finished," since it never accumulates across visits.
// This is the same flat/canonical pattern already used for messages and
// course_feedback, for the same reason: one doc to read, no per-module rule or
// query gymnastics as more modules get this treatment.
async function saveModuleProgress(moduleSlug, progress) {
    const user = auth.currentUser;
    if (!user) return;
    try {
        await setDoc(moduleProgressRef(user.uid, moduleSlug), {
            ...progress,
            lastUpdated: serverTimestamp(),
        }, { merge: true });
    } catch (e) {
        console.error('[AuthCore] saveModuleProgress failed', e);
    }
}

async function loadModuleProgress(moduleSlug) {
    const user = auth.currentUser;
    if (!user) return null;
    try {
        const snap = await getDoc(moduleProgressRef(user.uid, moduleSlug));
        return snap.exists() ? snap.data() : null;
    } catch (e) {
        console.error('[AuthCore] loadModuleProgress failed', e);
        return null;
    }
}

// Sign-out that also clears the routing flag and the local guest name, so the next
// visitor on this browser starts genuinely fresh instead of inheriting the last one's

window.AuthCore = {
    auth, db, appId,
    startSession, anonymousSessionOnly, waitForAuthReady, markEngaged, writeStudentProfile, accountChange, linkGoogle, isGeneratedNickname,
    whenEngaged: () => engaged,
    teacherGoogleSignIn, teacherEmailSignIn, teacherPasswordReset, getAccount, MIN_PASSWORD,
    emailToConfirm, sendTeacherConfirmEmail, recheckTeacherEmail,
    markSignedIn, markAccount, clearSignedIn,
    hasAcceptedTeacherConsent, recordTeacherConsent, setProductUpdates, setWeeklyReport, setHelpNotes,
    sendMessage, sendVisitorMessage, canMessageTeam, submitCourseFeedback, saveCourseRating, saveThumb, isRating, flushCourseRatings, feedbackDocId, recordTopicSelection,
    recordCommsReceipt, loadCommsReceipts, loadCommsRead, saveCommsRead,
    saveModuleProgress, loadModuleProgress, recordContinuityEntry,
    activityAllowed, saveAttempt, setSkillGoal, clearDeviceOff,
    onAuthStateChanged, signOut,
};
