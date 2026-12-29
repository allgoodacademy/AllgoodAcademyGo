#!/usr/bin/env node
// Writes the For teachers pages that come from data (AA-261, OA2):
//
//   /for-teachers/standards/   every lesson with its standards, from public/data/skills.json (through
//                              each module's items), public/data/simulations.json and
//                              content/standards.json. No code is ever typed into the page.
//   /for-teachers/<lesson>/    one playbook per file in content/playbooks/, all from the one
//                              template below. A new playbook is a new JSON file, its line in
//                              nav/nav.js PAGES, and `playbook: true` on its row in
//                              public/for-teachers/hub-data.js.
//
//   node scripts/build-for-teachers.js          # write the pages (npm run build:for-teachers)
//   node scripts/build-for-teachers.js --check  # fail if a page differs from what this would write
//
// /for-teachers/ itself is written by hand; tests/for-teachers.test.mjs holds its words to the data.
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const { PAGES, renderNav } = require('../nav/nav.js');
const { renderFooter } = require('../nav/footer.js');
const json = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const REG = json('public/data/modules-registry.json').modules.filter((m) => !m.retired && !m.hidden);   // a hidden lesson isn't out yet (AA-255, AA-262)
const SKILLS = json('public/data/skills.json').skills;
const SIMS = new Map(json('public/data/simulations.json').simulations.map((s) => [s.id, s]));
const DATA = json('content/standards.json');

/* ── standards ──────────────────────────────────────────────────────────────────────────── */
const GROUPS = ['AI and digital life', 'Life skills', 'Science', 'Spanish', 'Games'];
const PACK_GROUP = { 'digital-decisions': 0, 'ai-decisions': 0, 'real-world-ready': 1, 'room-to-think': 1, espanol: 3 };
const FRAMEWORKS = ['CASEL', 'ISTE', 'CSTA', 'CCSS', 'NGSS', 'ACTFL', 'PFE'];
// Teachers don't know "PFE", so it is always written out.
const PFE = 'National Standards for Personal Financial Education:';
const simOf = (m) => SIMS.get(m.simulationId || m.id) || null;

function groupOf(m) {
    if (m.pack in PACK_GROUP) return PACK_GROUP[m.pack];
    if (m.type === 'story') return 3;
    if (m.type === 'game') return 4;
    if (m.type === 'video') return 1;   // the videos are about studying and getting started
    const subject = (simOf(m) || {}).subject || '';
    if (subject === 'Science') return 2;
    if (/^(Life skills|Conflict resolution)/.test(subject)) return 1;
    if (subject) return 0;
    throw new Error(`build-for-teachers: "${m.id}" fits none of the standards page's groups`);
}
// "NGSS MS-LS4-1, MS-ESS1-4" -> ['NGSS MS-LS4-1', 'NGSS MS-ESS1-4']; a standard with no codes stays whole.
function parseStandard(text) {
    let fw = '';
    return String(text || '').replace(PFE, 'PFE').split(/,\s*/).filter(Boolean).map((part) => {
        const f = FRAMEWORKS.find((x) => part.startsWith(`${x} `));
        if (f) { fw = f; return part; }
        return fw ? `${fw} ${part}` : part;
    });
}
const skillIdsOf = (m) => [...new Set(Object.values(m.items || {}).flatMap((it) => (it.retired ? [] : it.skills || [])))];
const itemStandards = (m) => [...new Set(skillIdsOf(m).flatMap((s) => SKILLS[s].standards || []))].sort();
// The codes a registry row's skillTags claim, in skills.json's words.
const taggedStandards = (m) => (m.skillTags || []).filter((t) => t.framework !== 'internal').map((t) => `${t.framework.toUpperCase()} ${t.code}`);
// Do our own files agree about this module? '' when they do, otherwise what differs.
function disagreement(m) {
    const items = itemStandards(m);
    const sim = parseStandard((simOf(m) || {}).standard).sort();
    if (items.length && sim.length && items.join('|') !== sim.join('|')) return `items: ${items.join(', ')}; simulations.json: ${sim.join(', ')}`;
    const extra = items.length ? taggedStandards(m).filter((c) => !items.includes(c)) : [];
    return extra.length ? `skillTags name ${extra.join(', ')}, the items don't` : '';
}
function standardsOf(m) {
    if (m.course) return m.teacher.checked.map((x) => x.code);   // an Español course says which it checks (AA-268)
    if (DATA.casel[m.id]) return DATA.casel[m.id].slice();
    const items = itemStandards(m);
    return items.length ? items : parseStandard((simOf(m) || {}).standard);
}
function practiceOf(m) {
    if (DATA.practice[m.id]) return [DATA.practice[m.id]];
    const ids = skillIdsOf(m).length ? skillIdsOf(m) : (m.practicesSkills || []);
    return ids.map((s) => SKILLS[s].name);
}
// [{ id, name, url, lang, group, practice: [], standards: [] }], in the registry's order. A hidden lesson isn't out: it has no row.
function rows() {
    return REG.filter((m) => !m.hidden && !DATA.noneYet.includes(m.id) && !(m.id in DATA.held))
        .map((m) => ({ id: m.id, name: m.name, url: m.url, lang: m.type === 'story' || m.id === 'ser-o-estar' ? 'es' : '', group: groupOf(m), practice: practiceOf(m), standards: standardsOf(m), practiced: m.course ? m.teacher.practiced.map((x) => x.code) : [], weeks: m.course ? m.course.weeks : 0 }));
}
// A course keeps what its checkpoint checks apart from what it only practices (AA-268).
const standardCell = (r) => (r.practiced.length
    ? `<b>Checked in Week ${r.weeks}:</b> ${standardLines(r.standards).map(esc).join('<br>')}<br><b>Practiced, not scored:</b> ${standardLines(r.practiced).map(esc).join('<br>')}`
    : standardLines(r.standards).map(esc).join('<br>'));
// One line per framework: "ISTE 1.2.c, 1.2.d"; CASEL's competencies by name.
function standardLines(list) {
    const out = [];
    for (const f of FRAMEWORKS) {
        const codes = list.filter((c) => c.startsWith(`${f} `)).map((c) => c.slice(f.length + 1));
        if (codes.length) out.push(`${f === 'PFE' ? PFE : f} ${codes.join(', ')}`);
    }
    return out.concat(list.filter((c) => !FRAMEWORKS.some((f) => c.startsWith(`${f} `))));
}

/* ── the shell ──────────────────────────────────────────────────────────────────────────── */
const SUBNAV = [['Teaching guides', '/for-teachers/'], ['Standards', '/for-teachers/standards/'], ['What\'s new', '/for-teachers/#new'], ['Principals and IT', '/for-schools/']];
function shell(url, { title, description, main, scripts = '' }) {
    const file = `public${url}index.html`;
    const page = PAGES.find((p) => p.file === file);
    if (!page) throw new Error(`build-for-teachers: ${file} is not in nav/nav.js PAGES`);
    return [file, `<!DOCTYPE html>
<html lang="en">
<head>
<!-- Generated by scripts/build-for-teachers.js (npm run build:for-teachers). Do not edit by hand. -->
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)} · Allgood Academy</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="https://allgoodacademy.com${url}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="stylesheet" href="/assets/css/design-tokens.css">
<link rel="stylesheet" href="/assets/css/fonts.css">
<link rel="stylesheet" href="/for-teachers/for-teachers.css">
<script src="/js/reduced-motion.js"></script>
</head>
<body class="ft">
${renderNav(page)}
<main class="ft-main" id="main">
${main}
</main>
${renderFooter(page)}
${scripts}</body>
</html>
`];
}

/* ── /for-teachers/standards/ ───────────────────────────────────────────────────────────── */
function standardsPage() {
    const all = rows();
    const table = (g, i) => `<section class="ft-stg">
<h2 id="g${i}">${esc(g)}</h2>
<table aria-labelledby="g${i}">
<thead><tr><th scope="col">Lesson</th><th scope="col">What students practice</th><th scope="col">Standards</th></tr></thead>
<tbody>
${all.filter((r) => r.group === i).map((r) => `<tr id="${esc(r.id)}"><th scope="row"><a href="${esc(r.url)}"${r.lang ? ` lang="${r.lang}"` : ''}>${esc(r.name)}</a></th><td data-l="What students practice">${r.practice.map(esc).join('<br>')}</td><td data-l="Standards">${standardCell(r)}</td></tr>`).join('\n')}
</tbody>
</table>
</section>`;
    const held = REG.filter((m) => m.id in DATA.held).map((m) => esc(m.name));
    return shell('/for-teachers/standards/', {
        title: 'Standards, lesson by lesson',
        description: 'Which standards each Allgood Academy lesson, simulation, game and Spanish story meets, listed one by one.',
        main: `<nav class="ft-sub ft-teacher" aria-label="For teachers">
${SUBNAV.map(([l, h]) => `<a href="${h}"${h === '/for-teachers/standards/' ? ' aria-current="page"' : ''}>${esc(l)}</a>`).join('\n')}
</nav>
<header class="ft-head">
<h1>Standards, lesson by lesson</h1>
<p class="ft-lede">Different lessons meet different standards, so each one is listed on its own.</p>
<p class="ft-soft">Where a row says CASEL, the lesson is built around CASEL competencies.</p>
</header>
${GROUPS.map(table).join('\n')}
${held.length ? `<p class="ft-soft ft-held">We're still checking the standards for ${held.length > 1 ? `${held.slice(0, -1).join(', ')} and ${held[held.length - 1]}` : held[0]}.</p>` : ''}`,
    });
}

/* ── a playbook ─────────────────────────────────────────────────────────────────────────── */
const list = (items) => `<ul>\n${items.map((x) => `<li>${x}</li>`).join('\n')}\n</ul>`;
// A free plan is a link. A paid one is its Teachers Pay Teachers listing (or Pro, until it has one); /for-teachers/playbook.js
// swaps in the Download button for a Pro teacher, and storage.rules decides who gets the file.
const NEW_TAB = '<span class="ft-sr"> (opens in a new tab)</span>';
function planButton(g) {
    if (g.pdfUrl) return `<a class="ft-btn white" href="${esc(g.pdfUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">Get the PDF, free${NEW_TAB}</a>`;
    const buy = g.tptUrl ? `<a class="ft-btn white" href="${esc(g.tptUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">${esc(g.tpt)} on TPT${NEW_TAB}</a>` : '<a class="ft-btn white" href="/?pro=guides#class">Get Pro</a>';
    return `<div class="ft-paid" data-pro-guide="${esc(g.id)}" data-pro-path="${esc(g.storagePath)}">${buy}\n<p class="ft-paid-note">Included with Pro.</p></div>`;
}
function playbookPage(slug, p, guides) {
    const m = REG.find((x) => x.id === p.module);
    const g = guides.find((x) => x.id === p.guide);
    if (!m || !g || !(g.pdfUrl || g.storagePath)) throw new Error(`build-for-teachers: playbook "${slug}" needs a registry module and a guide with a PDF`);
    const practice = p.practice || skillIdsOf(m).map((s) => SKILLS[s].canDo);   // a module with no tagged skills lists its own lines
    const sec = (h, body) => `<section>\n<h2>${esc(h)}</h2>\n${body}\n</section>`;
    const parts = [
        // Only ever William's own words. No words, no section.
        p.whyIBuiltThis ? sec('Why I built this', [...p.whyIBuiltThis, 'William'].map((x) => `<p>${esc(x)}</p>`).join('\n')) : '',
        sec('What students practice', list(practice.map(esc)) + (p.practiceNote ? `\n<p class="ft-soft">${esc(p.practiceNote)}</p>` : '')),
        p.whatWeKnow.length ? sec('What we know', list(p.whatWeKnow.map((k) => `<strong>${esc(k.lead)}</strong> ${esc(k.text)} <a href="${esc(k.url)}" target="_blank" rel="noopener">Source: ${esc(k.source)}<span class="ft-sr"> (opens in a new tab)</span></a>`))) : '',
        sec('Three ways to use it', `<dl class="ft-ways">\n${p.waysToUse.map((w) => `<div><dt>${esc(w.name)}</dt><dd>${esc(w.what)}</dd><dd class="t">${esc(w.time)}</dd></div>`).join('\n')}\n</dl>\n<p class="ft-soft">Times are our estimates.</p>`),
        sec('Ask this at the end', `<p class="ft-ask">“${esc(p.askAtTheEnd.question)}”</p>\n<p>${esc(p.askAtTheEnd.tip)}</p>`),
    ].filter(Boolean).join('\n');
    const pairs = p.goesWith.map((id) => REG.find((x) => x.id === id)).map((x) => `<a href="${esc(x.url)}">${esc(x.name)}</a>`).join('\n');
    return shell(`/for-teachers/${slug}/`, {
        title: `${m.name} Playbook`,
        description: p.description,
        // Teach it live and Assign it go to sign-in; for a signed-in teacher the script below points
        // them where the lesson's own page does.
        main: `<header class="ft-khead">
<a class="ft-back" href="/for-teachers/">All teaching guides</a>
<div class="ft-kgrid">
<div>
<p class="ft-eyebrow">Playbook: ${esc(p.topic)}</p>
<h1>${esc(m.name)}</h1>
<p class="ft-lede">${esc(p.lede)}</p>
<div class="ft-btns">
${m.classFormat === 'live' ? `<a class="ft-btn go" href="/mission-control/" data-teacher-href="${esc(m.url)}#teach">Teach it live</a>\n` : ''}<a class="ft-btn line" href="/mission-control/" data-teacher-href="/?assign=${esc(m.id)}#home">Assign it</a>
<a class="ft-btn line" href="${esc(m.url)}">Play it first</a>
</div>
</div>
<img src="${esc(m.thumb)}" alt="" width="460" height="259">
</div>
</header>
<div class="ft-kbody">
<article>
${parts}
</article>
<aside>
<div>
<h2>${g.pdfUrl ? 'The full lesson plan' : 'The teacher guide'}</h2>
<p>${esc(p.plan)}</p>
${planButton(g)}
</div>
${standardsOf(m).length ? `<div>
<h3>Standards</h3>
<p>${standardLines(standardsOf(m)).map(esc).join('<br>')}</p>
<a href="/for-teachers/standards/">See every lesson</a>
</div>
` : ''}<div>
<h3>Goes well with</h3>
${pairs}
</div>
</aside>
</div>`,
        scripts: '<script src="/for-teachers/playbook.js" type="module"></script>\n',
    });
}

async function build() {
    const { GUIDES } = await import('../public/mission-control/plan-config.js');
    const dir = path.join(ROOT, 'content/playbooks');
    const slugs = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
    return [standardsPage(), ...slugs.map((s) => playbookPage(s, json(`content/playbooks/${s}.json`), GUIDES))];
}
module.exports = { build, rows, disagreement, standardsOf, REG, DATA, GROUPS };

if (require.main === module) {
    build().then((files) => {
        const stale = [];
        for (const [file, html] of files) {
            const abs = path.join(ROOT, file);
            if (fs.existsSync(abs) && fs.readFileSync(abs, 'utf8') === html) continue;
            if (CHECK) { stale.push(file); continue; }
            fs.mkdirSync(path.dirname(abs), { recursive: true });
            fs.writeFileSync(abs, html);
            console.log(`build-for-teachers: wrote ${file}`);
        }
        if (stale.length) { console.error(`build-for-teachers: out of date: ${stale.join(', ')}\n  run: npm run build:for-teachers`); process.exit(1); }
        console.log(`build-for-teachers: OK, ${files.length} pages.`);
    }).catch((e) => { console.error(e.message); process.exit(1); });
}
