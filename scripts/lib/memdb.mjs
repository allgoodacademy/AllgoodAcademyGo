// An in-memory stand-in for the firebase-admin Firestore and Auth calls functions/rollups.js
// makes (BI1, AA-121), so the canvas build and the [drill] invariant run the REAL rollup
// (createRollups().run()) with no emulator and no network. Only what the rollup uses:
// collection / doc / where('==') / collectionGroup / stream / get / set / listDocuments /
// bulkWriter, FieldValue.serverTimestamp, and auth.listUsers.
//
// Documents are kept as { path -> data } with timestamps as { __ts: ms } (the seed's form);
// data() hands the rollup Timestamp-like objects ({ toMillis, seconds }), and what the rollup
// writes is stored back in the { __ts } form, so dump() is plain JSON.

const isTs = (v) => v && typeof v === 'object' && typeof v.__ts === 'number' && Object.keys(v).length === 1;
const asTs = (ms) => ({ toMillis: () => ms, seconds: Math.floor(ms / 1000), nanoseconds: (ms % 1000) * 1e6, toDate: () => new Date(ms) });
function thaw(v) {
    if (isTs(v)) return asTs(v.__ts);
    if (Array.isArray(v)) return v.map(thaw);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, thaw(x)]));
    return v;
}
function freeze(v) {
    if (v && typeof v === 'object' && typeof v.toMillis === 'function') return { __ts: v.toMillis() };
    if (v && typeof v === 'object' && v.__serverTs) return { __ts: v.__serverTs };
    if (Array.isArray(v)) return v.map(freeze);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, freeze(x)]));
    return v;
}

// Firestore's own write rules, so a write that production would refuse fails here too (BI1: a
// [[uid, stars, ms]] list passed the in-memory run and failed on the emulator; HF3, AA-131: the
// per-day documents passed here and on the emulator, and production refused them for their
// index entries). Checked on what the rollup hands set(), before freeze():
//   - no undefined value (the Admin SDK refuses it; ignoreUndefinedProperties is off)
//   - no array directly inside an array
//   - no empty field name, none of the reserved __name__ form, and maps at most 20 deep
//   - under 1 MiB (1,048,487 bytes of JSON here, a little stricter than Firestore's own sum)
//   - at most 40,000 index entries: with no exemptions, Firestore indexes every field
//     ascending and descending (2 each, a map's own and each of its subfields'), and every
//     DISTINCT value of an array once (array-contains); fields inside array values are not
//     indexed apart. The emulator does not enforce this; production does.
export const MAX_INDEX_ENTRIES = 40000;
export const MAX_DOC_BYTES = 1048487;
export function indexEntries(data) {
    const field = (v) => {
        if (Array.isArray(v)) return new Set(v.map((x) => JSON.stringify(x))).size;
        if (v && typeof v === 'object' && !isTs(v) && typeof v.toMillis !== 'function' && !v.__serverTs) return 2 + Object.values(v).reduce((a, x) => a + field(x), 0);
        return 2;
    };
    return Object.values(data || {}).reduce((a, x) => a + field(x), 0);
}
export function firestoreCheck(path, data) {
    const bad = (why) => { throw new Error(`memdb: ${path}: 3 INVALID_ARGUMENT: ${why}`); };
    const walk = (v, inArray, depth, at) => {
        if (v === undefined) bad(`Cannot use "undefined" as a Firestore value (found in field "${at}").`);
        if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') bad(`Cannot use a ${typeof v} as a Firestore value (field "${at}").`);
        if (Array.isArray(v)) { if (inArray) bad('Cannot convert an array value in an array value.'); v.forEach((x, i) => walk(x, true, depth, `${at}.${i}`)); }
        else if (v && typeof v === 'object' && !isTs(v) && typeof v.toMillis !== 'function' && !v.__serverTs) {
            if (depth > 20) bad(`field "${at}" is nested deeper than 20 maps.`);
            Object.entries(v).forEach(([k, x]) => {
                if (k === '') bad(`a field name in "${at || '(root)'}" is empty.`);
                if (/^__.*__$/.test(k)) bad(`the field name "${k}" is reserved.`);
                walk(x, false, depth + 1, at ? `${at}.${k}` : k);
            });
        }
    };
    walk(data, false, 0, '');
    const v = freeze(data);
    if (Buffer.byteLength(JSON.stringify(v)) > MAX_DOC_BYTES) bad("the document is over Firestore's 1 MiB limit");
    const n = indexEntries(v);
    if (n > MAX_INDEX_ENTRIES) bad(`too many index entries for entity (${n}; Firestore's limit is ${MAX_INDEX_ENTRIES}).`);
    return v;
}
const store = (docs, path, data) => { docs.set(path, firestoreCheck(path, data)); };

export function createMemDb(initial = [], { now = () => Date.now() } = {}) {
    const docs = new Map(initial.map(({ path, data }) => [path, data]));
    const segs = (p) => p.split('/');
    function docRef(path) {
        const s = segs(path);
        return {
            id: s[s.length - 1], path,
            get parent() { return colRef(s.slice(0, -1).join('/')); },
            collection: (n) => colRef(`${path}/${n}`),
            async get() { return snap(path); },
            async set(data) { store(docs, path, data); },
        };
    }
    function snap(path) {
        const has = docs.has(path), ref = docRef(path);
        return { id: ref.id, ref, exists: has, data: () => (has ? thaw(docs.get(path)) : undefined) };
    }
    const childrenOf = (colPath) => [...docs.keys()].filter((p) => p.startsWith(colPath + '/') && segs(p).length === segs(colPath).length + 1);
    function query(list, filters = []) {
        const out = () => list().filter((p) => filters.every(([f, v]) => { const d = docs.get(p); return d && d[f] === v; }));
        return {
            where: (f, op, v) => { if (op !== '==') throw new Error(`memdb: only == is supported (${op})`); return query(list, [...filters, [f, v]]); },
            async *stream() { for (const p of out()) yield snap(p); },
            async get() { const d = out().map(snap); return { docs: d, size: d.length, empty: !d.length, forEach: (f) => d.forEach(f) }; },
        };
    }
    function colRef(path) {
        const s = segs(path);
        return {
            id: s[s.length - 1], path,
            get parent() { return s.length > 1 ? docRef(s.slice(0, -1).join('/')) : null; },
            doc: (id) => docRef(`${path}/${id}`),
            async listDocuments() { return childrenOf(path).map(docRef); },
            ...query(() => childrenOf(path)),
        };
    }
    const db = {
        collection: (n) => colRef(n),
        doc: (p) => docRef(p),
        getAll: async (...refs) => refs.map((r) => snap(r.path)),
        collectionGroup: (name) => query(() => [...docs.keys()].filter((p) => { const s = segs(p); return s.length >= 2 && s[s.length - 2] === name; })),
        bulkWriter() {
            const pending = [];
            return {
                set: (ref, data) => { const p = Promise.resolve().then(() => store(docs, ref.path, data)); pending.push(p); return p; },
                delete: (ref) => { const p = Promise.resolve().then(() => docs.delete(ref.path)); pending.push(p); return p; },
                close: () => Promise.all(pending),
            };
        },
    };
    const FieldValue = { serverTimestamp: () => ({ __serverTs: now() }) };
    return { db, FieldValue, docs, dump: () => [...docs.entries()].map(([path, data]) => ({ path, data })) };
}

// auth.listUsers over a fixed list (one page).
export const memAuth = (accounts = []) => ({ async listUsers() { return { users: accounts, pageToken: undefined }; } });
