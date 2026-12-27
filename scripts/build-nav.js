#!/usr/bin/env node
'use strict';

// Writes the shared nav from nav/nav.js into every page that carries it, and the shared
// footer from nav/footer.js into every page listed with `footer: true` (AA-42), and the shared
// lesson row from nav/lesson-bar.js into every page listed with `row` (AA-264).
//
// Same shape as scripts/build-css.js: one definition in the repo, generated
// output committed alongside it, and a --check mode so CI fails when the two
// disagree. Hand-editing a nav in a page is the thing this exists to catch —
// that is how "Games" ended up on the homepage and nowhere else.
//
// Usage: node scripts/build-nav.js [--check]
//   --check  render and compare without writing, so CI (or a reviewer) can
//            catch a page whose nav was edited by hand or never rebuilt.

const fs = require('fs');
const path = require('path');
const { PAGES, BEGIN, END, renderNav, FOOTER_BEGIN, FOOTER_END, renderFooter } = require('../nav/nav.js');
const { ROW_BEGIN, ROW_END, renderRow } = require('../nav/lesson-bar.js');

const ROOT = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');

let changed = 0;
const problems = [];

for (const page of PAGES) {
    const file = path.join(ROOT, page.file);
    let html;
    try {
        html = fs.readFileSync(file, 'utf8');
    } catch (e) {
        problems.push(`${page.file} — cannot read (${e.code})`);
        continue;
    }

    const start = html.indexOf(BEGIN);
    const end = html.indexOf(END);
    if (start === -1 || end === -1) {
        // A page listed here with no markers is a page whose nav silently stopped
        // being generated. Fail loudly rather than skipping it.
        problems.push(
            `${page.file} — no generated region. Wrap its nav in ${BEGIN} / ${END}.`
        );
        continue;
    }
    if (end < start) {
        problems.push(`${page.file} — ${END} appears before ${BEGIN}.`);
        continue;
    }

    let next = html.slice(0, start) + renderNav(page) + html.slice(end + END.length);

    // The footer region. A page listed with `footer: true` must have one; a page without
    // the flag must not (a leftover region would silently stop being maintained).
    const fs0 = next.indexOf(FOOTER_BEGIN);
    const fe0 = next.indexOf(FOOTER_END);
    if (page.footer) {
        if (fs0 === -1 || fe0 === -1 || fe0 < fs0) {
            problems.push(`${page.file} — no generated footer region. Replace its <footer> with ${FOOTER_BEGIN} / ${FOOTER_END}.`);
            continue;
        }
        if (next.indexOf(FOOTER_BEGIN, fs0 + 1) !== -1) {
            problems.push(`${page.file} — more than one generated footer region.`);
            continue;
        }
        next = next.slice(0, fs0) + renderFooter(page) + next.slice(fe0 + FOOTER_END.length);
    } else if (fs0 !== -1) {
        problems.push(`${page.file} — has a generated footer region but is not listed with footer: true in nav/nav.js.`);
        continue;
    }

    // The shared row 2 (nav/lesson-bar.js): the page's line in PAGES has `row`, and only then.
    const rs = next.indexOf(ROW_BEGIN);
    const re = next.indexOf(ROW_END);
    if (page.row) {
        if (rs === -1 || re === -1 || re < rs) {
            problems.push(`${page.file} — no generated lesson row. Put ${ROW_BEGIN} / ${ROW_END} straight after the site menu's region.`);
            continue;
        }
        next = next.slice(0, rs) + renderRow(page.row) + next.slice(re + ROW_END.length);
    } else if (rs !== -1) {
        problems.push(`${page.file} — has a generated lesson row but no \`row\` in nav/nav.js.`);
        continue;
    }

    if (html === next) continue;

    changed++;
    if (check) {
        problems.push(`${page.file} — nav or footer is out of date or hand-edited (run \`npm run build:nav\`)`);
    } else {
        fs.writeFileSync(file, next);
        console.log(`build-nav: wrote ${page.file}`);
    }
}

if (problems.length) {
    console.error(`build-nav: ${problems.length} problem(s)\n`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
}

console.log(
    check
        ? `build-nav: all ${PAGES.length} navs match nav/nav.js, and all ${PAGES.filter(p => p.footer).length} footers match nav/footer.js`
        : changed
          ? `build-nav: updated ${changed} of ${PAGES.length} page(s)`
          : `build-nav: all ${PAGES.length} navs already up to date`
);
