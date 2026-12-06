// AA-39: the Listen/Read start card on every fresh start, in the real page (Chromium).
// Shared by tests/privacy-security.test.mjs and tests/social-intelligence.test.mjs.
//
// Every outside host is blocked; window.AuthCore and logCaseAttempt are stubbed. The
// manifest is the real deployed one unless a test serves its own. Skips (does not fail)
// where Playwright with Chromium isn't installed; Claude Code cloud sessions have it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }

const ROOT = fileURLToPath(new URL('../../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

// lab: the folder under digital-decisions-lab/ and assets/audio/.
// midLab(firstC1Value): the progress object a returning student mid-lab would restore.
// stubManifest: served in place of the real manifest when a test serves none of its own,
// for a lab whose audio isn't deployed yet (Digital Citizenship until its audio PR).
export function startCardTests({ lab, midLab, stubManifest = null }) {
    const PAGE = `/jsh/digital-decisions-lab/${lab}/`;
    let srv, base, browser;
    const opts = { skip: !chromium && 'Playwright with Chromium is not installed' };

    before(async () => {
        if (!chromium) return;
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
        browser = await chromium.launch();
    });
    after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

    // saved: what aa_jodi_voice holds before load. manifest: serve this instead of the real
    // one. hold: the manifest answers only when release() is called.
    async function open({ saved = null, manifest = stubManifest, hold = false } = {}) {
        const ctx = await browser.newContext({ reducedMotion: 'reduce' });
        await ctx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
        let release = () => {};
        const gate = hold ? new Promise((r) => { release = r; }) : null;
        await ctx.route(`**/assets/audio/${lab}/manifest.json`, async (r) => {
            if (gate) await gate;
            if (manifest) await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(manifest) });
            else await r.continue();
        });
        await ctx.addInitScript((v) => {
            if (v) localStorage.setItem('aa_jodi_voice', v);
            window.__events = [];
            window.logCaseAttempt = () => {};
            window.Telemetry = { track: (name, d) => window.__events.push([name, d && d.mode]) };
            window.AuthCore = { saveModuleProgress() {}, startSession() {}, recordContinuityEntry() {}, submitCourseFeedback() {} };
        }, saved);
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(base + PAGE);
        await page.waitForFunction(() => document.querySelector('#page-1 .jodi[data-line]'));
        if (!hold) await page.waitForTimeout(300);           // the manifest fetch settles
        return { ctx, page, errors, release };
    }
    const card = (page) => page.evaluate(() => ({
        shown: !document.getElementById('start').hidden,
        marked: [...document.querySelectorAll('#start .start-btn')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.mode),
        focus: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.mode || null : null,
        voice: document.getElementById('voice').getAttribute('aria-pressed'),
        toggle: !document.getElementById('voice').hidden,
    }));

    test(`${lab}: a fresh load shows the card every time, with the saved choice marked and focused`, opts, async () => {
        for (const saved of ['read', 'listen']) {
            const { ctx, page, errors } = await open({ saved });
            assert.deepEqual(await card(page), { shown: true, marked: [saved], focus: saved, voice: String(saved === 'listen'), toggle: true }, `saved ${saved}`);
            await page.keyboard.press('Escape');
            assert.equal((await card(page)).shown, true, 'Esc does nothing until a pick');
            await page.keyboard.press('Enter');                  // one keypress keeps last time's choice
            assert.equal((await card(page)).shown, false);
            assert.equal(await page.evaluate(() => localStorage.getItem('aa_jodi_voice')), saved);
            assert.deepEqual(await page.evaluate(() => window.__events), [['audio_mode', saved]], 'the existing audio_mode event, once');
            assert.deepEqual(errors, []);
            await ctx.close();
        }
        const { ctx, page } = await open();
        assert.deepEqual(await card(page), { shown: true, marked: [], focus: 'listen', voice: 'false', toggle: true }, 'nothing saved: nothing marked');
        await ctx.close();
    });

    test(`${lab}: a mid-lab resume shows no card and keeps the saved mode`, opts, async () => {
        for (const order of ['restore-first', 'manifest-first']) {
            const { ctx, page, errors, release } = await open({ saved: 'listen', hold: true });
            const data = midLab(await page.$eval('[data-q="c1"] [data-v]', (b) => b.dataset.v));
            if (order === 'restore-first') {
                await page.evaluate((d) => window.restoreModuleProgress(d), data);
                release();
                await page.waitForFunction(() => !document.getElementById('voice').hidden);
            } else {
                release();
                await page.waitForFunction(() => !document.getElementById('start').hidden);
                await page.evaluate((d) => window.restoreModuleProgress(d), data);
            }
            const c = await card(page);
            assert.equal(c.shown, false, `${order}: no start card`);
            assert.equal(c.voice, 'true', `${order}: still in Listen mode`);
            assert.deepEqual(await page.evaluate(() => window.__events), [], 'no audio_mode event without a pick');
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    });

    test(`${lab}: Restart Lab shows the card again; the navbar toggle still works`, opts, async () => {
        const { ctx, page, errors } = await open();
        await page.click('#start [data-mode="read"]');
        await page.click('#voice');                              // navbar toggle: Read → Listen
        assert.equal(await page.evaluate(() => localStorage.getItem('aa_jodi_voice')), 'listen');
        await page.evaluate(() => window.restartModule());
        assert.deepEqual(await card(page), { shown: true, marked: ['listen'], focus: 'listen', voice: 'true', toggle: true });
        await page.keyboard.press('Escape');
        assert.equal((await card(page)).shown, true, 'Esc does nothing until a pick');
        await page.click('#start [data-mode="read"]');
        assert.equal((await card(page)).shown, false);
        assert.equal(await page.evaluate(() => localStorage.getItem('aa_jodi_voice')), 'read');
        assert.deepEqual(errors, []);
        await ctx.close();
    });

    test(`${lab}: an empty manifest never shows the card, even after Restart Lab`, opts, async () => {
        const { ctx, page, errors } = await open({ saved: 'listen', manifest: {} });
        assert.deepEqual(await card(page), { shown: false, marked: [], focus: null, voice: 'false', toggle: false });
        await page.evaluate(() => window.restartModule());
        assert.equal((await card(page)).shown, false);
        assert.deepEqual(errors, []);
        await ctx.close();
    });
}
