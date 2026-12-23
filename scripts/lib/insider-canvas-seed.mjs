// The canvas build's sample data (BI1, AA-121, 2026-12-19). NO REAL STUDENT OR TEACHER DATA:
// every name, class code and answer here is made up. scripts/build-insider-canvas.mjs runs the
// real rollup (functions/rollups.js) over it, so every figure in the canvas is produced by
// production code; scripts/check-invariants.js [drill] runs it too, as the drill-down fixture.
//
// It starts from the drill-down walk's fixtures (tests/insider-drilldown-walk.test.mjs: class
// L7TKWQ with no name and The Dig assigned, teacher "Brave Hawk 62", Jonathan's twelve rounds of
// Read the Signal, the Google teacher's class RIV3RA with its long name and RILEIGH) and grows
// them to 4 classes, 45 students and every module type. It is shaped so Learning's table reads
// like the live one on 2026-12-18:
//   The Dig 28 learners / 19 finished / drop at step 5 / 4.8 stars from 18
//   La Habana 15 / 8 / drop at step 13 (5)        Where rain comes from 9 / 3 / drop at step 1 (3)
//   Take the Bait 8 / 0 / Level 3                 Digital Decisions Challenge 15 / 3, median < 1 min
//   El Mundial 15 / 13, median 28 min
//
// Deterministic: the same NOW gives the same documents. Timestamps are { __ts: ms }; each
// in-memory database turns them into its own Timestamp. Paths are under artifacts/{appId}/.
import { MODULE_DATA } from '../../public/mission-control/module-data.js';

export const SEED_NOW = Date.parse('2026-12-18T20:00:00Z');
const DAY = 86400000, MIN = 60000;

export function buildSeed(NOW = SEED_NOW) {
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const T = (ms) => ({ __ts: Math.round(ms) });
    const docs = [];
    const put = (path, data) => docs.push({ path, data });

    // ---- teachers and classes ----
    const TEACHERS = [
        { uid: 'pp1_teacher', email: 'kbelcher@example.com', nick: 'Brave Hawk 62', code: 'L7TKWQ', name: null, created: 6 },
        { uid: 'pp1_gteacher', email: 'krivera@example.com', nick: 'Swift Owl 10', google: 'Kate Rivera', code: 'RIV3RA', name: 'Period 7 AdvancedDigitalCitizenshipAndMediaLiteracySeminarSpringCohort', created: 20 },
        { uid: 'cv_teacher3', email: 'mr.tanaka@example.com', nick: 'Calm Fox 41', google: 'Ken Tanaka', code: 'OAK314', name: '8th grade Spanish', created: 24 },
        { uid: 'cv_teacher4', email: 'ms.boateng@example.com', nick: 'Bright Elk 7', google: 'Ama Boateng', code: 'MAPLE7', name: 'Science 6B', created: 26 },
    ];
    const ASSIGNED = {
        L7TKWQ: { assignedModules: ['social-intelligence'], assignedGames: ['read-the-signal'], assignedSims: ['the-dig'], assignedDue: { 'the-dig': new Date(NOW + 2 * DAY).toISOString().slice(0, 10) } },
        RIV3RA: { assignedModules: ['privacy-security', 'ddc', 'ai-companions'], assignedGames: ['take-the-bait'], assignedSims: [] },
        OAK314: { assignedModules: [], assignedGames: ['ser-o-estar'], assignedSims: [], assignedStories: ['la-habana', 'el-mundial'] },
        MAPLE7: { assignedModules: [], assignedGames: [], assignedSims: ['the-dig', 'water-cycle', 'reasons-for-the-seasons'] },
    };
    TEACHERS.forEach((t) => {
        put(`users/${t.uid}`, { role: 'teacher', displayName: t.nick, email: t.email, classroomCode: t.code, lastLogin: T(NOW - DAY), teacherConsent: { acceptedAt: T(NOW - t.created * DAY + 600e3) } });
        put(`classrooms/${t.code}`, { teacherUid: t.uid, teacherName: t.nick, ...(t.name ? { name: t.name } : {}), createdAt: T(NOW - t.created * DAY + 900e3), firstAssignedAt: T(NOW - (t.created - 1) * DAY), assignedModules: [], assignedGames: [], assignedSims: [], ...ASSIGNED[t.code] });
    });

    // ---- 45 students (made-up first names), 11 to 12 a class, 3 with no class ----
    const FIRST = ['Jonathan', 'Maya', 'Leo', 'RILEIGH', 'Ava', 'Noah', 'Zoe', 'Eli', 'Ivy', 'Omar', 'Nia', 'Theo', 'Lena', 'Marco', 'Priya', 'Sam', 'Iris', 'Jude', 'Kai', 'Rosa', 'Finn', 'Amara', 'Diego', 'Hana', 'Owen', 'Sofia', 'Ravi', 'Tess', 'Abel', 'Mila', 'Quinn', 'Lucia', 'Ezra', 'June', 'Malik', 'Nora', 'Arlo', 'Esme', 'Tariq', 'Wren', 'Felix', 'Ines', 'Yara', 'Cole', 'Daria'];
    const LAST = ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'V', 'W'];
    const CODES = ['L7TKWQ', 'RIV3RA', 'OAK314', 'MAPLE7'];
    const students = FIRST.map((first, i) => {
        const uid = i < 3 ? `pp1_s${i}` : i === 3 ? 'pp1_riley' : `cv_s${String(i).padStart(2, '0')}`;
        const code = i < 3 ? 'L7TKWQ' : i === 3 ? 'RIV3RA' : i >= 42 ? '' : CODES[i % 4];
        const name = i < 4 ? first : `${first} ${pick(LAST)}.`;
        return { uid, name, code, device: i % 5 === 0 ? 'mobile' : i % 7 === 0 ? 'tablet' : 'desktop' };
    });
    students.forEach((s, i) => {
        put(`users/${s.uid}`, { role: 'student', displayName: s.name, ...(s.code ? { classroomCode: s.code } : {}), isGuest: true, lastLogin: T(NOW - ((i % 6) + 1) * DAY), ...(i === 2 ? { deletionRequestedAt: T(NOW - 2 * DAY) } : {}) });
        if (s.code) put(`classroom_members/${s.code}_${s.uid}`, { classroomCode: s.code, uid: s.uid, joinedAt: T(NOW - (18 - (i % 10)) * DAY) });
    });
    const inClass = (code) => students.filter((s) => s.code === code);

    // ---- plays ----
    const { play, rate } = player(NOW, rnd, put);
    const days = (k) => 1 + ((k * 7) % 24);   // spread over the last 24 days, never older

    // THE DIG: 28 learners, 19 finished, 9 stopped (5 at step 5), 4.8 stars from 18 solo finishers.
    const dig = [...inClass('L7TKWQ'), ...inClass('MAPLE7'), ...inClass('OAK314').slice(0, 5), students[42]];
    // Assign outcomes in a fixed order: the OAK314 four stop at step 5, the rest fill out the 9.
    const digStoppers = new Set([...dig.filter((s) => s.code === 'OAK314').slice(0, 4).map((s) => s.uid)]);
    const restStops = [5, 3, 3, 2, 6];
    dig.filter((s) => !digStoppers.has(s.uid)).slice(-restStops.length).forEach((s) => digStoppers.add(s.uid));
    let rs = 0, rated = 0;
    dig.forEach((s, k) => {
        if (digStoppers.has(s.uid)) {
            const step = s.code === 'OAK314' ? 5 : restStops[rs++];
            play(s, 'the-dig', { daysAgo: days(k), step, done: false, minutes: 6 + step * 1.5 });
        } else {
            const p = play(s, 'the-dig', { daysAgo: days(k), done: true, minutes: 14 + (k % 9) });
            if (k % 3 === 0 && k > 10) play(s, 'the-dig', { daysAgo: Math.max(1, days(k) - 2), done: true, minutes: 9 });   // a replay
            if (rated < 18) { rate(s, 'the-dig', rated < 14 ? 5 : 4, p.start, rated === 2 ? 'The dig site was so cool' : null); rated++; }
        }
    });
    // The teacher's own preview (a teacher session: never learner activity).
    put('sessions/pp1_t_preview', { sessionId: 'pp1_t_preview', uid: 'pp1_teacher', module: 'the-dig', stream: 'dig', schema: 1, startedAt: T(NOW - 4 * DAY), lastSeenAt: T(NOW - 4 * DAY + 9 * MIN), lastActionAt: T(NOW - 4 * DAY + 8 * MIN), maxStep: 3, stepsTotal: 7, activeMs: 8 * MIN, completed: false, entry: 'dashboard', device: 'desktop' });

    // LA HABANA: 15 learners, 8 finished, 5 stopped at step 13; mastery by firstTryPuertas.
    const hab = [...inClass('OAK314'), ...inClass('RIV3RA').slice(0, 6)];
    const habStops = [13, 13, 13, 13, 13, 4, 9];
    hab.forEach((s, k) => {
        if (k < 8) play(s, 'la-habana', { daysAgo: days(k + 3), done: true, minutes: 24 + (k % 6) * 2, score: { firstTryPuertas: [4, 3, 2, 4, 3, 1, 4, 2][k] } });
        else play(s, 'la-habana', { daysAgo: days(k + 3), step: habStops[k - 8], done: false, minutes: 4 + habStops[k - 8] * 1.6 });
        if (k < 5) rate(s, 'la-habana', [5, 4, 5, 3, 5][k], NOW - days(k + 3) * DAY);
    });

    // EL MUNDIAL: 15 / 13, median about 28 minutes. One class play.
    const mun = [...inClass('OAK314'), ...inClass('RIV3RA')].slice(0, 15);
    mun.forEach((s, k) => {
        if (k < 13) { const p = play(s, 'el-mundial', { daysAgo: days(k + 5), done: true, minutes: [26, 28, 31, 27, 29, 33, 25, 28, 30, 24, 28, 35, 22][k], classPlay: k === 12 }); if (k < 4) rate(s, 'el-mundial', [5, 5, 4, 4][k], p.start); }
        else play(s, 'el-mundial', { daysAgo: days(k + 5), step: k === 13 ? 6 : 8, done: false, minutes: 14 });
    });

    // WHERE RAIN COMES FROM: 9 / 3, 3 stopped at step 1.
    const wc = inClass('MAPLE7').slice(0, 9);
    const wcStops = [1, 1, 1, 3, 3, 4];
    wc.forEach((s, k) => { if (k < 3) play(s, 'water-cycle', { daysAgo: days(k + 2), done: true, minutes: 12 + k }); else play(s, 'water-cycle', { daysAgo: days(k + 2), step: wcStops[k - 3], done: false, minutes: wcStops[k - 3] === 1 ? 0.8 : 5 }); });
    // REASONS FOR THE SEASONS: 6 / 4, one played in Present mode.
    inClass('MAPLE7').slice(2, 8).forEach((s, k) => play(s, 'reasons-for-the-seasons', { daysAgo: days(k + 4), done: k < 4, step: 3, minutes: 11, classPlay: k === 0 }));

    // TAKE THE BAIT: 8 / 0, most reach Level 3.
    const ttbStops = [3, 3, 3, 3, 3, 2, 2, 1];
    inClass('RIV3RA').slice(0, 8).forEach((s, k) => play(s, 'take-the-bait', { daysAgo: days(k + 1), step: ttbStops[k], done: false, minutes: 3 + ttbStops[k] * 2 }));

    // THE DIGITAL DECISIONS CHALLENGE: 15 / 3, median under a minute (clicking through).
    const ddc = [...inClass('RIV3RA'), ...inClass('L7TKWQ').slice(3, 7)].slice(0, 15);
    ddc.forEach((s, k) => {
        if (k < 3) play(s, 'ddc', { daysAgo: days(k + 6), done: true, minutes: 0.9 - k * 0.05, right: 0.5 + k * 0.15, score: { finalScore: [72, 54, 81][k] } });
        else play(s, 'ddc', { daysAgo: days(k + 6), step: 1 + (k % 3), done: false, minutes: 0.4 + (k % 4) * 0.1, right: 0.45 });
    });

    // LABS (with answers): Privacy & Security 10 / 7 (7 solo finishers, nobody rated);
    // Social Intelligence (the walk's three students, step 4) grown to 8 / 3; AI Companions 6 / 4.
    inClass('RIV3RA').concat(students.slice(42)).slice(0, 10).forEach((s, k) => play(s, 'privacy-security', { daysAgo: days(k + 2) % 6 + 1, done: k < 7, step: 3, minutes: 16 + k, right: 0.55 + (k % 4) * 0.1 }));
    inClass('L7TKWQ').slice(0, 8).forEach((s, k) => play(s, 'social-intelligence', { daysAgo: k < 3 ? k + 1 : days(k), done: k >= 5, step: 4, minutes: k < 3 ? 8 : 18, right: 0.75 }));
    inClass('RIV3RA').slice(4, 10).forEach((s, k) => play(s, 'ai-companions', { daysAgo: days(k + 9), done: k < 4, step: 2, minutes: 14, right: 0.8 }));
    inClass('L7TKWQ').slice(5, 9).forEach((s, k) => play(s, 'ten-voices-one-source', { daysAgo: days(k + 11), done: k < 3, step: 2, minutes: 15 }));
    inClass('RIV3RA').slice(1, 5).forEach((s, k) => play(s, 'aic', { daysAgo: days(k + 13), done: k < 2, step: 6, minutes: 9, right: 0.6, score: k < 2 ? { finalScore: [70, 58][k] } : {} }));

    // GAMES: Read the Signal (Jonathan's twelve short rounds, the walk's fixture, plus a class),
    // Money Moves; the practice game ¿Ser o estar?.
    for (let k = 0; k < 12; k++) play(students[0], 'read-the-signal', { daysAgo: 3, done: k === 11, step: 10, minutes: 4 });
    inClass('L7TKWQ').slice(1, 9).forEach((s, k) => play(s, 'read-the-signal', { daysAgo: days(k + 1), done: k < 6, step: 6, minutes: 7, right: 0.8 }));
    students.slice(20, 26).forEach((s, k) => play(s, 'money-moves', { daysAgo: days(k + 8), done: k < 4, step: 5, minutes: 9 }));
    inClass('OAK314').slice(0, 7).forEach((s, k) => play(s, 'ser-o-estar', { daysAgo: days(k + 2), done: k < 5, step: 4, minutes: 6 }));

    // STORIES: El Viaje 6 / 5; Estampas · Heredia, Nivel 1 5 / 4.
    inClass('OAK314').slice(3, 9).forEach((s, k) => play(s, 'el-viaje', { daysAgo: days(k + 10), done: k < 5, step: 7, minutes: 19 }));
    inClass('OAK314').slice(0, 5).forEach((s, k) => play(s, 'estampas-heredia-n1', { daysAgo: days(k + 1), done: k < 4, step: 3, minutes: 8 }));

    // Messages (the Inbox) and a Help read, as in the walk.
    put('messages/pp1_msg', { senderUid: 'pp1_teacher', senderName: 'Brave Hawk 62', senderEmail: 'kbelcher@example.com', source: 'Teacher portal', message: 'Is The Dig ready for Friday?', timestamp: T(NOW - 2 * DAY) });
    put('messages/cv_msg2', { senderUid: 'cv_teacher4', senderName: 'Bright Elk 7', senderEmail: 'ms.boateng@example.com', source: 'Teacher portal', message: 'Could the water cycle sim have a shorter first step?', timestamp: T(NOW - 5 * DAY) });
    // Teacher check-ins (TF1, AA-123): one per class per module, each with its Inbox copy, so the
    // Inbox's Teacher check-ins filter, The Dig's Teacher pulse and What needs attention rule 8
    // (two "Too long" or "Too hard" on The Dig) all have something to show.
    const checkin = (uid, name, email, code, moduleId, moduleName, className, a, comment, daysAgo) => {
        const id = `${code}_${moduleId}`, at = NOW - daysAgo * DAY;
        put(`teacher_checkins/${id}`, { teacherUid: uid, classCode: code, moduleId, ...a, ...(comment ? { comment } : {}), createdAt: T(at) });
        const L = { time: { long: 'Too long', right: 'About right', short: 'Too short' }, level: { hard: 'Too hard', right: 'About right', easy: 'Too easy' }, again: { yes: "I'd assign it again", maybe: 'Maybe', no: 'No' } };
        put(`messages/ck_${id}`, { senderUid: uid, senderName: name, senderEmail: email, source: 'Teacher check-in', kind: 'checkin', checkinId: id, moduleId, classCode: code, isGuest: false, timestamp: T(at),
            message: [`Check-in: ${moduleName} with ${className}`, `Time: ${L.time[a.time]}`, `Level: ${L.level[a.level]}`, `Again? ${L.again[a.again]}`, ...(comment ? ['', comment] : [])].join('\n') });
    };
    checkin('cv_teacher4', 'Bright Elk 7', 'ms.boateng@example.com', 'MAPLE7', 'the-dig', 'The Dig', 'Science 6B', { time: 'long', level: 'right', again: 'yes' }, 'Loved the layers. It took two periods, not one: the last site ran over.', 1);
    checkin('pp1_teacher', 'Brave Hawk 62', 'kbelcher@example.com', 'L7TKWQ', 'the-dig', 'The Dig', 'Class L7TKWQ', { time: 'long', level: 'hard', again: 'maybe' }, 'My 6th graders got stuck reading the strata chart.', 3);
    checkin('pp1_gteacher', 'Swift Owl 10', 'krivera@example.com', 'RIV3RA', 'the-dig', 'The Dig', 'Period 7', { time: 'right', level: 'right', again: 'yes' }, '', 6);
    checkin('cv_teacher4', 'Bright Elk 7', 'ms.boateng@example.com', 'MAPLE7', 'water-cycle', 'Where rain comes from', 'Science 6B', { time: 'right', level: 'easy', again: 'yes' }, 'Quick and clear. A good warm-up.', 2);
    checkin('pp1_gteacher', 'Swift Owl 10', 'krivera@example.com', 'RIV3RA', 'ddc', 'Digital Decisions', 'Period 7', { time: 'short', level: 'right', again: 'maybe' }, '', 4);
    // Contact history (CH1, AA-184): a welcome email, a notice, a phone call and an answered email.
    put('teacher_notices/ch_n1', { toUid: 'cv_teacher4', sendId: 'ch_s1', subject: 'New: Where rain comes from', body: 'A new simulation is ready.', sentAt: T(NOW - 9 * DAY) });
    const contact = (id, uid, daysAgo, channel, subject, note, replied) => put(`teacher_contacts/${id}`, { uid, at: T(NOW - daysAgo * DAY), channel, subject, note, replied, repliedAt: replied ? T(NOW - (daysAgo - 1) * DAY) : null, by: 'learning@allgoodacademy.com', createdAt: T(NOW - daysAgo * DAY) });
    contact('ch_c1', 'cv_teacher4', 2, 'phone', 'Asked about the first step', 'Left a voicemail.', false);
    contact('ch_c2', 'pp1_teacher', 4, 'email', 'Is The Dig ready for Friday?', 'Said yes and sent the lesson plan.', true);
    put('events/pp1_help1', { uid: 'pp1_s0', module: 'help', stream: 'help', event: 'help_open', meta: { from: 'dashboard' }, ts: T(NOW - DAY + 3600e3) });
    // Page views for Growth (counts only).
    for (let k = 0; k < 28; k++) { const day = new Date(NOW - k * DAY).toISOString().slice(0, 10); put(`pageviews_daily/${day}_dashboard`, { day, path: '/', count: 30 + ((k * 13) % 25), src: k % 3 ? 'direct' : 'google' }); }

    // Auth accounts for the rollup's Joined dates (teachers only, as importUsers in the walk).
    const accounts = TEACHERS.map((t) => ({ uid: t.uid, email: t.email, emailVerified: true, displayName: t.google || '', providerData: t.google ? [{ providerId: 'google.com' }] : [{ providerId: 'password' }], metadata: { creationTime: new Date(NOW - t.created * DAY).toUTCString(), lastSignInTime: new Date(NOW - DAY).toUTCString() } }));
    return { docs, accounts, students, teachers: TEACHERS };
}

/* PRODUCTION-SIZED sample data (HF3, AA-131, 2026-12-19). Made up, like buildSeed: AA-124's
   per-day documents passed on buildSeed's 45 students and failed on the live ~65k documents, so
   tests/insider-rollup-scale.test.mjs runs the real rollup over this: about 2,000 students in
   80 classes, plays spread over 90 days across every module type, ratings, and page views on
   every day for 30 paths. About 65,000 documents. Deterministic for a given NOW. */
export function buildProdSeed(NOW = SEED_NOW, { students: nStudents = 2000, classes = 80, days = 90, playsPerStudent = 5 } = {}) {
    let seed = 11;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const T = (ms) => ({ __ts: Math.round(ms) });
    const docs = [];
    const put = (path, data) => docs.push({ path, data });
    const { play, rate } = player(NOW, rnd, put);
    const codes = Array.from({ length: classes }, (_, i) => `PS${String(i).padStart(4, '0')}`);
    codes.forEach((code, i) => {
        const uid = `ps_t${i}`, created = 5 + Math.floor(rnd() * (days - 5));
        put(`users/${uid}`, { role: 'teacher', displayName: `Teacher ${i}`, email: `ps.teacher${i}@example.com`, classroomCode: code, lastLogin: T(NOW - DAY), teacherConsent: { acceptedAt: T(NOW - created * DAY) } });
        put(`classrooms/${code}`, { teacherUid: uid, teacherName: `Teacher ${i}`, name: `Class ${i}`, createdAt: T(NOW - created * DAY + 600e3), assignedModules: ['privacy-security'], assignedGames: ['read-the-signal'], assignedSims: ['the-dig'] });
    });
    const ids = Object.keys(MODULE_REG);
    for (let i = 0; i < nStudents; i++) {
        const s = { uid: `ps_s${i}`, code: i % 20 === 19 ? '' : codes[i % classes], device: i % 5 ? 'desktop' : 'mobile' };
        put(`users/${s.uid}`, { role: 'student', displayName: `Student ${i}`, ...(s.code ? { classroomCode: s.code } : {}), isGuest: true, lastLogin: T(NOW - Math.floor(rnd() * days) * DAY) });
        if (s.code) put(`classroom_members/${s.code}_${s.uid}`, { classroomCode: s.code, uid: s.uid, joinedAt: T(NOW - days * DAY) });
        const first = 1 + Math.floor(rnd() * (days - 1));
        // Two modules a student (a class's assignments), played a few times each.
        const mine = [ids[(i * 7) % ids.length], ids[(i * 7 + 3 + (i % 5)) % ids.length]];
        for (let k = 0; k < playsPerStudent; k++) {
            const id = mine[k % 2], done = rnd() < 0.6;
            const p = play(s, id, { daysAgo: Math.max(0.05, first - k * (first / playsPerStudent)), step: 1 + Math.floor(rnd() * 5), done, minutes: 2 + rnd() * 25, classPlay: rnd() < 0.1, right: 0.4 + rnd() * 0.5 });
            if (done && rnd() < 0.25) rate(s, id, 3 + Math.floor(rnd() * 3), p.start);
        }
    }
    for (let k = 0; k < days; k++) {
        const day = new Date(NOW - k * DAY).toISOString().slice(0, 10);
        for (let j = 0; j < 30; j++) put(`pageviews_daily/${day}_p${j}`, { day, path: j ? `/page-${j}/` : '/', count: 5 + Math.floor(rnd() * 200), src: ['direct', 'google', 'teacher-link', 'newsletter'][j % 4] });
    }
    const accounts = codes.map((_, i) => ({ uid: `ps_t${i}`, email: `ps.teacher${i}@example.com`, displayName: '', providerData: [{ providerId: 'password' }], metadata: { creationTime: new Date(NOW - days * DAY).toUTCString(), lastSignInTime: new Date(NOW - DAY).toUTCString() } }));
    return { docs, accounts };
}

/* The play writer (shared by buildSeed and buildProdSeed, HF3 AA-131): one play's session,
   game_scores, answers and reveals, and a rating. `rnd` and `put` are the caller's. */
function player(NOW, rnd, put) {
    const T = (ms) => ({ __ts: Math.round(ms) });
    let n = 0;
    const GAME_IDS = new Set(['read-the-signal', 'before-you-send', 'the-rumor-mill', 'money-moves', 'take-the-bait']);
    const sid = (uid, mod) => `cv_${mod}_${uid}_${++n}`;
    const regRow = (id) => MODULE_REG[id];
    /* One play: a telemetry session; for a lab, Challenge or funnel game also its game_scores
       record (and, for a lab or Challenge, its scenario_attempts); for a simulation its reveals. */
    function play(s, id, { daysAgo, step, done, minutes, classPlay = false, extra = {}, score = {}, right = 0.7 }) {
        const r = regRow(id), start = NOW - daysAgo * DAY + Math.floor(rnd() * 6) * 3600e3;
        const id2 = sid(s.uid, id);
        const ms = Math.round(minutes * MIN);
        const stepsTotal = r.stepsTotal;
        put(`sessions/${id2}`, {
            sessionId: id2, uid: s.uid, module: r.module, stream: r.stream, schema: 1, gameName: r.gameName,
            startedAt: T(start), lastSeenAt: T(start + ms + 60e3), lastActionAt: T(start + ms),
            maxStep: done ? stepsTotal : step, stepsTotal, activeMs: ms, completed: !!done,
            ...(s.code ? { classroomCode: s.code } : {}), entry: classPlay ? 'class' : 'dashboard', device: s.device,
            // A finished game round carries the summary the live roster reads (gameSessionsFromTelemetry).
            ...(classPlay || (done && GAME_IDS.has(id)) ? { summary: { ...(classPlay ? { mode: 'class' } : {}), ...(done && GAME_IDS.has(id) ? { scenariosPlayed: stepsTotal, correct: Math.round(stepsTotal * right) } : {}) } } : {}), ...extra,
        });
        if (r.scores) {
            const meta = r.meta ? MODULE_DATA[r.meta] : null;
            const pctRight = done ? Math.round(right * 100) : null;
            put(`users/${s.uid}/game_scores/${id2}`, { gameName: r.gameName, completed: !!done, ...(pctRight != null ? { percentage: pctRight } : {}), lastUpdated: T(start + ms), ...score });
            if (meta) {
                const upto = done ? meta.stepsTotal : Math.min(step, meta.stepsTotal);
                for (let k = 0; k < upto; k++) {
                    const st = meta.steps[k], choices = st.choices || [];
                    if (!choices.length) continue;
                    let best = choices.findIndex((c) => c.score === 3); if (best < 0) best = 0;
                    const firstRight = rnd() < right;
                    const wrong = (best + 1 + Math.floor(rnd() * Math.max(1, choices.length - 1))) % choices.length;
                    const at = (j) => T(start + (k + 1) * (ms / (upto + 1)) + j * 1000);
                    const base = { scenarioIndex: k + meta.indexBase, ...(meta.labVersion ? { labVersion: meta.labVersion } : {}) };
                    put(`users/${s.uid}/game_scores/${id2}/scenario_attempts/${k}a`, { ...base, choiceIndex: firstRight ? best : wrong, score: firstRight ? 3 : 1, timestamp: at(0) });
                    if (!firstRight && rnd() < 0.75) put(`users/${s.uid}/game_scores/${id2}/scenario_attempts/${k}b`, { ...base, choiceIndex: best, score: 3, replay: true, timestamp: at(1) });
                }
            }
        }
        if (r.prefix) {
            const upto = done ? stepsTotal : step;
            for (let k = 1; k <= Math.min(upto, 4); k++) put(`events/${id2}_rev${k}`, { uid: s.uid, sessionId: id2, module: r.module, stream: r.stream, event: `${r.prefix}_reveal`, meta: { step: k, matched: rnd() < right - k * 0.08, ...(classPlay ? { mode: 'class' } : {}) }, ts: T(start + k * 60e3) });
            if (classPlay) put(`events/${id2}_mode`, { uid: s.uid, sessionId: id2, module: r.module, stream: r.stream, event: `${r.prefix}_mode`, meta: { mode: 'class' }, ts: T(start) });
        }
        return { start: start + ms, id2 };
    }
    const rate = (s, id, stars, at, comment) => put(`course_feedback/${s.uid}_${id}`, { uid: s.uid, gameName: regRow(id).gameName, rating: stars, ...(comment ? { feedback: comment } : {}), source: 'end-prompt', timestamp: T(at + 5 * MIN) });
    return { play, rate };
}

// What each module's telemetry looks like (module id on the session, stream, gameName, steps),
// and which write game_scores (and answers: `meta`, a module-data.js id) or reveals (`prefix`).
const MODULE_REG = {
    'the-dig': { module: 'the-dig', stream: 'dig', gameName: 'The Dig', stepsTotal: 7, prefix: 'dig' },
    'water-cycle': { module: 'water-cycle', stream: 'water-cycle', gameName: 'Where rain comes from', stepsTotal: 6, prefix: 'wc' },
    'reasons-for-the-seasons': { module: 'reasons-for-the-seasons', stream: 'seasons', gameName: 'Reasons for the Seasons', stepsTotal: 7, prefix: 'rs' },
    'la-habana': { module: 'la-habana', stream: 'espanol', gameName: 'La Habana', stepsTotal: 14, scores: true },
    'el-mundial': { module: 'el-mundial', stream: 'espanol', gameName: 'El Mundial', stepsTotal: 10, scores: true },
    'el-viaje': { module: 'el-viaje', stream: 'espanol', gameName: 'El Viaje', stepsTotal: 12, scores: true },
    'estampas-heredia-n1': { module: 'estampas-heredia-n1', stream: 'espanol', gameName: 'Estampas · Heredia, Nivel 1', stepsTotal: 7, scores: true },
    'take-the-bait': { module: 'take-the-bait', stream: 'take-the-bait', gameName: 'Take the Bait', stepsTotal: 3 },
    'ser-o-estar': { module: 'ser-o-estar', stream: 'espanol', gameName: '¿Ser o estar?', stepsTotal: 10, scores: true },
    ddc: { module: 'digital-decisions', stream: 'core', gameName: 'Digital Decisions Challenge', stepsTotal: 28, scores: true, meta: 'ddc' },
    aic: { module: 'aic', stream: 'core', gameName: 'AI Decisions Challenge', stepsTotal: 24, scores: true, meta: 'aic' },
    'privacy-security': { module: 'privacy-security', stream: 'core', gameName: 'Privacy & Security', stepsTotal: 7, scores: true, meta: 'privacy-security' },
    'social-intelligence': { module: 'social-intelligence', stream: 'core', gameName: 'Social Intelligence', stepsTotal: 7, scores: true, meta: 'social-intelligence' },
    'ai-companions': { module: 'ai-companions', stream: 'core', gameName: 'AI Companions & Real Friends', stepsTotal: 6, scores: true, meta: 'ai-companions' },
    'ten-voices-one-source': { module: 'ten-voices-one-source', stream: 'core', gameName: 'Ten Voices, One Source', stepsTotal: 6, scores: true },
    'read-the-signal': { module: 'read-the-signal', stream: 'core', gameName: 'Read the Signal', stepsTotal: 10, scores: true },
    'money-moves': { module: 'money-moves', stream: 'core', gameName: 'Money Moves', stepsTotal: 10, scores: true },
};
