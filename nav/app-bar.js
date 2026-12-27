'use strict';

// ============================================================================
// THE APP BAR (AA-261, OA2): the dashboard's top bar, as markup a page can carry.
//
// nav/nav.js writes it into every page in PAGES (`npm run build:nav`, checked by `npm run check:nav`),
// with the slim footer below it on the pages listed with `footer: true`. Since AA-264 (OA3) it is the
// one site menu: every lesson, game, simulation, story, video and site page carries it.
//
// TWO SHAPES, one list of tabs.
//   a site page   the dashboard's bar. On a phone the tabs are a bar along the bottom.
//   a lesson      (`activity: true`, .ab-lesson) one slim row, and on a phone never a bottom bar, which
//                 would cover the lesson's own buttons: the name, Home and a Menu button. It stays on
//                 every screen, first to last (CONTRIBUTING.md), and --site-h is the height it takes
//                 right now (0 while hidden): a lesson pins its own bars at top:var(--site-h, 0px).
//                 Only Present mode, a class board and a live seat put it away.
//
// NOTHING LEAKS. Every rule is written on .ab-bar.ab-bar and starts from a reset, so a lesson's own CSS can't
// restyle the bar and the bar can't touch the lesson. tests/nav-walk.test.mjs compares the bar's
// computed look on every page with a plain one and fails when a page changes it.
//
// The dashboard at / still draws its own bar (public/dashboard/showcase.js frame()), because its
// tabs switch views in place and it carries the class pill, search and Comms. The two must read as
// one bar: tests/app-bar.test.mjs fails when a tab's name, short name, order or icon differs.
//
// WHO SEES WHICH TABS. Decided by the same two flags the rest of the site uses, before the first
// paint and with no Firebase: ag_account (a signed-in teacher) and ag_role (what the welcome screen
// stored). They are hints for what to show, never access.
//   signed out, or a teacher looking around   Home, For teachers, Labs … Videos, Teacher sign in, Help
//   signed-in teacher   (html.ab-teacher)     the same plus Class, and the account button
//   student             (html.ab-student)     no Class and no For teachers
// ============================================================================

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
// [id, name, short name on a phone, address, who, icon]. The icons are showcase.js's UI, by id.
const TABS = [
    ['home', 'Home', 'Home', '/', '', icon('<path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10"/>')],
    ['class', 'Class', 'Class', '/#class', 'teacher', icon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>')],
    ['teachers', 'For teachers', 'Teach', '/for-teachers/', 'adult', icon('<path d="M3 4h18v12H3zM12 16v4M8 20h8M7 8h6M7 12h9"/>')],
    ['labs', 'Labs', 'Labs', '/jsh/', '', icon('<path d="M4 5.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H4zM20 5.5h-6a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h6z"/>')],
    ['games', 'Games', 'Games', '/educational-games/', '', icon('<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>')],
    ['sims', 'Simulations', 'Sims', '/simulations/', '', icon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>')],
    ['espanol', 'Español', 'Español', '/#espanol', '', icon('<path d="M4 6h9M8.5 4v2M6 6c.5 3 3 5.5 6 6.5M11 6c-.6 3-3 6-6.5 7.5M13 20l4-9 4 9M14.3 17.2h5.4"/>')],
    ['videos', 'Videos', 'Videos', '/#videos', '', icon('<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/>')],
];
const HELP = icon('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 17.5h.01"/>');
const USER = icon('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>');

// Before the bar's own markup, so the right tabs are there at the first paint.
const FACE_SCRIPT = `<script>
(function(){var a=false,r='';try{a=localStorage.getItem('ag_account')==='1';r=localStorage.getItem('ag_role');}catch(e){/* storage blocked - the signed-out bar */}
  if(a)document.documentElement.classList.add('ab-teacher');else if(r==='student')document.documentElement.classList.add('ab-student');})();
</script>`;

// The account menu. Signing out is the only thing that loads Firebase, and only once it's pressed;
// it does what the dashboard's own sign-out does for a teacher (index.html signOutHere()).
const MENU_SCRIPT = `<script>
(function(){
  var btn=document.getElementById('ab-av'),menu=document.getElementById('ab-menu'),out=document.getElementById('ab-signout');
  if(!btn)return;
  function set(o,f){menu.hidden=!o;btn.setAttribute('aria-expanded',o?'true':'false');if(f)btn.focus();}
  btn.addEventListener('click',function(){set(menu.hidden);});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!menu.hidden)set(false,true);});
  document.addEventListener('click',function(e){if(!menu.hidden&&!menu.contains(e.target)&&!btn.contains(e.target))set(false);});
  menu.addEventListener('focusout',function(e){if(e.relatedTarget&&!menu.contains(e.relatedTarget)&&e.relatedTarget!==btn)set(false);});
  out.addEventListener('click',function(){
    out.disabled=true;out.textContent='Signing out…';
    (window.AuthCore?Promise.resolve():import('/js/auth-core.js')).then(function(){
      var A=window.AuthCore;
      try{['ag_role','ag_callout_student','ag_callout_preview'].forEach(function(k){localStorage.removeItem(k);});}catch(e){/* storage blocked */}
      return A.waitForAuthReady().then(function(){A.clearSignedIn();return A.signOut(A.auth);});
    }).then(function(){location.href='/';},function(){out.disabled=false;out.textContent='That didn\\'t work. Try again';});
  });
})();
</script>`;

// The lesson's phone menu. The panel is on the page already; this only opens and closes it.
const PHONE_SCRIPT = `<script>
(function(){
  var b=document.getElementById('ab-more'),p=document.getElementById('ab-panel');
  function set(o,f){p.classList.toggle('open',o);b.setAttribute('aria-expanded',o?'true':'false');if(f)b.focus();}
  b.addEventListener('click',function(){set(!p.classList.contains('open'));});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&p.classList.contains('open'))set(false,true);});
  document.addEventListener('click',function(e){if(!p.contains(e.target)&&!b.contains(e.target))set(false);});
  p.addEventListener('focusout',function(e){if(e.relatedTarget&&!p.contains(e.relatedTarget)&&e.relatedTarget!==b)set(false);});
})();
</script>`;

// Lessons only: keeps --site-h at the bar's height (the open menu lies over the page and doesn't count).
const HEIGHT_SCRIPT = `<script>
(function(){var s=document.querySelector('.ab-bar'),r=document.documentElement;
  function set(){r.style.setProperty('--site-h',s.offsetHeight+'px');}
  set();if(window.ResizeObserver)new ResizeObserver(set).observe(s);else addEventListener('resize',set);
})();
</script>`;

const HIDE = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
// The look both shapes share. .ab-bar.ab-bar starts from nothing (all:initial) and its parts from the browser's own
// look (all:revert), so what a page sets on body, a, button or nav stops here. It never animates,
// whatever a page's own reduced-motion rule says: a 0.01ms transition left it half in its old colors for a frame.
const BASE = `.ab-bar.ab-bar{all:initial;--ab-line:rgba(255,255,255,.12);box-sizing:border-box;position:sticky;top:0;z-index:50;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px 16px;padding:14px 32px;background:var(--color-dark);border-bottom:1px solid var(--ab-line);color:#F4F1EA;font-family:var(--font-ui);font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased}
.ab-bar.ab-bar *:not(svg *){all:revert;box-sizing:border-box}
.ab-bar.ab-bar,.ab-bar.ab-bar *{transition:none!important}
.ab-bar.ab-bar a{color:inherit;text-decoration:none}
.ab-bar.ab-bar svg{display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.ab-bar.ab-bar .ab-brand{display:flex;align-items:center;gap:10px;min-height:44px;justify-self:start;color:#F4F1EA;font-family:var(--font-display);font-size:19px;letter-spacing:-.01em;white-space:nowrap}
.ab-bar.ab-bar .ab-brand img{display:block;width:26px;height:26px;flex:none}
.ab-bar.ab-bar .ab-tabs{display:flex;gap:2px;padding:2px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid var(--ab-line)}
.ab-bar.ab-bar .ab-tab{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 14px;border-radius:999px;font-size:15px;font-weight:700;white-space:nowrap;color:#DCE3E7}
.ab-bar.ab-bar .ab-tab svg,.ab-bar.ab-bar .ab-tab .s{display:none}
.ab-bar.ab-bar .ab-tab:hover{color:#fff;background:rgba(255,255,255,.08)}
.ab-bar.ab-bar .ab-tab[aria-current]{background:#fff;color:var(--color-ink)}
.ab-bar.ab-bar .ab-me{justify-self:end;display:flex;align-items:center;gap:8px;position:relative}
.ab-bar.ab-bar .ab-pill{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.3);border-radius:999px;color:#F4F1EA;font-size:14px;font-weight:700;white-space:nowrap}
.ab-bar.ab-bar .ab-pill.help{gap:8px;border-color:rgba(255,255,255,.18);background:rgba(255,255,255,.08)}
.ab-bar.ab-bar .ab-pill.help svg{display:none;width:19px;height:19px}
.ab-bar.ab-bar .ab-pill:hover{background:rgba(255,255,255,.16);color:#fff}
.ab-bar.ab-bar .ab-pill[aria-current]{background:#fff;color:var(--color-ink)}
.ab-bar.ab-bar .ab-av{display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:var(--color-orange);color:#fff;font:700 17px/1 var(--font-ui);cursor:pointer}
.ab-bar.ab-bar .ab-menu{position:absolute;top:calc(100% + 8px);right:0;width:250px;padding:10px;border-radius:16px;background:var(--color-dark-card);border:1px solid var(--ab-line);box-shadow:0 24px 50px -18px rgba(0,0,0,.8)}
.ab-bar.ab-bar .ab-menu[hidden],.ab-bar.ab-bar .ab-menu [hidden]{display:none}
.ab-bar.ab-bar .ab-menu b{display:block;padding:6px 12px 8px;overflow-wrap:anywhere}
.ab-bar.ab-bar .ab-menu a,.ab-bar.ab-bar .ab-menu button{display:flex;align-items:center;width:100%;min-height:44px;padding:8px 12px;border:0;border-radius:10px;background:none;color:#F4F1EA;font:700 15px/1.4 var(--font-ui);text-align:left;cursor:pointer}
.ab-bar.ab-bar .ab-menu a:hover,.ab-bar.ab-bar .ab-menu button:hover{background:rgba(255,255,255,.1)}
.ab-bar.ab-bar :focus-visible{outline:3px solid #D4AF6A;outline-offset:2px;border-radius:10px}
html:not(.ab-teacher) .ab-bar.ab-bar .t-teacher,html.ab-teacher .ab-bar.ab-bar .t-out,html.ab-student .ab-bar.ab-bar .t-adult{display:none}
@media(max-width:1330px){.ab-bar.ab-bar{padding:12px 24px}.ab-bar.ab-bar .ab-tab{padding:8px 11px}}`;

// A site page: the dashboard's own shape.
const SITE_STYLE = `<style>
${BASE}
@media(max-width:1240px){.ab-bar.ab-bar{grid-template-columns:auto 1fr;row-gap:8px}.ab-bar.ab-bar .ab-tabs{grid-row:2;grid-column:1/-1;justify-self:center}}
/* A phone: the tabs are a bar along the bottom, as on the dashboard. */
@media(max-width:700px){
  .ab-bar.ab-bar{padding:8px 16px;gap:8px}
  .ab-bar.ab-bar .ab-tabs{position:fixed;justify-self:stretch;left:0;right:0;bottom:0;z-index:51;gap:0;padding:6px 2px calc(6px + env(safe-area-inset-bottom));border:0;border-top:1px solid var(--ab-line);border-radius:0;background:var(--color-dark)}
  .ab-bar.ab-bar .ab-tab{position:relative;flex:1 1 0;min-width:0;flex-direction:column;gap:3px;padding:5px 0;border-radius:10px;font-size:11.5px;line-height:1.3}
  .ab-bar.ab-bar .ab-tab svg{display:block}
  .ab-bar.ab-bar .ab-tab .s{display:inline}
  .ab-bar.ab-bar .ab-tab .l{${HIDE}}
  .ab-bar.ab-bar .ab-tab[aria-current]{background:none;color:#fff}
  .ab-bar.ab-bar .ab-tab[aria-current] svg{color:var(--color-orange-light)}
  body{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
  html{scroll-padding-bottom:80px}
}
@media(max-width:420px){.ab-bar.ab-bar .ab-brand span{${HIDE}}}
html{scroll-padding-top:90px}
@media print{.ab-bar.ab-bar{display:none}body{padding-bottom:0}}
</style>`;

// A lesson: one row, never taller than the bar it replaced (56px; 48px in a short window).
const LESSON_STYLE = `<style>
${BASE}
.ab-bar.ab-bar.ab-lesson{z-index:61;flex:0 0 auto;align-self:stretch;grid-template-columns:1fr auto 1fr;gap:0 14px;height:56px;padding:0 20px}
:where(html:has(.ab-lesson)){scroll-padding-top:var(--site-h,0px)}
.ab-bar.ab-bar .ab-panel{display:contents}
.ab-bar.ab-bar .ab-home,.ab-bar.ab-bar .ab-more{display:none}
.ab-bar.ab-bar.ab-lesson .ab-tab,.ab-bar.ab-bar.ab-lesson .ab-pill{min-height:40px;padding-top:0;padding-bottom:0}
.ab-bar.ab-bar.ab-lesson .ab-tab{font-size:14.5px}
.ab-bar.ab-bar.ab-lesson .ab-av{width:40px;height:40px}
.ab-bar.ab-bar.ab-lesson .ab-brand{min-height:40px;font-size:18px}
@media(max-width:1240px){
  .ab-bar.ab-bar.ab-lesson{grid-template-columns:auto 1fr auto;gap:0 10px;padding:0 14px}
  .ab-bar.ab-bar.ab-lesson .ab-tabs{justify-self:center}
  .ab-bar.ab-bar.ab-lesson .ab-tab{padding:0 9px;font-size:14px}
  .ab-bar.ab-bar.ab-lesson .ab-pill{padding:0 12px;font-size:13.5px}
  .ab-bar.ab-bar.ab-lesson .ab-brand span{${HIDE}}
}
@media(min-width:961px) and (max-height:760px){
  .ab-bar.ab-bar.ab-lesson{height:48px}
  .ab-bar.ab-bar.ab-lesson .ab-tab,.ab-bar.ab-bar.ab-lesson .ab-pill{min-height:34px}
  .ab-bar.ab-bar.ab-lesson .ab-av{width:36px;height:36px}
}
/* A phone, a small tablet, or a laptop zoomed in: the name, Home and Menu. */
@media(max-width:960px){
  .ab-bar.ab-bar.ab-lesson{display:flex;gap:8px;padding:0 12px}
  .ab-bar.ab-bar.ab-lesson .ab-brand{min-height:44px;margin-right:auto;font-size:17px;min-width:0}
  .ab-bar.ab-bar.ab-lesson .ab-brand span{position:static;width:auto;height:auto;margin:0;clip:auto}
  .ab-bar.ab-bar .ab-home,.ab-bar.ab-bar .ab-more{display:inline-flex;align-items:center;gap:7px;flex:none;min-height:44px;padding:0 13px;border:1px solid rgba(255,255,255,.18);border-radius:999px;background:rgba(255,255,255,.08);color:#F4F1EA;font:700 14px/1 var(--font-ui);white-space:nowrap;cursor:pointer}
  .ab-bar.ab-bar .ab-home svg,.ab-bar.ab-bar .ab-more svg{width:18px;height:18px}
  .ab-bar.ab-bar .ab-home:hover,.ab-bar.ab-bar .ab-more:hover{background:rgba(255,255,255,.16);color:#fff}
  .ab-bar.ab-bar .ab-panel{display:none}
  .ab-bar.ab-bar .ab-panel.open{display:block;position:absolute;top:100%;left:0;right:0;max-height:calc(100vh - 56px);max-height:calc(100dvh - 56px);overflow-y:auto;padding:8px 12px 14px;background:var(--color-dark);border-bottom:1px solid var(--ab-line);box-shadow:0 24px 40px -12px rgba(0,0,0,.6)}
  .ab-bar.ab-bar.ab-lesson .ab-tabs{justify-self:stretch;display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:0;border:0;border-radius:0;background:none}
  .ab-bar.ab-bar.ab-lesson .ab-tab{justify-content:flex-start;gap:10px;min-height:48px;padding:0 12px;border-radius:12px;font-size:15px}
  .ab-bar.ab-bar.ab-lesson .ab-tab svg{display:block}
  .ab-bar.ab-bar.ab-lesson .ab-me{justify-self:stretch;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid var(--ab-line)}
  .ab-bar.ab-bar.ab-lesson .ab-pill{min-height:44px;padding:0 16px;font-size:14px}
  .ab-bar.ab-bar.ab-lesson .ab-av,.ab-bar.ab-bar.ab-lesson .ab-menu a{display:none}
  /* !important because many lessons say [hidden]{display:none!important}, and here the menu shows without its button. */
  html.ab-teacher .ab-bar.ab-bar.ab-lesson .ab-menu{display:block!important;position:static;width:auto;padding:0;border:0;background:none;box-shadow:none}
  html:not(.ab-teacher) .ab-bar.ab-bar.ab-lesson .ab-menu{display:none}
}
@media(max-width:340px){.ab-bar.ab-bar.ab-lesson .ab-brand span{${HIDE}}}
body.present .ab-bar.ab-bar{display:none}
@media print{.ab-bar.ab-bar.ab-lesson{display:none}}
</style>`;

const BARS = icon('<path d="M4 7h16M4 12h16M4 17h16"/>');

// `current`: the tab the page belongs to, or 'help' / 'signin' for those two buttons. `lesson`: the slim shape.
function renderBar(current, srcScript, lesson) {
    const here = (id) => (id === current ? ' aria-current="page"' : '');
    const tabs = TABS.map(([id, name, short, href, who, svg]) =>
        `    <a class="ab-tab${who ? ` t-${who}` : ''}" href="${href}"${here(id)}${id === 'espanol' ? ' lang="es"' : ''}>${svg}<span class="l">${name}</span>${lesson ? '' : `<span class="s" aria-hidden="true">${short}</span>`}</a>`).join('\n');
    // A lesson's own script or CSS may look for its first <header>, so there the bar is a <div>.
    const tag = lesson ? 'div' : 'header';
    // The menu words are the dashboard's, in English, whatever language the page is in.
    return `${FACE_SCRIPT}
<${tag} class="ab-bar${lesson ? ' ab-lesson' : ''}" lang="en">
  <a class="ab-brand" href="/"><img src="/assets/brand/allgood-lightbulb.svg" alt="" width="26" height="26"><span>Allgood Academy</span></a>
${lesson ? `  <a class="ab-home" href="/">${TABS[0][5]}Home</a>
  <button class="ab-more" type="button" id="ab-more" aria-expanded="false" aria-controls="ab-panel">${BARS}Menu</button>
  <div class="ab-panel" id="ab-panel">
` : ''}  <nav class="ab-tabs" aria-label="Main">
${tabs}
  </nav>
  <div class="ab-me">
    <a class="ab-pill t-out" href="/mission-control/"${here('signin')}>Teacher sign in</a>
    <a class="ab-pill help" href="/help/"${here('help')}>${HELP}<span>Help</span></a>
    <button class="ab-av t-teacher" type="button" id="ab-av" aria-label="Account menu" aria-expanded="false" aria-controls="ab-menu">${USER}</button>
    <div class="ab-menu" id="ab-menu" role="group" aria-label="Account" hidden>
      <b id="ab-name" hidden></b>
      <a href="/#class">My class</a>
      <a href="/for-teachers/">Teaching guides</a>
      <a href="/help/">Help Center</a>
      <button type="button" id="ab-signout">Sign out on this device</button>
    </div>
  </div>
${lesson ? '  </div>\n' : ''}</${tag}>
${lesson ? LESSON_STYLE : SITE_STYLE}
${srcScript}
${MENU_SCRIPT}${lesson ? `\n${PHONE_SCRIPT}\n${HEIGHT_SCRIPT}` : ''}`;
}

// The slim footer that goes with the bar: every link the old three-column footer had and no tab has.
const FOOT = [['About', '/about/'], ['For teachers', '/for-teachers/'], ['Help Center', '/help/'], ['For principals and IT', '/for-schools/'], ['Articles', '/how-i-build/'], ['Contact', '/about/#contact'], ['Privacy', '/privacy.html'], ['Terms', '/terms.html']];
const ELSEWHERE = [['Teachers Pay Teachers', 'https://www.teacherspayteachers.com/store/the-allgood-academy'], ['LinkedIn', 'https://www.linkedin.com/company/the-allgood-academy'], ['Facebook', 'https://www.facebook.com/TheAllgoodAcademy'], ['Instagram', 'https://www.instagram.com/allgoodacademy/'], ['YouTube', 'https://www.youtube.com/@allgoodacademy']];
const links = (l) => l.map(([name, h]) => `    <a href="${h}">${name}</a>`).join('\n');
const renderAppFooter = () => `<footer class="ab-foot">
  <div>
${links(FOOT)}
  </div>
  <div>
${links(ELSEWHERE)}
    <span>© 2026 Allgood Academy</span>
  </div>
</footer>
<style>
.ab-foot.ab-foot{all:initial;display:block;position:relative;z-index:1;box-sizing:border-box;padding:16px 32px 22px;border-top:1px solid rgba(255,255,255,.12);background:var(--color-dark);color:#C3CED5;font-family:var(--font-ui);font-size:15px;line-height:1.5}
.ab-foot.ab-foot *{all:revert;box-sizing:border-box}
.ab-foot.ab-foot div{display:flex;flex-wrap:wrap;align-items:center;gap:0 24px}
.ab-foot.ab-foot a{display:inline-flex;align-items:center;min-height:44px;color:#C3CED5;text-decoration:none}
.ab-foot.ab-foot div+div{font-size:14px}
.ab-foot.ab-foot a:hover{color:#fff;text-decoration:underline}
.ab-foot.ab-foot :focus-visible{outline:3px solid #D4AF6A;outline-offset:2px;border-radius:10px}
@media(max-width:700px){.ab-foot.ab-foot{padding-left:16px;padding-right:16px}}
@media print{.ab-foot.ab-foot{display:none}}
</style>`;

module.exports = { TABS, FOOT, ELSEWHERE, renderBar, renderAppFooter };
