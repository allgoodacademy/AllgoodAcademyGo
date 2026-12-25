// The Friday weekly class report (AA-40, 2026-11-30). Fridays 3:00 PM America/New_York, one
// email per teacher covering all of their classes. Wired in index.js (weeklyClassReport) with
// its one-click off link (weeklyReportOff).
//
// SKIPPED: a teacher whose students did nothing this week (no empty reports), a teacher who
// turned the report off (users/{uid}.weeklyReport === false; default on), anyone
// teacher-emails.js recipientFor() refuses (students, anonymous, save codes, no email), and a NEW
// email-and-password account whose address isn't confirmed yet (AA-213, waitsForConfirm).
//
// THE FIGURES ARE MISSION CONTROL'S. Students are built with the same code the dashboard
// runs (public/mission-control/derive.js, synced to functions/shared/mc-derive.mjs) from the
// same documents it reads; derive.js weekForClass() picks what was played this week and the
// one "Worth five minutes" sentence with Mission Control's own worthFiveMinutes(). Active, finished,
// mastered and time come from public/js/metrics.js (synced to functions/shared/metrics.mjs) through
// derive.js, the same definitions as Insider's rollup (AA-77). The free
// plan's 30-student view applies, exactly as on the dashboard; students past it are only a
// count ("N more students played this week; see everyone with Pro").
//
// ONCE A WEEK. weekly_report_log/{week}_{uid} is created before sending (create() fails when
// it exists), so a retried or overlapping run cannot send twice. Admin-only collection
// (no client rule matches it).
'use strict';

const crypto = require('crypto');
const { weeklyReportEmail } = require('./email-templates');
const { recipientFor, firstNameOf } = require('./teacher-emails');
const { NotConfigured } = require('./postmark');

const DAY = 86400000;
const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : t.seconds ? t.seconds * 1000 : 0);
// The school term a date falls in (Mission Control reads events from the term's start too).
const termStart = (ms) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() >= 7 ? 7 : 0, 1); };

// AA-213: an email-and-password account made from CONFIRM_FROM on gets this report only once its
// address is confirmed; anyone could have typed it. Teachers from before keep getting theirs. "New" is
// any of three dates, since each alone can mislead: an account linked onto an old anonymous
// session keeps that session's creation date, and the consent date is written by the browser
// (welcomeSentAt is ours). A Google account's address is Google's to vouch for.
const CONFIRM_FROM = Date.UTC(2026, 11, 25, 5);   // midnight in New York, the night this shipped
function waitsForConfirm(account, profile, from = CONFIRM_FROM) {
    if (account.emailVerified || (account.providerData || []).some((p) => p.providerId === 'google.com')) return false;
    const made = Date.parse((account.metadata && account.metadata.creationTime) || '') || 0;
    return Math.max(made, toMs(profile.teacherConsent && profile.teacherConsent.acceptedAt), toMs(profile.welcomeSentAt)) >= from;
}

// ---- the one-click off link ---------------------------------------------------------------
// ?u=<uid>&s=<HMAC-SHA256(key, "<kind>-off:" + uid), base64url, 32 chars>. No sign-in: the
// signature is the proof. It can only ever turn ONE email kind off for that one teacher.
// Three kinds share this endpoint (weeklyReportOff), so no new public function is needed:
//   weekly   (default, no k=) the Friday report          → users.weeklyReport = false
//   updates  (k=updates, AA-75) Insider's Message teachers  → users.productUpdates.optedIn = false
//   help     (k=help, AA-182) the rescue note (rescue-notes.js)   → users.helpNotes = false
// A link signed for one kind never verifies as the other.
const OFF_KINDS = {
    weekly: {
        title: 'weekly reports',
        done: '<h1 style="font-size:22px;">Weekly reports are off.</h1><p>You won\'t get the Friday report any more. Your class and Mission Control are unchanged.</p><p>Changed your mind? Turn it back on in <a href="https://allgoodacademy.com/dashboard/#profile">Mission Control</a>, under your profile.</p>',
        patch: () => ({ weeklyReport: false, weeklyReportOffAt: new Date() }),
    },
    updates: {
        title: 'product update emails',
        done: '<h1 style="font-size:22px;">You\'re unsubscribed.</h1><p>You won\'t get product update emails from Allgood Academy any more. Your class, Mission Control and any notes in Comms are unchanged.</p><p>Changed your mind? Turn product updates back on in <a href="https://allgoodacademy.com/dashboard/#profile">Mission Control</a>, under your profile.</p>',
        patch: () => ({ productUpdates: { optedIn: false, source: 'unsubscribe', updatedAt: new Date() } }),
    },
    help: {
        title: 'class help notes',
        done: '<h1 style="font-size:22px;">Class help notes are off.</h1><p>You won\'t get a note when a new class has no students yet. Your class, your other emails and Mission Control are unchanged.</p><p>Changed your mind? Turn them back on in <a href="https://allgoodacademy.com/dashboard/#class">Mission Control</a>, under Emails from us.</p>',
        patch: () => ({ helpNotes: false, helpNotesOffAt: new Date() }),
    },
};
const kindOf = (k) => (k === 'updates' || k === 'help' ? k : 'weekly');
const sign = (key, uid, kind = 'weekly') => crypto.createHmac('sha256', String(key)).update(`${kindOf(kind)}-off:${uid}`).digest('base64url').slice(0, 32);
function offLink(base, key, uid, kind = 'weekly') {
    return `${base}?${kindOf(kind) === 'weekly' ? '' : `k=${kindOf(kind)}&`}u=${encodeURIComponent(uid)}&s=${sign(key, uid, kind)}`;
}
function verifyOff(key, uid, sig, kind = 'weekly') {
    if (!key || key === 'unset' || typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid) || typeof sig !== 'string') return false;
    const want = Buffer.from(sign(key, uid, kind));
    const got = Buffer.from(sig);
    return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const PAGE = (title, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;padding:40px 16px;font-family:Arial,Helvetica,sans-serif;color:#1f2933;background:#fff;"><div style="max-width:520px;margin:0 auto;">${body}
<p style="margin-top:28px;font-size:13px;color:#6b7680;">Allgood Academy · 301 McGill Park Ave NE, Atlanta, GA 30312</p></div></body></html>`;

/* weeklyReportOff (HTTPS, no sign-in). GET shows a page that submits itself (a link
   scanner fetching the URL turns nothing off); POST, from that page or from a mail client's
   List-Unsubscribe-Post one-click, turns that one email kind off on that teacher's own profile. */
function createWeeklyReportOff({ db, appId, getKey, log = console }) {
    return async (req, res) => {
        const q = { ...(req.query || {}), ...(req.body && typeof req.body === 'object' ? req.body : {}) };
        const uid = String(q.u || '');
        const sig = String(q.s || '');
        const kind = kindOf(String(q.k || ''));
        const K = OFF_KINDS[kind];
        res.set('Cache-Control', 'no-store');
        res.set('X-Robots-Tag', 'noindex');
        if (!verifyOff(getKey(), uid, sig, kind)) {
            res.status(400).send(PAGE('Link not recognised', `<h1 style="font-size:22px;">This link didn't work.</h1><p>Turn ${K.title} off in Mission Control instead: <a href="https://allgoodacademy.com/dashboard/#profile">allgoodacademy.com/dashboard</a>, under your profile.</p>`));
            return;
        }
        if (req.method === 'GET') {
            const u = uid.replace(/"/g, '');
            res.status(200).send(PAGE(`Turn off ${K.title}`, `<h1 style="font-size:22px;">Turning off your ${K.title}…</h1>
<form id="f" method="post">${kind === 'weekly' ? '' : `<input type="hidden" name="k" value="${kind}">`}<input type="hidden" name="u" value="${u}"><input type="hidden" name="s" value="${sig.replace(/"/g, '')}">
<button type="submit" style="font-size:16px;padding:10px 16px;border-radius:6px;border:0;background:#1d5f6e;color:#fff;">Turn off ${K.title}</button></form>
<script>document.getElementById('f').submit();</script>`));
            return;
        }
        if (req.method !== 'POST') { res.status(405).send('Method not allowed'); return; }
        const ref = db.collection('artifacts').doc(appId).collection('users').doc(uid);
        const snap = await ref.get();
        if (snap.exists && snap.data().role === 'teacher') {
            await ref.set(K.patch(), { merge: true });
            log.info(`weeklyReportOff: ${kind} turned off for ${uid}`);
        }
        res.status(200).send(PAGE(`${K.title[0].toUpperCase()}${K.title.slice(1)} are off`, K.done));
    };
}

// ---- reading one class, the way Mission Control does --------------------------------------
async function loadClassStudents(root, code, classroom, mc, now, itemFor = null) {
    const [members, legacy, extras] = await Promise.all([
        root.collection('classroom_members').where('classroomCode', '==', code).get(),
        root.collection('users').where('classroomCode', '==', code).where('role', '==', 'student').get(),
        root.collection('classroom_assignments').where('classroomCode', '==', code).get(),
    ]);
    const joinedAt = new Map();
    members.docs.forEach((d) => joinedAt.set(d.data().uid, toMs(d.data().joinedAt) || 1));
    const uids = [...new Set([...members.docs.map((d) => d.data().uid), ...legacy.docs.map((d) => d.id)])]
        .filter((uid) => uid && typeof uid === 'string' && uid !== classroom.teacherUid);
    const extrasByUid = {};
    extras.docs.forEach((d) => { const x = d.data() || {}; const parsed = mc.extrasFromDoc(x); if (parsed && x.uid) extrasByUid[x.uid] = parsed; });
    const since = termStart(now);
    const students = [];
    for (let i = 0; i < uids.length; i += 10) {
        students.push(...await Promise.all(uids.slice(i, i + 10).map(async (uid) => {
            const userDoc = root.collection('users').doc(uid);
            const [rowSnap, scoreSnap, progressSnap, sessSnap, evSnap] = await Promise.all([
                userDoc.get(),
                userDoc.collection('game_scores').get(),
                userDoc.collection('module_progress').get(),
                root.collection('sessions').where('uid', '==', uid).get(),
                root.collection('events').where('uid', '==', uid).get(),
            ]);
            if (!rowSnap.exists) return null;
            const scores = scoreSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
            const attempts = [];
            await Promise.all(scoreSnap.docs.map(async (sd) => {
                const a = await sd.ref.collection('scenario_attempts').get();
                a.docs.forEach((x) => attempts.push({ id: x.id, scoreId: sd.id, gameName: sd.data().gameName, ...x.data() }));
            }));
            const progress = {};
            progressSnap.docs.forEach((d) => { progress[d.id] = d.data(); });
            const sessions = sessSnap.docs.map((d) => d.data());
            const events = evSnap.docs.map((d) => d.data()).filter((x) => toMs(x.ts) >= since);
            const raw = { row: { uid, ...rowSnap.data() }, scores, attempts, progress, sessions, gameSessions: mc.gameSessionsFromTelemetry(sessions), events };
            // itemFor: Quiet / Struggling read assigned stories and simulations as Mission Control does.
            const s = mc.studentFromRaw(raw, mc.assignmentForStudent(classroom, extrasByUid[uid] || null, mc.MODULE_DATA), mc.MODULE_DATA, now, itemFor);
            s.joinedAt = joinedAt.get(uid) || 0;
            return s;
        })));
    }
    return students.filter(Boolean);
}

// ---- the Friday run ---------------------------------------------------------------------
// loadShared: async () => ({ mc: derive + MODULE_DATA, registry: [...], FREE_STUDENT_LIMIT }).
function createWeeklyReport({ db, auth, appId, send, loadShared, offUrl, getLinkKey, now = Date.now, log = console, confirmFrom = CONFIRM_FROM }) {
    const root = db.collection('artifacts').doc(appId);

    async function isPro(uid, t) {
        const snap = await root.collection('teacher_plans').doc(uid).get();
        const d = snap.exists ? snap.data() : {};
        return d.plan === 'pro' && toMs(d.proUntil) > t;
    }

    /* One teacher: their email (or null when nothing was played), without sending. */
    async function reportFor(uid, profile, shared, t) {
        const { mc, registry, FREE_STUDENT_LIMIT } = shared;
        const items = Object.fromEntries(registry.filter((m) => !m.hidden).map((m) => [m.id, mc.itemFromRegistry(m, m.id, mc.MODULE_DATA)]));
        const lessonFor = (it) => { const l = registry.find((m) => m.type === 'lab' && m.url && m.url === it.defaultDestination); return l ? l.name : null; };
        const classSnap = await root.collection('classrooms').where('teacherUid', '==', uid).get();
        const pro = await isPro(uid, t);
        const classes = [];
        for (const d of classSnap.docs.sort((a, b) => toMs(a.data().createdAt) - toMs(b.data().createdAt) || a.id.localeCompare(b.id))) {
            const classroom = d.data() || {};
            const students = await loadClassStudents(root, d.id, classroom, mc, t, (id) => items[id] || null);
            const week = mc.weekForClass({ students, items, moduleData: mc.MODULE_DATA, pro, limit: FREE_STUDENT_LIMIT, lessonFor }, t);
            if (week) classes.push({ code: d.id, name: classroom.name || (classroom.teacherName ? `${classroom.teacherName}'s class` : 'Your class'), week });
        }
        return classes;
    }

    async function run({ by = 'schedule', only = null } = {}) {
        const t = now();
        const week = new Date(t).toISOString().slice(0, 10);
        const shared = await loadShared();
        const teachers = await root.collection('users').where('role', '==', 'teacher').get();
        const out = { week, teachers: teachers.size, sent: 0, quiet: 0, off: 0, unconfirmed: 0, skipped: 0, failed: 0 };
        for (const doc of teachers.docs) {
            const uid = doc.id;
            if (only && !only.includes(uid)) continue;
            const profile = doc.data() || {};
            if (profile.weeklyReport === false) { out.off++; continue; }
            const key = getLinkKey();
            if (!key || key === 'unset') { log.warn('weekly report: EMAIL_LINK_KEY is not set up yet; no report can carry an off link, so none is sent.'); out.skipped++; continue; }
            const r = await recipientFor(auth, uid, profile);
            if (!r.to) { out.skipped++; continue; }
            if (waitsForConfirm(r.account, profile, confirmFrom)) { out.unconfirmed++; continue; }
            let classes;
            try { classes = await reportFor(uid, profile, shared, t); } catch (e) { log.error(`weekly report: could not read ${uid}'s classes`, e); out.failed++; continue; }
            if (!classes.length) { out.quiet++; continue; }
            const logRef = root.collection('weekly_report_log').doc(`${week}_${uid}`);
            try { await logRef.create({ uid, week, at: new Date(t), by, classes: classes.length }); } catch (e) { out.skipped++; continue; }   // already sent this week
            const url = offLink(offUrl, getLinkKey(), uid);
            const email = weeklyReportEmail({ firstName: firstNameOf(profile, r.account), classes, offUrl: url });
            try {
                await send({
                    to: r.to, fromName: 'Allgood Academy', tag: 'weekly-report', ...email,
                    headers: { 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
                });
                out.sent++;
            } catch (e) {
                await logRef.delete();
                if (e instanceof NotConfigured) { log.warn(`weekly report: ${e.message}`); out.skipped++; } else { log.error(`weekly report: send to ${uid} failed`, e); out.failed++; }
            }
        }
        log.info('weekly report done', out);
        return out;
    }

    return { run, reportFor };
}

module.exports = { createWeeklyReport, createWeeklyReportOff, waitsForConfirm, CONFIRM_FROM, offLink, verifyOff, sign, termStart };
