'use strict';

// ============================================================================
// THE SITE FOOTER, as a generated region. The footer itself is the slim one in nav/app-bar.js, which goes
// with the site menu; every entry in nav/nav.js PAGES with `footer: true` carries it. Lessons, games and
// stories keep what they have (a Lab Pack hub and a Skills Lab's levels screen do carry it).
//
// Written into the pages by `npm run build:nav`; `npm run check:nav` fails CI when a page's footer no
// longer matches. The How I build pages (scripts/build-how-i-build.js) render this same footer.
// AA-264 (2026-12-26) replaced the three-column footer that lived here.
// ============================================================================

const { renderAppFooter } = require('./app-bar.js');

const FOOTER_BEGIN = '<!-- BEGIN GENERATED FOOTER -->';
const FOOTER_END = '<!-- END GENERATED FOOTER -->';

const NOTE = `<!-- Generated from nav/app-bar.js by \`npm run build:nav\`. Do NOT hand-edit: the next
     build overwrites it, and \`npm run check:nav\` fails CI when it drifts. -->`;

// The full generated region (markers included).
const renderFooter = () => `${FOOTER_BEGIN}\n${NOTE}\n${renderAppFooter()}\n${FOOTER_END}`;

module.exports = { FOOTER_BEGIN, FOOTER_END, renderFooter };
