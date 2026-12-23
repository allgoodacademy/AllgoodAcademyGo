// UAT (AA-47): the Digital Decisions Challenge v3 against the LOCAL emulators.
//
//   node_modules/.bin/firebase emulators:start --only auth,firestore --project allgood-academy
//   python3 -m http.server 8765 --bind 127.0.0.1 --directory public
//   node scripts/uat/ddc-v3-progress.cjs        (BASE=http://127.0.0.1:8765 by default)
//
// auth-core.js has no emulator switch, so it is served with connectAuthEmulator /
// connectFirestoreEmulator added. Checks: a dd-v2 progress doc is ignored; answers write
// scenario_attempts with labVersion 3; the resume doc is overwritten whole (no v2 keys left);
// a reload resumes from Firestore alone; finishing writes completed:true; Revisit writes no
// attempt; Retake starts a new session id and leaves the old attempts as they were.
// Exits 1 on any failure.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const REPO = path.join(__dirname, '..', '..');
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST)) throw new Error('FIRESTORE_EMULATOR_HOST must point at a local emulator');
const { initializeApp } = require(REPO + '/node_modules/firebase-admin/lib/app');
const { getFirestore } = require(REPO + '/node_modules/firebase-admin/lib/firestore');
initializeApp({ projectId: 'allgood-academy' });
const db = getFirestore();
const authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\nimport { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n" +
  fs.readFileSync(REPO + '/public/js/auth-core.js', 'utf8')
    .replace(/const auth = getAuth\(app\);/, "const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });")
    .replace(/const db = getFirestore\(app\);/, "const db = getFirestore(app); connectFirestoreEmulator(db, '127.0.0.1', 8080);");
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const U = (uid) => `artifacts/allgood-academy/users/${uid}`;
const progressDoc = (uid) => db.doc(`${U(uid)}/module_progress/digital-decisions`);
const attempts = async (uid, sid) => (await db.collection(`${U(uid)}/game_scores/${sid}/scenario_attempts`).get()).docs.map((d) => d.data());

// Answers `count` scenarios from wherever the page is, alternating best / not-best picks.
async function play(page, count) {
  for (let done = 0, g = 0; done < count && g < 80; g++) {
    const scr = await page.evaluate(() => document.querySelector('.screen.on').id);
    if (scr === 's-res') break;
    if (scr === 's-start') { await page.click('#startbtn:visible, #fullbtn:visible'); continue; }
    if (scr === 's-check') { await page.click('#keepbtn'); continue; }
    const ci = await page.evaluate((d) => scen(viewing).choices.findIndex((c) => c.score === (d % 2 ? 1 : 3)), done);
    await page.click(`#choices button.choice[data-ci="${ci}"]`);
    await page.waitForSelector('#nextbtn:not([hidden])');
    done++;
    await page.click('#nextbtn'); await sleep(120);
  }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 650 } });
  await ctx.route('**/js/auth-core.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: authCore }));
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  const uidOf = async () => { for (let i = 0; i < 40; i++) { const u = await page.evaluate(() => window.AuthCore && window.AuthCore.auth.currentUser && window.AuthCore.auth.currentUser.uid); if (u) return u; await sleep(250); } return null; };

  await page.goto(BASE + '/educational-games/digital-decisions/');
  const uid = await uidOf();
  check('Anonymous session starts', !!uid, uid);

  // 1. Progress saved by dd-v2 is not restored into v3.
  await progressDoc(uid).set({ challengeVersion: 'dd-v2', answeredScenarioScores: { 1: 3, 2: 3, 3: 3, 4: 1, 5: 0 }, totalChallengeScore: 10 });
  await page.reload(); await uidOf(); await sleep(1500);
  check('dd-v2 progress is ignored', (await page.evaluate(() => total())) === 0);

  // 2. Ten answers: attempts carry labVersion 3, and the resume doc is written whole.
  const sid1 = await page.evaluate(() => window.sessionId);
  await play(page, 10); await sleep(2000);
  const a1 = await attempts(uid, sid1);
  check('10 scenario_attempts written', a1.length === 10, `${a1.length}`);
  check('every attempt has labVersion 3 and dd-v3', a1.every((a) => a.labVersion === 3 && a.challengeVersion === 'dd-v3'));
  check('every attempt score is 3, 1 or 0 and matches its choice', await page.evaluate((a1) => a1.every((a) => SCENARIO_DATA[a.scenarioIndex - 1].choices[a.choiceIndex].score === a.score), a1));
  const p1 = (await progressDoc(uid).get()).data();
  check('resume doc is dd-v3 with exactly 10 answers', p1.challengeVersion === 'dd-v3' && Object.keys(p1.answeredScenarioScores).length === 10, JSON.stringify(Object.keys(p1.answeredScenarioScores)));
  const gs1 = (await db.doc(`${U(uid)}/game_scores/${sid1}`).get()).data();
  check('session doc has partial categoryScores', gs1 && gs1.categoryScores && gs1.challengeVersion === 'dd-v3' && !gs1.completed);

  // 3. Reload resumes from Firestore alone (the page keeps no local copy of answers).
  const before = await page.evaluate(() => JSON.stringify({ a: answeredScenarioScores, d: dealOrder, o: optionOrder }));
  await page.reload(); await uidOf(); await sleep(2000);
  const after = await page.evaluate(() => JSON.stringify({ a: answeredScenarioScores, d: dealOrder, o: optionOrder }));
  check('reload resumes the same answers, order and shuffle', before === after);
  check('Start screen offers to continue', /Continue|Keep going|Pick up/i.test(await page.textContent('#s-start')));

  // 4. Take a break mid-topic and come back through a topic card.
  const sid2 = await page.evaluate(() => window.sessionId);
  check('reload got a new session id', sid2 !== sid1);
  await page.click('#tcards .tcard[data-k="professional_brand"]'); await sleep(200);
  for (let i = 0; i < 7; i++) {
    const ci = await page.evaluate(() => scen(viewing).choices.findIndex((c) => c.score === 3));
    await page.click(`#choices button.choice[data-ci="${ci}"]`); await page.waitForSelector('#nextbtn:not([hidden])');
    await page.click('#nextbtn'); await sleep(120);
  }
  check('finishing a topic shows the check-in', await page.isVisible('#s-check'));
  await page.click('#breakbtn'); await sleep(200);
  check('See all four topics returns to Start with the topic marked done', await page.isVisible('#s-start') && /Done/.test(await page.textContent('#tcards .tcard[data-k="professional_brand"]')));
  await play(page, 11); await sleep(2500);
  check('all 28 answered', (await page.evaluate(() => total())) === 28);
  check('Results screen shows', await page.isVisible('#s-res'));
  const a2 = await attempts(uid, sid2);
  check('18 more attempts in the second session, none repeated', a2.length === 18 && a2.every((a) => !a1.some((b) => b.scenarioIndex === a.scenarioIndex)));
  const gs2 = (await db.doc(`${U(uid)}/game_scores/${sid2}`).get()).data();
  check('final score doc completed', gs2 && gs2.completed === true && typeof gs2.finalScore !== 'undefined', JSON.stringify({ completed: gs2 && gs2.completed, finalScore: gs2 && gs2.finalScore }));

  // 5. Revisit writes nothing.
  const rev = await page.$('#review button[data-n]');
  if (rev) { await rev.click(); await sleep(400); await page.click('#nextbtn'); await sleep(1500); }
  check('Revisit wrote no attempt', (await attempts(uid, sid2)).length === 18 && (await attempts(uid, sid1)).length === 10);

  // 6. Retake: new session, old attempts untouched, resume doc emptied.
  await page.click('#retakebtn'); await sleep(1500);
  const sid3 = await page.evaluate(() => window.sessionId);
  check('Retake starts a new session id', sid3 !== sid2);
  const p3 = (await progressDoc(uid).get()).data();
  check('resume doc cleared after Retake', Object.keys(p3.answeredScenarioScores || {}).length === 0);
  await play(page, 2); await sleep(1500);
  check('new session gets its own attempts', (await attempts(uid, sid3)).length === 2 && (await attempts(uid, sid2)).length === 18);

  check('No page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
