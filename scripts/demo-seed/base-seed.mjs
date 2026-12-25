// AA-133: the people and classes the /demo/ personas stand on, before any play. Every time is
// { __rel: ms } relative to the moment the demo is opened (mock/fb-firestore.js resolves it).
// play.mjs then plays the real pages as these students and exports scripts/demo-seed/seed.json.
//
// Adding a persona: a row in personas.json, plus here any docs it needs (a teacher, a class,
// members). Sample people only: every name is invented and every email is @example.com.
import { readFileSync } from 'node:fs';
import { MODULE_DATA } from '../../public/mission-control/module-data.js';
const REG = JSON.parse(readFileSync(new URL('../../public/data/modules-registry.json', import.meta.url), 'utf8')).modules;

export const A = 'artifacts/allgood-academy';
const D = 86400000;
const rel = (days) => ({ __rel: -Math.round(days * D) });

export function baseSeed() {
    const docs = [];
    const students = [];   // [uid, name, classCode]
    const add = (path, data) => docs.push([`${A}/${path}`, data]);
    const teacher = (uid, d) => add(`users/${uid}`, { role: 'teacher', teacherConsent: { acceptedAt: rel(d.consentDays), version: '2026-11' }, lastLogin: rel(0), ...d.doc });
    const member = (code, uid, name, { joinedDays, lastLoginDays }) => {
        add(`users/${uid}`, { role: 'student', classroomCode: code, displayName: name, isGuest: true, ...(lastLoginDays == null ? {} : { lastLogin: rel(lastLoginDays) }) });
        // AA-151: the class's nickname lives on the membership (`nickname`), as /join/ writes it.
        add(`classroom_members/${code}_${uid}`, { uid, classroomCode: code, nickname: name, joinedAt: rel(joinedDays) });
        students.push([uid, name, code]);
    };

    // Ms. Rivera: Pro, two classes, already set up.
    const T = 'mk_teacher', C1 = 'RVR4TH', C2 = 'RVSP2B';
    teacher(T, { consentDays: 60, doc: { classroomCode: C1, displayName: 'Ms. Rivera', email: 'ms.rivera@example.com', weeklyReport: true, productUpdates: { optedIn: true },
        teaching: { [C1]: { subject: 'Advisory / SEL', grades: ['6–8'], gap: '', at: rel(20) } } } });
    add(`teacher_plans/${T}`, { plan: 'pro', proUntil: { __rel: 200 * D } });
    add(`teacher_free_class/${T}`, { firstClassCode: C1, createdAt: rel(60) });
    add(`classrooms/${C1}`, { teacherUid: T, teacherName: 'Ms. Rivera', name: '4th period', createdAt: rel(60),
        assignedModules: ['social-intelligence', 'privacy-security', 'digital-citizenship', 'professional-brand'], assignedGames: ['read-the-signal'], assignedSims: ['water-cycle'], assignedDue: {},
        // AA-134: what 4th period is working on (her strip; "Ms. Rivera wants you to work on").
        focus: { skills: ['dc.safety.spot-scam', 'sel.self.pause-reply', 'dc.info.check-source'], packs: [], notSure: false, setAt: rel(20) } });
    add(`classrooms/${C2}`, { teacherUid: T, teacherName: 'Ms. Rivera', name: 'Spanish 2', createdAt: rel(40),
        assignedModules: ['estampas-heredia-n1', 'el-mundial'], assignedGames: ['ser-o-estar'], assignedSims: [] });
    ['Ana R.', 'Ben T.', 'Carlos M.', 'Dee T.', 'Eli W.', 'Faith O.', 'Gabe L.', 'Hana K.', 'Isaiah P.', 'Jada B.', 'Kai N.', 'Lena S.', 'Mateo G.', 'Nia F.', 'Owen D.', 'Priya V.', 'Quinn A.', 'Rosa E.', 'Sam H.', 'Tyler J.', 'Uma C.', 'Vic Z.', 'Will Y.', 'Zoe X.']
        .forEach((n, i) => member(C1, `mk_s${String(i).padStart(2, '0')}`, n, { joinedDays: 30, lastLoginDays: 1 }));
    ['Alex', 'Bri', 'Cam', 'Dani', 'Emi', 'Fer', 'Gio', 'Ivy']
        .forEach((n, i) => member(C2, `mk_p${String(i).padStart(2, '0')}`, n, { joinedDays: 20, lastLoginDays: 1 }));

    // Mr. Bell: free plan, 3rd period, 20 students. Social Intelligence assigned four days ago:
    // play.mjs has 17 finish it and 2 stop on Case 1; the 20th never logs in.
    const B = 'mk_bell', CB = 'BELL3P';
    teacher(B, { consentDays: 21, doc: { classroomCode: CB, displayName: 'Mr. Bell', email: 'mr.bell@example.com', weeklyReport: true } });
    add(`teacher_free_class/${B}`, { firstClassCode: CB, createdAt: rel(21) });
    add(`classrooms/${CB}`, { teacherUid: B, teacherName: 'Mr. Bell', name: '3rd period', createdAt: rel(21), assignedModules: ['social-intelligence'], assignedGames: [], assignedSims: [], firstAssignedAt: rel(4) });
    ['Aiden C.', 'Bella M.', 'Chris P.', 'Daniela R.', 'Ethan W.', 'Fiona L.', 'Grace H.', 'Henry S.', 'Isla T.', 'Jake N.', 'Kira D.', 'Liam O.', 'Maya J.', 'Noah K.', 'Olivia F.', 'Parker G.', 'Riley B.', 'Sofia A.', 'Theo V.', 'Violet E.']
        .forEach((n, i) => member(CB, `mk_b${String(i).padStart(2, '0')}`, n, { joinedDays: i < 19 ? 14 : 13, lastLoginDays: i < 19 ? 2 : null }));

    // Ms. Okafor: just made her class, nothing else.
    const O = 'mk_okafor';
    teacher(O, { consentDays: 0.001, doc: { classroomCode: 'OKF2ND', displayName: 'Ms. Okafor', email: 'ms.okafor@example.com' } });
    add(`teacher_free_class/${O}`, { firstClassCode: 'OKF2ND', createdAt: rel(0.001) });
    // AA-159 (ST1): she has already said what 2nd period works on (focus skills, AA-134), but assigned nothing:
    // every tile is un-assigned and the ones that teach those skills carry "Your focus".
    add('classrooms/OKF2ND', { teacherUid: O, teacherName: 'Ms. Okafor', name: '2nd period', createdAt: rel(0.001), assignedModules: [], assignedGames: [], assignedSims: [],
        focus: { skills: ['dc.safety.spot-scam', 'sel.social.right-room'], packs: [], notSure: false, setAt: rel(0.001) } });

    // Mr. Diaz: assigned yesterday, 4 joined, nobody started.
    const Z = 'mk_diaz';
    teacher(Z, { consentDays: 2, doc: { classroomCode: 'DZ5TH', displayName: 'Mr. Diaz', email: 'mr.diaz@example.com' } });
    add(`teacher_free_class/${Z}`, { firstClassCode: 'DZ5TH', createdAt: rel(2) });
    add('classrooms/DZ5TH', { teacherUid: Z, teacherName: 'Mr. Diaz', name: '5th period', createdAt: rel(2), assignedModules: ['social-intelligence'], assignedGames: [], assignedSims: [], firstAssignedAt: rel(1) });
    ['Ana R.', 'Ben T.', 'Cami L.', 'Dev P.'].forEach((n, i) => member('DZ5TH', `mk_d${String(i).padStart(2, '0')}`, n, { joinedDays: 0.6, lastLoginDays: 0.5 }));

    // AA-151 (MC1): one student, two classes. Mr. Chen's Math 7 shared The Snowball through
    // Google Classroom; later Ms. Adeyemi's Advisory shared Privacy & Security with its own code.
    // Mia typed "Mia T." for math and "Mia" for advisory: each roster shows its own name, and her
    // Home shows both teachers' rows, each under its teacher.
    const CH = 'mk_chen', CM = 'CHN7MA', AD = 'mk_adeyemi', CA = 'ADV6B';
    teacher(CH, { consentDays: 30, doc: { classroomCode: CM, displayName: 'Mr. Chen', email: 'mr.chen@example.com' } });
    add(`teacher_free_class/${CH}`, { firstClassCode: CM, createdAt: rel(30) });
    add(`classrooms/${CM}`, { teacherUid: CH, teacherName: 'Mr. Chen', name: 'Math 7', createdAt: rel(30), assignedModules: [], assignedGames: [], assignedSims: ['snowball'], firstAssignedAt: rel(6) });
    teacher(AD, { consentDays: 14, doc: { classroomCode: CA, displayName: 'Ms. Adeyemi', email: 'ms.adeyemi@example.com' } });
    add(`teacher_free_class/${AD}`, { firstClassCode: CA, createdAt: rel(14) });
    add(`classrooms/${CA}`, { teacherUid: AD, teacherName: 'Ms. Adeyemi', name: 'Advisory', createdAt: rel(14), assignedModules: ['privacy-security'], assignedGames: [], assignedSims: [], firstAssignedAt: rel(2),
        focus: { skills: ['dc.safety.spot-scam'], packs: [], notSure: false, setAt: rel(10) } });
    const M = 'mk_m00';
    add(`users/${M}`, { role: 'student', classroomCode: CA, displayName: 'Mia', isGuest: true, joinSource: 'gc', lastLogin: rel(0.1) });
    add(`classroom_members/${CM}_${M}`, { uid: M, classroomCode: CM, nickname: 'Mia T.', joinedAt: rel(6) });
    add(`classroom_members/${CA}_${M}`, { uid: M, classroomCode: CA, nickname: 'Mia', joinedAt: rel(2) });
    ['Ari K.', 'Ben O.'].forEach((n, i) => member(CM, `mk_m0${i + 1}`, n, { joinedDays: 6, lastLoginDays: 1 }));

    // AA-141 (SB1): Rae K., Ms. Adeyemi's Advisory, has skill badges. She finished Privacy &
    // Security about six weeks ago (every Case right the first time) and has played the Digital
    // Decisions Challenge a scenario at a time since: right the first time on the app permissions, the
    // scam text, the data grab and the password, 34, 21, 13 and 6 days ago (so those four are Earned,
    // a lab and its Challenge, on dates spread over two months: Growth in her My skills panel, AA-206). She
    // missed the library computer there two days ago, so signing out is On its way with a new question
    // ready (Try it again, AA-208), and minutes ago the fundraiser post, so "Check it first" says a new
    // question opens tomorrow. Social Intelligence:
    // right on the group chat and asking clearly (On its way), wrong on standing up and pausing
    // before replying (Not yet). Written as the pages write them (scenario_attempts under each
    // play's game_scores), not played by play.mjs: she is not one of the rows it plays.
    const R = 'mk_sb00';
    const DDC_Q = MODULE_DATA.ddc.steps.map((x) => x.title);   // the Challenge writes each scenario's words as `question`
    add(`users/${R}`, { role: 'student', classroomCode: CA, displayName: 'Rae K.', isGuest: true, lastLogin: rel(0.1) });
    add(`classroom_members/${CA}_${R}`, { uid: R, classroomCode: CA, nickname: 'Rae K.', joinedAt: rel(45) });
    const play = (sid, gameName, days, extra, answers) => {
        add(`users/${R}/game_scores/${sid}`, { gameName, lastUpdated: rel(days), user: { uid: R, displayName: 'Rae K.', email: null }, ...extra });
        answers.forEach(([i, score, question, ago = days], k) => add(`users/${R}/game_scores/${sid}/scenario_attempts/scenario_${i}`,
            { scenarioIndex: i, choiceIndex: score === 3 ? 0 : 1, ...(score == null ? {} : { score, effectiveness: score === 3 ? 'Best' : score === 1 ? 'Fair' : 'Missed' }), question, ...extra.attempt, timestamp: rel(ago + 0.01 - k * 0.001) }));
    };
    play('session_sb_ps', 'Privacy & Security', 42, { completed: true, attempt: { labVersion: 2 } },
        [[0, null, 'Check before you trust'], [1, 3, 'Scam or legit?'], [2, 3, 'What does it need?'], [3, 3, 'How long to crack it?'], [4, 3, 'Why so curious?'], [5, 3, 'The shared laptop'], [6, null, 'Debrief']]);
    play('session_sb_ddc', 'Digital Decisions Challenge', 0, { completed: false, challengeVersion: 'dd-v3', attempt: { labVersion: 3, challengeVersion: 'dd-v3' } },
        [[8, 3, DDC_Q[7], 34], [9, 3, DDC_Q[8], 21], [10, 3, DDC_Q[9], 13], [11, 3, DDC_Q[10], 6], [14, 1, DDC_Q[13], 2], [19, 1, DDC_Q[18], 0]]);   // 1-based: step + 1
    play('session_sb_si', 'Social Intelligence', 5, { completed: true, attempt: { labVersion: 2 } },
        [[0, null, 'Hey there'], [1, 3, 'The group chat'], [2, 3, 'Same words, two rooms'], [3, 3, 'What do you actually say?'], [4, 0, "Sarah's big day"], [5, 0, 'Three seconds']]);
    // Her finished Lab as the page saves it, so "Review it first" (AA-208) opens on Case 6, answered.
    const RAE_PS = JSON.stringify({ answers: { c1: 'few', c2: { calls: { link: 'scam', prize: 'scam', clock: 'scam', sarah: 'legit', school: 'legit' }, at: 4 },
        c3: { calls: { camera: 'deny', torch: 'allow', contacts: 'deny', location: 'deny', mic: 'deny' }, checked: true }, c4: 'words', c4b: 'x10',
        c5: { flagged: ['school', 'where', 'alone'], checked: true }, c5b: 'who', c6: 'out' },
        deal: { c2: ['link', 'sarah', 'prize', 'clock', 'school'], c5a: ['alone', 'school', 'friend', 'where', 'phone', 'last'], c4: ['clever', 'words', 'same'], c5b: ['who', 'block', 'ignore'], c6: ['close', 'out', 'leave'] } });
    add(`users/${R}/module_progress/privacy-security`, { v: 2, highestUnlocked: 6, completed: true, finishedCount: 1, lastFinishedAt: rel(42), lastUpdated: rel(42), state: RAE_PS });
    add(`users/${R}/module_progress/social-intelligence`, { v: 2, highestUnlocked: 6, completed: true, finishedCount: 1, lastFinishedAt: rel(5), lastUpdated: rel(5) });

    // AA-159 (ST1): every skill tile state reachable on /demo/. Written as the pages write them (like
    // Rae's), not played by the bot.
    const DDC_QS = MODULE_DATA.ddc.steps.map((x) => x.title);
    const answered = (uid, name, sid, gameName, days, extra, answers) => {
        add(`users/${uid}/game_scores/${sid}`, { gameName, lastUpdated: rel(days), user: { uid, displayName: name, email: null }, ...extra });
        answers.forEach(([i, score, question], k) => add(`users/${uid}/game_scores/${sid}/scenario_attempts/scenario_${i}`,
            { scenarioIndex: i, choiceIndex: score === 3 ? 0 : 1, ...(score == null ? {} : { score, effectiveness: score === 3 ? 'Best' : score === 1 ? 'Fair' : 'Missed' }), question, ...extra.attempt, timestamp: rel(days + 0.01 - k * 0.0001) }));
    };
    // Mia (two classes): Privacy & Security Cases 1 to 3 right the first time (Advisory's lab), then the
    // scam scenario in the Challenge. Spotting a scam is Badge earned (a lab and its Challenge, and her
    // Advisory's focus skill); app permissions and passwords are On its way · 1 of 2 lessons; the rest Not yet.
    answered(M, 'Mia', 'session_mia_ps', 'Privacy & Security', 1, { completed: false, attempt: { labVersion: 2 } },
        [[0, null, 'Check before you trust'], [1, 3, 'Scam or legit?'], [2, 3, 'What does it need?'], [3, 3, 'How long to crack it?']]);
    answered(M, 'Mia', 'session_mia_ddc', 'Digital Decisions Challenge', 0.3, { completed: false, challengeVersion: 'dd-v3', attempt: { labVersion: 3, challengeVersion: 'dd-v3' } },
        [[9, 3, DDC_QS[8]]]);
    // Faith O. (back on the same Chromebook, 4th period): the bot also plays her through three Labs, so
    // her answers there are mixed. These come first (earlier, so they are her first tries): she was
    // right the first time on every counted Case of the four Digital Decisions Labs and Social
    // Intelligence, and in the whole Digital Decisions Challenge. Most Digital Decisions skills are
    // Badge earned; what is left is On its way or Not yet.
    const FD = 'mk_s05';
    const allRight = (modId, sid, days) => {
        const meta = MODULE_DATA[modId];
        const row = REG.find((m) => m.id === modId);
        const steps = Object.keys(row.items).map(Number).sort((x, y) => x - y);
        const ver = modId === 'ddc' ? { challengeVersion: 'dd-v3' } : {};
        answered(FD, 'Faith O.', sid, meta.gameNames[0], days, { completed: true, ...ver, attempt: { labVersion: meta.labVersion, ...ver } },
            steps.map((st) => [st + (meta.indexBase || 0), 3, meta.steps[st].title]));
        add(`users/${FD}/module_progress/${modId}`, { v: meta.labVersion, highestUnlocked: meta.stepsTotal, completed: true, finishedCount: 1, lastFinishedAt: rel(days), lastUpdated: rel(days) });
    };
    allRight('privacy-security', 'session_faith_ps', 7);
    allRight('digital-citizenship', 'session_faith_dc', 6);
    allRight('professional-brand', 'session_faith_pb', 5);
    allRight('social-intelligence', 'session_faith_si', 4);
    allRight('ddc', 'session_faith_ddc', 2);

    // AA-206 (IC1): skill goals ({ skill, at }, as AuthCore.setSkillGoal writes them). Rae picked the one
    // she is a lesson away from; five of Ms. Rivera's 4th period have one, two of them the same.
    const goal = (uid, skill, days) => { docs.find(([path]) => path === `${A}/users/${uid}`)[1].skillGoal = { skill, at: rel(days) }; };
    goal(R, 'dc.security.sign-out', 4);
    goal('mk_s01', 'dc.safety.spot-scam', 3);
    goal('mk_s07', 'dc.safety.spot-scam', 2);
    goal('mk_s05', 'dc.ai.check-claims', 1);
    goal('mk_s09', 'sel.self.pause-reply', 2);
    goal('mk_s12', 'dc.info.check-source', 4);

    return { docs, students };
}
