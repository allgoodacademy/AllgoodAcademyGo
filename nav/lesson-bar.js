'use strict';

// ============================================================================
// ROW 2: a lesson's own row, under the site menu (AA-264, OA3).
//
// A lesson has two rows on top. Row 1 is the site menu (nav/app-bar.js), the same everywhere. Row 2 is
// this one: the lesson's name, where you are, then sound, Present and "Jump to". Its order, height and
// look are the Lab row's (Privacy & Security), the best one live when this was written.
//
// A NEW LESSON uses it as it is: put `row` on the page's line in nav/nav.js PAGES, put the two markers
// below straight after the site menu's, and run `npm run build:nav`.
//
//   row: { name: 'The Figure-It-Out Fair', step: 'Case', sound: true, present: true, jump: true, accent: '#24525E' }
//     name     what the pill says. The only thing you must give.
//     step     the word before "1 / 7": Case, Level, Day. Leave it out and the row shows no progress.
//     sound, present, jump   which buttons it has. No others: anything else belongs in the lesson.
//     accent   the row's color, dark enough for white words (tests/page-top.test.mjs checks 4.5 to 1).
//              The color is the one thing about the row's look a lesson chooses.
//
// THE LESSON'S SIDE, after the row is on the page:
//   LessonBar.progress(2, 7)                      "Case 2 / 7" and the line along the bottom
//   LessonBar.progress(2, 7, 'Semana 1 · Juego')   the same with other words before it. No numbers when `of` is 0;
//                                                  a fourth `true` moves the line only (a film has no "beat 3 / 40")
//   LessonBar.sound(on, (on) => …)                shows the button, set to on or off; called when pressed
//   LessonBar.present(on, (on) => …)              the same for Present. Call it only once AgPresent says this is a teacher
//   LessonBar.jump([{ name, open, here }], (i) => …)   fills "Jump to"; `open: false` shows a step as not reached yet
// It holds no lesson state and saves nothing. It stays in Present mode, because that is where Present
// is turned off; a live seat puts it away with the site menu.
// ============================================================================

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const ICON = {
    on: icon('<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
    off: icon('<path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6"/>'),
    present: icon('<path d="M3 4h18v12H3zM12 16v4M8 20h8"/>'),
    jump: icon('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'),
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Every rule is on .lr-row.lr-row and starts from a reset, like the site menu's.
const STYLE = `<style>
.lr-row.lr-row{all:initial;box-sizing:border-box;position:sticky;top:var(--site-h,0px);z-index:50;flex:0 0 auto;align-self:stretch;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:62px;padding:7px 22px 12px;background:var(--lr-accent,var(--color-teal));color:#fff;font:700 14px/1.3 var(--font-ui);box-shadow:0 2px 8px rgba(0,0,0,.12)}
.lr-row.lr-row *:not(svg *){all:revert;box-sizing:border-box}
.lr-row.lr-row svg{display:block;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.25;stroke-linecap:round;stroke-linejoin:round;flex:none}
.lr-row.lr-row .lr-l,.lr-row.lr-row .lr-r{display:flex;align-items:center;gap:8px;min-width:0}
.lr-row.lr-row .lr-r{flex:none;position:relative}
.lr-row.lr-row .lr-name{margin:0;padding:6px 16px;border-radius:999px;background:var(--color-orange);font:700 17px/1.3 var(--font-display);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.lr-row.lr-row .lr-step{padding:6px 14px;border-radius:999px;background:rgba(23,39,44,.45);font:700 14px/1.3 var(--font-display);white-space:nowrap}
.lr-row.lr-row .lr-step b{margin-left:4px;font-size:17px}
.lr-row.lr-row .lr-b{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:0 10px;border:0;border-radius:999px;background:none;color:#fff;font:700 14px/1 var(--font-ui);cursor:pointer}
.lr-row.lr-row .lr-b:hover{background:rgba(0,0,0,.2)}
.lr-row.lr-row .lr-b[aria-pressed="true"],.lr-row.lr-row .lr-b[aria-pressed="true"]:hover{background:#fff;color:var(--color-ink)}
.lr-row.lr-row .lr-b .off,.lr-row.lr-row .lr-b[aria-pressed="false"] .on{display:none}
.lr-row.lr-row .lr-b[aria-pressed="false"] .off{display:block}
.lr-row.lr-row :focus-visible{outline:3px solid #fff;outline-offset:1px}
.lr-row.lr-row .lr-list{position:absolute;top:calc(100% + 10px);right:0;width:min(320px,calc(100vw - 24px));max-height:calc(100vh - 150px);max-height:calc(100dvh - 150px);overflow-y:auto;margin:0;padding:8px;list-style:none;border-radius:16px;background:#fff;box-shadow:0 18px 44px -12px rgba(0,0,0,.5)}
.lr-row.lr-row .lr-list button{display:block;width:100%;min-height:44px;padding:8px 12px;border:0;border-radius:10px;background:none;color:var(--color-ink);font:700 15px/1.35 var(--font-ui);text-align:left;cursor:pointer}
.lr-row.lr-row .lr-list button:hover,.lr-row.lr-row .lr-list [aria-current]{background:var(--color-cream)}
.lr-row.lr-row .lr-list button:disabled{background:none;color:#5B6770;font-weight:400;cursor:default}
.lr-row.lr-row .lr-list :focus-visible{outline-color:var(--color-teal-deep);outline-offset:-3px}
.lr-row.lr-row .lr-line{position:absolute;left:0;right:0;bottom:0;height:5px;background:rgba(255,255,255,.25)}
.lr-row.lr-row .lr-line i{display:block;width:0;height:100%;background:var(--color-orange-light);transition:width .4s}
@media(max-width:700px){
  .lr-row.lr-row{min-height:58px;padding:5px 8px 10px;gap:4px}
  .lr-row.lr-row .lr-l{gap:5px}.lr-row.lr-row .lr-r{gap:0}
  .lr-row.lr-row .lr-name{padding:5px 11px;font-size:14px}
  .lr-row.lr-row .lr-step{padding:5px 9px;font-size:12px}.lr-row.lr-row .lr-step b{font-size:14px;margin-left:2px}
  .lr-row.lr-row .lr-b .w{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
}
.lr-row.lr-row [hidden]{display:none}
html.lk-seated .lr-row.lr-row{display:none}
@media(prefers-reduced-motion:reduce){.lr-row.lr-row .lr-line i{transition:none}}
@media print{.lr-row.lr-row{display:none}}
</style>`;

const SCRIPT = `<script>
(function(){
  var q=function(s){return document.querySelector('.lr-row '+s);},btn=q('.lr-jump'),list=q('.lr-list');
  function open(o,f){if(!btn)return;list.hidden=!o;btn.setAttribute('aria-expanded',o?'true':'false');if(f)btn.focus();}
  // One pressed-or-not button. The lesson shows it with its first call and hears about each press.
  function toggle(sel){var b=q(sel),tell;
    if(b)b.addEventListener('click',function(){var on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));if(tell)tell(on);});
    return function(on,fn){if(!b)return;b.hidden=false;b.setAttribute('aria-pressed',String(!!on));if(fn)tell=fn;};}
  if(btn){
    btn.addEventListener('click',function(){open(list.hidden);});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!list.hidden)open(false,true);});
    document.addEventListener('click',function(e){if(!list.hidden&&!list.contains(e.target)&&!btn.contains(e.target))open(false);});
    list.addEventListener('focusout',function(e){if(e.relatedTarget&&!list.contains(e.relatedTarget)&&e.relatedTarget!==btn)open(false);});
  }
  window.LessonBar={
    progress:function(n,of,word,line){var s=q('.lr-step');if(!s)return;s.hidden=false;if(word)s.firstChild.data=word+' ';s.querySelector('b').textContent=of&&!line?n+' / '+of:'';q('.lr-line i').style.width=(of?Math.min(100,n/of*100):0)+'%';},
    sound:toggle('.lr-sound'),present:toggle('.lr-present'),
    jump:function(steps,go){if(!btn)return;btn.hidden=!steps.length;list.textContent='';
      steps.forEach(function(s,i){var li=document.createElement('li'),b=document.createElement('button');b.type='button';b.textContent=s.name;b.disabled=s.open===false;
        if(s.here)b.setAttribute('aria-current','step');b.addEventListener('click',function(){open(false,true);go(i);});li.appendChild(b);list.appendChild(li);});}
  };
})();
</script>`;

const ROW_BEGIN = '<!-- BEGIN GENERATED LESSON ROW -->';
const ROW_END = '<!-- END GENERATED LESSON ROW -->';

function renderRow(row) {
    const button = (cls, name, inner, more = '') => `    <button type="button" class="lr-b ${cls}"${more} hidden>${inner}<span class="w">${name}</span></button>\n`;
    return `${ROW_BEGIN}
<!-- Generated from nav/lesson-bar.js by \`npm run build:nav\`. Do NOT hand-edit. -->
<div class="lr-row"${row.accent ? ` style="--lr-accent:${esc(row.accent)}"` : ''}>
  <div class="lr-l"><p class="lr-name">${esc(row.name)}</p>${row.step ? `<span class="lr-step" hidden>${esc(row.step)} <b></b></span>` : ''}</div>
  <div class="lr-r">
${row.sound ? button('lr-sound', 'Sound', `<span class="on">${ICON.on}</span><span class="off">${ICON.off}</span>`, ' aria-pressed="false"') : ''}${row.present ? button('lr-present', 'Present', ICON.present, ' aria-pressed="false"') : ''}${row.jump ? `${button('lr-jump', 'Jump to', ICON.jump, ' aria-expanded="false" aria-controls="lr-list"')}    <ul class="lr-list" id="lr-list" hidden></ul>\n` : ''}  </div>
  <div class="lr-line" aria-hidden="true"${row.step ? '' : ' hidden'}><i></i></div>
</div>
${STYLE}
${SCRIPT}
${ROW_END}`;
}

module.exports = { ROW_BEGIN, ROW_END, renderRow };
