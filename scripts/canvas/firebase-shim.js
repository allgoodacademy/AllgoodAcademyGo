// The canvas build's in-memory Firebase (BI1, AA-121, 2026-12-19). scripts/build-insider-canvas.mjs
// bundles Insider with every `https://www.gstatic.com/firebasejs/<v>/firebase-*.js` import pointed
// here, so docs/canvas/insider-canvas.html runs the real Insider code with no network at all.
// It has the same named exports Insider uses (app, auth, firestore, functions, and the emulator
// hooks dev-emulator.js imports), over the documents the build put in window.__CANVAS.docs: the
// made-up seed plus everything the real rollup wrote from it. Signs in as the owner at once.
// Writes and callables succeed in memory and show a small "canvas: not saved" note.
const C = (typeof window !== 'undefined' && window.__CANVAS) || { docs: [], callables: {}, owner: 'owner@example.com' };

export class Timestamp {
    constructor(seconds, nanoseconds = 0) { this.seconds = seconds; this.nanoseconds = nanoseconds; }
    static fromMillis(ms) { return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6); }
    static fromDate(d) { return Timestamp.fromMillis(d.getTime()); }
    static now() { return Timestamp.fromMillis(Date.now()); }
    toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); }
    toDate() { return new Date(this.toMillis()); }
}
const SERVER_TS = { __canvasServerTs: true };
export const serverTimestamp = () => SERVER_TS;

const isTs = (v) => v && typeof v === 'object' && typeof v.__ts === 'number' && Object.keys(v).length === 1;
function thaw(v) {
    if (isTs(v)) return Timestamp.fromMillis(v.__ts);
    if (Array.isArray(v)) return v.map(thaw);
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = thaw(v[k]); return o; }
    return v;
}
function freeze(v) {
    if (v === SERVER_TS) return { __ts: Date.now() };
    if (v instanceof Timestamp) return { __ts: v.toMillis() };
    if (Array.isArray(v)) return v.map(freeze);
    if (v && typeof v === 'object') { const o = {}; for (const k in v) if (v[k] !== undefined) o[k] = freeze(v[k]); return o; }
    return v;
}
const DOCS = new Map((C.docs || []).map(({ path, data }) => [path, data]));

// "canvas: not saved": one small note, bottom left, for any write or callable.
let noteTimer = null;
function note(what) {
    if (typeof document === 'undefined') return;
    let el = document.getElementById('canvas-note');
    if (!el) {
        el = document.createElement('div');
        el.id = 'canvas-note'; el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:90;background:#1e293b;color:#fff;font:600 13px/1.3 system-ui,sans-serif;padding:8px 12px;border-radius:8px;max-width:320px';
        document.body.appendChild(el);
    }
    el.textContent = `canvas: not saved (${what}). This is sample data in memory.`;
    el.hidden = false;
    clearTimeout(noteTimer); noteTimer = setTimeout(() => { el.hidden = true; }, 4000);
}

// ---- app ----
export const initializeApp = (config) => ({ name: '[canvas]', options: config });
export const getApp = () => ({ name: '[canvas]' });

// ---- auth: the owner, signed in ----
const USER = { uid: 'canvas_owner', email: C.owner, displayName: 'Owner (canvas)', isAnonymous: false, providerData: [{ providerId: 'google.com' }], getIdToken: async () => 'canvas' };
const AUTH = { currentUser: USER, app: null };
export const getAuth = () => AUTH;
export function onAuthStateChanged(auth, cb) { setTimeout(() => cb(auth.currentUser), 0); return () => {}; }
export async function signOut() { note('sign out'); }
export class GoogleAuthProvider { setCustomParameters() {} }
export async function signInWithPopup() { return { user: USER }; }
export async function signInWithEmailAndPassword() { return { user: USER }; }
export async function signInWithCredential() { return { user: USER }; }
export function connectAuthEmulator() {}

// ---- firestore ----
const DB = { type: 'canvas-firestore' };
export const getFirestore = () => DB;
export const initializeFirestore = () => DB;
export function connectFirestoreEmulator() {}
const join = (parts) => parts.flatMap((p) => String(p).split('/')).filter(Boolean).join('/');
function docRefOf(path) {
    const s = path.split('/');
    return { type: 'document', id: s[s.length - 1], path, get parent() { return colRefOf(s.slice(0, -1).join('/')); } };
}
function colRefOf(path) {
    const s = path.split('/');
    return { type: 'collection', id: s[s.length - 1], path, get parent() { return s.length > 1 ? docRefOf(s.slice(0, -1).join('/')) : null; } };
}
export const doc = (db, ...parts) => docRefOf(join(parts));
export const collection = (db, ...parts) => colRefOf(join(parts));
export const collectionGroup = (db, id) => ({ type: 'group', id });
export const where = (field, op, value) => ({ kind: 'where', field, op, value });
export const orderBy = (field, dir = 'asc') => ({ kind: 'orderBy', field, dir });
export const limit = (n) => ({ kind: 'limit', n });
export const query = (ref, ...cs) => ({ ...ref, constraints: [...(ref.constraints || []), ...cs] });
const cmpVal = (v) => (v instanceof Timestamp ? v.toMillis() : isTs(v) ? v.__ts : v);
function matches(data, w) {
    const a = cmpVal(data[w.field]), b = cmpVal(w.value);
    switch (w.op) {
        case '==': return a === b;
        case '!=': return a !== b && a !== undefined;
        case '>=': return a != null && a >= b;
        case '>': return a != null && a > b;
        case '<=': return a != null && a <= b;
        case '<': return a != null && a < b;
        case 'in': return Array.isArray(w.value) && w.value.map(cmpVal).includes(a);
        case 'array-contains': return Array.isArray(data[w.field]) && data[w.field].includes(w.value);
        default: throw new Error(`canvas firestore: where op ${w.op} is not in the shim`);
    }
}
function snapOf(path) {
    const has = DOCS.has(path), ref = docRefOf(path);
    return { id: ref.id, ref, exists: () => has, data: () => (has ? thaw(DOCS.get(path)) : undefined), get: (f) => (has ? thaw(DOCS.get(path))[f] : undefined) };
}
export async function getDoc(ref) { return snapOf(ref.path); }
export async function getDocs(q) {
    const depth = q.type === 'collection' ? q.path.split('/').length + 1 : 0;
    let paths = [...DOCS.keys()].filter((p) => {
        const s = p.split('/');
        return q.type === 'group' ? s.length >= 2 && s[s.length - 2] === q.id : s.length === depth && p.startsWith(q.path + '/');
    });
    const cs = q.constraints || [];
    cs.filter((c) => c.kind === 'where').forEach((w) => { paths = paths.filter((p) => matches(DOCS.get(p), w)); });
    cs.filter((c) => c.kind === 'orderBy').reverse().forEach((o) => {
        // Like Firestore, ordering by a field leaves out documents that do not have it.
        paths = paths.filter((p) => DOCS.get(p)[o.field] !== undefined)
            .sort((x, y) => { const a = cmpVal(DOCS.get(x)[o.field]), b = cmpVal(DOCS.get(y)[o.field]); return (a < b ? -1 : a > b ? 1 : 0) * (o.dir === 'desc' ? -1 : 1); });
    });
    const lim = cs.filter((c) => c.kind === 'limit').pop();
    if (lim) paths = paths.slice(0, lim.n);
    const docs = paths.map(snapOf);
    return { docs, size: docs.length, empty: !docs.length, forEach: (f) => docs.forEach(f) };
}
function write(path, data, merge) { DOCS.set(path, merge && DOCS.has(path) ? { ...DOCS.get(path), ...freeze(data) } : freeze(data)); }
export async function setDoc(ref, data, opts = {}) { write(ref.path, data, !!opts.merge); note('a save'); }
export async function updateDoc(ref, data) { write(ref.path, data, true); note('a save'); }
export async function deleteDoc(ref) { DOCS.delete(ref.path); note('a delete'); }
export function writeBatch() {
    const ops = [];
    return {
        set(ref, data, opts = {}) { ops.push(() => write(ref.path, data, !!opts.merge)); return this; },
        update(ref, data) { ops.push(() => write(ref.path, data, true)); return this; },
        delete(ref) { ops.push(() => DOCS.delete(ref.path)); return this; },
        async commit() { ops.forEach((f) => f()); note(`${ops.length} saves`); },
    };
}

// ---- functions: every callable answers in memory ----
export const getFunctions = () => ({ type: 'canvas-functions' });
export function connectFunctionsEmulator() {}
export function httpsCallable(fns, name) {
    return async (data) => {
        const canned = (C.callables || {})[name];
        if (name !== 'adminNewUsers') note(name);
        return { data: canned !== undefined ? canned : { ok: true, canvas: true, name } };
    };
}
