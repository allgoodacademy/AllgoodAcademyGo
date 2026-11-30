// Scheduled upkeep (2026-11-28): the two retention jobs William used to need a terminal or a
// GitHub workflow for, as Cloud Functions.
//
//   prune   activity logs past the retention window (the port of scripts/prune-telemetry.js):
//           events (by ts), sessions (by lastSeenAt), course_feedback and topic_selections
//           (by timestamp), and page-view counters (by day).
//   guests  student accounts with no activity inside the window (the port of
//           scripts/delete-guest-accounts.js --inactive-days): the sign-in account and every
//           record tied to the uid. NEVER a teacher, never an admin, never a test account
//           (those are managed by hand in Insider > Users).
//
// THE WINDOW is the privacy policy's: 2 years (730 days) of no activity. Neither job accepts
// a shorter one.
//
// DRY BY DEFAULT. The schedule (monthly) only ever counts, and emails the report to
// learning@. Deleting happens only from Insider > Tools > Upkeep, where an admin types the
// confirmation; that run is audited (admin_audit) and emailed too.
'use strict';

const DAY = 86400000;
const WINDOW_DAYS = 730;
const PRUNE = [
    { name: 'events', field: 'ts', what: 'Event log (module opens, choices, completions)' },
    { name: 'sessions', field: 'lastSeenAt', what: 'Module visits (time on task, steps reached)' },
    { name: 'course_feedback', field: 'timestamp', what: 'Star ratings and comments' },
    { name: 'topic_selections', field: 'timestamp', what: 'Comms topic picks' },
];

function createUpkeep({ db, auth, appId, Timestamp, purgeUser, adminEmails, sendMail, to, from, now = Date.now, log = console }) {
    const root = db.collection('artifacts').doc(appId);
    const iso = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : '—');

    async function prune({ dryRun = true, days = WINDOW_DAYS } = {}) {
        if (!(days >= WINDOW_DAYS)) throw new Error(`The retention window cannot be shorter than ${WINDOW_DAYS} days.`);
        const cutoffMs = now() - days * DAY, cutoff = Timestamp.fromMillis(cutoffMs);
        const rows = [];
        for (const c of PRUNE) {
            const col = root.collection(c.name);
            const oldestSnap = await col.orderBy(c.field, 'asc').limit(1).get();
            const oldest = oldestSnap.empty ? 0 : (oldestSnap.docs[0].get(c.field) && oldestSnap.docs[0].get(c.field).toMillis ? oldestSnap.docs[0].get(c.field).toMillis() : 0);
            let past = 0, deleted = 0;
            const writer = dryRun ? null : db.bulkWriter();
            for await (const d of col.where(c.field, '<', cutoff).stream()) { past++; if (writer) { writer.delete(d.ref); deleted++; } }
            if (writer) await writer.close();
            rows.push({ name: c.name, what: c.what, past, deleted, oldest });
        }
        // Page-view and article counters (AA-41) carry a day string, not a timestamp.
        for (const [name, what] of [['pageviews_daily', 'Page-view counters'], ['article_daily', 'Article counters (How I build)']]) {
            const cutDay = iso(cutoffMs); let past = 0, deleted = 0;
            const writer = dryRun ? null : db.bulkWriter();
            for await (const d of root.collection(name).where('day', '<', cutDay).stream()) { past++; if (writer) { writer.delete(d.ref); deleted++; } }
            if (writer) await writer.close();
            rows.push({ name, what, past, deleted, oldest: 0 });
        }
        return { job: 'prune', dryRun, days, cutoff: iso(cutoffMs), rows, past: rows.reduce((a, r) => a + r.past, 0), deleted: rows.reduce((a, r) => a + r.deleted, 0) };
    }

    async function guests({ dryRun = true, days = WINDOW_DAYS } = {}) {
        if (!(days >= WINDOW_DAYS)) throw new Error(`The retention window cannot be shorter than ${WINDOW_DAYS} days.`);
        const cutoffMs = now() - days * DAY;
        let scanned = 0, accounts = 0, documents = 0, keptTeachers = 0, keptTest = 0, token;
        do {
            const page = await auth.listUsers(1000, token);
            for (const u of page.users) {
                scanned++;
                const m = u.metadata || {};
                const last = Math.max(...[m.lastRefreshTime, m.lastSignInTime, m.creationTime].filter(Boolean).map((t) => new Date(t).getTime()), 0);
                if (!last || last >= cutoffMs) continue;
                if (u.email && adminEmails.includes(u.email.toLowerCase())) continue;
                const snap = await root.collection('users').doc(u.uid).get();
                const p = snap.exists ? snap.data() : {};
                if (p.role === 'teacher') { keptTeachers++; continue; }
                if (p.isTest === true) { keptTest++; continue; }
                // A profile touched inside the window (lastLogin) is not inactive, whatever Auth says.
                if (p.lastLogin && p.lastLogin.toMillis && p.lastLogin.toMillis() >= cutoffMs) continue;
                const r = await purgeUser(u.uid, { dryRun });
                accounts++; documents += r.documents;
            }
            token = page.pageToken;
        } while (token);
        return { job: 'guests', dryRun, days, cutoff: iso(cutoffMs), scanned, accounts, documents, keptTeachers, keptTest };
    }

    function reportText(results, { by }) {
        const lines = [`Allgood Academy upkeep report (${by})`, ''];
        for (const r of results) {
            lines.push(r.dryRun ? `== ${r.job === 'prune' ? 'Activity logs' : 'Inactive student accounts'}: REPORT ONLY, nothing was deleted ==` : `== ${r.job === 'prune' ? 'Activity logs' : 'Inactive student accounts'}: LIVE RUN, data was deleted ==`);
            lines.push(`Window: ${r.days} days with no activity (the privacy policy's 2 years). Cutoff: ${r.cutoff}.`);
            if (r.job === 'prune') {
                for (const row of r.rows) lines.push(`  ${row.what}: ${row.past.toLocaleString()} past the window${r.dryRun ? '' : `, ${row.deleted.toLocaleString()} deleted`}${row.oldest ? ` (oldest kept: ${iso(row.oldest)})` : ''}`);
                lines.push(`  Total: ${r.past.toLocaleString()} record(s) past the window.`);
            } else {
                lines.push(`  ${r.accounts.toLocaleString()} student account(s) with no activity since ${r.cutoff} (${r.documents.toLocaleString()} document(s))${r.dryRun ? ' would be deleted' : ' deleted'}.`);
                lines.push(`  Scanned ${r.scanned.toLocaleString()} sign-in accounts. Left alone: ${r.keptTeachers} teacher(s), ${r.keptTest} test account(s).`);
            }
            lines.push('');
        }
        lines.push(results.every((r) => r.dryRun) ? 'To delete what is past the window: Insider > Tools > Upkeep > Run for real. https://allgoodacademy.com/insider/#/tools' : 'This run is recorded in Insider > Tools > Audit log.');
        return lines.join('\n');
    }

    // jobs: ['prune', 'guests'] (either or both). Always emails the report.
    async function run({ jobs = ['prune', 'guests'], dryRun = true, by = 'schedule' } = {}) {
        const results = [];
        if (jobs.includes('prune')) results.push(await prune({ dryRun }));
        if (jobs.includes('guests')) results.push(await guests({ dryRun }));
        const text = reportText(results, { by });
        let emailed = false;
        try {
            await sendMail({ from, to, subject: dryRun ? 'Allgood Academy upkeep report (nothing deleted)' : 'Allgood Academy upkeep: data was deleted', text });
            emailed = true;
        } catch (e) { log.error('upkeep: the report email failed', e); }
        log.info(`upkeep: ${jobs.join('+')} ${dryRun ? 'dry run' : 'LIVE'} by ${by}; emailed=${emailed}`);
        return { results, text, emailed };
    }

    return { run, prune, guests, reportText };
}

module.exports = { createUpkeep, WINDOW_DAYS };
