// STALE HELP WORDS (AA-74, 2026-12-09). The Help Center, the Playbook and Insider's Help and
// Playbook pages must describe what is live. This is the list of what is not live any more,
// and the scanner check-invariants.js [help-words] and tests/stale-help.test.mjs use.
//
// Retired, and why:
//   - Insider's old top-level pages (AA-72): the 17 pages became five sections (Today,
//     Learning, Growth, People, Ops). Their hashes still redirect, but Help must name the new
//     place: #/overview is Today, #/users and the class list are People, the per-module list
//     pages are Learning's one table.
//   - Mission Control's old status words (AA-81): "needs attention", "at risk" and the label
//     "Struggling" became Quiet and Needs support. (`struggling` in code spans is the code's
//     name and is ignored.)
//   - The yearly cleanup workflow (retention-cleanup.yml, AA-86): the cleanup is monthly.
//   - A cancelled assistant panel in Insider: never described in Help.
// Text inside `code spans` is ignored (file and function names), and so is a Help article's
// `words` (search synonyms a teacher may still type).
'use strict';

const RETIRED = [
    { re: /#\/(overview|users|classrooms|courses|games|simulations|espanol|old)\b(?!\/[A-Z0-9])/, why: 'an Insider route retired in AA-72/AA-73 (use #/today, #/people, #/modules or #/module/<id>)' },
    // Not **Overview**: Mission Control has an Overview tab (Class → Overview).
    { re: /\*\*(Users|Classrooms|Courses)\*\*/, why: 'an old Insider page name (AA-72): People, People → Classes or Learning' },
    { re: /\bInsider\W{1,4}(Overview|Users|Classrooms|Courses)\b/, why: 'an old Insider page name (AA-72)' },
    // "What needs attention" is Insider's Today card row (BI1, AA-121), not a student status.
    { re: /(?<!\bwhat )\bneeds?[\s-]attention\b/i, why: 'a retired Mission Control status (AA-81): Quiet or Needs support' },
    { re: /\bat[\s-]risk\b/i, why: 'a retired Mission Control status (AA-81): Quiet or Needs support' },
    { re: /\bstruggling\b/i, why: 'the old label (AA-81): Needs support' },
    { re: /retention-cleanup\.yml|\byearly\b[^.\n]{0,30}\b(clean-?up|retention|purge|deletion|workflow)\b|\bonce a year\b/i, why: 'the yearly cleanup workflow, retired in AA-86 (the cleanup is monthly)' },
    { re: /\bask\s+(claude|insider)\b/i, why: 'a cancelled panel: never mention it' },
];

// Drop `code spans` so file and function names (`struggling`, `#/users` in a path note) pass.
const stripCode = (s) => String(s).replace(/`[^`\n]*`/g, '``');

/* Every retired word in `text`, as { line, match, why }. */
function scan(text) {
    const hits = [];
    stripCode(text).split('\n').forEach((line, i) => {
        for (const r of RETIRED) {
            const m = line.match(r.re);
            if (m) hits.push({ line: i + 1, match: m[0], why: r.why });
        }
    });
    return hits;
}

/* The Help Center's shown text: every article and tour without its id and search `words`. */
function helpDataText(src, vm) {
    const ctx = vm.runInNewContext(String(src).replace(/^export const /gm, 'var ') + '\n;({ ARTICLES, TOURS });', {});
    const shown = (o) => JSON.stringify(o, (k, v) => (k === 'words' || k === 'id' || k === 'target' || k === 'click' || k === 'also' || k === 'check' ? undefined : (typeof v === 'function' ? undefined : v)), 1);
    return [...ctx.ARTICLES.map(shown), ...Object.values(ctx.TOURS).map(shown)].join('\n');
}

/* Insider's Help and Playbook pages: the page code between their PAGE markers. */
function insiderHelpText(src) {
    const s = String(src);
    const from = s.indexOf('// PAGE: HELP CENTER'), to = s.indexOf('// PAGE: ESPAÑOL');
    if (from < 0 || to < from) return null;
    // Comments are notes for us, not page text.
    return s.slice(from, to).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/* Every Help and Playbook surface: [{ file, text }]. `read(rel)` and `list(dir)` come from the caller. */
function surfaces({ read, list, vm }) {
    const out = [];
    for (const f of list('docs/playbook')) if (f.endsWith('.md') && !/README\.md$/.test(f)) out.push({ file: f, text: read(f) });
    out.push({ file: 'public/help/help-data.js', text: helpDataText(read('public/help/help-data.js'), vm) });
    const ins = insiderHelpText(read('public/insider/index.html'));
    out.push({ file: 'public/insider/index.html (Help and Playbook pages)', text: ins === null ? '' : ins, missing: ins === null });
    return out;
}

module.exports = { RETIRED, scan, surfaces, helpDataText, insiderHelpText };
