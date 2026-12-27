// YOUR MOVE (AA-262): the live check. One student alone, one with one level assigned, one Present run, then all of it deleted.
//   node scripts/uat/ym1-live.mjs <suffix> [folder for screenshots]
// Makes UAT-TEST accounts on the live site only through live-visit.mjs. The class goes first, then each sign-in.
// The teacher's password is written to the screenshots folder, so a stopped run can still be cleaned up.
import { writeFileSync, mkdirSync } from 'node:fs';
import { openLive } from './live-visit.mjs';
import { play } from '../../tests/helpers/your-move-play.mjs';

const [suffix = 'ym1', out = '/tmp/ym1-live'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const day = new Date().toISOString().slice(0, 10), email = `UAT-TEST-${day}-${suffix}@example.com`, pw = `Uat-${crypto.randomUUID()}`;
writeFileSync(`${out}/teacher.json`, JSON.stringify({ email, pw }), { mode: 0o600 });
let failed = 0; const errors = [];
const check = (what, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${extra === '' ? '' : ` (${extra})`}`); };
const until = async (f, ms = 30000) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await f()) return true; } catch (e) { /* the page is moving on */ } await new Promise((r) => setTimeout(r, 500)); } return false; };
const watch = (page, who) => { page.setDefaultTimeout(45000); page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`)); return page; };
const uidOf = async (p) => { await p.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser); return p.evaluate(() => window.AuthCore.auth.currentUser.uid); };
const done = (p) => p.evaluate(async () => { const A = window.AuthCore, { getFirestore, doc, getDoc } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'); const s = await getDoc(doc(A.db || getFirestore(A.auth.app), 'artifacts/allgood-academy/users', A.auth.currentUser.uid, 'module_progress/your-move')); return s.exists() ? JSON.parse(s.data().state || '{}').done || {} : null; });
const wipe = (p) => p.evaluate(async () => { const A = window.AuthCore, { doc, deleteDoc } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'), u = A.auth.currentUser; await deleteDoc(doc(A.db, 'artifacts/allgood-academy/users', u.uid, 'module_progress/your-move')).catch(() => {}); await u.delete(); return true; });

const live = await openLive(); let T, code = '', kept = false; const people = [];
const size = { viewport: { width: 1366, height: 650 }, reducedMotion: 'reduce' };
try {
    // A visitor with no test tag: read with plain requests, which make no account.
    const text = async (u) => (await fetch(`https://allgoodacademy.com${u}`)).text();
    check('the page says noindex', /<meta name="robots" content="noindex/.test(await text('/your-move/')));
    for (const u of ['/sitemap.xml', '/simulations/', '/for-teachers/', '/data/search-index.json']) check(`${u} does not name it`, !/\/your-move\//.test(await text(u)));

    const solo = async () => {
        const b = await live.browser(size), p = watch(await b.visit('/your-move/'), 'solo'); people.push(p);
        const t0 = Date.now(); await p.click('.lv[data-n="1"]'); await p.waitForFunction(() => window.__ym && window.__ym.vs); check('alone: Level 1 speaks', true, `${((Date.now() - t0) / 1000).toFixed(1)}s after the tap`);
        await play(p, 1, { from: 'here' }); await uidOf(p);
        check('alone: Level 1 is saved', await until(async () => (await done(p) || {})[1])); await p.screenshot({ path: `${out}/solo-table.png` });
        await b.visit('/', p); await p.waitForFunction(() => window.agDash && window.agDash.settled); await p.waitForTimeout(2500); check('alone: Home does not name it while it is hidden', !(await p.evaluate(() => /Your Move/.test(document.querySelector('main').innerText)))); await p.screenshot({ path: `${out}/solo-home.png` });
    };
    const klass = async () => {
        const b = await live.browser(size); T = watch(await b.visit('/mission-control/'), 'teacher');
        await T.click('#btn-email-mode'); await T.fill('#teacher-email', email); await T.fill('#teacher-password', pw); await T.click('#btn-email-submit');
        await T.waitForSelector('#teacher-consent-checkbox', { state: 'visible' }); await T.check('#teacher-consent-checkbox'); await T.fill('#setup-class-name', 'UAT-TEST Your Move'); await T.click('#btn-create-class');
        await T.waitForURL((u) => u.pathname === '/'); const ready = () => T.waitForFunction(() => window.agTeacher && window.agTeacher.ready && window.agShowcase); await ready();
        code = await T.evaluate(async () => { const A = window.AuthCore, m = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js'); const s = await m.getDocs(m.query(m.collection(A.db, 'artifacts/allgood-academy/classrooms'), m.where('teacherUid', '==', A.auth.currentUser.uid))); return s.docs[0].id; });
        writeFileSync(`${out}/teacher.json`, JSON.stringify({ email, pw, code }), { mode: 0o600 }); check('teacher: a class', !!code, code);
        await b.visit('/?live=preview#home', T); await ready(); await T.waitForTimeout(1500);
        const rows = await T.evaluate(() => [...document.querySelectorAll('.sc-shelf h2')].map((h) => h.textContent)); check('teacher: the row is right after Skills Labs', rows.indexOf('Your Move') === rows.indexOf('Skills Labs') + 1 && rows.includes('Your Move')); await T.screenshot({ path: `${out}/teacher-home.png` });
        await T.evaluate(() => window.agShowcase.teacherHooks().openDetail('your-move:the-price')); await T.locator('[data-t="assign"][data-tid="your-move:the-price"]').first().click(); await T.waitForSelector('[data-asuse="the-price"][aria-pressed="true"]'); await T.screenshot({ path: `${out}/teacher-assign.png` }); await T.click('[data-asdone]'); await T.waitForTimeout(2500);

        const sb = await live.browser(size), p = watch(await sb.visit(`/join/?c=${code}`), 'student'); people.push(p);
        if (await p.locator('#ask').isVisible()) await p.click('[data-ans="new"]'); await p.fill('#code', code); await p.fill('#nickname', 'UAT-TEST Ana'); await p.click('#join-btn'); await p.waitForTimeout(6000); await uidOf(p);
        await sb.visit('/', p); check('assigned: Home asks for The Price only', await until(() => p.evaluate(() => { const s = [...document.querySelectorAll('.sc-shelf')].find((x) => x.querySelector('[data-id="your-move:the-price"]') && !/^Your Move/.test(x.querySelector('h2').textContent)); return s && s.querySelectorAll('[data-id^="your-move"]').length === 1; }))); await p.screenshot({ path: `${out}/student-asked.png` });
        await sb.visit('/your-move/?level=the-price', p); check('assigned: the page opens on Level 2', /Play Level 2/.test(await p.locator('#play').innerText())); await p.click('#play'); await p.waitForSelector('#cover', { state: 'hidden' }); await play(p, 2, { from: 'here' });
        check('assigned: Level 2 is saved', await until(async () => (await done(p) || {})[2])); await p.waitForTimeout(2000);
        await T.reload(); await ready(); await T.evaluate(() => window.agTeacher.openReport('your-move'));
        check('report: 1 of 1 finished The Price', await until(() => T.evaluate(() => /1 of 1 opened it, 1 finished The Price/.test(document.querySelector('main').innerText.replace(/\s+/g, ' '))))); await T.screenshot({ path: `${out}/report.png` });

        await b.visit('/your-move/?level=the-hand#present', T); await T.waitForFunction(() => document.body.classList.contains('present')); await T.click('#play'); await T.waitForSelector('#cover', { state: 'hidden' }); await play(T, 1, { from: 'here' });
        check('Present: played to the end, nothing saved', !Object.keys(await done(T) || {}).length); await T.screenshot({ path: `${out}/present.png` });
    };
    const ran = await Promise.allSettled([solo(), klass()]); for (const r of ran) if (r.status === 'rejected') check('a run stopped early', false, r.reason.message.slice(0, 400));
} finally {
    try {
        if (code) {
            await T.goto('https://allgoodacademy.com/?src=test'); await T.waitForFunction(() => window.AuthCore && window.AuthCore.auth.currentUser);
            const gone = await T.evaluate(async (c) => { const f = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js'); return (await f.httpsCallable(f.getFunctions(window.AuthCore.auth.app, 'us-central1'), 'teacherDeleteClass')({ code: c, dryRun: false, confirm: c })).data; }, code);
            kept = !gone; check('the class is deleted', !!gone, code);
        }
    } catch (e) { kept = true; check('the class is deleted', false, e.message); }
    // live-visit marks and checks accounts with their own sign-ins, so the sign-ins go after its check has what it needs.
    const uids = []; for (const p of people) uids.push(await uidOf(p).catch(() => '?'));
    for (const p of [...people, ...(kept || !T ? [] : [T])   // a class still there needs its teacher to delete it
    ]) await wipe(p).then(() => check('a sign-in is deleted', true), (e) => check('a sign-in is deleted', false, e.message));
    console.log('students', uids.join(' ')); console.log('page errors', errors.length, errors.join(' | '));
    try { console.log(await live.close()); } catch (e) { check('every account is marked as a test', false, e.message); }
}
process.exit(failed || errors.length ? 1 : 0);
