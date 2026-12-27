// OPEN OR HIDE A FINISHED LESSON, EVERY PART AT ONCE (AA-262).
//
// A lesson can be merged and live, and still be on no page: `hidden: true` on its registry row (AA-255). Until it opens, an
// admin or a UAT-TEST teacher sees and assigns it with ?live=preview (AG_CONFIG.previewFor, public/js/site-config.js). What moves:
//   registry   hidden, hiddenSince, hiddenReason
//   the page   <meta name="robots" content="noindex">
//   help       `waits: '<id>'` on its Help article: written, and shown to nobody until then
//   the site   the date it was added (public/data/simulations.json), which marks it New
// scripts/lesson-switch.mjs also rebuilds what is made from the registry: the search index, the functions' copy, the sitemap
// and the standards page. scripts/check-modules.js fails when the parts disagree.
const fs = require('fs');
const path = require('path');

const NOINDEX = '<meta name="robots" content="noindex">';
const page = (root, m) => path.join(root, 'public', m.url, 'index.html');
const HELP = (root) => path.join(root, 'public/help/help-data.js');
const waitsLine = (id) => `        waits: '${id}',\n`;
const REG = (root) => path.join(root, 'public/data/modules-registry.json');
const SIMS = (root) => path.join(root, 'public/data/simulations.json');
const rd = (f) => fs.readFileSync(f, 'utf8');

/* What disagrees between a lesson and its Help article, as sentences. The page's tag and the sitemap: scripts/check-modules.js. */
function disagreements(root, registry) {
    const help = rd(HELP(root)), out = [];
    for (const m of registry) {
        const waits = help.includes(waitsLine(m.id));
        if (!waits && !help.includes(`        id: '${m.id}',`)) continue;
        if (waits !== (m.hidden === true)) out.push(`public/help/help-data.js: the article '${m.id}' is ${waits ? 'still waiting and its lesson is open' : 'showing before its lesson opens'}. Run \`node scripts/lesson-switch.mjs ${m.id} ${waits ? 'on' : 'off'}\``);
    }
    return out;
}

/* The row's own text, so the file keeps its layout. */
function rowOf(src, id) {
    const a = src.indexOf(`\n      "id": "${id}",\n`);
    if (a < 0) throw new Error(`no registry row "${id}"`);
    const b = src.indexOf('\n    }', a);
    return [a, b];
}
function turn(root, id, on, { today, reason = '' } = {}) {
    let src = rd(REG(root));
    const m = JSON.parse(src).modules.find((x) => x.id === id);
    if (!m || !m.url || m.type !== 'sim') throw new Error(`"${id}" is not a simulation or a level game with a page`);
    let html = rd(page(root, m));
    if (m.classFormat === 'live') throw new Error(`"${id}" has a live switch too (PRODUCTION_TEACH_LIVE): follow its own page in docs/`);
    const [a, b] = rowOf(src, id);
    let row = src.slice(a, b).replace(/\n {6}"hidden(Since|Reason)?": [^\n]*/g, '');
    if (!on) row = row.replace(/\n {6}"status": /, `\n      "hidden": true,\n      "hiddenSince": ${JSON.stringify(today)},\n      "hiddenReason": ${JSON.stringify(reason)},\n      "status": `);
    src = src.slice(0, a) + row + src.slice(b);
    JSON.parse(src);
    html = html.replace(`${NOINDEX}\n`, '');
    if (!on) html = html.replace('</title>\n', `</title>\n${NOINDEX}\n`);
    // The day it opened: the dashboard marks it New for two weeks from then.
    let sims = rd(SIMS(root));
    const s = sims.indexOf(`"id": "${m.simulationId}"`), e = sims.indexOf('"added":', s);
    sims = sims.slice(0, e) + sims.slice(e).replace(/"added": "[^"]*"/, `"added": "${on ? today : ''}"`);
    JSON.parse(sims);
    let help = rd(HELP(root)).replace(waitsLine(id), '');
    if (!on) help = help.replace(new RegExp(`(        id: '${id}',[^\\n]*\\n)`), (x) => x + waitsLine(id));
    for (const [f, t] of [[HELP(root), help], [REG(root), src], [page(root, m), html], [SIMS(root), sims]]) fs.writeFileSync(f, t);
}

module.exports = { disagreements, turn, NOINDEX };
