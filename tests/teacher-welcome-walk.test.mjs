// TEACHER WELCOME WALK (SE3, AA-213): the teacher sign-in screen and email accounts, on the real
// pages against the LOCAL auth + Firestore emulators.
//
//   npm run test:teacher-welcome
//
//   - The screen opens with the light bulb and "Welcome to Allgood Academy", both ways to sign in on
//     it, at 390 and 1366 wide, with axe.
//   - A new email teacher: a short password is refused and nothing is made; a 12-character one works;
//     the confirm link is sent once; Mission Control shows the reminder; "Email me the link" sends
//     another; opening the link and coming back takes the reminder away.
//   - A teacher from before with a 6-character password signs in, sees the reminder, and is sent
//     nothing she didn't ask for. A Google teacher sees no reminder.
//
// LIVE_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setUp, tearDown, skip, device, axe, shot, until, base, adminAuth, D, APP, RUN, PHONE, LAPTOP } from './helpers/live-walk.mjs';

const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const mail = (name) => `se3-${name}-${RUN}@example.com`.toLowerCase();
const links = async (email) => (await (await fetch(`http://${AUTH_EMU}/emulator/v1/projects/${APP}/oobCodes`)).json()).oobCodes
    .filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL');
const exists = (email) => adminAuth.getUserByEmail(email).then(() => true, () => false);
const reminder = (page) => page.locator('#confirm-email .cbanner');
const inClass = (page) => page.waitForSelector('#cls-sub .tcode-inline', { state: 'visible', timeout: 40000 });

before(async () => { if (!skip) await setUp(); });
after(tearDown);

async function signInScreen(size, search = '') {
    const d = await device(size, { role: 'teacher' });
    await d.page.goto(`${base}/mission-control/${search}`);
    await d.page.waitForSelector('#screen-signin', { state: 'visible', timeout: 30000 });
    return d;
}
async function seedTeacher(name, account) {
    const uid = `se3_${name}_${RUN}`, code = `S${name[0]}${RUN}`.toUpperCase();
    if (account.providerData) await adminAuth.importUsers([{ uid, ...account }]); else await adminAuth.createUser({ uid, ...account });
    await D(`classrooms/${code}`).set({ teacherUid: uid, teacherName: 'Ms. Rivera', name: 'Period 2', createdAt: new Date(Date.now() - 864e5) });
    await D(`teacher_free_class/${uid}`).set({ firstClassCode: code, createdAt: new Date() });
    await D(`users/${uid}`).set({ role: 'teacher', displayName: 'Ms. Rivera', email: account.email, classroomCode: code, teacherConsent: { acceptedAt: new Date(Date.now() - 30 * 864e5), version: 'v1' } });
    return uid;
}

test('the sign-in screen welcomes teachers, with both ways in on the same screen', { skip }, async () => {
    for (const [size, label] of [[PHONE, 'phone'], [LAPTOP, 'laptop']]) {
        const { ctx, page, errors } = await signInScreen(size);
        assert.equal(await page.locator('.welcome h1').innerText(), 'Welcome to Allgood Academy');
        assert.ok(await page.evaluate(() => { const i = document.querySelector('.welcome img'); return i.complete && i.naturalWidth > 0; }), 'the light bulb loads');
        assert.equal(await page.locator('#signin-title').innerText(), 'Teacher sign in');
        assert.ok((await page.locator('#btn-teacher-google').boundingBox()).y + 40 < size.height, 'Google is on the first screen, no scrolling');
        assert.ok(await page.locator('#teacher-email').isVisible());
        assert.equal(await page.locator('#pw-hint').isVisible(), false, 'no length rule for someone signing in');
        await axe(page, `sign in, ${label}`);
        await shot(page, `signin-${label}`);
        await page.click('#btn-email-mode');
        assert.match(await page.locator('#pw-hint').innerText(), /^At least 12 characters\. A few words/);
        assert.equal(await page.getAttribute('#teacher-password', 'aria-describedby'), 'pw-hint');
        await axe(page, `create, ${label}`);
        await shot(page, `create-${label}`);
        assert.deepEqual(errors, []);
        await ctx.close();
    }
});

test('a new email teacher: short refused, long works, the reminder shows until the link is opened', { skip }, async () => {
    const email = mail('new');
    const { ctx, page, errors } = await signInScreen(LAPTOP, '?new=1');
    await page.fill('#teacher-email', email);
    await page.fill('#teacher-password', 'elevenchars');
    await page.click('#btn-email-submit');
    await page.waitForFunction(() => /at least 12 characters/.test(document.getElementById('signin-error').textContent));
    assert.equal(await exists(email), false, 'nothing was made');
    const box = await page.locator('#signin-error').boundingBox();
    assert.ok(box.y + box.height <= LAPTOP.height, 'the reason is on screen, no scrolling');
    await shot(page, 'create-short');

    await page.fill('#teacher-password', 'twelve chars');
    await page.click('#btn-email-submit');
    await page.waitForSelector('#screen-setup', { state: 'visible', timeout: 30000 });
    await until(async () => (await links(email)).length === 1, 'the confirm link is sent');
    await page.check('#teacher-consent-checkbox');
    await page.click('#btn-create-class');
    await inClass(page);

    await reminder(page).waitFor({ state: 'visible' });
    assert.match(await reminder(page).innerText(), new RegExp(`Confirm your email\\. Open the link we send to ${email}`));
    await axe(page, 'the reminder');
    await shot(page, 'reminder-laptop');
    await page.setViewportSize(PHONE);
    await axe(page, 'the reminder, phone');
    await shot(page, 'reminder-phone');
    await page.setViewportSize(LAPTOP);

    await page.click('#btn-confirm-email');
    await page.waitForFunction(() => /^Sent\./.test(document.getElementById('confirm-said').textContent));
    const sent = await links(email);
    assert.equal(sent.length, 2, 'the button sends another');
    assert.equal(new URL(sent[0].oobLink).searchParams.get('continueUrl'), 'https://allgoodacademy.com/mission-control/');

    // Still there after a reload; gone when she comes back from the link, and it stays gone.
    await page.reload();
    await reminder(page).waitFor({ state: 'visible', timeout: 40000 });
    assert.ok((await fetch(sent[1].oobLink)).ok);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForSelector('#confirm-email', { state: 'hidden' });
    await page.reload();
    await inClass(page);
    assert.equal(await page.locator('#confirm-email').isVisible(), false);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a teacher from before with a short password still signs in, and sees the reminder only', { skip }, async () => {
    const email = mail('old');
    await seedTeacher('old', { email, password: 'abc123' });
    const { ctx, page, errors } = await signInScreen(LAPTOP);
    await page.fill('#teacher-email', email);
    await page.fill('#teacher-password', 'abc123');
    await page.click('#btn-email-submit');
    await inClass(page);
    await reminder(page).waitFor({ state: 'visible' });
    assert.equal((await links(email)).length, 0, 'signing in sends nothing');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('a Google teacher has nothing to confirm', { skip }, async () => {
    const email = mail('google');
    const uid = await seedTeacher('google', { email, emailVerified: true, providerData: [{ uid: `g-${RUN}`, providerId: 'google.com', email }] });
    const { ctx, page } = await signInScreen(LAPTOP);
    const token = await adminAuth.createCustomToken(uid);
    await page.evaluate(async (t) => {
        const { signInWithCustomToken } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
        await signInWithCustomToken(window.AuthCore.auth, t);
    }, token);
    await page.reload();
    await inClass(page);
    assert.equal(await page.locator('#confirm-email').isVisible(), false);
    await ctx.close();
});
