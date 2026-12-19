// THE MODULE REPORTING CONTRACT v1 (AA-80): a module wired ONLY with Telemetry.init, step,
// choice and complete, plus its registry row, reaches Insider's rollup, Mission Control and
// the Friday email with the right finished and first-try figures, with no reporting code
// edited for it. And check-modules holds every page to its row.
// Run: node --test tests/module-contract.test.mjs
//
// The page is tests/fixtures/contract/x2-test-lab/index.html, its row registry-row.json
// beside it. It is played through the real /js/telemetry.js (the same harness as the
// telemetry tests) by three students of the shared class fixture (AA-77,
// tests/fixtures/metrics/class.cjs), and what telemetry wrote goes to the three readers.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadTelemetry } from './fixtures/load-telemetry.mjs';
import * as M from '../public/js/metrics.js';
import * as MC from '../public/mission-control/derive.js';
import { MODULE_DATA } from '../public/mission-control/module-data.js';
import { buildCatalog } from '../public/insider/registry.js';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = require('./fixtures/metrics/class.cjs');
const { compute } = require('../functions/rollups.js');
const { createWeeklyReport } = require('../functions/weekly-report.js');
const { sentEvents } = require('../scripts/lib/module-events.js');
const { loadAllowlist, unknownMetaKeys } = require('../scripts/lib/meta-keys.js');

const PAGE_FILE = 'tests/fixtures/contract/x2-test-lab/index.html';
const PAGE = fs.readFileSync(path.join(root, PAGE_FILE), 'utf8');
const ROW = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/contract/registry-row.json'), 'utf8'));
const base = JSON.parse(fs.readFileSync(path.join(root, 'public/data/modules-registry.json'), 'utf8'));
const registry = { ...base, modules: [...base.modules, ROW] };
const { NOW, DAY } = F;

/* ── play the page through the real telemetry.js ───────────────────────────── */

mock.timers.enable({ apis: ['setInterval', 'Date'], now: NOW });
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130' }, configurable: true });
globalThis.sessionStorage = { getItem: () => null, setItem: () => {} };
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const pageScript = /<script>([\s\S]*?)<\/script>/.exec(PAGE)[1];

let instance = 0;
// One visit by `uid`, `daysAgo`, through `play(testLab)`. Returns { session, events } as
// Firestore would hold them (server timestamps resolved to the mock clock).
async function visit(uid, daysAgo, play) {
    mock.timers.setTime(NOW - daysAgo * DAY);
    const listeners = {};
    const on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
    globalThis.document = { visibilityState: 'visible', referrer: '', title: 'X2 Test Lab', addEventListener: on, querySelectorAll: () => [] };
    globalThis.window = {
        location: { search: '', host: 'allgoodacademy.com', pathname: '/x2-test-lab/' },
        addEventListener: on,
        AuthCore: {
            db: {}, appId: 'allgood-academy', auth: {},
            onAuthStateChanged: (_a, cb) => cb({ uid, isAnonymous: true }),
            getAccount: async () => ({ role: 'student', isGuest: true }),
            markEngaged: () => {},
        },
    };
    const docs = {};
    const events = [];
    const stamp = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v && v.__serverTs ? Date.now() : v]));
    globalThis.__fs = {
        doc: (_db, ...p) => p.join('/'),
        collection: (_db, ...p) => p.join('/'),
        serverTimestamp: () => ({ __serverTs: true }),
        setDoc: async (ref, data, opts) => { docs[ref] = { ...(opts && opts.merge ? docs[ref] : {}), ...stamp(data) }; },
        addDoc: async (_c, data) => { events.push(stamp(data)); },
    };
    await loadTelemetry(`module-contract-${++instance}`);
    new Function('window', pageScript)(globalThis.window);
    await settle();
    await play(globalThis.window.testLab);
    mock.timers.tick(60 * 1000);   // past one flush interval
    await settle();
    const sessions = Object.entries(docs).filter(([ref]) => ref.includes('/sessions/')).map(([, d]) => d);
    assert.equal(sessions.length, 1, `${uid}: one visit, one session doc`);
    return { session: { id: sessions[0].sessionId, ...sessions[0] }, events };
}

const step = async (fn) => { fn(); await settle(); mock.timers.tick(5000); await settle(); };
// What three of the class did with the test lab (the rest never opened it):
//   ana   all 3 right on the first try, finished (2 days ago)
//   ben   1 of 3 right on the first try, finished (1 day ago)
//   cara  item 1 wrong, then stopped (3 days ago)
const PLAYS = {
    ana: [2, async (t) => { for (const i of [0, 1, 2]) await step(() => t.answer(i, true)); await step(() => t.finish()); }],
    ben: [1, async (t) => { await step(() => t.answer(0, true)); await step(() => t.answer(1, false)); await step(() => t.answer(2, false)); await step(() => t.finish()); }],
    cara: [3, async (t) => { await step(() => t.answer(0, false)); }],
};
const played = {};
for (const [uid, [d, play]] of Object.entries(PLAYS)) played[uid] = await visit(uid, d, play);
mock.timers.setTime(NOW);
const sessionsOf = (uid) => (played[uid] ? [played[uid].session] : []);
const eventsOf = (uid) => (played[uid] ? played[uid].events : []);
const EXPECT = { finished: ['ana', 'ben'], started: ['ana', 'ben', 'cara'], firstTry: { learners: 3, tries: 7, right: 4 } };

/* ── the contract, at the page ─────────────────────────────────────────────── */

test('the page sends exactly what its registry row lists, with allowlisted meta only', () => {
    assert.deepEqual([...sentEvents([{ file: PAGE_FILE, src: PAGE }]).keys()], ROW.events);
    assert.deepEqual(unknownMetaKeys([{ file: PAGE_FILE, src: PAGE }], loadAllowlist(root)), []);
    assert.deepEqual([...new Set(Object.values(played).flatMap((p) => p.events.map((e) => e.event)))].sort(), ROW.events, 'and that is what telemetry wrote');
});

test('what telemetry wrote carries the contract: schema 1, lastActionAt, one session per visit', () => {
    for (const p of Object.values(played)) {
        assert.equal(p.session.schema, 1);
        assert.ok(p.session.lastActionAt > 0, 'a learning action was recorded');
        assert.ok(p.events.every((e) => e.schema === 1 && e.sessionId === p.session.id));
    }
    assert.equal(M.lastActionMs({ sessions: sessionsOf('cara') }), played.cara.session.lastActionAt);
});

/* ── the three readers ─────────────────────────────────────────────────────── */

test('Insider\'s rollup: learners and finished for the new lab', () => {
    const raw = F.rollupRaw();
    raw.sessions = [...raw.sessions, ...F.UIDS.flatMap(sessionsOf)];
    const rollup = compute(raw, buildCatalog(registry), NOW);
    const c = rollup.overview.courses['x2-test-lab'];
    assert.ok(c, 'the lab is a course with no rollup code edited');
    assert.equal(c.learners, EXPECT.started.length);
    assert.equal(c.completed, EXPECT.finished.length);
    assert.equal(c.mastered, null, 'mastery null: not measured yet');
    // The rollup reads no choice events (reading them hourly would be a cost change), so it
    // has no first-try figure; Mission Control and the email do.
});

const it = MC.itemFromRegistry(ROW, ROW.id, MODULE_DATA);
const mine = MC.assignmentForStudent(F.classroom, null, MODULE_DATA);
const mcStudents = F.UIDS.map((uid) => {
    const r = F.mcRaw(uid);
    const raw = { ...r, sessions: [...r.sessions, ...sessionsOf(uid)] };
    const s = MC.studentFromRaw({ ...raw, gameSessions: MC.gameSessionsFromTelemetry(raw.sessions) }, mine, MODULE_DATA, NOW);
    s.events = eventsOf(uid);   // the drill-down's events grant (rule #11b)
    return s;
});

test('Mission Control: finished, started and first tries for the new lab', () => {
    const who = (pred) => mcStudents.filter(pred).map((s) => s.uid).sort();
    assert.deepEqual(who((s) => MC.itemStatus(s, it).done), EXPECT.finished);
    assert.deepEqual(who((s) => MC.itemStatus(s, it).started), EXPECT.started);
    assert.deepEqual(MC.firstTryForItem(mcStudents, it), EXPECT.firstTry);
    assert.equal(M.isStruggling(M.firstTries(eventsOf('ben'), 'x2-test-lab')), true, 'ben: 1 of 3 on the first try');
    assert.equal(M.isStruggling(M.firstTries(eventsOf('ana'), 'x2-test-lab')), false);
});

test('the Friday email: played this week, finished and first tries for the new lab', async () => {
    const C = {
        users: Object.fromEntries(F.users.map((u) => [u.uid, u])),
        classrooms: { [F.CODE]: F.classroom },
        classroom_members: Object.fromEntries(F.members.map((m) => [`${m.classroomCode}_${m.uid}`, m])),
        classroom_assignments: {}, teacher_plans: {},
        events: Object.fromEntries(F.UIDS.flatMap(eventsOf).map((e, i) => [`e${i}`, e])),
        sessions: Object.fromEntries(F.UIDS.flatMap((u) => [...F.S[u], ...sessionsOf(u)]).map((s) => [s.id, s])),
    };
    const snap = (docs) => ({ docs, size: docs.length, empty: !docs.length });
    const sub = (p, id, name) => (p === 'users' && name === 'game_scores' ? Object.fromEntries((F.SCORES[id] || []).map((s) => [s.sessionId, s])) : {});
    const docOf = (p, id, data) => ({ id, exists: data !== undefined, data: () => data, ref: docRef(p, id) });
    function colRef(p, store, filters = []) {
        return {
            where: (f, _op, v) => colRef(p, store, [...filters, [f, v]]),
            doc: (id) => docRef(p, id, store),
            get: async () => snap(Object.entries(store).filter(([, d]) => filters.every(([f, v]) => d[f] === v)).map(([id, d]) => docOf(p, id, d))),
        };
    }
    function docRef(p, id, store) { return { get: async () => docOf(p, id, (store || {})[id]), collection: (name) => colRef(`${p}/${id}/${name}`, sub(p, id, name)) }; }
    const db = { collection: () => ({ doc: () => ({ collection: (name) => colRef(name, C[name] || {}) }) }) };
    const shared = {
        mc: { ...(await import('../functions/shared/mc-derive.mjs')), MODULE_DATA: (await import('../functions/shared/module-data.mjs')).MODULE_DATA },
        registry: registry.modules, FREE_STUDENT_LIMIT: 30,
    };
    const wr = createWeeklyReport({ db, appId: 'x', send: async () => {}, loadShared: async () => shared, offUrl: '', getLinkKey: () => 'k', now: () => NOW, log: { info() {}, warn() {}, error() {} } });
    const [cls] = await wr.reportFor('t1', F.users[0], shared, NOW);
    const p = cls.week.played.find((x) => x.id === 'x2-test-lab');
    assert.ok(p, 'the lab is in "played this week" with no email code edited');
    assert.equal(p.players, EXPECT.started.length);
    assert.equal(p.finished, EXPECT.finished.length);
    assert.deepEqual(p.firstTry, EXPECT.firstTry);
});

/* ── check-modules holds every page to its row ─────────────────────────────── */

// Runs the real script on a scratch copy of what it reads, so the working tree is untouched.
function scratch(edit) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
    try {
        for (const d of ['scripts', 'public', 'docs', 'functions', 'nav', '.github']) {
            if (!fs.existsSync(path.join(root, d))) continue;
            fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true, filter: (s) => !s.includes('node_modules') && !/\.(mp3|mp4|png|jpe?g|webp|woff2?)$/i.test(s) });
        }
        fs.copyFileSync(path.join(root, 'firestore.rules'), path.join(tmp, 'firestore.rules'));
        // A Watch + Answer video's media (AA-129) is checked for existence only: an empty
        // stand-in for each skipped poster and mp4 keeps the copy small.
        const videos = path.join(root, 'public/videos');
        if (fs.existsSync(videos)) {
            for (const f of fs.readdirSync(videos, { recursive: true })) {
                if (/\.(mp4|jpe?g|png|webp)$/i.test(f)) fs.writeFileSync(path.join(tmp, 'public/videos', f), '');
            }
        }
        edit(tmp);
        return spawnSync(process.execPath, [path.join(tmp, 'scripts', 'check-modules.js')], { cwd: tmp, encoding: 'utf8' });
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
}
const LAB = 'public/jsh/digital-decisions-lab/privacy-security/index.html';

test('check-modules passes on the repo as it is', () => {
    const r = scratch(() => {});
    assert.equal(r.status, 0, r.stderr);
});

test('Telemetry.track(\'foo\') on a module page, not in its row\'s events, fails check-modules', () => {
    const r = scratch((tmp) => fs.appendFileSync(path.join(tmp, LAB), "\n<script>window.Telemetry.track('foo', { mode: 'x' });</script>\n"));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /privacy-security\/index\.html: sends the event "foo", which is not in public\/data\/modules-registry\.json row "privacy-security" `events`/);
});

test('an unknown meta key fails check-modules, naming the file, the event, the key and the row', () => {
    const r = scratch((tmp) => fs.appendFileSync(path.join(tmp, LAB), "\n<script>window.Telemetry.track('audio_mode', { mode: 'x', studentNote: 'hi' });</script>\n"));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /privacy-security\/index\.html:\d+: the event "audio_mode" sends the meta key "studentNote", which is not on the allowlist in public\/js\/event-meta\.js \(public\/data\/modules-registry\.json row "privacy-security"\)/);
});

test('a key allowed in event-meta.js but not in firestore.rules fails check-modules', () => {
    const r = scratch((tmp) => {
        const p = path.join(tmp, 'firestore.rules');
        // activeMs, wherever it sits in the sorted alternation.
        const before = fs.readFileSync(p, 'utf8');
        const after = before.replace("'^(activeMs|", "'^(").replace('|activeMs|', '|');
        assert.notEqual(after, before, 'the rules\' metaKeyPattern() still lists activeMs');
        fs.writeFileSync(p, after);
    });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /firestore\.rules: metaKeyPattern\(\) is missing "activeMs"/);
});

test('a registry row that lists an event its page no longer sends fails check-modules', () => {
    const r = scratch((tmp) => {
        const p = path.join(tmp, 'public/data/modules-registry.json');
        fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('"events": ["choice", "module_complete", "module_open", "step"],\n      "mastery": { "field": "finalScore", "atLeast": 68 }', '"events": ["choice", "module_complete", "module_open", "step", "gone"],\n      "mastery": { "field": "finalScore", "atLeast": 68 }'));
    });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /row "ddc": `events` lists "gone", but public\/educational-games\/digital-decisions\/ no longer sends it/);
});
