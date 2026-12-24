// Monthly automatic retention, with anonymous all-time totals (AA-86, 2026-12-09).
//
// THE RULE (public/privacy.html#retention). A student record with no LEARNING ACTION for 2 years
// (730 days) is deleted automatically, once a month. Before it goes, its contribution is
// folded into anonymous all-time totals (insider_alltime/*), so Insider's history never
// shrinks when old records are deleted.
//
// WHO IS EXPIRED. The learning action is metrics.js's (functions/shared/metrics.mjs):
//   lastActionMs() over the student's sessions and game_scores older than 730 days, or
//   no learning action at all and the account older than 730 days (the account's age is
//   the earliest of the sign-in account's creation, the profile's createdAt and the oldest
//   record that names the uid).
// A record that looks expired is kept while its saved progress (module_progress) is newer than
// that (AA-192): with activity details off a student has no sessions, so their progress is the
// only sign they are still here.
// users.lastLogin is NEVER read here: a sign-in alone neither keeps nor expires anyone
// (AA-70 found that the old guests() job kept or dropped students by it). Teachers (a
// teacher profile, or any row written as role 'teacher'), admins (the allowlist) and test
// accounts (users.isTest) are never touched and never counted.
//
// THE TOTALS (insider_alltime/*, admin-read-only, firestore.rules #17b). Two documents:
//   folded   the contributions of every student this job (or Insider > Tools > Upkeep)
//            deleted. Only ever goes up (FieldValue.increment). Written AFTER the purge, so
//            a failed purge never counts anyone twice.
//   live     the same totals computed from everything still stored, replaced whole by
//            backfill() and at the end of every run that deleted someone. `asOf` is its
//            high-water time.
// ALL TIME = folded + live. A student is in exactly one of them: in live while their
// records exist, in folded once they are deleted (and live is recomputed). So a backfill,
// then a delete, then a backfill gives the same totals (functions/test/retention.test.js).
//
// WHAT A CONTRIBUTION HOLDS: counters only. No uid, nickname, class code or typed text:
//   students                    1 if the student ever did a learning action
//   modules[m]                  learners, finishers (+1 each), plays, finishes (sessions),
//                               activeMs (time on screen, metrics.js timeOnScreen)
//   ratings[game][sN]           how many N-star ratings (never the comment)
//   questions[m__vV__qI]        first[a] and all[a]: how often answer a was picked on the
//                               first try (derive.js firstPass, the Reports' rule) and on
//                               any try. a is c<choiceIndex>, else right/wrong, else
//                               score<N>: never the text of an answer.
//   months[yyyy-mm]             newLearners, activeLearners (+1 per month with an action),
//                               finishes (finished plays)
//
// PREVIEW FIRST. config/retention.mode is 'preview' (the default, also when the document
// is missing or holds anything else) or 'delete'. In preview the monthly run deletes nothing
// and emails "these N records would be removed" (counts by type, no names). William switches
// it to 'delete' in Insider > Ops > Data health.
'use strict';

const DAY = 86400000;
const WINDOW_DAYS = 730;
const MODES = ['preview', 'delete'];
const SUBJECT_TAG = 'retention-monthly';

const toMs = (t) => {
    if (!t) return 0;
    if (typeof t === 'number') return Number.isFinite(t) ? t : 0;
    if (typeof t.toMillis === 'function') return t.toMillis();
    if (t instanceof Date) return t.getTime();
    if (typeof t.seconds === 'number') return t.seconds * 1000;
    if (typeof t === 'string') { const n = Date.parse(t); return Number.isNaN(n) ? 0 : n; }
    return 0;
};
// A map key Firestore and Insider can both use: letters, digits, - and _ only.
const safeKey = (k) => String(k == null ? '' : k).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80) || 'unknown';
const monthKey = (ms) => new Date(ms).toISOString().slice(0, 7);
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const teacherRow = (x) => !!x && x.role === 'teacher';
const testRow = (x) => !!x && x.isTest === true;

function emptyTotals() { return { students: 0, modules: {}, ratings: {}, questions: {}, months: {} }; }

// Adds b into a (both totals objects), recursively: every leaf is a number.
function addInto(a, b) {
    for (const [k, v] of Object.entries(b || {})) {
        if (typeof v === 'number') a[k] = (a[k] || 0) + v;
        else if (v && typeof v === 'object') addInto(a[k] || (a[k] = {}), v);
    }
    return a;
}
function sumTotals(...list) { return list.reduce((acc, t) => addInto(acc, t || {}), emptyTotals()); }

// The answer a choice event records, as a key that cannot hold typed text.
function answerKey(meta) {
    if (typeof meta.choiceIndex === 'number' && Number.isInteger(meta.choiceIndex) && meta.choiceIndex >= 0 && meta.choiceIndex < 100) return `c${meta.choiceIndex}`;
    if (typeof meta.correct === 'boolean') return meta.correct ? 'right' : 'wrong';
    if (typeof meta.score === 'number' && Number.isFinite(meta.score)) return `score${Math.max(-9, Math.min(99, Math.round(meta.score)))}`;
    return null;
}

/* ONE STUDENT'S CONTRIBUTION. Pure. rec = { sessions, scores, feedback, events } of one
   learner, teacher and test rows already out. M is metrics.mjs; firstPass is derive.js's. */
function contribution(rec, { M, firstPass }) {
    const t = emptyTotals();
    const sessions = rec.sessions || [], scores = rec.scores || [];
    const last = M.lastActionMs({ sessions, scores });
    if (last) {
        t.students = 1;
        const first = M.firstActionMs({ sessions, scores });
        if (first) bump(t.months[monthKey(first)] || (t.months[monthKey(first)] = {}), 'newLearners');
    }
    // Months with a learning action (a session's last action, a saved score).
    const actionMonths = new Set();
    sessions.forEach((s) => { const ms = M.sessionActionMs(s); if (ms) actionMonths.add(monthKey(ms)); });
    scores.forEach((s) => { const ms = toMs(s && s.lastUpdated); if (ms) actionMonths.add(monthKey(ms)); });
    for (const m of actionMonths) bump(t.months[m] || (t.months[m] = {}), 'activeLearners');

    // Per module, from the sessions (one per visit since AA-80).
    const byModule = new Map();
    sessions.forEach((s) => { if (s && s.module) (byModule.get(s.module) || byModule.set(s.module, []).get(s.module)).push(s); });
    for (const [mod, list] of byModule) {
        const acted = list.filter((s) => M.sessionActionMs(s) > 0);
        const done = list.filter((s) => M.isFinished(s));
        const activeMs = M.timeOnScreen(list);
        if (!acted.length && !done.length && !activeMs) continue;
        const x = t.modules[safeKey(mod)] = { learners: 0, finishers: 0, plays: 0, finishes: 0, activeMs: 0 };
        if (acted.length || done.length) x.learners = 1;
        if (done.length) x.finishers = 1;
        x.plays = acted.length;
        x.finishes = done.length;
        x.activeMs = activeMs;
        done.forEach((s) => { const ms = M.sessionActionMs(s) || toMs(s.lastSeenAt) || toMs(s.startedAt); if (ms) bump(t.months[monthKey(ms)] || (t.months[monthKey(ms)] = {}), 'finishes'); });
    }

    // Star ratings: the count of each star value per game. The comment is never read.
    (rec.feedback || []).forEach((f) => {
        const r = f && f.rating;
        if (typeof r !== 'number' || !Number.isInteger(r) || r < 1 || r > 5) return;
        bump(t.ratings[safeKey(f.gameName)] || (t.ratings[safeKey(f.gameName)] = {}), `s${r}`);
    });

    // Answers per question (per lab version): every try, and the first try by firstPass.
    // An answer given in Present mode is the class's, not the student's: skipped.
    const groups = new Map();   // module|version -> [choice]
    (rec.events || []).forEach((e) => {
        if (!e || e.event !== 'choice' || !e.module || !e.meta || typeof e.meta.scenarioIndex !== 'number' || e.meta.mode === 'class') return;
        const a = answerKey(e.meta); if (!a) return;
        const v = Number(e.meta.labVersion) || 1;
        const k = `${safeKey(e.module)}__v${v}`;
        (groups.get(k) || groups.set(k, []).get(k)).push({ step: e.meta.scenarioIndex, replay: e.meta.replay === true, a, ms: toMs(e.ts) || Number(e.clientTs) || 0 });
    });
    for (const [k, list] of groups) {
        list.sort((x, y) => x.ms - y.ms);
        for (const step of new Set(list.map((c) => c.step))) {
            const q = t.questions[`${k}__q${step}`] || (t.questions[`${k}__q${step}`] = { first: {}, all: {} });
            list.filter((c) => c.step === step).forEach((c) => bump(q.all, c.a));
            firstPass(list, step).forEach((c) => bump(q.first, c.a));
        }
    }
    return t;
}

// A totals object as a nested map of FieldValue.increment(n), for set(..., { merge: true }).
function asIncrements(t, FieldValue) {
    const out = {};
    for (const [k, v] of Object.entries(t)) {
        if (typeof v === 'number') { if (v) out[k] = FieldValue.increment(v); } else if (v && typeof v === 'object') { const inner = asIncrements(v, FieldValue); if (Object.keys(inner).length) out[k] = inner; }
    }
    return out;
}

function createRetention({ db, auth, appId, FieldValue, purgeUser, adminEmails = [], send = null, to = 'learning@allgoodacademy.com', now = Date.now, log = console, loadShared }) {
    const root = db.collection('artifacts').doc(appId);
    const A = root.collection('insider_alltime');
    const configRef = root.collection('config').doc('retention');
    const shared = loadShared || (async () => ({ M: await import('./shared/metrics.mjs'), firstPass: (await import('./shared/mc-derive.mjs')).firstPass }));
    const admins = new Set(adminEmails.map((e) => String(e).toLowerCase()));

    async function all(query, map) { const out = []; for await (const d of query.stream()) out.push(map(d)); return out; }
    const prefix = `artifacts/${appId}/`;

    // Everything that names a uid and counts toward the totals, grouped by uid.
    async function read() {
        const [profiles, sessions, scores, feedback, events, accounts] = await Promise.all([
            all(root.collection('users'), (d) => ({ uid: d.id, ...d.data() })),
            all(root.collection('sessions'), (d) => d.data()),
            all(db.collectionGroup('game_scores'), (d) => (d.ref.path.startsWith(prefix) ? { uid: d.ref.parent.parent.id, ...d.data() } : null)).then((l) => l.filter(Boolean)),
            all(root.collection('course_feedback'), (d) => d.data()),
            all(root.collection('events').where('event', '==', 'choice'), (d) => d.data()),
            listAccounts(),
        ]);
        const R = new Map();
        const rec = (uid) => R.get(uid) || R.set(uid, { uid, profile: null, account: null, sessions: [], scores: [], feedback: [], events: [], teacherRows: 0, testRows: 0 }).get(uid);
        profiles.forEach((p) => { rec(p.uid).profile = p; });
        accounts.forEach((a) => { rec(a.uid).account = a; });
        const add = (list, key) => list.forEach((x) => {
            if (!x || typeof x.uid !== 'string' || !x.uid) return;
            const r = rec(x.uid);
            if (teacherRow(x)) { r.teacherRows++; return; }
            if (testRow(x)) { r.testRows++; return; }
            r[key].push(x);
        });
        add(sessions, 'sessions'); add(scores, 'scores'); add(feedback, 'feedback'); add(events, 'events');
        return { records: [...R.values()], docsRead: profiles.length + sessions.length + scores.length + feedback.length + events.length + accounts.length };
    }
    async function listAccounts() {
        const out = []; let token;
        do {
            const page = await auth.listUsers(1000, token);
            page.users.forEach((u) => out.push({ uid: u.uid, email: u.email ? u.email.toLowerCase() : '', createdMs: toMs(u.metadata && u.metadata.creationTime) }));
            token = page.pageToken;
        } while (token);
        return out;
    }

    // Why a record is never touched (and never counted), or null.
    function keptBecause(r) {
        if (r.account && r.account.email && admins.has(r.account.email)) return 'admin';
        if ((r.profile && r.profile.role === 'teacher') || r.teacherRows > 0) return 'teacher';
        if ((r.profile && r.profile.isTest === true) || r.testRows > 0) return 'test';
        return null;
    }
    function accountAgeMs(r) {
        const times = [r.account && r.account.createdMs, r.profile && toMs(r.profile.createdAt)];
        r.sessions.forEach((s) => times.push(toMs(s.startedAt) || toMs(s.lastSeenAt)));
        r.scores.forEach((s) => times.push(toMs(s.lastUpdated)));
        r.feedback.forEach((f) => times.push(toMs(f.timestamp)));
        r.events.forEach((e) => times.push(toMs(e.ts)));
        const t = times.filter((x) => x > 0);
        return t.length ? Math.min(...t) : 0;
    }

    /* Who is expired. Pure over what read() returned. */
    function classify(records, M, nowMs = now()) {
        const cutoff = nowMs - WINDOW_DAYS * DAY;
        const out = { cutoff, scanned: records.length, expired: [], inactive: 0, neverActed: 0, keptTeachers: 0, keptTest: 0, keptAdmins: 0, unknownAge: 0 };
        for (const r of records) {
            const why = keptBecause(r);
            if (why === 'admin') { out.keptAdmins++; continue; }
            if (why === 'teacher') { out.keptTeachers++; continue; }
            if (why === 'test') { out.keptTest++; continue; }
            const last = M.lastActionMs({ sessions: r.sessions, scores: r.scores });
            if (last) { if (last < cutoff) { out.expired.push({ r, kind: 'inactive' }); out.inactive++; } continue; }
            const age = accountAgeMs(r);
            if (!age) { out.unknownAge++; continue; }
            if (age < cutoff) { out.expired.push({ r, kind: 'neverActed' }); out.neverActed++; }
        }
        return out;
    }

    // The totals of everything stored now (the `live` document's content).
    function liveTotals(records, S) {
        const t = emptyTotals();
        records.forEach((r) => { if (!keptBecause(r)) addInto(t, contribution(r, S)); });
        return t;
    }

    async function writeLive(records, S, by) {
        const t = liveTotals(records, S), asOf = now();
        await A.doc('live').set({ ...t, asOf, by, updatedAt: FieldValue.serverTimestamp() });
        return { totals: t, asOf };
    }

    /* BACKFILL: compute the totals from everything stored and (unless a dry run) write
       insider_alltime/live. Replaces the document, so running it twice gives the same totals. */
    async function backfill({ dryRun = true, by = 'backfill' } = {}) {
        const S = await shared();
        const { records, docsRead } = await read();
        const totals = liveTotals(records, S);
        let asOf = null;
        if (!dryRun) ({ asOf } = await writeLive(records, S, by));
        const folded = (await A.doc('folded').get()).data() || null;
        return { dryRun, docsRead, asOf, live: totals, folded: folded ? stripMeta(folded) : emptyTotals(), allTime: sumTotals(stripMeta(folded || {}), totals) };
    }

    /* SWEEP: find the expired students; unless a dry run, purge each one (the audited
       purgeUser of admin-users.js) and then add its contribution to insider_alltime/folded.
       Afterwards insider_alltime/live is recomputed, if a backfill has written it. */
    /* CONTACT RECORDS (CH1, AA-184). teacher_contacts is what the team logged about contacting a
       teacher. Teachers' accounts never expire, but these notes follow the same 2 years, counted
       from the contact itself. Only counted in preview, like everything else here. */
    async function oldContacts(cutoffMs, { dryRun }) {
        const old = await root.collection('teacher_contacts').where('at', '<', new Date(cutoffMs)).get();
        if (dryRun || old.empty) return { contacts: old.size, contactsDeleted: 0 };
        let contactsDeleted = 0;
        const writer = db.bulkWriter();
        old.docs.forEach((d) => { writer.delete(d.ref).then(() => { contactsDeleted++; }, (e) => { log.error('retention: a contact record was not deleted', e); }); });
        await writer.close();
        return { contacts: old.size, contactsDeleted };
    }

    // Did this student save a place, or finish something, since the cutoff? Read only for those
    // classify() calls expired.
    async function savedSince(uid, cutoffMs) {
        const snap = await root.collection('users').doc(uid).collection('module_progress').get();
        return snap.docs.some((d) => Math.max(toMs(d.get('lastUpdated')), toMs(d.get('lastFinishedAt'))) >= cutoffMs);
    }

    async function sweep({ dryRun = true, by = 'schedule' } = {}) {
        const S = await shared();
        const { records } = await read();
        const c = classify(records, S.M);
        const expired = [];
        for (const x of c.expired) { if (await savedSince(x.r.uid, c.cutoff)) c[x.kind]--; else expired.push(x); }
        c.expired = expired;
        let documents = 0, deleted = 0, foldedStudents = 0, failed = 0;
        for (const { r } of c.expired) {
            if (dryRun) { documents += (await purgeUser(r.uid, { dryRun: true })).documents; continue; }
            const contrib = contribution(r, S);   // computed before the records go
            try {
                const res = await purgeUser(r.uid, { dryRun: false });
                documents += res.documents; deleted++;
            } catch (e) { failed++; log.error('retention: a purge failed; its contribution was not folded', e); continue; }
            await A.doc('folded').set({ ...asIncrements(contrib, FieldValue), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
            foldedStudents += contrib.students;
        }
        const contacts = await oldContacts(c.cutoff, { dryRun });
        let liveRefreshed = false;
        if (!dryRun && (await A.doc('live').get()).exists) {
            const again = await read();
            await writeLive(again.records, S, `after ${by}`);
            liveRefreshed = true;
        }
        return {
            dryRun, cutoff: isoDay(c.cutoff), scanned: c.scanned, expired: c.expired.length,
            inactive: c.inactive, neverActed: c.neverActed, documents, deleted, failed, foldedStudents,
            keptTeachers: c.keptTeachers, keptTest: c.keptTest, keptAdmins: c.keptAdmins, unknownAge: c.unknownAge, liveRefreshed, ...contacts,
        };
    }

    async function getMode() {
        const snap = await configRef.get();
        const m = snap.exists ? snap.get('mode') : null;
        return MODES.includes(m) ? m : 'preview';
    }

    function reportText(r, { mode, by, allTime, liveAsOf }) {
        const lines = [];
        lines.push(mode === 'delete' ? `Allgood Academy data retention (${by}): DELETE mode, records were removed.` : `Allgood Academy data retention (${by}): PREVIEW mode, nothing was deleted.`);
        lines.push('');
        lines.push(`The rule: a student record with no learning action for 2 years (since ${r.cutoff}) is removed.`);
        lines.push('');
        lines.push(mode === 'delete' ? `Removed: ${r.deleted.toLocaleString('en-US')} student record(s) (${r.documents.toLocaleString('en-US')} document(s)).` : `These ${r.expired.toLocaleString('en-US')} student record(s) would be removed (${r.documents.toLocaleString('en-US')} document(s)):`);
        lines.push(`  ${r.inactive.toLocaleString('en-US')} whose last learning action was more than 2 years ago`);
        lines.push(`  ${r.neverActed.toLocaleString('en-US')} with no learning action and an account older than 2 years`);
        if (r.failed) lines.push(`  ${r.failed} could not be removed (see the retentionMonthly function log); they are tried again next month.`);
        lines.push(mode === 'delete' ? `Also removed: ${r.contactsDeleted.toLocaleString('en-US')} teacher contact record(s) (Insider's Contact history) from more than 2 years ago.` : `Also: ${r.contacts.toLocaleString('en-US')} teacher contact record(s) (Insider's Contact history) from more than 2 years ago would be removed.`);
        lines.push('');
        lines.push(`Never touched: ${r.keptTeachers} teacher(s), ${r.keptTest} test account(s), ${r.keptAdmins} admin(s). Records scanned: ${r.scanned.toLocaleString('en-US')}.`);
        if (allTime) lines.push(`Anonymous all-time totals kept: ${allTime.students.toLocaleString('en-US')} student(s) served${liveAsOf ? ` (as of ${isoDay(liveAsOf)})` : ''}.`);
        else lines.push('The anonymous all-time totals have not been backfilled yet: Insider > Ops > Data health > Retention.');
        lines.push('');
        lines.push(mode === 'delete' ? 'This run is in Insider > Ops > Audit log.' : 'To start deleting, switch Retention to Delete in Insider > Ops > Data health: https://allgoodacademy.com/insider/#/health');
        return lines.join('\n');
    }
    const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    /* THE MONTHLY RUN. Reads the mode, sweeps, writes one audit row (counts only) and the
       last run on config/retention, and emails the summary through Postmark. */
    async function monthly({ by = 'monthly schedule', mode: forced = null } = {}) {
        const mode = forced && MODES.includes(forced) ? forced : await getMode();
        const r = await sweep({ dryRun: mode !== 'delete', by });
        const [liveSnap, foldedSnap] = await Promise.all([A.doc('live').get(), A.doc('folded').get()]);
        const allTime = liveSnap.exists ? sumTotals(stripMeta(foldedSnap.data() || {}), stripMeta(liveSnap.data())) : null;
        const text = reportText(r, { mode, by, allTime, liveAsOf: liveSnap.exists ? liveSnap.get('asOf') : null });
        const subject = mode === 'delete'
            ? `Allgood Academy retention: ${r.deleted} student record(s) removed`
            : `Allgood Academy retention preview: ${r.expired} student record(s) would be removed`;
        let emailed = false;
        if (send) {
            try {
                await send({ to, fromName: 'Allgood Academy', subject, text, html: `<pre style="font:14px/1.5 system-ui,sans-serif;white-space:pre-wrap">${escHtml(text)}</pre>`, tag: SUBJECT_TAG });
                emailed = true;
            } catch (e) { log.error('retention: the summary email failed', e); }
        }
        const counts = { expired: r.expired, inactive: r.inactive, neverActed: r.neverActed, deleted: r.deleted, documents: r.documents, failed: r.failed, keptTeachers: r.keptTeachers, keptTest: r.keptTest, keptAdmins: r.keptAdmins, scanned: r.scanned, contacts: r.contacts, contactsDeleted: r.contactsDeleted };
        // One audit row per run: counts only (targetUids stays empty on purpose).
        await root.collection('admin_audit').add({ action: 'retentionMonthly', targetUids: [], fieldsChanged: [], by, at: FieldValue.serverTimestamp(), mode, dryRun: mode !== 'delete', ...counts, emailed });
        await configRef.set({ lastRun: { at: FieldValue.serverTimestamp(), atMs: now(), by, mode, cutoff: r.cutoff, ...counts, emailed } }, { merge: true });
        log.info(`retention: ${mode} by ${by}; expired=${r.expired} deleted=${r.deleted} emailed=${emailed}`);
        return { mode, ...r, emailed, subject, text };
    }

    return { monthly, sweep, backfill, classify, read, getMode, reportText };
}

function stripMeta(d) {
    const { asOf, by, updatedAt, ...t } = d || {};   // eslint-disable-line no-unused-vars
    return t;
}

module.exports = { createRetention, contribution, emptyTotals, sumTotals, addInto, answerKey, safeKey, WINDOW_DAYS, MODES };
