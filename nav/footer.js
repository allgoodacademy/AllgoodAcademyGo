'use strict';

// ============================================================================
// THE SITE FOOTER: single source of truth for the footer on every site page and hub.
//
// Until AA-42 (2026-12-01) each page hand-wrote its own footer and they had drifted:
// the old homepage, About and For teachers carried a three-column "Product / Company"
// footer, the legal pages a one-line legal row, the games hub a dark logo strip, the
// Español hub a single line of text, and the Help Center, the simulations hub and the
// three Lab Pack hubs none at all. Same failure the nav had (see nav/nav.js), same fix:
// one definition here, generated into the pages by `npm run build:nav`, and
// `npm run check:nav` fails CI when a page's footer no longer matches.
//
// Which pages carry it: every entry in nav/nav.js PAGES with `footer: true` (the site
// pages and every hub). Activity pages (lessons, games, simulations, the Español stories)
// keep what they have, and Pattern Lab keeps its own (it is hidden and one-way).
// The How I build pages are written by scripts/build-how-i-build.js, which renders this
// same footer with renderFooter().
//
// The markup is the approved one in docs/mockups/jsh-labs-v1.1.html. Like the nav, the
// footer ships its own styles, scoped to .site-footer and written in brand tokens, so it
// looks the same whatever the page's own CSS (Tailwind preflight on the Lab Pack hubs,
// the games hub's own `footer` rule, the old .foot/.legal rules some pages still have).
// ============================================================================

// The columns. Each link is [label, href]. Plain text, escaped on output.
const COLUMNS = [
    {
        heading: 'Learn',
        links: [
            // data-labs-label: the mockup's hook for the Labs name, kept so a later rename
            // can find every place the long form of the name appears.
            ["Jodi's Schoolhouse Labs", '/jsh/', 'data-labs-label'],
            ['Digital Decisions', '/jsh/digital-decisions-lab/'],
            ['Real World Ready', '/jsh/real-world-ready-lab/'],
            ['Room to Think', '/jsh/room-to-think-lab/'],
            ['AI Decisions', '/jsh/ai-decisions-lab/'],
            ['Español', '/espanol/'],
            ['Games', '/educational-games/'],
            ['Simulations', '/simulations/'],
        ],
    },
    {
        heading: 'Teach',
        links: [
            ['For teachers', '/for-teachers/'],
            ['For principals and IT', '/for-schools/'],
            ['Help Center', '/help/'],
            ['Teacher sign in', '/mission-control/'],
            ['Teachers Pay Teachers', 'https://www.teacherspayteachers.com/store/the-allgood-academy'],
        ],
    },
    {
        heading: 'Company',
        links: [
            ['About us', '/about/'],
            ['Articles', '/how-i-build/'],
            ['Contact', '/about/#contact'],
            ['learning@allgoodacademy.com', 'mailto:learning@allgoodacademy.com'],
            ['Founder on LinkedIn', 'https://www.linkedin.com/in/william-allgood-ms-81575196/'],
        ],
    },
];

const SOCIAL = `        <div class="social">
          <a href="https://www.linkedin.com/company/the-allgood-academy" aria-label="Allgood Academy on LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM3 21h4V9H3v12zM10 21h4v-6.5c0-1.7 2-1.9 2 0V21h4v-7.8c0-4.6-4.8-4.4-6-2.2V9h-4v12z"/></svg></a>
          <a href="https://www.facebook.com/TheAllgoodAcademy" aria-label="Allgood Academy on Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12a10 10 0 10-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0022 12z"/></svg></a>
          <a href="https://www.instagram.com/allgoodacademy/" aria-label="Allgood Academy on Instagram"><svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:var(--color-teal-deep);stroke-width:2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" style="fill:var(--color-teal-deep)"/></svg></a>
          <a href="https://www.youtube.com/@allgoodacademy" aria-label="Allgood Academy on YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2 31 31 0 000 12a31 31 0 00.5 5.8 3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1A31 31 0 0024 12a31 31 0 00-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg></a>
        </div>`;

// Every property the footer depends on is set here, on .site-footer selectors, so a page's
// own `footer`, `a`, `p`, `h4`, `.foot` or `.legal` rules cannot change it. The values are
// the mockup's (docs/mockups/jsh-labs-v1.1.html): four columns at desktop, two below 900px.
const FOOTER_STYLE = `<style>
footer.site-footer{display:block;background:var(--color-surface);color:var(--color-ink);padding:0 0 44px;margin:0;border:0;font-family:var(--font-ui);font-size:16px;line-height:1.6;text-align:left;letter-spacing:normal}
.site-footer,.site-footer *{box-sizing:border-box;min-width:0}
.site-footer .wrap{max-width:1180px;margin:0 auto;padding:0 24px}
.site-footer .foot{border:0;border-top:1px solid var(--color-hairline);padding:34px 0 0;margin:0;display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:36px;align-items:stretch;justify-content:normal}
.site-footer h4{font-family:var(--font-ui);font-size:11px;line-height:1.6;color:var(--color-ink-soft);margin:0 0 14px;padding:0;font-weight:700;letter-spacing:normal;text-transform:none}
.site-footer p{font-family:var(--font-ui);font-size:12.5px;color:var(--color-ink-soft);margin:0;padding:0;line-height:1.7}
.site-footer .foot a{color:var(--color-ink-soft);text-decoration:none;display:block;font-family:var(--font-ui);font-size:12.5px;font-weight:400;line-height:2;margin:0;padding:0;background:none}
.site-footer .foot a:hover{color:var(--color-teal-deep);text-decoration:underline}
.site-footer .foot a.brand{font-family:var(--font-display);font-size:20px;font-weight:700;line-height:2;color:var(--color-teal-deep);letter-spacing:-.03em;margin-bottom:10px;display:block;text-decoration:none}
.site-footer .foot a.brand em{font-style:normal;color:var(--color-orange)}
.site-footer .social{display:flex;gap:10px;margin-top:14px}
.site-footer .social a{width:32px;height:32px;border-radius:50%;background:var(--color-canvas);display:flex;align-items:center;justify-content:center;line-height:1}
.site-footer .social a:hover{background:var(--color-teal-wash)}
.site-footer .social svg{display:block;width:15px;height:15px;fill:var(--color-teal-deep)}
.site-footer .legal{border-top:1px solid var(--color-hairline);margin:32px 0 0;padding:20px 0 0;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-family:var(--font-ui);font-size:11.5px;line-height:1.6;color:var(--color-ink-soft)}
.site-footer .legal a{display:inline;margin:0 0 0 20px;padding:0;font-size:11.5px;color:var(--color-ink-soft);text-decoration:underline;background:none}
.site-footer .legal a:hover{color:var(--color-teal-deep)}
.site-footer :focus-visible{outline:3px solid var(--color-orange);outline-offset:4px;border-radius:6px}
@media(max-width:900px){.site-footer .foot{grid-template-columns:1fr 1fr;gap:28px}}
</style>`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function renderColumns() {
    return COLUMNS.map((c) => `      <div>
        <h4>${esc(c.heading)}</h4>
${c.links.map(([label, href, attr]) => `        <a href="${esc(href)}"${attr ? ` ${attr}` : ''}>${esc(label)}</a>`).join('\n')}
      </div>`).join('\n');
}

const FOOTER_BEGIN = '<!-- BEGIN GENERATED FOOTER -->';
const FOOTER_END = '<!-- END GENERATED FOOTER -->';

const NOTE = `<!-- Generated from nav/footer.js by \`npm run build:nav\`. Do NOT hand-edit: the next
     build overwrites it, and \`npm run check:nav\` fails CI when it drifts. -->`;

// The full generated region (markers included). A page with the app bar (skin 'app') gets the
// slim footer that goes with it (nav/app-bar.js).
function renderFooter(page) {
    if (page && page.skin === 'app') return `${FOOTER_BEGIN}\n${NOTE}\n${require('./app-bar.js').renderAppFooter()}\n${FOOTER_END}`;
    return `${FOOTER_BEGIN}
${NOTE}
<footer class="site-footer">
  <div class="wrap">
    <div class="foot">
      <div>
        <a class="brand" href="/">Allgood<em>Academy</em></a>
        <p>Life skills, taught properly. Free for learners, forever.</p>
${SOCIAL}
      </div>
${renderColumns()}
    </div>
    <div class="legal">
      <span>© 2026 Allgood Academy</span>
      <span><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></span>
    </div>
  </div>
</footer>
${FOOTER_STYLE}
${FOOTER_END}`;
}

module.exports = { COLUMNS, FOOTER_BEGIN, FOOTER_END, renderFooter };
