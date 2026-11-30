#!/usr/bin/env node
'use strict';

// Builds the How I build hub and its articles from ONE data file, content/articles.json:
//
//   public/how-i-build/index.html            the hub (topics, cards, chips)
//   public/how-i-build/<slug>/index.html     one page per article (flat URLs: topics are a
//                                            field, never part of a URL)
//   public/how-i-build/feed.xml              RSS, titled with each article's H1
//   public/sitemap.xml                       the site's public pages plus every article
//   public/data/how-i-build-articles.json    the article list Insider > Blog and the rollup read
//   public/how-i-build/<slug>/share.png      1200x630 share image (only with --share, which
//                                            needs Playwright; see below)
//
// The pages match the approved mockups in docs/mockups/ (AA-41). The generated site nav is
// rendered here with nav/nav.js, the same code `npm run build:nav` uses, and every page is
// listed in nav/nav.js PAGES, so `npm run check:nav` covers them too.
//
// Usage:
//   node scripts/build-how-i-build.js            write the pages, feed and sitemap
//   node scripts/build-how-i-build.js --check    compare without writing (CI); also fails when
//                                                a share image is missing or out of date
//   node scripts/build-how-i-build.js --share    also render the share images (Playwright)
//   node scripts/build-how-i-build.js --print-hub  print the hub to stdout, write nothing (tests)
//
// Content rules enforced here (AA-41 "now and later"): slugs are lowercase-hyphen and never
// change after launch (launchedSlugs), titles fit, <title> stays <= 60 characters with the
// brand only when it fits, no link to an outside site in the body text (sources go in the
// Sources list at the end), research is never "proven", no counts or dates on the hub.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { renderNav } = require('../nav/nav.js');
const STYLES = require('./how-i-build/styles.js');

const ROOT = path.resolve(__dirname, '..');
// HOW_I_BUILD_DATA points the build at another data file (tests use it with --print-hub).
const DATA_FILE = process.env.HOW_I_BUILD_DATA || path.join(ROOT, 'content/articles.json');
const SITE = 'https://allgoodacademy.com';
const BRAND = ' | Allgood Academy';
const OUT = 'public/how-i-build';
const check = process.argv.includes('--check');
const share = process.argv.includes('--share');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Plain-text fields keep their apostrophes readable in the source (the mockups write them
// raw), so only the characters that matter in element content are escaped.
const txt = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const stripTags = (html) => String(html).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

// ---------------------------------------------------------------------------------------
// Data + validation
// ---------------------------------------------------------------------------------------
const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const problems = [];
const fail = (m) => problems.push(m);

const topics = data.topics || [];
const articles = data.articles || [];
const topicById = Object.fromEntries(topics.map((t) => [t.id, t]));
const bySlug = Object.fromEntries(articles.map((a) => [a.slug, a]));

for (const t of topics) {
    for (const k of ['id', 'name', 'icon', 'intro']) if (!t[k]) fail(`topic ${t.id || '?'}: missing ${k}`);
    if (t.icon && !fs.existsSync(path.join(ROOT, 'public/assets/icons', `${t.icon}.svg`))) fail(`topic ${t.id}: no icon ${t.icon}.svg`);
}
const seen = new Set();
for (const a of articles) {
    const where = `article ${a.slug || '?'}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug || '')) fail(`${where}: slug must be lowercase words joined by hyphens`);
    if (seen.has(a.slug)) fail(`${where}: duplicate slug`);
    // The slug is also the utm_campaign on Try it in class, and campaign tokens stop at 40.
    if ((a.slug || '').length > 40) fail(`${where}: slug is over 40 characters (it doubles as the utm_campaign)`);
    seen.add(a.slug);
    for (const k of ['title', 'dek', 'topic', 'readMinutes', 'excerpt', 'body', 'tryIt']) if (a[k] === undefined || a[k] === '') fail(`${where}: missing ${k}`);
    if (a.topic && !topicById[a.topic]) fail(`${where}: unknown topic "${a.topic}"`);
    if (!Number.isInteger(a.readMinutes)) fail(`${where}: readMinutes must be a whole number`);
    if (pageTitle(a).length > 60) fail(`${where}: <title> "${pageTitle(a)}" is over 60 characters; shorten seoTitle`);
    for (const r of a.related || []) if (!bySlug[r.slug]) fail(`${where}: related article "${r.slug}" does not exist`);
    if (a.tryIt) for (const k of ['title', 'meta', 'cta', 'url']) if (!a.tryIt[k]) fail(`${where}: tryIt.${k} missing`);
    const bodyText = JSON.stringify(a.body || []);
    // Sources are listed at the end, never linked inline. Links to other articles are fine.
    const outside = [...bodyText.matchAll(/href=\\"([^"\\]+)\\"/g)].map((m) => m[1]).filter((h) => !h.startsWith('/how-i-build/'));
    if (outside.length) fail(`${where}: the body links to ${outside.join(', ')}. Put sources in "sources" at the end instead.`);
    if (/\bprov(en|es|e)\b/i.test(bodyText + JSON.stringify(a.standards || {}))) fail(`${where}: research is "informed by" or "draws on", never "proven"`);
    for (const img of [...(a.art ? a.art.imgs : []), ...((a.tryIt && a.tryIt.art) ? a.tryIt.art.imgs : [])]) {
        if (!fs.existsSync(path.join(ROOT, 'public', img))) fail(`${where}: image ${img} does not exist`);
    }
}
// Slugs never change after launch: a launched slug must still be here.
for (const s of data.launchedSlugs || []) if (!bySlug[s]) fail(`launched slug "${s}" is gone. Slugs never change after launch; restore the article or keep its slug.`);
for (const a of articles) if (!(data.launchedSlugs || []).includes(a.slug)) fail(`article ${a.slug}: add its slug to launchedSlugs in content/articles.json once it goes live`);

function pageTitle(a) {
    const base = a.seoTitle || a.title;
    return (base + BRAND).length <= 60 ? base + BRAND : base;
}
function label(a) {
    const t = topicById[a.topic];
    return a.labPack ? `${t.name} · ${a.labPack}` : t.name;
}
// Pillars link down to their related articles; a related article links back up to its pillar.
function relatedOf(a) {
    const out = (a.related || []).map((r) => ({ a: bySlug[r.slug], blurb: r.blurb || bySlug[r.slug].dek }));
    for (const p of articles) {
        if (p.pillar && p !== a && (p.related || []).some((r) => r.slug === a.slug) && !out.some((x) => x.a === p)) out.push({ a: p, blurb: p.dek });
    }
    return out;
}
const tryHref = (a) => `${a.tryIt.url}${a.tryIt.url.includes('?') ? '&' : '?'}src=blog&utm_campaign=${a.slug}`;

// ---------------------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------------------
const GTAG = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-P6DZJ685W6"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-P6DZJ685W6');
</script>`;

const CONTACT = `<p class="contact">Questions or ideas? Email me at <a href="mailto:learning@allgoodacademy.com">learning@allgoodacademy.com</a>, or <a href="https://www.linkedin.com/in/william-allgood-ms-81575196/">connect with me on LinkedIn</a>.</p>`;

// Today's shared site footer, as on /how-i-build/ before AA-41 (now /how-i-build/ai/).
const FOOTER = `<footer>
  <div class="wrap">
    <div class="foot">
      <div>
        <a class="brand" href="/">Allgood<em>Academy</em></a>
        <p>Life skills, taught properly. Free for learners, forever.</p>
        <div class="social">
          <a href="https://www.linkedin.com/company/the-allgood-academy" aria-label="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM3 21h4V9H3v12zM10 21h4v-6.5c0-1.7 2-1.9 2 0V21h4v-7.8c0-4.6-4.8-4.4-6-2.2V9h-4v12z"/></svg></a>
          <a href="https://www.facebook.com/TheAllgoodAcademy" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12a10 10 0 10-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0022 12z"/></svg></a>
          <a href="https://www.instagram.com/allgoodacademy/" aria-label="Allgood Academy on Instagram"><svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:var(--teal-deep);stroke-width:2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" style="fill:var(--teal-deep)"/></svg></a>
          <a href="https://www.youtube.com/@allgoodacademy" aria-label="Allgood Academy on YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2 31 31 0 000 12a31 31 0 00.5 5.8 3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1A31 31 0 0024 12a31 31 0 00-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg></a>
        </div>
      </div>
      <div>
        <h4>Product</h4>
        <a href="/for-teachers/">For teachers</a>
        <a href="/help/">Help Center</a>
        <a href="/jsh/digital-decisions-lab/">Digital Decisions</a>
        <a href="/jsh/real-world-ready-lab/">Real World Ready</a>
        <a href="/jsh/room-to-think-lab/">Room to Think</a>
        <a href="/espanol/">Español</a>
        <a href="https://www.teacherspayteachers.com/store/the-allgood-academy">Teachers Pay Teachers</a>
      </div>
      <div>
        <h4>Company</h4>
        <a href="/about/">About us</a>
        <a href="/how-i-build/">How I build it (and use AI)</a>
        <a href="/about/#contact">Contact</a>
        <a href="mailto:learning@allgoodacademy.com">learning@allgoodacademy.com</a>
        <a href="https://www.linkedin.com/in/william-allgood-ms-81575196/">Founder on LinkedIn</a>
      </div>
    </div>
    <div class="legal">
      <span>© 2026 Allgood Academy</span>
      <span><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></span>
    </div>
  </div>
</footer>`;

function head({ title, description, canonical, css, extra = '' }) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<!-- Generated from content/articles.json by \`npm run build:how-i-build\`. Do NOT hand-edit:
     the next build overwrites it, and \`npm run check:how-i-build\` fails CI when it drifts. -->
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="alternate" type="application/rss+xml" title="How I build · Allgood Academy" href="/how-i-build/feed.xml">
${extra}${GTAG}
<link rel="stylesheet" href="/assets/css/design-tokens.css">
<script src="/js/reduced-motion.js"></script>
<link rel="stylesheet" href="/assets/css/fonts.css">
<style>
${css}</style>
</head>`;
}

// Lead-card thumbnail and Try-it art: reused repo art only, always decorative (alt="").
function artBlock(art) {
    return `<div class="art ${art.kind}" style="background:${art.bg}">${art.imgs.map((src) => `<img src="${src}" alt="">`).join('')}</div>`;
}
function tryArt(art) {
    if (art.kind === 'cast') return `<div class="cast" style="background:${art.bg}">${art.imgs.map((src) => `<img src="${src}" alt="">`).join('')}</div>`;
    if (art.kind === 'contain') return `<img src="${art.imgs[0]}" alt="" style="object-fit:contain;background:${art.bg}">`;
    return `<img src="${art.imgs[0]}" alt="">`;
}

// ---------------------------------------------------------------------------------------
// The hub
// ---------------------------------------------------------------------------------------
const HUB_TITLE = 'How I build Allgood Academy · Notes from the workbench';
const HUB_DESC = 'Notes behind Allgood Academy from founder William Allgood: why each lesson, story and simulation works the way it does, and how AI fits in.';

function renderHub() {
    // Topics in the data file's order; a topic with no published article is hidden.
    const live = topics.filter((t) => articles.some((a) => a.topic === t.id));
    const chips = [{ id: 'all', name: 'All' }, ...live].map((t) =>
        `<button class="chip" type="button" data-f="${t.id}" aria-pressed="${t.id === 'all'}">${txt(t.name)}</button>`).join('');
    const sections = live.map((t) => {
        const posts = articles.filter((a) => a.topic === t.id);
        const cards = posts.map((a, i) => {
            const lead = i === 0;
            return `<article class="card${lead ? ' lead' : ''}">${lead && a.art ? artBlock(a.art) : ''}<span class="label">${txt(label(a))}</span>` +
                `<h3><a href="/how-i-build/${a.slug}/">${txt(a.title)}</a></h3><p class="dek">${txt(a.dek)}</p>` +
                (lead && a.excerpt ? `<p class="excerpt">${txt(a.excerpt)}</p>` : '') +
                `<span class="go" aria-hidden="true">Read · ${a.readMinutes} min</span></article>`;
        }).join('');
        return `    <section aria-labelledby="h-${t.id}" data-topic="${t.id}"><div class="topic-head"><h2 id="h-${t.id}"><img src="/assets/icons/${t.icon}.svg" alt="">${txt(t.name)}</h2><p>${txt(t.intro)}</p></div><div class="grid${posts.length === 1 ? ' solo' : ''}">${cards}</div></section>`;
    }).join('\n');

    return `${head({ title: HUB_TITLE, description: HUB_DESC, canonical: `${SITE}/how-i-build/`, css: STYLES.HUB,
        extra: `<meta property="og:type" content="website">\n<meta property="og:title" content="${esc(HUB_TITLE)}">\n<meta property="og:description" content="${esc(HUB_DESC)}">\n<meta property="og:url" content="${SITE}/how-i-build/">\n` })}
<body>

<!-- BEGIN GENERATED NAV -->
<!-- END GENERATED NAV -->

<header class="wrap intro">
  <div>
    <p class="kicker">How I build</p>
    <h1>Notes from the workbench.</h1>
    <p class="lede">I was a classroom teacher. Now I design learning for a living, and I build Allgood Academy on nights and weekends. These are the notes behind it: why each lesson, story and simulation works the way it does.</p>
  </div>
  <div class="byline">
    <img src="/assets/founder/william-portrait.jpg" alt="William Allgood" width="64" height="64">
    <div><b>William Allgood</b><span>Founder, former classroom teacher</span></div>
  </div>
</header>

<section class="wrap" aria-label="Start here">
  <article class="pinned">
    <div>
      <p class="tag">Start here</p>
      <h2><a href="/how-i-build/ai/">How I build Allgood Academy, and how I use AI</a></h2>
      <p>One founder, a full-stack team. What AI helps with, what it never does, and why nothing reaches a student until I've checked it.</p>
      <span class="read" aria-hidden="true">Read the full page →</span>
    </div>
    <ul class="never">
      <li>What AI never does here</li>
      <li>Chat with your students</li>
      <li>Touch student information</li>
      <li>Grade anyone</li>
      <li>Make fake people or copy voices</li>
      <li>Ship anything I haven't checked</li>
    </ul>
  </article>
</section>

<div class="chips-band" role="region" aria-label="Topics">
  <div class="wrap"><div class="chips" role="group" aria-label="Filter articles by topic" id="chips">${chips}</div></div>
</div>

<main class="wrap">
  <div class="topics" id="topics">
${sections}
  </div>
  <section class="try">
    <div>
      <h2>Read enough? Try one in class.</h2>
      <p>Every Lab fits one class period. No student logins, no prep.</p>
    </div>
    <a class="btn-outline" href="/jsh/digital-decisions-lab/">Browse the Labs</a>
  </section>
  ${CONTACT}
</main>

${FOOTER}

<script>
// Topic chips: show one topic, or all. The cards are already in the page (built from
// content/articles.json), so this only hides and shows sections.
(function(){
  var chips=document.getElementById('chips'),secs=document.querySelectorAll('#topics > section');
  chips.addEventListener('click',function(e){
    var b=e.target.closest('.chip');if(!b)return;var f=b.getAttribute('data-f');
    chips.querySelectorAll('.chip').forEach(function(c){c.setAttribute('aria-pressed',String(c===b));});
    secs.forEach(function(s){s.hidden=!(f==='all'||s.getAttribute('data-topic')===f);});
  });
  // Keep the chips just under the sticky nav, whatever height the nav wraps to.
  var shell=document.querySelector('.nav-shell'),band=document.querySelector('.chips-band');
  function place(){if(shell&&band)band.style.top=Math.round(shell.getBoundingClientRect().height)+'px';}
  place();window.addEventListener('resize',place);
})();
</script>
<script type="module" src="/js/pageview-hub.js"></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------------------
// One article
// ---------------------------------------------------------------------------------------
function block(b) {
    switch (b.type) {
        case 'p': return `      <p>${b.html}</p>`;
        case 'h2': return `\n      <h2>${txt(b.text)}</h2>`;
        case 'ul': return `      <ul>\n${b.items.map((i) => `        <li>${i}</li>`).join('\n')}\n      </ul>`;
        case 'aside': return `      <p class="aside">${b.html}</p>`;
        case 'chart': return `      <figure class="chart">
        <table${b.lang ? ` lang="${b.lang}"` : ''}>
          <thead><tr><td></td>${b.columns.map((c) => `<th scope="col">${txt(c)}</th>`).join('')}</tr></thead>
          <tbody>
${b.rows.map((r) => `            <tr>${r.map((c) => `<td>${txt(c)}</td>`).join('')}</tr>`).join('\n')}
          </tbody>
        </table>
        <figcaption>${txt(b.caption)}</figcaption>
      </figure>`;
        case 'pair': return `      <div class="pair" role="group" aria-label="${esc(b.label)}">
        <div class="ok"><span class="tag">${txt(b.ok.tag)}</span><div class="es" lang="${b.lang}">${txt(b.ok.es)}</div><div class="en">${txt(b.ok.en)}</div></div>
        <div class="oops"><span class="tag">${txt(b.oops.tag)}</span><div class="es" lang="${b.lang}">${txt(b.oops.es)}</div><div class="en">${txt(b.oops.en)}</div></div>
      </div>`;
        case 'photo': return `      <figure class="photo">
        <img src="${b.src}" alt="${esc(b.alt)}" width="${b.width}" height="${b.height}" loading="lazy">
        <figcaption>${txt(b.caption)}</figcaption>
      </figure>`;
        case 'labCase': return `      <figure class="lab" aria-label="${esc(b.label)}">
        <div class="lab-top"><span class="lab-case">${txt(b.caseTitle)}</span><span class="lab-sub">${txt(b.caseSub)}</span></div>
        <div class="lab-body">
          <div class="phone">
            <div class="phone-bar"><b>${txt(b.from)}</b><span>${txt(b.time)}</span></div>
            <div class="msg-in">${txt(b.incoming)}</div>
            <div class="compose"><span class="ctext">${txt(b.draft)}</span><span class="csend" aria-hidden="true">Send</span></div>
            <p class="phone-note">${txt(b.phoneNote)}</p>
          </div>
          <div class="lab-side">
            <p class="q">${txt(b.question)}</p>
${b.options.map((o) => `            <div class="opt"><b>${txt(o.title)}</b><span>${txt(o.sub)}</span></div>`).join('\n')}
          </div>
        </div>
        <div class="lab-jodi">
${b.jodi.map((j) => `          <div class="jodi"><img src="${b.jodiImg}" alt=""><p><b>${txt(j.lead)}</b>${txt(j.line)}</p></div>`).join('\n')}
        </div>
        <figcaption>${txt(b.caption)}</figcaption>
      </figure>`;
        case 'labCards': return `      <div class="labs">
${b.cards.map((c) => `        <div class="labc"><h3>${txt(c.title)}</h3><span class="b">${txt(c.badge)}</span><p>${txt(c.text)}</p></div>`).join('\n')}
      </div>`;
        case 'challenge': return `      <div class="chal"><b>${txt(b.title)}</b><br>${txt(b.text)}</div>`;
        case 'pull': return `      <div class="pull">${txt(b.quote)}<span>${txt(b.note)}</span></div>`;
        default: throw new Error(`unknown body block type "${b.type}"`);
    }
}

function standardsBox(s) {
    const framework = s.guideUrl ? s.framework.replace('{guideUrl}', s.guideUrl) : s.framework;
    const inner = s.form === 'table'
        ? `        <table class="stdt">
          <thead><tr>${s.columns.map((c) => `<th scope="col">${txt(c)}</th>`).join('')}</tr></thead>
          <tbody>
${s.rows.map((r) => `            <tr>${r.map((c) => `<td>${txt(c)}</td>`).join('')}</tr>`).join('\n')}
          </tbody>
        </table>`
        : `        <dl>
${s.rows.map((r) => `          <div class="row"><dt>${txt(r.name)}<span>${txt(r.group)}</span></dt><dd>${txt(r.text)}</dd></div>`).join('\n')}
        </dl>`;
    return `      <section class="std" aria-labelledby="std-h">
        <h2 id="std-h">${txt(s.heading || 'Standards this maps to')}</h2>
        <p class="sub">${framework}</p>
${inner}${s.footnote ? `\n        <p class="foot-note">${txt(s.footnote)}</p>` : ''}
      </section>`;
}

function renderArticle(a) {
    const t = topicById[a.topic];
    const url = `${SITE}/how-i-build/${a.slug}/`;
    const shareUrl = `${SITE}/how-i-build/${a.slug}/share.png`;
    const ld = {
        '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.dek,
        author: { '@type': 'Person', name: 'William Allgood', url: `${SITE}/how-i-build/` },
        publisher: { '@type': 'Organization', name: 'Allgood Academy', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: `${SITE}/assets/brand/allgood-academy-logo-A-oneline.svg` } },
        image: shareUrl, mainEntityOfPage: url, inLanguage: 'en',
    };
    const extra = [
        `<meta property="og:type" content="article">`,
        `<meta property="og:title" content="${esc(a.title)}">`,
        `<meta property="og:description" content="${esc(a.dek)}">`,
        `<meta property="og:url" content="${url}">`,
        `<meta property="og:image" content="${shareUrl}">`,
        `<meta property="og:image:width" content="1200">`,
        `<meta property="og:image:height" content="630">`,
        `<meta property="og:image:alt" content="${esc(a.title)}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
    ].join('\n') + '\n';
    const body = (a.body || []).map(block).join('\n');
    const std = a.standards ? '\n' + standardsBox(a.standards) : '';
    const refs = (a.sources || []).length ? `\n      <p class="refs-h">Sources</p>
      <ul class="refs" aria-label="Sources">
${a.sources.map((s) => `        <li>${s}</li>`).join('\n')}
      </ul>` : '';
    const rel = relatedOf(a);
    const related = rel.length ? `\n      <div class="related">
        <p class="k">Related</p>
${rel.map(({ a: r, blurb }) => `        <a class="rcard" href="/how-i-build/${r.slug}/"><span class="label">${txt(label(r))}</span><h3>${txt(r.title)}</h3><p>${txt(blurb)}</p></a>`).join('\n')}
      </div>` : '';

    return `${head({ title: pageTitle(a), description: a.dek, canonical: url, css: STYLES.ARTICLE, extra })}
<body data-article="${a.slug}">

<!-- BEGIN GENERATED NAV -->
<!-- END GENERATED NAV -->

<main class="wrap">
  <div class="col">
    <a class="back" href="/how-i-build/">← How I build</a>
    <header class="head">
      <div class="meta"><img src="/assets/icons/${t.icon}.svg" alt=""><span class="label">${txt(label(a))}</span><span class="time">${a.readMinutes} min read</span></div>
      <h1>${txt(a.title)}</h1>
      <p class="dek">${txt(a.dek)}</p>
      <div class="byline">
        <img src="/assets/founder/william-portrait.jpg" alt="" width="44" height="44">
        <div><b>William Allgood</b><span>${txt(a.bylineRole || 'Founder, former classroom teacher')}</span></div>
      </div>
    </header>

    <article class="body">
${body}${std}${refs}
    </article>

    <section class="end" id="end" aria-label="After the article">
      <div class="vote" id="vote">
        <h2 id="vote-h">Was this useful?</h2>
        <button class="vbtn" type="button" data-v="up" aria-pressed="false" aria-label="Yes, useful">👍</button>
        <button class="vbtn" type="button" data-v="down" aria-pressed="false" aria-label="Not useful">👎</button>
        <div class="reasons" id="reasons" role="group" aria-label="What missed? Optional">
          <p>What missed? Optional.</p>
          <button class="vbtn" type="button" data-r="too_long" aria-pressed="false">Too long</button>
          <button class="vbtn" type="button" data-r="not_what_i_needed" aria-pressed="false">Not what I needed</button>
          <button class="vbtn" type="button" data-r="already_knew" aria-pressed="false">Already knew it</button>
        </div>
        <p class="thanks" id="thanks" role="status">Thanks. That helps me decide what to write next.</p>
      </div>
      ${CONTACT}${related}
      <div class="try">
        ${tryArt(a.tryIt.art || a.art)}
        <div><p class="k">Try it in class</p><h2>${txt(a.tryIt.title)}</h2><p>${txt(a.tryIt.meta)}</p></div>
        <a class="btn-light" href="${esc(tryHref(a))}" data-try="${a.slug}">${txt(a.tryIt.cta)}</a>
      </div>
    </section>
  </div>
</main>

${FOOTER}

<script type="module" src="/js/article.js"></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------------------
// Feed and sitemap
// ---------------------------------------------------------------------------------------
function renderFeed() {
    const x = (s) => esc(s);
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>How I build · Allgood Academy</title>
<link>${SITE}/how-i-build/</link>
<atom:link href="${SITE}/how-i-build/feed.xml" rel="self" type="application/rss+xml"/>
<description>${x(HUB_DESC)}</description>
<language>en-us</language>
${articles.map((a) => `<item>
<title>${x(a.title)}</title>
<link>${SITE}/how-i-build/${a.slug}/</link>
<guid isPermaLink="true">${SITE}/how-i-build/${a.slug}/</guid>
<description>${x(a.dek)}</description>
<author>learning@allgoodacademy.com (William Allgood)</author>
<category>${x(topicById[a.topic].name)}</category>
</item>`).join('\n')}
</channel>
</rss>
`;
}

// The public pages a search engine should know about: every page carrying the site nav,
// minus sign-in and app screens, plus the How I build hub, the AI page and every article.
function renderSitemap() {
    const { PAGES } = require('../nav/nav.js');
    const skip = new Set(['dashboard', 'mission-control', 'pattern-lab']);
    const urls = [];
    for (const p of PAGES) {
        if (skip.has(p.slug)) continue;
        let u = '/' + p.file.replace(/^public\//, '').replace(/index\.html$/, '');
        if (u.includes('/how-i-build/')) continue;
        urls.push(u);
    }
    urls.push('/how-i-build/', '/how-i-build/ai/', ...articles.map((a) => `/how-i-build/${a.slug}/`));
    const uniq = [...new Set(urls)];
    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by \`npm run build:how-i-build\` from nav/nav.js PAGES and content/articles.json. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniq.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`;
}

// The article list Insider > Blog and the rollup (functions/rollups.js, via
// scripts/sync-functions-shared.js) read: hub order (topic order, then data order). Titles
// and slugs only; it holds no figures.
function renderCatalog() {
    const list = [];
    for (const t of topics) for (const a of articles.filter((x) => x.topic === t.id)) list.push({ slug: a.slug, title: a.title, topic: t.id, label: label(a) });
    return JSON.stringify({ _generated: 'by scripts/build-how-i-build.js from content/articles.json; do not edit', articles: list }, null, 2) + '\n';
}

// ---------------------------------------------------------------------------------------
// Share images: one 1200x630 template (topic icon, H1, "William Allgood · Allgood Academy",
// the A one-line logo), from the brand tokens. Rendered with Playwright, so it only runs
// with --share; the inputs' hash is kept in content/share-images.json and --check fails
// when an article's image is missing or was made from different inputs.
// ---------------------------------------------------------------------------------------
const SHARE_MANIFEST = path.join(ROOT, 'content/share-images.json');
const SHARE_TEMPLATE_VERSION = 1;
function shareHtml(a) {
    const t = topicById[a.topic];
    return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/css/design-tokens.css"><link rel="stylesheet" href="/assets/css/fonts.css">
<style>
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{background:var(--color-canvas);font-family:var(--font-ui);color:var(--color-ink)}
.card{position:absolute;inset:40px;background:var(--color-surface);border-radius:36px;padding:64px 72px 56px;display:flex;flex-direction:column;box-shadow:0 30px 70px -34px rgba(23,39,44,.42)}
.top{display:flex;align-items:center;gap:18px}
.top img{width:76px;height:76px}
.top span{font-size:24px;font-weight:700;color:var(--color-teal-deep);background:var(--color-teal-wash);border-radius:999px;padding:8px 20px}
h1{font-family:var(--font-display);font-weight:700;font-size:64px;line-height:1.1;letter-spacing:-.028em;margin:34px 0 0;max-width:960px;text-wrap:balance}
.foot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;border-top:2px solid var(--color-hairline);padding-top:26px}
.foot b{font-size:26px;color:var(--color-ink-soft);font-weight:700}
.foot img{height:44px}
.bar{position:absolute;left:40px;right:40px;top:40px;height:10px;border-radius:36px 36px 0 0;background:var(--color-teal-deep)}
</style></head><body>
<div class="card"><div class="top"><img src="/assets/icons/${t.icon}.svg" alt=""><span>${txt(label(a))}</span></div>
<h1 id="h">${txt(a.title)}</h1>
<div class="foot"><b>William Allgood · Allgood Academy</b><img src="/assets/brand/allgood-academy-logo-A-oneline.svg" alt=""></div></div>
</body></html>`;
}
function shareHash(a) {
    return crypto.createHash('sha256').update(JSON.stringify([SHARE_TEMPLATE_VERSION, shareHtml(a)])).digest('hex').slice(0, 16);
}
async function renderShareImages() {
    let chromium;
    try { ({ chromium } = require('playwright')); } catch (e) { console.error('build-how-i-build: --share needs Playwright (require("playwright") failed).'); process.exit(1); }
    const http = require('http');
    const tmpl = {};
    const server = http.createServer((req, res) => {
        const u = decodeURIComponent(req.url.split('?')[0]);
        if (u.startsWith('/__share/')) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(tmpl[u.slice(9)]); }
        const f = path.join(ROOT, 'public', u);
        if (!f.startsWith(path.join(ROOT, 'public')) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
        const type = { '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' }[path.extname(f)] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type }); fs.createReadStream(f).pipe(res);
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const manifest = {};
    const tooLong = [];
    for (const a of articles) {
        tmpl[a.slug] = shareHtml(a);
        await page.goto(`http://127.0.0.1:${port}/__share/${a.slug}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const lines = await page.evaluate(() => { const h = document.getElementById('h'); return Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)); });
        if (lines > 3) tooLong.push(`${a.slug}: "${a.title}" wraps to ${lines} lines on the share image (max 3)`);
        const dir = path.join(ROOT, OUT, a.slug);
        fs.mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: path.join(dir, 'share.png'), type: 'png' });
        manifest[a.slug] = { hash: shareHash(a), lines };
        console.log(`build-how-i-build: share image ${a.slug} (${lines} line${lines === 1 ? '' : 's'})`);
    }
    await browser.close();
    server.close();
    fs.writeFileSync(SHARE_MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
    if (tooLong.length) { console.error('build-how-i-build: title does not fit the share image:\n  - ' + tooLong.join('\n  - ')); process.exit(1); }
}

// ---------------------------------------------------------------------------------------
// Write / check
// ---------------------------------------------------------------------------------------
function withNav(html, page) {
    return html.replace('<!-- BEGIN GENERATED NAV -->\n<!-- END GENERATED NAV -->', renderNav(page).trimEnd());
}
function outputs() {
    const files = {};
    files[`${OUT}/index.html`] = withNav(renderHub(), { file: `${OUT}/index.html`, slug: 'how-i-build', skin: 'light' });
    for (const a of articles) files[`${OUT}/${a.slug}/index.html`] = withNav(renderArticle(a), { file: `${OUT}/${a.slug}/index.html`, slug: 'how-i-build', skin: 'light' });
    files[`${OUT}/feed.xml`] = renderFeed();
    files['public/sitemap.xml'] = renderSitemap();
    files['public/data/how-i-build-articles.json'] = renderCatalog();
    return files;
}

async function main() {
    if (problems.length) {
        console.error(`build-how-i-build: ${problems.length} problem(s) in content/articles.json\n`);
        for (const p of problems) console.error(`  - ${p}`);
        process.exit(1);
    }
    if (process.argv.includes('--print-hub')) { process.stdout.write(outputs()[`${OUT}/index.html`]); return; }
    const files = outputs();
    let changed = 0;
    const drift = [];
    for (const [rel, text] of Object.entries(files)) {
        const f = path.join(ROOT, rel);
        const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
        if (cur === text) continue;
        changed++;
        if (check) drift.push(`${rel} is out of date (run \`npm run build:how-i-build\`)`);
        else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); console.log(`build-how-i-build: wrote ${rel}`); }
    }
    if (share) await renderShareImages();
    // Share images: present, and made from these inputs.
    const manifest = fs.existsSync(SHARE_MANIFEST) ? JSON.parse(fs.readFileSync(SHARE_MANIFEST, 'utf8')) : {};
    for (const a of articles) {
        const png = path.join(ROOT, OUT, a.slug, 'share.png');
        if (!fs.existsSync(png)) drift.push(`${OUT}/${a.slug}/share.png is missing (run \`npm run build:how-i-build -- --share\`)`);
        else if (!manifest[a.slug] || manifest[a.slug].hash !== shareHash(a)) drift.push(`${OUT}/${a.slug}/share.png is out of date: its title, label or template changed (run \`npm run build:how-i-build -- --share\`)`);
        else if (manifest[a.slug].lines > 3) drift.push(`${a.slug}: the title wraps to ${manifest[a.slug].lines} lines on the share image (max 3)`);
    }
    if (drift.length) {
        console.error(`build-how-i-build: ${drift.length} problem(s)\n`);
        for (const p of drift) console.error(`  - ${p}`);
        process.exit(1);
    }
    console.log(check ? `build-how-i-build: hub, ${articles.length} article(s), feed, sitemap and share images are up to date` : `build-how-i-build: ${changed ? `updated ${changed} file(s)` : 'everything already up to date'}`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { pageTitle, label, relatedOf, tryHref, articles, topics };
