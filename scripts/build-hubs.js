#!/usr/bin/env node
// Writes the dashboard's three other addresses (AA-264, OA3): /jsh/, /educational-games/ and
// /simulations/. Each is public/dashboard/index.html with its own title, description and address
// (public/dashboard/hubs.js), its page-view count, and one thing the dashboard at / doesn't have: the
// tab's heading and a plain link to every lesson on it, in the HTML before any script runs, for search
// engines and for a browser with scripts off. The dashboard takes that list away as it draws.
//
// Why files and not a rewrite in firebase.json, as / has: a rewrite serves one HTML file, so all four
// addresses would have the same title, description and lessons.
//
//   npm run build:hubs          write the three pages (after a change to the dashboard's page, the
//                               registry or simulations.json)
//   npm run check:hubs          fail if a page differs from what this would write (CI)
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SOURCE = 'public/dashboard/index.html';
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// hubs.js is a browser module; its exports are plain values.
const { HUBS, HOME_TITLE } = new Function(`${read('public/dashboard/hubs.js').replace(/^export /gm, '')}\nreturn { HUBS, HOME_TITLE };`)();

const link = (m) => `<li><a href="${esc(m.url)}"${m.practiceFor ? ' lang="es"' : ''}>${esc(m.name || m.title)}</a>${m.blurb ? ` ${esc(m.blurb)}` : ''}</li>`;
const list = (items) => `<ul>\n${items.map(link).join('\n')}\n</ul>`;

// The lessons on each tab, chosen as the dashboard chooses them: live, listed, in registry order.
function lists(dash) {
    const live = json('public/data/modules-registry.json').modules.filter((m) => m.url && !m.retired && !m.hidden);
    const out = new Set(json('public/data/modules-registry.json').modules.filter((m) => m.hidden || m.retired).map((m) => m.simulationId || m.id));
    const sims = json('public/data/simulations.json').simulations.filter((s) => s.url && !out.has(s.id));
    const packs = new Function(`return ${/const PACKS = (\[[\s\S]*?\n\]);/.exec(dash)[1]}`)();
    const challenges = live.filter((m) => m.type === 'challenge');
    return {
        labs: `<h1>Labs</h1>
<p>Short labs with Jodi. Real choices, real consequences.</p>
<h2>Jodi's Schoolhouse</h2>
<p>Core subjects, one skill at a time</p>
${list(sims.filter((s) => s.shelf === 'schoolhouse'))}
${packs.map((p) => `<h2><a href="${esc(p.hub)}">${esc(p.name)}</a></h2>
<p>${esc(p.tagline)}</p>
${list([...live.filter((m) => m.pack === p.id && m.type === 'lab'), ...challenges.filter((m) => m.pack === p.id)])}`).join('\n')}
<h2>Skills Labs</h2>
${list(sims.filter((s) => s.shelf === 'skills-labs'))}`,
        games: `<h1>Games</h1>
<p>Play. Practice. Actually get better.</p>
${list(live.filter((m) => m.type === 'game'))}
<h2>Challenges</h2>
${list(challenges)}`,
        sims: `<h1>Simulations</h1>
<p>Guess first. Then find out why.</p>
${list(sims.filter((s) => !s.shelf))}`,
    };
}

function swap(html, from, to) {
    if (html.split(from).length !== 2) throw new Error(`build-hubs: ${SOURCE} should have exactly one ${from}`);
    return html.replace(from, () => to);
}
function page(dash, view, plain) {
    const { path: url, title, description } = HUBS[view];
    const old = (re) => { const m = re.exec(dash); if (!m) throw new Error(`build-hubs: ${SOURCE} has no ${re}`); return m[0]; };
    const T = esc(title), D = esc(description), U = `https://allgoodacademy.com${url}`;
    let h = dash;
    h = swap(h, '<html lang="en" class="ag-showcase">', `<!-- GENERATED from ${SOURCE} by scripts/build-hubs.js. Do not edit: change the dashboard, then npm run build:hubs. -->
<html lang="en" class="ag-showcase" data-hub="${view}">`);
    h = swap(h, `<title>${esc(HOME_TITLE)}</title>`, `<title>${T}</title>`);
    h = swap(h, old(/<meta name="description" content="[^"]*">/), `<meta name="description" content="${D}">`);
    h = swap(h, old(/<meta property="og:title" content="[^"]*">/), `<meta property="og:title" content="${T}">`);
    h = swap(h, old(/<meta property="og:description" content="[^"]*">/), `<meta property="og:description" content="${D}">`);
    h = swap(h, old(/<meta property="og:url" content="[^"]*">/), `<meta property="og:url" content="${U}">`);
    h = swap(h, old(/<link rel="canonical" href="[^"]*">/), `<link rel="canonical" href="${U}">
<!-- One anonymous, cookie-free page-view count for this address (no uid, no cookie): see /js/pageview.js. -->
<script type="module" src="/js/pageview-hub.js"></script>
<!-- The plain list below shows with scripts off, or if the lessons aren't drawn in 6 seconds. -->
<script>(function(c){c.add('ag-js');setTimeout(function(){c.remove('ag-js');},6000);})(document.documentElement.classList);</script>
<style>
#hub-plain{max-width:760px;margin:0 auto;padding:32px 20px}
#hub-plain a{color:#fff;font-weight:700;display:inline-block;padding:4px 0}
#hub-plain ul{padding-left:20px}
#hub-plain.in-tab{max-width:none;margin:0;padding:0 var(--sc-pad,20px) 24px}
.ag-js #hub-plain{visibility:hidden}
.ag-js #hub-plain.in-tab{display:none}
</style>`);
    h = swap(h, '\n<body>\n', `\n<body>\n<main id="hub-plain">
<p class="hub-home"><a href="/">Allgood Academy</a></p>
${plain}
</main>
`);
    return h;
}

function build() {
    const dash = read(SOURCE), plain = lists(dash);
    return Object.entries(HUBS).map(([view, { path: url }]) => [`public${url}index.html`, page(dash, view, plain[view])]);
}
module.exports = { build, HUBS, HOME_TITLE };

if (require.main === module) {
    const check = process.argv.includes('--check');
    const stale = build().filter(([file, html]) => {
        const same = fs.existsSync(path.join(ROOT, file)) && read(file) === html;
        if (!same && !check) fs.writeFileSync(path.join(ROOT, file), html);
        return !same;
    }).map(([file]) => file);
    if (check && stale.length) { console.error(`check:hubs: out of date: ${stale.join(', ')}. Run npm run build:hubs.`); process.exit(1); }
    console.log(check ? 'check:hubs: OK' : `build:hubs: ${stale.length ? `wrote ${stale.join(', ')}` : 'nothing to change'}`);
}
