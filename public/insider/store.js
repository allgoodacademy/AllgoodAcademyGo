// Insider's data store (2026-11-28): each page loads only the sources it shows, a source
// loaded once is reused on later visits, and the last copy of every source is kept in the
// browser (IndexedDB) so the page can paint at once and refresh behind it.
//
// Before this, opening Insider read every source in full, about 65,000 documents, 56,000 of
// them scenario_attempts that one panel on one page uses.
//
// A SOURCE is one Firestore query. Its key is the name Insider has always shown for it
// ('users', 'game_scores', 'sessions', ...). A filtered source is written
// '<collection>@<field>=<value>', e.g. 'sessions@stream=espanol' or 'events@module=help',
// and 'scenario_attempts@days=30' is the attempts of the last 30 days.
//
// CAPS. A query with a limit() that comes back full did not return everything. Each source
// records { limit, capped, ordered }; the page shows a red badge on every figure built from
// a capped source. `ordered` says whether the rows are the most recent ones (the query was
// ordered newest first) or just some of them (the ordered query needs an index that is not
// built yet, see firestore.indexes.json).

const DB_NAME = 'insider-cache';
const STORE = 'sources';

export function createStore({ db, appId, fs, owner, limitOverride = 0, classUids = () => [] }) {
    const { collection, collectionGroup, getDocs, getDoc, doc, query, where, orderBy, limit, Timestamp } = fs;
    const col = (name) => collection(db, 'artifacts', appId, name);
    const lim = (n) => (limitOverride > 0 ? Math.min(n, limitOverride) : n);

    // key -> { rows, loadedAt, fresh, capped, limit, ordered, ms, error, fromCache }
    const S = {};
    const inflight = {};
    const stats = { docs: 0, ms: 0, at: 0 };
    let version = 0;   // bumped whenever any source's rows change

    const plain = (d) => ({ id: d.id, ...d.data() });
    const STATIC = {
        users: { run: () => getDocs(col('users')), map: (d) => ({ uid: d.id, ...d.data() }) },
        // Deletion requests an admin logged (AA-72: adminUpdateUser deletionRequested). Ordering by
        // the field returns only the profiles that have it; the single-field index is automatic.
        deletion_requests: { limit: 500, run: (n) => getDocs(query(col('users'), orderBy('deletionRequestedAt', 'asc'), limit(n))), map: (d) => ({ uid: d.id, ...d.data() }) },
        classrooms: { run: () => getDocs(col('classrooms')), map: (d) => ({ code: d.id, ...d.data() }) },
        messages: { limit: 300, run: (n) => getDocs(query(col('messages'), orderBy('timestamp', 'desc'), limit(n))), map: plain },
        // Teacher check-ins (TF1, AA-123; firestore.rules #7c): one per class per module, admin-read only.
        // uid is the teacher's, so Show test data leaves a test teacher's check-ins out like every row.
        teacher_checkins: { limit: 1000, run: (n) => getDocs(query(col('teacher_checkins'), orderBy('createdAt', 'desc'), limit(n))), map: (d) => ({ id: d.id, uid: d.data().teacherUid, ...d.data() }) },
        // Contact history (CH1, AA-184; firestore.rules #7b, #7d): People with Teachers selected reads
        // both for its Last contact column. Small documents about teachers, never about students.
        teacher_contacts: { limit: 5000, run: (n) => getDocs(query(col('teacher_contacts'), orderBy('at', 'desc'), limit(n))), map: plain },
        teacher_notices: { limit: 5000, run: (n) => getDocs(query(col('teacher_notices'), orderBy('sentAt', 'desc'), limit(n))), map: plain },
        course_feedback: { limit: 1000, run: (n) => getDocs(query(col('course_feedback'), orderBy('timestamp', 'desc'), limit(n))), map: plain },
        launches: { run: () => getDocs(collectionGroup(db, 'launches')), map: (d) => ({ uid: d.ref.parent.parent.id, ...d.data() }) },
        game_scores: { run: () => getDocs(collectionGroup(db, 'game_scores')), map: (d) => ({ uid: d.ref.parent.parent.id, sessionId: d.id, ...d.data() }) },
        module_progress: { run: () => getDocs(collectionGroup(db, 'module_progress')), map: (d) => ({ uid: d.ref.parent.parent.id, slug: d.id, ...d.data() }) },
        sessions: { limit: 5000, run: (n) => getDocs(query(col('sessions'), orderBy('startedAt', 'desc'), limit(n))), map: plain },
        // The Overview's "Recent activity" shows twelve events; only the export needs more.
        events_recent: { limit: 12, noCap: true, run: (n) => getDocs(query(col('events'), orderBy('ts', 'desc'), limit(n))), map: plain },
        events: { limit: 3000, run: (n) => getDocs(query(col('events'), orderBy('ts', 'desc'), limit(n))), map: plain },
        teacher_plans: { run: () => getDocs(col('teacher_plans')), map: (d) => ({ uid: d.id, ...d.data() }) },
        // The teacher's OWN Pro use, for the refund check (AA-34; firestore.rules #13b). No student data.
        teacher_pro_use: { run: () => getDocs(col('teacher_pro_use')), map: (d) => ({ uid: d.id, ...d.data() }) },
        // Channels and revenue (numbers only; firestore.rules #15 and #19).
        social_weekly: { limit: 120, run: (n) => getDocs(query(col('social_weekly'), orderBy('week', 'desc'), limit(n))), map: (d) => d.data() },
        tpt_monthly: { limit: 60, run: (n) => getDocs(query(col('tpt_monthly'), orderBy('month', 'desc'), limit(n))), map: (d) => d.data() },
        // TPT snapshots (AA-96): TPT's lifetime totals, one document per date (firestore.rules #19).
        tpt_snapshots: { limit: 200, run: (n) => getDocs(query(col('tpt_snapshots'), orderBy('date', 'desc'), limit(n))), map: (d) => d.data() },
        // TPT listings (AA-99): one record per TPT listing, rebuilt from the snapshots' CSV rows.
        tpt_listings: { limit: 500, run: (n) => getDocs(query(col('tpt_listings'), limit(n))), map: plain },
        stripe_events: { limit: 2000, run: (n) => getDocs(query(col('stripe_events'), orderBy('receivedAt', 'desc'), limit(n))), map: plain },
        // The rollup's per-day documents: the last 120 days (noCap: it is a window, not a truncation).
        insider_daily: { limit: 120, noCap: true, run: (n) => getDocs(query(col('insider_daily'), orderBy('date', 'desc'), limit(n))), map: (d) => d.data() },
        // People (ON1, AA-100; firestore.rules #17c): the rollup's onboarding rows, at most 400
        // per document (insider_people/c000, c001, ...). A handful of documents, read whole.
        insider_people: { run: () => getDocs(col('insider_people')), map: plain },
        // Which GA4 properties to pull ('main') and how the last pull went ('status').
        channel_config: { run: () => getDocs(col('channel_config')), map: plain },
        // Retention (AA-86; firestore.rules #17b): the anonymous all-time totals (deleted
        // students' contributions, and the same totals over what is still stored) and the mode.
        alltime_folded: { run: () => oneDoc('insider_alltime', 'folded'), map: plain },
        alltime_live: { run: () => oneDoc('insider_alltime', 'live'), map: plain },
        retention_config: { run: () => oneDoc('config', 'retention'), map: plain },
        // Math questions (AA-227; Ops > Feedback, read only when its button is pressed): the flags, the first tries and which
        // lessons are off. (module, event, ts) needs its composite index; until that is built, the fallback reads the page's
        // events unordered and keeps the ones asked for.
        'math@off': { noCache: true, run: () => oneDoc('config', 'math_lessons'), map: plain },
        'math@reports': mathEvents('sim_report', 2000),
        'math@tries': mathEvents('sim_check', 10000),
        channels_daily: { limit: 1500, noCap: true, run: (n) => getDocs(query(col('channels_daily'), orderBy('day', 'desc'), limit(n))), map: (d) => d.data() },
        // Manage users: who did what (functions/admin-users.js writes it; admin read-only).
        admin_audit: { limit: 200, run: (n) => getDocs(query(col('admin_audit'), orderBy('at', 'desc'), limit(n))), map: plain },
        stripe_unmatched: { limit: 200, run: (n) => getDocs(query(col('stripe_unmatched'), orderBy('date', 'desc'), limit(n))), map: plain },
        // Every attempt ever made. Large (tens of thousands): only the attempts export asks for it.
        scenario_attempts: { noCache: true, run: () => getDocs(collectionGroup(db, 'scenario_attempts')), map: attemptRow },
        // The Playbook (AA-33): the compiled entries (written by CI) and the admin's Help-signal
        // verdicts. One document each under insider/, admin-only (firestore.rules, rule 19).
        playbook: { run: () => oneDoc('insider', 'playbook'), map: plain },
        playbook_signals: { run: () => oneDoc('insider', 'playbook_signals'), map: plain },
        // Sources (AA-45): the welcome screen at allgoodacademy.com, counted as the virtual path
        // /welcome/ when it shows, and its role picks, /welcome/student/ and /welcome/teacher/.
        pageviews_welcome: { run: () => getDocs(query(col('pageviews_daily'), where('path', 'in', ['/welcome/', '/welcome/student/', '/welcome/teacher/']))), map: (d) => d.data() },
    };
    function mathEvents(event, n) {
        const mine = where('module', '==', 'math-with-jodi');
        return {
            limit: n, map: plain, noCache: true,
            run: (k) => getDocs(query(col('events'), mine, where('event', '==', event), orderBy('ts', 'desc'), limit(k))),
            fallback: (k) => getDocs(query(col('events'), mine, where('event', '==', event), limit(k))),
        };
    }
    async function oneDoc(...p) { const snap = await getDoc(doc(db, 'artifacts', appId, ...p)); return { docs: snap.exists() ? [snap] : [] }; }
    function attemptRow(d) { return { uid: d.ref.parent.parent.parent.parent.id, sessionId: d.ref.parent.parent.id, ...d.data() }; }

    const TS_FIELD = { sessions: 'startedAt', events: 'ts' };
    const FILTER_LIMIT = { sessions: 5000, events: 10000 };
    const CLASS_LIMIT = 3000;
    const PERSON_LIMIT = 2000;
    function defFor(key) {
        if (STATIC[key]) return STATIC[key];
        const m = /^(sessions|events)@(stream|module)=([A-Za-z0-9._-]+)$/.exec(key);
        if (m) {
            const [, name, field, value] = m;
            return {
                limit: FILTER_LIMIT[name], map: plain,
                // Newest first needs a composite index (firestore.indexes.json). Until it is
                // built Firestore answers failed-precondition, and the plain equality query
                // (served by the automatic single-field index) is used instead.
                run: (n) => getDocs(query(col(name), where(field, '==', value), orderBy(TS_FIELD[name], 'desc'), limit(n))),
                fallback: (n) => getDocs(query(col(name), where(field, '==', value), limit(n))),
            };
        }
        // ONE CLASS'S SESSIONS (AA-114, TP1): 'sessions@class=CODE' is every session of the
        // class's students, queried by their uids (30 to a query, Firestore's `in` limit), not
        // the newest-5,000 window. classUids(code) is the roster the page already holds, so this
        // key is only asked for once the users are loaded. Each query is capped at CLASS_LIMIT.
        const cm = /^sessions@class=([A-Za-z0-9_-]+)$/.exec(key);
        if (cm) {
            return {
                limit: CLASS_LIMIT, map: plain,
                run: async (n) => {
                    const uids = [...new Set(classUids(cm[1]) || [])];
                    const parts = [];
                    for (let i = 0; i < uids.length; i += 30) parts.push(uids.slice(i, i + 30));
                    const snaps = await Promise.all(parts.map((p) => getDocs(query(col('sessions'), where('uid', 'in', p), limit(n)))));
                    // Capped when any one query came back full: fetchOne reads `capped` as given.
                    return { docs: snaps.flatMap((sn) => sn.docs), capped: snaps.some((sn) => sn.docs.length >= n) };
                },
            };
        }
        // ONE CLASS'S ANSWERS (FS2, AA-135): 'attempts@class=CODE' is every graded answer of the
        // class's students (users/{uid}/game_scores/{play}/scenario_attempts), read student by
        // student the way Mission Control reads its own class, never the whole collection group.
        // Each row carries its play's gameName, which says which Lab it belongs to. Teacher
        // demand reads it only for classes that picked a focus skill. Capped at CLASS_LIMIT rows.
        const am = /^attempts@class=([A-Za-z0-9_-]+)$/.exec(key);
        if (am) {
            return {
                limit: CLASS_LIMIT, map: (x) => x, noCache: true,
                run: async (n) => {
                    const uids = [...new Set(classUids(am[1]) || [])];
                    const rows = [];
                    await Promise.all(uids.map(async (uid) => {
                        const plays = await getDocs(collection(db, 'artifacts', appId, 'users', uid, 'game_scores'));
                        await Promise.all(plays.docs.map(async (sd) => {
                            const snap = await getDocs(collection(sd.ref, 'scenario_attempts'));
                            snap.docs.forEach((a) => rows.push({ id: a.id, uid, sessionId: sd.id, gameName: sd.data().gameName || '', ...a.data() }));
                        }));
                    }));
                    return { docs: rows.slice(0, n), capped: rows.length >= n };
                },
            };
        }
        // ONE PERSON'S RECORDS (AA-116, PP1): 'sessions@uid=UID' is every session of one person
        // and 'help@uid=UID' their Help Center events, for their profile page. Equality filters
        // only, so the automatic single-field indexes serve them (no composite index, no
        // orderBy); the page sorts. Capped at PERSON_LIMIT each.
        const pm = /^(sessions|help)@uid=([A-Za-z0-9_-]{1,128})$/.exec(key);
        if (pm) {
            const [, kind, uid] = pm;
            return {
                limit: PERSON_LIMIT, map: plain,
                run: (n) => getDocs(kind === 'sessions'
                    ? query(col('sessions'), where('uid', '==', uid), limit(n))
                    : query(col('events'), where('uid', '==', uid), where('module', '==', 'help'), limit(n))),
            };
        }
        // ONE TEACHER'S PATH (AA-117, TA1): 'events@teacher=<uid>' is that teacher's teacher-stream
        // events, where uid == X and stream == 'teacher', newest first, at most 500 (index uid,
        // stream, ts desc). Asked for only when their profile is opened (their Help events come
        // from PP1's 'help@uid=<uid>'). 'events@teachers=30d' is every teacher's teacher-stream events of the
        // last 30 days (index stream, ts desc), for the Teachers page's views table, read only
        // when that table is asked for.
        const tm = /^events@(teacher)=([A-Za-z0-9_-]{1,128})$/.exec(key);
        if (tm) {
            const [, stream, uid] = tm;
            return {
                limit: 500, map: plain,
                run: (n) => getDocs(query(col('events'), where('uid', '==', uid), where('stream', '==', stream), orderBy('ts', 'desc'), limit(n))),
                fallback: (n) => getDocs(query(col('events'), where('uid', '==', uid), where('stream', '==', stream), limit(n))),
            };
        }
        const tw = /^events@teachers=(\d+)d$/.exec(key);
        if (tw) {
            return {
                limit: 5000, map: plain, noCache: true,
                run: (n) => getDocs(query(col('events'), where('stream', '==', 'teacher'), where('ts', '>=', Timestamp.fromMillis(Date.now() - Number(tw[1]) * 86400000)), orderBy('ts', 'desc'), limit(n))),
            };
        }
        // ONE TEACHER'S CONTACT HISTORY (CH1, AA-184), read only when their profile is opened:
        // what the team logged, the notices sent to them, the Friday report's log and the audit
        // rows of the sends (who sent it). One equality filter each: automatic indexes; the page sorts.
        const ch = /^(contacts|notices|weekly|sends)@uid=([A-Za-z0-9_-]{1,128})$/.exec(key);
        if (ch) {
            const [name, clause] = { contacts: ['teacher_contacts', ['uid', '==']], notices: ['teacher_notices', ['toUid', '==']],
                weekly: ['weekly_report_log', ['uid', '==']], sends: ['admin_audit', ['targetUids', 'array-contains']] }[ch[1]];
            return { limit: 500, map: plain, run: (n) => getDocs(query(col(name), where(...clause, ch[2]), limit(n))) };
        }
        // One rollup document (functions/rollups.js): 'summary@overview' is insider_summary/overview,
        // 'summary@test_overview' its with-test-data variant (AA-77). Read as a one-row source, or
        // no rows when the rollup has never written it.
        const sm = /^summary@([a-z0-9_]+)$/.exec(key);
        if (sm) {
            return { map: (d) => d.data(), run: async () => { const snap = await getDoc(doc(db, 'artifacts', appId, 'insider_summary', sm[1])); return { docs: snap.exists() ? [snap] : [] }; } };
        }
        // AA-193: one totals-only document (functions/totals.js), 'totals@overview' and so on.
        const tot = /^totals@(overview|modules|questions)$/.exec(key);
        if (tot) return { map: (d) => d.data(), run: () => oneDoc('insider_totals', tot[1]) };
        const a = /^scenario_attempts@days=(\d+)$/.exec(key);
        if (a) {
            const since = Timestamp.fromMillis(Date.now() - Number(a[1]) * 86400000);
            return { noCache: true, map: attemptRow, run: () => getDocs(query(collectionGroup(db, 'scenario_attempts'), where('timestamp', '>=', since))) };
        }
        return null;
    }

    function explain(e) {
        return e.code === 'permission-denied'
            ? 'Permission denied — the latest firestore.rules (collection-group + telemetry rules) may not be deployed yet.'
            : e.code === 'failed-precondition'
                ? 'Needs a Firestore index that is not built yet (firestore.indexes.json deploys with the rules workflow). Try Refresh in a few minutes.'
                : (e.message || String(e));
    }

    // ---- IndexedDB: the last copy of each source, per signed-in admin -----------------
    let idb = null;
    function openDb() {
        if (idb) return idb;
        idb = new Promise((resolve) => {
            try {
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = () => req.result.createObjectStore(STORE);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
                req.onblocked = () => resolve(null);
            } catch (e) { resolve(null); }
        });
        return idb;
    }
    const cacheKey = (key) => `${owner}|${key}`;
    async function cachePut(key, entry) {
        const d = await openDb(); if (!d) return;
        try {
            // Structured clone happens here, synchronously, before the page adds its own
            // fields to the rows. Firestore Timestamps become { seconds, nanoseconds }.
            d.transaction(STORE, 'readwrite').objectStore(STORE).put({ rows: entry.rows, loadedAt: entry.loadedAt, capped: entry.capped, limit: entry.limit, ordered: entry.ordered }, cacheKey(key));
        } catch (e) { /* a row that cannot be cloned: this source is simply not cached */ }
    }
    async function cacheGet(key) {
        const d = await openDb(); if (!d) return null;
        return new Promise((resolve) => {
            try {
                const req = d.transaction(STORE, 'readonly').objectStore(STORE).get(cacheKey(key));
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            } catch (e) { resolve(null); }
        });
    }
    async function clearCache() {
        const d = await openDb(); if (!d) return;
        try { d.transaction(STORE, 'readwrite').objectStore(STORE).clear(); } catch (e) { /* ignore */ }
    }

    // ---- loading -----------------------------------------------------------------------
    async function fetchOne(key) {
        const def = defFor(key);
        if (!def) throw new Error(`unknown source "${key}"`);
        const n = def.limit ? lim(def.limit) : 0;
        const t0 = performance.now();
        let snap, ordered = true;
        // A read that never answers must not leave the page on "Loading…" for good.
        const timed = (p) => Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error('This source did not answer in 90 seconds. Press Refresh to try again.')), 90000))]);
        try { snap = await timed(def.run(n)); }
        catch (e) {
            if (e.code !== 'failed-precondition' || !def.fallback) throw e;
            snap = await timed(def.fallback(n)); ordered = false;
        }
        const rows = snap.docs.map(def.map);
        const entry = {
            rows, loadedAt: Date.now(), fresh: true, fromCache: false, ordered,
            limit: n || null, capped: typeof snap.capped === 'boolean' ? snap.capped : !!n && !def.noCap && rows.length >= n,
            ms: Math.round(performance.now() - t0), error: null,
        };
        if (!def.noCache) cachePut(key, entry);
        return entry;
    }

    // Load every key that is not fresh (or all of them with force). Never throws: a failed
    // source keeps whatever it had and records `error`.
    async function load(keys, { force = false } = {}) {
        const todo = [...new Set(keys)].filter((k) => force || !S[k] || !S[k].fresh);
        if (!todo.length) return;
        const t0 = performance.now();
        let docs = 0;
        await Promise.all(todo.map((key) => {
            if (!inflight[key]) {
                inflight[key] = fetchOne(key).then((entry) => { S[key] = entry; version++; docs += entry.rows.length; })
                    .catch((e) => {
                        console.error(`[Insider] ${key} failed`, e);
                        S[key] = { ...(S[key] || { rows: [], loadedAt: 0, limit: null, capped: false, ordered: true, fromCache: false }), fresh: true, error: explain(e) };
                    })
                    .finally(() => { delete inflight[key]; });
            }
            return inflight[key];
        }));
        stats.docs = docs; stats.ms = Math.round(performance.now() - t0); stats.at = Date.now();
    }

    // Fill any key that has nothing in memory from the saved copy. Marked not fresh, so the
    // next load() still fetches it.
    async function hydrate(keys) {
        const todo = [...new Set(keys)].filter((k) => !S[k] && !(defFor(k) || {}).noCache);
        if (!todo.length) return;
        const got = await Promise.all(todo.map(cacheGet));
        got.forEach((c, i) => {
            if (!c || !Array.isArray(c.rows) || S[todo[i]]) return;
            version++;
            S[todo[i]] = { rows: c.rows, loadedAt: c.loadedAt || 0, fresh: false, fromCache: true, capped: !!c.capped, limit: c.limit || null, ordered: c.ordered !== false, ms: 0, error: null };
        });
    }

    return {
        load, hydrate, clearCache, stats,
        version: () => version,
        has: (k) => !!S[k],
        fresh: (k) => !!S[k] && S[k].fresh,
        rows: (k) => (S[k] ? S[k].rows : []),
        info: (k) => S[k] || null,
        keys: () => Object.keys(S),
        error: (k) => (S[k] && S[k].error) || null,
        errors: () => Object.fromEntries(Object.entries(S).filter(([, v]) => v.error).map(([k, v]) => [k, v.error])),
        // Replace a source's rows in place (after Insider itself wrote to Firestore).
        set(key, rows) { version++; S[key] = { ...(S[key] || { loadedAt: Date.now(), limit: null, capped: false, ordered: true, ms: 0, error: null }), rows, fresh: true, fromCache: false }; },
        // Everything is reloaded the next time a page asks for it. What is on screen stays.
        invalidate() { Object.values(S).forEach((v) => { v.fresh = false; }); },
        // The same for some sources only: `test` picks them by key.
        expire(test) { Object.keys(S).filter(test).forEach((k) => { S[k].fresh = false; }); },
        oldest(keys) { const t = keys.map((k) => (S[k] ? S[k].loadedAt : 0)).filter(Boolean); return t.length ? Math.min(...t) : 0; },
    };
}
