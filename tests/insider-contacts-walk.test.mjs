// CONTACT HISTORY WALK (CH1, AA-184): Insider → People → Teachers → a teacher's profile. Logs a
// contact, marks it replied, edits it and deletes it, by keyboard; then the Last contact column
// and the Not contacted yet filter. Against the LOCAL Firebase emulators only, with made-up names.
//
//   npm run test:contacts   (starts the auth + firestore emulators, runs this file)
//
// Seeded: Ms. Lark, whom the site has written to every way it can (welcome and class code emails,
// a message from Insider, "You asked, we built it", a rescue note, two Friday reports), and Mr.
// Finch, whom nobody has written to. The writes go through the real firestore.rules.
// Skips (does not fail) without Playwright or without FIRESTORE_EMULATOR_HOST.
// CH_SHOTS=<dir> saves screenshots. TP_AXE=<path to axe.min.js> also runs axe on each page.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH_EMU = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const skip = !chromium ? 'Playwright with Chromium is not installed'
    : !/^(127\.0\.0\.1|localhost):\d+$/.test(EMU) ? 'no local Firestore emulator (run: npm run test:teacher-profile)' : false;
const SHOTS = process.env.CH_SHOTS || '';
const AXE = process.env.TP_AXE ? readFileSync(process.env.TP_AXE, 'utf8') : '';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const APP = 'allgood-academy';
const DAY = 864e5;
const NOW = Date.now();
const LARK = { uid: 'ch1_lark', email: 'lark@example.com', name: 'Ms. Lark' };
const FINCH = { uid: 'ch1_finch', email: 'finch@example.com', name: 'Mr. Finch' };
let srv, base, browser, root;

before(async () => {
    if (skip) return;
    const { initializeApp, getApp } = require('firebase-admin/app');
    const { getFirestore, Timestamp } = require('firebase-admin/firestore');
    initializeApp({ projectId: APP }, 'ch1-walk');
    const db = getFirestore(getApp('ch1-walk'));
    const T = (ms) => Timestamp.fromMillis(ms);
    root = db.collection('artifacts').doc(APP);
    const w = db.bulkWriter();
    const profile = (t, x = {}) => w.set(root.collection('users').doc(t.uid), { role: 'teacher', displayName: t.name, email: t.email, lastLogin: T(NOW - DAY), teacherConsent: { acceptedAt: T(NOW - 40 * DAY), version: 'v1' }, ...x });
    profile(LARK, { welcomeSentAt: T(NOW - 40 * DAY), classCodeEmailSentAt: T(NOW - 38 * DAY) });
    profile(FINCH);
    w.set(root.collection('users').doc('ch1_student'), { role: 'student', displayName: 'Student A', lastLogin: T(NOW - DAY) });
    const notice = (id, x) => w.set(root.collection('teacher_notices').doc(id), { toUid: LARK.uid, body: 'Hello', ...x });
    notice('ch1_n1', { sendId: 'ch1_s1', subject: 'A new Lab', sentAt: T(NOW - 20 * DAY) });
    notice('ch1_n2', { sendId: 'ch1_s2', kind: 'gap_built', moduleId: 'the-dig', moduleName: 'The Dig', subject: 'You asked. We built it.', sentAt: T(NOW - 12 * DAY) });
    notice('ch1_n3', { kind: 'no_students', subject: 'Your class code is ready when you are', sentAt: T(NOW - 6 * DAY) });
    w.set(root.collection('admin_audit').doc('ch1_a1'), { action: 'adminMessageTeachers', by: 'learning@allgoodacademy.com', at: T(NOW - 20 * DAY), sendId: 'ch1_s1', emailed: 1, dryRun: false, targetUids: [LARK.uid] });
    // Ms. Lark wrote back after the message from Insider.
    w.set(root.collection('messages').doc('ch1_m1'), { senderUid: LARK.uid, senderName: LARK.name, source: 'Teacher portal', message: 'Thank you!', timestamp: T(NOW - 19 * DAY) });
    ['a', 'b'].forEach((k, i) => w.set(root.collection('weekly_report_log').doc(`ch1_${k}`), { uid: LARK.uid, week: k, at: T(NOW - (3 + 7 * i) * DAY), by: 'schedule', classes: 1 }));
    await w.close();

    srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
    browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'] });
    if (SHOTS) await mkdir(SHOTS, { recursive: true });
});
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function insider(hash, width = 1366) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: SHOTS ? 2 : 1 });
    const emuHosts = new Set([EMU, AUTH_EMU, '127.0.0.1:5001']);
    await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (r.request().url().startsWith(base) || u.host === 'www.gstatic.com' || emuHosts.has(u.host)) return r.continue();
        return r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
    await page.goto(`${base}/insider/?emu=1${hash}`);
    await page.waitForFunction(() => typeof window.__insiderSignIn === 'function', null, { timeout: 20000 });
    await page.evaluate(() => window.__insiderSignIn('learning@allgoodacademy.com'));
    await settle(page);
    return { ctx, page, errors };
}
async function settle(page) {
    await page.waitForFunction(() => { const s = document.getElementById('loading-strip'); const p = document.getElementById('page'); return s && s.classList.contains('hidden') && p && p.children.length && !p.querySelector('.skeleton'); }, null, { timeout: 60000 });
    await page.waitForTimeout(400);
}
const text = (page, sel) => page.$eval(sel, (el) => el.innerText.replace(/\s+/g, ' ').trim());
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }); };
async function axe(page, label) {
    if (!AXE) return;
    if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`));
    assert.deepEqual(v, [], `axe on ${label}`);
}

const noOverflow = async (page, label) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no sideways scroll: ${label}`);
const rows = (page) => page.$$eval('#ct-list > li', (lis) => lis.map((li) => li.querySelector('.ct-main p').textContent.trim()));
const logged = async () => (await root.collection('teacher_contacts').where('uid', '==', FINCH.uid).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
const focused = (page) => page.evaluate(() => document.activeElement.id);
async function press(page, sel, key = 'Enter') { await page.focus(sel); await page.keyboard.press(key); }

test('CH1: what the site sent is there, joined, newest first', { skip, timeout: 120000 }, async () => {
    const { ctx, page, errors } = await insider(`#/teachers/${LARK.uid}`);
    assert.deepEqual(await rows(page), ['Rescue note', 'You asked, we built it: The Dig', 'Message from Insider: A new Lab', 'Class code email', 'Welcome email']);
    assert.match(await text(page, '#tp-contact-line'), /^Last contact: \w{3} \d+(, \d{4})?, in-app and email, no reply yet$/);
    const msg = await text(page, '[data-contact-row="n:ch1_n1"]');
    assert.match(msg, /In-app and email · by learning@allgoodacademy\.com/);
    assert.match(msg, /Replied/);
    assert.match(await text(page, '#ct-friday'), /^Friday report: last sent .*\d{4}\. It is not counted as a contact\.$/);
    assert.equal(await page.locator('[data-ct-act]').count(), 0, 'what the site sent cannot be edited');
    await axe(page, 'contact history');
    await shot(page, 'contact-history');
    assert.deepEqual(errors, []);
    await ctx.close();
});

for (const width of [1366, 390]) {
    test(`CH1: log, mark replied, edit, delete, by keyboard, at ${width}`, { skip, timeout: 180000 }, async () => {
        await root.firestore.recursiveDelete(root.collection('teacher_contacts'));
        let { ctx, page, errors } = await insider(`#/teachers/${FINCH.uid}`, width);
        assert.equal(await text(page, '#tp-contact-line'), 'Never contacted');
        assert.equal(await text(page, '#ct-list'), 'Never contacted.');

        // Log. A missing subject is said beside the form, and the field keeps the focus.
        await press(page, '#ct-new');
        assert.equal(await focused(page), 'ct-subject');
        assert.equal(await text(page, '#ct-warn'), "Don't write about students here.");
        await page.keyboard.press('Enter');
        assert.equal(await text(page, '#ct-error'), 'Add a subject.');
        assert.equal(await focused(page), 'ct-subject');
        await page.keyboard.type('Called about the pilot');
        assert.equal(await text(page, '#ct-error'), '', 'typing clears the message');
        await page.selectOption('#ct-channel', 'phone');
        await page.fill('#ct-note', 'x'.repeat(600));
        assert.equal((await page.inputValue('#ct-note')).length, 500);
        await page.fill('#ct-note', 'Left a voicemail.');
        await axe(page, `the form at ${width}`);
        await noOverflow(page, 'the form');
        await shot(page, `log-a-contact-${width}`);
        await press(page, '#ct-save');
        await page.waitForSelector('#ct-list > li');
        assert.equal(await focused(page), 'ct-h');
        assert.equal(await text(page, '#sr-live'), 'Contact logged');
        assert.match(await text(page, '#tp-contact-line'), /, phone, no reply yet$/);
        let [c] = await logged();
        assert.deepEqual([c.subject, c.channel, c.note, c.replied, c.repliedAt, c.by], ['Called about the pilot', 'phone', 'Left a voicemail.', false, null, 'learning@allgoodacademy.com']);
        assert.deepEqual(Object.keys(c).sort(), ['at', 'by', 'channel', 'createdAt', 'id', 'note', 'replied', 'repliedAt', 'subject', 'uid']);

        // Mark replied; the button left behind undoes it.
        await press(page, `#ct-reply-${c.id}`);
        await page.waitForSelector(`#ct-unreply-${c.id}`);
        assert.equal(await focused(page), `ct-unreply-${c.id}`);
        assert.match(await text(page, '#tp-contact-line'), /, phone, replied$/);
        [c] = await logged();
        assert.ok(c.replied === true && c.repliedAt);

        // Edit: the form opens filled in; the reply and who logged it stay.
        await press(page, `#ct-edit-${c.id}`);
        assert.equal(await page.inputValue('#ct-subject'), 'Called about the pilot');
        await page.fill('#ct-subject', 'Called about the spring pilot');
        await press(page, '#ct-subject');
        await page.waitForSelector('#ct-form', { state: 'detached' });
        const [e] = await logged();
        assert.equal(e.subject, 'Called about the spring pilot');
        assert.ok(e.replied && e.id === c.id && e.createdAt.isEqual(c.createdAt));
        await axe(page, `a logged contact at ${width}`);
        await noOverflow(page, 'a logged contact');
        await shot(page, `logged-${width}`);

        // Opened again in a new browser, read from Firestore, it is still there.
        assert.deepEqual(errors, []);
        await ctx.close();
        ({ ctx, page, errors } = await insider(`#/teachers/${FINCH.uid}`, width));
        await page.waitForSelector(`[data-contact-row="${c.id}"]`, { timeout: 20000 });

        // Delete: Cancel keeps it, Delete removes it.
        await press(page, `#ct-delete-${c.id}`);
        await page.click('#modal-body [data-close]');
        assert.equal((await logged()).length, 1);
        await press(page, `#ct-delete-${c.id}`);
        await page.waitForSelector('#dlg-ok');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => !document.querySelector('#ct-list > li'));
        assert.equal((await logged()).length, 0);
        assert.equal(await text(page, '#tp-contact-line'), 'Never contacted');
        assert.deepEqual(errors, []);
        await ctx.close();
    });

    test(`CH1: the Last contact column and Not contacted yet, at ${width}`, { skip, timeout: 180000 }, async () => {
        await root.firestore.recursiveDelete(root.collection('teacher_contacts'));
        const { ctx, page, errors } = await insider('#/people', width);
        const ths = () => page.$$eval('.ptable thead th', (t) => t.map((x) => x.textContent.replace(/[↑↓]|, sort/g, '').trim()));
        assert.ok(!(await ths()).includes('Last contact'), 'only with Teachers selected');
        assert.equal(await page.locator('#p-never').count(), 0);
        await press(page, '[data-pfilter="teachers"]');
        await page.waitForSelector('#p-never');
        await settle(page);
        assert.equal(await page.evaluate(() => document.activeElement.dataset.pfilter), 'teachers', 'the chip keeps the focus');
        assert.ok((await ths()).includes('Last contact'));
        assert.match(await text(page, `[data-contact="${LARK.uid}"]`), /\w{3} \d+(, \d{4})? · In-app and email No reply$/);
        assert.match(await text(page, `[data-contact="${FINCH.uid}"]`), /Never$/);
        await axe(page, `People, Teachers at ${width}`);
        await noOverflow(page, 'People, Teachers');
        await shot(page, `last-contact-${width}`);
        const names = () => page.$$eval('.ptable tbody a[data-open]', (a) => a.map((x) => x.textContent));
        if (width > 640) {   // the header row is hidden on a phone
            await press(page, '[data-psort="contact"]');
            assert.deepEqual(await names(), [LARK.name, FINCH.name]);
            await press(page, '[data-psort="contact"]');
            assert.deepEqual(await names(), [FINCH.name, LARK.name]);
        }
        await press(page, '#p-never', 'Space');
        assert.equal(await page.getAttribute('#p-never', 'aria-pressed'), 'true');
        assert.equal(await focused(page), 'p-never');
        assert.deepEqual(await names(), [FINCH.name]);
        await shot(page, `not-contacted-yet-${width}`);
        // Leaving Teachers leaves the filter, the column and its sort.
        await press(page, '[data-pfilter="all"]');
        await settle(page);
        assert.ok(!(await ths()).includes('Last contact'));
        assert.ok((await names()).length >= 3);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
