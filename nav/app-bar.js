'use strict';

// ============================================================================
// THE APP BAR (AA-261, OA2): the dashboard's top bar, as markup a page can carry.
//
// nav/nav.js writes it into every page listed with `skin: 'app'` (`npm run build:nav`, checked by
// `npm run check:nav`), with the slim footer below it. Today that is the For teachers pages; the
// lessons and the other site pages get it next, so nothing here knows which page it is on.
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
    ['labs', 'Labs', 'Labs', '/#labs', '', icon('<path d="M4 5.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H4zM20 5.5h-6a2 2 0 0 0-2 2V20a2 2 0 0 1 2-2h6z"/>')],
    ['games', 'Games', 'Games', '/#games', '', icon('<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01"/>')],
    ['sims', 'Simulations', 'Sims', '/#sims', '', icon('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>')],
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
  var btn=document.getElementById('ab-av'),menu=document.getElementById('ab-menu'),out=document.getElementById('ab-out');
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

const STYLE = `<style>
.ab,.ab *{box-sizing:border-box}
.ab{--ab-line:rgba(255,255,255,.12);position:sticky;top:0;z-index:50;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px 16px;padding:14px 32px;margin:0;background:var(--color-dark);border-bottom:1px solid var(--ab-line);color:#F4F1EA;font-family:var(--font-ui);font-size:15px;line-height:1.5;text-align:left}
.ab a{text-decoration:none}
.ab svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.ab .ab-brand{display:flex;align-items:center;gap:10px;min-height:44px;justify-self:start;color:#F4F1EA;font-family:var(--font-display);font-size:19px;letter-spacing:-.01em;white-space:nowrap}
.ab .ab-brand img{width:26px;height:26px;flex:none;max-width:none}
.ab .ab-tabs{display:flex;gap:2px;padding:2px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid var(--ab-line)}
.ab .ab-tab{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 14px;border-radius:999px;font-size:15px;font-weight:700;white-space:nowrap;color:#DCE3E7}
.ab .ab-tab svg,.ab .ab-tab .s{display:none}
.ab .ab-tab:hover{color:#fff;background:rgba(255,255,255,.08)}
.ab .ab-tab[aria-current]{background:#fff;color:var(--color-ink)}
.ab .ab-me{justify-self:end;display:flex;align-items:center;gap:8px;position:relative}
.ab .ab-pill{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.3);border-radius:999px;color:#F4F1EA;font-size:14px;font-weight:700;white-space:nowrap}
.ab .ab-pill.help{gap:8px;border-color:rgba(255,255,255,.18);background:rgba(255,255,255,.08)}
.ab .ab-pill.help svg{display:none;width:19px;height:19px}
.ab .ab-pill:hover{background:rgba(255,255,255,.16);color:#fff}
.ab .ab-av{display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:var(--color-orange);color:#fff;font:700 17px/1 var(--font-ui);cursor:pointer}
.ab .ab-menu{position:absolute;top:52px;right:0;width:250px;padding:10px;border-radius:16px;background:var(--color-dark-card);border:1px solid var(--ab-line);box-shadow:0 24px 50px -18px rgba(0,0,0,.8)}
.ab .ab-menu[hidden]{display:none}
.ab .ab-menu b{display:block;padding:6px 12px 8px;overflow-wrap:anywhere}
.ab .ab-menu a,.ab .ab-menu button{display:flex;align-items:center;width:100%;min-height:44px;padding:8px 12px;border:0;border-radius:10px;background:none;color:#F4F1EA;font:700 15px/1.4 var(--font-ui);text-align:left;cursor:pointer}
.ab .ab-menu a:hover,.ab .ab-menu button:hover{background:rgba(255,255,255,.1)}
.ab :focus-visible,.ab-foot :focus-visible{outline:3px solid #D4AF6A;outline-offset:2px;border-radius:10px}
html:not(.ab-teacher) .ab .t-teacher,html.ab-teacher .ab .t-out,html.ab-student .ab .t-adult{display:none}
@media(max-width:1330px){.ab{padding:12px 24px}.ab .ab-tab{padding:8px 11px}}
@media(max-width:1240px){.ab{grid-template-columns:auto 1fr;row-gap:8px}.ab .ab-tabs{grid-row:2;grid-column:1/-1;justify-self:center}}
/* A phone: the tabs are a bar along the bottom, as on the dashboard. */
@media(max-width:700px){
  .ab{padding:8px 16px;gap:8px}
  .ab .ab-tabs{position:fixed;justify-self:stretch;left:0;right:0;bottom:0;z-index:51;gap:0;padding:6px 2px calc(6px + env(safe-area-inset-bottom));border:0;border-top:1px solid var(--ab-line);border-radius:0;background:var(--color-dark)}
  .ab .ab-tab{flex:1 1 0;min-width:0;flex-direction:column;gap:3px;padding:5px 0;border-radius:10px;font-size:11.5px;line-height:1.3}
  .ab .ab-tab svg{display:block}
  .ab .ab-tab .s{display:inline}
  .ab .ab-tab .l{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .ab .ab-tab[aria-current]{background:none;color:#fff}
  .ab .ab-tab[aria-current] svg{color:var(--color-orange-light)}
  body{padding-bottom:calc(66px + env(safe-area-inset-bottom))}
  html{scroll-padding-bottom:80px}
}
@media(max-width:420px){.ab .ab-brand span{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}}
html{scroll-padding-top:90px}
@media print{.ab{display:none}}
</style>`;

function renderBar(current, srcScript) {
    const tabs = TABS.map(([id, name, short, href, who, svg]) =>
        `    <a class="ab-tab${who ? ` t-${who}` : ''}" href="${href}"${id === current ? ' aria-current="page"' : ''}${id === 'espanol' ? ' lang="es"' : ''}>${svg}<span class="l">${name}</span><span class="s" aria-hidden="true">${short}</span></a>`).join('\n');
    return `${FACE_SCRIPT}
<header class="ab">
  <a class="ab-brand" href="/"><img src="/assets/brand/allgood-lightbulb.svg" alt="" width="26" height="26"><span>Allgood Academy</span></a>
  <nav class="ab-tabs" aria-label="Main">
${tabs}
  </nav>
  <div class="ab-me">
    <a class="ab-pill t-out" href="/mission-control/">Teacher sign in</a>
    <a class="ab-pill help" href="/help/">${HELP}<span>Help</span></a>
    <button class="ab-av t-teacher" type="button" id="ab-av" aria-label="Account menu" aria-expanded="false" aria-controls="ab-menu">${USER}</button>
    <div class="ab-menu" id="ab-menu" role="group" aria-label="Account" hidden>
      <b id="ab-name" hidden></b>
      <a href="/#class">My class</a>
      <a href="/for-teachers/">Teaching guides</a>
      <a href="/help/">Help Center</a>
      <button type="button" id="ab-out">Sign out on this device</button>
    </div>
  </div>
</header>
${STYLE}
${srcScript}
${MENU_SCRIPT}`;
}

// The slim footer that goes with the bar.
const FOOT = [['About', '/about/'], ['For teachers', '/for-teachers/'], ['Help Center', '/help/'], ['For principals and IT', '/for-schools/'], ['Articles', '/how-i-build/'], ['Privacy', '/privacy.html'], ['Terms', '/terms.html']];
const renderAppFooter = () => `<footer class="ab-foot">
${FOOT.map(([l, h]) => `  <a href="${h}">${l}</a>`).join('\n')}
</footer>
<style>
.ab-foot{display:flex;flex-wrap:wrap;gap:4px 24px;margin:0;padding:18px 32px 26px;border-top:1px solid rgba(255,255,255,.12);background:var(--color-dark);font-family:var(--font-ui)}
.ab-foot a{display:inline-flex;align-items:center;min-height:44px;color:#C3CED5;font-size:15px;text-decoration:none}
.ab-foot a:hover{color:#fff;text-decoration:underline}
@media(max-width:700px){.ab-foot{padding-left:16px;padding-right:16px}}
@media print{.ab-foot{display:none}}
</style>`;

module.exports = { TABS, renderBar, renderAppFooter };
