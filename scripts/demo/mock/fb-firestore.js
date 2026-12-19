// DEMO ONLY (AA-133): an in-memory, browser-persisted stand-in for firebase-firestore.js, so
// the real Allgood Academy pages run under /demo/ on sample data with no network at all.
// The store lives in this browser's localStorage (aa_mockup_db_v1); the first load copies it
// from ./seed.json, whose times are stored relative to "now" ({ __rel: ms }) so "this week"
// stays this week whenever the demo is opened. Starting or resetting a persona clears it.
// It implements what the site imports (scripts/build-demo.mjs checks the list on every build).
const KEY = 'aa_mockup_db_v1';
const listeners = new Set();
let store = null;

export class Timestamp {
    constructor(seconds, nanoseconds = 0) { this.seconds = seconds; this.nanoseconds = nanoseconds; }
    static fromMillis(ms) { return new Timestamp(Math.floor(ms / 1000), (ms % 1000) * 1e6); }
    static fromDate(d) { return Timestamp.fromMillis(d.getTime()); }
    static now() { return Timestamp.fromMillis(Date.now()); }
    toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); }
    toDate() { return new Date(this.toMillis()); }
    valueOf() { return String(this.toMillis()).padStart(16, '0'); }
    isEqual(o) { return !!o && typeof o.toMillis === 'function' && o.toMillis() === this.toMillis(); }
    toJSON() { return { seconds: this.seconds, nanoseconds: this.nanoseconds }; }
}
const SERVER_TS = { __mock: 'serverTimestamp' };
const DELETE = { __mock: 'deleteField' };
export const serverTimestamp = () => SERVER_TS;
export const deleteField = () => DELETE;
export const increment = (n) => ({ __mock: 'increment', n });
export const arrayUnion = (...v) => ({ __mock: 'arrayUnion', v });
export const arrayRemove = (...v) => ({ __mock: 'arrayRemove', v });

function enc(v) {
    if (v instanceof Timestamp) return { __ts: v.toMillis() };
    if (v instanceof Date) return { __ts: v.getTime() };
    if (Array.isArray(v)) return v.map(enc);
    if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = enc(v[k]); return o; }
    return v;
}
function dec(v, now) {
    if (Array.isArray(v)) return v.map((x) => dec(x, now));
    if (v && typeof v === 'object') {
        const ks = Object.keys(v);
        if (ks.length === 1 && ks[0] === '__ts') return Timestamp.fromMillis(v.__ts);
        if (ks.length === 1 && ks[0] === '__rel') return Timestamp.fromMillis((now || Date.now()) + v.__rel);
        const o = {}; for (const k in v) o[k] = dec(v[k], now); return o;
    }
    return v;
}
function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), docs: [...store.entries()].map(([p, d]) => [p, enc(d)]) })); } catch (e) { /* full or blocked: this tab keeps its copy */ }
}

async function load() {
    if (store) return;
    try {
        const raw = localStorage.getItem(KEY);
        if (raw) { const j = JSON.parse(raw); store = new Map(j.docs.map(([p, d]) => [p, dec(d)])); return; }
    } catch (e) { /* fall through to the seed */ }
    store = new Map();
    try {
        const seed = await fetch(new URL('./seed.json', import.meta.url)).then((r) => r.json());
        const now = Date.now();
        for (const [p, d] of seed.docs) store.set(p, dec(d, now));
    } catch (e) { console.warn('[demo] no seed', e); }
    save();
}
await load();
// Another tab (Insider opens each persona in its own) changed the data: pick it up.
window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    try { const j = e.newValue ? JSON.parse(e.newValue) : { docs: [] }; store = new Map(j.docs.map(([p, d]) => [p, dec(d)])); for (const l of [...listeners]) l(); } catch (x) { /* ignore */ }
});

// ---- references ----
const norm = (segs) => segs.flatMap((s) => String(s).split('/')).filter(Boolean);
let autoN = 0;
const autoId = () => (Date.now().toString(36) + (autoN++).toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20);
const DB = { type: 'firestore', app: {}, toJSON: () => ({}) };
function docRef(path) {
    const p = path.split('/');
    return { type: 'document', path, id: p[p.length - 1], get parent() { return colRef(p.slice(0, -1).join('/')); }, firestore: DB, withConverter() { return this; } };
}
function colRef(path) {
    const p = path.split('/');
    return { type: 'collection', path, id: p[p.length - 1], get parent() { return p.length > 1 ? docRef(p.slice(0, -1).join('/')) : null; }, firestore: DB, withConverter() { return this; } };
}
export function getFirestore() { return DB; }
export function initializeFirestore() { return DB; }
export function connectFirestoreEmulator() {}
export function doc(base, ...segs) {
    if (base && base.type === 'collection') return docRef(segs.length ? norm([base.path, ...segs]).join('/') : base.path + '/' + autoId());
    if (base && base.type === 'document') return docRef(norm([base.path, ...segs]).join('/'));
    return docRef(norm(segs).join('/'));
}
export function collection(base, ...segs) {
    if (base && (base.type === 'document' || base.type === 'collection')) return colRef(norm([base.path, ...segs]).join('/'));
    return colRef(norm(segs).join('/'));
}
export function collectionGroup(db, id) { return { type: 'group', id, firestore: DB }; }
export function documentId() { return '__name__'; }

// ---- queries ----
export const where = (field, op, value) => ({ kind: 'where', field, op, value });
export const orderBy = (field, dir = 'asc') => ({ kind: 'orderBy', field, dir });
export const limit = (n) => ({ kind: 'limit', n });
export const limitToLast = (n) => ({ kind: 'limitToLast', n });
export const startAfter = () => ({ kind: 'noop' });
export const startAt = () => ({ kind: 'noop' });
export const endBefore = () => ({ kind: 'noop' });
export const endAt = () => ({ kind: 'noop' });
export function query(base, ...cs) { return { type: 'query', base: base.type === 'query' ? base.base : base, cs: [...(base.cs || []), ...cs] }; }
const getF = (d, f, path) => (f === '__name__' ? path : String(f).split('.').reduce((o, k) => (o == null ? undefined : o[k]), d));
const cmpV = (a) => (a && typeof a.toMillis === 'function' ? a.toMillis() : a && a.type === 'document' ? a.path : a);
function match(r, w) {
    const v = cmpV(getF(r.d, w.field, r.p)); const x = Array.isArray(w.value) ? w.value.map(cmpV) : cmpV(w.value);
    switch (w.op) {
        case '==': return v === x; case '!=': return v !== x && v !== undefined;
        case '<': return v < x; case '<=': return v <= x; case '>': return v > x; case '>=': return v >= x;
        case 'in': return x.includes(v); case 'not-in': return v !== undefined && !x.includes(v);
        case 'array-contains': return Array.isArray(v) && v.map(cmpV).includes(x);
        case 'array-contains-any': return Array.isArray(v) && v.map(cmpV).some((y) => x.includes(y));
        default: return true;
    }
}
function inCol(path, base) {
    const p = path.split('/');
    if (base.type === 'group') return p.length % 2 === 0 && p[p.length - 2] === base.id;
    return p.length === base.path.split('/').length + 1 && path.startsWith(base.path + '/');
}
function run(q) {
    const base = q.type === 'query' ? q.base : q; const cs = q.cs || [];
    let rows = [...store.entries()].filter(([p]) => inCol(p, base)).map(([p, d]) => ({ p, d }));
    for (const c of cs) if (c.kind === 'where') rows = rows.filter((r) => match(r, c));
    const sorts = cs.filter((c) => c.kind === 'orderBy');
    // Firestore leaves out documents without the orderBy field.
    for (const c of sorts) rows = rows.filter((r) => getF(r.d, c.field, r.p) !== undefined);
    if (sorts.length) rows.sort((a, b) => {
        for (const c of sorts) {
            const x = cmpV(getF(a.d, c.field, a.p)), y = cmpV(getF(b.d, c.field, b.p));
            const r = x < y ? -1 : x > y ? 1 : 0;
            if (r) return c.dir === 'desc' ? -r : r;
        }
        return a.p < b.p ? -1 : 1;
    });
    const l = cs.find((c) => c.kind === 'limit'); if (l) rows = rows.slice(0, l.n);
    const ll = cs.find((c) => c.kind === 'limitToLast'); if (ll) rows = rows.slice(-ll.n);
    return rows;
}
const clone = (d) => dec(enc(d));
function dsnap(path) {
    const d = store.get(path);
    return { id: path.split('/').pop(), ref: docRef(path), exists: () => d !== undefined, data: () => (d === undefined ? undefined : clone(d)), get: (f) => (d ? clone(getF(d, f, path)) : undefined), metadata: { hasPendingWrites: false, fromCache: false } };
}
function qsnap(q) {
    const docs = run(q).map((r) => dsnap(r.p));
    return { docs, size: docs.length, empty: !docs.length, forEach: (fn) => docs.forEach(fn), docChanges: () => docs.map((d, i) => ({ type: 'added', doc: d, newIndex: i, oldIndex: -1 })), metadata: { fromCache: false, hasPendingWrites: false }, query: q };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
export async function getDoc(ref) { await tick(); return dsnap(ref.path); }
export const getDocFromServer = getDoc, getDocFromCache = getDoc;
export async function getDocs(q) { await tick(); return qsnap(q); }
export const getDocsFromServer = getDocs, getDocsFromCache = getDocs;
export async function getCountFromServer(q) { await tick(); return { data: () => ({ count: run(q).length }) }; }
export const getAggregateFromServer = async (q) => { await tick(); return { data: () => ({ count: run(q).length }) }; };
export const count = () => ({ kind: 'count' });

// ---- writes ----
function special(val, old) {
    if (val === SERVER_TS) return { v: Timestamp.now() };
    if (val && val.__mock === 'increment') return { v: (typeof old === 'number' ? old : 0) + val.n };
    if (val && val.__mock === 'arrayUnion') { const a = Array.isArray(old) ? clone(old) : []; val.v.forEach((x) => { if (!a.some((y) => JSON.stringify(enc(y)) === JSON.stringify(enc(x)))) a.push(clone(x)); }); return { v: a }; }
    if (val && val.__mock === 'arrayRemove') { const out = Array.isArray(old) ? clone(old).filter((y) => !val.v.some((x) => JSON.stringify(enc(y)) === JSON.stringify(enc(x)))) : []; return { v: out }; }
    return null;
}
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Timestamp) && !(v instanceof Date) && !v.__mock && v.type !== 'document';
function resolveSpecials(v) {
    if (Array.isArray(v)) return v.map(resolveSpecials);
    if (plain(v)) { const o = {}; for (const k in v) { if (v[k] === DELETE) continue; const s = special(v[k], undefined); o[k] = s ? s.v : resolveSpecials(v[k]); } return o; }
    return v instanceof Date ? Timestamp.fromDate(v) : v && v.type === 'document' ? v : clone(v);
}
function apply(prev, data, merge) {
    const out = merge && prev ? clone(prev) : {};
    const put = (obj, key, val, old) => {
        if (val === DELETE) { delete obj[key]; return; }
        const s = special(val, old); if (s) { obj[key] = s.v; return; }
        if (merge && plain(val) && plain(old)) { const o = clone(old); for (const k in val) put(o, k, val[k], o[k]); obj[key] = o; return; }
        obj[key] = resolveSpecials(val);
    };
    for (const k in data) put(out, k, data[k], out[k]);
    return out;
}
function setPath(obj, dotted, val) {
    const ks = dotted.split('.'); let o = obj;
    for (let i = 0; i < ks.length - 1; i++) { o[ks[i]] = o[ks[i]] && typeof o[ks[i]] === 'object' ? o[ks[i]] : {}; o = o[ks[i]]; }
    const last = ks[ks.length - 1];
    if (val === DELETE) { delete o[last]; return; }
    const s = special(val, o[last]); o[last] = s ? s.v : resolveSpecials(val);
}
function notify() { save(); for (const l of [...listeners]) l(); }
function _set(ref, data, opts) { store.set(ref.path, apply(store.get(ref.path), data, opts && (opts.merge || opts.mergeFields))); }
function _update(ref, data, ...more) {
    const cur = store.get(ref.path);
    if (!cur) { const e = new Error('No document to update: ' + ref.path); e.code = 'not-found'; throw e; }
    if (typeof data === 'string') { const pairs = [data, ...more], o = {}; for (let i = 0; i + 1 < pairs.length; i += 2) o[pairs[i]] = pairs[i + 1]; data = o; }
    const o = clone(cur); for (const k in data) setPath(o, k, data[k]); store.set(ref.path, o);
}
function _delete(ref) { store.delete(ref.path); }
export async function setDoc(ref, data, opts) { _set(ref, data, opts); notify(); await tick(); }
export async function updateDoc(ref, data, ...more) { _update(ref, data, ...more); notify(); await tick(); }
export async function deleteDoc(ref) { _delete(ref); notify(); await tick(); }
export async function addDoc(col, data) { const r = doc(col); _set(r, data); notify(); await tick(); return r; }
export function writeBatch() {
    const ops = [];
    const b = {
        set: (r, d, o) => (ops.push(() => _set(r, d, o)), b),
        update: (r, d) => (ops.push(() => _update(r, d)), b),
        delete: (r) => (ops.push(() => _delete(r)), b),
        commit: async () => { ops.forEach((f) => f()); notify(); await tick(); },
    };
    return b;
}
export async function runTransaction(db, fn) {
    const t = { get: async (r) => dsnap(r.path), set: (r, d, o) => (_set(r, d, o), t), update: (r, d) => (_update(r, d), t), delete: (r) => (_delete(r), t) };
    const out = await fn(t); notify(); return out;
}
export function onSnapshot(target, ...args) {
    if (args[0] && typeof args[0] === 'object' && !('next' in args[0]) && !('error' in args[0])) args.shift();
    let next = args[0], err = args[1];
    if (next && typeof next === 'object') { err = next.error; next = next.next; }
    const fire = () => { try { next(target.type === 'document' ? dsnap(target.path) : qsnap(target)); } catch (e) { console.error(e); if (err) err(e); } };
    listeners.add(fire); setTimeout(fire, 0);
    return () => listeners.delete(fire);
}
export function enableIndexedDbPersistence() { return Promise.resolve(); }
export function enableMultiTabIndexedDbPersistence() { return Promise.resolve(); }
export function persistentLocalCache() { return {}; }
export function persistentMultipleTabManager() { return {}; }
export function memoryLocalCache() { return {}; }
export function setLogLevel() {}
export function terminate() { return Promise.resolve(); }
export function waitForPendingWrites() { return Promise.resolve(); }
export const FieldValue = { serverTimestamp, increment, delete: deleteField, arrayUnion, arrayRemove };
export class FieldPath { constructor(...p) { this.p = p.join('.'); } toString() { return this.p; } }
