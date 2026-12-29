#!/usr/bin/env node
// RATINGS AUDIT (RT1, AA-101, 2026-12-11). READ-ONLY, COUNTS ONLY.
//
// Why finishes are not producing ratings: for each module finished in the last N days
// (default 30), how many of those finishes were solo or class mode, by whom (student,
// teacher, test account), on what device, and how many of the finishing students have a
// course_feedback row for that module. It prints numbers and module names only: never a
// uid, a name, a comment or any other field of any row.
//
// It reads; it never writes, updates or deletes anything. There is no flag that changes that.
//
//   GOOGLE_APPLICATION_CREDENTIALS=sa.json node scripts/rating-audit.js [--days=30] [--summary=$GITHUB_STEP_SUMMARY]
//
// Run by .github/workflows/rating-audit.yml (workflow_dispatch, and on a PR that changes this
// file), with the Firestore-reading credential (FIREBASE_SERVICE_ACCOUNT || ..._ALLGOOD_ACADEMY).
'use strict';
const fs = require('fs');
const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
// RT3 (AA-105): the same "latest row per student and module" rule the rollup counts by.
const { latestPerStudent, savedMs } = require('../functions/ratings');

const APP = 'allgood-academy';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const DAYS = Math.max(1, parseInt(arg('days', '30'), 10) || 30);
const SUMMARY = arg('summary', '');

const day = (ms) => (ms ? new Date(ms).toISOString().slice(0, 10) : '—');

async function main() {
    initializeApp({ credential: applicationDefault(), projectId: APP });
    const db = getFirestore();
    const base = db.collection('artifacts').doc(APP);
    const since = Date.now() - DAYS * 86400000;

    const [sessSnap, fbSnap] = await Promise.all([
        base.collection('sessions').where('startedAt', '>=', Timestamp.fromMillis(since)).get(),
        base.collection('course_feedback').get(),
    ]);
    const sessions = sessSnap.docs.map((d) => d.data());
    // Since RT3 each student has one document per module and the last save wins; rows from
    // before it (random ids) may hold several per student. Count each student's latest row per
    // gameName only, as functions/rollups.js does; `ms` is that row's last save.
    const rawRows = fbSnap.docs.map((d) => d.data()).filter((f) => !f.thumbs);   // a thumb is not a rating
    // AA-119: only a whole 1 to 5 is a rating (docs/ratings.md); a comment-only row (an old 0, or
    // null) is kept out of the counts, as the rollup does, and counted on its own line below.
    const isRating = (n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 5;
    const latest = latestPerStudent(rawRows);
    const notRatings = latest.filter((f) => f.rating !== null && f.rating !== undefined && !isRating(f.rating)).length;
    const feedback = latest.filter((f) => isRating(f.rating)).map((f) => ({ uid: f.uid, gameName: f.gameName, rating: f.rating, source: f.source || '(none)', ms: savedMs(f) }));
    const oneDocIds = fbSnap.docs.filter((d) => { const u = d.get('uid'); return u && !d.get('thumbs') && d.id.startsWith(`${u}_`); }).length;

    const done = sessions.filter((s) => s.completed === true);
    const byModule = new Map();
    done.forEach((s) => { const k = s.module || '(none)'; if (!byModule.has(k)) byModule.set(k, []); byModule.get(k).push(s); });
    // gameNames each module's sessions were filed under: how course_feedback rows are matched.
    const namesOf = (k) => new Set(sessions.filter((s) => s.module === k).map((s) => s.gameName).filter(Boolean));

    // Do the finishing students have a profile doc? (A missing profile is not a rating cause by
    // itself, but it says whether the page's session ever got past its first write.)
    const uids = [...new Set(done.map((s) => s.uid).filter(Boolean))];
    const profiles = new Map();
    for (let i = 0; i < uids.length; i += 200) {
        const refs = uids.slice(i, i + 200).map((u) => base.collection('users').doc(u));
        (await db.getAll(...refs)).forEach((snap) => profiles.set(snap.id, snap.exists ? snap.data() : null));
    }

    const out = [];
    const line = (s = '') => { out.push(s); console.log(s); };
    line(`# Ratings audit, last ${DAYS} days (read-only, counts only)`);
    line('');
    line(`Sessions started in range: ${sessions.length}. Finished (completed: true): ${done.length}. course_feedback rows, all time: ${rawRows.length} (${oneDocIds} one-per-module documents since RT3); counted (each student's latest per module): ${feedback.length}; in range: ${feedback.filter((f) => f.ms >= since).length}. Stored values that are not a 1 to 5 rating (not counted): ${notRatings}.`);
    line('');
    line('## Finishes per module, and who rated');
    line('');
    line('| Module | Finishes | Solo | Class mode | Teacher | Test | Desktop / mobile / tablet | Finishing students (solo, not teacher/test) | …with a rating for it, ever | …rated in range | Ratings in range (all) | Last rating |');
    line('|---|---|---|---|---|---|---|---|---|---|---|---|');
    const rows = [...byModule.entries()].sort((a, b) => b[1].length - a[1].length);
    for (const [k, list] of rows) {
        const names = namesOf(k);
        const fb = feedback.filter((f) => names.has(f.gameName));
        const cls = list.filter((s) => s.summary && s.summary.mode === 'class').length;
        const teacher = list.filter((s) => s.role === 'teacher').length;
        const test = list.filter((s) => s.isTest === true).length;
        const dev = ['desktop', 'mobile', 'tablet'].map((d) => list.filter((s) => s.device === d).length).join(' / ');
        const soloStudents = new Set(list.filter((s) => s.role !== 'teacher' && s.isTest !== true && !(s.summary && s.summary.mode === 'class')).map((s) => s.uid));
        const ratedEver = [...soloStudents].filter((u) => fb.some((f) => f.uid === u)).length;
        const ratedRange = [...soloStudents].filter((u) => fb.some((f) => f.uid === u && f.ms >= since)).length;
        const last = fb.reduce((m, f) => Math.max(m, f.ms), 0);
        line(`| ${k} | ${list.length} | ${list.length - cls} | ${cls} | ${teacher} | ${test} | ${dev} | ${soloStudents.size} | ${ratedEver} | ${ratedRange} | ${fb.filter((f) => f.ms >= since).length} | ${day(last)} |`);
    }
    line('');

    // El Mundial in detail: the solo vs class count AA-101 asks for.
    const em = byModule.get('el-mundial') || [];
    const emSolo = em.filter((s) => !(s.summary && s.summary.mode === 'class'));
    line('## El Mundial');
    line('');
    line(`Finishes: ${em.length}. Solo: ${emSolo.length}. Class mode (the class vote was opened): ${em.length - emSolo.length}. By a teacher account: ${em.filter((s) => s.role === 'teacher').length}. Test accounts: ${em.filter((s) => s.isTest === true).length}.`);
    line(`Distinct students finishing: ${new Set(em.map((s) => s.uid)).size}. Entry: ${Object.entries(em.reduce((m, s) => { m[s.entry || '—'] = (m[s.entry || '—'] || 0) + 1; return m; }, {})).map(([e, n]) => `${e} ${n}`).join(', ') || '—'}.`);
    let ratedFlag = 0, progRead = 0;
    for (const u of new Set(emSolo.map((s) => s.uid).filter(Boolean))) {
        const p = await base.collection('users').doc(u).collection('module_progress').doc('el-mundial').get();
        progRead++;
        if (p.exists && p.data().rated === true) ratedFlag++;
    }
    line(`Solo finishers whose own module_progress/el-mundial says rated: ${ratedFlag} of ${progRead}.`);
    // AA-119: the story's own writes (module_progress, game_scores) go through StoryTrack's
    // `ready` (AuthCore.startSession); telemetry's session doc does not. Counts per story.
    line('');
    line('## Story finishers: did the story\'s own writes land? (counts)');
    line('');
    line('| Story | Solo finishers | module_progress doc | …finished: true | …with step | game_scores (completed) for it |');
    line('|---|---|---|---|---|---|');
    for (const k of [...byModule.keys()].filter((m) => byModule.get(m).some((s) => s.stream === 'espanol'))) {
        const solo = [...new Set(byModule.get(k).filter((s) => !(s.summary && s.summary.mode === 'class') && s.uid).map((s) => s.uid))];
        let doc = 0, fin = 0, step = 0, gs = 0;
        const gname = [...namesOf(k)][0] || '';
        for (const u of solo) {
            const p = await base.collection('users').doc(u).collection('module_progress').doc(k).get();
            if (p.exists) { doc++; if (p.data().finished === true) fin++; if (typeof p.data().step === 'number') step++; }
            const g = await base.collection('users').doc(u).collection('game_scores').where('gameName', '==', gname).get();
            if (g.docs.some((d) => d.get('completed') === true)) gs++;
        }
        line(`| ${k} | ${solo.length} | ${doc} | ${fin} | ${step} | ${gs} |`);
    }
    // AA-119: WHEN each story was finished (solo, not teacher/test), against the dates the box
    // shipped (2026-12-07, Prompt HF) and moved into view (2026-12-11, RT2).
    line('');
    line('Solo story finishes by day (not teacher, not test):');
    for (const k of [...byModule.keys()].filter((m) => byModule.get(m).some((s) => s.stream === 'espanol'))) {
        const by = {};
        byModule.get(k).filter((s) => !(s.summary && s.summary.mode === 'class') && s.role !== 'teacher' && s.isTest !== true)
            .forEach((s) => { const d = day((s.startedAt && s.startedAt.toMillis) ? s.startedAt.toMillis() : 0); by[d] = (by[d] || 0) + 1; });
        line(`- ${k}: ${Object.entries(by).sort().map(([d, n]) => `${d} ×${n}`).join(', ') || '—'}`);
    }
    line('');

    // Take the Bait: Insider counts a session finished when ANY level ended (functions/rollups.js
    // ttbEnded); the game calls Telemetry.complete(), which is what opens the rating card, only
    // on a Level 5 win. How many sessions are which.
    const ttbSessions = sessions.filter((s) => s.module === 'take-the-bait');
    const ttbIds = new Set(ttbSessions.map((s) => s.sessionId));
    const ev = await base.collection('events').where('module', '==', 'take-the-bait').get();
    const ended = new Set(ev.docs.map((d) => d.data()).filter((e) => e.event === 'level_end' && ttbIds.has(e.sessionId)).map((e) => e.sessionId));
    line('## Take the Bait');
    line('');
    line(`Sessions: ${ttbSessions.length}. With a level_end (Insider's "finished"): ${ended.size}. With completed: true (a Level 5 win, the only thing that opens the rating card): ${ttbSessions.filter((s) => s.completed === true).length}.`);
    line('');

    // AA-119: a rating that fails to save is reported as an `error` event (AuthCore
    // reportRatingFailure: failReason rating_<code>, source). Codes only, counted per module.
    const errSnap = await base.collection('events').where('event', '==', 'error').get();
    const errs = errSnap.docs.map((d) => d.data()).filter((e) => { const ms = (e.ts && e.ts.toMillis ? e.ts.toMillis() : 0) || e.clientTs || 0; return ms >= since; });
    line('## Rating save failures reported (error events, in range)');
    line('');
    const errBy = new Map();
    errs.forEach((e) => { const m = e.meta || {}; const k = `${e.module || e.stream || '(none)'} · ${m.failReason || '(no reason)'} · ${m.source || '(no source)'}`; errBy.set(k, (errBy.get(k) || 0) + 1); });
    if (!errBy.size) line('- none');
    [...errBy.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, n]) => line(`- ${k}: ${n}`));
    line('');

    // AA-119: what students did AFTER a story's finish (the end screen, where the rating box
    // is). Event names and counts only, for every story session that finished in range.
    line('## Story end screens: events after the finish (counts)');
    line('');
    const storyDone = done.filter((s) => s.stream === 'espanol');
    const evMs = (e) => (e.ts && e.ts.toMillis ? e.ts.toMillis() : 0) || e.clientTs || 0;
    const after = new Map();
    let reached = 0;
    for (let i = 0; i < storyDone.length; i += 30) {
        const ids = storyDone.slice(i, i + 30).map((s) => s.sessionId).filter(Boolean);
        if (!ids.length) continue;
        const snap = await base.collection('events').where('sessionId', 'in', ids).get();
        const bySess = new Map();
        snap.docs.forEach((d) => { const e = d.data(); if (!bySess.has(e.sessionId)) bySess.set(e.sessionId, []); bySess.get(e.sessionId).push(e); });
        bySess.forEach((list) => {
            list.sort((a, b) => evMs(a) - evMs(b));
            const k = list.findIndex((e) => e.event === 'module_complete');
            if (k < 0) return;
            reached++;
            const seen = new Set(list.slice(k + 1).map((e) => e.event));
            seen.forEach((n) => after.set(n, (after.get(n) || 0) + 1));
        });
    }
    line(`Story sessions finished in range: ${storyDone.length}; with a module_complete event: ${reached}. Sessions with each event after it:`);
    if (!after.size) line('- (no event after the finish)');
    [...after.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, n]) => line(`- ${k}: ${n}`));
    line('');

    line('## Finishing students and their profile');
    line('');
    const noProfile = uids.filter((u) => !profiles.get(u)).length;
    line(`Finishing uids: ${uids.length}. With no users/{uid} profile doc: ${noProfile}. Teachers: ${uids.filter((u) => (profiles.get(u) || {}).role === 'teacher').length}.`);
    line('');

    line('## course_feedback rows by source, all time');
    line('');
    const bySrc = feedback.reduce((m, f) => { m[f.source] = (m[f.source] || 0) + 1; return m; }, {});
    Object.entries(bySrc).forEach(([s, n]) => line(`- ${s}: ${n}`));
    line('');
    line('## course_feedback rows by gameName (count, last row)');
    line('');
    const byName = new Map();
    feedback.forEach((f) => { const k = f.gameName || '(none)'; const x = byName.get(k) || { n: 0, last: 0 }; x.n++; x.last = Math.max(x.last, f.ms); byName.set(k, x); });
    [...byName.entries()].sort((a, b) => b[1].last - a[1].last).forEach(([k, x]) => line(`- ${k}: ${x.n} (last ${day(x.last)})`));

    if (SUMMARY) fs.appendFileSync(SUMMARY, out.join('\n') + '\n');
}

main().then(() => process.exit(0)).catch((e) => { console.error('rating audit failed:', e && e.message ? e.message : e); process.exit(1); });
