// AA-133: the people and classes the /demo/ personas stand on, before any play. Every time is
// { __rel: ms } relative to the moment the demo is opened (mock/fb-firestore.js resolves it).
// play.mjs then plays the real pages as these students and exports scripts/demo-seed/seed.json.
//
// Adding a persona: a row in personas.json, plus here any docs it needs (a teacher, a class,
// members). Sample people only: every name is invented and every email is @example.com.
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
    add('classrooms/OKF2ND', { teacherUid: O, teacherName: 'Ms. Okafor', name: '2nd period', createdAt: rel(0.001), assignedModules: [], assignedGames: [], assignedSims: [] });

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

    return { docs, students };
}
