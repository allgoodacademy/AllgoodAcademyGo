#!/usr/bin/env node
// Read-only: which classes would get a rescue note today (RN1, AA-182; functions/rescue-notes.js),
// using the function's own code with dryRun on. Sends nothing and writes nothing. Prints counts and
// one line per class with only its age in weekdays and what was decided: never a name, email, uid
// or class code, because this repo's Actions logs are public.
//
//   node scripts/rescue-note-dry-run.js      (needs functions/ installed: npm ci --prefix functions)
//
// Needs a service account via GOOGLE_APPLICATION_CREDENTIALS. From GitHub: Actions → "Rescue note
// dry run" → Run workflow.
'use strict';
const path = require('node:path');
const fn = (m) => require(require.resolve(m, { paths: [path.join(__dirname, '../functions')] }));
const { initializeApp, applicationDefault } = fn('firebase-admin/app');
const { getFirestore, FieldValue } = fn('firebase-admin/firestore');
const { getAuth } = fn('firebase-admin/auth');
const { createRescueNotes, STARTS_ON } = require('../functions/rescue-notes');

const APP_ID = 'allgood-academy';
const refuse = async () => { throw new Error('a dry run never sends'); };

async function main() {
    initializeApp({ credential: applicationDefault(), projectId: APP_ID });
    const db = getFirestore();
    const notes = async () => (await db.collection('artifacts').doc(APP_ID).collection('rescue_notes').count().get()).data().count;
    const before = await notes();
    // The function's own log lines can name a uid when a lookup fails: count those, don't print them.
    let problems = 0;
    const log = { info() {}, warn() { problems++; }, error() { problems++; } };
    const out = await createRescueNotes({ db, auth: getAuth(), appId: APP_ID, send: refuse, offUrl: 'https://example.invalid/', getLinkKey: () => 'dry-run', FieldValue, log }).run({ by: 'dry-run', dryRun: true });
    const after = await notes();
    console.log(`Rescue note dry run, ${out.day} (New York). Sending starts ${STARTS_ON}.`);
    console.log(`Classes made in the last 45 days: ${out.classes}. Would get a note today: ${out.wouldSend}. Sent: ${out.sent}. Failed lookups: ${out.failed}. Problems logged: ${problems}.`);
    console.log(`Skipped: ${JSON.stringify(out.skipped)}`);
    out.rows.sort((a, b) => a.weekdays - b.weekdays || a.result.localeCompare(b.result)).forEach((r) => console.log(`  ${String(r.weekdays).padStart(2)} weekdays old: ${r.result}`));
    console.log(`rescue_notes documents: ${before} before, ${after} after.`);
    if (out.sent || before !== after || !out.dryRun) throw new Error('the dry run was not dry');
}
main().catch((e) => { console.error(`Dry run failed: ${e.code || ''} ${String(e.message).split('\n')[0]}`); process.exit(1); });
