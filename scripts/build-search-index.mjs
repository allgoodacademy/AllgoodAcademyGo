#!/usr/bin/env node
// BUILD THE DASHBOARD SEARCH INDEX (AA-160, SR1).
//
//   node scripts/build-search-index.mjs           writes public/data/search-index.json
//   node scripts/build-search-index.mjs --check   fails (exit 1) when that file is stale
//
// One static file the dashboard's search box (/dashboard/search.js) fetches the first time it is
// focused, built from what the site already has, so nothing is typed twice:
//   - lessons: every visible registry row with a url (Labs, Challenges, games, simulations,
//     Historias, videos), each with its "I can" line (skills.json `canDo` of the skill its items
//     count most), its kind, minutes and pack; the Estampas as ONE lesson per place (espanol.json
//     `series`), as the dashboard shows them; sims and stories take their card text from
//     simulations.json and espanol.json;
//   - Help: every article in /help/help-data.js (title, search words, steps, tip) and its tour;
//   - badges: every skill a student can earn a badge for (skill-badges-core.js badgeable()), by
//     its student name and "I can" line (students only);
//   - the synonym list, public/data/search-synonyms.json (the team writes it).
// The person's own classes and badge states are added in the browser, never here.
//
// No timestamp in the output, so `--check` compares like with like. CI runs --check in the
// Module registry check (.github/workflows/module-registry-check.yml) and `npm test` does too.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/data/search-index.json');
const json = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const KIND = { lab: 'Lab', challenge: 'Challenge', game: 'Game', sim: 'Simulation', 'skill-lab': 'Skills Lab', 'your-move': 'Decision-making game', story: 'Historia', estampa: 'Estampa', video: 'Video' };
const plain = (s) => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\s+/g, ' ').trim();

// The Lab Pack names are the dashboard's (index.html PACKS); read, not retyped.
export function packNames(src) {
    const out = {};
    const block = (src.match(/const PACKS = \[([\s\S]*?)\];/) || [])[1] || '';
    for (const m of block.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)'/g)) out[m[1]] = m[2];
    return out;
}

/* The skill ids a registry row's items count, most counted first. */
function skillsOf(row) {
    const n = new Map();
    for (const it of Object.values(row.items || {})) if (!it.retired) for (const s of it.skills || []) n.set(s, (n.get(s) || 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([s]) => s);
}
const minutesOf = (m) => (m.minutes ? String(m.minutes) : m.durationMinutes ? `${m.durationMinutes} min` : m.type === 'game' ? '5–10 min' : '');

export async function build() {
    const registry = json('public/data/modules-registry.json').modules || [];
    const skills = json('public/data/skills.json').skills || {};
    const sims = json('public/data/simulations.json').simulations || [];
    const es = json('public/data/espanol.json');
    const synonyms = json('public/data/search-synonyms.json').groups || [];
    const packs = packNames(readFileSync(join(ROOT, 'public/dashboard/index.html'), 'utf8'));
    if (!Object.keys(packs).length) throw new Error('No Lab Packs found in public/dashboard/index.html (const PACKS = [...]); the index needs their names.');
    const help = await import(pathToFileURL(join(ROOT, 'public/help/help-data.js')).href);
    const core = await import(pathToFileURL(join(ROOT, 'public/js/skill-badges-core.js')).href);

    const docs = [];
    const lessonDoc = ({ id, name, type, subject, pack, minutes, url, blurb, kw, sk }) => {
        const canDo = sk.map((s) => skills[s] && skills[s].canDo).filter(Boolean);
        const studentNames = sk.map((s) => skills[s] && (skills[s].studentName || skills[s].name)).filter(Boolean);
        docs.push({
            g: 'lesson', id, title: name, type, kind: subject || KIND[type] || 'Lesson', pack: pack || '', packName: packs[pack] || '', minutes: minutes || '', url: url || '',
            cando: canDo[0] || '', blurb: blurb || '',
            kw: [subject || KIND[type], packs[pack], ...kw, ...studentNames.slice(0, 6)].filter(Boolean).join(' · '),
            body: [blurb, ...canDo.slice(0, 4)].filter(Boolean).join(' '),
        });
    };
    const seriesRows = new Map();
    for (const m of registry) {
        if (m.hidden || m.retired || !m.url) continue;
        if (m.type === 'story' && m.series) { const k = m.series.id; (seriesRows.get(k) || seriesRows.set(k, []).get(k)).push(m); continue; }
        let blurb = m.blurb || '', minutes = minutesOf(m), kw = [m.topic];
        if (m.type === 'sim') {
            const s = sims.find((x) => x.id === m.simulationId) || {};
            blurb = s.blurb || blurb; minutes = s.minutes || minutes; kw = [s.subject, s.topic, s.grades, ...(s.steps || [])];
            // A core subject (AA-237): its row's name, and what each level is about, from the subject's own file.
            if (m.shelf === 'schoolhouse') kw = [...kw, "Jodi's Schoolhouse", ...json(`public/data/${m.id}.json`).levels.map((l) => l.topic)];
        }
        if (m.type === 'story') {
            const s = (es.stories || []).find((x) => x.id === m.id) || {};
            blurb = s.blurb || blurb; minutes = s.minutes || minutes; kw = [s.place, s.level, s.focus, 'Spanish', 'Español'];
        }
        if (m.type === 'video' && m.series) kw.push(m.series.name, `Episode ${m.series.episode}`);
        if (m.practiceFor) kw.push('Spanish', 'Español', 'práctica');
        lessonDoc({ id: m.id, name: m.name, subject: m.subject, type: m.shelf === 'skills-labs' ? 'skill-lab' : m.shelf || m.type, pack: m.pack, minutes, url: m.url, blurb, kw, sk: skillsOf(m) });
    }
    // One Estampa per series place, as the dashboard shows it (its id is the series row's id).
    for (const s of es.series || []) {
        const rows = registry.filter((m) => m.type === 'story' && m.series && s.series && m.series.id === s.series.id && m.series.place === s.series.place && !m.hidden && !m.retired);
        if (!rows.length) continue;
        const sk = [...new Set(rows.flatMap(skillsOf))];
        lessonDoc({ id: s.id, name: s.name, type: 'estampa', pack: '', minutes: s.minutes || '', url: s.url, blurb: s.blurb || '',
            kw: [s.place, s.level, 'Spanish', 'Español', ...rows.map((r) => r.name)], sk });
    }
    for (const a of help.ARTICLES.filter((x) => !x.waits)) {   // `waits`: its lesson isn't open yet (AA-262)
        const tour = a.tour && help.TOURS[a.tour];
        docs.push({
            g: 'help', id: a.id, who: a.who, title: a.title, read: a.read || '',
            tour: tour && tour.who !== 'owner' ? a.tour : '', needsClass: !!(tour && tour.needsClass),
            line: plain(a.steps[0]).slice(0, 140),
            kw: [a.words, a.group].filter(Boolean).join(' · '),
            body: plain([...a.steps, a.tip || ''].join(' ')),
        });
    }
    // A skill only a hidden lesson checks (AA-255) has nowhere to send a student yet: out until that lesson is.
    const out = (rows) => new Set(rows.flatMap(skillsOf)), open = out(registry.filter((m) => !m.hidden && !m.retired)), closed = out(registry.filter((m) => m.hidden && !m.retired));
    for (const [id, k] of Object.entries(skills)) {
        if (closed.has(id) && !open.has(id)) continue;
        if (!core.badgeable(id, skills)) continue;
        docs.push({ g: 'badge', who: 'student', id, title: k.studentName || k.name, kw: [k.name, (core.areaOf(id) || {}).name].filter(Boolean).join(' · '), body: k.canDo || '' });
    }
    return { schema: 1, _comment: 'GENERATED by scripts/build-search-index.mjs (AA-160): do not edit. Edit the registry, skills.json, help-data.js or search-synonyms.json and run `npm run build:search-index`.', synonyms, docs };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
    const out = `${JSON.stringify(await build(), null, 0).replace(/\{"g":/g, '\n{"g":')}\n`;
    if (process.argv.includes('--check')) {
        let cur = '';
        try { cur = readFileSync(OUT, 'utf8'); } catch (e) { /* missing */ }
        if (cur !== out) {
            console.error('public/data/search-index.json is stale: the registry, skills.json, the Help file or the synonym list changed. Run `npm run build:search-index` and commit it.');
            process.exit(1);
        }
        console.log('search index: current');
    } else {
        writeFileSync(OUT, out);
        const n = JSON.parse(out).docs.length;
        console.log(`wrote public/data/search-index.json (${n} entries, ${Buffer.byteLength(out)} bytes)`);
    }
}
