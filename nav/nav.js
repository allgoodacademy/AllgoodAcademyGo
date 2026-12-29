'use strict';

const { renderBar } = require('./app-bar.js');
const REGISTRY = require('../public/data/modules-registry.json').modules;

// ============================================================================
// THE SITE MENU: which pages carry it.
//
// Every public page carries one menu, the dashboard's (nav/app-bar.js draws it): the site pages, every
// hub, every lesson, game, simulation, story and video, and teacher sign-in. The list is PAGES, below.
// Insider, Join, the printable teacher sheets, /allgoodos and the Hurtado pages do not, and
// tests/page-top.test.mjs names each page without one.
//
// Until this file existed each page hand-wrote its own copy, and they drifted: "Games" was on the
// homepage and nowhere else. AA-264 (OA3, 2026-12-26) retired the white bar that lived here and its
// big footer, so the whole site has the one menu.
//
// Generated at BUILD time, deliberately not rendered at runtime. These pages ship zero third-party
// requests and render on first byte; a menu injected by JS would show a beat of empty bar on the slow
// Chromebooks this product runs on.
//
// Run `npm run build:nav` after editing this file or nav/app-bar.js.
// ============================================================================

const SRC_SCRIPT = `<script>
(function(){
  // Where this visit came from, kept for the visit (sessionStorage) so a click from a hub
  // into a simulation still reads 'email'. Cookie-free; the referrer HOST only. /js/telemetry.js
  // writes it onto the session doc. See docs/insider-analytics.md.
  try{if(!sessionStorage.getItem('ag_src')){var q=new URLSearchParams(location.search),c=function(v){v=String(v||'').toLowerCase();return /^[a-z0-9._-]{1,40}$/.test(v)?v:(v?'other':'');},r='';try{var h=document.referrer?new URL(document.referrer).host:'';r=h&&h!==location.host?c(h):'';}catch(e){}var o={src:c(q.get('src')),utmSource:c(q.get('utm_source')),utmMedium:c(q.get('utm_medium')),utmCampaign:c(q.get('utm_campaign')),refHost:r};sessionStorage.setItem('ag_src',JSON.stringify(o));}}catch(e){/* storage blocked - no source recorded */}
})();
</script>`;

// --- The pages. -------------------------------------------------------------
const ACTIVITY_PAGES = [
    'public/simulations/watercycle/index.html',
    'public/simulations/the-figure-it-out-fair/index.html',
    'public/simulations/the-dig/index.html',
    'public/simulations/what-did-you-just-tell-it/index.html',
    'public/simulations/the-whole-computer/index.html',
    'public/simulations/talking-through-conflict/index.html',
    'public/jsh/math-with-jodi/index.html',
    'public/your-move/index.html',
    'public/educational-games/jolenes-lemonade-challenge/index.html',
    'public/jsh/digital-decisions-lab/digital-citizenship/index.html',
    'public/jsh/digital-decisions-lab/privacy-security/index.html',
    'public/jsh/digital-decisions-lab/professional-brand/index.html',
    'public/jsh/digital-decisions-lab/social-intelligence/index.html',
    'public/jsh/ai-decisions-lab/thinking-with-ai/index.html',
    'public/jsh/ai-decisions-lab/fact-checking-ai/index.html',
    'public/jsh/ai-decisions-lab/ai-companions/index.html',
    'public/jsh/ai-decisions-lab/creating-with-ai/index.html',
    'public/jsh/real-world-ready-lab/conflict-has-a-winner/index.html',
    'public/jsh/real-world-ready-lab/money-as-a-skill/index.html',
    'public/jsh/real-world-ready-lab/reading-the-room/index.html',
    'public/jsh/room-to-think-lab/ten-voices-one-source/index.html',
    'public/jsh/room-to-think-lab/the-cost-of-later/index.html',
    'public/jsh/room-to-think-lab/the-question-decides-the-answer/index.html',
    'public/jsh/room-to-think-lab/where-you-say-it/index.html',
    'public/educational-games/digital-decisions/index.html',
    'public/educational-games/ai-decisions/index.html',
    'public/educational-games/real-world-ready/index.html',
    'public/educational-games/room-to-think/index.html',
    'public/educational-games/before-you-send/index.html',
    'public/educational-games/money-moves/index.html',
    'public/educational-games/read-the-signal/index.html',
    'public/educational-games/the-rumor-mill/index.html',
    'public/educational-games/pattern-lab/index.html',
    'public/educational-games/takethebait/index.html',
];
// slug: what the page is. tab: the tab it belongs to, when its address or its registry row doesn't say
// (tabOf, below). activity: a lesson, so the slim bar that never leaves. footer: the slim footer too.
// row: the shared row 2 (nav/lesson-bar.js). Every new lesson has it; the ones that don't are listed in
// tests/page-top.test.mjs, and that list only gets shorter.
const PAGES = [
    // Site pages: the bar sticks to the top as you scroll.
    { file: 'public/about/index.html', slug: 'about', footer: true },
    // For teachers (AA-261). The standards page and each playbook are written whole by
    // scripts/build-for-teachers.js, bar included.
    { file: 'public/for-teachers/index.html', slug: 'for-teachers', tab: 'teachers', footer: true },
    { file: 'public/for-teachers/standards/index.html', slug: 'for-teachers-standards', tab: 'teachers', footer: true },
    { file: 'public/for-teachers/what-did-you-just-tell-it/index.html', slug: 'for-teachers-what-did-you-just-tell-it', tab: 'teachers', footer: true },
    { file: 'public/for-teachers/talking-through-conflict/index.html', slug: 'for-teachers-talking-through-conflict', tab: 'teachers', footer: true },
    { file: 'public/for-teachers/the-figure-it-out-fair/index.html', slug: 'for-teachers-the-figure-it-out-fair', tab: 'teachers', footer: true },
    { file: 'public/privacy.html', slug: 'privacy', footer: true },
    { file: 'public/terms.html', slug: 'terms', footer: true },
    // The one page for principals and IT (AA-183). Reached from the footer.
    { file: 'public/for-schools/index.html', slug: 'for-schools', footer: true },
    // Pattern Lab's landing page. The LINKING IS ONE-WAY and that is the whole point:
    // this page carries the site nav so a visitor who arrived from a search result has a
    // route into allgoodacademy.com, while the site itself links nowhere near Pattern Lab
    // (it is \`hidden: true\` in the module registry, and check-modules.js asserts its
    // absence from every surface). Listing a page here only generates the bar INTO it —
    // it adds nothing to the tabs, so no other page gains a Pattern Lab link.
    { file: 'public/pattern-lab/index.html', slug: 'pattern-lab' },
    // Español: public and in the bar since AA-42 (founder decision, 2026-11-30). It was
    // one-way and noindex from AA-7 until then. The stories keep their own bar (.hud)
    // directly under this one, and their own footer; the hub carries the shared footer.
    { file: 'public/espanol/index.html', slug: 'espanol', footer: true },
    { file: 'public/espanol/el-viaje/index.html', slug: 'espanol-story', activity: true, row: { name: 'El Viaje', step: 'Capítulo', present: true, jump: true, accent: '#24566A' } },
    { file: 'public/espanol/el-mundial/index.html', slug: 'espanol-story', activity: true, row: { name: 'El Mundial', step: 'Capítulo', present: true, jump: true, accent: '#7A2A24' } },
    { file: 'public/espanol/la-selva/index.html', slug: 'espanol-story', activity: true, row: { name: 'La selva', step: 'Capítulo', present: true, jump: true, accent: '#1F5A43' } },
    // row: the shared row 2 (nav/lesson-bar.js, AA-264). La Habana V2 is the first page on it (AA-267).
    { file: 'public/espanol/la-habana/index.html', slug: 'espanol-story', activity: true, row: { name: 'La Habana', step: 'Capítulo', present: true, jump: true, accent: '#24525E' } },
    { file: 'public/espanol/el-amanecer/index.html', slug: 'espanol-story', activity: true },
    // Español, Level 1 (AA-268): a course page, on the shared row. Its bottom bar (Mi camino, Atrás, Seguir) is the lesson's own.
    { file: 'public/espanol/nivel-1/index.html', slug: 'espanol-story', activity: true, row: { name: '¡Hola!', step: 'Semana', sound: true, accent: '#0F2C66' } },
    { file: 'public/espanol/nivel-1/unidad-2/index.html', slug: 'espanol-story', activity: true, row: { name: 'Números y fechas', step: 'Semana', sound: true, accent: '#0F2C66' } },
    // Estampas: the level maps and niveles are written whole, nav included, by scripts/build-estampas.js.
    // A new nivel is listed here too (tests/nav-walk.test.mjs fails until it is).
    ...['', 'n1/', 'n2/', 'n3/'].map(n => ({ file: `public/espanol/estampas/heredia/${n}index.html`, slug: 'espanol-story', activity: true })),
    // Watch + Answer videos: written whole, nav included, by scripts/build-videos.js. Same rule: list a new one here.
    ...['why-you-cant-make-yourself-start/', 'why-you-forget-what-you-studied/'].map(n => ({ file: `public/videos/why-your-brain/${n}index.html`, slug: 'video', activity: true })),
    // ¿Ser o estar? (AA-66): a La Habana práctica game, in the Español family like the stories.
    { file: 'public/espanol/ser-o-estar/index.html', slug: 'espanol-story', activity: true },
    // Hubs.
    // The dashboard open on Labs, Games and Simulations (AA-264): written whole from
    // public/dashboard/index.html by scripts/build-hubs.js, so they draw the dashboard's own bar.
    { file: 'public/jsh/index.html', slug: 'labs', sourceOnly: true },
    { file: 'public/educational-games/index.html', slug: 'games', sourceOnly: true },
    { file: 'public/simulations/index.html', slug: 'simulations', sourceOnly: true },
    { file: 'public/help/index.html', slug: 'help', tab: 'help', footer: true },
    // The How I build hub and articles: scripts/build-how-i-build.js writes them with this
    // same nav and footer, and build:nav / check:nav keep both regions in step afterwards.
    { file: 'public/how-i-build/index.html', slug: 'how-i-build', footer: true },
    // How I build (AA-41): the hub above and its articles are generated from
    // content/articles.json by scripts/build-how-i-build.js.
    { file: 'public/how-i-build/mistakes-that-teach/index.html', slug: 'how-i-build', footer: true },
    { file: 'public/how-i-build/digital-citizenship-lessons/index.html', slug: 'how-i-build', footer: true },
    { file: 'public/how-i-build/teaching-ser-vs-estar/index.html', slug: 'how-i-build', footer: true },
    // The dashboard: served at / (a rewrite in firebase.json); /dashboard/ redirects there. It draws
    // its own bar (showcase.js), so only the visit-source script is generated into it.
    { file: 'public/dashboard/index.html', slug: 'dashboard', sourceOnly: true },
    // Teacher sign-in: its button is the one marked as here.
    { file: 'public/mission-control/index.html', slug: 'mission-control', tab: 'signin', footer: true },
    { file: 'public/jsh/digital-decisions-lab/index.html', slug: 'lab-hub', activity: true, footer: true },
    { file: 'public/jsh/real-world-ready-lab/index.html', slug: 'lab-hub', activity: true, footer: true },
    { file: 'public/jsh/room-to-think-lab/index.html', slug: 'lab-hub', activity: true, footer: true },
    { file: 'public/jsh/ai-decisions-lab/index.html', slug: 'lab-hub', activity: true, footer: true },
    // Skills Labs (AA-166): the footer shows on the levels screen only.
    { file: 'public/jsh/skills-labs/start-it-plan-it-finish-it/index.html', slug: 'activity', activity: true, footer: true },
    { file: 'public/jsh/skills-labs/make-the-call/index.html', slug: 'activity', activity: true, footer: true },
    // Activities: same bar, always on screen, hidden only in Present mode. Each keeps its own
    // row underneath for what belongs to the activity (its name, Present, Comms,
    // progress, the jump-to menu).
    // The Snowball v2.1 (AA-291), Reasons for the Seasons v2.0 (AA-292) and Wolves & Deer v2.0 (AA-293): on the shared row 2.
    { file: 'public/simulations/snowball/index.html', slug: 'activity', activity: true, row: { name: 'The Snowball', step: 'Part', present: true, accent: '#24525E' } },
    { file: 'public/simulations/seasons/index.html', slug: 'activity', activity: true, row: { name: 'Reasons for the Seasons', step: 'Part', present: true, accent: '#24525E' } },
    { file: 'public/simulations/wolves-and-deer/index.html', slug: 'activity', activity: true, row: { name: 'Wolves & Deer', step: 'Part', present: true, accent: '#24525E' } },
    ...ACTIVITY_PAGES.map(file => ({ file, slug: 'activity', activity: true })),
];

const urlOf = (file) => `/${file.replace(/^public\//, '').replace(/index\.html$/, '')}`;

// The tab a page belongs to: where the dashboard shows it. A module's registry row decides, so a new
// lesson needs nothing here; `tab` on the page wins.
const BY_TYPE = { lab: 'labs', challenge: 'labs', game: 'games', sim: 'sims', story: 'espanol', video: 'videos' };
function tabOf(page) {
    if (page.tab) return page.tab;
    const url = page.file ? urlOf(page.file) : '';
    const m = REGISTRY.find((x) => x.url === url);
    if (m) return m.pack === 'espanol' ? 'espanol' : m.shelf === 'skills-labs' || m.shelf === 'schoolhouse' ? 'labs' : m.shelf === 'your-move' ? 'games' : BY_TYPE[m.type];
    return { 'lab-hub': 'labs', labs: 'labs', games: 'games', simulations: 'sims', espanol: 'espanol', 'espanol-story': 'espanol', video: 'videos' }[page.slug] || '';
}

const BEGIN = '<!-- BEGIN GENERATED NAV -->';
const END = '<!-- END GENERATED NAV -->';

const PREAMBLE =
    `${BEGIN}\n` +
    `<!-- Generated from nav/nav.js and nav/app-bar.js by \`npm run build:nav\`. Do NOT hand-edit: the\n` +
    `     next build overwrites it, and \`npm run check:nav\` fails CI when it drifts. -->\n`;

// Builds the full generated region for one page.
function renderNav(page) {
    return `${PREAMBLE}${page.sourceOnly ? SRC_SCRIPT : renderBar(tabOf(page), SRC_SCRIPT, !!page.activity)}\n${END}`;
}

// Pages with `footer: true` also get the slim footer (nav/footer.js), written by the
// same `npm run build:nav` and checked by the same `npm run check:nav`.
const { FOOTER_BEGIN, FOOTER_END, renderFooter } = require('./footer.js');

module.exports = { PAGES, tabOf, urlOf, BEGIN, END, renderNav, FOOTER_BEGIN, FOOTER_END, renderFooter };
