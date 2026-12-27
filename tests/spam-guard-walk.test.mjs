// Spam guard on the site forms (AA-126 SG1): /for-teachers/ and /about/ in a real browser.
// /js/contact-form.js has three guards from the one shared /js/form-guard.js: a honeypot (filled → thank-you, nothing written), a minimum fill
// time (an instant send → the same), and a per-browser throttle (the 4th send in 10 minutes is
// refused with an email fallback). auth-core.js is replaced by a stub that records each
// sendVisitorMessage call, so nothing reaches Firebase.
//   npm run test:spam-guard-walk
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve, axeViolations } from './helpers/ai-lab-walk.mjs';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
const opts = { skip: !chromium && 'Playwright with Chromium is not installed', timeout: 120000 };
const STUB = 'window.AuthCore={anonymousSessionOnly:async()=>{},sendVisitorMessage:async(m)=>{(window.__sent=window.__sent||[]).push(m);sessionStorage.setItem("sent",String(+(sessionStorage.getItem("sent")||0)+1))}};';
const WAIT = 2700;   // past form-guard.js MIN_FILL_MS (2.5 s)

let srv, base, browser;
before(async () => { if (!chromium) return; ({ srv, base } = await serve()); browser = await chromium.launch(); });
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

async function context() {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => {
        const u = r.request().url();
        if (u.startsWith(base) && u.includes('/js/auth-core.js')) return r.fulfill({ contentType: 'text/javascript', body: STUB });
        return u.startsWith(base) ? r.continue() : r.abort();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    return { ctx, page, errors };
}
const sentCount = (page) => page.evaluate(() => (window.__sent || []).length);

// AA-261: on For teachers the form opens from "Write a message".
async function openForm(page, url) { await page.goto(base + url); if (url === '/for-teachers/') await page.click('#message .ask a'); await page.waitForSelector('.cf textarea'); }

test('For teachers: the honeypot is there, hidden, and a filled one writes nothing', opts, async () => {
    const { ctx, page, errors } = await context();
    await openForm(page, '/for-teachers/');
    const hp = page.locator('.cf input[name=website]');
    assert.equal(await hp.count(), 1, 'the honeypot field is in the form');
    assert.equal(await hp.getAttribute('tabindex'), '-1');
    const box = await hp.boundingBox();
    assert.ok(!box || box.x + box.width < 0, 'pushed off-screen');
    assert.deepEqual((await axeViolations(page)).filter((v) => /\.cf\b|website/.test(v)), [], 'the form and its honeypot are axe-clean');
    await page.waitForTimeout(WAIT);
    await page.fill('.cf textarea', 'UAT test, please ignore');
    await hp.evaluate((el) => { el.value = 'https://spam.example'; });
    await page.click('.cf button[type=submit]');
    await page.waitForSelector('.cf-thanks');
    assert.equal(await sentCount(page), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('For teachers: a person sends; the 4th send in 10 minutes is throttled with an email fallback', opts, async () => {
    const { ctx, page, errors } = await context();
    for (let i = 1; i <= 3; i++) {
        await openForm(page, '/for-teachers/');
        await page.waitForTimeout(WAIT);
        await page.fill('.cf textarea', `UAT test ${i}`);
        await page.click('.cf button[type=submit]');
        await page.waitForSelector('.cf-thanks');
        const sent = await page.evaluate(() => window.__sent);
        assert.equal(sent.length, 1, `send ${i} was written`);
        assert.equal(sent[0].source, 'For teachers');
        assert.equal(sent[0].text, `UAT test ${i}`);
    }
    await openForm(page, '/for-teachers/');
    await page.waitForTimeout(WAIT);
    await page.fill('.cf textarea', 'Send 4');
    await page.click('.cf button[type=submit]');
    await page.waitForFunction(() => /sent a few messages/.test(document.querySelector('.cf').textContent));
    assert.ok(await page.$('.cf a[href^="mailto:learning@allgoodacademy.com"]'), 'offers email instead');
    assert.equal(await sentCount(page), 0, 'the 4th was not written');
    assert.equal(await page.inputValue('.cf textarea'), 'Send 4', 'what was typed is kept');
    assert.deepEqual(errors, []);
    await ctx.close();
});

// AA-193: students use the Español hub, and students can't write to us.
test('Español hub: no form and nothing to type in; the teacher link goes to For teachers', opts, async () => {
    const { ctx, page, errors } = await context();
    await page.goto(base + '/espanol/');
    assert.equal(await page.locator('form, textarea, input, [contenteditable]').count(), 0);
    assert.equal(await page.locator('#despues a.sugg').getAttribute('href'), '/for-teachers/#message');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('About (contact-form.js on the shared guard): a person sends; an instant send writes nothing', opts, async () => {
    const { ctx, page, errors } = await context();
    await page.goto(base + '/about/');
    await page.waitForSelector('.cf textarea');
    assert.equal(await page.locator('.cf input[name=website]').count(), 1, 'the honeypot is still there');
    await page.fill('.cf textarea', 'UAT test, please ignore');
    await page.click('.cf button[type=submit]');
    await page.waitForSelector('.cf-thanks');
    assert.equal(await sentCount(page), 0, 'too fast: treated as a bot');
    await page.goto(base + '/about/');
    await page.waitForTimeout(WAIT);
    await page.fill('.cf textarea', 'UAT test, please ignore');
    await page.click('.cf button[type=submit]');
    await page.waitForSelector('.cf-thanks');
    const sent = await page.evaluate(() => window.__sent);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].source, 'About');
    assert.deepEqual(errors, []);
    await ctx.close();
});
