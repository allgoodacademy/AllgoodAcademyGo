// PAGE HEADERS (AA-211, SE1): firebase.json sends the right headers on every page address, whether
// it is asked for as a clean URL (/mission-control/) or as its file (/mission-control/index.html).
//
// The site is served by superstatic (Firebase Hosting's own static server, from firebase-tools)
// with firebase.json as it is, and the answers are read over HTTP, so redirects, the / rewrite and
// "the last matching rule wins" are all the real thing. /demo/ is built at deploy time and /__/ is
// Firebase's own, so neither is in public/: those are checked with superstatic's matcher.
// Skips (does not fail) without superstatic (npm ci). CI: .github/workflows/cache-bust-walk.yml.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOSTING = JSON.parse(readFileSync(join(ROOT, 'firebase.json'), 'utf8')).hosting;
let superstatic, configMatcher;
try { superstatic = require('superstatic').default; ({ configMatcher } = require('superstatic/lib/utils/patterns')); } catch { superstatic = null; }
const skip = superstatic ? false : 'superstatic is not installed (npm ci)';

const REPORT = 'content-security-policy-report-only';
const ACCOUNT = ['/', '/dashboard/index.html', ...['mission-control', 'insider', 'join', 'jsh', 'educational-games', 'simulations'].flatMap((d) => [`/${d}/`, `/${d}/index.html`])];
// Every other page in public/, by both of its addresses.
const pages = readdirSync(join(ROOT, 'public'), { recursive: true }).map((f) => `/${f.split('\\').join('/')}`)
    .filter((f) => f.endsWith('.html') && !f.startsWith('/demo/') && f !== '/404.html');   // 404.html answers as 404: checked on its own
const both = pages.flatMap((f) => (f.endsWith('/index.html') ? [f, f.slice(0, -'index.html'.length)] : [f]));
const OWN_RULE = /^\/(allgoodos\/demo|AllgoodOS_Hurtado001)\//;
const OPEN = both.filter((p) => !ACCOUNT.includes(p) && !OWN_RULE.test(p) && p !== '/dashboard/');

let srv, base;
before(async () => {
    if (skip) return;
    const app = superstatic({ fallthrough: false, config: structuredClone(HOSTING), cwd: ROOT });
    srv = createServer((req, res) => app(req, res, () => { res.statusCode = 404; res.end(); }));
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => { srv?.closeAllConnections(); srv?.close(); });

async function served(path, status = 200) {
    const r = await fetch(base + path, { redirect: 'manual' });
    await r.arrayBuffer();
    assert.equal(r.status, status, path);
    return r.headers;
}
// The header rules alone, for an address with no file here. Later rules win.
function ruled(path) {
    const h = new Headers();
    for (const rule of HOSTING.headers) if (configMatcher(path, rule)) for (const { key, value } of rule.headers) h.set(key, value);
    return h;
}
function common(h, path) {
    assert.equal(h.get('x-content-type-options'), 'nosniff', path);
    assert.equal(h.get('referrer-policy'), 'strict-origin-when-cross-origin', path);
    assert.equal(h.get('permissions-policy'), 'geolocation=(), microphone=(), camera=()', path);
    assert.match(h.get(REPORT) || '', /^default-src 'self';/, `${path} sends the report-only policy`);
}

test('every page sends the common headers, by its clean URL and by its file', { skip }, async () => {
    common(await served('/404.html', 404), '/404.html');
    assert.ok(both.length > 80, 'found the pages');
    for (const p of both.filter((x) => x !== '/dashboard/')) common(await served(p), p);   // /dashboard/ redirects to /
});

test('the account pages can be framed by our own site only', { skip }, async () => {
    for (const p of ACCOUNT) assert.equal((await served(p)).get('content-security-policy'), "frame-ancestors 'self'", p);
    assert.equal(ruled('/dashboard/').get('content-security-policy'), "frame-ancestors 'self'");
});

test('lessons, games, sims, stories and every other page stay frameable, by both addresses', { skip }, async () => {
    for (const p of ['/jsh/room-to-think-lab/', '/educational-games/takethebait/', '/simulations/the-dig/', '/espanol/la-selva/']) assert.ok(OPEN.includes(p), `${p} is covered`);
    for (const p of OPEN) {
        const h = await served(p);
        assert.equal(h.get('x-frame-options'), null, p);
        assert.equal(h.get('content-security-policy'), null, p);
        assert.doesNotMatch(h.get(REPORT), /frame-ancestors/, p);
    }
});

test('the pages with their own framing rule keep it', { skip }, async () => {
    for (const p of ['/demo/', '/demo/index.html', '/demo/mission-control/', '/demo/insider/']) {
        const h = ruled(p);
        common(h, p);
        assert.equal(h.get('x-frame-options'), 'SAMEORIGIN', p);
        assert.equal(h.get('content-security-policy'), null, p);
        assert.match(h.get(REPORT), /script-src 'self' 'unsafe-inline';.*frame-ancestors 'self'$/, p);
    }
    const buy = await served('/allgoodos/demo/buy-sheet.html');
    assert.equal(buy.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(buy.get('content-security-policy'), null);
    for (const p of ['/AllgoodOS_Hurtado001/', '/AllgoodOS_Hurtado001/index.html']) {
        const h = await served(p);
        assert.equal(h.get('content-security-policy'), "frame-ancestors 'self' https://jonathanhurtado.exprealty.com", p);
        assert.equal(h.get('x-frame-options'), null, p);
    }
});

test('Firebase\'s own sign-in pages get no framing rule from us', { skip }, () => {
    for (const p of ['/__/auth/handler', '/__/auth/iframe', '/__/auth/iframe.js', '/__/firebase/init.json']) {
        const h = ruled(p);
        for (const k of ['x-frame-options', 'content-security-policy', REPORT]) assert.equal(h.get(k), null, `${p} ${k}`);
    }
});
