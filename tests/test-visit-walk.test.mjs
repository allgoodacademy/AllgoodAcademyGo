// TEST VISITS (AA-199, UT2): an account made on a ?src=test visit hides itself from Insider, whatever
// its name, and nobody else's is ever touched. The real pages and rules, on the LOCAL emulators.
//
//   npm run test:test-visit
//
// Skips (does not fail) without Playwright or FIRESTORE_EMULATOR_HOST.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { skip, setUp, tearDown, device, teacher, member, uidOf, until, base, D, authCore, adminAuth, PHONE, LAPTOP, RUN } from './helpers/live-walk.mjs';
import { openLive } from '../scripts/uat/live-visit.mjs';

before(async () => { if (!skip) await setUp(); });
after(tearDown);

const LAB = '/jsh/digital-decisions-lab/', GAME = '/educational-games/money-moves/', SIM = '/simulations/seasons/';
const profile = async (uid) => (await D(`users/${uid}`).get()).data();
const GENERATED = /^\w+ \w+ \d{2}$/;
// First interaction, and the profile it writes.
async function engage(page) {
    const uid = await uidOf(page);
    await page.keyboard.press('Shift');
    await until(() => profile(uid), 'the profile is written');
    return profile(uid);
}
// A visit's write to an EXISTING profile shows only as a newer lastLogin.
async function revisit(d, url, uid) {
    const was = (await profile(uid)).lastLogin;
    await d.page.goto(url);
    assert.equal(await uidOf(d.page), uid);
    await d.page.keyboard.press('Shift');
    await until(async () => String((await profile(uid)).lastLogin?.toMillis()) !== String(was?.toMillis?.()), 'the visit is written');
    return profile(uid);
}

test('a new guest on a test visit is marked, with no typed name', { skip }, async () => {
    const d = await device(LAPTOP);
    await d.page.goto(`${base}${LAB}?src=test`);
    const p = await engage(d.page);
    assert.equal(p.isTest, true);
    assert.match(p.displayName, GENERATED);
    await d.ctx.close();
});

test('…also when the first tap comes on another page, or in a new tab', { skip }, async () => {
    for (const first of ['/about/', '/join/', LAB]) {
        const d = await device(PHONE);
        await d.page.goto(`${base}${first}?src=test`);
        assert.equal(await d.page.evaluate(() => JSON.parse(sessionStorage.getItem('ag_src')).src), 'test', first);
        if (first === LAB) await uidOf(d.page);
        await d.page.goto(`${base}${GAME}`);
        assert.equal((await engage(d.page)).isTest, true, first);
        await d.ctx.close();
    }
    const d = await device(LAPTOP);
    await d.page.goto(`${base}${LAB}?src=test`);
    const uid = await uidOf(d.page), tab = await d.ctx.newPage();   // a new tab has no ag_src of its own
    await tab.goto(`${base}${GAME}`);
    assert.equal(await uidOf(tab), uid);
    assert.equal((await engage(tab)).isTest, true);
    await d.ctx.close();
});

test('…also when the tab was first opened without the tag, or through an article', { skip }, async () => {
    const d = await device(LAPTOP);
    await d.page.goto(`${base}/about/?src=facebook`);
    await d.page.goto(`${base}/join/?src=test`);
    assert.equal(await d.page.evaluate(() => JSON.parse(sessionStorage.getItem('ag_src')).src), 'test');
    await d.page.goto(`${base}/how-i-build/mistakes-that-teach/`);
    await d.page.evaluate(() => { const a = document.querySelector('[data-try]'); a.addEventListener('click', (e) => e.preventDefault()); a.click(); });
    assert.equal(await d.page.evaluate(() => JSON.parse(sessionStorage.getItem('ag_src')).src), 'test');
    await d.ctx.close();
});

test('a normal new guest is not marked, whatever else the link says', { skip }, async () => {
    for (const q of ['', '?src=facebook', '?src=testimonials', '?src=contest']) {
        const d = await device(PHONE);
        await d.page.goto(`${base}${LAB}${q}`);
        assert.equal('isTest' in await engage(d.page), false, q);
        await d.ctx.close();
    }
});

test('a returning student on a test link is neither marked nor renamed', { skip }, async () => {
    const d = await device(LAPTOP);
    await d.page.goto(`${base}${LAB}`);
    const was = await engage(d.page), uid = await uidOf(d.page);
    const now = await revisit(d, `${base}${GAME}?src=test`, uid);
    assert.equal('isTest' in now, false);
    assert.equal(now.displayName, was.displayName);
    await d.ctx.close();

    // One who only played a simulation has an account and no profile yet: still not ours.
    const s = await device(LAPTOP);
    await s.page.goto(`${base}${SIM}`);
    const sim = await uidOf(s.page);
    assert.equal(await profile(sim), undefined);
    await s.page.goto(`${base}${LAB}?src=test`);
    assert.equal('isTest' in await engage(s.page), false);
    assert.equal(await uidOf(s.page), sim);
    await s.ctx.close();
});

test('a student in a class, a saved student and a teacher on a test link are not marked or renamed', { skip }, async () => {
    const T = await teacher('uta', [`UT${RUN}`]);
    const S = await member(`UT${RUN}`, LAPTOP);
    await D(`users/${S.uid}`).set({ displayName: 'Ana' }, { merge: true });
    const s = await revisit(S, `${base}${LAB}?src=test`, S.uid);
    assert.equal('isTest' in s, false); assert.equal(s.displayName, 'Ana');

    // Saved with a code: the same uid with an email sign-in, still a guest on the profile.
    const saved = `uts_${RUN}`, email = `${saved.toLowerCase().replace(/_/g, '')}@save.allgoodacademy.com`;
    await adminAuth.createUser({ uid: saved, email, password: 'ut2-password-1' });
    await D(`users/${saved}`).set({ role: 'student', isGuest: true, displayName: 'Jada' });
    const K = await device(LAPTOP);
    await K.page.goto(`${base}${LAB}?src=test`);
    const guest = await uidOf(K.page);
    await K.page.evaluate(([e, p]) => window.__signIn(e, p), [email, 'ut2-password-1']);
    for (const d of [{ ...K, uid: saved, name: 'Jada' }, { ...T, name: 'Ms. Rivera' }]) {
        await d.page.goto(`${base}${GAME}?src=test`);
        assert.equal(await uidOf(d.page), d.uid);
        await d.page.keyboard.press('Shift');
        await d.page.waitForTimeout(1500);
        const p = await profile(d.uid);
        assert.equal('isTest' in p, false, d.name); assert.equal(p.displayName, d.name);
    }
    assert.notEqual(guest, saved);
    for (const d of [T, S, K]) await d.ctx.close();
});

test('a marked guest stays marked on a later visit with no tag, and after a new name', { skip }, async () => {
    const d = await device(LAPTOP);
    await d.page.goto(`${base}${LAB}?src=test`);
    await engage(d.page);
    const uid = await uidOf(d.page), tab = await d.ctx.newPage();
    assert.equal((await revisit({ page: tab }, `${base}${GAME}`, uid)).isTest, true);
    await tab.evaluate(() => window.AuthCore.writeStudentProfile(window.AuthCore.auth.currentUser, { displayName: 'Sam' }));
    const p = await profile(uid);
    assert.equal(p.isTest, true); assert.equal(p.displayName, 'Sam');
    await d.ctx.close();
});

test('the live-visit helper: every tab is tagged, and close() leaves no unmarked account', { skip }, async () => {
    const prepare = (ctx) => ctx.route('**/js/auth-core.js*', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }));
    const live = await openLive({ base, firestore: `http://${process.env.FIRESTORE_EMULATOR_HOST}`, prepare, waitMs: 2000 });
    const want = {};
    let old;
    try {
        const a = await live.browser(), page = await a.visit(LAB);
        assert.equal(new URL(page.url()).searchParams.get('src'), 'test');
        await engage(page); want[await uidOf(page)] = 'itself';

        const b = await live.browser(), tab = await b.context.newPage();   // around visit(), no tag in the address
        await tab.goto(`${base}${GAME}`);
        await engage(tab); want[await uidOf(tab)] = 'itself';

        const c = await live.browser();   // never tapped: an account with no profile
        want[await uidOf(await c.visit(SIM))] = 'at close';

        // A teacher made under an ordinary name, on a browser with no guest first.
        const t = await live.browser(), tp = await t.visit('/mission-control/');
        await tp.waitForFunction(() => window.AuthCore);
        const uid = await tp.evaluate((e) => window.AuthCore.teacherEmailSignIn(e, 'ut2-password-1', 'create').then((u) => u.uid), `ut2-${RUN.toLowerCase()}@example.com`);
        want[uid] = 'at close';

        // Signing in to an older account is not making one: close() leaves it alone.
        old = `uto_${RUN}`;
        await adminAuth.createUser({ uid: old, email: `${old.toLowerCase()}@example.com`, password: 'ut2-password-1' });
        await D(`users/${old}`).set({ role: 'student', displayName: 'Mr. Bell' });
        const o = await live.browser(), op = await o.visit('/mission-control/');
        await op.waitForFunction(() => window.__signIn);
        await op.evaluate((e) => window.__signIn(e, 'ut2-password-1'), `${old.toLowerCase()}@example.com`);

        await assert.rejects(a.visit('https://example.com/'), /opens .* only/);
    } finally {
        const got = Object.fromEntries((await live.close()).map((x) => [x.uid, x.marked]));
        assert.deepEqual(got, want);
    }
    for (const uid of Object.keys(want)) assert.equal((await profile(uid)).isTest, true);
    assert.equal('isTest' in await profile(old), false);
});
