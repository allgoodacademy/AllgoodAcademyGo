// BL1 (AA-103): "Don't count this browser". With the admin flag set (localStorage ag_internal
// = '1'), /js/pageview.js and /js/article.js make no network write; without it, exactly one
// write each, as before; storage that throws still counts.
// Run: node --test tests/internal-browser.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// A small fake browser on allgoodacademy.com (the only host the counters write from).
const local = new Map();
let storageThrows = false;
const storage = (m) => ({
    getItem: (k) => { if (storageThrows) throw new Error('SecurityError'); return m.has(k) ? m.get(k) : null; },
    setItem: (k, v) => { if (storageThrows) throw new Error('SecurityError'); m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
});
globalThis.localStorage = storage(local);
globalThis.sessionStorage = storage(new Map());
globalThis.window = { location: { search: '', host: 'allgoodacademy.com', hostname: 'allgoodacademy.com', pathname: '/how-i-build/a/' } };
globalThis.document = { referrer: '' };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/130', webdriver: false }, configurable: true });
const calls = [];
globalThis.fetch = (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return Promise.resolve({ ok: true }); };

const root = new URL('../public/js/', import.meta.url);
const flag = await import(new URL('internal-browser.js', root));
const pv = await import(new URL('pageview.js', root));
// article.js imports '/js/pageview.js' (a site path): load a copy that points at the real files.
const tmp = mkdtempSync(path.join(tmpdir(), 'bl1-'));
const artSrc = readFileSync(new URL('article.js', root), 'utf8')
    .replace("'/js/pageview.js'", `'${new URL('pageview.js', root).href}'`)
    .replace("'./internal-browser.js'", `'${new URL('internal-browser.js', root).href}'`);
assert.notEqual(artSrc, readFileSync(new URL('article.js', root), 'utf8'), 'article.js imports moved: update this test');
const artFile = path.join(tmp, 'article.mjs');
writeFileSync(artFile, artSrc);
const article = await import(pathToFileURL(artFile).href);
rmSync(tmp, { recursive: true, force: true });

const reset = (v) => { calls.length = 0; storageThrows = false; local.clear(); if (v != null) local.set('ag_internal', v); };
let n = 0;
const freshPath = () => `/how-i-build/case-${++n}/`;   // recordPageView counts a path once per page load

test('without the flag: exactly one write for a page view and one for each article counter, as today', () => {
    reset(null);
    pv.recordPageView(freshPath());
    assert.equal(calls.length, 1);
    assert.match(calls[0].body.writes[0].update.name, /pageviews_daily\//);
    for (const f of article.FIELDS) {
        reset(null);
        article.bump('mistakes-that-teach', f);
        assert.equal(calls.length, 1, f);
        assert.deepEqual(calls[0].body.writes[0].updateTransforms, [{ fieldPath: f, increment: { integerValue: '1' } }]);
    }
});

test('with the flag set (an admin browser): no network write from either counter', () => {
    reset('1');
    pv.recordPageView(freshPath());
    for (const f of article.FIELDS) article.bump('mistakes-that-teach', f);
    assert.equal(calls.length, 0);
});

test('"Count it again" (flag 0) counts as before, and a later admin sign-in leaves it that way', () => {
    reset('0');
    assert.equal(flag.markAdminBrowser(), false);
    assert.equal(local.get('ag_internal'), '0');
    pv.recordPageView(freshPath());
    article.bump('mistakes-that-teach', 'reads');
    assert.equal(calls.length, 2);
    reset(null);
    assert.equal(flag.markAdminBrowser(), true, 'a first sign-in marks the browser');
    assert.equal(flag.isInternalBrowser(), true);
    assert.equal(flag.setInternalBrowser(false), true);
    assert.equal(flag.internalFlag(), '0');
});

test('storage that throws: the view and the counters still count', () => {
    reset(null);
    storageThrows = true;
    assert.equal(flag.isInternalBrowser(), false);
    assert.equal(flag.internalFlag(), '');
    assert.equal(flag.markAdminBrowser(), false);
    pv.recordPageView(freshPath());
    article.bump('mistakes-that-teach', 'up');
    assert.equal(calls.length, 2);
});

test('the flag never leaves the browser', () => {
    const strip = (f) => readFileSync(new URL(f, root), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    const src = strip('internal-browser.js');
    assert.ok(!/fetch|XMLHttpRequest|sendBeacon|gtag|document\.cookie|sessionStorage/.test(src), 'internal-browser.js only reads and writes its own localStorage key');
    // No request body carries it: the writes above held only the counter's own fields.
    reset(null);
    pv.recordPageView(freshPath());
    article.bump('mistakes-that-teach', 'reads');
    for (const c of calls) assert.ok(!/internal/i.test(JSON.stringify(c.body)), 'no flag in a write');
});
