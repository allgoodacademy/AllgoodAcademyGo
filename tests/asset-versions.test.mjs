// CACHE-BUSTING (AA-137, CB1): scripts/stamp-asset-versions.js gives every first-party .js/.css URL a
// content-hash ?v= at deploy time, and firebase.json caches those files for a year.
//
//   node --test tests/asset-versions.test.mjs     (in npm test and the Module registry check)
//
// 1. On a small made-up site: every way a page or script loads a file is versioned (src/href, bare
//    src="x.js", static and dynamic import, the ['/js/auth-core.js', …].forEach loaders, CSS @import
//    and url(), the demo's import map); one file has one version however it is spelled; a change to
//    a file changes its own URL and its importers' URLs and nothing else; an import cycle is stable;
//    a hand-written ?v= is replaced; a URL built at run time, a missing script and a third-party
//    import are told apart.
// 2. The real public/ (with the persona demo built into a copy): nothing would ship unversioned,
//    and a demo page and the site load each shared file under one version.
// 3. firebase.json: HTML is never cached; every .js/.css gets the one-year rule and no other
//    Cache-Control rule can reach one (Firebase does not document which of two matching rules wins).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { stampTree } = require('../scripts/stamp-asset-versions.js');

function site(files) {
    const dir = mkdtempSync(join(tmpdir(), 'cb1-'));
    for (const [rel, text] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, rel)), { recursive: true });
        writeFileSync(join(dir, rel), text);
    }
    return dir;
}
const outOf = (r, dir, rel) => r.out.get(join(dir, rel)).text;
const verOf = (r, dir, rel) => r.version.get(join(dir, rel));

const BASE = {
    'index.html': [
        '<link rel="stylesheet" href="/css/a.css">',
        '<script src="/js/lib.js"></script>',
        '<script type="module" src="/js/main.js"></script>',
        '<script src="local.js"></script>',
        '<script type="module">import { x } from "./js/main.js";</script>',
        '<script>["/js/lib.js","/js/telemetry.js"].forEach(function(u){var s=document.createElement("script");s.src=u;document.head.appendChild(s)});</script>',
        '<img src="/img/a.png"><script src="https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js"></script>',
    ].join('\n'),
    'local.js': 'window.local = 1;',
    'css/a.css': '@import url(/css/b.css);\n@import "./c.css";\nbody{background:url(/img/a.png)}',
    'css/b.css': 'b{}',
    'css/c.css': 'c{}',
    'js/lib.js': 'window.lib = 1;',
    'js/telemetry.js': 'window.t = 1;',
    'js/main.js': "import { a } from './a.js';\nimport { b } from '/js/b.js';\nimport('../js/a.js');\nexport const x = a + b;",
    'js/a.js': "import { b } from './b.js';\nexport const a = 1;",
    'js/b.js': 'export const b = 2;',
    'js/unrelated.js': 'export const u = 3;',
    'img/a.png': 'png',
};

test('every way a page or script loads a first-party file is versioned', () => {
    const dir = site(BASE);
    const r = stampTree(dir);
    assert.deepEqual(r.problems, []);
    const page = outOf(r, dir, 'index.html');
    const v = (rel) => verOf(r, dir, rel);
    assert.match(v('js/main.js'), /^[0-9a-f]{10}$/);
    for (const want of [
        `href="/css/a.css?v=${v('css/a.css')}"`,
        `src="/js/lib.js?v=${v('js/lib.js')}"`,
        `src="/js/main.js?v=${v('js/main.js')}"`,
        `src="local.js?v=${v('local.js')}"`,
        `from "./js/main.js?v=${v('js/main.js')}"`,
        `"/js/telemetry.js?v=${v('js/telemetry.js')}"`,
    ]) assert.ok(page.includes(want), `page has ${want}`);
    assert.ok(page.includes('src="/img/a.png"'), 'images are left alone');
    assert.ok(page.includes('firebasejs/11.6.1/firebase-app.js"'), 'third-party scripts are left alone');
    const main = outOf(r, dir, 'js/main.js');
    assert.ok(main.includes(`'./a.js?v=${v('js/a.js')}'`));
    assert.ok(main.includes(`'/js/b.js?v=${v('js/b.js')}'`));
    assert.ok(main.includes(`import('../js/a.js?v=${v('js/a.js')}')`), 'two spellings of one file, one version');
    const css = outOf(r, dir, 'css/a.css');
    assert.ok(css.includes(`url(/css/b.css?v=${v('css/b.css')})`));
    assert.ok(css.includes(`"./c.css?v=${v('css/c.css')}"`));
    assert.ok(css.includes('url(/img/a.png)'));
});

test('a change gives the file and everything that loads it new URLs, and nothing else', () => {
    const before = stampTree(site(BASE));
    const dir = site({ ...BASE, 'js/b.js': 'export const b = 22;' });
    const after = stampTree(dir);
    const v0 = Object.fromEntries([...before.version].map(([f, v]) => [f.split('/').slice(-2).join('/'), v]));
    const v1 = Object.fromEntries([...after.version].map(([f, v]) => [f.split('/').slice(-2).join('/'), v]));
    for (const k of ['js/b.js', 'js/a.js', 'js/main.js']) assert.notEqual(v0[k], v1[k], `${k} changes`);
    for (const k of ['js/lib.js', 'js/telemetry.js', 'js/unrelated.js', 'css/a.css', 'css/b.css']) assert.equal(v0[k], v1[k], `${k} keeps its version`);
    // Same input, same versions (a re-run deploy does not bust anyone's cache).
    assert.deepEqual(v1, Object.fromEntries([...stampTree(dir).version].map(([f, v]) => [f.split('/').slice(-2).join('/'), v])));
});

test('an import cycle gets one stable version; a hand-written ?v= is replaced', () => {
    const files = {
        'p.html': '<script type="module" src="/m/x.js?v=20261121b"></script>',
        'm/x.js': "import './y.js';\nexport const x = 1;",
        'm/y.js': "import './x.js';\nexport const y = 1;",
    };
    const dir = site(files);
    const r = stampTree(dir);
    assert.deepEqual(r.problems, []);
    assert.equal(verOf(r, dir, 'm/x.js'), verOf(r, dir, 'm/y.js'));
    assert.ok(outOf(r, dir, 'p.html').includes(`/m/x.js?v=${verOf(r, dir, 'm/x.js')}"`));
    assert.ok(!outOf(r, dir, 'p.html').includes('20261121b'));
    const again = site(files);
    assert.equal(verOf(stampTree(again), again, 'm/x.js'), verOf(r, dir, 'm/x.js'));
});

test('URLs built at run time, other queries and missing scripts fail; a third-party base does not', () => {
    const dir = site({
        'a.html': '<script src="/js/gone.js"></script>',
        'js/dyn.js': "const n = 'x';\nimport(`/js/${n}.js`);\nconst u = '/js/' + n + '.js';",
        'js/fb.js': "const FB = 'https://www.gstatic.com/firebasejs/11.6.1/';\nimport(FB + 'firebase-app.js');",
        'js/q.js': "import('/js/fb.js?mode=1');",
    });
    const { problems } = stampTree(dir);
    assert.equal(problems.length, 4, problems.join('\n'));
    assert.ok(problems.some((p) => p.startsWith('js/q.js:1 loads /js/fb.js?mode=1')));
    assert.ok(problems.some((p) => p.startsWith('a.html:1 loads /js/gone.js')));
    assert.equal(problems.filter((p) => p.startsWith('js/dyn.js') && /run time/.test(p)).length, 2);
    assert.ok(!problems.some((p) => p.startsWith('js/fb.js')));
});

test('in the persona demo, /js/x.js is the demo copy, so a page loads each file under one version', () => {
    const dir = site({
        'js/core.js': "// load me as <script type=\"module\" src=\"/js/core.js\">\nimport '/js/dep.js';\nexport const c = 1;",
        'js/dep.js': 'export const d = 1;',
        'demo/js/core.js': "// load me as <script type=\"module\" src=\"/js/core.js\">\nimport '/js/dep.js';\nexport const c = 1;",
        'demo/js/dep.js': 'export const d = 1;',
        'demo/p.html': '<script type="importmap">{"imports":{"/js/":"/demo/js/"}}</script><script type="module" src="/demo/js/core.js"></script>',
    });
    const r = stampTree(dir);
    assert.deepEqual(r.problems, []);
    assert.equal(verOf(r, dir, 'demo/js/core.js'), verOf(r, dir, 'js/core.js'));
    assert.equal(outOf(r, dir, 'demo/js/core.js'), outOf(r, dir, 'js/core.js'));
});

test('the real site: nothing ships unversioned, the demo included', () => {
    const r = stampTree(join(ROOT, 'public'));
    assert.deepEqual(r.problems, [], r.problems.join('\n'));
    // The dashboard, a lab, a sim, Mission Control: their scripts and styles all carry ?v=.
    for (const rel of ['dashboard/index.html', 'jsh/digital-decisions-lab/privacy-security/index.html', 'simulations/seasons/index.html', 'mission-control/index.html']) {
        const html = r.out.get(join(ROOT, 'public', rel)).text;
        const refs = [...html.matchAll(/\s(?:src|href)="(\/[^"]+\.(?:js|css)[^"]*)"/g)].map((m) => m[1]);
        assert.ok(refs.length > 0, `${rel} loads scripts`);
        for (const u of refs) assert.match(u, /\?v=[0-9a-f]{10}$/, `${rel}: ${u}`);
    }
    const dash = r.out.get(join(ROOT, 'public/dashboard/index.html')).text;
    assert.match(dash, /\/dashboard\/showcase\.js\?v=[0-9a-f]{10}"/);
    assert.match(dash, /\/dashboard\/showcase\.css\?v=[0-9a-f]{10}"/);
});

test('the real site with the persona demo built: one version per shared file across site and demo', { timeout: 120000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'cb1-demo-'));
    try {
        cpSync(join(ROOT, 'public'), dir, { recursive: true, filter: (s) => !s.includes('/assets/audio') && !s.endsWith('/public/demo') });
        execFileSync(process.execPath, [join(ROOT, 'scripts/build-demo.mjs'), '--out', join(dir, 'demo')], { stdio: 'pipe' });
        const r = stampTree(dir);
        assert.deepEqual(r.problems, [], r.problems.join('\n'));
        const seen = new Map();
        for (const { text } of r.out.values()) {
            // A shared file's address starts right there: /jsh/math-with-jodi/js/site.js is a lesson's own file, not /js/site.js.
            for (const m of text.matchAll(/(?<![\w.-])(?:\/demo)?(\/(?:js|dashboard|mission-control)\/[\w.-]+\.js)\?v=([0-9a-f]{10})/g)) {
                if (!seen.has(m[1])) seen.set(m[1], new Set());
                seen.get(m[1]).add(m[2]);
            }
        }
        assert.ok(seen.get('/js/auth-core.js'), 'auth-core.js is loaded');
        for (const [f, vs] of seen) assert.equal(vs.size, 1, `${f} has ${vs.size} versions: ${[...vs].join(', ')}`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('firebase.json: pages are never cached, versioned files are cached a year, no rule overlaps them', (t) => {
    const fb = JSON.parse(readFileSync(join(ROOT, 'firebase.json'), 'utf8')).hosting;
    const cc = fb.headers.filter((h) => h.headers.some((x) => x.key === 'Cache-Control'));
    const year = cc.filter((h) => h.source === '**/*.@(js|css)');
    assert.equal(year.length, 1, 'one rule for scripts and stylesheets');
    assert.equal(year[0].headers.find((x) => x.key === 'Cache-Control').value, 'public, max-age=31536000, immutable');
    for (const src of ['**/*.html', '/**/', '/']) {
        assert.ok(cc.some((h) => h.source === src && /no-cache/.test(h.headers.find((x) => x.key === 'Cache-Control').value)), `${src} is no-cache`);
    }
    // Every other Cache-Control rule must be unable to match a .js/.css path, except the two
    // folders that are no-cache on purpose (either answer is right there).
    const OK = ['/demo{,/,/**}', '/AllgoodOS_Hurtado001{,/,/**}'];
    let configMatcher;
    try { ({ configMatcher } = require('superstatic/lib/utils/patterns')); } catch { configMatcher = null; }
    const samples = ['/js/auth-core.js', '/assets/css/fonts.css', '/assets/js/lucide.min.js', '/dashboard/showcase.js', '/dashboard/showcase.css',
        '/mission-control/teacher.js', '/mission-control/teacher.css', '/insider/people.js', '/educational-games/takethebait/game.js',
        '/jsh/shared/lab-end.js', '/videos/why-your-brain/x.js'];
    // Firebase's own matcher (superstatic, from firebase-tools) after npm ci; the cache-bust walk runs it too.
    if (!configMatcher) { t.diagnostic('superstatic is not installed (npm ci): rule overlap not checked here'); return; }
    for (const h of cc) {
        if (h === year[0] || OK.includes(h.source)) continue;
        for (const p of samples) assert.ok(!configMatcher(p, h), `${h.source} also matches ${p}`);
    }
    for (const p of samples) assert.ok(configMatcher(p, year[0]), `the year rule matches ${p}`);
});
