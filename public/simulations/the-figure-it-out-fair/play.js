/* THE FIGURE-IT-OUT FAIR: the screens. The fairground, a booth, an explainer, a question, and what happens after an answer. */
let R = rng(new URLSearchParams(location.search).get('seed') || Date.now()), run = null, item = null, stopAnim = null;
const usedOf = id => { const set = new Set(S.used[id] || []); set.keep = () => { S.used[id] = [...set]; }; return set; };
const booth = id => BOOTHS.find(b => b.id === id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const jodi = k => `<img src="${JODI[k]}" alt="">`;
const wins = () => Object.keys(S.won).length;
const fills = r => [0, 1, 2].map(i => !r ? 0 : r.lit[i] ? 1 : r.obj === i && ['practice'].includes(r.phase) ? r.fill / RULE.need : 0);
const has = id => S.won[id] && !S.polish[id];
const due = id => has(id) && !S.stuck[id] && now() - S.won[id] > 2 * DAY;
const live = t => { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 60); };
function show(html, focus) { if (stopAnim) { stopAnim(); stopAnim = null; } app.classList.remove('answered'); app.innerHTML = html + (/class="hero"/.test(html) ? '' : SKYLINE); $('#back').hidden = !!$('.hero'); $('#again').hidden = true; scrollTo(0, 0); const f = $(focus || 'h1,h2'); if (f) { if (!f.matches('button')) f.tabIndex = -1; f.focus({ preventScroll: true }); if (!f.matches('button')) f.style.outline = 'none', f.style.boxShadow = 'none'; } }
const on = (sel, fn) => app.querySelectorAll(sel).forEach((e, i) => e.addEventListener('click', ev => fn(e, i, ev)));

/* for a teacher, and never on a student's own page (fair.css); live.js and paper.js do the work */
const forClass = id => `<div class="forclass row"><span>Teaching a class?</span><button type="button" class="btn two" data-fair-teach="${id}">Teach ${id ? 'this booth' : 'a booth'} live</button>${id ? `<a class="btn two" href="#${id}-paper">Paper sheet</a>` : ''}</div>`;
/* ---------- the fairground ---------- */
function map() {
  run = null; const goldLeft = BOOTHS.find(b => S.won[b.id] && !S.gold[b.id]), late = BOOTHS.find(b => due(b.id)), next = BOOTHS.find(b => b.open && !has(b.id));
  show(`<div class="hero">${fairScene(wins())}<div class="t"><p>Reasoning practice, grades 3\u20135</p><h1>The Figure-It-Out Fair</h1><p class="sub">Every booth has a rule hiding in it. Find it, and you light up the fair.</p><button class="btn" id="go">${late ? 'Quick check: ' + late.name : !next ? (goldLeft ? 'Go for gold: ' + goldLeft.name : 'Play a booth again') : !S.welcomed ? 'Come on in' : S.runs[next.id] ? 'Keep going: ' + next.name : 'Next booth: ' + next.name}</button></div></div>
  <section class="ground"><h2 class="sr">Pick a booth</h2><div class="booths">${BOOTHS.map((b, i) => {
    if (!b.open) return `<div class="booth shut">${awning('#6c4a68', 1)}<div class="in"><b>${b.name}</b><span class="st">${b.part}. Opening soon</span></div></div>`;
    const r = S.runs[b.id], w = S.won[b.id], st = due(b.id) ? 'Time for a quick check' : S.polish[b.id] ? 'Ribbon needs a polish' : w ? (S.stuck[b.id] ? 'Ribbon won, and it stuck' : 'Ribbon won') : r && /ribbon/.test(r.phase) ? 'Ready for the ribbon' : b.part;
    return `<button class="booth${next === b ? ' next' : ''}" data-b="${b.id}">${awning(ACC[b.part])}<span class="in"><b>${b.name}</b>${w ? `<span class="tag">${S.gold[b.id] ? 'Gold ribbon' : 'Ribbon'}</span>` : next === b ? `<span class="tag">${r ? 'Keep going' : 'Start here'}</span>` : '<span></span>'}<span class="bl"><span class="sr">${bulbSay(r)}</span>${fills(r).map(f => bulb(f, 1)).join('')}</span><span class="st">${st}</span><span class="art">${BOOTHART[b.id]}</span><span class="st" style="grid-column:1/-1">${b.blurb}</span></span></button>`;
  }).join('')}</div><div class="under row"><span>${wins()} of 9 cars lit on the wheel.</span><button class="btn two" id="hello">Hear the welcome again</button></div>${forClass('')}</section>`);
  window.spin = false;
  const enter = id => due(id) ? checkBack(id) : goIn(id);
  $('#go').onclick = () => { if (!late && !next && goldLeft) return gold(goldLeft.id); const id = (late || next || BOOTHS[0]).id; if (!S.welcomed) play('welcome', () => { S.welcomed = 1; save(); map(); }); else enter(id); };
  on('[data-b]', e => S.welcomed ? enter(e.dataset.b) : play('welcome', () => { S.welcomed = 1; save(); enter(e.dataset.b); }));
  $('#hello').onclick = () => play('welcome', () => { S.welcomed = 1; save(); map(); });
}

/* ---------- a booth ---------- */
const bulbSay = r => `${r ? r.lit.filter(Boolean).length : 0} of 3 bulbs lit${r && r.phase === 'practice' && r.fill ? `, and the next one is ${r.fill} of 3 full` : ''}`;
const frame = (b, inner, can) => `<div class="stand" style="--accent:${ACC[b.part]}">${awning(ACC[b.part])}<div class="board"><div class="top"><div><h1 class="nm">${b.name}</h1>${can ? `<div class="can">${can}</div>` : ''}</div><div class="bulbs" role="img" aria-label="${bulbSay(run)}">${fills(run).map(f => bulb(f)).join('')}</div></div>${inner}</div></div>`;
function goIn(id) {
  const b = booth(id); run = S.runs[id] || null; const w = has(id);
  show(frame(b, `<div class="mid"><div><p class="lead">${b.blurb}</p><ul class="cans">${b.can.map((c, i) => `<li>${bulb(fills(run)[i], 1)}<span>${c}</span></li>`).join('')}</ul><div class="row">${run && !w ? `<button class="btn" id="cont">Keep going</button><button class="btn two" id="watch">Watch how it works</button>` : `<button class="btn" id="watch">Watch how it works</button><button class="btn two" id="cont">${w ? 'Play it again' : 'Skip to the practice'}</button>${w ? '<button class="btn two" id="gold">Gold round</button>' : ''}`}</div></div>${w ? ribbonArt(ACC[b.part]) : jodi('happy')}</div>${forClass(id)}`));
  const start = () => { if (!run || w) { run = newRun(id); S.runs[id] = run; save(); } resume(); };
  if (w) $('#gold').onclick = () => gold(id); $('#cont').onclick = start; $('#watch').onclick = () => play(id, start);
}
function resume() { if (run.phase === 'ribbon-ready' || run.phase === 'ribbon') return ribbonIntro(); if (run.phase === 'done') return done(); ask(); }

/* ---------- animated explainer ---------- */
/* `box`: draw it there and not on the page (the board of a live class, live.js). */
function play(id, then, box) {
  const I = INTROS[id], b = booth(id) || { part: 'Words', name: I.title }, n = I.lines.length; let A = AUDIO[id], au = A ? new Audio(A.src) : null, i = 0, t0 = 0, t = 0, going = !still || !!A, raf = 0, last = 0;
  const at = box || app, dur = k => A ? ((A.starts[k + 1] ?? A.end) - A.starts[k]) * 1000 : 1500 + I.lines[k][0].split(' ').length * 430;
  const inner = `<div class="stage"></div><div class="say">${jodi('avatar')}<span></span></div><div class="row"><button class="btn two" id="prev">Back</button><button class="btn two" id="pp"></button><div class="dots" aria-hidden="true">${I.lines.map(() => '<i></i>').join('')}</div><button class="btn" id="nx">Next</button></div>`;
  if (box) box.innerHTML = `<div class="play fair-film" style="--accent:${ACC[b.part]}">${inner}</div>`;
  else show(`<div class="stand" style="--accent:${ACC[b.part]}">${awning(ACC[b.part])}<div class="board play"><div class="top"><div><h1 class="nm">${I.title}</h1></div><button class="btn two" id="skip">Skip</button></div>${inner}</div></div>`);
  if (au) au.muted = !Voice.on; Voice.now = au; Voice.draw();
  /* with sound, the picture follows her words: cues are [second in the recording, how far along the picture is] */
  const along = () => { if (!A) return t / dur(i); const c = A.starts[i] + t / 1000, q = A.cues && A.cues[i]; if (!q) return (c - A.starts[i]) / Math.max(.3, A.ends[i] - A.starts[i]); const k = q.findIndex(x => x[0] > c); if (k < 0) return q[q.length - 1][1]; if (!k) return q[0][1]; const [a, u] = q[k - 1], [b2, w] = q[k]; return u + (w - u) * (c - a) / (b2 - a); };
  const stage = $('.stage'), draw = () => { stage.innerHTML = I.lines[i][1](still ? 1 : Math.max(0, Math.min(1, along()))); };
  const line = () => { const cap = $('.say span'); cap.textContent = I.lines[i][0]; if (!au || au.muted) (box ? $('#ll-say').textContent = I.lines[i][0] : live(I.lines[i][0])); at.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k <= i)); $('#prev').disabled = !i; if (box) $('#nx').disabled = i === n - 1; $('#nx').textContent = i === n - 1 && !box ? (id === 'welcome' ? 'Let\u2019s go' : 'My turn') : 'Next'; t = 0; draw(); };
  const lab = () => { const b = $('#pp'); if (b) b.textContent = going ? 'Pause' : 'Play'; };
  const tick = ts => { raf = requestAnimationFrame(tick); if (!last) last = ts; const d = ts - last; if (d < 30) return; last = ts; if (!going) return; if (au) { const c = au.currentTime, k = A.starts.findLastIndex(x => x <= c + .02); if (k > i) { i = k; line(); } t = (c - A.starts[i]) * 1000; draw(); if (au.ended) { going = false; lab(); } return; } t += Math.min(d, 100); draw(); if (t > dur(i) + 700) { if (i < n - 1) { i++; line(); } else { going = false; lab(); } } };
  if (still && !au) $('#pp').hidden = true; else raf = requestAnimationFrame(tick);
  const seek = () => { if (au) { au.currentTime = A.starts[i]; if (going || au.ended) { going = true; au.play().catch(() => { if (au) { going = false; lab(); } }); lab(); } } };
  stopAnim = () => { cancelAnimationFrame(raf); if (au) au.pause(); Voice.now = null; };
  $('#pp').onclick = () => { if (!going && i === n - 1 && (au ? au.ended : t >= dur(i))) { i = 0; line(); if (au) au.currentTime = 0; } going = !going; if (au) going ? au.play().catch(() => { if (au) { going = false; lab(); } }) : au.pause(); lab(); };
  $('#nx').onclick = () => { if (i === n - 1) return then(); i++; line(); seek(); }; $('#prev').onclick = () => { i--; line(); seek(); }; if (!box) $('#skip').onclick = then;
  if (au) au.addEventListener('error', () => { au = null; A = null; last = 0; Voice.now = null; Voice.broken(); if (still) { cancelAnimationFrame(raf); $('#pp').hidden = true; } else going = true; lab(); }, { once: true });
  lab(); line(); if (au) au.play().catch(() => { if (au) { going = false; lab(); } });
}

/* ---------- asking ---------- */
const obj = () => run.phase === 'ribbon' ? run.ribbon.plan[run.ribbon.i] : run.obj;
const help = () => run.phase === 'ribbon' ? 0 : run.help;
function ask() {
  const b = booth(run.lesson), used = usedOf(run.lesson); const tag = [run.phase, obj(), help(), run.phase === 'ribbon' ? run.ribbon.i : ''].join();
  if (run.cur && run.cur.tag === tag) item = run.cur; else { item = makeItem(run.lesson, R, obj(), used, run.phase === 'ribbon' && !(run.check === 'gold' && run.ribbon.i % 2)); item.tag = tag; item.at = Date.now(); run.cur = item; } used.keep(); save();
  if (help() === 2) { together(); $('#again').hidden = false; return; }
  const where = run.check === 'gold' ? `Gold round, ${run.ribbon.i + 1} of 5. The hardest ones here.` : run.check ? `Quick check, ${run.ribbon.i + 1} of 3` : run.phase === 'ribbon' ? `Ribbon round, ${run.ribbon.i + 1} of 5. No hints this time.` : b.can[run.obj];
  show(frame(b, `<div id="q"></div><div id="fb"></div>`, where), '.q-focus'); $('#again').hidden = run.phase === 'ribbon';
  ({ words: askWord, numbers: askNum, shapes: askFold, ...ASK2 })[run.lesson]();
  const q = $('#q .q'); if (q) { q.tabIndex = -1; q.style.outline = 'none'; q.style.boxShadow = 'none'; q.focus({ preventScroll: true }); }
}
const optBtns = (o, cls = '') => `<div class="opts ${cls}">${o.map(x => `<button class="opt">${esc(x.t)}</button>`).join('')}</div>`;
const GOLDC = '#8f6a00';
const nudge = (text, m, t) => { item.first = { m, t, s: (Date.now() - (item.at || Date.now())) / 1000 }; save(); $('#fb').innerHTML = `<div class="fb">${jodi('thinkA')}<div><strong>One more look.</strong>${text}</div></div>`; live('One more look. ' + text.replace(/<[^>]+>/g, '')); $('.fb').scrollIntoView({ block: 'nearest' }); };
/* first miss: say what to check and let them try again. Second pick: show it all. Only the first pick counts. */
function choose(cb, nudged) {
  on('.opt', (e, i) => {
    const o = item.opts[i], again = !!item.first, mark = (x, t) => { x.insertAdjacentHTML('beforeend', `<small>${t}</small>`); if (x.hasAttribute('aria-label')) x.setAttribute('aria-label', x.getAttribute('aria-label') + '. ' + t); };
    if (!o.ok && !again && run.phase !== 'ribbon') { e.classList.add('pick'); e.disabled = true; mark(e, 'You picked this'); item.holes = o.holes; nudged && nudged(o); nudge(nudgeSay(o.m, o), o.m, o.t); const nx = app.querySelector('.opt:not(:disabled)'); if (nx) nx.focus({ preventScroll: true }); return; }
    app.querySelectorAll('.opt').forEach((x, k) => { x.disabled = true; if (item.opts[k].ok) { x.classList.add('yes'); mark(x, 'This one works'); } }); if (!o.ok) { e.classList.add('pick'); mark(e, 'You picked this'); item.holes = item.holes || o.holes; }
    item.lastT = o.t; Object.defineProperty(item, 'last', { value: e, configurable: true, enumerable: false }); cb(o);
  });
}
function nudgeSay(m, o) {
  if (ASK2[run.lesson]) return nudge2(m, o);
  if (run.lesson === 'words') { const say = `Say it out loud: \u201c${o.full}\u201d`;
    if (item.kind === 'say') return { loose: 'That\u2019s true, but does it say <b>how</b> they go together?', some: 'That can happen. Is it the main way they go together?', back: 'Those are the right words. Check which one comes first.' }[m];
    if (m === 'flip') return `Right words. Now check the order. ${say}`;
    if (m === 'tempt') return 'That one\u2019s tempting. Can your sentence say more about <b>how</b> the first pair goes together?';
    return run.help ? `${say} Does that hold up?` : 'What\u2019s your sentence for the first pair? Try the same sentence with your word.'; }
  if (run.lesson === 'numbers') return run.help ? 'Read the jumps out loud. What comes next?' : 'I marked the first jump for you. Work out the rest before you pick.';
  return { slide: 'Those holes slid across. A fold flips over, like a mirror.', missing: 'The punch went through every layer. Does every hole have its twin?', axis: 'Good, twins. Now check which way the fold runs.', extra: 'That\u2019s more holes than the punch made.', spot: 'Start with the hole you can see. Which square was it punched in?', place: 'Count the squares from each hole to the fold. Its twin is just as far on the other side.' }[m];
}
const long = w => w.length > 10 ? ' xl' : w.length > 7 ? ' lg' : '';
const shelf = (a, p, b, lit) => `<div class="shelf"><div class="sgn${long(a)}">${a}</div><div class="plank${lit ? ' on' : ''}">${p}</div><div class="sgn${long(b)}${b === '?' ? ' blank' : ''}">${b}</div></div>`;
function askWord() {
  const k = item.kind, h = help();
  if (k === 'say') $('#q').innerHTML = `<p class="q">Which sentence says how they go together?</p>${shelf(item.a, 'How do they go together?', item.b)}${h ? '<p class="hint"><b>Hint:</b> look for the one that explains <b>how</b>, not just something that\u2019s true.</p>' : ''}${optBtns(item.opts, 'w')}`;
  else if (k === 'pair') $('#q').innerHTML = `<p class="q">Which pair goes together the same way?</p>${shelf(item.a, h ? item.s1 : 'Say how they go together', item.b, h)}${optBtns(item.opts, 'p')}`;
  else $('#q').innerHTML = `<p class="q">Which word goes with <em>${item.c}</em> the same way?</p>${shelf(item.a, h ? item.s1 : 'Say how they go together', item.b, h)}${shelf(item.c, h ? 'Use the same sentence' : '', '?')}${h && k === 'tight' ? '<p class="hint"><b>Hint:</b> if two answers seem to fit, make your sentence say more.</p>' : ''}${optBtns(item.opts)}`;
  choose(o => {
    const pl = app.querySelectorAll('.plank'); if (k === 'say') { pl[0].textContent = item.right; pl[0].classList.add('on'); } else { pl[0].textContent = item.s1; pl[0].classList.add('on'); if (pl[1]) { pl[1].textContent = item.right; pl[1].classList.add('on'); const s = app.querySelector('.sgn.blank'); s.textContent = item.ans; s.className = 'sgn' + long(item.ans); } }
    feedback(o.ok, o.m, wordSay(o));
  });
}
function wordSay(o) {
  const Q = s => `\u201c${s}\u201d`;
  if (o.ok) return item.kind === 'say' ? `It says how they go together, so you can use it on a new pair.` : `Same sentence, both times. ${item.right}`;
  if (item.kind === 'say') return { loose: `That\u2019s true, but it doesn\u2019t say how they go together.`, some: `That can happen, but it isn\u2019t the main way they go together.`, back: `Those are the right words, turned around.` }[o.m];
  const try1 = `${Q(o.full)} doesn\u2019t hold up.`;
  if (item.kind === 'pair') return o.m === 'flip' ? `Right words, turned around. ${try1} The order matters.` : `Those two go together, just not the same way. ${try1}`;
  return { near: `<em>${o.t}</em> goes with <em>${item.c}</em>, just not the same way. ${item.right}`, same: `<em>${o.t}</em> and <em>${item.c}</em> are alike, but not in the same way. ${item.right}`, first: `<em>${o.t}</em> goes with the first pair. Now we\u2019re over on <em>${item.c}</em>. ${item.right}`, flip: `${item.loose} ${item.right}`, tempt: `${item.loose} ${item.right}` }[o.m];
}
function askNum() {
  const h = help(); $('#q').innerHTML = `<p class="q">What number comes next?</p><div id="tw">${towerSVG(item.shown, item.jumps, { show: h ? item.shown.length - 1 : 0, arcs: h, flat: !h && (run.phase === 'ribbon' || run.fill === 2) })}</div>${h ? '<p class="hint"><b>Hint:</b> the jumps are showing. What will the next jump be?</p>' : ''}${optBtns(item.opts)}`;
  choose(o => { $('#tw').innerHTML = towerSVG(item.shown, item.jumps, { show: 9, last: item.ans }); feedback(o.ok, o.m, numSay(o)); }, () => { $('#tw').innerHTML = towerSVG(item.shown, item.jumps, { show: run.help ? item.shown.length - 1 : 1, arcs: 1 }); });
}
function numSay(o) {
  const s = item.shown, last = s[s.length - 1], j = item.jumps[s.length - 1], pj = item.jumps[s.length - 2], sum = `${last} ${j < 0 ? '\u2212' : '+'} ${Math.abs(j)} = ${item.ans}`;
  const rule = { steady: `Every jump is ${sgn(j)}, so ${sum}.`, turns: `The jumps take turns: ${sgn(item.jumps[0])}, then ${sgn(item.jumps[1])}. It\u2019s ${sgn(j)}\u2019s turn, so ${sum}.`, grow: `The jumps keep changing: ${item.jumps.slice(0, s.length - 1).map(sgn).join(', ')}. Next is ${sgn(j)}, so ${sum}.`, double: `Each number is double the one before. ${last} + ${last} = ${item.ans}.`, half: `Each number is half of the one before. Half of ${last} is ${item.ans}.`, triple: `Each number is three times the one before. ${last} \u00d7 3 = ${item.ans}.`, more: `Double it, then ${item.extra > 0 ? 'add ' + item.extra : 'take away ' + -item.extra}. ${last} + ${last} ${item.extra > 0 ? '+' : '\u2212'} ${Math.abs(item.extra)} = ${item.ans}.`, three: `Three jumps take turns: ${item.jumps.slice(0, 3).map(sgn).join(', ')}. It\u2019s ${sgn(j)}\u2019s turn, so ${sum}.`, two: `Two patterns share the line. Look at every other number: ${s.filter((_, i) => i % 2 === 0).join(', ')}, then ${item.ans}.` }[item.type];
  if (o.ok) return rule;
  return ({ skip: 'That\u2019s two jumps in one go. ', count: 'You\u2019re close. Count that last jump once more. ', back: 'That one goes back the way we came. ', other: 'That used the other jump. ', both: 'That\u2019s both jumps at once. ', samejump: 'That used the last jump again. ', far: 'That jump grew a little too much. ', other2: 'That added the first number again. ', plain2: 'That doubled it, but there\u2019s more to the rule. ', wrongline: 'That follows the other pattern. ', repeat: 'That repeats an earlier jump. ', turn: 'That\u2019s a different jump\u2019s turn. ', calc: 'You\u2019re close. Check your multiplying or halving. ' }[o.m] || '') + rule;
}
const seqPics = () => `<div class="seq">${item.folds.map((f, i) => `<figure>${foldedPic(item, i + 1)}<figcaption>Fold ${item.folds.length > 1 ? i + 1 : ''}<span class="sr">: ${FOLDS[f].say}</span></figcaption></figure>`).join('')}<figure>${foldedPic(item, 9)}<figcaption>Punch<span class="sr">: ${item.punches.map(p => `row ${Math.floor(p[1]) + 1}, column ${Math.floor(p[0]) + 1}`).join(' and ')}</span></figcaption></figure></div>`;
const cellBtns = (marks, dead) => `<div class="cells" role="group" aria-label="The open ticket, 4 rows of 4">${CELLS.map(c => { const m = marks.some(p => key(p) === key(c)), d = dead && dead(c); return `<button data-c="${key(c)}" aria-pressed="${m}" ${d ? 'disabled' : ''} aria-label="Row ${Math.floor(c[1]) + 1}, column ${Math.floor(c[0]) + 1}">${m ? '<i></i>' : ''}</button>`; }).join('')}</div>`;
function wireCells(marks, after) { on('.cells button', e => { const k = e.dataset.c, i = marks.findIndex(p => key(p) === k); if (i < 0) { marks.push(k.split(',').map(n => +n + .5)); e.innerHTML = '<i></i>'; } else { marks.splice(i, 1); e.innerHTML = ''; } e.setAttribute('aria-pressed', i < 0); after(); }); }
function animateOpen(svg, it, from, cb) { /* opens every fold, last one first */
  let i = from, t0 = 0, raf; const D = 850; if (still) { svg.innerHTML = openTicket(it.ans, it.folds.map(k => foldLine(k)).join('')); return cb && cb(); }
  const f = ts => { if (!t0) t0 = ts; const t = (ts - t0) / D; svg.innerHTML = openingFrame(it, i, ease(t)); if (t < 1.15) raf = requestAnimationFrame(f); else if (i > 0) { i--; t0 = 0; raf = requestAnimationFrame(f); } else { svg.innerHTML = openTicket(it.ans, it.folds.map(k => foldLine(k)).join('')); cb && cb(); } };
  raf = requestAnimationFrame(f); const old = stopAnim; stopAnim = () => { cancelAnimationFrame(raf); old && old(); };
}
function askFold() {
  const h = help();
  if (item.kind === 'pick') {
    $('#q').innerHTML = `<p class="q">Which one is the ticket, opened up?</p>${seqPics()}<div class="opts">${item.opts.map((o, i) => `<button class="opt" aria-label="Ticket ${i + 1}: holes at ${o.holes.map(p => `row ${Math.floor(p[1]) + 1} column ${Math.floor(p[0]) + 1}`).join(', ')}"><svg ${T0}>${openTicket(o.holes)}</svg></button>`).join('')}</div>`;
    return choose(o => feedback(o.ok, o.m, foldSay(o.ok, o.m)));
  }
  const marks = h ? item.punches.slice() : [];
  $('#q').innerHTML = `<p class="q">Tap every spot that will have a hole.</p><div class="fold"><div>${seqPics()}${h ? `<p class="hint" style="margin-top:12px"><b>Hint:</b> ${item.folds.length > 1 ? 'the red lines are the folds. Open the last fold first.' : 'the red line is the fold. It works like a mirror.'}</p>` : ''}</div><div><div class="mark"><svg ${T0}>${openTicket([], h ? item.folds.map(k => foldLine(k)).join('') : '')}</svg>${cellBtns(marks)}</div><p class="cap">Your ticket, opened up</p></div></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="chk" ${marks.length ? '' : 'disabled'}>Open it up</button></div>`;
  wireCells(marks, () => { $('#chk').disabled = !marks.length; });
  $('#chk').onclick = () => { const res = judgeMark(item, marks); if (!res.ok) item.holes = item.holes || marks.slice(); if (!res.ok && !item.first && run.phase !== 'ribbon') { nudge(nudgeSay(res.m), res.m, ''); $('.mark svg').innerHTML = openTicket([], item.folds.map(k => foldLine(k)).join('')); $('#chk').textContent = 'Check it again'; return; } const box = $('.mark'); $('#chk').parentNode.remove(); box.querySelector('.cells').remove(); const mine = `<svg ${T0} style="width:100%;max-width:130px">${openTicket(marks)}</svg>`; $('.cap').textContent = 'The real ticket, opening up'; if (!res.ok) $('.seq').insertAdjacentHTML('beforeend', `<figure>${mine}<figcaption>Yours</figcaption></figure>`); animateOpen(box.querySelector('svg'), item, item.folds.length - 1); feedback(res.ok, res.m, foldSay(res.ok, res.m)); };
}
function foldSay(ok, m) {
  const two = item.folds.length > 1, n = item.ans.length, diag = 'DE'.includes(item.folds[0]);
  if (ok) return two ? `Two folds, opened one at a time. That makes ${n} holes.` : `Every hole has a twin, the same distance from the fold.`;
  return { slide: 'Those holes slid across. A fold doesn\u2019t slide, it flips over like a mirror.', missing: two ? `There\u2019s more paper to open. Each fold you open gives every hole a twin, so there are ${n}.` : `The punch went through every layer. Each hole needs a twin, so there are ${n}.`, axis: `You gave them twins. Now check which way the fold runs: ${diag ? 'corner to corner' : 'RL'.includes(item.folds[item.folds.length - 1]) ? 'up and down' : 'side to side'}.`, extra: `That\u2019s more holes than the punch made. There are ${n}.`, spot: `Start with the punched spot and mark that square first. Then find its twin.`, place: `Check how far each hole sits from the fold. Its twin is just as far on the other side.` }[m];
}

const where16 = h => h.map(p => `row ${Math.floor(p[1]) + 1} column ${Math.floor(p[0]) + 1}`).join(', ');
/* ---------- lessons 4 to 9: asking, clues, and what to say back ---------- */
const lq = s => `\u201c${s}\u201d`, list3 = a => `${a[0]}, ${a[1]} and ${a[2]}`, Cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const hoopW = (it, mid, name, won) => `<div class="hoop">${name ? `<div class="tag2">${name}</div>` : ''}<div class="g4 ${mid == null ? 'g3' : 'wd'}">${it.trio.map(w => `<div class="sgn${long(w)}">${w}</div>`).join('')}${mid == null ? '' : `<div class="sgn${long(mid)} blank" ${won ? 'style="background:#1f6a45;color:#fff;box-shadow:none"' : ''}>${mid}</div>`}</div></div>`;
function askGroup() {
  const h = help(), k = item.kind;
  $('#q').innerHTML = `<p class="q">${k === 'name' ? 'Which name fits these three best?' : 'Which word belongs with these three?'}</p><div id="hp">${hoopW(item, k === 'name' ? null : '?', h && k === 'fit' ? Cap(item.name) : h && k === 'tightg' ? `${Cap(item.loose)}\u2026 but tighter` : k === 'name' ? '?' : '')}</div>${h ? `<p class="hint" style="margin-top:12px"><b>Hint:</b> ${k === 'name' ? 'try each name on all three. Then ask what else it would let in.' : k === 'fit' ? 'the group has its name now. Which word is one of them?' : 'two words fit the big name. What else do these three share?'}</p>` : ''}${optBtns(item.opts, k === 'name' ? 'w' : '')}`;
  choose(o => { $('#hp').innerHTML = k === 'name' ? hoopW(item, null, item.name) : hoopW(item, item.opts.find(x => x.ok).t, Cap(item.name), 1); feedback(o.ok, o.m, groupSay(o)); });
}
function groupSay(o) {
  const it = item, all = `They\u2019re all ${lowFirst(it.name).replace(/^birds/, 'birds')}.`, nm = lq(it.name);
  if (o.ok) return it.kind === 'name' ? `${nm} takes in all three, and it keeps most other things out.` : all;
  return { big: `That\u2019s true, but it lets in too many other things. ${nm} is tighter.`, few: `That leaves somebody out. ${nm} takes in all three.`, goeswith: `<em>${o.t}</em> goes with them, but it isn\u2019t one of them. ${all}`, loosefit: o.two ? `<em>${Cap(o.t)}</em> fits ${lq(it.loose + ',')} but not the tighter name. ${all}` : `${it.why} ${all}` }[o.m];
}
const gapS = (s, t, cls = '') => { const p = t == null ? null : t.split(', '); let i = 0; return s.replace(/_/g, () => `<span class="gap ${cls}">${p ? p[Math.min(i++, p.length - 1)] : '?'}<span class="sr">${p ? '' : ' blank'}</span></span>`); };
const markS = (s, w) => w ? s.replace(new RegExp(`(^|[^\\w])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\w])`), '$1<mark>$2</mark>') : s;
function askSent() {
  const h = help(), k = item.kind; $('#q').innerHTML = `<p class="q">${k === 'clue' ? 'Which part helps you most with the blank?' : item.two ? 'Which two words fit?' : 'Which word fits?'}</p><div class="marq" id="mq">${gapS(markS(item.s, h && k === 'turn' ? item.turn : ''))}</div>${h ? `<p class="hint" style="margin-top:12px"><b>Hint:</b> ${k === 'clue' ? 'cover up one part at a time. Which one would you miss the most?' : k === 'turn' ? `${lq(item.turn)} is marked. Does the sentence keep going the same way, or turn around?` : 'read it all the way to the end with each choice in.'}</p>` : ''}${optBtns(item.opts, k === 'clue' ? 'w' : item.two ? 'p' : '')}`;
  choose(o => { $('#mq').innerHTML = gapS(markS(item.s, k === 'clue' ? item.clue : k === 'turn' ? item.turn : ''), item.ans, 'won'); feedback(o.ok, o.m, sentSay(o)); });
}
const turnSay = it => it.turn === 'but' ? `${lq('But')} turns the sentence around.` : `${lq(Cap(it.turn))} keeps it going the same way.`;
function sentSay(o) {
  const it = item; if (o.ok) return it.kind === 'clue' ? `${lq(Cap(it.clue))} is how you know the word is ${lq(it.ans + '.')}` : it.kind === 'turn' ? `${turnSay(it)} So ${lq(it.ans)} fits.` : 'It holds up all the way to the end.';
  return { noclue: `That part doesn\u2019t give you a reason. ${lq(Cap(it.clue))} is what tells you it\u2019s ${lq(it.ans + '.')}`, missturn: `${turnSay(it)} So it\u2019s ${lq(it.ans + '.')}`, nofit: `Nothing in the sentence points to ${lq(o.t + '.')} ${it.kind === 'turn' ? turnSay(it) + ' ' : ''}${lq(Cap(it.ans))} fits all of it.`, halfread: `${it.why} ${lq(Cap(it.ans))} ${it.two ? 'hold' : 'holds'} up to the end.` }[o.m];
}
const machH = (it, o = {}) => { const n = it.ins.length - 1, chip = o.chip; return `<div class="mach" role="group" aria-label="${it.ins.map((a, i) => `${a} goes in, ${i < n ? it.outs[i] : o.val ?? 'blank'} comes out`).join('. ')}">${it.ins.map((a, i) => `<div aria-hidden="true"><span class="nt">${a}</span><span class="gr"><b>${chip && (o.rows == null || i < o.rows) ? chip : '\u2192'}</b></span><span class="nt${i === n ? (o.val != null ? ' won' : ' blank') : ''}">${i < n ? it.outs[i] : o.val ?? '?'}</span></div>`).join('')}</div>`; };
function askMach() {
  const h = help(), it = item, d = it.outs[0] - it.ins[0], add = RUL.add(d), R1 = ruleOf(it), same = it.rt[0] === 'add', other = it.type === 'addlook' ? 'double it' : R1.say;
  const hint = it.obj === 0 ? `the first number ${d > 0 ? 'went up' : 'went down'}. Count how far, then test it on the second pair.` : it.obj === 1 ? `two ideas for the first pair: ${[add.say, other].sort().join(', or ')}. Which one works on the second pair too?` : it.rt[0] === 'halfadd' ? 'cut the first number in half. How far off are you?' : `${it.rt[1] === 2 ? 'double the first number' : 'multiply the first number by ' + it.rt[1]}. How far off are you?`;
  $('#q').innerHTML = `<p class="q">What number goes in the empty box?</p><div id="mh">${machH(it)}</div>${h ? `<p class="hint" style="margin-top:12px"><b>Hint:</b> ${hint}</p>` : ''}${optBtns(it.opts)}`;
  choose(o => { $('#mh').innerHTML = machH(it, { chip: R1.chip, val: it.ans }); feedback(o.ok, o.m, machSay(o)); });
}
function machSay(o) {
  const it = item, R1 = ruleOf(it), rule = `The rule is ${lq(R1.say + ',')} and it works every time. ${R1.work(it.ins[it.ins.length - 1])}.`; if (o.ok) return rule;
  return { wrongway: 'That goes the other way. ', copy: 'That one belongs to a different number. ', count: 'You\u2019re close. ', calc2: 'You\u2019re close. ', onepair: 'That doesn\u2019t work on every pair. ', halfrule: 'That\u2019s only part of the rule. ', flipstep: 'Right first step. The second one goes the other way. ' }[o.m] + rule;
}
const defH = it => it.defs.length ? `<div class="defs">${it.defs.map(([k, s]) => `<span><i class="${k}" aria-hidden="true">${SYMT[k]}</i><span class="sr" style="border:0;padding:0">${SYMW[k]}</span> = ${s.map(x => SYMT[x] && x !== '?' ? `<i class="${x}" aria-hidden="true">${SYMT[x]}</i><em class="sr">${SYMW[x]}</em>` : x).join(' ')}</span>`).join('')}</div>` : '';
const sums = (it, v) => { const e = { ...it.env, '?': v }; return [sideVal(it.L, e), sideVal(it.R, e)]; }, holeL = it => it.L.includes('?'), fullSide = it => sums(it, it.ans)[0];
const leanOf = ([a, b]) => Math.max(-1, Math.min(1, (b - a) / 6)) || 0;
function askBal() {
  const h = help(), it = item, tot = fullSide(it), known = holeL(it) ? it.R : it.L;
  $('#q').innerHTML = `<p class="q">What number makes both sides match?</p>${defH(it)}<div id="bl">${balSVG(it.L, it.R)}</div>${h ? `<p class="hint"><b>Hint:</b> ${it.obj === 2 ? `put ${it.env.S} in for the star first. Then find what the full side is worth.` : known.length > 1 ? `the side with no blank is worth ${tot}.` : `both sides have to be worth ${tot}.`}</p>` : ''}${optBtns(it.opts)}`;
  choose(o => { $('#bl').innerHTML = balSVG(it.L, it.R, { val: it.ans, good: 1, tot: [tot, tot] }); feedback(o.ok, o.m, balSay(o)); }, o => { const s = sums(it, o.v); $('#bl').innerHTML = balSVG(it.L, it.R, { val: o.v, tot: Math.min(...s) < 0 ? null : s, lean: leanOf(s) }); });
}
const BALM = { minusfirst: 'The blank comes first, so work backward.', stop: 'That\u2019s what a whole side is worth.', addall: 'That adds up everything in sight.', count: 'You\u2019re close.', nosym: 'Check what the symbols are worth.', onesym: 'There are two stars on that side.', opmix: 'That sign says times, not plus.' };
const balSay = o => { const it = item, t = fullSide(it); return `${o.ok ? '' : BALM[o.m] + ' '}${o.ok ? `Both sides are worth ${t}.` : `With ${it.ans} in the blank, both sides are worth ${t}.`}`; };
const picOpts = o => `<div class="opts shopts">${o.map((x, i) => `<button class="opt" aria-label="Choice ${i + 1}: ${x.t}">${shPic(x.sh)}</button>`).join('')}</div>`;
const hoopS = (it, mid, name) => `<div class="hoop">${name ? `<div class="tag2">${name}</div>` : ''}<div class="g4">${it.trio.map(o => `<div class="pt">${shPic(o, 1)}</div>`).join('')}<div class="pt ${mid ? 'won' : 'q0'}">${mid ? shPic(mid, 1) : '?'}</div></div></div>`;
const allSay = it => `All three ${it.rule.map(featSay).join(', and they ')}.`;
function askShg() {
  const h = help(); $('#q').innerHTML = `<p class="q">Which one belongs with these three?</p><div id="hp">${hoopS(item)}</div>${h ? `<p class="hint" style="margin-top:12px"><b>Hint:</b> ${item.obj === 2 ? 'they share two things. Find one, then keep looking.' : 'check one thing at a time: the kind of shape, what\u2019s inside it, and the beads (the little circles underneath).'}</p>` : ''}${picOpts(item.opts)}`;
  choose(o => { $('#hp').innerHTML = hoopS(item, item.opts.find(x => x.ok).sh); feedback(o.ok, o.m, shgSay(o)); });
}
const shgSay = o => `${o.ok ? '' : { loud: `Only two of them ${featSay(item.loud || 'n0')}. `, lookalike: 'That looks like one of them, but it isn\u2019t the same in the way that counts. ', onefeat: 'That has one of the things they share, not both. ', offone: 'That\u2019s off by a little. ', nofeat: '' }[o.m]}${allSay(item)}`;
const quiltH = (it, val) => `<div class="qt" style="grid-template-columns:repeat(${it.N},auto);--c:${it.N === 2 ? 'clamp(92px,17vh,132px)' : 'clamp(70px,12.5vh,96px)'}">${it.grid.flat().map((o, i) => i === it.N * it.N - 1 ? `<div class="pt ${val ? 'won' : 'q0'}">${val ? shPic(o, 1) : '?'}</div>` : `<div class="pt">${shPic(o, 1)}</div>`).join('')}</div>`;
function askQuilt() {
  const h = help(); $('#q').innerHTML = `<p class="q">Which patch finishes the quilt?</p><div class="qwrap"><div id="qp">${quiltH(item)}</div><div>${h ? `<p class="hint"><b>Hint:</b> ${item.obj < 2 ? 'look at the top row. Say everything that changes from the first patch to the second.' : 'go across one row. What stays the same? Then go down one column.'}</p>` : ''}${picOpts(item.opts)}</div></div>`;
  choose(o => { $('#qp').innerHTML = quiltH(item, 1); feedback(o.ok, o.m, quiltSay(o)); });
}
const FNN = { solid: 'solid', stripe: 'striped', empty: 'empty', dots: 'dotted' }, KN = { n: 'shape', f: 'inside', b: 'number of beads' }, nBeads = (n, m) => `${n} ${m || ''}${n === 1 ? 'bead' : 'beads'}`;
const changeBits = it => { const a = it.grid[1][0], b = it.ans, L = []; if (a.s !== b.s) L.push(b.s === 1 ? 'gets smaller' : 'gets bigger'); if (a.f !== b.f) L.push(`turns ${FNN[b.f]}`); if (a.b !== b.b) L.push(`gets ${nBeads(b.b - a.b, a.b ? 'more ' : '')}`); return L; };
function acrossSay(it) {
  if (it.N === 2) return `Going across, each shape ${changeBits(it).join(' and ')}.`; const w = it.how;
  if (w.t === 'spin') return `Going across, the arrow makes a quarter turn to the ${w.d}.`; if (w.t === 'count') return `Going across, each patch gets ${nBeads(w.up, 'more ')}.`; if (w.t === 'latin') return `Every row has the same three ${w.f === 'latin' ? 'shapes and the same three insides' : 'shapes'}, in a different order.`;
  const c = Object.keys(w).find(k => w[k] === 'col'), d = Object.keys(w).find(k => w[k] === 'row'); return `Going across, the ${KN[c]} changes and the ${KN[d]} stays the same.`;
}
const quiltWhy = it => `${acrossSay(it)} ${it.N === 2 ? `The bottom row is ${SHN[it.ans.n]}s.` : it.how.t === 'count' ? 'The shape stays the same.' : it.how.t === 'spin' ? 'The inside stays the same.' : it.how.t === 'latin' ? (it.how.b ? 'Going down, the beads stay the same.' : 'Find what this row hasn\u2019t used yet.') : (() => { const w = it.how, c = Object.keys(w).find(k => w[k] === 'col'), d = Object.keys(w).find(k => w[k] === 'row'); return `Going down, the ${KN[d]} changes and the ${KN[c]} stays the same.`; })()}`;
const quiltSay = o => `${o.ok ? '' : { nochange: 'That one is already in this row. ', wrongrow: 'That doesn\u2019t match the rest of its row. ', onechange: 'That catches one change and misses the other. ', toofar: 'That goes one step too far. ', badchange: 'Something does change, just not like that. ', repeatp: 'This row already used that one. ', spinoff: 'Follow the turn one more time. ' }[o.m]}${quiltWhy(item)}`;
/* first miss: a clue about that exact mix-up */
function nudge2(m, o) {
  const it = item;
  if (it.lesson === 'npuzzle') { const s = sums(it, o.v); const lines = { stop: 'That\u2019s what one side is worth. The blank only has to make up the rest.', minusfirst: `The blank comes first here. What number, take away ${it.L[2]}, leaves ${it.R[0]}?`, addall: 'You added it all together. The two sides have to match.', count: 'So close.', nosym: 'Check what the symbols are worth.', onesym: 'Look again. There are two stars.', opmix: 'Look at the sign. It says times.' }; return lines[m] + (Math.min(...s) < 0 ? '' : ` With ${o.v} in there, it\u2019s ${s[0]} on one side and ${s[1]} on the other.`); }
  return { big: 'That\u2019s true of all three. What else would it let in? Look for a tighter name, one that lets in fewer things.', few: 'Try that name on each word, one at a time. Does it fit all three?', goeswith: `Does <em>${o.t}</em> go with them, or is it one of them?`, loosefit: `That works if the name is ${lq(it.loose + '.')} Can you make the name tighter?`,
    noclue: 'Does that part give you a reason to pick a word?', missturn: `Find the word ${lq(it.turn + '.')} Does the sentence keep going the same way there, or turn around?`, nofit: `What in the sentence tells you it\u2019s ${lq(o.t + '?')} Find the clue.`, halfread: 'That fits part of the sentence. Read it all the way to the end.',
    wrongway: 'That\u2019s the right size jump. Check which way it goes.', copy: 'That number already came out for something else. What does the rule do to this one?', count: 'You\u2019re close. Work that last one out again.', calc2: 'You\u2019re close. Work it out one more time.', onepair: 'Try that idea on every pair. Does it work each time?', halfrule: 'That\u2019s one step. Try it on the first pair. Are you there yet?', flipstep: 'Good first step. Does the second step go up or down?',
    loud: 'Two of them have that. Check the third one.', lookalike: 'It looks a lot like one of them. What do all three have?', onefeat: 'You found one thing they share. There\u2019s another one.', offone: it.rule && it.rule[0] === 'match' ? 'Count the beads. Then count the sides.' : 'Look at the shape inside. Then look at the shape outside.', nofeat: 'Pick one thing that all three have. Does this one have it?',
    nochange: 'That one is already in this row. What changes as you go across?', wrongrow: 'Look at the rest of this row. What stays the same?', onechange: 'You caught one change. There\u2019s one more.', toofar: 'Good eye for what changes. Count how much it changes.', badchange: 'Look at the top row again. What does the first patch turn into?', repeatp: 'This row already has that. What hasn\u2019t it used yet?', spinoff: 'Follow the arrow across the top row. How far does it turn each time?' }[m];
}
/* ---------- one together, with Jodi ---------- */
const focusQ = () => { const q = $('#q .q'); q.tabIndex = -1; q.style.outline = 'none'; q.style.boxShadow = 'none'; q.focus({ preventScroll: true }); };
function yesNo(list, q, pic, why, first, yes, no) {
  let i = 0; const go = () => { const o = list[i]; $('#q').innerHTML = `<p class="q">${q}</p>${pic(o)}<div class="opts p"><button class="opt" data-v="1">${yes}</button><button class="opt" data-v="">${no}</button></div>`; if (i) $('#fb').innerHTML = ''; else tell(first); focusQ();
    on('.opt', e => { const right = !!e.dataset.v === !!o.ok; app.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (!!x.dataset.v === !!o.ok) { x.classList.add('yes'); x.insertAdjacentHTML('beforeend', '<small>Right answer</small>'); } }); if (!right) { e.classList.add('pick'); e.insertAdjacentHTML('beforeend', '<small>You picked this</small>'); } tell(`<strong>${right ? 'I see it that way too.' : 'Not this time.'}</strong>${why(o)}`, i < list.length - 1 ? 'Next one' : 'I\u2019ve got it', () => { i++; i < list.length ? go() : finishTog(); }); if (!right) $('#fb img').src = JODI.thinkA; }); }; go();
}
const trioOf = () => { const g = item.opts.find(o => o.ok), b = item.opts.filter(o => !o.ok).sort((x, y) => ['loosefit', 'missturn', 'halfread'].includes(y.m) - ['loosefit', 'missturn', 'halfread'].includes(x.m)).slice(0, 2); return shuffle(R, [g, ...b]); };
function togGroup() { const n = item.kind === 'name'; yesNo(trioOf(), n ? 'Is this a good name for all three?' : 'Is this one of them?', o => n ? hoopW(item, null, o.t) : hoopW(item, o.t, Cap(item.name)), groupSay, n ? 'A good name fits all three. And it doesn\u2019t let in half the world.' : 'I gave the group its name this time. Check each word against it.', n ? 'Yes, good name' : 'Yes, it belongs', n ? 'No, not quite' : 'No, it doesn\u2019t'); }
function togSent() { const c = item.kind === 'clue'; yesNo(trioOf(), c ? 'Does this part tell you what goes in the blank?' : 'Does the whole sentence hold up?', o => `<div class="marq">${c ? gapS(markS(item.s, o.t)) : gapS(markS(item.s, item.kind === 'turn' ? item.turn : ''), o.t)}</div>`, o => c && o.ok ? `That\u2019s how you know it\u2019s ${lq(item.ans + '.')}` : c ? 'That part doesn\u2019t give you a reason.' : sentSay(o), c ? 'Not every word is a clue. Let\u2019s check them one part at a time.' : 'Read it out loud, all the way to the end.', c ? 'Yes, that helps' : 'Yes, it holds up', c ? 'No, it doesn\u2019t' : 'No, it falls apart'); }
function pickStep(q, html, ops, first, done, cls = '', pics, side) { /* ops: {t, ok, why, sh} */
  $('#q').innerHTML = `<p class="q">${q}</p>${side ? `<div class="qwrap">${html}<div>` : html}${pics ? picOpts(ops) : `<div class="opts ${cls}">${ops.map(o => `<button class="opt">${o.t}</button>`).join('')}</div>`}${side ? '</div></div>' : ''}`; first ? tell(first) : $('#fb').innerHTML = ''; focusQ();
  on('.opt', (e, i) => { const o = ops[i]; if (!o.ok) { e.disabled = true; e.classList.add('pick'); e.insertAdjacentHTML('beforeend', '<small>You picked this</small>'); const nx = app.querySelector('.opt:not(:disabled)'); if (nx) nx.focus({ preventScroll: true }); return tell(o.why || 'Not that one. Look again.'); } app.querySelectorAll('.opt').forEach(x => { x.disabled = true; }); e.classList.add('yes'); done(e); });
}
function togMach() {
  const it = item, R1 = ruleOf(it), n = it.ins.length - 1, d1 = it.outs[0] - it.ins[0], d2 = it.outs[1] - it.ins[1], c = it.ins[n], pool = [RUL.add(d1), RUL.add(d2), RUL.mul(2), RUL.add(d1 + 1), RUL.add(-d1)], bad = []; pool.forEach(z => { if (bad.length < 2 && z.say !== R1.say && !it.ins.slice(0, n).every((a, i) => z.f(a) === it.outs[i]) && !bad.some(q => q.say === z.say)) bad.push(z); });
  pickStep('Which rule works on every pair?', machH(it), shuffle(R, [{ t: Cap(R1.say), ok: 1 }, ...bad.map(z => { const k = it.ins.slice(0, n).findIndex((a, i) => z.f(a) !== it.outs[i]), a = it.ins[k]; return { t: Cap(z.say), why: `Try it on ${a}. ${z.work(a)}, but the machine says ${it.outs[k]}.` }; })]), 'Don\u2019t look for the answer yet. Find the rule, and test it on each pair.', () => tell(`That works every time. ${R1.work(it.ins[0])}. ${R1.work(it.ins[1])}.`, 'Use it', () => {
    pickStep(`Now send in ${c}. What comes out?`, machH(it, { chip: R1.chip }), shuffle(R, [it.opts.find(o => o.ok), ...it.opts.filter(o => !o.ok).slice(0, 2)]).map(o => ({ ...o, why: `The rule is ${lq(R1.say)}. Do that to ${c}.` })), '', () => { $('.mach').outerHTML = machH(it, { chip: R1.chip, val: it.ans }); tell(`${R1.work(c)}.`, 'I\u2019ve got it', finishTog); }, 'n3'); }), 'c3');
}
function togBal() {
  const it = item, tot = fullSide(it), kn = holeL(it) ? it.R : it.L, near = [...new Set([tot + 1, tot - 1, tot + 2, tot + it.ans])].filter(v => v > 0 && v !== tot).slice(0, 3), sub = kn.map(x => it.env[x] ?? x);
  pickStep(kn.length > 1 ? 'How much is the side with no blank worth?' : 'How much does each side have to be worth?', defH(it) + `<div>${balSVG(it.L, it.R)}</div>`, shuffle(R, [tot, ...shuffle(R, near).slice(0, 2)]).map(v => ({ t: String(v), ok: v === tot, why: kn.length > 1 ? `Work out ${sideTxt(sub)}.` : 'One side already tells you.' })), it.defs.length ? 'Start with what you know. Put the number in for the symbol.' : 'Start with the side that\u2019s all filled in.', () => tell(kn.length > 1 ? `That side is worth ${tot}. So the other side has to be worth ${tot} too.` : `Right. Both sides have to be worth ${tot}.`, 'Next', () => {
    const L0 = it.L.map(x => x === '?' ? x : it.env[x] ?? x), R0 = it.R.map(x => x === '?' ? x : it.env[x] ?? x);
    pickStep(`What makes the other side worth ${tot}?`, `<div id="bl">${balSVG(L0, R0)}</div>`, shuffle(R, [it.opts.find(o => o.ok), ...it.opts.filter(o => !o.ok).slice(0, 2)]).map(o => { const s = sums(it, o.v); return { ...o, why: Math.min(...s) < 0 ? `That\u2019s too small. The blank comes first.` : `With ${o.v}, that side is worth ${holeL(it) ? s[0] : s[1]}. It has to be ${tot}.` }; }), '', () => { $('#bl').innerHTML = balSVG(L0, R0, { val: it.ans, good: 1, tot: [tot, tot] }); tell(`${tot} and ${tot}. It balances.`, 'I\u2019ve got it', finishTog); }, 'n3'); }), 'n3');
}
function togShg() {
  const it = item, right = `They ${it.rule.map(featSay).join(', and they ')}`, com = common(it.trio), part = [...new Set(it.trio.flatMap(shFeat))].filter(k => k !== 'f-' && k !== 'b0' && !com.includes(k) && !['less', 'round', 'match', 'nest', 'more'].includes(k)).map(k => [k, it.trio.filter(o => shFeat(o).includes(k)).length]).sort((a, b) => b[1] - a[1]).slice(0, 2);
  pickStep('What\u2019s true of all three?', hoopS(it), shuffle(R, [{ t: right, ok: 1 }, ...part.map(([k, n]) => ({ t: 'They ' + featSay(k), why: `Only ${n === 1 ? 'one' : 'two'} of them. It has to be all three.` }))]), 'Point to each shape and say what you see. Then find what\u2019s true every time.', () => tell('Yes, every one of them.', 'Next', () => pickStep('So which one belongs?', hoopS(it, null, right), it.opts.map(o => ({ ...o, why: it.rule.length > 1 ? 'It has to have both things.' : `Check it. They ${it.rule.map(featSay).join(', and they ')}.` })), '', () => tell(allSay(it), 'I\u2019ve got it', finishTog), '', 1)), 'c3');
}
function togQuilt() {
  const it = item, right = acrossSay(it), bits = it.N === 2 ? changeBits(it) : [], w = it.how, wrong = it.N === 2 ? (bits.length > 1 ? bits.map(b => [`Going across, each shape ${b}, and that\u2019s all.`, 'That\u2019s one change. Look for one more.']) : [['Going across, nothing changes.', 'Compare the two patches on top.'], ['Going across, it turns into a new shape.', 'Look at the top row. It\u2019s the same kind of shape both times.']])
    : w.t === 'spin' ? [[`Going across, the arrow makes a quarter turn to the ${w.d === 'left' ? 'right' : 'left'}.`, 'Follow the point of the arrow. Which way does it swing?'], ['Going across, the arrow points the same way.', 'Look at the first two arrows on top.']] : w.t === 'count' ? [[`Going across, each patch gets ${nBeads(3 - w.up, 'more ')}.`, 'Count the beads in the first two patches.'], ['Going across, the beads stay the same.', 'Count the beads in the first two patches.']] : w.t === 'latin' ? [['Every row uses just one shape.', 'Look at the top row. How many shapes?'], ['Every row uses different shapes.', 'Compare the top row and the middle row.']]
    : (() => { const c = Object.keys(w).find(k => w[k] === 'col'), d = Object.keys(w).find(k => w[k] === 'row'); return [[`Going across, the ${KN[d]} changes and the ${KN[c]} stays the same.`, 'That\u2019s what happens going down. Try going across.'], [`Going across, the ${KN[c]} and the ${KN[d]} both change.`, 'One of those stays the same all the way across.']]; })();
  pickStep('What happens as you go across?', `<div>${quiltH(it)}</div>`, shuffle(R, [{ t: right, ok: 1 }, ...wrong.map(([t, why]) => ({ t, why }))]), 'Start at the top left. Look at one patch, then the one next to it.', () => tell('That\u2019s it. Now do the same thing in the last row.', 'Next', () => pickStep('So which patch goes there?', `<div id="qp">${quiltH(it)}</div>`, it.opts.map(o => ({ ...o, why: 'Look at the last row, and go across the same way.' })), '', () => { $('#qp').innerHTML = quiltH(it, 1); tell(quiltWhy(it), 'I\u2019ve got it', finishTog); }, '', 1, 1)), 'w', 0, 1);
}
const ASK2 = { wclass: askGroup, sentence: askSent, nanalog: askMach, npuzzle: askBal, fclass: askShg, matrix: askQuilt }, TOG2 = { wclass: togGroup, sentence: togSent, nanalog: togMach, npuzzle: togBal, fclass: togShg, matrix: togQuilt };
/* ---------- what happens after an answer ---------- */
const NEXTLINE = { filled: r => `This bulb is ${r.fill} of 3 full.`, ready: () => 'Questions with a hint don\u2019t fill the bulb. Now try one without it.', help: r => `${r.was ? `That one slipped, so this bulb is ${r.fill ? r.fill + ' of 3 full' : 'empty for now'}. ` : ''}${r.help === 2 ? 'Let\u2019s do the next one together.' : 'The next one comes with a hint.'}`, 'more-help': () => 'Let\u2019s do the next one together.', together: () => 'Now you try one, with a hint.', 'ribbon-next': r => r.check ? '' : `${r.ribbon.got.filter(Boolean).length} right so far. Four wins it.` };
function feedback(ok, m, text) {
  const fixed = ok && !!item.first; if (item.first) { ok = false; m = item.first.m; }
  $('#again').hidden = true; app.classList.add('answered'); { const pk = [...app.querySelectorAll('.opts .opt.pick')], last = fixed ? null : item.last; app.querySelectorAll('.opts .opt').forEach(x => { if (!x.matches('.yes,.pick') || (pk.length > 1 && x.matches('.pick') && x !== last)) x.remove(); }); } app.querySelectorAll('.hint').forEach(x => x.remove());
answered(ok); run.cur = null; const e = step(run, { ok, m }); save(); const top = $('.bulbs'); if (top) top.setAttribute('aria-label', bulbSay(run)); if (top) top.innerHTML = (run.check || e === 'all-lit' || run.phase === 'ribbon' || run.phase === 'done' ? [1, 1, 1] : e === 'lit' ? run.lit.map(Number) : fills(run)).map(f => bulb(f)).join('');
  const more = (run.check ? '' : (NEXTLINE[e] || (() => ''))(run)), head = fixed ? 'There it is.' : ok ? pickOne(R, ['That holds up.', 'You found the rule.', 'Yes, that\u2019s it.']) : pickOne(R, ['Let\u2019s look at that one.', 'Come look at this with me.', 'Let\u2019s sit with that a second.']);
  $('#fb').innerHTML = `<div class="fb">${jodi(ok || fixed ? 'proudA' : 'thinkA')}<div><strong>${head}</strong>${text}${more ? `<div class="then">${more}</div>` : ''}</div><button class="btn" id="n">Next</button></div>`;
  live(`${head} ${text.replace(/<[^>]+>/g, '')} ${run.lesson === 'shapes' ? 'The holes are at ' + where16(item.ans) + '.' : ''} ${more}`);
  const n = $('#n'); n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  n.onclick = () => after(e);
}
function after(e) {
  if (run.check === 'gold') return run.ribbon.i < 5 ? ask() : goldDone(); if (run.check) return run.ribbon.i < 3 ? ask() : checkDone();
  if (e === 'lit' || e === 'all-lit') return litUp(e); if (e === 'won') return done(); if (e === 'back') return backTo(); if (e === 'break') return rest(); ask();
}
const card = (b, img, h, body, btns) => { show(frame(b, `<div class="mid"><div><h2>${h}</h2>${body}<div class="row" style="margin-top:20px">${btns}</div></div>${img}</div>`), '.mid h2'); };
function litUp(e) {
  const b = booth(run.lesson), i = e === 'all-lit' ? run.lit.length : run.obj, k = run.lastLit = [0, 1, 2].filter(x => run.lit[x]), all = e === 'all-lit';
  card(b, jodi('proud'), all ? 'All three bulbs are lit' : 'You lit a bulb', `<ul class="cans">${b.can.map((c, x) => `<li>${bulb(run.lit[x], 1)}<span>${run.lit[x] ? '<span class="sr">Lit: </span><b>' + c + '</b>' : (x === run.obj && !all ? 'Next: ' : '') + c}</span></li>`).join('')}</ul>`, all ? '<button class="btn" id="a">Go for the ribbon</button>' : '<button class="btn" id="a">Light the next one</button>');
  $('#a').onclick = () => all ? ribbonIntro() : ask();
}
function ribbonIntro() {
  const b = booth(run.lesson); if (run.phase !== 'ribbon') { startRibbon(run, R); save(); }
  card(b, ribbonArt(ACC[b.part]), 'The ribbon round', run.ribbon.i ? `<p class="lead">You\u2019re on question ${run.ribbon.i + 1} of 5, with ${run.ribbon.got.filter(Boolean).length} right so far. Four wins the ribbon.</p>` : `<p class="lead">Five questions, all mixed up, with no hints. Get four and the ribbon is yours. Take all the time you want.</p>`, '<button class="btn" id="a">I\u2019m ready</button>'); $('#a').onclick = ask;
}
function backTo() { const b = booth(run.lesson), n = run.ribbon.got.filter(Boolean).length, off = [0, 1, 2].filter(i => !run.lit[i]), one = off.length === 1; card(b, jodi('encouraging'), n === 3 ? 'So close' : 'A little more practice first', `<p class="lead">You got ${n} of 5. ${one ? 'This bulb needs' : 'These bulbs need'} a little more, and then the ribbon round opens again:</p><ul class="cans">${off.map(i => `<li>${bulb(i === run.obj ? 1 / 3 : 0, 1)}<b>${b.can[i]}</b></li>`).join('')}</ul>`, '<button class="btn" id="a">Back to it</button>'); $('#a').onclick = ask; }
function rest() { const b = booth(run.lesson); run.rested = true; save(); card(b, jodi('encouraging'), 'This one takes a while', `<p class="lead">You\u2019ve stuck with it, and that counts. A break really does help with this kind of thinking. Everything you\u2019ve done is saved.</p>`, '<button class="btn" id="a">Take a break</button><button class="btn two" id="w">Watch it again</button><button class="btn two" id="k">Keep trying</button>'); $('#a').onclick = map; $('#k').onclick = ask; $('#w').onclick = () => play(run.lesson, ask); }
const showed = (r, i) => r.tries[i] ? `${r.own[i]} of ${r.tries[i]} right on your own` : 'You did this one with your class';
function done() {
  const b = booth(run.lesson), first = !S.won[run.lesson]; S.won[run.lesson] = now(); delete S.stuck[run.lesson]; delete S.polish[run.lesson]; if (!S.rec[run.lesson] || run.q) S.rec[run.lesson] = { own: run.own.slice(), tries: run.tries.slice(), got: run.ribbon ? run.ribbon.got.filter(Boolean).length : 0, on: now() }; save(); if (first) ribbonWon(run.lesson); window.spin = true;
  card(b, ribbonArt(ACC[b.part]), 'You won the ribbon!', `<ul class="cans">${b.can.map((c, i) => `<li>${bulb(1, 1)}<span><b>${c}</b><br><span class="note">${showed(run, i)}</span></span></li>`).join('')}</ul><p>Your ribbon lit a car on the Ferris wheel. Come back in a couple of days and we\u2019ll see what stuck.</p>`, '<button class="btn" id="a">See the wheel</button><button class="btn two" id="g">Try the gold round</button>'); $('#a').onclick = map; $('#g').onclick = () => gold(b.id);
}

/* ---------- the gold round: harder than anything in the booth, and always optional ---------- */
function gold(id) {
  run = newRun(id); run.phase = 'ribbon'; run.check = 'gold'; run.lit = [1, 1, 1]; run.ribbon = { plan: [3, 3, 3, 3, 3], i: 0, got: [] }; const b = booth(id);
  card(b, ribbonArt(GOLDC), 'The gold round', '<p class="lead">Five harder ones, with new kinds of rules. Get four and your ribbon turns gold. You can\u2019t lose the one you have.</p>', '<button class="btn" id="a">Let\u2019s try it</button><button class="btn two" id="m">Not now</button>'); $('#a').onclick = ask; $('#m').onclick = map;
}
function goldDone() {
  const b = booth(run.lesson), n = run.ribbon.got.filter(Boolean).length, win = n >= RULE.ribbonPass, id = b.id; if (win) S.gold[id] = now(); save();
  card(b, win ? ribbonArt(GOLDC) : jodi('encouraging'), win ? 'Your ribbon is gold!' : `${n} of 5 on the hardest round`, `<p class="lead">${win ? 'Those were the hardest ones here, and you did them with no hints.' : 'These are meant to be hard. Come back whenever you like.'}</p>`, `<button class="btn" id="a">Back to the fair</button><button class="btn two" id="g">${win ? 'Play gold again' : 'Try gold again'}</button>`); $('#a').onclick = map; $('#g').onclick = () => gold(id);
}

/* ---------- do one together ---------- */
function together() {
  const b = booth(run.lesson); show(frame(b, `<div id="q"></div><div id="fb"></div>`, 'Let\u2019s do this one together'));
  ({ words: togWord, numbers: togNum, shapes: togFold, ...TOG2 })[run.lesson]();
}
const tell = (text, btn, fn, stay) => { $('#fb').innerHTML = `<div class="fb">${jodi('avatar')}<div>${text}</div>${btn ? `<button class="btn" id="n">${btn}</button>` : ''}</div>`; live(text.replace(/<[^>]+>/g, '')); if (btn) $('#n').onclick = fn; if (btn && !stay) { $('#n').focus({ preventScroll: true }); $('#n').scrollIntoView({ block: 'nearest' }); } };
const finishTog = () => { run.cur = null; after(step(run, { ok: true })); save(); };
function togWord() {
  const good = item.opts.find(o => o.ok), bad = item.opts.filter(o => !o.ok).sort((x, y) => (y.m === 'tempt' || y.m === 'flip') - (x.m === 'tempt' || x.m === 'flip')).slice(0, 2), list = shuffle(R, [good, ...bad]), say = item.kind === 'say'; let i = 0;
  const go = () => {
    const o = list[i]; $('#q').innerHTML = `<p class="q">${say ? 'Does this say how they go together?' : 'Does this one hold up?'}</p>${say ? shelf(item.a, o.full, item.b, 1) : item.kind === 'pair' ? shelf(item.a, item.s1, item.b, 1) + `<div class="shelf"><div class="sgn blank">${o.t.split(' \u2192 ')[0]}</div><div class="plank on">${o.full}</div><div class="sgn blank">${o.t.split(' \u2192 ')[1]}</div></div>` : shelf(item.a, item.s1, item.b, 1) + `<div class="shelf"><div class="sgn">${item.c}</div><div class="plank on">${o.full}</div><div class="sgn blank">${o.t}</div></div>`}<div class="opts p"><button class="opt" data-v="1">${say ? 'Yes, it does' : 'Yes, it holds up'}</button><button class="opt" data-v="">${say ? 'No, it doesn\u2019t' : 'No, it falls down'}</button></div>`;
    if (i) $('#fb').innerHTML = ''; else tell(say ? 'A sentence can be true and still not say how two words go together. Check each one.' : 'Read the first sentence. Then see if the same sentence works for the second pair.');
    const q = $('#q .q'); q.tabIndex = -1; q.style.outline = 'none'; q.style.boxShadow = 'none'; q.focus({ preventScroll: true });
    on('.opt', e => { app.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (!!x.dataset.v === !!o.ok) { x.classList.add('yes'); x.insertAdjacentHTML('beforeend', '<small>Right answer</small>'); } }); if (!!e.dataset.v !== !!o.ok) { e.classList.add('pick'); e.insertAdjacentHTML('beforeend', '<small>You picked this</small>'); } const right = !!e.dataset.v === !!o.ok; const why = o.ok ? (say ? 'It says how they go together.' : 'The same sentence works both times.') : say ? { loose: 'It\u2019s true, but it doesn\u2019t say how they go together.', some: 'That can happen, but it isn\u2019t the main way.', back: 'The words are turned around.' }[o.m] : (item.loose && (o.m === 'tempt' || o.m === 'flip')) ? item.loose : 'Read it out loud. It doesn\u2019t make sense.'; tell(`<strong>${right ? 'I see it that way too.' : 'Not this time.'}</strong>${why}`, i < 2 ? 'Next one' : 'I\u2019ve got it', () => { i++; i < 3 ? go() : finishTog(); }); if (!right) $('#fb img').src = JODI.thinkA; });
  }; go();
}
function togNum() {
  const s = item.shown, J = item.jumps, m = s.length - 1; let k = 0;
  const go = () => {
    const isNext = k === m, want = J[k], pool = shuffle(R, [...new Set([want, -want, want + 1, want - 1, ...(k ? [J[k - 1]] : [])])].filter(v => v && v !== want)).slice(0, 2), ops = shuffle(R, [want, ...pool]);
    $('#q').innerHTML = `<p class="q">${isNext ? 'So what will the next jump be?' : `What\u2019s the jump from ${s[k]} to ${s[k + 1]}?`}</p><div id="tw">${towerSVG(s, J, { show: k, hot: k, arcs: 1 })}</div><div class="opts" style="grid-template-columns:repeat(3,minmax(0,1fr))">${ops.map(v => `<button class="opt" data-v="${v}">${sgn(v)}</button>`).join('')}</div>`;
    $('#fb').innerHTML = ''; if (!k) tell('Don\u2019t hunt for the answer yet. Let\u2019s mark the jumps first.');
    else if (isNext) tell(`I marked the rest. The jumps so far: <b>${J.slice(0, m).map(sgn).join(', ')}</b>. Read them out loud. What pattern do you hear?`);
    { const q = $('#q .q'); q.tabIndex = -1; q.style.outline = 'none'; q.style.boxShadow = 'none'; q.focus({ preventScroll: true }); if (k) live(q.textContent); }
    on('.opt', e => { if (+e.dataset.v !== want) { e.disabled = true; e.classList.add('pick'); e.insertAdjacentHTML('beforeend', '<small>You picked this</small>'); const nx = app.querySelector('.opt:not(:disabled)'); if (nx) nx.focus({ preventScroll: true }); return tell(isNext ? `Listen to them again: ${J.slice(0, m).map(sgn).join(', ')}. ${item.type === 'turns' ? 'They take turns.' : item.type === 'steady' ? 'They never change.' : item.type === 'double' ? 'Each jump is as big as the number it starts from.' : 'Each one is a little different from the last.'}` : `Start at ${s[k]} and count ${s[k + 1] > s[k] ? 'up' : 'down'} to ${s[k + 1]}.`); }
      if (!isNext) { k = k ? m : 1; go(); } /* the student marks two, Jodi marks the rest */ else { app.querySelectorAll('.opt').forEach(x => x.disabled = true); e.classList.add('yes'); $('#tw').innerHTML = towerSVG(s, J, { show: 9, last: item.ans }); tell(numSay({ ok: 1 }), 'I\u2019ve got it', finishTog); } });
  }; go();
}
function togFold() {
  let i = item.folds.length - 1; const n = item.folds.length, sh = foldShapes(item.folds);
  const go = () => {
    const f = FOLDS[item.folds[i]], have = item.stages[n - 1 - i], want = item.stages[n - i], inPoly = c => { const r = f.ref(c); return have.length && sh[i + 1].length && insideP(c, sh[i + 1]) || insideP(r, sh[i + 1]); };
    $('#q').innerHTML = `<p class="q">${n > 1 ? (i === n - 1 ? 'Open the last fold first.' : 'Now open the other fold.') : 'Let\u2019s open the fold.'} Tap where each twin lands.</p><div class="fold"><div>${seqPics()}</div><div><div class="mark"><svg ${T0}></svg></div><p class="cap">Opening up, one fold at a time</p></div></div>`;
    const svg = $('.mark svg'); const blank = { ...item, stages: item.stages.map((x, q) => q === n - 1 - i ? have : x) };
    const ready = () => { svg.innerHTML = `${ghost}<polygon points="${P(sh[i])}" fill="${FRONT}" stroke="#a8701f" stroke-width=".05"/>${foldLine(item.folds[i])}`; const marks = have.slice(); $('.mark').insertAdjacentHTML('beforeend', cellBtns(marks, c => !inPoly(c) || have.some(p => key(p) === key(c)))); wireCells(marks, () => { }); tell('The red line is a mirror. Find each hole, then tap its twin on the other side, just as far from the line.', 'Check', () => {
        if (setKey(marks) !== setKey(want)) { const w = want.find(p => !marks.some(q => key(q) === key(p))); return patch(w ? 'Not yet. Count the squares from the hole to the red line. Then count the same number on the other side.' : 'There\u2019s an extra hole in there. Each hole gets just one twin.'); }
        app.querySelectorAll('.cells button').forEach(b => b.disabled = true); tell(i ? 'Every hole has a twin. One more fold to open.' : `That\u2019s it, all the way open: ${want.length} holes.`, i ? 'Open it' : 'I\u2019ve got it', () => { if (i) { i--; go(); } else finishTog(); });
      }, 1); const q = $('#q .q'); q.tabIndex = -1; q.style.outline = 'none'; q.style.boxShadow = 'none'; q.focus({ preventScroll: true }); };
    const patch = t => { $('#fb .fb > div').innerHTML = t; live(t); };
    if (still) return ready(); let t0 = 0, raf; const fr = ts => { if (!t0) t0 = ts; const t = (ts - t0) / 900; const h0 = holeS(have, p => p); svg.innerHTML = openFlapBlank(i, ease(t), have); if (t < 1) raf = requestAnimationFrame(fr); else ready(); }; raf = requestAnimationFrame(fr); stopAnim = () => cancelAnimationFrame(raf);
  };
  const openFlapBlank = (i, t, have) => { const f = FOLDS[item.folds[i]], base = sh[i + 1], l = p => { const r = f.ref(p); return [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]; }; return `${ghost}<polygon points="${P(base)}" fill="${FRONT}" stroke="#a8701f" stroke-width=".05"/>${holeS(have)}<polygon points="${P(base.map(l))}" fill="${t < .5 ? BACK : FRONT}" stroke="#a8701f" stroke-width=".05"/>${foldLine(item.folds[i])}`; };
  go();
}
function insideP(p, poly) { let pos = 0, neg = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); c > 1e-9 ? pos++ : c < -1e-9 && neg++; }); return !(pos && neg); }

/* ---------- a couple of days later ---------- */
function checkBack(id) {
  const old = S.runs[id]; run = newRun(id); run.phase = 'ribbon'; run.check = 1; run.lit = [1, 1, 1]; run.ribbon = { plan: [0, 1, 2], i: 0, got: [] }; run.old = old; const b = booth(id);
  card(b, jodi('happy'), 'Let\u2019s see what stuck', `<p class="lead">Three quick questions, one for each bulb. No hints, no hurry.</p>`, '<button class="btn" id="a">Let\u2019s see</button>'); $('#a').onclick = ask;
}
function checkDone() {
  const b = booth(run.lesson), got = run.ribbon.got, miss = got.indexOf(false);
  if (miss < 0) { S.stuck[run.lesson] = now(); save(); card(b, ribbonArt(ACC[b.part]), 'It stuck', '<p class="lead">You still look for the rule first. That\u2019s the part that lasts.</p>', '<button class="btn" id="a">Back to the fair</button>'); $('#a').onclick = map; return; }
  const r = newRun(run.lesson); r.lit = got.map(g => g ? 1 : 0); r.obj = miss; r.fill = 1; r.help = 1; S.runs[run.lesson] = run = r; S.polish[r.lesson] = now(); save();
  card(b, jodi('encouraging'), got.filter(Boolean).length ? 'Most of it stuck' : 'Let\u2019s warm this back up', `<p class="lead">That happens to everybody. Let\u2019s top up ${got.filter(g => !g).length > 1 ? 'these bulbs' : 'this bulb'} so your ribbon shines again. It\u2019s still yours, and so is your light on the wheel.</p><ul class="cans">${b.can.map((c, i) => got[i] ? '' : `<li>${bulb(i === miss ? 1 / 3 : 0, 1)}<b>${c}</b></li>`).join('')}</ul>`, '<button class="btn" id="a">Top it up</button><button class="btn two" id="m">Later</button>'); $('#a').onclick = ask; $('#m').onclick = map;
}

$('#back').onclick = () => { if (/-paper$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); map(); }; $('#again').onclick = () => play(run.lesson, ask); window.spin = false; map();
