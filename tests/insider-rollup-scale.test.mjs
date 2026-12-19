// The Insider rollup at production size (HF3, AA-131, 2026-12-19). AA-124's per-day documents
// passed on the canvas's 45 students and on the emulator, and production refused them: at
// ~65k documents days_0 held ~99,000 index entries, and Firestore allows 40,000 a document.
// This runs the REAL rollup (functions/rollups.js createRollups().run()) over made-up data the
// size of production (scripts/lib/insider-canvas-seed.mjs buildProdSeed: about 2,000 students,
// 80 classes, 90 days, ~67k documents) in memdb, which refuses what Firestore refuses (size,
// index entries, nested arrays, undefined, bad field names), and checks:
//   - the run finishes, and every document it wrote is under 1 MiB and 40,000 index entries;
//   - the days fold back (range.js mergeParts) to all 90 days;
//   - AA-124's shape of the same days is refused, so memdb would have caught it;
//   - a refused per-day write does not fail the run: everything else lands and meta.daysError
//     says what happened (Ops → Data health).
// Run: node --test tests/insider-rollup-scale.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { buildProdSeed, SEED_NOW } = await import('../scripts/lib/insider-canvas-seed.mjs');
const { createMemDb, memAuth, firestoreCheck, indexEntries, MAX_INDEX_ENTRIES, MAX_DOC_BYTES } = await import('../scripts/lib/memdb.mjs');
const RG = await import('../public/insider/range.js');
const { createRollups } = require('../functions/rollups.js');

const APP = 'allgood-academy';
const loadCatalog = async () => (await import('../functions/shared/insider-registry.mjs')).buildCatalog(require('../functions/shared/modules-registry.json'));
const quiet = { log() {}, info() {}, warn() {}, error() {} };
const seed = buildProdSeed(SEED_NOW);
const fresh = () => createMemDb(seed.docs.map((d) => ({ path: `artifacts/${APP}/${d.path}`, data: d.data })), { now: () => SEED_NOW });
const rollup = (db, FieldValue, log = quiet) => createRollups({ db, appId: APP, FieldValue, loadCatalog, auth: memAuth(seed.accounts), now: () => SEED_NOW, log });
const S = (name) => `artifacts/${APP}/insider_summary/${name}`;

// A database whose set() on matching paths fails the way Firestore does.
function refusing(db, re) {
    const doc = (d) => ({ ...d, collection: (n) => col(d.collection(n)), async set(data) { if (re.test(d.path)) throw new Error('3 INVALID_ARGUMENT: too many index entries for entity'); return d.set(data); } });
    const col = (c) => ({ ...c, doc: (id) => doc(c.doc(id)) });
    return { ...db, collection: (n) => col(db.collection(n)) };
}

let mem, ran, ms;
test.before(async () => {
    mem = fresh();
    const t = Date.now();
    ran = await rollup(mem.db, mem.FieldValue).run({ by: 'scale-test' });
    ms = Date.now() - t;
});

test('the seed is production-sized', () => {
    assert.ok(seed.docs.length >= 60000, `${seed.docs.length} documents`);
    assert.ok(ran.docsRead >= 60000, `${ran.docsRead} read`);
    assert.ok(seed.docs.filter((d) => /^users\/ps_s/.test(d.path)).length >= 2000, 'about 2,000 students');
});

test('the rollup finishes at production size, and every document it wrote is valid for Firestore', () => {
    assert.equal(ran.daysError, undefined, ran.daysError);
    assert.ok(ran.days >= 90, `${ran.days} days of insider_daily written on a first run`);
    let written = 0;
    for (const [path, data] of mem.docs) {
        if (!/\/(insider_summary|insider_people|insider_daily|class_summary)\//.test(path)) continue;
        written++;
        assert.ok(Buffer.byteLength(JSON.stringify(data)) <= MAX_DOC_BYTES, `${path} is over 1 MiB`);
        assert.ok(indexEntries(data) <= MAX_INDEX_ENTRIES, `${path} has ${indexEntries(data)} index entries`);
    }
    assert.ok(written > 100, `${written} documents written`);
    const meta = mem.docs.get(S('meta'));
    assert.ok(meta && meta.asOf, 'meta is written last');
    assert.equal(meta.daysError, undefined);
    console.log(`  rollup over ${ran.docsRead.toLocaleString()} documents: ${written} written in ${ms} ms`);
});

test('the per-day parts hold the 90 days, folded by the page\'s own range.js', () => {
    for (const prefix of ['', 'test_']) {
        const parts = [0, 1, 2, 3].map((i) => mem.docs.get(S(`${prefix}days_${i}`)));
        parts.forEach((p, i) => { assert.ok(p, `${prefix}days_${i} written`); assert.equal(typeof p.json, 'string', 'the figures are one string'); assert.ok(indexEntries(p) < 100, `${prefix}days_${i}: ${indexEntries(p)} index entries`); });
        const D = RG.mergeParts(parts);
        assert.equal(D.asOfDay, new Date(SEED_NOW).toISOString().slice(0, 10));
        assert.equal(D.trimmedBefore, null, 'nothing trimmed');
        assert.ok(Object.keys(D.days).length >= 90, `${Object.keys(D.days).length} days`);
        assert.ok(D.classTeacher.length >= 80, 'part 0 carries the class table');
        const t = RG.todayFigures(D, RG.dayKey(SEED_NOW - 29 * 864e5), D.asOfDay);
        assert.ok(t.activeLearners > 100, `30 days: ${t.activeLearners} active learners`);
    }
});

test('memdb refuses AA-124\'s shape of the same days, as production did', () => {
    const D = RG.mergeParts([0, 1, 2, 3].map((i) => mem.docs.get(S(`days_${i}`))));
    const keys = Object.keys(D.days).sort().reverse().slice(0, 30);
    const old = { part: 0, parts: 4, asOfDay: D.asOfDay, classTeacher: D.classTeacher, pro: D.pro, modules: D.modules, days: Object.fromEntries(keys.map((k) => [k, D.days[k]])) };
    assert.throws(() => firestoreCheck('insider_summary/days_0', old), /too many index entries/);
});

test('memdb refuses what Firestore refuses', () => {
    assert.throws(() => firestoreCheck('x/y', { a: undefined }), /undefined/);
    assert.throws(() => firestoreCheck('x/y', { a: { b: [1, undefined] } }), /undefined/);
    assert.throws(() => firestoreCheck('x/y', { a: [[1, 2]] }), /array value in an array value/);
    assert.throws(() => firestoreCheck('x/y', { a: { '': 1 } }), /empty/);
    assert.throws(() => firestoreCheck('x/y', { __name__: 1 }), /reserved/);
    assert.throws(() => firestoreCheck('x/y', { s: 'x'.repeat(1100000) }), /1 MiB/);
    assert.throws(() => firestoreCheck('x/y', { a: Array.from({ length: 40001 }, (_, i) => i) }), /too many index entries/);
    assert.doesNotThrow(() => firestoreCheck('x/y', { a: Array.from({ length: 30000 }, (_, i) => i), s: 'x'.repeat(800000), m: { n: [{ k: [1, 2] }] } }));
});

test('a refused per-day write does not stop the run: everything else lands, and Data health is told', async () => {
    const m2 = fresh();
    const errors = [];
    const out = await rollup(refusing(m2.db, /insider_summary\/(test_)?days_/), m2.FieldValue, { ...quiet, error: (x) => errors.push(String(x)) }).run({ by: 'scale-test' });
    assert.match(out.daysError, /days_0: 3 INVALID_ARGUMENT: too many index entries/);
    for (const name of ['meta', 'test_meta']) {
        const meta = m2.docs.get(S(name));
        assert.ok(meta && meta.asOf === SEED_NOW, `${name} written`);
        assert.match(meta.daysError, /too many index entries/, `${name}.daysError`);
        assert.ok(meta.daysError.length <= 300);
    }
    for (const name of ['today', 'modules', 'growth', 'learners', 'test_today']) assert.ok(m2.docs.get(S(name)), `${name} written`);
    assert.ok([...m2.docs.keys()].some((p) => p.includes('/insider_people/')), 'People written');
    assert.ok(errors.some((e) => /per-day documents were not written/.test(e)), 'the function log says so');
    // The next good run clears it (meta is rewritten whole).
    await rollup(m2.db, m2.FieldValue).run({ by: 'scale-test' });
    assert.equal(m2.docs.get(S('meta')).daysError, undefined);
});
