// OPEN OR HIDE A FINISHED LESSON, EVERY PART AT ONCE (AA-262).
//
// A lesson can be merged and live, and still be on no page: `hidden: true` on its registry row (AA-255). Until it opens, an
// admin or a UAT-TEST teacher sees and assigns it with ?live=preview (AG_CONFIG.previewFor, public/js/site-config.js). What moves:
//   registry   hidden, hiddenSince, hiddenReason
//   the page   <meta name="robots" content="noindex">
//   help       `waits: '<id>'` on its Help article: written, and shown to nobody until then
//   the site   the date it was added (public/data/simulations.json, or espanol.json for an Español piece), which marks it New
//   the hub    on /espanol/, the Cursos section and the top of the page (its line and its buttons), made here from the course's
//              registry rows and cards in espanol.json (AA-268)
//   the course the unit before it links to it, by a tag on that unit's page (AA-268)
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
const ES = (root) => path.join(root, 'public/data/espanol.json');
const HUB = (root) => path.join(root, 'public/espanol/index.html');
const rd = (f) => fs.readFileSync(f, 'utf8');

/* What disagrees between a lesson and its Help article, as sentences. The page's tag and the sitemap: scripts/check-modules.js. */
function disagreements(root, registry) {
    const help = rd(HELP(root)), out = [];
    for (const m of registry) {
        const waits = help.includes(waitsLine(m.id));
        if (!waits && !help.includes(`        id: '${m.id}',`)) continue;
        if (waits !== (m.hidden === true)) out.push(`public/help/help-data.js: the article '${m.id}' is ${waits ? 'still waiting and its lesson is open' : 'showing before its lesson opens'}. Run \`node scripts/lesson-switch.mjs ${m.id} ${waits ? 'on' : 'off'}\``);
    }
    for (const m of registry) {
        const prev = m.type === 'story' ? before(registry, m) : null; if (!prev || !fs.existsSync(page(root, prev))) continue;
        if (rd(page(root, prev)).includes(nextTag(m)) === (m.hidden === true)) out.push(`public${prev.url}index.html: ${m.hidden ? `opens '${m.id}', which is hidden` : `does not open '${m.id}', which is open`}. Run \`node scripts/lesson-switch.mjs ${m.id} ${m.hidden ? 'off --reason "…"' : 'on'}\``);
    }
    return out;
}

/* An Español course on the hub: its own section, first under the top of the page (a course is not a historia), and the top's
   words and buttons, which name the course only while one is open. Both live between their own comments. */
const HUB_PARTS = ['CURSO TOP', 'CURSOS'];
const between = (name) => new RegExp(`(<!-- BEGIN ${name}[^>]*-->\\n)[\\s\\S]*?([ ]*<!-- END ${name} -->)`);
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const UNITS = 10;   // a level is ten units
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* `c`: the open units of the course, in order, each { card (its espanol.json row), row (its registry row) }. */
function hubTop(c) {
    return c.length ? `      <p lang="en">Start with a full course, or jump into a story from a real trip.</p>
      <div class="ctas"><a class="cta" href="#cursos">Empieza el curso ↓</a><a class="cta ghost" href="#historias">Elige tu historia</a><a class="cta ghost" href="#maestros" lang="en">For teachers</a></div>
` : `      <p lang="en">Mini interactive stories inspired by real travel. Get lost, order dinner, survive an interview, all in Spanish. In every story, the Spanish you choose changes what happens next.</p>
      <div class="ctas"><a class="cta" href="#historias">Elige tu historia ↓</a><a class="cta ghost" href="#maestros" lang="en">For teachers</a></div>
`;
}
const and = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`);
function hubCourse(c) {
    if (!c.length) return '';
    const { card } = c[0], [name] = card.name.split(' · '), many = c.length > 1, on = c.map((u) => u.row.course.unit), weeks = c.reduce((n, u) => n + u.row.course.weeks, 0);
    const squares = Array.from({ length: UNITS }, (_, k) => `<i${on.includes(k + 1) ? ' class="on"' : ''}>${k + 1}</i>`).join('');
    const title = (u) => esc(u.card.name.split(' · ')[1].replace(/^Unidad \d+: /, ''));
    const open = many ? `Units ${and(on)} are open now: ${and(c.map((u) => `<span lang="es">${title(u)}</span>`))}.` : `Unit ${on[0]}, <span lang="es">${title(c[0])}</span>, is open now.`;
    // The first button starts the course; each later unit has its own.
    const later = c.slice(1).map((u) => `<a class="cta line" href="${u.card.url}">Unidad ${u.row.course.unit}<span class="sr">: ${title(u)}</span></a>`).join('');
    return `<section class="band" id="cursos">
  <div class="wrap">
    <div class="sh"><div><h2>Cursos</h2><p lang="en">New to Spanish? Start here.</p></div></div>
    <article class="curso" aria-labelledby="curso-t">
      <div class="art"><img src="${card.art}" alt="" width="400" height="250"></div>
      <div class="tx">
        <p class="k">Curso · ${esc(card.place)}</p>
        <h3 id="curso-t">${esc(name)}</h3>
        <p class="l" lang="en">Your first Spanish course. One trip, ten stops. Meet people, hear real Spanish, and answer back.</p>
        <div class="units" role="img" lang="en" aria-label="${many ? `Units ${and(on)} of ${UNITS} are open` : `Unit ${on[0]} of ${UNITS} is open`}">${squares}</div>
        <p lang="en">${open} An hour a week, for ${COUNT[weeks] || weeks} weeks.</p>
        <div class="ctas"><a class="cta sol" href="${card.url}">Empezar →<span class="sr">: ${esc(name)}</span></a>${later}<a class="cta line" href="/for-teachers/standards/#${card.id}" lang="en">For teachers<span class="sr">: what ${esc(name)} covers</span></a></div>
      </div>
    </article>
  </div>
</section>
`;
}
/* The hub with its two course parts written for what is open. */
function hubWith(hub, registry, stories) {
    const open = registry.filter((m) => m.type === 'story' && m.course && !m.hidden && !m.retired);
    if (new Set(open.map((m) => m.course.level)).size > 1) throw new Error('public/espanol/index.html draws one course: decide how /espanol/ shows a second level, then teach hubCourse() in scripts/lib/lesson-switch.js');
    const c = open.sort((a, b) => a.course.unit - b.course.unit).map((row) => ({ row, card: stories.find((x) => x.id === row.id) }));
    return HUB_PARTS.reduce((h, name) => {
        if (!between(name).test(h)) throw new Error(`public/espanol/index.html has no <!-- BEGIN ${name} --> … <!-- END ${name} -->`);
        return h.replace(between(name), (_, x, y) => x + (name === 'CURSOS' ? hubCourse(c) : hubTop(c)) + y);
    }, hub);
}

/* The unit before it opens the next one from its own course list, stamp and passport, only while that one is open: a tag on its
   page, which its js/app.js reads. Returns the unit before, or null. */
const before = (registry, m) => (m.course ? registry.find((x) => x.type === 'story' && x.course && x.course.level === m.course.level && x.course.unit === m.course.unit - 1) || null : null);
const nextTag = (m) => `<meta name="next-unit" content="${m.url}">\n`;
const withNext = (html, m, on) => { const t = html.replace(/<meta name="next-unit"[^>]*>\n/, ''); return on ? t.replace(/<\/title>\n/, (x) => x + nextTag(m)) : t; };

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
    const course = !!m && m.type === 'story' && !!m.course;
    if (!m || !m.url || (m.type !== 'sim' && !course)) throw new Error(`"${id}" is not a simulation, a level game or an Español course with a page`);
    let html = rd(page(root, m));
    // A course's Teach it live is one part of it (a week): the lesson opens and hides without touching that switch.
    if (m.classFormat === 'live' && !course) throw new Error(`"${id}" has a live switch too (PRODUCTION_TEACH_LIVE): follow its own page in docs/`);
    const [a, b] = rowOf(src, id);
    let row = src.slice(a, b).replace(/\n {6}"hidden(Since|Reason)?": [^\n]*/g, '');
    if (!on) row = row.replace(/\n {6}"status": /, `\n      "hidden": true,\n      "hiddenSince": ${JSON.stringify(today)},\n      "hiddenReason": ${JSON.stringify(reason)},\n      "status": `);
    src = src.slice(0, a) + row + src.slice(b);
    JSON.parse(src);
    html = html.replace(`${NOINDEX}\n`, '');
    if (!on) html = html.replace('</title>\n', `</title>\n${NOINDEX}\n`);
    // The day it opened: the dashboard marks it New for two weeks from then.
    const CARDS = course ? ES(root) : SIMS(root);
    let sims = rd(CARDS);
    const s = sims.indexOf(`"id": "${course ? id : m.simulationId}"`), e = sims.indexOf('"added":', s);
    sims = sims.slice(0, e) + sims.slice(e).replace(/"added": "[^"]*"/, `"added": "${on ? today : ''}"`);
    const cards = JSON.parse(sims), out = [];
    if (course) {
        const hub = hubWith(rd(HUB(root)), JSON.parse(src).modules, cards.stories);
        out.push([HUB(root), hub]);
        const prev = before(JSON.parse(src).modules, m);
        if (prev) out.push([page(root, prev), withNext(rd(page(root, prev)), m, on)]);
    }
    let help = rd(HELP(root)).replace(waitsLine(id), '');
    if (!on) help = help.replace(new RegExp(`(        id: '${id}',[^\\n]*\\n)`), (x) => x + waitsLine(id));
    for (const [f, t] of [[HELP(root), help], [REG(root), src], [page(root, m), html], [CARDS, sims], ...out]) fs.writeFileSync(f, t);
}

module.exports = { disagreements, turn, hubWith, before, NOINDEX };
