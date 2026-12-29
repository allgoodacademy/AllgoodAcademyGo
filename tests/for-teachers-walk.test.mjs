// FOR TEACHERS (AA-261, OA2) in a real browser: T-27, and the parts of T-21 and T-25 that moved here. Signed out: try
// Jordan's message, see the report, open the plan, with no Firebase at all. A free teacher and a Pro one each see the right
// button on a free guide and a paid one. The old addresses, the bar at every width, keyboard, 200% zoom, print and axe
// (WCAG 2.2 AA). The paid PDF itself needs the live Storage bucket, so here the Pro press is checked up to the request, and Storage says no.
//   npm run test:for-teachers-walk   (Firestore + Auth emulators). FT_SHOTS=<dir> saves screenshots.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve } from './helpers/nav-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '', AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:for-teachers-walk)' : false;
const SHOTS = process.env.FT_SHOTS || '', APP = 'allgood-academy', PDF = '/for-teachers/guides/what-did-you-just-tell-it-lesson-plan-v1.0.pdf';
const FREE = { uid: 'ft_free', email: 'ft-free@example.com', password: 'ft-password-12', name: 'Free Teacher', code: 'FTFREE' };
const PRO = { uid: 'ft_pro', email: 'ft-pro@example.com', password: 'ft-password-12', name: 'Pro Teacher', code: 'FTPROO' };
const PAGES = ['/for-teachers/', '/for-teachers/standards/', '/for-teachers/what-did-you-just-tell-it/', '/for-teachers/talking-through-conflict/', '/for-teachers/the-figure-it-out-fair/'];
let srv, base, browser, db, authCore, AXE;

before(async () => {
    if (skip) return;
    const { initializeApp } = require('firebase-admin/app'), { getFirestore, Timestamp } = require('firebase-admin/firestore'), { getAuth } = require('firebase-admin/auth');
    const app = initializeApp({ projectId: APP }, 'for-teachers-walk');
    db = getFirestore(app);
    const [fh, fp] = EMU.split(':');
    authCore = "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';\nimport { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';\n"
        + (await readFile(new URL('../public/js/auth-core.js', import.meta.url), 'utf8'))
            .replace(/const auth = getAuth\(app\);/, `const auth = getAuth(app); connectAuthEmulator(auth, 'http://${AUTH_EMU}', { disableWarnings: true });`)
            .replace(/const db = getFirestore\(app\);/, `const db = getFirestore(app); connectFirestoreEmulator(db, '${fh}', ${Number(fp)});`);
    assert.match(authCore, /connectAuthEmulator\(auth/); assert.match(authCore, /connectFirestoreEmulator\(db/);
    AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
    ({ srv, base } = await serve());
    browser = await chromium.launch();
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
    for (const t of [FREE, PRO]) {
        await getAuth(app).createUser({ uid: t.uid, email: t.email, password: t.password, displayName: t.name, emailVerified: true }).catch((e) => { if (!String(e.code).includes('already-exists')) throw e; });
        await db.doc(`artifacts/${APP}/users/${t.uid}`).set({ role: 'teacher', displayName: t.name, email: t.email, classroomCode: t.code, teacherConsent: { acceptedAt: Date.now() } });
        await db.doc(`artifacts/${APP}/classrooms/${t.code}`).set({ teacherUid: t.uid, teacherName: t.name, className: `${t.name}'s class`, createdAt: new Date() });
    }
    await db.doc(`artifacts/${APP}/teacher_plans/${PRO.uid}`).set({ plan: 'pro', proUntil: Timestamp.fromMillis(Date.now() + 30 * 864e5) });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function open({ w = 1366, h = 768, teacher = null, student = false, js = true, scale = SHOTS ? 2 : 1 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', javaScriptEnabled: js, deviceScaleFactor: scale });
    const asked = [], errors = [];
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.origin === base) return r.continue();
        asked.push(u.href);
        // The rules' answer when a teacher isn't Pro (storage.rules): what the button says then.
        if (u.host === 'firebasestorage.googleapis.com') return r.fulfill({ status: 403, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{"error":{"code":403,"message":"Permission denied."}}' });
        return u.host === 'www.gstatic.com' || u.host === EMU || u.host === AUTH_EMU ? r.continue() : r.abort();
    });
    await ctx.route('**/js/auth-core*.js', (r) => { asked.push('auth-core.js'); return r.fulfill({ status: 200, contentType: 'text/javascript', body: authCore }); });
    await ctx.route('**/js/pageview*.js', (r) => r.abort());
    if (student) await ctx.addInitScript(() => (localStorage.setItem('ag_role', 'student'), localStorage.setItem('ag_space_seen', '1')));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    if (teacher) {
        await page.goto(`${base}/mission-control/`);
        await page.waitForFunction(() => window.AuthCore);
        await page.evaluate(async ({ email, password }) => {
            const { signInWithEmailAndPassword } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
            await signInWithEmailAndPassword(window.AuthCore.auth, email, password);
            localStorage.setItem('ag_account', '1'); localStorage.setItem('ag_role', 'teacher');
        }, teacher);
        await page.waitForTimeout(800);
    }
    return { ctx, page, asked, errors };
}
const shot = async (page, name, fullPage = false) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage }); };
async function axe(page, name) {
    await page.evaluate(AXE);
    const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(bad, [], name);
}
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const O = { skip, timeout: 120000 };

for (const [w, h] of [[1366, 768], [390, 844]]) {
    test(`signed out at ${w}px: send Jordan's message, see what it kept, the report, the plan and the playbook`, O, async () => {
        const { ctx, page, asked, errors } = await open({ w, h });
        await page.goto(`${base}/for-teachers/`);
        await page.locator('.ft-parts button').nth(4).click();
        await page.locator('.ft-try .send').click();
        assert.match(await page.locator('[data-reply]').innerText(), /login/i);
        assert.deepEqual(await page.locator('[data-kept] li').allInnerTexts(), ['Has a quiz on cells', 'Class login: jordan.k, Strings2026']);
        assert.equal(await page.locator('.ft-point').innerText(), 'It could have quizzed Jordan without that last one.');
        await shot(page, `out-${w}`);
        assert.ok(await page.getByText('Sample class').isVisible());
        assert.equal(await page.locator('.ft-row a', { hasText: 'Get the lesson plan' }).getAttribute('href'), PDF);
        assert.equal((await page.request.get(base + PDF)).status(), 200);
        // Talking Through Conflict (AA-266): the lesson, its free PDF and its playbook.
        assert.equal(await page.locator('.ft-cards a').first().getAttribute('href'), '/simulations/talking-through-conflict/');
        assert.equal((await page.request.get(base + await page.locator('.ft-more a', { hasText: 'Get the plan' }).getAttribute('href'))).status(), 200);
        assert.equal(await page.locator('.ft-hub').isVisible(), false);
        assert.equal(await sideways(page), false);
        await axe(page, 'the public page');
        await shot(page, `out-${w}-full`, true);
        await page.locator('.ft-row a', { hasText: 'See the playbook' }).click();
        await page.waitForURL('**/what-did-you-just-tell-it/');
        for (const t of ['Teach it live', 'Assign it']) assert.equal(await page.locator('.ft-btns a', { hasText: t }).getAttribute('href'), '/mission-control/', `${t} leads to sign-in`);
        await axe(page, 'the playbook'); assert.equal(await sideways(page), false); await shot(page, `playbook-${w}`, true);
        await page.goto(`${base}/for-teachers/talking-through-conflict/`);
        assert.match(await page.locator('aside a', { hasText: 'Get the PDF, free' }).getAttribute('href'), /talking-through-conflict-lesson-plan-v1\.0\.pdf$/);
        await axe(page, 'the second playbook'); assert.equal(await sideways(page), false); await shot(page, `playbook-talking-${w}`, true);
        await page.goto(`${base}/for-teachers/standards/`);
        await axe(page, 'standards'); assert.equal(await sideways(page), false); await shot(page, `standards-${w}`);
        assert.deepEqual(asked.filter((u) => /auth-core|firebase|identitytoolkit|firestore/.test(u)), [], 'no Firebase for a visitor');
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

for (const t of [FREE, PRO]) {
    test(`${t.name}: the hub, the right button on each guide, and the way there from a lesson`, O, async () => {
        const { ctx, page, asked, errors } = await open({ teacher: t });
        await page.goto(`${base}/for-teachers/`);
        const paid = page.locator('[data-row="privacy-security"]'), free = page.locator('[data-row="the-whole-computer"]');
        await paid.locator('.ft-btn').waitFor();
        assert.equal(await page.locator('.ft-pub').isVisible(), false);
        assert.match(await free.innerText(), /^Free on TPT[\s\S]*Free for everyone$/);
        assert.match(await free.locator('a').getAttribute('href'), /teacherspayteachers\.com/);
        if (t === FREE) {
            assert.match(await paid.innerText(), /^\$2\.99 on TPT[\s\S]*Included with Pro$/);
            assert.match(await paid.locator('a').getAttribute('href'), /teacherspayteachers\.com/);
            assert.ok(await page.locator('#pro-offer').isVisible()); assert.ok(await page.locator('#bundle').isVisible());
        } else {
            assert.match(await paid.innerText(), /^Download[\s\S]*Included with your Pro plan$/);
            assert.equal(await page.locator('#pro-offer').isVisible(), false); assert.equal(await page.locator('#bundle').isVisible(), false);
            await paid.locator('button').click();
            await page.waitForFunction(() => /That guide is part of Pro/.test(document.querySelector('[data-row="privacy-security"]').textContent), null, { timeout: 60000 });
            assert.ok(asked.some((u) => /firebasestorage[\s\S]*facilitator-guides/.test(u)), 'asked Storage for the PDF');
            let used = null;
            for (let i = 0; i < 40 && !used; i++) { used = ((await db.doc(`artifacts/${APP}/teacher_pro_use/${PRO.uid}`).get()).data() || {}).lastGuideAt; if (!used) await page.waitForTimeout(250); }
            assert.ok(used, 'the day is stamped (Insider\'s refund check)');
        }
        const [pdf] = await Promise.all([ctx.waitForEvent('page'), page.locator('[data-row="what-did-you-just-tell-it"] button').click()]);
        await pdf.close();
        const [plan] = await Promise.all([ctx.waitForEvent('page'), page.locator('[data-row="talking-through-conflict"] button').click()]);
        await plan.close();
        await page.locator('.ft-filters button', { hasText: 'Spanish' }).click();
        assert.deepEqual(await page.locator('.ft-kit:visible h2').allInnerTexts(), ['Español, Level 1 · Unidad 1: ¡Hola!', 'El Viaje', 'El Mundial', 'La selva', 'La Habana']);
        const [week1] = await Promise.all([ctx.waitForEvent('page'), page.locator('[data-row="espanol-n1-u1"] button').click()]);
        await week1.close();
        await page.locator('.ft-filters button', { hasText: 'All' }).click();
        await axe(page, 'the hub'); await shot(page, `hub-${t.uid}`, true);
        await page.locator('.ft-sub a', { hasText: "What's new" }).click();
        assert.equal(await page.locator('.ft-news li:visible').count(), await page.locator('.ft-news li').count());
        await axe(page, "what's new");
        await page.setViewportSize({ width: 390, height: 844 }); await page.goto(`${base}/for-teachers/`); await paid.locator('.ft-btn').waitFor();
        assert.equal(await sideways(page), false); await shot(page, `hub-${t.uid}-390`);
        await page.setViewportSize({ width: 1366, height: 768 });

        // The playbook's buttons do what the lesson's page does.
        await page.goto(`${base}/for-teachers/what-did-you-just-tell-it/`);
        const go = page.locator('.ft-btns a', { hasText: 'Assign it' });
        await page.waitForFunction(() => /assign=/.test(document.querySelectorAll('[data-teacher-href]')[1].getAttribute('href')));
        assert.match(await page.locator('.ft-btns a', { hasText: 'Teach it live' }).getAttribute('href'), /^\/simulations\/what-did-you-just-tell-it\/.*teach/);
        await go.click();
        await page.locator('dialog.sc-sheet[open]').waitFor({ timeout: 30000 });
        assert.match(await page.locator('dialog.sc-sheet').innerText(), /What Did You Just Tell It\?/);
        assert.ok(!page.url().includes('assign='), 'the address is tidied');
        await page.keyboard.press('Escape');

        // The dashboard's own tab, the old address, and the lesson's page.
        assert.ok(await page.locator('.sc-tabs a[href="/for-teachers/"]').isVisible());
        const link = page.locator('#sc-detail a[href="/for-teachers/what-did-you-just-tell-it/"]');
        await link.waitFor(); assert.ok(await page.locator('#sc-detail [data-guide-pdf]').count());
        await page.goto(`${base}/for-teachers/standards/`); await page.goto(`${base}/#guides`);
        await page.waitForURL('**/for-teachers/');
        if (t === FREE) {
            await page.locator('#pro-offer a').waitFor(); await page.locator('#pro-offer a').click();
            await page.getByText('Every facilitator guide is included with Pro').first().waitFor({ timeout: 30000 });
        }
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}

test('a browser with a stale teacher flag gets the public page back', O, async () => {
    const { ctx, page } = await open();
    await ctx.addInitScript(() => localStorage.setItem('ag_account', '1'));
    await page.goto(`${base}/for-teachers/`);
    await page.locator('.ft-pub').waitFor({ state: 'visible', timeout: 30000 });
    await ctx.close();
});

test('a student sees no For teachers and no Class tab, and #guides leaves them on their Home', O, async () => {
    const { ctx, page } = await open({ student: true });
    await page.goto(`${base}/for-teachers/`);
    assert.deepEqual(await page.locator('.ab-tab:visible .l').allInnerTexts(), ['Home', 'Labs', 'Games', 'Simulations', 'Español', 'Videos']);
    await page.goto(`${base}/#guides`); await page.locator('#sc').waitFor(); await page.waitForTimeout(500);
    assert.ok(!page.url().includes('/for-teachers/'));
    assert.equal(await page.locator('.sc-tabs a[href="/for-teachers/"]').isVisible(), false);
    await ctx.close();
});

test('#message opens the form, and "Write a message" does too', O, async () => {
    const { ctx, page, errors } = await open();
    await page.goto(`${base}/for-teachers/#message`);
    await page.locator('#message textarea').waitFor();
    assert.ok(await page.evaluate(() => { const r = document.getElementById('message').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), 'and it is on the screen');
    await axe(page, 'the form open');
    await page.goto(`${base}/about/`); await page.goto(`${base}/for-teachers/`);
    assert.equal(await page.locator('#message textarea').isVisible(), false);
    await page.locator('#message .ask a').click();
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('without JavaScript the whole page reads', O, async () => {
    const { ctx, page } = await open({ js: false });
    await page.goto(`${base}/for-teachers/`);
    for (const t of ['Quiz me on cells.', 'Sample class', 'Four votes', 'The Whole Computer', 'What standards does it cover?', 'Write a message']) assert.ok(await page.getByText(t).first().isVisible(), t);
    assert.equal(await page.locator('.ft-try .send').isVisible(), false);
    await ctx.close();
});

test('the bar fits at every width from 390 to 1440, for each reader', O, async () => {
    await Promise.all([['out', {}], ['student', { ag_role: 'student' }], ['teacher', { ag_account: '1', ag_role: 'teacher' }]].map(async ([who, flags]) => {
        const { ctx, page } = await open({ scale: 1 });
        await ctx.addInitScript((f) => { for (const k in f) localStorage.setItem(k, f[k]); }, flags);
        await page.goto(`${base}/for-teachers/standards/`); await page.evaluate(() => document.fonts.ready);
        for (let w = 390; w <= 1440; w += 15) {
            await page.setViewportSize({ width: w, height: 800 });
            // Less motion makes every style change a 0.01ms transition (design-tokens.css), so measure once those are done.
            await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
            await page.waitForFunction(() => !document.getAnimations().length, null, { timeout: 5000 });
            const bad = await page.evaluate(() => {
                const v = [...document.querySelectorAll('.ab-bar a,.ab-bar button')].filter((e) => e.offsetWidth), out = [], box = (e) => { const r = document.createRange(); const s = e.querySelector('.s'); r.selectNodeContents(s && getComputedStyle(s).display !== 'none' ? s : e.querySelector('.l') || e); const t = r.getBoundingClientRect(); return e.matches('.ab-brand') && innerWidth <= 420 ? e.getBoundingClientRect() : t; };
                v.forEach((a, i) => { const r = a.getBoundingClientRect(); if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${a.textContent.trim()} is off the screen`); v.slice(i + 1).forEach((b) => { const q = box(a), t = box(b); if (q.left < t.right - 1 && t.left < q.right - 1 && q.top < t.bottom - 1 && t.top < q.bottom - 1) out.push(`${a.textContent.trim()} / ${b.textContent.trim()}`); }); });
                if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
                return out;
            });
            assert.deepEqual(bad, [], `${who} at ${w}`);
        }
        await ctx.close();
    }));
});

test('keyboard only: every control is reached, shows its focus, and is not under the bar; Enter sends the message', O, async () => {
    const { ctx, page } = await open();
    await page.goto(`${base}/for-teachers/`);
    const seen = [];
    for (let i = 0; i < 70; i++) {
        await page.keyboard.press('Tab');
        const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e), t = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20)); return { t: e.textContent.trim().slice(0, 40), ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2, clear: !!t && (e === t || e.contains(t) || t.contains(e)), send: e.classList.contains('send') }; });
        if (!f) break;
        assert.ok(f.ring, `${f.t}: no focus ring`); assert.ok(f.clear, `${f.t}: covered while focused`);
        seen.push(f.t);
        if (f.send) { await page.keyboard.press('Enter'); assert.doesNotMatch(await page.locator('[data-reply]').innerText(), /Nothing yet/); }
    }
    for (const t of ['Play the whole lesson', 'Quiz me on cells.', 'Send', 'See the playbook', 'What standards does it cover?', 'Write a message']) assert.ok(seen.some((x) => x.includes(t)), t);
    await ctx.close();
});

test('200% zoom, and the standards page in black and white', O, async () => {
    const { ctx, page } = await open({ w: 683, h: 384 });   // 1366×768 at 200%
    for (const p of PAGES) { await page.goto(base + p); assert.equal(await sideways(page), false, p); }
    await page.goto(`${base}/for-teachers/standards/`);
    await page.setViewportSize({ width: 740, height: 960 }); await page.emulateMedia({ media: 'print' });
    const p = await page.evaluate(() => { const c = (s) => getComputedStyle(document.querySelector(s)); return { bg: c('body').backgroundColor, ink: c('.ft-stg td').color, bar: c('.ab-bar').display, foot: c('.ab-foot').display, head: c('.ft-stg thead').display }; });
    assert.deepEqual(p, { bg: 'rgba(0, 0, 0, 0)', ink: 'rgb(0, 0, 0)', bar: 'none', foot: 'none', head: 'table-header-group' });
    if (SHOTS) await page.pdf({ path: `${SHOTS}/standards.pdf`, format: 'Letter' });
    await ctx.close();
});
