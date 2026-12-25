// DEMO ONLY (AA-133): an in-browser stand-in for firebase-auth.js. Nobody really signs in:
// the signed-in user lives in localStorage aa_mockup_user_v1 ('out' = signed out) and the
// demo's accounts in aa_mockup_accounts_v1. Starting a persona (mock/boot.js) sets both.
//
// Default accounts: Ms. Rivera (mk_teacher, Google), Mr. Bell (mk_bell, email + password),
// Ms. Okafor (mk_okafor, Google), Mr. Diaz (mk_diaz, email + password) and Jada B. (mk_s09),
// whose sign-in is her save code exactly as /js/student-save.js builds it. "Continue with
// Google" with no Google account of the persona's own signs a teacher up as Ms. Carter
// (isNewUser) and a student as Robin G.
const USER_KEY = 'aa_mockup_user_v1';
const ACCOUNTS_KEY = 'aa_mockup_accounts_v1';
const GOOGLE_KEY = 'aa_mockup_google';   // the persona's own Google address, if any
const DEMO_PASSWORD = 'demo-password-1';
const JADA_CODE = 'ACORN-BADGER-BEACON-4821';

async function saveEmail(code) {
    const bytes = new TextEncoder().encode(`allgood-save-v1:${code}`);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return `s${[...digest].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40)}@save.allgoodacademy.com`;
}
const JADA_EMAIL = await saveEmail(JADA_CODE);
const DEFAULT_ACCOUNTS = [
    { uid: 'mk_teacher', email: 'ms.rivera@example.com', displayName: 'Ms. Rivera', provider: 'google.com' },
    { uid: 'mk_bell', email: 'mr.bell@example.com', displayName: 'Mr. Bell', provider: 'password', password: DEMO_PASSWORD },
    { uid: 'mk_okafor', email: 'ms.okafor@example.com', displayName: 'Ms. Okafor', provider: 'google.com' },
    { uid: 'mk_diaz', email: 'mr.diaz@example.com', displayName: 'Mr. Diaz', provider: 'password', password: DEMO_PASSWORD },
    { uid: 'mk_s09', email: JADA_EMAIL, displayName: 'Jada B.', provider: 'password', password: JADA_CODE },
];

const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* blocked */ } };
function accounts() { try { return JSON.parse(get(ACCOUNTS_KEY)) || DEFAULT_ACCOUNTS.slice(); } catch (e) { return DEFAULT_ACCOUNTS.slice(); } }
function saveAccounts(list) { put(ACCOUNTS_KEY, JSON.stringify(list)); }
const byEmail = (email) => accounts().find((a) => String(a.email).toLowerCase() === String(email || '').toLowerCase()) || null;
const fail = (code, msg) => Object.assign(new Error(msg || `Firebase: Error (${code}).`), { code });
const newUid = () => 'mk_u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

class DemoUser {
    constructor(d) {
        this.uid = d.uid; this.email = d.email || null; this.displayName = d.displayName || null;
        this.isAnonymous = !!d.isAnonymous; this.provider = d.provider || null;
        this.photoURL = null; this.emailVerified = !this.isAnonymous && d.emailVerified !== false;
        this.metadata = { creationTime: new Date().toUTCString(), lastSignInTime: new Date().toUTCString() };
    }
    get providerData() { return this.isAnonymous || !this.provider ? [] : [{ providerId: this.provider, uid: this.email, email: this.email, displayName: this.displayName }]; }
    get providerId() { return 'firebase'; }
    async getIdToken() { return 'demo-id-token'; }
    async getIdTokenResult() { return { token: 'demo-id-token', claims: {}, signInProvider: this.isAnonymous ? 'anonymous' : this.provider }; }
    async reload() {}
    toJSON() { return { uid: this.uid, email: this.email, displayName: this.displayName, isAnonymous: this.isAnonymous, provider: this.provider, emailVerified: this.emailVerified }; }
}
function readUser() {
    const raw = get(USER_KEY);
    if (!raw || raw === 'out') return null;
    try { return new DemoUser(JSON.parse(raw)); } catch (e) { return null; }
}

const listeners = new Set();
const AUTH = { name: '[DEFAULT]', currentUser: readUser(), languageCode: null, settings: {}, config: {}, useDeviceLanguage() {}, async authStateReady() {}, onAuthStateChanged: (cb) => onAuthStateChanged(AUTH, cb), signOut: () => signOut(AUTH) };
function setUser(u) {
    AUTH.currentUser = u ? (u instanceof DemoUser ? u : new DemoUser(u)) : null;
    put(USER_KEY, AUTH.currentUser ? JSON.stringify(AUTH.currentUser.toJSON()) : 'out');
    for (const l of [...listeners]) setTimeout(() => l(AUTH.currentUser), 0);
    return AUTH.currentUser;
}
const result = (user, providerId, isNew, op = 'signIn') => ({ user, providerId, operationType: op, _isNew: !!isNew });

export function getAuth() { return AUTH; }
export function initializeAuth() { return AUTH; }
export function connectAuthEmulator() {}
export function onAuthStateChanged(auth, next) {
    const cb = typeof next === 'function' ? next : next && next.next;
    listeners.add(cb); setTimeout(() => cb(AUTH.currentUser), 0);
    return () => listeners.delete(cb);
}
export const onIdTokenChanged = onAuthStateChanged;
export function beforeAuthStateChanged() { return () => {}; }
export async function signInAnonymously() {
    const user = setUser({ uid: 'mk_anon_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), isAnonymous: true });
    return result(user, null, true);
}
export async function signInWithEmailAndPassword(auth, email, password) {
    const a = byEmail(email);
    if (!a || a.provider !== 'password' || a.password !== password) throw fail('auth/invalid-credential');
    return result(setUser(a), 'password', false);
}
export async function createUserWithEmailAndPassword(auth, email, password) {
    if (byEmail(email)) throw fail('auth/email-already-in-use');
    if (String(password || '').length < 6) throw fail('auth/weak-password');
    const a = { uid: newUid(), email, displayName: null, provider: 'password', password, emailVerified: false };
    saveAccounts([...accounts(), a]);
    return result(setUser(a), 'password', true);
}
export async function sendPasswordResetEmail() {}
export async function sendEmailVerification() {}   // nothing is sent: a new demo account keeps its reminder
export async function fetchSignInMethodsForEmail(auth, email) { const a = byEmail(email); return a ? [a.provider] : []; }
export async function setPersistence() {}
export const browserLocalPersistence = { type: 'LOCAL' }, browserSessionPersistence = { type: 'SESSION' }, inMemoryPersistence = { type: 'NONE' }, indexedDBLocalPersistence = { type: 'LOCAL' };
export const browserPopupRedirectResolver = {};

// ---- Google ----
export class GoogleAuthProvider {
    constructor() { this.providerId = 'google.com'; }
    addScope() { return this; }
    setCustomParameters() { return this; }
    static credential(idToken) { return { providerId: 'google.com', signInMethod: 'google.com', idToken }; }
    static credentialFromError(e) { return (e && e._cred) || null; }
    static credentialFromResult() { return { providerId: 'google.com' }; }
}
GoogleAuthProvider.PROVIDER_ID = 'google.com';
// Who "Continue with Google" picks: the persona's own Google account, else a new teacher
// (Ms. Carter) or a new student (Robin G.).
function googlePick() {
    const own = get(GOOGLE_KEY);
    if (own) return { email: own };
    const student = get('ag_role') === 'student';
    return student ? { email: 'robin.g@example.com', displayName: 'Robin G.' } : { email: 'ms.carter@example.com', displayName: 'Ms. Carter', uid: 'mk_carter' };
}
function googleCredential() { return { providerId: 'google.com', signInMethod: 'google.com', _pick: googlePick() }; }
function signInGoogle(pick) {
    const a = byEmail(pick.email);
    if (a) return result(setUser(a), 'google.com', false);
    const n = { uid: pick.uid || newUid(), email: pick.email, displayName: pick.displayName || null, provider: 'google.com' };
    saveAccounts([...accounts(), n]);
    return result(setUser(n), 'google.com', true);
}
export async function signInWithPopup() { return signInGoogle(googlePick()); }
export async function signInWithRedirect() { signInGoogle(googlePick()); location.reload(); }
export async function getRedirectResult() { return null; }

// ---- email + password credentials ----
export class EmailAuthProvider {
    constructor() { this.providerId = 'password'; }
    static credential(email, password) { return { providerId: 'password', signInMethod: 'password', email, password }; }
}
EmailAuthProvider.PROVIDER_ID = 'password';

export async function signInWithCredential(auth, cred) {
    if (cred && cred.providerId === 'password') return signInWithEmailAndPassword(auth, cred.email, cred.password);
    return signInGoogle((cred && cred._pick) || googlePick());
}
// Links a sign-in onto the user as it is (same uid, same progress), as Firebase does.
function link(user, cred) {
    const isGoogle = cred.providerId === 'google.com';
    const email = isGoogle ? cred._pick.email : cred.email;
    if (byEmail(email)) throw Object.assign(fail(isGoogle ? 'auth/credential-already-in-use' : 'auth/email-already-in-use'), { _cred: cred });
    const a = { uid: user.uid, email, displayName: user.displayName || (isGoogle ? cred._pick.displayName : null) || null, provider: cred.providerId, ...(isGoogle ? {} : { password: cred.password, emailVerified: false }) };
    saveAccounts([...accounts(), a]);
    return result(setUser(a), cred.providerId, true, 'link');
}
export async function linkWithCredential(user, cred) { return link(user, cred); }
export async function linkWithPopup(user) { return link(user, googleCredential()); }
export async function reauthenticateWithCredential(user) { return result(user, null, false, 'reauthenticate'); }
export async function reauthenticateWithPopup(user) { return result(user, 'google.com', false, 'reauthenticate'); }
export function getAdditionalUserInfo(r) { return { isNewUser: !!(r && r._isNew), providerId: r && r.providerId, profile: {} }; }

export async function updateProfile(user, profile) {
    const u = AUTH.currentUser && user && AUTH.currentUser.uid === user.uid ? AUTH.currentUser : user;
    if (profile && 'displayName' in profile) u.displayName = profile.displayName;
    if (user) user.displayName = u.displayName;
    saveAccounts(accounts().map((a) => (a.uid === u.uid ? { ...a, displayName: u.displayName } : a)));
    if (AUTH.currentUser && AUTH.currentUser.uid === u.uid) put(USER_KEY, JSON.stringify(AUTH.currentUser.toJSON()));
}
export async function updateCurrentUser(auth, user) { setUser(user ? new DemoUser(user.toJSON ? user.toJSON() : user) : null); }
export async function signOut() { setUser(null); }
export async function deleteUser() { setUser(null); }
