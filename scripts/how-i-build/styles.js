'use strict';
// The How I build pages' CSS, taken from the approved mockups in docs/mockups/
// (how-i-build-hub-v1.9.html and the three article-*.html files). The desktop rules are the
// mockups' own, unchanged; the blocks marked RESPONSIVE are added so every page works down
// to 390px. Inlined into each page like every other page on the site (no extra request).

const BASE = `:root{
  --canvas:var(--color-canvas); --surface:var(--color-surface);
  --ink:var(--color-ink); --ink-soft:var(--color-ink-soft); --hairline:var(--color-hairline);
  --teal:var(--color-teal); --teal-deep:var(--color-teal-deep); --teal-wash:var(--color-teal-wash);
  --orange:var(--color-orange); --orange-deep:var(--color-orange-deep);
}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--canvas);color:var(--ink);font-family:var(--font-ui);font-size:16px;line-height:1.6;overflow-x:clip}
h1,h2,h3{font-family:var(--font-display);font-weight:700;margin:0;letter-spacing:-.02em}
a{color:var(--teal-deep)}
:focus-visible{outline:3px solid var(--orange);outline-offset:4px;border-radius:6px}
.wrap{max-width:1180px;margin:0 auto;padding:0 24px}
`;

const FOOTER = `/* Shared site footer (copied from the live pages) */
footer{background:var(--surface);padding:0 0 44px}
.foot{border-top:1px solid var(--hairline);padding-top:34px;display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:36px}
.foot h4{font-family:var(--font-ui);font-size:11px;color:var(--ink-soft);margin:0 0 14px;font-weight:700}
.foot p{font-size:12.5px;color:var(--ink-soft);margin:0;line-height:1.7}
.foot a{color:var(--ink-soft);text-decoration:none;display:block;font-size:12.5px;line-height:2}
.foot a:hover{color:var(--teal-deep);text-decoration:underline}
.foot .brand{font-family:var(--font-display);font-size:20px;font-weight:700;color:var(--teal-deep);letter-spacing:-.03em;margin-bottom:10px;display:block}
.foot .brand em{font-style:normal;color:var(--orange)}
.social{display:flex;gap:10px;margin-top:14px}
.social a{width:32px;height:32px;border-radius:50%;background:var(--canvas);display:flex;align-items:center;justify-content:center}
.social a:hover{background:var(--teal-wash)}
.social svg{width:15px;height:15px;fill:var(--teal-deep)}
.legal{border-top:1px solid var(--hairline);margin-top:32px;padding-top:20px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:11.5px;color:var(--ink-soft)}
.legal a{display:inline;margin-left:20px;font-size:11.5px}
@media(max-width:900px){.foot{grid-template-columns:1fr;gap:28px}}
`;

const HUB = `${BASE}html{-webkit-text-size-adjust:100%;scroll-padding-top:150px}
/* Intro */
.intro{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:48px;align-items:end;padding-top:64px;padding-bottom:32px}
.kicker{margin:0 0 14px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--orange-deep)}
.intro h1{font-size:clamp(38px,4.8vw,60px);line-height:1.06;letter-spacing:-.028em}
.lede{margin:22px 0 0;font-size:18px;line-height:1.65;color:var(--ink-soft);max-width:58ch}
.byline{display:flex;gap:14px;align-items:center;padding-bottom:6px}
.byline img{width:64px;height:64px;border-radius:16px;object-fit:cover;display:block;box-shadow:0 2px 10px -2px rgba(23,39,44,.2)}
.byline b{display:block;font-size:15px}.byline span{display:block;color:var(--ink-soft);font-size:13px}

/* Pinned "Start here" card */
.pinned{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:36px;align-items:center;background:var(--teal-deep);color:#fff;border-radius:24px;padding:36px 40px;transition:box-shadow .15s,transform .15s}
.pinned:hover{box-shadow:0 18px 40px -20px rgba(23,39,44,.5);transform:translateY(-2px)}
.pinned .tag{margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--teal-wash)}
.pinned h2{font-size:clamp(26px,3vw,34px);line-height:1.15;text-wrap:balance}
.pinned h2 a{color:#fff;text-decoration:none}
.pinned h2 a::after,.card h3 a::after{content:"";position:absolute;inset:0;border-radius:inherit}
.pinned h2 a:focus-visible{outline:none}.pinned:focus-within{outline:3px solid #fff;outline-offset:3px}
.pinned p{margin:12px 0 0;font-size:16px;line-height:1.6;color:var(--teal-wash);max-width:58ch}
.pinned .read{display:inline-block;margin-top:16px;font-weight:700;font-size:15px;color:#fff}
.never{margin:0;padding:22px 24px;list-style:none;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:18px;display:grid;gap:9px;font-size:14.5px;color:var(--teal-wash)}
.never li:first-child{font-weight:700;color:#fff;margin-bottom:2px}
.never li:not(:first-child){padding-left:26px;position:relative}
.never li:not(:first-child)::before{content:"✕";position:absolute;left:0;color:#fff;font-weight:700}

/* Sticky topic chips: sit under the sticky site nav */
.chips-band{position:sticky;top:84px;z-index:40;background:var(--canvas);margin-top:32px}
.chips{display:flex;gap:10px;padding:12px 0;border-bottom:1px solid var(--hairline);overflow-x:auto;scrollbar-width:none}
.chip{flex:none;font:700 14px/1 var(--font-ui);min-height:44px;padding:0 20px;border-radius:999px;border:1.5px solid var(--hairline);background:var(--surface);color:var(--ink);cursor:pointer}
.chip:hover{border-color:var(--teal);color:var(--teal-deep)}
.chip[aria-pressed="true"]{background:var(--teal-deep);border-color:var(--teal-deep);color:#fff}

/* Topics and cards */
main.wrap{display:grid;gap:56px;padding-top:44px;padding-bottom:72px}
.topics{display:grid;gap:56px}
.topics > section[hidden]{display:none}
.topic-head{margin-bottom:22px}
.topic-head h2{font-size:30px;line-height:1.2;display:flex;align-items:center;gap:14px}
.topic-head img{width:48px;height:48px;flex:none}
.topic-head p{margin:10px 0 0 62px;color:var(--ink-soft);font-size:16px;line-height:1.6;max-width:66ch}
.grid{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(2,minmax(0,1fr));gap:20px}
.card{position:relative;display:flex;flex-direction:column;gap:10px;background:var(--surface);border-radius:20px;padding:26px;box-shadow:0 1px 3px rgba(23,39,44,.08);transition:box-shadow .15s,transform .15s}
.card:hover{box-shadow:0 14px 30px -18px rgba(23,39,44,.4);transform:translateY(-2px)}
.card:focus-within{outline:3px solid var(--orange);outline-offset:3px}
.label{align-self:flex-start;justify-self:start;font-size:12px;font-weight:700;padding:4px 11px;border-radius:999px;background:var(--teal-wash);color:var(--teal-deep)}
.card h3{font-size:21px;line-height:1.25}
.card h3 a{color:var(--ink);text-decoration:none}.card h3 a:focus-visible{outline:none}
.card .dek{margin:0;color:var(--ink-soft);font-size:14.5px}
.card .excerpt{margin:4px 0 0;padding-top:12px;border-top:1px solid var(--hairline);font-size:15px;color:var(--ink)}
.card .go{margin-top:auto;padding-top:8px;font-size:13px;font-weight:700;color:var(--teal-deep)}
.card.lead{padding:30px}
.art{border-radius:14px;overflow:hidden;aspect-ratio:16/10;display:flex;align-items:flex-end;justify-content:center;gap:0}
.art img{display:block;height:100%;width:auto}
.art.cover img{width:100%;object-fit:cover}
.art.cast img{height:90%;margin:0 -10px}
.card.lead h3{font-size:27px;line-height:1.18}
/* A topic with only one article: the lead card spans the row, thumbnail left, text right */
.grid.solo{grid-template-columns:minmax(0,1fr)}
.grid.solo .card.lead{display:grid;grid-template-columns:200px minmax(0,1fr);column-gap:32px;row-gap:10px;align-content:start;padding:28px 30px}
.grid.solo .card.lead > *{grid-column:2}
.grid.solo .card.lead .art{grid-column:1;grid-row:1/span 6;aspect-ratio:4/3;height:auto;align-self:start}
.grid.solo .card.lead .excerpt{font-size:16px;line-height:1.65;max-width:68ch}

.try{display:flex;flex-wrap:wrap;gap:20px 32px;align-items:center;justify-content:space-between;background:var(--surface);border-radius:24px;padding:36px 40px}
.try h2{font-size:28px;line-height:1.2}
.try p{margin:6px 0 0;color:var(--ink-soft)}
.btn-outline{display:inline-flex;align-items:center;min-height:48px;padding:0 26px;border-radius:999px;border:2px solid var(--teal-deep);color:var(--teal-deep);font-weight:700;text-decoration:none}
.btn-outline:hover{background:var(--teal-deep);color:#fff}
.contact{margin:0;text-align:center;color:var(--ink-soft);font-size:15px}
${FOOTER}
/* RESPONSIVE (not in the mockup, which is desktop only) */
@media(max-width:1080px){
  .grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
  .grid:not(.solo) .card.lead{grid-column:1/-1}
}
@media(max-width:960px){
  .chips-band{top:var(--chips-top,74px)}
}
@media(max-width:820px){
  .intro{grid-template-columns:minmax(0,1fr);gap:24px;padding-top:40px;align-items:start}
  .pinned{grid-template-columns:minmax(0,1fr);gap:24px;padding:28px 24px}
  .grid{grid-template-columns:minmax(0,1fr)}
  .topic-head p{margin-left:0}
  .try{padding:28px 24px}
}
@media(max-width:600px){
  .grid.solo .card.lead{grid-template-columns:minmax(0,1fr);padding:24px}
  .grid.solo .card.lead > *,.grid.solo .card.lead .art{grid-column:1}
  .grid.solo .card.lead .art{grid-row:auto;width:200px;max-width:100%}
  .card,.card.lead{padding:22px}
  .topic-head h2{font-size:26px}
  .topic-head img{width:40px;height:40px}
  main.wrap,.topics{gap:44px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}.card:hover,.pinned:hover{transform:none}}
`;

const ARTICLE = `${BASE}html{-webkit-text-size-adjust:100%}
.col{max-width:720px;margin:0 auto}   /* 720px = about 62ch of the body font: the mockups' "under 70 characters" column */

.back{display:inline-block;margin-top:40px;font-size:14px;font-weight:700;text-decoration:none}
.back:hover{text-decoration:underline}
.head{padding:28px 0 8px}
.meta{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.meta img{width:36px;height:36px}
.label{font-size:12px;font-weight:700;padding:4px 11px;border-radius:999px;background:var(--teal-wash);color:var(--teal-deep)}
.time{font-size:13px;color:var(--ink-soft)}
.head h1{margin-top:18px;font-size:clamp(36px,4.4vw,52px);line-height:1.08;letter-spacing:-.028em;text-wrap:balance}
.dek{margin:16px 0 0;font-size:19px;line-height:1.55;color:var(--ink-soft)}
.byline{display:flex;gap:12px;align-items:center;margin-top:26px;padding-bottom:28px;border-bottom:1px solid var(--hairline)}
.byline img{width:44px;height:44px;border-radius:12px;object-fit:cover;display:block}
.byline b{display:block;font-size:14.5px}.byline span{display:block;font-size:13px;color:var(--ink-soft)}

.body{padding:12px 0 8px;font-size:18px;line-height:1.75}
.body p{margin:20px 0 0}
.body h2{font-size:28px;line-height:1.2;margin:46px 0 0}
.body ul{margin:18px 0 0;padding-left:22px}
.body li{margin:10px 0 0}
.body li b{color:var(--ink)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:28px 0 6px}
.pair > div{background:var(--surface);border-radius:18px;padding:22px 24px;box-shadow:0 1px 3px rgba(23,39,44,.08)}
.pair .es{font:700 26px/1.2 var(--font-display);letter-spacing:-.02em}
.pair .en{margin-top:6px;font-size:15.5px;color:var(--ink-soft);line-height:1.55}
.pair .tag{display:inline-block;margin-bottom:10px;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px}
.pair .ok .tag{background:var(--teal-wash);color:var(--teal-deep)}
.pair .oops .tag{background:#FBE9DF;color:var(--orange-deep)}
.chart{margin:26px 0 6px;display:grid;grid-template-columns:330px minmax(0,1fr);gap:28px;align-items:center}
.chart table{background:var(--surface);border-radius:14px;box-shadow:0 1px 3px rgba(23,39,44,.08);border-collapse:separate;border-spacing:0;font-size:14.5px;line-height:1.3;overflow:hidden}
.chart th{font:700 16px/1.2 var(--font-display);text-align:left;padding:10px 14px 7px;border-bottom:2px solid var(--ink)}
.chart td{padding:5px 14px;border-bottom:1px solid var(--hairline)}
.chart thead td{border-bottom:2px solid var(--ink)}
.chart td:first-child{color:var(--ink-soft);font-size:13px}
.chart tr:last-child td{border-bottom:0;padding-bottom:9px}
.chart figcaption{margin:0!important;font-size:15.5px!important;line-height:1.6!important}
.chart figcaption,.photo figcaption{margin-top:12px;font-size:14px;color:var(--ink-soft);line-height:1.5}
.photo{margin:30px 0 4px}
.photo img{display:block;width:100%;height:auto;border-radius:16px}
.aside{margin:30px 0 0;padding:18px 22px;border-left:3px solid var(--teal);background:var(--surface);border-radius:0 14px 14px 0;font-size:16px;line-height:1.65;color:var(--ink-soft)}
.aside b{color:var(--ink)}

.std{margin:40px 0 0;background:var(--surface);border-radius:20px;padding:26px 28px;box-shadow:0 1px 3px rgba(23,39,44,.08)}
.std h2{font-size:22px;margin:0}
.std .sub{margin:6px 0 0;font-size:14.5px;color:var(--ink-soft);line-height:1.55}
.std dl{margin:18px 0 0;display:grid;gap:0}
.std .row{display:grid;grid-template-columns:200px minmax(0,1fr);gap:20px;padding:14px 0;border-top:1px solid var(--hairline)}
.std dt{font-weight:700;font-size:15px;line-height:1.45}
.std dt span{display:block;font-weight:400;font-size:12.5px;color:var(--ink-soft);margin-top:3px}
.std dd{margin:0;font-size:15px;line-height:1.6;color:var(--ink)}
.stdt{width:100%;border-collapse:collapse;margin-top:16px;font-size:14.5px;line-height:1.45}
.stdt th{text-align:left;font-size:12px;font-weight:700;color:var(--ink-soft);padding:0 10px 8px 0;border-bottom:2px solid var(--ink)}
.stdt td{padding:11px 10px 11px 0;border-bottom:1px solid var(--hairline);vertical-align:top}
.stdt td:first-child{font-weight:700}
.std .foot-note{margin:14px 0 0;font-size:14px;color:var(--ink-soft);line-height:1.55}

/* Social Intelligence Case 6, as students see it */
.lab{margin:28px 0 6px;background:var(--color-cream);border:1px solid var(--color-cream-border);border-radius:20px;overflow:hidden}
.lab-top{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;padding:14px 22px;background:var(--surface);border-bottom:1px solid var(--color-cream-border)}
.lab-case{font:700 17px/1.3 var(--font-display)}
.lab-sub{font-size:13.5px;color:var(--ink-soft)}
.lab-body{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:20px;padding:20px 22px 6px;align-items:start}
.phone{background:#fff;border-radius:18px;padding:14px;box-shadow:0 6px 18px -10px rgba(23,39,44,.35)}
.phone-bar{display:flex;justify-content:space-between;font-size:13px;color:var(--ink-soft);padding:0 4px 10px;border-bottom:1px solid var(--hairline);margin-bottom:12px}
.phone-bar b{color:var(--ink)}
.msg-in{display:inline-block;background:var(--canvas);border-radius:16px 16px 16px 4px;padding:9px 13px;font-size:15px;line-height:1.45;max-width:92%}
.compose{display:flex;gap:8px;align-items:flex-end;margin-top:16px;border:1.5px solid var(--teal);border-radius:16px;padding:8px 8px 8px 12px}
.ctext{flex:1;font-size:14.5px;line-height:1.45}
.csend{flex:none;background:var(--teal-deep);color:#fff;font-size:13px;font-weight:700;border-radius:999px;padding:7px 13px}
.phone-note{margin:8px 2px 0!important;font-size:12.5px;color:var(--ink-soft);line-height:1.4}
.lab-side .q{margin:4px 0 10px!important;font:700 18px/1.2 var(--font-display)}
.opt{background:#fff;border:1.5px solid var(--color-cream-border);border-radius:14px;padding:10px 14px;margin-bottom:10px}
.opt b{display:block;font-size:15px}.opt span{font-size:13px;color:var(--ink-soft)}
.lab-jodi{padding:6px 22px 4px}
.lab figcaption{padding:10px 22px 16px;font-size:13.5px;color:var(--ink-soft);line-height:1.5}
.jodi{display:grid;grid-template-columns:52px minmax(0,1fr);gap:14px;align-items:start;margin:16px 0 0}
.jodi img{width:52px;height:52px;border-radius:50%;background:#F5E6D3;display:block}
.jodi p{margin:0!important;background:var(--teal-wash);border-radius:14px;padding:12px 16px;font-size:16px;line-height:1.6}
.jodi p b{display:block;font-size:12.5px;color:var(--teal-deep);margin-bottom:2px}

/* Digital Decisions: the four Lab cards, the Challenge note, the pull quote */
.labs{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:24px 0 4px}
.labc{background:var(--surface);border-radius:16px;padding:18px 20px;box-shadow:0 1px 3px rgba(23,39,44,.08)}
.labc h3{font-size:19px;line-height:1.25}
.labc .b{display:inline-block;margin:8px 0 0;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--teal-wash);color:var(--teal-deep)}
.labc p{margin:8px 0 0!important;font-size:15px;line-height:1.55;color:var(--ink-soft)}
.chal{margin:14px 0 4px;background:var(--surface);border-radius:16px;padding:18px 20px;border-left:3px solid var(--orange);font-size:15.5px;line-height:1.6}
.chal b{font-family:var(--font-display);font-size:18px}
.pull{margin:30px 0 4px;padding:22px 26px;background:var(--teal-deep);color:#fff;border-radius:18px;font:700 23px/1.35 var(--font-display);letter-spacing:-.01em}
.pull span{display:block;margin-top:8px;font:400 13.5px/1.4 var(--font-ui);color:var(--teal-wash)}

/* Sources: listed at the end, never linked inline */
.refs-h{margin:34px 0 0!important;font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-soft)}
.refs{margin:8px 0 0;font-size:14.5px;line-height:1.6;color:var(--ink-soft)}
.refs li{margin:6px 0 0}

/* End blocks */
.end{display:grid;gap:22px;padding:40px 0 72px}
.vote{background:var(--surface);border-radius:20px;padding:24px 26px;display:flex;flex-wrap:wrap;align-items:center;gap:14px 18px}
.vote h2{font-size:21px;margin-right:auto}
.vbtn{font:700 15px/1 var(--font-ui);min-height:44px;min-width:64px;padding:0 18px;border-radius:999px;border:1.5px solid var(--hairline);background:var(--surface);color:var(--ink);cursor:pointer}
.vbtn:hover{border-color:var(--teal)}
.vbtn[aria-pressed="true"]{background:var(--teal-deep);border-color:var(--teal-deep);color:#fff}
.reasons{flex-basis:100%;display:none;flex-wrap:wrap;gap:10px;align-items:center;padding-top:14px;border-top:1px solid var(--hairline)}
.reasons.on{display:flex}
.reasons p{margin:0 8px 0 0;font-size:14.5px;color:var(--ink-soft)}
.thanks{flex-basis:100%;margin:0;font-size:14.5px;color:var(--teal-deep);font-weight:700;display:none}
.thanks.on{display:block}
.contact{margin:0;text-align:center;color:var(--ink-soft);font-size:15px}
.related{display:grid;gap:12px}
.related .k{margin:0;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-soft)}
.rcard{position:relative;display:block;background:var(--surface);border-radius:18px;padding:18px 22px;text-decoration:none;color:var(--ink);box-shadow:0 1px 3px rgba(23,39,44,.08)}
.rcard:hover{box-shadow:0 10px 24px -16px rgba(23,39,44,.45)}
.rcard .label{display:inline-block}
.rcard h3{margin-top:8px;font-size:20px}
.rcard p{margin:4px 0 0;font-size:14.5px;color:var(--ink-soft)}
.try{display:grid;grid-template-columns:200px minmax(0,1fr) auto;gap:26px;align-items:center;background:var(--teal-deep);color:#fff;border-radius:24px;padding:24px 30px 24px 24px}
.try img{width:200px;aspect-ratio:4/3;object-fit:cover;border-radius:14px;display:block}
.try .cast{width:200px;aspect-ratio:4/3;border-radius:14px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden}
.try .cast img{width:auto;height:90%;aspect-ratio:auto;border-radius:0;margin:0 -10px}
.try .k{margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--teal-wash)}
.try h2{font-size:26px;line-height:1.2;color:#fff}
.try p{margin:6px 0 0;color:var(--teal-wash);font-size:15px}
.btn-light{display:inline-flex;align-items:center;min-height:48px;padding:0 26px;border-radius:999px;background:#fff;color:var(--teal-deep);font-weight:700;text-decoration:none;white-space:nowrap}
.btn-light:hover{background:var(--teal-wash)}
${FOOTER}
/* RESPONSIVE (not in the mockups, which are desktop only) */
@media(max-width:760px){
  .chart{grid-template-columns:minmax(0,1fr);gap:14px}
  .chart table{width:100%;max-width:400px}
  .lab-body{grid-template-columns:minmax(0,1fr)}
  .try{grid-template-columns:minmax(0,1fr);gap:18px;padding:22px}
  .try img,.try .cast{width:100%;max-width:320px}
  .try .btn-light{justify-self:start}
}
@media(max-width:600px){
  .back{margin-top:28px}
  .dek{font-size:18px}
  .body{font-size:17px}
  .body h2{font-size:25px;margin-top:40px}
  .pair,.labs{grid-template-columns:minmax(0,1fr)}
  .std{padding:22px 20px}
  .std .row{grid-template-columns:minmax(0,1fr);gap:4px}
  .stdt{font-size:13.5px}
  .stdt th,.stdt td{padding-right:8px}
  .pull{font-size:20px;padding:20px 22px}
  .vote{padding:22px 20px}
  .vote h2{flex-basis:100%}
  .lab-top,.lab-body,.lab-jodi,.lab figcaption{padding-left:16px;padding-right:16px}
}
`;

module.exports = { HUB, ARTICLE };
