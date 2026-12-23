// DEMO BUILD CHECK (AA-133). Builds the persona demo into a scratch folder and checks what
// /demo/ must always be: every page starts with the Firebase import map and mock/boot.js and
// is noindex, no Google tag script survives, the left-out folders stay out, and the demo stays
// unlinked: no public page links to /demo/ or loads its script, robots.txt disallows it,
// sitemap.xml and the nav leave it out, and Hosting sends X-Robots-Tag on it. The walks
// themselves (a browser, every persona) are tests/demo-personas.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKIP, rewriteHtml } from '../scripts/build-demo.mjs';
import { makeRoom, makeRoomCss } from '../scripts/demo/room.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const walk = (dir, out = []) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };

test('the built demo: import map and boot.js first, noindex, no Google tags, nothing left out leaks in', () => {
    const work = mkdtempSync(join(tmpdir(), 'aa-demo-build-'));
    try {
        const out = join(work, 'demo');
        execFileSync(process.execPath, [join(ROOT, 'scripts/build-demo.mjs'), '--out', out], { stdio: 'pipe' });
        const pages = walk(out).filter((p) => p.endsWith('.html'));
        assert.ok(pages.length > 40, `only ${pages.length} pages built`);
        for (const p of pages) {
            const s = readFileSync(p, 'utf8'), rel = relative(out, p);
            const head = s.slice(s.search(/<head(\s[^>]*)?>/i));
            assert.match(head, /^<head[^>]*><script type="importmap">\{"imports":\{"https:\/\/www\.gstatic\.com\/firebasejs\/11\.6\.1\/firebase-app\.js":"\/demo\/mock\/fb-app\.js"/, `${rel}: the import map is not first in <head>`);
            assert.match(head, /<\/script><script src="\/demo\/mock\/boot\.js"><\/script><meta name="robots" content="noindex, nofollow">/, `${rel}: boot.js and noindex`);
            assert.doesNotMatch(s, /<script\b[^>]*src=["']https:\/\/www\.googletagmanager\.com/i, `${rel}: Google tag script`);
            assert.doesNotMatch(s, /\s(?:src|href|action|poster)=["']\/(?!\/|demo\/)/, `${rel}: a root-absolute address left outside /demo/`);
        }
        for (const s of SKIP.filter((x) => x !== 'demo')) assert.ok(!existsSync(join(out, s)), `${s} is in the demo`);
        assert.ok(!existsSync(join(out, 'sitemap.xml')) && !existsSync(join(out, 'robots.txt')));
        assert.equal(readFileSync(join(out, 'index.html'), 'utf8'), readFileSync(join(out, 'dashboard/index.html'), 'utf8'), 'the demo root is the dashboard');
        for (const f of ['boot.js', 'fb-app.js', 'fb-auth.js', 'fb-firestore.js', 'fb-functions.js', 'fb-storage.js', 'seed.json', 'personas.json']) assert.ok(existsSync(join(out, 'mock', f)), `mock/${f}`);
        assert.doesNotMatch(readFileSync(join(out, 'mock/boot.js'), 'utf8'), /__PERSONAS__/);
    } finally { rmSync(work, { recursive: true, force: true }); }
});

test('rewriteHtml keeps protocol-relative and outside addresses, and moves root ones into /demo/', () => {
    const out = rewriteHtml('<html><head><title>x</title></head><body><a href="/join/">j</a><img src="//cdn.example/x.png"><a href="https://x.example/">x</a><div style="background:url(/assets/a.png)"></div></body></html>', { imports: {} });
    assert.match(out, /href="\/demo\/join\/"/);
    assert.match(out, /src="\/\/cdn\.example\/x\.png"/);
    assert.match(out, /href="https:\/\/x\.example\/"/);
    assert.match(out, /url\(\/demo\/assets\/a\.png\)/);
    assert.doesNotMatch(rewriteHtml('<head><header>h</header>', { imports: {} }), /<header><script/, '<header> is not <head>');
});

// AA-179: the demo's pages are laid out above the "Viewing as" bar.
test('makeRoom takes the bar off heights, fixed boxes and what sticks to the bottom, and leaves class names alone', () => {
    assert.equal(makeRoom('height:100dvh'), 'height:calc(100*(1dvh - var(--aa-bar,0px)/100))');
    assert.equal(makeRoom('class="h-[100dvh] max-h-[90vh]"'), 'class="h-[100dvh] max-h-[90vh]"');
    assert.equal(makeRoomCss('.h-\\[90vh\\]{height:90vh}'), '.h-\\[90vh\\]{height:calc(90*(1vh - var(--aa-bar,0px)/100))}');
    assert.equal(makeRoom("x.style.cssText = 'position:fixed;top:0'"), "x.style.cssText = 'position:fixed;max-height:calc(100vh - var(--aa-bar,0px));margin-bottom:var(--aa-bar,0px)!important;top:0'");
    assert.equal(makeRoomCss('.a{position:sticky;bottom:12px}'), '.a{position:sticky;bottom:calc(12px + var(--aa-dock,0px))}');
    assert.equal(makeRoomCss('.a{position:sticky;bottom:0}'), '.a{position:sticky;bottom:calc(0px + var(--aa-dock,0px))}');
    assert.equal(makeRoomCss('.b{overflow-y:auto}'), '.b{--aa-dock:0px;overflow-y:auto}');
});

test('/demo/ stays unlinked: no public page links to it or loads its script', () => {
    const files = walk(join(ROOT, 'public')).filter((p) => /\.(html|js|mjs|xml|txt|json)$/.test(p)).map((p) => relative(ROOT, p).split('\\').join('/'))
        .filter((f) => !f.startsWith('public/demo/') && !f.startsWith('public/insider/') && f !== 'public/robots.txt');
    const bad = files.filter((f) => { const s = read(f); return /mock\/boot\.js/.test(s) || /(?<![\w/-])\/demo\/(?!\*)/.test(s.replace(/\/allgoodos\/demo\//g, '')); });
    assert.deepEqual(bad, [], 'public files that mention /demo/ (only Insider → Ops → Demo may)');
});

test('robots.txt disallows /demo/; sitemap.xml and the nav leave it out; Hosting sends noindex', () => {
    assert.match(read('public/robots.txt'), /^Disallow: \/demo\/$/m);
    assert.doesNotMatch(read('public/sitemap.xml'), /\/demo\//);
    assert.doesNotMatch(read('nav/nav.js'), /['"]\/?demo\//);
    const fb = JSON.parse(read('firebase.json'));
    const h = fb.hosting.headers.find((x) => x.source === '/demo{,/,/**}');
    assert.ok(h, 'firebase.json has a /demo/ header block');
    assert.ok(h.headers.some((x) => x.key === 'X-Robots-Tag' && /noindex/.test(x.value)));
    // After the site-wide **/*.html block, so its CSP is the one a demo page gets.
    assert.ok(fb.hosting.headers.indexOf(h) > fb.hosting.headers.findIndex((x) => x.source === '**/*.html' && x.headers.some((y) => /Content-Security-Policy/.test(y.key))));
    assert.match(read('.gitignore'), /^public\/demo\/$/m);
    // A redirect whose source is /demo matches /demo/ too on Firebase Hosting: it looped
    // /demo/ -> /demo/ on the first live deploy. Hosting serves /demo as /demo/ by itself.
    assert.deepEqual((fb.hosting.redirects || []).filter((r) => /^\/demo(\/|$|\{)/.test(r.source)), [], 'no redirect may match /demo/');
});

test('every persona stands on seed data', () => {
    const { personas } = JSON.parse(read('scripts/demo-seed/personas.json'));
    const seed = JSON.parse(read('scripts/demo-seed/seed.json'));
    const paths = new Set(seed.docs.map(([p]) => p));
    assert.equal(new Set(personas.map((p) => p.id)).size, personas.length, 'persona ids are unique');
    for (const p of personas) {
        for (const k of ['g', 'id', 'name', 'who', 'tip']) assert.ok(p[k], `${p.id}: ${k}`);
        assert.ok(['Teachers', 'Students'].includes(p.g), `${p.id}: group`);
        if (p.user && !p.user.isAnonymous) assert.ok(paths.has(`artifacts/allgood-academy/users/${p.user.uid}`), `${p.id}: no users/${p.user.uid} in the seed`);
    }
    for (const code of ['OKF2ND', 'DZ5TH', 'BELL3P', 'RVR4TH', 'RVSP2B']) assert.ok(paths.has(`artifacts/allgood-academy/classrooms/${code}`), `class ${code}`);
    assert.ok(seed.docs.every(([p]) => p.startsWith('artifacts/allgood-academy/')), 'seed paths');
    assert.doesNotMatch(JSON.stringify(seed), /@(?!example\.com|save\.allgoodacademy\.com)[a-z0-9-]+\.[a-z]{2,}"/i, 'sample emails are @example.com only');
});
