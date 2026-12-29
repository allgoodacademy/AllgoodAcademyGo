/* THE FIGURE-IT-OUT FAIR on paper: one page for each booth and its answer key, at #<booth>-paper. The questions are model.js's
   own, picked with a number so the page and its key always match; "New questions" picks the next number. Nothing is saved or sent. */
(() => {
const PLAN = [0, 0, 1, 1, 2, 2], AB = 'ABCD'; let n = 1;
const ASK = { words: it => it.kind === 'say' ? `Which sentence says how <b>${it.a}</b> and <b>${it.b}</b> go together?` : it.kind === 'pair' ? `<b>${it.a}</b> goes with <b>${it.b}</b>. Which pair goes together the same way?` : `<b>${it.a}</b> goes with <b>${it.b}</b>. What goes with <b>${it.c}</b> the same way?`,
  numbers: it => `What number comes next?<br><b class="big">${it.shown.join(', ')}, ___</b>`,
  shapes: it => `${it.folds.length > 1 ? 'Two folds' : 'One fold'}, then ${it.punches.length > 1 ? 'two punches' : 'one punch'}. Which one is it, opened up?`,
  wclass: it => it.kind === 'name' ? `Which name fits these three best? <b class="big">${it.trio.join(', ')}</b>` : `Which word belongs with these three? <b class="big">${it.trio.join(', ')}</b>`,
  nanalog: it => `One rule works every time. What number goes in the blank?<br><b class="big">${it.ins.map((a, i) => `${a} \u2192 ${it.outs[i] != null && i < it.ins.length - 1 ? it.outs[i] : '___'}`).join('<span class="gapx"></span>')}</b>`,
  fclass: () => 'Which one belongs with these three?', matrix: () => 'Which patch finishes the quilt?',
  sentence: it => `${it.kind === 'clue' ? 'Which part helps you most with the blank?' : it.two ? 'Which two words fit?' : 'Which word fits?'}<br><b class="big">${it.s.replace(/_/g, '______')}</b>`,
  npuzzle: it => { const sym = k => SYMT[k] || k, side = a => a.map(sym).join(' ').replace(/\?/g, '___'); return `What number makes both sides match?${it.defs.length ? ` (${it.defs.map(([k, v]) => `${sym(k)} = ${v.map(sym).join(' ')}`).join(', ')})` : ''}<br><b class="big">${side(it.L)} = ${side(it.R)}</b>`; } };
const PIC = { shapes: () => seqPics(), fclass: it => `<div class="trio">${it.trio.map(o => shPic(o, 1)).join('')}</div>`, matrix: it => quiltH(it) };
const choice = o => o.holes ? `<svg ${T0} role="img" aria-label="Holes at ${where16(o.holes)}">${openTicket(o.holes)}</svg>` : o.sh ? shPic(o.sh, 1) : `<span>${esc(o.t)}</span>`;
function questions(id) {
  const r = rng(n * 1009 + BOOTHS.findIndex(b => b.id === id) * 31), used = new Set(CLASS[id].stops.map(s => s.it.id));
  return PLAN.map(o => makeItem(id, r, o, used, true));
}
function sheet(id) {
  const b = booth(id), its = questions(id), art = !!PIC[id];
  const head = key => `<header><div><b class="site">The Figure-It-Out Fair</b><h2>${b.name}${key ? ': answer key' : ''}</h2></div>${key ? `<p>For the teacher. Set ${n}</p>` : `<p>Name <i></i></p>`}</header>`;
  return `<article class="ws">${head()}<p class="tip">${CLASS[id].line}</p><ol class="${art ? 'art' : ''}">${its.map((it, i) => withItem(it, () => `<li><b class="no">${i + 1}</b><div><p>${ASK[id](it)}</p>${art ? PIC[id](it) : ''}<ul class="${art || it.opts.every(o => o.t.length < 13) ? 'four' : it.opts.every(o => o.t.length < 30) ? 'two' : ''}">${it.opts.map((o, k) => `<li><b>${AB[k]}</b>${choice(o)}</li>`).join('')}</ul></div></li>`)).join('')}</ol><p class="talk"><b>Pick one and explain it to someone.</b> What was the rule? <i></i></p><footer>Set ${n}. allgoodacademy.com</footer></article>
  <article class="ws key">${head(1)}<ol>${its.map((it, i) => withItem(it, () => { const k = it.opts.findIndex(o => o.ok), o = it.opts[k]; return `<li><b class="no">${i + 1}</b><div><p><b>${AB[k]}${o.t ? `. ${esc(o.t)}` : ''}</b></p><p>${about(it, o)}</p></div></li>`; })).join('')}</ol><h3>When you teach it live</h3><p><b>Ask:</b> ${CLASS[id].ask}</p><p><b>Watch for:</b> ${CLASS[id].watch}</p><footer>allgoodacademy.com</footer></article>`;
}
function paper(id) {
  run = null; const b = booth(id);
  show(`<div class="paper" style="--accent:${ACC[b.part]}"><div class="row ptop"><h1>${b.name}: paper sheet</h1><button class="btn" id="pr">Print</button><button class="btn two" id="nw">New questions</button></div><p class="note2">One page of questions and one page of answers. It prints fine in black and white.</p><div class="sheets" tabindex="0" role="group" aria-label="The sheet and its answer key">${sheet(id)}</div></div>`);
  $('#pr').onclick = () => print(); $('#nw').onclick = () => { n++; paper(id); $('#nw').focus({ preventScroll: true }); };
}
window.FairPaper = { sheet, questions };
const route = () => { const m = /^#([a-z]+)-paper$/.exec(location.hash); if (m && booth(m[1])) { paper(m[1]); return true; } return false; };
addEventListener('hashchange', () => { if (!route() && document.querySelector('.paper')) map(); }); route();
})();
