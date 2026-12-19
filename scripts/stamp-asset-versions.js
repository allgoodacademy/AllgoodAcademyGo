#!/usr/bin/env node
// CACHE-BUSTING (AA-137, CB1, 2026-12-19): every first-party script and stylesheet a page loads gets
// a per-deploy version in its URL, so a deploy is new URLs and nobody runs an hour-old file.
//
//   node scripts/stamp-asset-versions.js            # stamp public/ in place (the deploy workflows,
//                                                   # after the demo build, right before deploy)
//   node scripts/stamp-asset-versions.js --check    # stamp in memory, write nothing, fail on any
//                                                   # first-party .js/.css that would ship unversioned
//   node scripts/stamp-asset-versions.js --root <dir>   # another tree (the walk test's copy)
//
// What it does. Every reference to a first-party .js/.css file, in a page (src/href, inline scripts,
// the demo's import map), in a script (static `import … from '…'`, `import('…')`, the
// `['/js/auth-core.js', …].forEach(… s.src = src …)` loaders) or in a stylesheet (`@import`,
// `url(…)`), becomes `<path>?v=<hash>`. The hash is the file's CONTENT hash, taken after its own
// references are stamped, so a file whose code or whose imports changed gets a new URL and every
// other file keeps its cached copy. Two spellings of one file (`/js/x.js`, `../js/x.js`) get the same
// `?v=` (an ES module's identity is its whole URL, query included: two versions of auth-core.js
// would be two auth-cores). A hand-written `?v=` is replaced.
//
// The source in git is never stamped: pages say `src="/js/auth-core.js"` and the local servers and
// walks load them as they are. firebase.json caches `**/*.@(js|css)` for a year (`immutable`), which is
// only safe because every load of one carries `?v=`: that is what --check (in npm test) guards.
//
// --check fails when, after stamping:
//   - a page's src/href names a first-party .js/.css file that does not exist (it could not be
//     versioned, and it is a broken script anyway);
//   - a page, script or stylesheet builds a first-party .js/.css URL at run time (a template
//     literal with ${…}, or 'a/' + x + '.js'), which the stamper cannot see. Write the whole path
//     as one literal string instead;
//   - a first-party .js/.css URL carries a query other than ?v= (it would not be versioned);
//   - any quoted first-party .js/.css path is left without `?v=`.
// docs/architecture.md ("Caching and cache-busting") is the map.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const rootArg = args.indexOf('--root');
const ROOT_ARG = path.resolve(rootArg >= 0 ? args[rootArg + 1] : path.join(__dirname, '..', 'public'));

const CODE_EXT = /\.(?:html?|m?js|css)$/i;
const ASSET_EXT = /\.(?:m?js|css)$/i;
// Folders never scanned: audio only (mp3s and manifests).
const SKIP_DIRS = new Set(['assets/audio', 'node_modules']);

// A quoted first-party path: '/x/y.js', './y.js', '../y.css', with an optional old ?v=. Not
// '//host/…' (protocol-relative) and no ${ (a template literal's hole) inside.
const QUOTED = /(['"`])((?:\/(?!\/)|\.\.?\/)[^'"`\s?#<>(){}$\\]*\.(?:m?js|css))(\?v=[A-Za-z0-9._-]*)?\1/g;
// A page's src="game.js" / href="style.css" with no leading ./ or / (relative to the page).
const BARE_ATTR = /(\s(?:src|href)\s*=\s*)(["'])((?![a-z][a-z0-9+.-]*:|\/|\.\.?\/|#)[^"'\s?#<>]+\.(?:m?js|css))(\?v=[A-Za-z0-9._-]*)?\2/gi;
// CSS url(/x.css) without quotes.
const CSS_URL = /url\(\s*((?:\/(?!\/)|\.\.?\/)[^'")\s?#]*\.css)(\?v=[A-Za-z0-9._-]*)?\s*\)/g;
// Run-time-built URLs the stamper cannot follow.
const DYN_TEMPLATE = /`[^`]*\$\{[^`]*\.(?:m?js|css)(?:\?[^`]*)?`/g;
// A first-party path with some other query ('/js/x.js?mode=1'): not versioned, so not allowed.
const OTHER_QUERY = /(['"`])((?:\/(?!\/)|\.\.?\/)[^'"`\s?#<>(){}$\\]*\.(?:m?js|css))\?(?!v=)[^'"`\s]*\1/g;
const DYN_CONCAT = /([A-Za-z_$][\w$]*)?\s*\+\s*(['"])[^'"\n]*\.(?:m?js|css)\2/g;

const posix = (p) => p.split(path.sep).join('/');

function walk(ROOT, dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        const rel = posix(path.relative(ROOT, full));
        if (e.isDirectory()) { if (!SKIP_DIRS.has(rel) && !e.name.startsWith('.')) walk(ROOT, full, out); }
        else if (CODE_EXT.test(e.name)) out.push(full);
    }
    return out;
}

// The file a reference names, or null when it is not under ROOT.
// Inside the persona demo (public/demo/, built before this runs) '/js/x.js' means /demo/js/x.js, as
// the demo's import map makes it at run time: so the demo's files version among themselves, and
// the same file never gets two versions (two module instances) in one page.
function resolveRef(ROOT, fromFile, ref) {
    const DEMO = path.join(ROOT, 'demo') + path.sep;
    let target = ref.startsWith('/') ? path.join(ROOT, ref) : path.resolve(path.dirname(fromFile), ref);
    if (ref.startsWith('/') && fromFile.startsWith(DEMO) && !target.startsWith(DEMO)) {
        const inDemo = path.join(DEMO, ref);
        if (fs.existsSync(inDemo)) target = inDemo;
    }
    const rel = path.relative(ROOT, target);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
    return target;
}

// Every reference in a file: { start, end, quote, ref, kind } where [start, end) is the path plus any
// old ?v= (what gets replaced).
function findRefs(file, text) {
    const refs = [];
    const isHtml = /\.html?$/i.test(file), isCss = /\.css$/i.test(file);
    let m;
    QUOTED.lastIndex = 0;
    while ((m = QUOTED.exec(text))) {
        const start = m.index + 1;
        refs.push({ start, end: start + m[2].length + (m[3] || '').length, ref: m[2], kind: 'quoted' });
    }
    if (isHtml) {
        BARE_ATTR.lastIndex = 0;
        while ((m = BARE_ATTR.exec(text))) {
            const start = m.index + m[1].length + 1;
            refs.push({ start, end: start + m[3].length + (m[4] || '').length, ref: m[3], kind: 'attr' });
        }
    }
    if (isCss || isHtml) {
        CSS_URL.lastIndex = 0;
        while ((m = CSS_URL.exec(text))) {
            const start = m.index + m[0].indexOf(m[1]);
            refs.push({ start, end: start + m[1].length + (m[2] || '').length, ref: m[1], kind: 'url' });
        }
    }
    return refs.sort((a, b) => a.start - b.start);
}

function lineOf(text, i) { return text.slice(0, i).split('\n').length; }

function stampTree(ROOT = ROOT_ARG) {
    ROOT = path.resolve(ROOT);
    const files = walk(ROOT, ROOT);
    const src = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
    const refsOf = new Map();
    const problems = [];
    for (const f of files) {
        const text = src.get(f);
        const refs = findRefs(f, text);
        for (const r of refs) {
            r.target = resolveRef(ROOT, f, r.ref);
            if (r.target && !src.has(r.target)) {
                // Inside the tree but not there. Report it for a page's own src/href; a quoted path in
                // code may be a comment or a demo-only path, and is left alone.
                const inAttr = r.kind === 'attr' || (/\.html?$/i.test(f) && /\s(?:src|href)\s*=\s*["']?$/i.test(text.slice(Math.max(0, r.start - 12), r.start)));
                if (inAttr) problems.push(`${posix(path.relative(ROOT, f))}:${lineOf(text, r.start)} loads ${r.ref}, which does not exist`);
                r.target = null;
            }
        }
        refsOf.set(f, refs);
        OTHER_QUERY.lastIndex = 0;
        let q;
        while ((q = OTHER_QUERY.exec(text))) {
            problems.push(`${posix(path.relative(ROOT, f))}:${lineOf(text, q.index)} loads ${q[0].slice(1, -1)}: a script or stylesheet URL takes no query of its own (the deploy adds ?v=)`);
        }
        for (const re of [DYN_TEMPLATE, DYN_CONCAT]) {
            re.lastIndex = 0;
            let m;
            while ((m = re.exec(text))) {
                if (/https?:\/\//.test(m[0])) continue;
                // FB + 'firebase-app.js' where FB = 'https://www.gstatic.com/…': not first-party.
                if (m[1] && new RegExp(`\\b${m[1].replace(/\$/g, '\\$')}\\s*=\\s*['"\`]https?:\\/\\/`).test(text)) continue;
                problems.push(`${posix(path.relative(ROOT, f))}:${lineOf(text, m.index)} builds a script/stylesheet URL at run time (${m[0].slice(0, 60)}): write the whole path as one string so it can be versioned`);
            }
        }
    }

    // Versions: a content hash over the file and the versions of what it loads, by strongly connected
    // component (Tarjan), so an import cycle still gets one stable version.
    const assets = files.filter((f) => ASSET_EXT.test(f));
    const deps = (f) => [...new Set((refsOf.get(f) || []).map((r) => r.target).filter(Boolean))];
    const version = new Map();
    let index = 0;
    const idx = new Map(), low = new Map(), onStack = new Set(), stack = [];
    function strong(v) {
        idx.set(v, index); low.set(v, index); index++;
        stack.push(v); onStack.add(v);
        for (const w of deps(v)) {
            if (!idx.has(w)) { strong(w); low.set(v, Math.min(low.get(v), low.get(w))); }
            else if (onStack.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
        }
        if (low.get(v) === idx.get(v)) {
            const comp = [];
            let w;
            do { w = stack.pop(); onStack.delete(w); comp.push(w); } while (w !== v);
            const inComp = new Set(comp);
            // Paths are left out on purpose: the demo's copy of a file has the same version as the
            // original, so '/js/x.js?v=…' mapped to /demo/js/x.js by the import map stays one module.
            const h = crypto.createHash('sha256');
            for (const s of comp.map((c) => src.get(c)).sort()) h.update(s).update('\0');
            for (const c of comp) for (const r of refsOf.get(c)) if (r.target && !inComp.has(r.target)) h.update(version.get(r.target) || '').update('\0');
            const ver = h.digest('hex').slice(0, 10);
            for (const c of comp) version.set(c, ver);
        }
    }
    for (const f of assets) if (!idx.has(f)) strong(f);

    // Write each file's references with their versions.
    const out = new Map();
    for (const f of files) {
        const text = src.get(f);
        let s = '', at = 0, n = 0;
        for (const r of refsOf.get(f)) {
            if (!r.target || r.start < at) continue;
            const v = version.get(r.target);
            s += text.slice(at, r.start) + `${r.ref}?v=${v}`;
            at = r.end; n++;
        }
        s += text.slice(at);
        out.set(f, { text: s, changed: s !== text, n });
    }

    // Nothing first-party left without ?v=.
    for (const [f, { text }] of out) {
        QUOTED.lastIndex = 0;
        let m;
        while ((m = QUOTED.exec(text))) {
            const t = resolveRef(ROOT, f, m[2]);
            if (t && src.has(t) && !m[3]) problems.push(`${posix(path.relative(ROOT, f))}:${lineOf(text, m.index)} still loads ${m[2]} without ?v=`);
        }
    }
    return { files, out, version, problems };
}

// Stamp a folder in place (the walk test's "deploy").
function stampInPlace(root) {
    const r = stampTree(root);
    if (r.problems.length) throw new Error(r.problems.join('\n'));
    for (const [f, o] of r.out) if (o.changed) fs.writeFileSync(f, o.text);
    return r;
}

module.exports = { stampTree, stampInPlace, findRefs };

if (require.main === module) {
    if (!fs.existsSync(ROOT_ARG)) { console.error(`stamp-asset-versions: no folder ${ROOT_ARG}`); process.exit(1); }
    const { files, out, version, problems } = stampTree(ROOT_ARG);
    const refs = [...out.values()].reduce((a, o) => a + o.n, 0);
    const changed = [...out.entries()].filter(([, o]) => o.changed);
    if (problems.length) {
        console.error(`stamp-asset-versions: ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
        process.exit(1);
    }
    if (!CHECK) for (const [f, o] of changed) fs.writeFileSync(f, o.text);
    console.log(`stamp-asset-versions: ${refs} references in ${changed.length} of ${files.length} files ${CHECK ? 'would be' : 'were'} versioned (${version.size} scripts and stylesheets)${CHECK ? '; nothing written' : ''}.`);
}
