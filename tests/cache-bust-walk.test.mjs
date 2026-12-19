// CACHE-BUST WALK (AA-137, CB1, 2026-12-19): a returning teacher or student never runs stale code
// after a deploy. Headless Chromium, with its real HTTP cache, against the site served by
// superstatic (Firebase Hosting's own static server, from firebase-tools) with firebase.json's
// headers, rewrites and redirects.
//
//   npm run test:cache-bust-walk          (CI: .github/workflows/cache-bust-walk.yml)
//
// 1. "Deploy" 1: a copy of public/ with a marker added to /dashboard/showcase.js and to the labs'
//    /jsh/shared/lab-end.js, stamped by scripts/stamp-asset-versions.js as the deploy workflows do.
//    Load the dashboard (/) and a lab: marker A runs. Pages are no-cache; showcase.js?v=… is
//    cached a year (immutable).
// 2. "Deploy" 2: the same with marker B. Load both pages again in the same browser: marker B runs.
//    The changed files are fetched under new URLs; an unchanged file (/js/reduced-motion.js) is
//    not fetched again at all (still cached, same URL).
// 3. The control, so this walk is known to catch the bug: the same two deploys WITHOUT stamping
//    and with the caching live had before AA-137 (scripts max-age=3600, pages no-cache): the second
//    load still runs marker A, the hour-old file AA-129 hit on 2026-12-19.
//
// Outside hosts are unreachable (Firebase, fonts and Google's tag simply fail), so nothing is read
// or written anywhere. Skips (does not fail) without Playwright or superstatic (npm ci).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { stampInPlace } = require('../scripts/stamp-asset-versions.js');
let chromium, superstatic;
try { ({ chromium } = require('playwright')); } catch { chromium = null; }
try { superstatic = require('superstatic').default; } catch { superstatic = null; }
const skip = !chromium ? 'Playwright with Chromium is not installed' : !superstatic ? 'superstatic is not installed (npm ci)' : false;

const HOSTING = JSON.parse(readFileSync(join(ROOT, 'firebase.json'), 'utf8')).hosting;
// What live served before AA-137 for the files that bit: Firebase's default one hour on scripts and
// stylesheets with no rule of their own (showcase.js), pages no-cache.
const OLD_HEADERS = [
    { source: '**/*.@(js|css)', headers: [{ key: 'Cache-Control', value: 'max-age=3600' }] },
    ...HOSTING.headers.filter((h) => h.source === '/' || h.source === '**/*.html' || h.source === '/**/'),
];
const LAB = '/jsh/digital-decisions-lab/privacy-security/';
const MARK = { dash: 'dashboard/showcase.js', lab: 'jsh/shared/lab-end.js' };

let browser;
const dirs = [];
// Every outside host goes to a dead proxy (a page.route() would turn the HTTP cache off, which is
// the thing under test).
before(async () => { if (!skip) browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1' }, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] }); });
after(async () => { await browser?.close(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

// A deploy: the site folder becomes public/ plus the marker, stamped or not.
function deploy(dir, marker, { stamp }) {
    rmSync(dir, { recursive: true, force: true });
    cpSync(join(ROOT, 'public'), dir, { recursive: true, filter: (s) => !/\/public\/(assets\/audio|demo|videos)(\/|$)/.test(s) && !s.endsWith('.mp4') });
    appendFileSync(join(dir, MARK.dash), `\n;window.__cb1Dash = '${marker}';\n`);
    appendFileSync(join(dir, MARK.lab), `\n;window.__cb1Lab = '${marker}';\n`);
    if (stamp) stampInPlace(dir);
}

// One server per deploy, on the same port (same origin, same browser cache). A fresh one each time
// also because superstatic's ETag cache never notices a changed file on Node 22 (it compares
// stat.mtime, which Node 22 no longer sets), so a long-lived one would 304 the old page.
async function serve(dir, headers, port = 0) {
    const log = [];
    const app = superstatic({ fallthrough: false, config: { ...HOSTING, public: '.', headers: structuredClone(headers) }, cwd: dir });
    const srv = createServer((req, res) => { log.push(req.url); app(req, res, () => { res.statusCode = 404; res.end(); }); });
    await new Promise((r) => srv.listen(port, '127.0.0.1', r));
    return { base: `http://127.0.0.1:${srv.address().port}`, port: srv.address().port, log, close: () => new Promise((r) => { srv.closeAllConnections(); srv.close(r); }) };
}

// Open the dashboard and the lab in one tab, the way a person comes back: a navigation, not a
// hard reload. Returns the markers that ran and the responses seen.
async function visit(page, base) {
    const seen = new Map();
    const onResp = (r) => seen.set(new URL(r.url()).pathname + new URL(r.url()).search, r);
    page.on('response', onResp);
    await page.goto(`${base}/`);
    await page.waitForFunction(() => typeof window.__cb1Dash === 'string', null, { timeout: 20000 });
    const dash = await page.evaluate(() => window.__cb1Dash);
    await page.goto(`${base}${LAB}`);
    await page.waitForFunction(() => typeof window.__cb1Lab === 'string', null, { timeout: 20000 });
    const lab = await page.evaluate(() => window.__cb1Lab);
    page.off('response', onResp);
    return { dash, lab, seen };
}
const fetched = (log, path) => log.filter((u) => u.split('?')[0] === path);

test('after a deploy, the next load runs the new dashboard and lab code; unchanged files stay cached', { skip, timeout: 120000 }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cb1-walk-')); dirs.push(dir);
    deploy(dir, 'A', { stamp: true });
    let s = await serve(dir, HOSTING.headers);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
        const one = await visit(page, s.base);
        assert.deepEqual([one.dash, one.lab], ['A', 'A']);
        const sc1 = fetched(s.log, '/dashboard/showcase.js');
        assert.equal(sc1.length, 1);
        assert.match(sc1[0], /\?v=[0-9a-f]{10}$/);
        const page1 = [...one.seen.entries()].find(([u]) => u === '/');
        assert.match(page1[1].headers()['cache-control'], /no-cache/, 'the dashboard page is no-cache');
        const scResp = [...one.seen.entries()].find(([u]) => u.startsWith('/dashboard/showcase.js?v='));
        assert.equal(scResp[1].headers()['cache-control'], 'public, max-age=31536000, immutable');
        assert.equal(fetched(s.log, '/js/reduced-motion.js').length, 1, 'reduced-motion.js was fetched once');

        // Deploy 2, then the person comes back.
        deploy(dir, 'B', { stamp: true });
        await s.close();
        s = await serve(dir, HOSTING.headers, s.port);
        const two = await visit(page, s.base);
        assert.deepEqual([two.dash, two.lab], ['B', 'B'], 'the new code runs on the next load');
        const sc2 = fetched(s.log, '/dashboard/showcase.js');
        assert.equal(sc2.length, 1, 'the new showcase.js was fetched');
        assert.notEqual(sc2[0], sc1[0], 'under a new URL');
        assert.equal(fetched(s.log, '/jsh/shared/lab-end.js').length, 1, 'the new lab-end.js was fetched');
        assert.equal(fetched(s.log, '/js/reduced-motion.js').length, 0, 'an unchanged file came from the cache (same URL, immutable)');
    } finally { await ctx.close(); await s.close(); }
});

test('control: without versions, the second load runs the hour-old code (the AA-129 bug)', { skip, timeout: 120000 }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cb1-ctl-')); dirs.push(dir);
    deploy(dir, 'A', { stamp: false });
    let s = await serve(dir, OLD_HEADERS);
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    try {
        const one = await visit(page, s.base);
        assert.deepEqual([one.dash, one.lab], ['A', 'A']);
        deploy(dir, 'B', { stamp: false });
        await s.close();
        s = await serve(dir, OLD_HEADERS, s.port);
        const two = await visit(page, s.base);
        assert.deepEqual([two.dash, two.lab], ['A', 'A'], 'stale code ran: this walk does catch the bug');
        assert.equal(fetched(s.log, '/dashboard/showcase.js').length, 0, 'the browser never asked for the new showcase.js');
        // The server had the new file all along.
        assert.match(readFileSync(join(dir, MARK.dash), 'utf8'), /__cb1Dash = 'B'/);
    } finally { await ctx.close(); await s.close(); }
});

