#!/usr/bin/env node
/* build-insider-canvas.mjs (BI1, AA-121, 2026-12-19): the whole of Insider as ONE working HTML
 * file, docs/canvas/insider-canvas.html, on sample data.
 *
 *   npm run build:insider-canvas
 *
 * 1. DATA. scripts/lib/insider-canvas-seed.mjs makes up 4 classes, 45 students and every
 *    module type (NO real student or teacher data). The REAL rollup (functions/rollups.js
 *    createRollups().run()) runs over it in memory (scripts/lib/memdb.mjs), as does the real
 *    adminNewUsers list (functions/new-users.js), so every number in the canvas is produced by
 *    production code.
 * 2. CODE. esbuild bundles Insider's own module script from public/insider/index.html with every
 *    import it makes (registry.js, store.js, people.js, drill.js, /js/metrics.js,
 *    /mission-control/*, /help/help-data.js ...). Each firebasejs import is pointed at
 *    scripts/canvas/firebase-shim.js: the same named exports, in memory, signed in as the owner.
 * 3. PAGE. Insider's own HTML with that bundle, the data, the Tailwind and token CSS, the brand
 *    fonts (as data: URLs), Lucide and reduced-motion.js inlined, and a fetch() that answers the
 *    two /data/*.json reads from memory. No network call; hash routes work from file://.
 * tests/insider-canvas.test.mjs checks the file has no gstatic.com / firestore.googleapis.com
 * reference and (with Playwright) opens every Insider page in it with no console error.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const OUT = join(ROOT, 'docs/canvas/insider-canvas.html');
const APP = 'allgood-academy';
const OWNER = 'learning@allgoodacademy.com';   // on Insider's allowlist; the canvas signs in as it
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// ---- 1. data: the seed, then the real rollup over it (scripts/lib/canvas-rollup.mjs) ----
const { runCanvasRollup, SEED_NOW } = await import('./lib/canvas-rollup.mjs');
const { createNewUsers } = require('../functions/new-users.js');
const { seed, mem, ran, memAuth } = await runCanvasRollup();
const newUsers = await createNewUsers({ db: mem.db, auth: memAuth(seed.accounts), appId: APP, now: () => SEED_NOW }).list();
const docs = mem.dump();

// ---- 2. code: Insider's module script, bundled, Firebase pointed at the shim ----
const html = read('public/insider/index.html');
const m = /<script type="module">([\s\S]*?)<\/script>/.exec(html);
if (!m) throw new Error('build-insider-canvas: no <script type="module"> in public/insider/index.html');
const SHIM = join(ROOT, 'scripts/canvas/firebase-shim.js');
const bundle = await build({
    stdin: { contents: m[1], resolveDir: join(PUB, 'insider'), sourcefile: 'insider-index.js', loader: 'js' },
    bundle: true, format: 'esm', write: false, target: 'es2022', charset: 'utf8', legalComments: 'none',
    plugins: [{
        name: 'canvas',
        setup(b) {
            b.onResolve({ filter: /^https:\/\/www\.gstatic\.com\/firebasejs\// }, () => ({ path: SHIM }));
            b.onResolve({ filter: /^https?:\/\// }, (a) => { throw new Error(`build-insider-canvas: a network import is not allowed in the canvas: ${a.path}`); });
            b.onResolve({ filter: /^\// }, (a) => ({ path: join(PUB, a.path) }));
        },
    }],
});
const code = bundle.outputFiles[0].text;

// ---- 3. page ----
const fontsCss = read('public/assets/css/fonts.css');
const KEEP_FONTS = /font-family:\s*['"]?(Gelasio|Atkinson Hyperlegible Next)['"]?/;
const faces = (fontsCss.match(/@font-face\s*{[^}]*}/g) || []).filter((f) => KEEP_FONTS.test(f)).map((f) => f.replace(/url\((['"]?)([^)'"]+)\1\)\s*format\((['"])woff2\3\)/g, (all, q, url) => {
    const file = join(PUB, url.startsWith('/') ? url : join('assets/css', url));
    return `url(data:font/woff2;base64,${readFileSync(file).toString('base64')}) format('woff2')`;
}).replace(/,\s*url\([^)]*\)\s*format\(['"]woff['"]\)/g, '')).join('\n');
const DATA = {
    docs, owner: OWNER, asOf: SEED_NOW,
    callables: { adminNewUsers: newUsers },
    files: { '/data/modules-registry.json': JSON.parse(read('public/data/modules-registry.json')), '/data/simulations.json': JSON.parse(read('public/data/simulations.json')) },
};
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const boot = `window.__CANVAS = ${safe(JSON.stringify(DATA))};
(function () {
    // The two /data/*.json reads Insider makes, answered from memory; anything else fails loudly.
    var files = window.__CANVAS.files, real = window.fetch;
    window.fetch = function (url) {
        var p = String(url).replace(/^[a-z]+:\\/\\/[^/]*/, '').split('?')[0];
        if (files[p]) return Promise.resolve(new Response(JSON.stringify(files[p]), { status: 200, headers: { 'content-type': 'application/json' } }));
        return Promise.reject(new Error('canvas: no network (' + p + ')'));
    };
    // file:// has no IndexedDB in some browsers: the store copes, so say nothing.
})();`;
const banner = `<div id="canvas-banner" role="note" style="background:#1f4b57;color:#fff;font:700 14px/1.4 system-ui,sans-serif;padding:8px 16px;text-align:center">Canvas · sample data run through the real Insider code.<span style="font-weight:400"> Made-up students and classes; the rollup that produced every number is functions/rollups.js. Saves stay in memory.</span></div>`;
let page = html
    .replace(/<link rel="icon"[^>]*>\s*/, '')
    .replace('<link rel="stylesheet" href="/assets/css/tailwind.min.css">', () => `<style>${read('public/assets/css/tailwind.min.css')}</style>`)
    .replace('<script src="/assets/js/lucide.min.js"></script>', () => `<script>${safe(read('public/assets/js/lucide.min.js'))}</script>`)
    .replace('<link rel="stylesheet" href="/assets/css/design-tokens.css">', () => `<style>${read('public/assets/css/design-tokens.css')}</style>`)
    .replace('<script src="/js/reduced-motion.js"></script>', () => `<script>${safe(read('public/js/reduced-motion.js'))}</script>`)
    .replace('<link rel="stylesheet" href="/assets/css/fonts.css">', () => `<style>${faces}</style>`)
    .replace(/<title>[^<]*<\/title>/, '<title>Insider · canvas (sample data)</title>')
    .replace(/<body([^>]*)>/, (all) => `${all}\n${banner}`)
    .replace(m[0], () => `<script>${boot}</script>\n<script type="module">${safe(code)}</script>`);
page = `<!-- GENERATED by scripts/build-insider-canvas.mjs (npm run build:insider-canvas) on sample data: no real student or teacher data. Do not edit. -->\n` + page;
const left = page.match(/(?:src|href)="\/(?!\/)[^"]*"/g) || [];
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, page);
console.log(`build-insider-canvas: wrote docs/canvas/insider-canvas.html (${(page.length / 1024 / 1024).toFixed(2)} MB; ${docs.length} documents, the rollup read ${ran.docsRead}${left.length ? `; ${left.length} root links stay as links: ${[...new Set(left)].slice(0, 4).join(' ')}` : ''})`);
