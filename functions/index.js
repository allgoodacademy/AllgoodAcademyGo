// Cloud Functions for allgood-academy (2nd gen, Node 22).
//
// stripeWebhook — Stripe calls this after a payment; it turns Mission Control Pro on.
//   URL once deployed: https://us-central1-allgood-academy.cloudfunctions.net/stripeWebhook
//   Secret:            firebase functions:secrets:set STRIPE_WEBHOOK_SECRET   (Stripe's whsec_…)
// The behaviour lives in stripe-webhook.js; this file only wires it to an HTTPS endpoint.
//
// espanolIdeaEmail — when an adult-facing form writes a message (artifacts/allgood-academy/
//   messages: the Español hub's "¿A dónde vamos después?" box, or /js/contact-form.js on Home,
//   About and For teachers), email it to learning@. Student portals' messages are not emailed.
//   AA-126: it scores each one first (spam-score.js); likely spam is flagged spam + isTest and not emailed.
//   The name stays Español-only for history: renaming would delete and recreate the function.
//   Sends through Gmail SMTP as learning@allgoodacademy.com with an app password:
//   Secret: GMAIL_APP_PASSWORD (set by the Deploy functions workflow from the GitHub secret of
//   the same name; until that exists the workflow deploys stripeWebhook only).
//   Behaviour lives in espanol-idea-email.js.
//
// adminCreateUser / adminUpdateUser / adminSetPassword / adminSendPasswordReset /
// adminDeleteUsers / adminDeleteClass — Insider's "Manage users" and "Delete a class" (callable; admin allowlist + verified email,
//   checked inside admin-users.js). adminSendPasswordReset mails through the same Gmail SMTP
//   secret as espanolIdeaEmail. Each writes admin_audit. Behaviour lives in admin-users.js.
//
// insiderRollup (Monday and Thursday 09:00 UTC; AA-112 RB1, was hourly) / adminRefreshRollup
//   (callable, Insider's "Refresh now") — reads every document and writes insider_summary/*,
//   insider_daily/{date} and class_summary/{code} (rollups.js). The schedule needs the Cloud
//   Scheduler API enabled on the project. A run reads ~60k documents, so it is not hourly.
//
// adminNewUsers (callable, Insider's Today → New users; AA-112) — the accounts made in the
//   last 14 days, live: Firebase Auth's listUsers plus one profile read each, capped at 100
//   (new-users.js). Never reads a whole collection.
//
// upkeepReport (monthly) / adminRunUpkeep (callable, Insider > Tools > Upkeep) — the retention
//   jobs (upkeep.js): activity logs and inactive student accounts past the policy's 2 years.
//   The schedule only ever counts and emails the report to learning@; deleting needs an admin
//   to type the confirmation in Insider.
//
// retentionMonthly (monthly) / adminRetention (callable, Insider > Ops > Data health) — the
//   automatic 2-year cleanup with anonymous all-time totals (retention.js, AA-86). Reads
//   config/retention.mode: 'preview' (the default) deletes nothing and emails what would go;
//   'delete' purges each expired student after folding them into insider_alltime/folded.
//   Emails a counts-only summary through Postmark; writes one admin_audit row per run.
//
// channelPull (daily) / adminPullChannels (callable, Insider > Channels > Pull now) — GA4,
//   YouTube and Meta numbers into channels_daily (channel-pulls.js). Secrets GA_SA_KEY,
//   YT_OAUTH_REFRESH and META_PAGE_TOKEN; the Deploy functions workflow creates each as the
//   placeholder "unset" until its GitHub secret exists, and a source whose secret is unset is
//   skipped and logged. Setup: docs/insider-analytics.md, "Automated pulls".
//
// The same daily run first sweeps the live ballots a class left behind (live-sweep.js, AA-188).
//
// adminUpdateMessages / adminMessageTeachers (AA-75) — Insider's Inbox actions (batch delete,
//   mark as test, the readAt read flag) and Message teachers (an in-app notice in a teacher's
//   Comms, plus email through Postmark's broadcast stream to teachers who opted in to product
//   updates; the unsubscribe link is weeklyReportOff with k=updates). Teachers only, never a
//   student. Admin allowlist; each call audited. Behaviour lives in teacher-messages.js.
//
// teacherDeleteClass (AA-75) — Mission Control's "Delete class", for the class's own teacher
//   (admin-users.js). Not an admin function.
//
// teacherRemoveStudent (AA-187) — Mission Control's "Remove from class", for the class's own
//   teacher (admin-users.js). Not an admin function.
//
// teacherWelcomeEmail / classCodeEmail / weeklyClassReport / weeklyReportOff (AA-40) — the
//   teacher service emails: welcome when an account becomes a real teacher, the class code at
//   their first class, a Friday class report (Fridays 3 PM New York, skipped when nobody
//   played; one-click off). Sent through Postmark, NEVER the learning@ Gmail account:
//   Secrets POSTMARK_SERVER_TOKEN (copied from the GitHub secret of the same name, else the
//   placeholder "unset", which sends nothing) and EMAIL_LINK_KEY (signs the off link; the
//   Deploy functions workflow generates it once). Students never get email. Behaviour lives in
//   teacher-emails.js, weekly-report.js, email-templates.js and postmark.js.
//
// rescueNotes (AA-182; Tuesday to Thursday 7:30 AM New York) — one note, by email and in Comms, to
//   a teacher whose class has had no students for three weekdays. Sends nothing before the date in
//   rescue-notes.js STARTS_ON. Its off link is weeklyReportOff with k=help. Same two secrets.
//
// Test accounts (AA-169): teacherWelcomeEmail's trigger also sets isTest on a profile whose
//   name or email starts with UAT-TEST / UAT TEST / UATTEST. Behaviour lives in test-mark.js.
//
// HOW A BROWSER (OR STRIPE) REACHES A FUNCTION. Granting allUsers the Cloud Run Invoker role
//   is blocked by the Workspace organisation policy, so nothing here relies on it. After each
//   deploy scripts/ci/cloud-run-access.js turns on "Allow public access" (the invoker IAM
//   check disabled) on every HTTPS and callable function's service, found by trigger type.
//   The webhook is declared `invoker: 'private'` so the deploy does not try allUsers for it.
//   A CALLABLE cannot be declared that way (the SDK has no such option for onCall), so the
//   deploy still tries allUsers the first time one is created and reports "Failed to set
//   invoker"; the workflow accepts that one error and nothing else. Each function then does
//   its own check: the admin allowlist for the callables, Stripe's signature for the webhook.
//
// WHO THE ADMIN FUNCTIONS RUN AS. Creating, re-passwording and deleting sign-in accounts
//   needs Firebase Auth admin, which the default compute service account does not have. When
//   the dedicated account insider-admin@ exists, the deploy workflow sets INSIDER_ADMIN_SA and
//   the admin* functions run as it (ADMIN_RUN_AS below); until then they run as the default
//   account. Setup: docs/insider-analytics.md, "Deploying the functions".
'use strict';

const { onRequest, onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createStripeWebhookHandler } = require('./stripe-webhook');
const { createEspanolIdeaHandler, SOURCES: EMAILED_SOURCES } = require('./espanol-idea-email');
const { createAdminUsers, AdminError, isAdmin, ADMIN_EMAILS } = require('./admin-users');
const { createUpkeep } = require('./upkeep');
const { createRetention } = require('./retention');
const { createChannelPulls } = require('./channel-pulls');
const { sweepBallots } = require('./live-sweep');
const { createRollups } = require('./rollups');
const { markTestAccount } = require('./test-mark');
const { onSchedule } = require('firebase-functions/v2/scheduler');

initializeApp();

const APP_ID = 'allgood-academy';
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');
const GMAIL_APP_PASSWORD = defineSecret('GMAIL_APP_PASSWORD');
// Postmark (postmark.js): the teacher emails and the retention summary.
const POSTMARK_SERVER_TOKEN = defineSecret('POSTMARK_SERVER_TOKEN');
const MAILBOX = 'learning@allgoodacademy.com';

// For an onRequest function someone outside calls (Stripe): 'private' means the deploy never
// tries to grant allUsers (the org policy refuses it). Public access is switched on afterwards
// by scripts/ci/cloud-run-access.js. onCall has no such option; see the note at the top.
const BROWSER_CALLED = { invoker: 'private' };
// The dedicated service account for the functions that manage sign-in accounts, when it
// exists (the deploy workflow checks, and sets this). Empty: the default account.
const ADMIN_SA = /^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(process.env.INSIDER_ADMIN_SA || '') ? process.env.INSIDER_ADMIN_SA : '';
const ADMIN_RUN_AS = ADMIN_SA ? { serviceAccount: ADMIN_SA } : {};

let handler = null;
exports.stripeWebhook = onRequest(
    {
        region: 'us-central1',
        secrets: [STRIPE_WEBHOOK_SECRET],
        // A handful of payments a day: keep it small and cheap, and cap runaway scaling.
        memory: '256MiB',
        maxInstances: 2,
        ...BROWSER_CALLED,   // Stripe can't sign in; the signature check is the gate.
    },
    (req, res) => {
        if (!handler) {
            handler = createStripeWebhookHandler({
                db: getFirestore(),
                auth: getAuth(),
                appId: APP_ID,
                getSecret: () => STRIPE_WEBHOOK_SECRET.value(),
                log: logger,
            });
        }
        return handler(req, res);
    },
);

let espanolHandler = null;
exports.espanolIdeaEmail = onDocumentCreated(
    {
        document: `artifacts/${APP_ID}/messages/{msgId}`,
        region: 'us-central1',
        secrets: [GMAIL_APP_PASSWORD],
        memory: '256MiB',
        maxInstances: 1,   // a few messages a week; one instance also keeps the daily cap simple
    },
    async (event) => {
        const data = event.data ? event.data.data() : null;
        if (!data || !EMAILED_SOURCES.includes(data.source)) return;   // cheap exit before any setup
        if (!espanolHandler) {
            const nodemailer = require('nodemailer');
            const transport = nodemailer.createTransport({
                host: 'smtp.gmail.com', port: 465, secure: true,
                auth: { user: MAILBOX, pass: GMAIL_APP_PASSWORD.value().replace(/\s+/g, '') },
            });
            espanolHandler = createEspanolIdeaHandler({
                db: getFirestore(),
                appId: APP_ID,
                sendMail: (opts) => transport.sendMail(opts),
                to: MAILBOX,
                from: `Allgood Academy website <${MAILBOX}>`,
                log: logger,
            });
        }
        await espanolHandler(event.params.msgId, data);
    },
);

// One Gmail SMTP transport for everything that mails from learning@ (lazy: only a function
// that declares the GMAIL_APP_PASSWORD secret can build it).
let mailer = null;
function sendFromMailbox(opts) {
    if (!mailer) {
        const nodemailer = require('nodemailer');
        mailer = nodemailer.createTransport({
            host: 'smtp.gmail.com', port: 465, secure: true,
            auth: { user: MAILBOX, pass: GMAIL_APP_PASSWORD.value().replace(/\s+/g, '') },
        });
    }
    return mailer.sendMail(opts);
}

// ---- Insider > Users: manage users (admin-users.js) -------------------------------------
let adminUsers = null;
function admin() {
    if (!adminUsers) {
        adminUsers = createAdminUsers({
            db: getFirestore(), auth: getAuth(), appId: APP_ID, FieldValue, Timestamp,
            sendMail: sendFromMailbox, from: `Allgood Academy <${MAILBOX}>`, log: logger,
        });
    }
    return adminUsers;
}
// Turns admin-users.js's AdminError into the HttpsError the browser SDK understands; anything
// else is logged and reported as a plain internal error (no stack or detail leaves the server).
function adminCallable(name, opts = {}) {
    return onCall({ region: 'us-central1', memory: '256MiB', maxInstances: 2, ...ADMIN_RUN_AS, ...opts }, async (request) => {
        try { return await admin()[name](request); } catch (e) {
            if (e instanceof AdminError) throw new HttpsError(e.code, e.message, e.details);
            logger.error(`admin ${name} failed`, e);
            throw new HttpsError('internal', 'Something went wrong on the server. Check the function log.');
        }
    });
}
exports.adminCreateUser = adminCallable('createUser');
exports.adminUpdateUser = adminCallable('updateUser');
exports.adminSetPassword = adminCallable('setPassword');
exports.adminSendPasswordReset = adminCallable('sendPasswordReset', { secrets: [GMAIL_APP_PASSWORD] });
exports.adminDeleteUsers = adminCallable('deleteUsers', { timeoutSeconds: 300, memory: '512MiB' });
// Insider > People > a student > Activity details (AA-192). A preview unless the caller types DELETE ACTIVITY.
exports.adminSetActivityOff = adminCallable('setActivityOff', { timeoutSeconds: 300, memory: '512MiB' });
// Insider > Tools > Delete a class (AA-69). A preview unless the caller types DELETE <code>.
exports.adminDeleteClass = adminCallable('deleteClass', { timeoutSeconds: 540, memory: '512MiB' });
// Mission Control > Delete class (AA-75). NOT admin-only: the class's own teacher, checked
// inside admin-users.js (teacherDeleteClass). Class-level deletes only, never a student's records.
exports.teacherDeleteClass = adminCallable('teacherDeleteClass', { timeoutSeconds: 300, memory: '512MiB' });
// Mission Control > Students > Remove from class (AA-187). The class's own teacher, checked the
// same way. The membership, extras and rubric marks for that class only.
exports.teacherRemoveStudent = adminCallable('teacherRemoveStudent');

// ---- Insider rollups (rollups.js) ---------------------------------------------------------
let rollups = null;
function rollup() {
    if (!rollups) {
        rollups = createRollups({
            db: getFirestore(), appId: APP_ID, FieldValue, log: logger,
            // ON1 (AA-100): Firebase Auth's account dates for People (listUsers, read only).
            auth: getAuth(),
            // The same registry and the same list-building code Insider's page uses
            // (functions/shared/, kept in step by scripts/sync-functions-shared.js).
            loadCatalog: async () => (await import('./shared/insider-registry.mjs')).buildCatalog(require('./shared/modules-registry.json')),
        });
    }
    return rollups;
}
// ON1: the rollup also lists Auth accounts (read only), so it runs as the account that
// manages sign-in accounts when that exists, like retention.
const ROLLUP_OPTS = { region: 'us-central1', memory: '1GiB', timeoutSeconds: 540, maxInstances: 1, ...ADMIN_RUN_AS };
// AA-112 (RB1): twice a week. Every run reads every document (~60k), and hourly runs used up the
// read budget; Insider's Refresh now runs it on demand.
const ROLLUP_SCHEDULE = '0 9 * * 1,4';
// One run at a time in this instance (maxInstances 1): a second Refresh now, or the schedule
// firing while a refresh runs, waits for the run in progress and gets its result.
let rollupInFlight = null;
function runRollupOnce(args) {
    if (!rollupInFlight) rollupInFlight = rollup().run(args).finally(() => { rollupInFlight = null; });
    return rollupInFlight;
}
exports.insiderRollup = onSchedule({ ...ROLLUP_OPTS, schedule: ROLLUP_SCHEDULE, timeZone: 'Etc/UTC', retryCount: 0 }, async () => {
    await runRollupOnce({ by: 'schedule' });
});
exports.adminRefreshRollup = onCall(ROLLUP_OPTS, async (request) => {
    if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Admins only.');
    try { return await runRollupOnce({ by: request.auth.token.email.toLowerCase(), full: !!(request.data && request.data.full) }); } catch (e) {
        logger.error('adminRefreshRollup failed', e);
        throw new HttpsError('internal', 'The rollup did not finish. Check the function log.');
    }
});

// ---- Insider > Today > New users (new-users.js, AA-112) -----------------------------------
let newUsersReader = null;
exports.adminNewUsers = onCall({ region: 'us-central1', memory: '256MiB', timeoutSeconds: 60, maxInstances: 2, ...ADMIN_RUN_AS }, async (request) => {
    if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Admins only.');
    try {
        if (!newUsersReader) newUsersReader = require('./new-users').createNewUsers({ db: getFirestore(), auth: getAuth(), appId: APP_ID });
        return await newUsersReader.list();
    } catch (e) {
        logger.error('adminNewUsers failed', e);
        throw new HttpsError('internal', 'Could not list new accounts. Check the function log.');
    }
});

// ---- Retention with anonymous all-time totals (retention.js, AA-86) -------------------------
let retentionJobs = null;
function retention() {
    if (!retentionJobs) {
        retentionJobs = createRetention({
            db: getFirestore(), auth: getAuth(), appId: APP_ID, FieldValue, log: logger,
            purgeUser: (uid, opts) => admin().purgeUser(uid, opts), adminEmails: ADMIN_EMAILS,
            // The summary goes through Postmark (sendEmail below), never the learning@ Gmail account.
            send: (msg) => sendEmail(msg), to: MAILBOX,
        });
    }
    return retentionJobs;
}

// ---- Scheduled upkeep (upkeep.js) -----------------------------------------------------------
let upkeepJobs = null;
function upkeep() {
    if (!upkeepJobs) {
        upkeepJobs = createUpkeep({
            db: getFirestore(), appId: APP_ID, Timestamp, log: logger, retention: retention(),
            sendMail: sendFromMailbox, to: MAILBOX, from: `Allgood Academy <${MAILBOX}>`,
        });
    }
    return upkeepJobs;
}
// The guests job lists and deletes sign-in accounts, so upkeep runs as the admin functions'
// service account too (ADMIN_RUN_AS).
const UPKEEP_OPTS = { region: 'us-central1', memory: '1GiB', timeoutSeconds: 540, maxInstances: 1, secrets: [GMAIL_APP_PASSWORD], ...ADMIN_RUN_AS };
// 07:10 UTC on the 1st of each month. A dry run: it counts, emails the report, deletes nothing.
exports.upkeepReport = onSchedule({ ...UPKEEP_OPTS, schedule: '10 7 1 * *', timeZone: 'Etc/UTC', retryCount: 0 }, async () => {
    await upkeep().run({ dryRun: true, by: 'monthly schedule' });
});
exports.adminRunUpkeep = onCall(UPKEEP_OPTS, async (request) => {
    if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Admins only.');
    const d = request.data || {};
    const jobs = (Array.isArray(d.jobs) ? d.jobs : []).filter((j) => j === 'prune' || j === 'guests');
    if (!jobs.length) throw new HttpsError('invalid-argument', 'Choose prune, guests or both.');
    const live = d.live === true;
    if (live && d.confirm !== 'DELETE') throw new HttpsError('failed-precondition', 'Type DELETE to run this for real.');
    try {
        const out = await upkeep().run({ jobs, dryRun: !live, by: request.auth.token.email.toLowerCase() });
        await admin().auditFor(request, 'adminRunUpkeep', jobs, { dryRun: !live, documents: out.results.reduce((a, r) => a + (r.dryRun ? 0 : (r.deleted || r.documents || 0)), 0), accounts: out.results.reduce((a, r) => a + (r.dryRun ? 0 : (r.accounts || 0)), 0) });
        return { results: out.results, emailed: out.emailed };
    } catch (e) {
        logger.error('adminRunUpkeep failed', e);
        throw new HttpsError('internal', 'Upkeep did not finish. Check the function log.');
    }
});

// It deletes sign-in accounts, so it runs as the admin functions' service account too.
const RETENTION_OPTS = { region: 'us-central1', memory: '1GiB', timeoutSeconds: 540, maxInstances: 1, ...ADMIN_RUN_AS };
// 07:40 UTC on the 1st of each month (after upkeepReport at 07:10). config/retention.mode
// decides: 'preview' (the default) deletes nothing; 'delete' removes the expired students.
exports.retentionMonthly = onSchedule({ ...RETENTION_OPTS, schedule: '40 7 1 * *', timeZone: 'Etc/UTC', retryCount: 0, secrets: [POSTMARK_SERVER_TOKEN] }, async () => {
    await retention().monthly({ by: 'monthly schedule' });
});
// Insider > Ops > Data health > Retention.
//   { action: 'backfill' }                         compute the all-time totals; writes nothing
//   { action: 'backfill', live: true, confirm: 'BACKFILL' }   write insider_alltime/live
//   { action: 'preview' }                          run the monthly job now in preview mode
//                                                  (deletes nothing, emails the summary)
exports.adminRetention = onCall({ ...RETENTION_OPTS, secrets: [POSTMARK_SERVER_TOKEN] }, async (request) => {
    if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Admins only.');
    const d = request.data || {}, by = request.auth.token.email.toLowerCase();
    if (d.action !== 'backfill' && d.action !== 'preview') throw new HttpsError('invalid-argument', 'Choose backfill or preview.');
    const live = d.action === 'backfill' && d.live === true;
    if (live && d.confirm !== 'BACKFILL') throw new HttpsError('failed-precondition', 'Type BACKFILL to write the totals.');
    try {
        if (d.action === 'preview') {
            const out = await retention().monthly({ by, mode: 'preview' });
            return { mode: out.mode, expired: out.expired, inactive: out.inactive, neverActed: out.neverActed, documents: out.documents, keptTeachers: out.keptTeachers, keptTest: out.keptTest, keptAdmins: out.keptAdmins, contacts: out.contacts, scanned: out.scanned, cutoff: out.cutoff, emailed: out.emailed };
        }
        const out = await retention().backfill({ dryRun: !live, by });
        await admin().auditFor(request, 'adminRetentionBackfill', [], { dryRun: !live, students: out.live.students, docsRead: out.docsRead });
        return { dryRun: out.dryRun, asOf: out.asOf, docsRead: out.docsRead, live: out.live, folded: out.folded, allTime: out.allTime };
    } catch (e) {
        logger.error('adminRetention failed', e);
        throw new HttpsError('internal', 'Retention did not finish. Check the function log.');
    }
});

// ---- Automated channel pulls (channel-pulls.js) ----------------------------------------------
const GA_SA_KEY = defineSecret('GA_SA_KEY');
const YT_OAUTH_REFRESH = defineSecret('YT_OAUTH_REFRESH');
const META_PAGE_TOKEN = defineSecret('META_PAGE_TOKEN');
const PULL_SECRETS = { GA_SA_KEY, YT_OAUTH_REFRESH, META_PAGE_TOKEN };
let pulls = null;
function channelPulls() {
    if (!pulls) {
        pulls = createChannelPulls({
            db: getFirestore(), appId: APP_ID, FieldValue, log: logger,
            getSecret: (name) => { try { return PULL_SECRETS[name].value(); } catch (e) { return ''; } },
            // An access token for a service-account key, for the GA4 Data API.
            googleToken: async (credentials, scopes) => {
                const { GoogleAuth } = require('google-auth-library');
                const client = await new GoogleAuth({ credentials, scopes }).getClient();
                const t = await client.getAccessToken();
                return t.token || t;
            },
        });
    }
    return pulls;
}
const PULL_OPTS = { region: 'us-central1', memory: '512MiB', timeoutSeconds: 300, maxInstances: 1, secrets: [GA_SA_KEY, YT_OAUTH_REFRESH, META_PAGE_TOKEN] };
// 06:20 UTC every day: yesterday is complete everywhere by then.
exports.channelPull = onSchedule({ ...PULL_OPTS, schedule: '20 6 * * *', timeZone: 'Etc/UTC', retryCount: 0 }, async () => {
    // Teach it live (AA-188): ballots of a class that ended, or that nobody touched for 3 hours,
    // go first, in their own try, so neither job can stop the other. It shares this daily run
    // because every extra schedule costs money. live-sweep.js.
    try { await sweepBallots({ db: getFirestore(), appId: APP_ID, log: logger }); } catch (e) { logger.error('live ballot sweep failed', e); }
    await channelPulls().run({ by: 'daily schedule' });
});
exports.adminPullChannels = onCall(PULL_OPTS, async (request) => {
    if (!isAdmin(request.auth)) throw new HttpsError('permission-denied', 'Admins only.');
    try {
        const back = Math.min(30, Math.max(1, Number((request.data || {}).back) || 3));
        const out = await channelPulls().run({ by: request.auth.token.email.toLowerCase(), back });
        return { status: out.status, written: out.written, days: out.days };
    } catch (e) {
        logger.error('adminPullChannels failed', e);
        throw new HttpsError('internal', 'The pull did not finish. Check the function log.');
    }
});

// ---- Teacher emails (AA-40): teacher-emails.js, weekly-report.js -----------------------------
const EMAIL_LINK_KEY = defineSecret('EMAIL_LINK_KEY');
const secretOr = (s) => { try { return s.value(); } catch (e) { return ''; } };
// The one-click "turn off weekly reports" link points straight at the function.
const WEEKLY_OFF_URL = 'https://us-central1-allgood-academy.cloudfunctions.net/weeklyReportOff';
let postmarkSend = null;
function sendEmail(msg) {
    if (!postmarkSend) {
        const { createPostmarkSender } = require('./postmark');
        postmarkSend = createPostmarkSender({ getToken: () => secretOr(POSTMARK_SERVER_TOKEN), log: logger });
    }
    return postmarkSend(msg);
}
let teacherMail = null;
function teacherEmails() {
    if (!teacherMail) {
        const { createTeacherEmails } = require('./teacher-emails');
        teacherMail = createTeacherEmails({ db: getFirestore(), auth: getAuth(), appId: APP_ID, send: sendEmail, FieldValue, log: logger });
    }
    return teacherMail;
}
const EMAIL_TRIGGER_OPTS = { region: 'us-central1', memory: '256MiB', maxInstances: 5, secrets: [POSTMARK_SERVER_TOKEN] };
// Every profile write lands here (students' too). First the test mark (AA-169, test-mark.js:
// a UAT-TEST name or email sets isTest); then anything that is not a teacher exits at once.
// The name is the welcome email's for history: renaming would delete and recreate the function.
exports.teacherWelcomeEmail = onDocumentWritten({ ...EMAIL_TRIGGER_OPTS, document: `artifacts/${APP_ID}/users/{uid}` }, async (event) => {
    const after = event.data && event.data.after && event.data.after.exists ? event.data.after.data() : null;
    if (!after) return;
    await markTestAccount(event.data.after.ref, after, logger);
    if (after.role !== 'teacher') return;
    const before = event.data.before && event.data.before.exists ? event.data.before.data() : null;
    await teacherEmails().onUserWritten(event.params.uid, before, after);
});
// Waits up to 45 s for the welcome to go first (teacher-emails.js), hence the timeout.
exports.classCodeEmail = onDocumentCreated({ ...EMAIL_TRIGGER_OPTS, timeoutSeconds: 120, document: `artifacts/${APP_ID}/classrooms/{code}` }, async (event) => {
    const data = event.data ? event.data.data() : null;
    if (!data) return;
    await teacherEmails().onClassroomCreated(event.params.code, data);
});

// ---- Insider > Ops > Inbox actions and Message teachers (AA-75): teacher-messages.js -------
let teacherMsgs = null;
function teacherMessages() {
    if (!teacherMsgs) {
        const { createTeacherMessages } = require('./teacher-messages');
        teacherMsgs = createTeacherMessages({
            db: getFirestore(), auth: getAuth(), appId: APP_ID, FieldValue, send: sendEmail, log: logger,
            offUrl: WEEKLY_OFF_URL, getLinkKey: () => secretOr(EMAIL_LINK_KEY),
        });
    }
    return teacherMsgs;
}
function messagesCallable(name, opts = {}) {
    return onCall({ region: 'us-central1', memory: '256MiB', maxInstances: 2, ...opts }, async (request) => {
        try { return await teacherMessages()[name](request); } catch (e) {
            if (e instanceof AdminError) throw new HttpsError(e.code, e.message, e.details);
            logger.error(`${name} failed`, e);
            throw new HttpsError('internal', 'Something went wrong on the server. Check the function log.');
        }
    });
}
// Batch delete, mark as test, and the read flag (readAt) on inbox messages. Admins only.
exports.adminUpdateMessages = messagesCallable('updateMessages');
// William's note to teachers: an in-app notice in their Comms, and email to the opted-in.
// Admins only; refuses any recipient who is not a teacher.
exports.adminMessageTeachers = messagesCallable('messageTeachers', { timeoutSeconds: 300, secrets: [POSTMARK_SERVER_TOKEN, EMAIL_LINK_KEY] });

let weekly = null;
function weeklyReport() {
    if (!weekly) {
        const { createWeeklyReport } = require('./weekly-report');
        weekly = createWeeklyReport({
            db: getFirestore(), auth: getAuth(), appId: APP_ID, send: sendEmail, log: logger,
            offUrl: WEEKLY_OFF_URL, getLinkKey: () => secretOr(EMAIL_LINK_KEY),
            // Mission Control's own code and data (functions/shared/, kept in step with the site
            // by scripts/sync-functions-shared.js).
            loadShared: async () => {
                const [mc, md, plan] = await Promise.all([import('./shared/mc-derive.mjs'), import('./shared/module-data.mjs'), import('./shared/plan-config.mjs')]);
                return { mc: { ...mc, MODULE_DATA: md.MODULE_DATA }, registry: require('./shared/modules-registry.json').modules || [], FREE_STUDENT_LIMIT: plan.FREE_STUDENT_LIMIT };
            },
        });
    }
    return weekly;
}
// Fridays at 3:00 PM New York time (the Cloud Scheduler job keeps to New York across DST).
exports.weeklyClassReport = onSchedule({
    region: 'us-central1', memory: '1GiB', timeoutSeconds: 540, maxInstances: 1, retryCount: 0,
    schedule: '0 15 * * 5', timeZone: 'America/New_York', secrets: [POSTMARK_SERVER_TOKEN, EMAIL_LINK_KEY],
}, async () => {
    await weeklyReport().run({ by: 'friday schedule' });
});
let rescue = null;
exports.rescueNotes = onSchedule({
    region: 'us-central1', memory: '256MiB', timeoutSeconds: 300, maxInstances: 1, retryCount: 0,
    schedule: '30 7 * * 2-4', timeZone: 'America/New_York', secrets: [POSTMARK_SERVER_TOKEN, EMAIL_LINK_KEY],
}, async () => {
    if (!rescue) {
        const { createRescueNotes } = require('./rescue-notes');
        rescue = createRescueNotes({ db: getFirestore(), auth: getAuth(), appId: APP_ID, send: sendEmail, FieldValue, log: logger, offUrl: WEEKLY_OFF_URL, getLinkKey: () => secretOr(EMAIL_LINK_KEY) });
    }
    await rescue.run({ by: 'schedule' });
});
let weeklyOff = null;
exports.weeklyReportOff = onRequest({ region: 'us-central1', memory: '256MiB', maxInstances: 2, secrets: [EMAIL_LINK_KEY], ...BROWSER_CALLED }, (req, res) => {
    if (!weeklyOff) {
        const { createWeeklyReportOff } = require('./weekly-report');
        weeklyOff = createWeeklyReportOff({ db: getFirestore(), appId: APP_ID, getKey: () => secretOr(EMAIL_LINK_KEY), log: logger });
    }
    return weeklyOff(req, res).catch((e) => { logger.error('weeklyReportOff failed', e); res.status(500).send('Something went wrong. Turn the report off in Mission Control instead.'); });
});
