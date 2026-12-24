#!/usr/bin/env node
// BUILD THE PERSONA DEMO (AA-133). Run in the deploy workflows before `firebase deploy`:
//
//   node scripts/build-demo.mjs [--seed <seed.json>] [--out <dir>]
//
// Writes public/demo/: today's public/ on in-browser sample data, served at /demo/ (noindex,
// unlinked from every public page; William's decision, 2026-12-19). It
//   - copies public/ to public/demo/, leaving out audio, Insider, the admin pages, social,
//     testing and the demo itself (plus robots.txt, the sitemap, feeds and .md files);
//   - adds public/demo/mock/: the Firebase stand-ins (scripts/demo/mock/), the personas and
//     the sample data (scripts/demo-seed/seed.json unless --seed);
//   - puts an import map (every https://www.gstatic.com/firebasejs/… import → mock/fb-*.js,
//     every root folder → /demo/<folder>/) and mock/boot.js first in every page's <head>,
//     plus <meta name="robots" content="noindex">, and takes out Google's tag scripts;
//   - rewrites root-absolute src/href/action/poster and CSS url() to stay inside /demo/;
//   - makes room for the "Viewing as" bar in every page's sizes (scripts/demo/room.mjs);
//   - makes the demo's root index.html the dashboard (the site's "/" is the dashboard).
// It then checks that every Firebase name a page imports is one the stand-ins export, and
// that no page left in the demo still loads Google's tags. public/demo/ is generated and
// never committed (.gitignore). docs/demo.md is the runbook.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRoom, makeRoomCss } from './demo/room.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const PUBLIC = join(ROOT, 'public');
const OUT = opt('--out', join(PUBLIC, 'demo'));
const SEED = opt('--seed', join(ROOT, 'scripts/demo-seed/seed.json'));
const MOCK_SRC = join(ROOT, 'scripts/demo/mock');
const PERSONAS = join(ROOT, 'scripts/demo-seed/personas.json');
export const BASE = '/demo/';
const FB = 'https://www.gstatic.com/firebasejs/11.6.1/firebase-';
export const FB_MODULES = ['app', 'auth', 'firestore', 'functions', 'storage'];

// Left out of the demo: paths relative to public/ (a folder and everything in it).
export const SKIP = ['assets/audio', 'insider', 'admin', 'allgoodos', 'social', 'testing', 'demo'];
const SKIP_NAME = [/^AllgoodOS_/, /^robots\.txt$/, /^sitemap\.xml$/, /^feed\.xml$/, /\.md$/];

const posix = (p) => p.split(sep).join('/');
function skipped(rel) {
    rel = posix(rel);
    if (SKIP.some((s) => rel === s || rel.startsWith(s + '/'))) return true;
    return SKIP_NAME.some((re) => re.test(rel.split('/').pop()));
}

// ---- rewriting ----
const ATTR = /(\s(?:src|href|action|poster)\s*=\s*)(["'])\/(?!\/)/gi;
const CSSURL = /url\((\s*["']?)\/(?!\/)/g;
const GTAG_SRC = /<script\b[^>]*\bsrc\s*=\s*["']https:\/\/www\.googletagmanager\.com\/[^"']*["'][^>]*>\s*<\/script>\s*/gi;
const ROBOTS = /<meta\s+name=["']robots["'][^>]*>\s*/gi;
const HEAD = /<head(\s[^>]*)?>/i;
const STYLE = /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi;

// <style> blocks as stylesheets; style="" attributes and scripts that write styles, value by value.
function roomHtml(s) {
    let out = '', at = 0;
    for (const m of s.matchAll(STYLE)) { out += makeRoom(s.slice(at, m.index)) + m[1] + makeRoomCss(m[2]) + m[3]; at = m.index + m[0].length; }
    return out + makeRoom(s.slice(at));
}
export function rewriteHtml(s, importMap) {
    s = roomHtml(s);
    s = s.replace(GTAG_SRC, '').replace(ROBOTS, '');
    s = s.replace(ATTR, (m, a, q) => `${a}${q}${BASE}`).replace(CSSURL, (m, q) => `url(${q}${BASE}`);
    const head = `<script type="importmap">${JSON.stringify(importMap)}</script><script src="${BASE}mock/boot.js"></script><meta name="robots" content="noindex, nofollow">`;
    if (HEAD.test(s)) return s.replace(HEAD, (m) => m + head);
    if (/<html[^>]*>/i.test(s)) return s.replace(/<html[^>]*>/i, (m) => `${m}<head>${head}</head>`);
    return `<head>${head}</head>` + s;
}
export const rewriteCss = (s) => s.replace(CSSURL, (m, q) => `url(${q}${BASE}`);

function walk(dir, out = []) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p, out); else out.push(p);
    }
    return out;
}

// The names the site imports from each Firebase module (static and `const { … } = await import(…)`).
export function firebaseImports(files) {
    const used = {};
    const addAll = (mod, list, splitOn) => list.split(',').map((n) => n.trim().split(splitOn)[0].trim()).filter(Boolean).forEach((n) => (used[mod] = used[mod] || new Set()).add(n));
    for (const { src } of files) {
        for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-(\w+)\.js/g)) addAll(m[2], m[1], /\s+as\s+/);
        for (const m of src.matchAll(/const\s*\{([^}]*)\}\s*=\s*await\s+import\(\s*["']https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-(\w+)\.js/g)) addAll(m[2], m[1], ':');
    }
    return used;
}
export function mockExports(src) {
    const names = new Set();
    for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
    for (const m of src.matchAll(/export\s+const\s+([^;]+);/g)) m[1].split(',').forEach((d) => { const n = d.split('=')[0].trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) names.add(n); });
    return names;
}

function build() {
    const t0 = Date.now();
    if (!existsSync(SEED)) throw new Error(`no seed at ${SEED}: run scripts/demo-seed/play.mjs, or pass --seed`);
    rmSync(OUT, { recursive: true, force: true });
    // Entry by entry: Node will not copy a folder into one of its own subfolders.
    mkdirSync(OUT, { recursive: true });
    for (const name of readdirSync(PUBLIC)) {
        if (skipped(name)) continue;
        cpSync(join(PUBLIC, name), join(OUT, name), { recursive: true, filter: (src) => !skipped(relative(PUBLIC, src)) });
    }

    // The stand-ins, the personas (inlined into boot.js; also served for Insider → Ops → Demo)
    // and the sample data.
    mkdirSync(join(OUT, 'mock'), { recursive: true });
    const personas = JSON.parse(readFileSync(PERSONAS, 'utf8')).personas;
    for (const f of readdirSync(MOCK_SRC)) {
        let s = readFileSync(join(MOCK_SRC, f), 'utf8');
        if (f === 'boot.js') {
            if (!s.includes('__PERSONAS__')) throw new Error('boot.js has no __PERSONAS__ placeholder');
            if (!s.includes('/*__ROOM__*/')) throw new Error('boot.js has no __ROOM__ placeholder');
            const room = readFileSync(join(ROOT, 'scripts/demo/room.mjs'), 'utf8').replace(/^export /gm, '');
            s = s.replace('__PERSONAS__', () => JSON.stringify(personas)).replace('/*__ROOM__*/', () => room);
        }
        writeFileSync(join(OUT, 'mock', f), s);
    }
    writeFileSync(join(OUT, 'mock/personas.json'), JSON.stringify(personas.map(({ g, id, name, who }) => ({ g, id, name, who })), null, 1));
    cpSync(SEED, join(OUT, 'mock/seed.json'));

    // The site's "/" is the dashboard (firebase.json's rewrite); the demo's root page is the same file.
    cpSync(join(OUT, 'dashboard/index.html'), join(OUT, 'index.html'));

    const top = readdirSync(OUT, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
    const importMap = { imports: {} };
    for (const m of FB_MODULES) importMap.imports[`${FB}${m}.js`] = `${BASE}mock/fb-${m}.js`;
    for (const d of top) importMap.imports[`/${d}/`] = `${BASE}${d}/`;

    let pages = 0;
    const code = [];
    for (const p of walk(OUT)) {
        const rel = posix(relative(OUT, p));
        if (rel.startsWith('mock/')) continue;
        if (p.endsWith('.html')) {
            const s = readFileSync(p, 'utf8');
            writeFileSync(p, rewriteHtml(s, importMap)); pages++;
            code.push({ rel, src: s });
        } else if (p.endsWith('.css')) {
            const s = readFileSync(p, 'utf8'), s2 = rewriteCss(s);
            if (s2 !== s) writeFileSync(p, s2);
        } else if (/\.(m?js)$/.test(p)) code.push({ rel, src: readFileSync(p, 'utf8') });
    }

    // Every Firebase name a demo page imports must exist in the stand-in, or that page breaks.
    const used = firebaseImports(code);
    const missing = [];
    for (const [mod, names] of Object.entries(used)) {
        if (!FB_MODULES.includes(mod)) { missing.push(`firebase-${mod}.js has no stand-in`); continue; }
        const have = mockExports(readFileSync(join(MOCK_SRC, `fb-${mod}.js`), 'utf8'));
        for (const n of names) if (!have.has(n)) missing.push(`fb-${mod}.js does not export ${n}`);
    }
    if (missing.length) throw new Error(`the demo's Firebase stand-ins are missing names the site imports:\n  ${missing.join('\n  ')}`);
    const tagged = walk(OUT).filter((p) => p.endsWith('.html') && /<script\b[^>]*src=["']https:\/\/www\.googletagmanager\.com/i.test(readFileSync(p, 'utf8')));
    if (tagged.length) throw new Error(`Google's tag script is still in ${tagged.map((p) => relative(OUT, p)).join(', ')}`);

    const bytes = walk(OUT).reduce((n, p) => n + statSync(p).size, 0);
    console.log(`build-demo: ${pages} pages, ${top.length} folders, ${(bytes / 1e6).toFixed(1)} MB in ${posix(relative(ROOT, OUT))}/ (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) build();
