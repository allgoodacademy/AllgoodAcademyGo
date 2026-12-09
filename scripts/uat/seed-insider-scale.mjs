// Seeds the LOCAL Firestore emulator (never production) with a dataset the size Insider reads
// in production (measured 2026-11-28: 56,290 scenario_attempts, 3,953 game_scores, 1,891
// users), so Insider's load time can be measured before and after a change.
//
//   firebase emulators:start --only auth,firestore --project allgood-academy
//   node scripts/uat/seed-insider-scale.mjs
//
// Refuses to run unless FIRESTORE_EMULATOR_HOST points at localhost. Nicknames are made up.
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST)) throw new Error('FIRESTORE_EMULATOR_HOST must point at a local emulator');

const APP = 'allgood-academy';
initializeApp({ projectId: APP });
const db = getFirestore();
const root = db.collection('artifacts').doc(APP);
const NOW = Date.now(), DAY = 86400000;
const ts = (ms) => Timestamp.fromMillis(ms);
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (n) => Math.floor(rnd() * n);

// SCALE=8 seeds one eighth of it. The Firestore emulator drops any read that streams more
// than about 10,000 documents at once (production does not), so the page from before
// 2026-11-28, which read everything in one go, can only be timed here at a reduced scale.
const SCALE = Math.max(1, Number(process.env.SCALE) || 1);
const USERS = Math.round(1891 / SCALE), SCORES = Math.round(3953 / SCALE), ATTEMPTS = Math.round(56290 / SCALE), SESSIONS = Math.round(2400 / SCALE), EVENTS = Math.round(3200 / SCALE);
const CHALLENGES = [['Digital Decisions Challenge', 'digital-decisions', 28, 84], ['Real World Ready Challenge', 'rwr-challenge', 24, 72], ['Room to Think Challenge', 'rtt-challenge', 24, 72]];
const LABS = [['Social Intelligence', 'social-intelligence', 7], ['Privacy & Security', 'privacy-security', 6], ['Money as a Skill', 'money-as-a-skill', 7], ['Where You Say It', 'where-you-say-it', 6]];
const GAMES = [['Read the Signal', 'read-the-signal'], ['Before You Send', 'before-you-send'], ['The Rumor Mill', 'the-rumor-mill'], ['Money Moves', 'money-moves']];
const OFF = [['Where rain comes from', 'water-cycle', 'water-cycle', 6], ['Wolves & Deer', 'wolves-and-deer', 'wolves-and-deer', 6], ['The Dig', 'the-dig', 'dig', 7], ['El Viaje', 'el-viaje', 'espanol', 12], ['La selva', 'la-selva', 'espanol', 11], ['Take the Bait', 'take-the-bait', 'take-the-bait', 3], ['Pattern Lab', 'pattern-lab', 'pattern-lab', 9]];
const NAMES = ['Maya', 'Jordan', 'Sam', 'Alex', 'Priya', 'Diego', 'Ava', 'Noah', 'Zoe', 'Eli', 'Lena', 'Marcus', 'Ivy', 'Theo', 'Nia', 'Owen', 'Ruby', 'Kai'];
const SOURCES = [{}, {}, { src: 'email', utmCampaign: 'outreach-2026-11' }, { src: 'facebook' }, { src: 'tpt' }, { refHost: 'google.com' }, { src: 'test' }];

const w = db.bulkWriter();
w.onWriteError((e) => { console.error(e.message); return false; });
const uid = (i) => `scale_u${String(i).padStart(4, '0')}`;

for (let c = 0; c < 6; c++) {
  const code = `SCALE${c + 1}`;
  w.set(root.collection('classrooms').doc(code), {
    teacherUid: `scale_t${c}`, teacherName: `Scale Teacher ${c + 1}`, name: `Period ${c + 1}`, createdAt: ts(NOW - 60 * DAY),
    assignedModules: ['social-intelligence', 'ddc'], assignedGames: ['read-the-signal', 'take-the-bait'], assignedSims: ['water-cycle', 'el-viaje'],
  });
  w.set(root.collection('users').doc(`scale_t${c}`), { role: 'teacher', displayName: `Scale Teacher ${c + 1}`, email: `scale-teacher${c + 1}@example.com`, classroomCode: code, lastLogin: ts(NOW - int(20) * DAY) });
}
for (let i = 0; i < USERS - 6; i++) {
  const inClass = i < Math.min(150, USERS / 4);
  w.set(root.collection('users').doc(uid(i)), {
    role: 'student', isGuest: true, displayName: inClass || rnd() < 0.3 ? `${pick(NAMES)} ${int(90) + 10}` : 'Guest',
    ...(inClass ? { classroomCode: `SCALE${(i % 6) + 1}` } : {}), lastLogin: ts(NOW - int(120) * DAY - int(DAY)),
  });
}
// game_scores: challenge rows carry the attempts under them.
const challengeDocs = [];
for (let i = 0; i < SCORES; i++) {
  const u = uid(int(USERS - 6)), at = NOW - int(150) * DAY - int(DAY), sid = `session_${at}_${i}`;
  const r = rnd();
  let data;
  if (r < 0.62) {
    const [name, , n, max] = pick(CHALLENGES); const fs = Math.round(max * (0.45 + rnd() * 0.55));
    data = { gameName: name, finalScore: fs, maxScore: max, percentage: Math.round((fs / max) * 100), rank: 'Agent', lastUpdated: ts(at) };
    challengeDocs.push({ u, sid, n, at });
  } else if (r < 0.9) {
    const [name] = pick(LABS); data = { gameName: name, completed: rnd() < 0.6, lastUpdated: ts(at) };
  } else {
    const [name] = pick([...GAMES, ['El Viaje'], ['Take the Bait']]); data = { gameName: name, completed: true, percentage: 50 + int(50), score: int(5), lastUpdated: ts(at) };
  }
  w.set(root.collection('users').doc(u).collection('game_scores').doc(sid), data);
}
for (let k = 0; k < ATTEMPTS; k++) {
  const d = challengeDocs[k % challengeDocs.length], idx = Math.floor(k / challengeDocs.length) % d.n;
  w.set(root.collection('users').doc(d.u).collection('game_scores').doc(d.sid).collection('scenario_attempts').doc(`scenario_${idx}_${k}`), {
    scenarioIndex: idx, choiceIndex: int(4), score: int(4), effectiveness: pick(['weak', 'ok', 'strong']), question: `Scenario ${idx + 1}: what would you do?`, timestamp: ts(d.at + idx * 20000),
  });
}
for (let i = 0; i < Math.round(1200 / SCALE); i++) {
  const u = uid(int(USERS - 6));
  w.set(root.collection('users').doc(u).collection('launches').doc(`l${i}`), { courseName: pick(['Digital Decisions', 'Read the Signal', 'Social Intelligence', 'Real World Ready Challenge']), targetUrl: '/x/', timestamp: ts(NOW - int(90) * DAY) });
  w.set(root.collection('users').doc(u).collection('module_progress').doc(pick(['social-intelligence', 'digital-decisions', 'read-the-signal', 'privacy-security'])), { highestUnlocked: int(6), completed: rnd() < 0.4, lastUpdated: ts(NOW - int(90) * DAY) });
}
const sess = [];
for (let i = 0; i < SESSIONS; i++) {
  const core = rnd() < 0.7;
  const [gameName, module, stream, steps] = core ? (() => { const x = pick([...CHALLENGES, ...LABS, ...GAMES.map((g) => [...g, 10])]); return [x[0], x[1], 'core', x[2]]; })() : pick(OFF);
  const u = uid(i % 5 === 0 ? int(Math.min(150, USERS / 4)) : int(USERS - 6)), at = NOW - int(100) * DAY - int(DAY), maxStep = 1 + int(steps), completed = maxStep === steps;
  const id = `session_${at}_s${i}`;
  sess.push({ id, u, module, gameName, stream, at });
  w.set(root.collection('sessions').doc(id), {
    uid: u, role: 'student', isGuest: true, module, gameName, stream, sessionId: id, stepsTotal: steps, startedAt: ts(at), lastSeenAt: ts(at + 600000),
    activeMs: 60000 + int(900000), maxStep, completed, device: pick(['desktop', 'mobile', 'tablet']), entry: pick(['dashboard', 'direct', 'external', 'site']), source: pick(SOURCES), path: '/x/',
    ...(stream === 'espanol' ? { summary: { gates: { 1: 1, 2: int(2) }, mode: pick(['solo', 'class']) } } : {}),
  });
}
for (let i = 0; i < EVENTS; i++) {
  const s = pick(sess), t = s.at + int(600000);
  const ev = s.stream === 'espanol' ? { event: 'choice', meta: { scenarioIndex: 1 + int(4), choiceIndex: int(3), score: int(2), category: 'gate' } }
    : s.stream === 'water-cycle' || s.stream === 'wolves-and-deer' ? { event: `${s.stream === 'water-cycle' ? 'wc' : 'wd'}_${pick(['prediction', 'reveal', 'attempt'])}`, meta: { step: 1 + int(5), matched: rnd() < 0.5, mode: 'solo' } }
      : s.stream === 'dig' ? { event: pick(['dig_prediction', 'dig_reveal', 'dig_check_done', 'dig_mode']), meta: { v: '1.0', step: 1 + int(6), choiceId: 'no', prediction: 'no', matched: rnd() < 0.5, case: pick(['meet', 'first', 'log', 'sea', 'gone', 'cut']), pick: 'no', match: rnd() < 0.5, pos: pick(['A', 'B', 'C', 'D']), mode: 'solo' } }
      : s.stream === 'pattern-lab' ? { event: 'choice', meta: { subtest: 'figure-matrices', level: 11 + int(3), correct: rnd() < 0.6, itemId: `fm_${int(99)}` } }
        : { event: pick(['module_open', 'step', 'choice', 'module_complete']), meta: { step: 1 + int(6) } };
  w.set(root.collection('events').doc(`scale_e${i}`), { uid: s.u, role: 'student', isGuest: true, module: s.module, gameName: s.gameName, stream: s.stream, sessionId: s.id, step: 1, device: 'desktop', entry: 'direct', ts: ts(t), clientTs: t, ...ev });
}
for (let i = 0; i < 40; i++) w.set(root.collection('messages').doc(`scale_m${i}`), { senderUid: uid(i), senderName: `${pick(NAMES)}`, source: pick(['Dashboard', 'Español hub']), message: 'Seeded test message.', timestamp: ts(NOW - i * DAY) });
for (let i = 0; i < 120; i++) w.set(root.collection('course_feedback').doc(`scale_f${i}`), { uid: uid(i), name: pick(NAMES), gameName: 'Digital Decisions Challenge', rating: 3 + int(3), feedback: i % 3 ? '' : 'Seeded comment.', timestamp: ts(NOW - int(60) * DAY) });
await w.close();
console.log(`seeded: ${USERS} users, ${SCORES} game_scores, ${ATTEMPTS} scenario_attempts, ${SESSIONS} sessions, ${EVENTS} events`);
