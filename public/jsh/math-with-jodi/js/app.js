{
/* THE SITE AROUND THE LESSONS. site.js fills these in before this file loads; every one is optional, so the lessons play without it.
   start(lesson, kind)  a lesson, a board lesson, practice or a paper sheet was opened (kind: learn | teach | practice | paper)
   tried({item, level, seed, ok})   one first try. `seed` rebuilds that exact question.
   done(lesson, kind)   the lesson or the ten questions were finished
   report({item, level, seed, reason, answer})   someone tapped the flag. ids and numbers only, never words anyone typed
   saved(S)             progress changed
   quiet()              true: read and save nothing on this device (a teacher looking around, or a #q= check)
   openLevel            the level a ?level= link opens
   line(id)             Jodi's line on the screen now, `<lesson>.<part>`, or '' for a screen where she says nothing. site.js shows and
                        runs the two sound buttons (HEAR, VOICE), which start hidden
   hush()               they answered: she stops, so she never talks over what comes next   */
const SITE = window.MathSite || {}, tell = (k, ...a) => { try { SITE[k] && SITE[k](...a); } catch (e) { /* never stops a lesson */ } }, quiet = () => !!(SITE.quiet && SITE.quiet());
let OFF = new Set();   /* lessons switched off while they get fixed */
const $ = (s, r = document) => r.querySelector(s), app = $('#app'), KEY = 'aa-core-math-v1';
const fmt0 = s => String(s).replace(/\{(?:(\d+) )?([^/{}]+)\/([^{}]+)\}([.,?!:;]?)/g, (m, w, n, d, z) => `<span class="fr">${w ? `<b class="w">${w}</b>` : ''}<span class="sr">${w ? w + ' and ' : ''}${n} over ${d}</span><span class="st" aria-hidden="true"><i>${n}</i><i>${d}</i></span>${z}</span>`);
/* a color word is never printed in a different color: dark text, underlined in its own color */
const fmt = s => fmt0(String(s).replace(/<b>(red|green|blue|yellow)<\/b>/g, '<b class="cw $1">$1</b>'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const J = k => `<img class="jodi" src="${JODI[k]}" alt="">`;
let S = { v: 1, skills: {}, mods: {}, days: [], sound: 1, start: null };
try { const x = quiet() ? null : JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) S = { ...S, ...x }; } catch (e) {}
const save = () => { if (quiet()) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} tell('saved', S); };
const now = () => Date.now();
const sk = id => S.skills[id] || (S.skills[id] = A.fresh()), peek = id => S.skills[id];
const mod = id => MODS.find(m => m.id === id), lv = m => LEVELS[m.lv - 1], NAME = {}, CAN = {};
MODS.forEach(m => m.skills.forEach(([i, n, c]) => { NAME[i] = n; CAN[i] = c; }));
const say = t => { $('#live').textContent = t.replace(/&lt;/g, 'less than').replace(/&gt;/g, 'greater than'); };
let ac; const tone = (fs, len = .11) => { if (!S.sound || document.body.classList.contains('present')) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); fs.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * len; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + len * 1.6); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len * 1.8); }); } catch (e) {} };
const good = () => tone([523, 784]), soft = () => tone([330, 294], .14), yay = () => tone([523, 659, 784, 1047], .12);
const show = (html, cls, lvl) => { tell('line', ''); document.body.className = (cls || '') + (lvl ? ' lv' + lvl : ''); app.innerHTML = html; scrollTo(0, 0); const h = $('[tabindex="-1"]', app); if (h) h.focus({ preventScroll: true }); fit(); };
/* keep a whole question on one screen: shrink the picture before asking anyone to scroll */
const fit = () => { if (!document.body.classList.contains('play')) return; const v = [...app.querySelectorAll('.vis .v,.stage .v')].filter(x => x.offsetParent !== null || x.getBoundingClientRect().height); v.forEach(x => { x.style.maxHeight = ''; }); for (let i = 0; i < 3; i++) { const over = document.documentElement.scrollHeight - innerHeight; if (over < 1 || !v.length) return; const hs = v.map(x => x.getBoundingClientRect().height), sum = hs.reduce((a, b) => a + b, 0); v.forEach((x, k) => { x.style.maxHeight = Math.max(76 / v.length, hs[k] - over * hs[k] / sum - 1) + 'px'; }); } };
addEventListener('resize', fit);
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
const nextMod = () => { const st = S.start ? MODS.findIndex(m => m.id === S.start) : 0, on = m => !OFF.has(m.id); return MODS.slice(st).filter(on).find(m => !m.skills.every(s => (peek(s[0])?.days || []).length)) || MODS.filter(on).find(m => !m.skills.every(s => (peek(s[0])?.days || []).length)) || MODS.find(on) || MODS[0]; };
const pips = m => m.skills.map(s => `<i class="${A.status(peek(s[0]))}"></i>`).join('');
const TYPED = ['int', 'frac', 'num', 'pair'];
const words = { new: 'Not started', going: 'Working on it', showed: 'Showed it', again: 'Showed it again' };
const modWord = m => { const t = m.skills.map(s => A.status(peek(s[0]))); return m.skills.some(s => A.due(peek(s[0]), now())) ? 'Time to freshen up' : t.every(x => x === 'again') ? 'Showed it again' : t.every(x => x === 'showed' || x === 'again') ? 'Showed it' : t.every(x => x === 'new') ? (S.mods[m.id]?.learn ? 'Ready to practice' : 'Not started') : `${t.filter(x => x === 'showed' || x === 'again').length} of 3 skills showed`; };

/* every level opens on a real photo (see art/ and the storyboard for sources) */
/* ---------- home ---------- */
let openLv = SITE.openLevel || null, find = '';
const plainT = t => t.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
/* words teachers use that the lessons say more plainly */
const ALSO = { place: 'place value digits', bignum: 'rounding rounds comparing place value greater than less than', addsub: 'addition subtraction regrouping borrowing carrying', multiply: 'multiplication times', facts: 'multiplication facts times tables fluency', divide: 'division remainders', bigger: 'multiplication division two-digit', longer: 'multiplication long division multi-digit standard algorithm', factors: 'gcf lcm greatest common factor least common multiple composite', which: 'word problems story problems', number: 'fractions numerator denominator mixed numbers improper', sharing: 'fractions division', same: 'equivalent fractions simplify simplifying reduce', compare: 'comparing fractions', addfrac: 'adding fractions subtracting fractions addition subtraction unlike denominators', multfrac: 'multiplying fractions multiplication', divfrac: 'dividing fractions division', fracstory: 'word problems fractions', decimals: 'decimals place value tenths hundredths', decbig: 'comparing decimals ordering', decround: 'rounding decimals', decadd: 'adding decimals subtracting money', decten: 'powers of ten metric conversions', decmult: 'multiplying decimals multiplication', decdiv: 'dividing decimals division', ratio: 'ratios', ratiotable: 'equivalent ratios proportions proportion', rate: 'unit rates unit price', units: 'unit conversions converting measurement', percent: 'percents decimals fractions converting', percentof: 'percents', change: 'percent change increase decrease discount markup sales tax tip', order: 'order of operations pemdas exponents', below: 'integers negative numbers', intcompare: 'integers absolute value comparing ordering', plane: 'coordinate plane graphing points quadrants ordered pairs', addneg: 'adding integers addition', subneg: 'subtracting integers subtraction', mulneg: 'multiplying integers dividing integers multiplication division', letters: 'variables expressions evaluating algebra', like: 'combining like terms distributive property simplifying expressions algebra', onestep: 'solving equations algebra', twostep: 'solving equations algebra', bothsides: 'solving equations multi-step variables on both sides algebra', inequal: 'inequalities', storyeq: 'word problems writing equations', fence: 'perimeter area geometry', triarea: 'area triangles parallelograms composite geometry', angles: 'protractor geometry', anglefacts: 'supplementary complementary vertical transversal geometry', circles: 'circumference pi geometry', volume: 'surface area geometry prisms cylinders', scale: 'similar figures scale factor geometry', graphs: 'bar graphs dot plots statistics', center: 'mean median average statistics', spread: 'range iqr box plots variability statistics', sample: 'sampling statistics population', chance: 'probability', twothings: 'compound probability', scatter: 'scatter plots scatterplot correlation statistics line of best fit', steady: 'proportional relationships constant of proportionality proportions', slope: 'rate of change rise run', rules: 'functions input output tables', lineeq: 'slope-intercept y-intercept linear equations graphing lines', grow: 'linear nonlinear functions graphs', cross: 'systems of equations', powers: 'exponents laws', sci: 'scientific notation', roots: 'square roots cube roots radicals', between: 'irrational numbers estimating roots', pythag: 'pythagorean theorem', square: 'pythagorean theorem distance formula converse', moves: 'transformations translations reflections rotations dilations geometry' };
const INDEX = MODS.map(m => ({ m, t: plainT([ALSO[m.id] || '', m.name, m.topic, lv(m).sub, lv(m).name, m.std.join(' '), ...m.skills.flatMap(s => [s[1], s[2]]), ...m.words.map(w => w[0])].join(' ')).toLowerCase() }));
const showed = m => m.skills.filter(s => (peek(s[0])?.days || []).length).length;
const tile = (x, m) => `<li class="${x === m ? 'next' : ''}"><button class="stop" data-go="${x.id}"><span class="ic l${x.lv}t">${V.draw(x.icon)}</span><strong>${x.name}</strong><span class="stat"><span class="pips" aria-hidden="true">${pips(x)}</span>${x === m && !x.skills.some(s => peek(s[0])?.n) ? 'Next up' : modWord(x)}</span></button></li>`;
function results() {
  const q = find.trim().toLowerCase(), el = $('#hits'); if (!q) { el.innerHTML = ''; return; }
  const ws = q.split(/\s+/), hit = INDEX.filter(x => !OFF.has(x.m.id)).map(x => { const nm = plainT(x.m.name).toLowerCase(), has = (t, w) => t.includes(w) || (w.length > 4 && t.includes(w.replace(/(ing|s)$/, ''))), key = [ALSO[x.m.id] || '', x.m.topic.toLowerCase(), nm].join(' '); return [x.m, ws.every(w => has(x.t, w)) ? (nm.includes(q) ? 3 : 1) + (ws.every(w => (' ' + key + ' ').replace(/[^a-z0-9.]+/g, ' ').includes(' ' + w + ' ')) ? 4 : 0) + (ws.every(w => has(key, w)) ? 3 : 0) + (x.m.skills.some(s => s[1].toLowerCase().includes(q)) ? 1 : 0) : 0]; }).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  el.innerHTML = hit.length ? `<ul>${hit.map(([m]) => { const s = m.skills.find(s => ws.some(w => (s[1] + ' ' + s[2]).toLowerCase().includes(w))) || m.skills[0]; return `<li><button data-go="${m.id}"><strong>${m.name}</strong>${m.topic === m.name ? '' : `<span class="tp">${m.topic}</span>`}<span>Level ${m.lv}. ${s[2]}</span></button></li>`; }).join('')}</ul>` : '<p>Nothing matches that. Try one word, like "fractions," "percent" or "slope."</p>';
}
function home() {
  const m = nextMod(), began = Object.values(S.skills).some(s => s.n) || Object.keys(S.mods).length, wk = [...Array(7)].map((_, i) => S.days.includes(A.day(now()) - 6 + i)); if (openLv == null) openLv = m.lv;
  show(`<section class="hero"><div class="in"><div><h1 tabindex="-1">Math with Jodi</h1><p class="lede">Learn it together. Practice it your way. Every question changes to fit you.</p>
    <div class="row"><button class="btn big" data-go="${m.id}">${began ? 'Keep going' : 'Start'}: ${m.name}</button>${began ? '' : '<button class="btn line big" data-go="finder">Find my starting spot</button>'}</div>
    ${began ? `<p class="week"><span class="dots">${wk.map(d => `<i class="${d ? 'on' : ''}"></i>`).join('')}</span> ${wk.filter(Boolean).length} of the last 7 days</p>` : ''}</div>
    <div class="jf">${J('happy')}</div></div>
    <div class="in seek"><label for="seek">Need just one skill?</label><input id="seek" type="search" autocomplete="off" placeholder="Try factors, percent or slope" value="${esc(find)}"><div id="hits" aria-live="polite"></div></div></section>` +
    LEVELS.map(l => { const ms = MODS.filter(x => x.lv === l.n && !OFF.has(x.id)), on = l.n === openLv, d = ms.filter(x => showed(x) === 3).length; return `<section class="level l${l.n} ${on ? 'open' : ''}"><div class="photo p${l.n}" aria-hidden="true"></div><div class="in"><h2><button class="lh" data-lv="${l.n}" aria-expanded="${on}"><span class="num" aria-hidden="true">${l.n}</span><span class="nm"><span class="sr">Level ${l.n}: </span>${l.sub}<small>${l.name}</small></span><span class="ct2">${d ? `${d} of ${ms.length} lessons showed` : `${ms.length} lessons`}</span><span class="car" aria-hidden="true"></span></button></h2>${on ? `<p class="ln">${l.line}</p><ol class="path">${ms.map(x => tile(x, m)).join('')}</ol>` : ''}</div></section>`; }).join('') +
    `<section class="foot"><div class="in"><h2>For teachers</h2><p><b>One student is stuck on one thing?</b> Search for the skill above and send them straight to that lesson. Every lesson stands alone and nothing is locked.</p><p><b>Teaching the whole class?</b> Open a lesson and choose <b>Teach it together</b>. It runs on the board with raised hands. We think it takes about 10 minutes. Then students practice alone, and there's a paper sheet with a key for anyone off their device.</p>
    <details><summary>Which grades is each level usually taught in?</summary><p>Students only see levels, never grades.</p><table class="tb gr"><tbody>${LEVELS.map(l => `<tr><th scope="row">Level ${l.n}</th><td>${l.sub}</td><td>${l.gr}</td></tr>`).join('')}</tbody></table></details>
</div></section>`, 'home');
  $('#seek').oninput = e => { find = e.target.value; results(); }; results();
  app.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => { const k = +b.dataset.lv, y = b.getBoundingClientRect().top; openLv = openLv === k ? 0 : k; home(); const nb = $(`[data-lv="${k}"]`); scrollBy(0, nb.getBoundingClientRect().top - y); nb.focus({ preventScroll: true }); }; });
}

/* ---------- one stop ---------- */
function stop(m) {
  const learned = S.mods[m.id]?.learn, tried = m.skills.some(s => peek(s[0])?.n);
  show(`<div class="page"><button class="back" data-go="">All levels</button><div class="stopcard opener"><div class="photo p${m.lv}" aria-hidden="true"></div><div class="sv l${m.lv}t">${V.draw(m.icon)}</div><div><p class="lvl">Level ${m.lv}: ${lv(m).sub}</p><h1 tabindex="-1">${m.name}</h1>
    <ul class="cans">${m.skills.map(s => `<li><i class="${A.status(peek(s[0]))}"></i><span>${s[2]}<em>${A.due(peek(s[0]), now()) ? 'Time to freshen up' : words[A.status(peek(s[0]))]}</em></span></li>`).join('')}</ul>
    <div class="row"><button class="btn big" data-go="${m.id}-${learned || tried ? 'practice' : 'learn'}">${learned || tried ? 'Practice' : 'Learn it first'}</button><button class="btn line big" data-go="${m.id}-${learned || tried ? 'learn' : 'practice'}">${learned || tried ? 'See the lesson again' : 'Skip to practice'}</button></div>
    <div class="row more"><button class="btn quiet" data-go="${m.id}-teach">Teach it together</button><button class="btn quiet" data-go="${m.id}-paper">Paper sheet</button><button class="btn quiet" id="link">Copy the link to this lesson</button></div></div></div></div>`, 'stop', m.lv);
  $('#link').onclick = async e => { const u = location.origin + location.pathname + '#' + m.id; try { await navigator.clipboard.writeText(u); e.target.textContent = 'Link copied'; say('Link copied'); } catch (x) { e.target.outerHTML = `<span class="lnk">${u}</span>`; } };
}

/* what a stack and a trailer hold, on screen the whole time */
const KEYBAR = `<div class="bkey" role="note"><span><svg viewBox="0 0 34 16" aria-hidden="true">${V.bale(17, 8, 16, 'peach', 14)}</svg>1 bale</span><span><svg viewBox="0 0 30 34" aria-hidden="true">${V.stackOf10(0, 1, 30)}</svg>1 stack = <b>10</b></span><span><svg class="w" viewBox="0 0 200 34" aria-hidden="true"><use href="#a-trailer" transform="translate(0 0) scale(.2)"/></svg>1 trailer = <b>100</b></span></div>`;
const keyFor = (m, ...x) => m.lv === 1 && (['place', 'addsub'].includes(m.id) || /trailer|stacks\b|"crates/.test(JSON.stringify(x))) ? KEYBAR : '';

/* ---------- answers a student can build ---------- */
function widget(it, onChange) {
  const el = document.createElement('div'), I = it.input; el.className = 'inp ' + I.kind; let get, use = () => {}, label = () => {}, enter;
  if (I.kind === 'choice') {
    let sel = null; const o = I.opts;
    el.innerHTML = `<div class="opts n${o.length}${I.vis ? ' vis' : ''}" role="radiogroup" aria-label="Answers">${o.map((x, i) => `<button role="radio" aria-checked="false" data-i="${i}">${I.vis ? V.draw(x.vis) : fmt(x.v)}</button>`).join('')}</div>`;
    const bs = [...el.querySelectorAll('button')]; bs.forEach((b, i) => { b.onclick = () => { sel = i; bs.forEach((y, j) => { y.setAttribute('aria-checked', i === j); y.tabIndex = i === j ? 0 : -1; }); onChange(); }; b.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click(); } }; b.tabIndex = i ? -1 : 0; });
    get = () => sel == null ? null : { ok: !!o[sel].ok, why: o[sel].why, i: sel };
  } else if (I.kind === 'int' || I.kind === 'frac') {
    const F = I.kind === 'frac', v = F ? { w: '', n: '', d: '' } : { x: '' }; let at = F ? 'n' : 'x';
    el.innerHTML = `<div class="disp">${F ? `<button data-b="w" aria-label="Whole number, if you need one"></button><span class="stk"><button data-b="n" aria-label="Top number"></button><button data-b="d" aria-label="Bottom number"></button></span>` : `<button data-b="x" aria-label="Your answer"></button>`}</div><div class="pad" role="group" aria-label="Number pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, F ? 'next' : '', 0, 'del'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}" ${k === 'del' ? 'aria-label="Erase"' : k === 'next' ? 'aria-label="Next box"' : ''}>${k === 'del' ? '⌫' : k === 'next' ? '↹' : k}</button>`).join('')}</div>${F ? '<p class="tip">Tap a box to fill it. The big box is only for whole numbers.</p>' : ''}`;
    const draw = () => { el.querySelectorAll('[data-b]').forEach(b => { b.textContent = v[b.dataset.b]; b.setAttribute('aria-label', `${b.dataset.nm || (b.dataset.nm = b.getAttribute('aria-label'))}: ${v[b.dataset.b] || 'empty'}`); b.classList.toggle('on', b.dataset.b === at); b.setAttribute('aria-pressed', b.dataset.b === at); }); onChange(); };
    const key = k => { if (k === 'del') v[at] = v[at].slice(0, -1); else if (k === 'next') at = { n: 'd', d: 'w', w: 'n' }[at]; else if (v[at].length < (F ? 3 : 5)) v[at] += k; draw(); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (e.detail) b.blur(); if (b.dataset.k) key(b.dataset.k); if (b.dataset.b) { at = b.dataset.b; draw(); } });
    use = e => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') { e.preventDefault(); key('del'); } else if (F && (e.key === '/' || e.key === 'ArrowDown')) { e.preventDefault(); at = 'd'; draw(); } else if (F && e.key === 'ArrowUp') { e.preventDefault(); at = 'n'; draw(); } else if (F && (e.key === 'ArrowLeft' || e.key === ' ')) { e.preventDefault(); at = e.key === ' ' ? 'n' : 'w'; draw(); } };
    get = F ? () => { if (v.n === '' && v.d === '' && v.w !== '') return { n: +v.w, d: 1, w: +v.w, top: 0 }; if (v.n === '' || v.d === '' || +v.d === 0) return null; return { n: (+v.w || 0) * +v.d + +v.n, d: +v.d, w: +v.w || 0, top: +v.n }; } : () => v.x === '' ? null : +v.x;
    setTimeout(draw);
  } else if (I.kind === 'build') {
    const v = (I.start || [0, 0, 0]).slice(), N = [['Trailers', 100], ['Stacks', 10], ['Loose', 1]];
    el.innerHTML = `<div class="stage"></div><div class="steps">${N.map(([n, p], i) => `<div><span>${n} <small>${p === 1 ? 'one each' : p + ' in each'}</small></span><button data-d="${i},-1" aria-label="One fewer: ${n}">−</button><output>${v[i]}</output><button data-d="${i},1" aria-label="One more: ${n}">+</button></div>`).join('')}</div>${I.trade ? '<button class="btn quiet" data-t>Break up a stack</button>' : ''}`;
    const draw = () => { $('.stage', el).innerHTML = v.some(Boolean) ? V.draw({ t: 'crates', h: v[0], n: v[1], o: v[2] }) : '<p class="empty">Nothing here yet. Load some hay.</p>'; el.querySelectorAll('output').forEach((o, i) => { o.textContent = v[i]; }); onChange(); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) { const [i, d] = b.dataset.d.split(',').map(Number); v[i] = Math.max(0, Math.min(i === 2 ? 20 : 9, v[i] + d)); } if ('t' in b.dataset && v[1] > 0 && v[2] < 11) { v[1]--; v[2] += 10; } draw(); });
    setTimeout(draw); get = () => v.some(Boolean) ? Object.assign(new Number(v[0] * 100 + v[1] * 10 + v[2]), { v }) : null;
  } else if (I.kind === 'array') {
    let r = 1, k = 1; el.innerHTML = `<div class="stage"></div><div class="steps"><div><span>Rows</span><button data-d="r,-1" aria-label="Fewer rows">−</button><output>1</output><button data-d="r,1" aria-label="More rows">+</button></div><div><span>Bales in each row</span><button data-d="k,-1" aria-label="Fewer bales in each row">−</button><output>1</output><button data-d="k,1" aria-label="More bales in each row">+</button></div></div>`;
    const draw = () => { $('.stage', el).innerHTML = V.draw({ t: 'array', r, c: k }); const o = el.querySelectorAll('output'); o[0].textContent = r; o[1].textContent = k; onChange(); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const [w, d] = b.dataset.d.split(','); if (w === 'r') r = Math.max(1, Math.min(9, r + +d)); else k = Math.max(1, Math.min(9, k + +d)); draw(); }); setTimeout(draw); get = () => ({ r, k });
  } else if (I.kind === 'deal') {
    const b = Array(I.n).fill(0); el.innerHTML = `<div class="bk">${b.map((_, i) => `<button data-i="${i}" aria-label="Pickup ${i + 1}"></button>`).join('')}</div><p class="pile"></p><div class="row"><button class="btn quiet" data-a="1">Give every pickup one</button><button class="btn quiet" data-a="0">Put them all back</button></div>`;
    const left = () => I.pile - b.reduce((a, x) => a + x, 0), draw = () => { el.querySelectorAll('.bk button').forEach((x, i) => { x.innerHTML = V.draw({ t: 'groups', n: 1, each: b[i] }); x.setAttribute('aria-label', `Pickup ${i + 1}: ${b[i]}. Tap to add one`); }); $('.pile', el).textContent = `${left()} left to share`; onChange(); };
    el.addEventListener('click', e => { const x = e.target.closest('button'); if (!x) return; if (x.dataset.i && left() > 0 && b[+x.dataset.i] < 12) b[+x.dataset.i]++; if (x.dataset.a === '1') b.forEach((_, i) => { if (left() > 0) b[i]++; }); if (x.dataset.a === '0') b.fill(0); draw(); }); setTimeout(draw); get = () => left() ? null : { same: b.every(x => x === b[0]), each: b[0] };
  } else if (I.kind === 'tape') {
    let n = 0; const mx = I.den * I.max; el.innerHTML = `<div class="stage"></div><div class="slide"><button data-d="-1" aria-label="Back one space">−</button><input type="range" id="tape" min="0" max="${mx}" step="1" value="0" aria-label="Marker"><button data-d="1" aria-label="Forward one space">+</button></div>`;
    const R = $('input', el), draw = () => { R.value = n; R.setAttribute('aria-valuetext', `${n} spaces from 0`); $('.stage', el).innerHTML = V.draw({ t: 'tape', den: I.den, max: I.max, marks: [{ n, d: I.den, l: '', c: 'paint' }] }); onChange(); };
    R.oninput = () => { n = +R.value; draw(); }; el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { n = Math.max(0, Math.min(mx, n + +b.dataset.d)); draw(); } }); setTimeout(draw); get = () => n ? { n, d: I.den } : null;
  } else if (I.kind === 'num' || I.kind === 'pair') {
    const two = I.kind === 'pair', v = ['', '']; let at = 0, fresh = false, lab = I.labs || null; const box = i => `<span class="bx"><button data-b="${i}"></button><small data-l="${i}"></small></span>`;
    el.innerHTML = `<div class="disp ${two ? 'dbl' : ''}">${two ? `${I.pre ? `<span>${I.pre}</span>` : ''}${box(0)}<span>${I.pow ? '× 10' : I.sep}</span>${I.pow ? `<span class="up">${box(1)}</span>` : box(1)}${I.post ? `<span>${I.post}</span>` : ''}` : box(0)}</div><div class="pad wide" role="group" aria-label="Number pad">${[1, 2, 3, 'del', 4, 5, 6, '-', 7, 8, 9, '.', '', 0, ...(two ? ['next'] : [])].map(k => k === '' ? '<span></span>' : `<button data-k="${k}" ${{ del: 'aria-label="Erase"', '-': 'aria-label="Negative"', '.': 'aria-label="Decimal point"' }[k] || ''}>${{ del: '⌫', next: 'Next', '-': '−' }[k] || k}</button>`).join('')}</div>`;
    const draw = () => { el.querySelectorAll('[data-b]').forEach(b => { const i = +b.dataset.b; b.innerHTML = v[i] ? `<i class="${i === at && fresh ? 'sel' : ''}">${v[i].replace('-', '−')}</i>` : ''; b.classList.toggle('on', i === at); b.setAttribute('aria-pressed', i === at); const nm = lab ? lab[i] : two ? i ? 'Second number' : 'First number' : 'Your answer'; b.setAttribute('aria-label', `${nm}: ${v[i].replace('-', '−') || 'empty'}`); }); el.querySelectorAll('[data-l]').forEach(s => { s.textContent = lab ? lab[+s.dataset.l] : ''; }); el.classList.toggle('labd', !!lab); const nx = el.querySelector('[data-k=next]'); if (nx) nx.textContent = at ? 'Back' : 'Next'; onChange(); };
    const key = k => { if (k !== 'next' && k !== 'del' && k !== '-' && fresh) v[at] = ''; const x = v[at], was = fresh; fresh = false; if (k === 'del') v[at] = was ? '' : x.slice(0, -1); else if (k === 'next') { at = 1 - at; fresh = !!v[at]; } else if (k === '-') v[at] = x[0] === '-' ? x.slice(1) : '-' + x; else if (k === '.') { if (!x.includes('.')) v[at] = (x === '' || x === '-' ? x + '0' : x) + '.'; } else if (x.replace(/\D/g, '').length < 10) v[at] += k; draw(); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (e.detail) b.blur(); if (b.dataset.k) key(b.dataset.k); if (b.dataset.b) { at = +b.dataset.b; fresh = !!v[at]; draw(); } });
    use = e => { if (/^[\d.]$/.test(e.key)) key(e.key); else if (e.key === '-') key('-'); else if (e.key === 'Backspace') { e.preventDefault(); key('del'); } else if (two && [' ', ',', ':', 'ArrowRight', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); key('next'); } };
    const val = x => x === '' || x === '-' || x === '-0.' ? null : +x; get = () => { const a = val(v[0]), b = val(v[1]); return two ? (a == null || b == null ? null : [a, b]) : a; }; label = l => { lab = l; at = 0; fresh = !!v[0]; draw(); }; enter = () => { if (two && !at && v[0]) { key('next'); return true; } }; setTimeout(draw);
  } else if (I.kind === 'mark') {
    let k = Math.max(0, Math.round(-I.a / I.step)); const N = Math.round((I.b - I.a) / I.step), at = () => H.R(I.a + k * I.step); let moved = false; el.innerHTML = `<div class="stage"></div><div class="slide"><button data-d="-1" aria-label="Back one space">−</button><input type="range" min="0" max="${N}" step="1" value="${k}" aria-label="Marker"><button data-d="1" aria-label="Forward one space">+</button></div>`;
    const Rg = $('input', el), draw = () => { Rg.value = k; Rg.setAttribute('aria-valuetext', `${k} spaces from the left end`); $('.stage', el).innerHTML = V.draw({ t: 'nl', a: I.a, b: I.b, step: I.step, every: I.every, dp: I.dp, marks: [{ x: at(), l: '▼', c: 'paint' }] }); onChange(); };
    Rg.oninput = () => { k = +Rg.value; moved = true; draw(); }; el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { k = Math.max(0, Math.min(N, k + +b.dataset.d)); moved = true; draw(); } }); setTimeout(draw); window.__mk = at; get = () => moved ? at() : null;
  } else if (I.kind === 'hund') {
    let k = 0; el.innerHTML = `<div class="stage"></div><div class="steps"><div><span>Columns <small>10 squares</small></span><button data-d="-10" aria-label="One less column">−</button><button data-d="10" aria-label="One more column">+</button></div><div><span>Squares <small>1 at a time</small></span><button data-d="-1" aria-label="One less square">−</button><button data-d="1" aria-label="One more square">+</button></div></div>`;
    const draw = () => { $('.stage', el).innerHTML = V.draw({ t: 'hg', n: k }); onChange(); }; el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { k = Math.max(0, Math.min(100, k + +b.dataset.d)); draw(); } }); setTimeout(draw); get = () => k || null;
  } else if (I.kind === 'point') {
    let x = 0, y = 0, moved = false; const lo = I.a, hi = I.b, U = Math.min(26, 290 / (hi - lo)); el.innerHTML = `<div class="gridwrap"><div class="stage tapgrid"></div><div class="nudge" role="group" aria-label="Move the point"><button data-m="0,1" aria-label="Up">↑</button><button data-m="-1,0" aria-label="Left">←</button><button data-m="1,0" aria-label="Right">→</button><button data-m="0,-1" aria-label="Down">↓</button></div></div><p class="tip">Tap the grid, or use the arrows.</p>`;
    const cl = q => Math.max(lo, Math.min(hi, q)), put = (a, b) => { x = cl(a); y = cl(b); moved = true; draw(); }, draw = () => { $('.stage', el).innerHTML = V.draw({ t: 'cg', a: lo, b: hi, pts: [{ x, y, c: 'paint' }] }); onChange(); if (moved) say(`Point at ${H.n(x)}, ${H.n(y)}`); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const [a, c] = b.dataset.m.split(',').map(Number); return put(x + a, y + c); } const g = e.target.closest('svg'); if (g) { const r = g.getBoundingClientRect(), vb = g.viewBox.baseVal, k = Math.min(r.width / vb.width, r.height / vb.height), ox = r.left + (r.width - vb.width * k) / 2, oy = r.top + (r.height - vb.height * k) / 2; put(Math.round(((e.clientX - ox) / k - 30) / U + lo), Math.round(hi - ((e.clientY - oy) / k - 12) / U)); } });
    use = e => { const m = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (m) { e.preventDefault(); put(x + m[0], y + m[1]); } }; setTimeout(draw); get = () => moved ? [x, y] : null;
  } else if (I.kind === 'order') {
    const out = []; el.innerHTML = '<div class="slots" aria-live="polite"></div><div class="chips"></div><p class="tip">Tap a number to place it. Tap it again to take it back.</p>';
    const draw = () => { $('.slots', el).innerHTML = I.items.map((_, i) => `<button data-o="${i}" ${out[i] == null ? 'disabled' : ''} aria-label="${out[i] == null ? `Spot ${i + 1}, empty` : `Spot ${i + 1}: ${out[i]}. Take it back`}">${out[i] ?? ''}</button>`).join('<i>&lt;</i>'); $('.chips', el).innerHTML = I.items.map(x => `<button data-c="${x}" ${out.includes(x) ? 'disabled' : ''}>${x}</button>`).join(''); onChange(); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c != null) out.push(b.dataset.c); else out.splice(+b.dataset.o, 1); draw(); const f = $('.chips button:not(:disabled)', el); if (f) f.focus({ preventScroll: true }); }); setTimeout(draw); get = () => out.length === I.items.length ? out.slice() : null;
  } else if (I.kind === 'solve') {
    let h = [{ a: I.a, b: I.b, c: I.c }]; const eq = q => `${H.lin(q.a, q.b)} = ${H.n(q.c)}`, W = { '−': k => `Take ${k} off both sides`, '+': k => `Add ${k} to both sides`, '÷': k => `Divide both sides by ${k}` };
    el.innerHTML = `<div class="wk big"></div><div class="row ops">${I.ops.map(([o, k], i) => `<button class="btn line" data-i="${i}">${W[o](k)}</button>`).join('')}<button class="btn quiet" data-u>Undo</button></div>`;
    const draw = () => { $('.wk', el).innerHTML = h.map((q, i) => `<p class="${i === h.length - 1 ? 'now' : ''}">${eq(q)}</p>`).join(''); onChange(); say(eq(h[h.length - 1])); };
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const q = h[h.length - 1]; if ('u' in b.dataset) { if (h.length > 1) h.pop(); } else if (h.length < 5) { const [o, k] = I.ops[+b.dataset.i], f = { '−': x => ({ a: x.a, b: x.b - k, c: x.c - k }), '+': x => ({ a: x.a, b: x.b + k, c: x.c + k }), '÷': x => ({ a: H.R(x.a / k), b: H.R(x.b / k), c: H.R(x.c / k) }) }[o]; h.push(f(q)); } draw(); }); setTimeout(draw); get = () => { const q = h[h.length - 1]; return q.a === 1 && q.b === 0 ? q.c : null; };
  } else if (I.kind === 'level') {
    const v = I.v.slice(), mx = Math.max(...v) + 1; let hand = 0; el.innerHTML = `<div class="stage"></div><div class="lv2b">${v.map((_, i) => `<div><button data-g="${i},1" aria-label="Put a block on stack ${i + 1}">+</button><button data-g="${i},-1" aria-label="Take a block from stack ${i + 1}">−</button></div>`).join('')}</div><p class="pile"></p>`;
    const draw = () => { $('.stage', el).innerHTML = V.draw({ t: 'lev', v, max: mx }); $('.pile', el).textContent = `Blocks in your hand: ${hand}`; el.querySelectorAll('[data-g]').forEach(b => { const [i, d] = b.dataset.g.split(',').map(Number); b.disabled = d > 0 ? !hand || v[i] >= mx : !v[i]; }); onChange(); }; el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const [i, d] = b.dataset.g.split(',').map(Number); v[i] += d; hand -= d; draw(); }); setTimeout(draw); get = () => !hand && v.every(x => x === v[0]) ? v[0] : null;
  } else if (I.kind === 'shade') {
    const on = Array(I.d).fill(false); el.innerHTML = `<div class="plank" role="group" aria-label="Board cut into ${I.d} equal pieces">${on.map((_, i) => `<button aria-pressed="false" aria-label="Piece ${i + 1}"></button>`).join('')}</div><p class="tip">Tap a piece to paint it. Tap again to take the paint off.</p>`;
    el.querySelectorAll('.plank button').forEach((b, i) => { b.onclick = () => { on[i] = !on[i]; b.setAttribute('aria-pressed', on[i]); onChange(); }; }); get = () => on.filter(Boolean).length || null;
  }
  return { el, get, key: use, label, enter };
}
/* 'ok', 'no', or a nudge that doesn't count as a miss */
function judge(it, a) {
  const k = it.input.kind;
  if (k === 'choice') return { r: a.ok ? 'ok' : 'no', why: a.why };
  if (k === 'array') return a.r === it.rc[0] && a.k === it.rc[1] ? { r: 'ok' } : { r: a.r === it.rc[1] && a.k === it.rc[0] ? 'nudge' : 'no', why: a.r === it.rc[1] && a.k === it.rc[0] ? `Same number of bales, turned sideways! Make it ${it.rc[0]} rows with ${it.rc[1]} in each.` : `Check your rows and how many are in each one. You need ${it.rc[0]} rows of ${it.rc[1]}.` };
  if (k === 'deal') return a.same ? { r: 'ok' } : { r: 'no', why: 'Some pickups have more than others. Sharing evenly means they all match.' };
  if (k === 'build') { const v = a.v, ok = +a === it.ans; if (it.want) return v.join() === it.want.join() ? { r: 'ok' } : { r: ok ? 'nudge' : 'no', why: ok ? 'Still the right amount. Now break up one stack so you have 10 more loose.' : 'That changed how many you have. Start from 5 stacks and 3 loose.' }; if (ok && (v[1] > 9 || v[2] > 9)) return { r: 'nudge', why: 'Right amount! Now use the fewest piles you can. Ten loose bales make a stack.' }; return ok ? { r: 'ok' } : { r: 'no', why: it.miss?.(+a) || `You packed ${+a}. You need ${it.ans}.` }; }
  if (k === 'int' || k === 'shade') return a === it.ans ? { r: 'ok' } : { r: 'no', why: it.miss?.(a) };
  if (['num', 'mark', 'hund', 'solve', 'level'].includes(k)) return H.near(a, it.ans) ? { r: 'ok' } : { r: 'no', why: it.miss?.(a) };
  if (k === 'pair' || k === 'point') { if (H.near(a[0], it.ans[0]) && H.near(a[1], it.ans[1])) return { r: 'ok' }; if ((it.small || it.eq) && a[1] && H.near(a[0] / a[1], it.ans[0] / it.ans[1])) return { r: 'nudge', why: 'Same ratio! Now use the smallest whole numbers you can.' }; return { r: 'no', why: it.miss?.(a) }; }
  if (k === 'order') return a.join() === it.ans.join() ? { r: 'ok' } : { r: 'no', why: it.miss?.(a) };
  if (k === 'tape') return a.n === it.ans.n ? { r: 'ok' } : { r: 'no', why: it.miss?.(a) };
  const eq = G.same(a, it.ans);
  if (eq && it.form === 'mixed' && !(a.w > 0 && (a.d === 1 || a.top < a.d))) return { r: 'nudge', why: 'Same length! Now write it with whole feet in the big box.' };
  if (eq && it.form === 'top' && a.w) return { r: 'nudge', why: 'Same length! Now write it as one fraction, with no whole number.' };
  if (eq && it.form === 'simplest' && G.gcd(a.n, a.d) !== 1) return { r: 'nudge', why: 'Same size! You can still make the numbers smaller.' };
  return eq ? { r: 'ok' } : { r: 'no', why: it.miss?.({ n: a.w ? a.n : a.top || a.n, d: a.d }) };
}
let keyer = null; addEventListener('keydown', e => { if (keyer && !$('dialog[open]') && !e.metaKey && !e.ctrlKey && !e.altKey) keyer(e); });

/* Her recorded voice (docs/math-with-jodi-audio.md): only on a screen that has a clip, so both start hidden. */
const VOICE = `<button class="jvoice" id="jvoice" aria-label="Jodi's voice" title="Jodi's voice" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor"/><g class="on"><path d="M15.500 8.500a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></g><path class="off" d="m22 9-6 6M16 9l6 6"/></svg></button>`;
const HEAR = `<button class="hear" id="hear" aria-label="Hear Jodi" title="Hear Jodi" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path class="go" d="M7 4.500v15l12-7.500z"/><path class="end" d="M6 6h12v12H6z"/></svg><span>Hear</span></button>`;

/* ---------- the lesson: alone, or on the board ---------- */
function lesson(m, at, board) {
  keyer = null; const b = m.beats[at], P = board;
  const bar = `<div class="top">${P ? `<strong>${m.name}</strong>` : `<button class="x" data-go="${m.id}" aria-label="Leave the lesson">✕</button>`}<div class="ticks" role="img" aria-label="Part ${at + 1} of ${m.beats.length}">${m.beats.map((_, i) => `<i class="${i < at ? 'done' : i === at ? 'on' : ''}"></i>`).join('')}</div>${P ? `<button class="btn quiet" id="note" aria-expanded="false">Teacher notes</button>${FLAG}<button class="btn quiet" data-go="${m.id}">Exit</button>` : (b.k === 'ask' ? VOICE : '') + FLAG}</div>${P ? `<aside id="notes" hidden><p><b>Ask:</b> ${fmt(m.teach.ask)}</p><p><b>Watch for:</b> ${fmt(m.teach.watch)}</p></aside>` : ''}`;
  let live = null; const onward = () => { if (at < m.beats.length - 1) return lesson(m, at + 1, board); if (!P && !location.hash.startsWith('#q=')) { (S.mods[m.id] = S.mods[m.id] || {}).learn = 1; today(); save(); } tell('done', m.id, P ? 'teach' : 'learn'); wrap(m, board); };
  const page = (body, foot) => { show(`${bar}${b.k === 'words' ? '' : keyFor(m, b)}<div class="card ${b.k}${b.k === 'do' && TYPED.includes(b.input.kind) ? ' two' : ''}">${body}</div><div class="sheet" id="sheet">${foot}</div>`, P ? 'play present' : 'play', m.lv); if (P) $('#note').onclick = e => { const n = $('#notes'); n.hidden = !n.hidden; e.target.setAttribute('aria-expanded', !n.hidden); }; flagOn({ item: `${m.id}:${at + 1}`, level: 0, seed: 0 }, b, () => live); };
  if (b.k === 'words') { page(`<h1 tabindex="-1">${b.title}</h1>${m.id === 'number' ? `<div class="vis">${V.draw({ t: 'named', n: 3, d: 4, top: 'numerator', bot: 'denominator' })}</div>` : m.id === 'bigger' ? `<div class="vis">${V.draw({ t: 'partials', a: 14, b: 23, ans: 322, p: [[200, '10 × 20'], [30, '10 × 3'], [80, '4 × 20'], [12, '4 × 3']] })}</div>` : ''}<dl class="wl">${b.list.map(([w, d]) => `<div><dt>${w}</dt><dd>${fmt(d)}</dd></div>`).join('')}</dl>`, `<div class="msg"><p class="hint">${P ? 'Say each one out loud together.' : 'You can look these up again while you practice.'}</p></div><div class="acts"><button class="btn big" id="nx">Got it</button></div>`); $('#nx').onclick = onward; return; }
  if (b.k === 'show') {
    let i = 0, was = 0; const draw = () => { const vv = b.steps[i][1], mv = vv && vv.t === 'trade'; page(`<h1 tabindex="-1">${fmt(b.title)}</h1><div class="vis">${V.draw(mv ? { ...vv, from: was } : vv)}</div><ol class="steplist">${b.steps.slice(0, i + 1).map((s, j) => `<li class="${j === i ? 'now' : ''}">${fmt(s[0])}</li>`).join('')}</ol>`, `<div class="msg"></div><div class="acts">${i ? '<button class="btn line" id="bk">Back</button>' : ''}<button class="btn big" id="nx">${i < b.steps.length - 1 ? 'Next step' : 'Got it'}</button></div>`); if (mv) { was = vv.step; const go = () => app.querySelectorAll('.mv').forEach(g => { g.style.transform = g.dataset.to; g.style.opacity = g.dataset.o; }); requestAnimationFrame(() => requestAnimationFrame(go)); } $('#nx').onclick = () => { if (i < b.steps.length - 1) { i++; draw(); say(b.steps[i][0].replace(/[{}]/g, '')); $('#nx').focus(); } else onward(); }; if (i) $('#bk').onclick = () => { i--; draw(); }; }; return draw();
  }
  if (b.k === 'do') {
    const it = { ...b }; let miss = 0; page(`<div class="ask"><h1 tabindex="-1">${fmt(b.q)}</h1>${b.vis ? `<div class="vis">${V.draw(b.vis)}</div>` : ''}</div><div id="w"></div>`, `<div class="msg"></div><div class="acts"><button class="btn big" id="ck" disabled>Check</button></div>`);
    const w = widget(it, () => { $('#ck').disabled = w.get() == null; }); live = w; $('#w').append(w.el); fit(); setTimeout(fit, 0); let done = false;
    const check = () => { if (done) return onward(); const a = w.get(); if (a == null) return; const j = judge(it, a); if (j.r === 'ok') { done = true; good(); foot('proud', 'That works.', b.done, 'Keep going', 1); } else { miss++; if (it.input.late) w.label(it.input.late); soft(); foot('encouraging', j.r === 'nudge' ? 'Almost.' : 'Not yet.', (j.why || b.hint) + (miss > 1 && j.why && j.why !== b.hint ? ' ' + b.hint : ''), 'Check'); } };
    $('#ck').onclick = check; keyer = e => { if (e.key === 'Enter' && !e.target.closest('button,input')) { if (!w.enter?.()) check(); } else w.key(e); }; return;
  }
  const o = G.shuf(b.opts), BG = [b.q, ...b.opts.map(x => x[0])].some(x => /\b[AB]\b/.test(plainT(String(x)).replace(/^A /, ''))) ? '1234' : 'ABCD', cnt = [o.map(() => 0), o.map(() => 0)]; let round = 0, open = false;
  const vis = () => b.vis ? `<div class="vis">${V.draw(b.vis)}</div>` : '';
  if (!P) {
    page(`<div class="who">${J('listening')}<p>${fmt(b.say)}</p>${HEAR}</div><h1 tabindex="-1">${fmt(b.q)}</h1>${vis()}<div class="opts n${o.length} pick">${o.map((x, i) => `<button data-i="${i}">${fmt(x[0])}</button>`).join('')}</div>`, `<div class="msg"><p class="hint">Take your best guess. It's okay to be wrong.</p></div>`); tell('line', `${m.id}.${at + 1}`);
    app.querySelectorAll('.pick button').forEach(x => { x.onclick = () => { tell('hush'); const i = +x.dataset.i, ok = o[i][1]; app.querySelectorAll('.pick button').forEach((y, j) => { y.disabled = true; if (o[j][1]) y.classList.add('yes'); else if (j === i) y.classList.add('mine'); }); ok ? good() : soft(); if (b.avis) $('.vis', app) ? $('.vis', app).innerHTML = V.draw(b.avis) : $('.opts', app).insertAdjacentHTML('beforebegin', `<div class="vis">${V.draw(b.avis)}</div>`); foot(ok ? 'proud' : 'thinking', ok ? b.after[0] : "Let's look at that one.", (ok ? '' : o[i][2] + ' ') + b.after[1], 'Keep going', 1); $('#ck').onclick = onward; }; }); return;
  }
  const paint = () => { const tot = r => cnt[r].reduce((a, x) => a + x, 0), t0 = tot(0), top = Math.max(...cnt[round]), split = tot(round) > 3 && top / tot(round) < .75;
    page(`<h1 tabindex="-1">${fmt(b.q)}</h1>${open && b.avis ? `<div class="vis">${V.draw(b.avis)}</div>` : vis()}<div class="opts board n${o.length}">${o.map((x, i) => `<div class="${open ? x[1] ? 'yes' : 'dim' : ''}"><b>${BG[i]}</b><span>${fmt(x[0])}</span>${open ? '' : `<span class="ct"><button data-c="${i},-1" aria-label="One fewer hand for ${BG[i]}">−</button><output>${cnt[round][i]}</output><button data-c="${i},1" aria-label="One more hand for ${BG[i]}">+</button></span>`}${t0 ? `<span class="hands">${round ? `first ${cnt[0][i]}, then ${cnt[1][i]}` : open ? `${cnt[0][i]} hand${cnt[0][i] === 1 ? '' : 's'}` : ''}</span>` : ''}</div>`).join('')}</div>`,
      open ? `<div class="msg">${J('happy')}<div><strong>${fmt(b.after[0])}</strong><p>${fmt(b.after[1])}</p></div></div><div class="acts"><button class="btn big" id="nx">Next</button></div>` : `<div class="msg"><p class="hint">${round ? 'Second vote. Who changed, and why?' : split ? 'The room is split. Give them one minute to convince a neighbor, then vote again.' : 'Hands up for each answer. Count with + or skip the counting.'}</p></div><div class="acts">${!round && split ? '<button class="btn line" id="rv">Vote again</button>' : ''}<button class="btn big" id="nx">Show the answer</button></div>`);
    app.querySelectorAll('[data-c]').forEach(x => { x.onclick = () => { const [i, d] = x.dataset.c.split(',').map(Number); cnt[round][i] = Math.max(0, cnt[round][i] + d); paint(); $(`[data-c="${x.dataset.c}"]`).focus(); }; }); if ($('#rv')) $('#rv').onclick = () => { round = 1; paint(); }; $('#nx').onclick = () => { if (open) return onward(); open = true; paint(); }; };
  paint();
}
const foot = (face, head, body, btn, ok) => { const s = $('#sheet'); s.className = 'sheet up ' + (ok ? 'ok' : 'no'); s.innerHTML = `<div class="msg">${J(face)}<div><strong>${fmt(head)}</strong>${body ? `<p>${fmt(body)}</p>` : ''}</div></div><div class="acts"><button class="btn big" id="ck">${btn}</button></div>`; say(`${head} ${body || ''}`.replace(/<[^>]+>|[{}]/g, '')); const c = $('#ck'); c.onclick = () => keyer && keyer({ key: 'Enter', target: document.body, preventDefault() {} }); if (ok) c.focus({ preventScroll: true }); fit(); };
function wrap(m, board) {
  show(`<div class="page"><div class="stopcard done"><div class="sv">${J('proud')}</div><div><h1 tabindex="-1">${board ? 'Now try it on your own' : "That's the idea. Now make it yours."}</h1><ul class="cans">${m.skills.map(s => `<li><i class="${A.status(peek(s[0]))}"></i><span>${s[2]}</span></li>`).join('')}</ul>
  ${board ? `<p>Students: open <b>Math with Jodi</b>, then <b>${m.name}</b>, then <b>Practice</b>. No device today? Use the paper sheet.</p><div class="row"><button class="btn big" data-go="${m.id}">Done</button><button class="btn line big" data-go="${m.id}-paper">Paper sheet</button></div>` : `<p>Ten questions, about 5 minutes. They get easier or harder to fit you.</p><div class="row"><button class="btn big" data-go="${m.id}-practice">Practice</button><button class="btn line big" data-go="">Later</button></div>`}</div></div></div>`, board ? 'stop present' : 'stop', m.lv);
}

/* ---------- practice ---------- */
const owner = id => MODS.find(m => m.skills.some(s => s[0] === id));
/* the picture after a first miss helps without printing the answer; the second one shows everything */
const veil = it => { const h = it.help, k = it.input.kind, a = k === 'int' ? String(it.ans) : k === 'num' ? H.n(it.ans) : null; if (h.t === 'cut') return V.draw({ ...h, blank: true }); if (a && h.t === 'array' && String(h.c) === a && !h.split) return V.draw({ ...h, hideC: true }); const s = V.draw(h); if (!a || !['bars', 'eq', 'boards', 'tb', 'db', 'nl', 'work', 'rect', 'tri', 'para', 'rt', 'triang', 'cg', 'big', 'boxx', 'ell'].includes(h.t) || new RegExp(`(^|\\D)${esc4(a)}(\\D|$)`).test(it.q)) return s; return s.replace(new RegExp(`>(${esc4(a)})<`, 'g'), '>?<').replace(new RegExp(`= ${esc4(a)}(?=<|$)`, 'g'), '= ?').replace(/aria-label="[^"]*"/, m => m.replace(new RegExp(`\\b${esc4(a)}\\b`, 'g'), 'unknown')); };
const esc4 = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const today = () => { const d = A.day(now()); if (!S.days.includes(d)) S.days = [...S.days, d].slice(-60); };
const tray = (m, n) => m.lv === 1 ? `<span class="tray" role="img" aria-label="${n} of 10 bales loaded">${[...Array(10)].map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>` : `<span class="rule" role="img" aria-label="${n} of 10 done"><b style="width:${n * 10}%"></b>${[...Array(9)].map((_, i) => `<i style="left:${(i + 1) * 10}%"></i>`).join('')}</span>`;
let lastQ = [];
/* every question comes from a number (its seed), so one that gets reported can be opened again exactly as it was */
const made = (id, t, n) => { G.seed(n); const it = G.make(id, t); G.unseed(); it.from = { item: id, level: t, seed: n }; return it; };
function fresh(id, t) { let it; for (let i = 0; i < 25; i++) { it = made(id, t, Math.floor(Math.random() * 1e9)); const k = it.q + JSON.stringify(it.vis || ''); if (!lastQ.includes(k)) { lastQ = [...lastQ, k].slice(-14); break; } } return it; }

/* ---------- "Something looks off" ---------- */
const WHY = [['answer', 'My answer should be right'], ['words', 'The question is confusing'], ['picture', 'The picture looks wrong'], ['other', 'Something else is off']];
const FLAG = '<button class="flag" id="flag" aria-label="Something looks off" title="Something looks off"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4m0 0c5-3 8 3 14 0v9c-6 3-9-3-14 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
/* what they picked, as numbers. Typed digits longer than 7 are left out, so nobody's phone number can travel. */
const picked = (it, w) => { let a = null; try { a = w && w.get(); } catch (e) {} if (a == null) return ''; const k = it.input?.kind; if (k === 'choice') return 'choice ' + a.i; const x = k === 'order' ? a.join(' < ') : k === 'frac' ? `${a.w ? a.w + ' ' : ''}${a.top}/${a.d}` : k === 'tape' ? `${a.n}/${a.d}` : k === 'array' ? `${a.r} by ${a.k}` : k === 'deal' ? '' : [].concat(k === 'build' ? +a : a).join(', '); return k !== 'order' && x.split(', ').some(y => y.replace(/\D/g, '').length > 7) ? '' : x.slice(0, 60); };
function flagOn(from, it, w) {
  const b = $('#flag'); if (!b) return; b.onclick = () => {
    const d = document.createElement('dialog'); d.className = 'flagbox'; d.setAttribute('aria-labelledby', 'fh');
    d.innerHTML = `<h2 id="fh">What looks off?</h2><div class="why">${WHY.map(x => `<button class="btn line" data-w="${x[0]}">${x[1]}</button>`).join('')}</div><button class="btn quiet" data-x>Never mind</button>`;
    document.body.append(d); d.addEventListener('close', () => { d.remove(); if (b.isConnected) b.focus({ preventScroll: true }); });
    d.onclick = e => { const x = e.target.closest('[data-w]'); if (e.target.closest('[data-x]') || e.target === d) return d.close(); if (!x) return;
      tell('report', { ...from, reason: x.dataset.w, answer: picked(it, w && w()) }); d.innerHTML = `<h2 id="fh" tabindex="-1">Thanks. We'll check it.</h2><button class="btn" data-x>Keep going</button>`; $('.btn', d).focus(); b.disabled = true; b.classList.add('sent'); b.setAttribute('aria-label', 'Sent. Thanks.'); };
    d.showModal(); };
}
function practice(m) {
  const list = A.plan(m, MODS.filter(x => !OFF.has(x.id)), S.skills, now(), G.shuf).map(id => ({ id })), log = {}; let done = 0, extra = 0, why = false; today();
  const ask = () => {
    if (!list.length) return finish(); const cur = list.shift(); if (OFF.has(owner(cur.id).id)) { cur.id = m.skills[list.length % 3][0]; cur.t = 0; }   /* switched off since this set was planned */
    const s = sk(cur.id), t = cur.t || A.tier(s), it = fresh(cur.id, t), old = !m.skills.some(x => x[0] === cur.id); let tries = 0, over = false; window.__cur = { it, id: cur.id, t };
    const p = Math.round(A.chance(s.th, t) * 100), split = TYPED.includes(it.input.kind);
    show(`<div class="top"><button class="x" data-go="${m.id}" aria-label="Leave practice">✕</button>${tray(m, done)}<button class="btn quiet" id="snd" aria-pressed="${!!S.sound}">Sound ${S.sound ? 'on' : 'off'}</button>${FLAG}</div>
      ${keyFor(owner(cur.id), it.q, it.vis, it.help)}<div class="card q ${split ? 'two' : ''}"><div class="ask"><p class="tag">${cur.again ? 'Another one like before' : old ? 'From an earlier stop' : NAME[cur.id]}</p><h1 tabindex="-1" class="${it.big ? 'huge' : ''}">${fmt(it.q)}</h1>${it.vis ? `<div class="vis">${V.draw(it.vis)}</div>` : ''}<div class="vis" id="help" hidden></div></div><div id="w"></div></div>
      <div class="sheet" id="sheet"><div class="msg"><button class="lk" id="whyb" aria-expanded="${why}">Why this question?</button> <button class="lk" id="wdb" aria-expanded="false">Words</button><p id="wd" hidden>${owner(cur.id).words.map(([w, d]) => `<b>${w}:</b> ${fmt(d)}`).join(' ')}</p><p id="why" ${why ? '' : 'hidden'}>${old ? 'This one is from an earlier lesson.' : cur.again ? 'You missed one like this, so here is a new one.' : `Skill: ${NAME[cur.id]}.`} ${t === 1 ? 'This one has a picture to lean on.' : t === 2 ? 'No picture to start. You can get one if you miss.' : 'This is the stretch version.'}</p></div><div class="acts"><button class="btn big" id="ck" disabled>Check</button></div></div>`, 'play', m.lv);
    $('#snd').onclick = e => { S.sound = S.sound ? 0 : 1; save(); e.target.textContent = 'Sound ' + (S.sound ? 'on' : 'off'); e.target.setAttribute('aria-pressed', !!S.sound); };
    $('#wdb').onclick = () => { const w = $('#wd'); w.hidden = !w.hidden; $('#why').hidden = true; why = false; $('#wdb').setAttribute('aria-expanded', !w.hidden); fit(); };
    $('#whyb').onclick = () => { $('#wd').hidden = true; why = !why; $('#why').hidden = !why; $('#whyb').setAttribute('aria-expanded', why); };
    const w = widget(it, () => { if (!over && $('#ck')) $('#ck').disabled = w.get() == null; }); $('#w').append(w.el); fit(); setTimeout(fit, 0); flagOn(it.from, it, () => w);
    const help = all => { if (it.help) { const d = $('#help'); d.innerHTML = all ? V.draw(it.help) : veil(it); d.hidden = false; const v = d.previousElementSibling; if (v.classList.contains('vis')) v.hidden = true; } };
    const first = ok => { A.answer(s, t, ok, now()); tell('tried', { ...it.from, ok }); const l = log[cur.id] = log[cur.id] || [0, 0]; l[1]++; if (ok) l[0]++; save(); };
    const end = (face, head, body, ok) => { over = true; w.el.inert = true; done = Math.min(10, done + (cur.again ? 0 : 1)); $('.top').children[1].outerHTML = tray(m, done); foot(face, head, body, list.length ? 'Next' : 'Finish', ok); $('#ck').focus({ preventScroll: true }); };
    const check = () => {
      if (over) return ask(); const a = w.get(); if (a == null) return; const j = judge(it, a);
      if (j.r === 'nudge') { soft(); return foot('encouraging', 'Almost.', j.why, 'Check'); }
      if (j.r === 'ok') { if (!tries) { if (!cur.again) first(true); good(); end('proud', G.pick(['Yes.', 'You got it.', "That's it.", 'Right on.', 'Nice thinking.']), it.how, 1); } else { good(); end('happy', 'There it is.', it.how, 1); } return; }
      tries++; soft(); if (tries === 1) { if (!cur.again) first(false); help(); if (it.input.late) w.label(it.input.late); foot('thinking', "Let's sit with that one.", j.why || (it.help ? 'Try it again with the picture.' : 'Take another look at the picture and try again.'), 'Check'); $('#ck').disabled = false; if (it.input.kind === 'choice') w.el.querySelectorAll('button')[a.i].disabled = true; if (extra < 3) { extra++; list.splice(Math.min(2, list.length), 0, { id: cur.id, t: Math.max(1, t - 1), again: 1 }); } }
      else { help(1); if (it.input.kind === 'choice') w.el.querySelectorAll('button').forEach((b, i) => { if (it.input.opts[i].ok) b.classList.add('yes'); }); end('encouraging', `Here's how it goes.`, it.how, 0); }
    };
    $('#ck').onclick = check; keyer = e => { if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); if (over || !w.enter?.()) check(); } else if (!over) w.key(e); };
  };
  const finish = () => {
    keyer = null; today(); S.mods[m.id] = { ...S.mods[m.id], prac: (S.mods[m.id]?.prac || 0) + 1 }; save(); tell('done', m.id, 'practice'); yay();
    const all = m.skills.every(x => (peek(x[0])?.days || []).length), i = MODS.indexOf(m), nx = MODS.slice(i + 1).find(x => !OFF.has(x.id)), shaky = m.skills.find(x => !(peek(x[0])?.days || []).length);
    show(`<div class="page"><div class="stopcard done"><div class="sv">${m.lv === 1 ? V.draw({ t: 'crates', h: 0, n: 1, o: 0 }) : m.lv === 2 ? V.draw({ t: 'tape', den: 10, max: 1, marks: [{ n: 10, d: 10, l: '{10/10}' }] }) : V.draw(m.icon)}</div><div><h1 tabindex="-1">${m.lv === 1 ? "That stack's done." : m.lv === 2 ? "That's a full foot of work." : "Ten done. Good work."}</h1>
      <ul class="cans">${m.skills.map(x => `<li><i class="${A.status(peek(x[0]))}"></i><span>${x[2]}<em>${log[x[0]] ? `${log[x[0]][0]} of ${log[x[0]][1]} on the first try. ` : ''}${words[A.status(peek(x[0]))]}</em></span></li>`).join('')}</ul>
      <div class="who">${J(all ? 'proud' : 'encouraging')}<p>${all ? "You showed every one of these today. I'll bring them back in a few days to see if they stuck." : `You're getting there. One more round will lean on "${plainT(shaky[1]).replace(/[?.]$/, '').toLowerCase()}."`}</p></div>
      <div class="row">${all && nx ? `<button class="btn big" data-go="${nx.id}">Next stop: ${nx.name}</button>` : all ? '<button class="btn big" data-go="">Back to the path</button>' : `<button class="btn big" id="again">One more round</button>`}<button class="btn line big" data-go="">All levels</button></div></div></div></div>`, 'stop', m.lv);
    if ($('#again')) $('#again').onclick = () => practice(m);
  };
  ask();
}

/* ---------- find my starting spot ---------- */
function finder() {
  const ON = MODS.filter(m => !OFF.has(m.id)); let list = ON, lo = 0, hi = 0, n = 0, two = null, from = 1;
  const AREAS = [['Adding, multiplying, fractions or decimals', 1, 3], ['Percents, negative numbers or equations', 4, 6], ['Shapes, graphs, chance or lines', 7, 10], ["I'm not sure", 1, 6]];
  const intro = () => { show(`<div class="page"><div class="stopcard"><div class="sv">${J('listening')}</div><div><h1 tabindex="-1">Let's find your spot</h1><p>What are you working on? Then it's a few questions, no grade. If you don't know one, say so. That helps just as much.</p><div class="areas">${AREAS.map((a, i) => `<button class="btn line big" data-a="${i}">${a[0]}</button>`).join('')}</div><div class="row"><button class="btn quiet" data-go="">Not now</button></div></div></div></div>`, 'stop', 1); app.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { const a = AREAS[+b.dataset.a]; from = a[1]; list = ON.filter(m => m.lv >= a[1] && m.lv <= a[2]); lo = 0; hi = list.length; ask(); }; }); };
  const done = () => { const past = lo >= list.length, i = MODS.indexOf(list[Math.min(lo, list.length - 1)]) + (past ? 1 : 0), m = MODS[Math.min(i, MODS.length - 1)]; S.start = m.id; openLv = m.lv; list.slice(0, lo).forEach(x => x.skills.forEach(y => { const s = sk(y[0]); if (!s.n) s.th = .6; })); save(); show(`<div class="page"><div class="stopcard done"><div class="sv">${V.draw(m.icon)}</div><div><h1 tabindex="-1">Start with "${m.name.replace(/[?]$/, '')}"</h1><p>${lo ? `You handled the ideas before this one. They'll still pop up in practice, so nothing gets rusty.` : from > 1 ? `This is where that topic begins. If it feels shaky, Level ${from - 1} comes right before it.` : 'Starting at the beginning gives you the strongest footing for everything after.'}</p><p>Think it's too easy or too hard? Every lesson is open.</p><div class="row"><button class="btn big" data-go="${m.id}">Go there</button><button class="btn line big" data-go="">See all the levels</button></div></div></div></div>`, 'stop', m.lv); };
  const step = ok => { n++; if (!ok) { hi = Math.min(hi, two == null ? Math.floor((lo + hi) / 2) : two); two = null; } else if (two == null) { two = Math.floor((lo + hi) / 2); } else { lo = two + 1; two = null; } lo >= hi || n >= 12 ? done() : ask(); };
  const ask = () => { const i = two == null ? Math.floor((lo + hi) / 2) : two, m = list[i], id = m.skills[two == null ? 0 : m.skills.length - 1][0], it = fresh(id, 2); window.__cur = { it, id }; show(`<div class="top"><button class="x" data-go="" aria-label="Stop">✕</button><strong>Finding your spot</strong>${FLAG}</div>${keyFor(m, it.q, it.vis)}<div class="card q ${TYPED.includes(it.input.kind) ? 'two' : ''}"><div class="ask"><p class="tag">Question ${n + 1}</p><h1 tabindex="-1" class="${it.big ? 'huge' : ''}">${fmt(it.q)}</h1>${it.vis ? `<div class="vis">${V.draw(it.vis)}</div>` : ''}</div><div id="w"></div></div><div class="sheet"><div class="msg"></div><div class="acts"><button class="btn line big" id="dk">I don't know yet</button><button class="btn big" id="ck" disabled>Next</button></div></div>`, 'play', m.lv);
    const w = widget(it, () => { if ($('#ck')) $('#ck').disabled = w.get() == null; }); $('#w').append(w.el); fit(); setTimeout(fit, 0); flagOn(it.from, it, () => w); const c = () => { const a = w.get(); if (a != null) step(judge(it, a).r !== 'no'); }; $('#ck').onclick = c; $('#dk').onclick = () => step(false); keyer = e => { if (e.key === 'Enter' && !e.target.closest('button')) c(); else w.key(e); }; };
  intro();
}

/* ---------- paper ---------- */
const EXPLAIN = {
  place: 'Sam says 304 and 34 are the same because a zero is nothing. Is he right?',
  addsub: 'You break up a stack of 10 so you have enough loose bales. Did the number of bales change?',
  multiply: 'You know 5 × 8 = 40. How can that help you find 7 × 8?',
  divide: '26 bales need to move. A pickup holds 8. Why does it take 4 trips and not 3?',
  bigger: 'Sam says 14 × 23 is 212, because 10 × 20 = 200 and 4 × 3 = 12. What did he leave out?',
  which: '"Marcus has 5 more than Sarah. Marcus has 20." Sam added and got 25 for Sarah. What happened?',
  factors: 'Sam says 9 is prime because it is odd. How would you show him it is not?',
  sharing: '3 friends share 2 boards evenly. Sam says it can\'t be done. What would you tell him?',
  number: 'Is {5/4} of a foot longer or shorter than 1 foot?',
  same: 'Why are {1/2} and {4/8} the same length, even though the numbers are different?',
  compare: 'Sam says {1/8} is bigger than {1/4} because 8 is bigger than 4. What would you show him?',
  addfrac: 'Sam says {1/2} + {1/3} = {2/5}. How can you tell that is too small without working it out?',
  multfrac: 'When you multiply 20 by {3/4}, will the answer be more or less than 20?',
  divfrac: 'Why is the answer to 3 ÷ {1/2} bigger than 3?'
};
const PKEY = () => `<p class="pk"><svg viewBox="0 0 34 16">${V.bale(17, 8, 16, 'peach', 14)}</svg> 1 bale <svg viewBox="0 0 30 34">${V.stackOf10(0, 0, 30)}</svg> 1 stack = 10 bales <svg class="w" viewBox="0 0 200 34">${V.trailerAt(0, 0, 200)}</svg> 1 trailer = 100 bales</p>`;
/* one page if it fits; two if the pictures need room, so graphs stay big enough to write on */
function sheet(m, seed) { V.paper(true); try { const one = sheet0(m, seed), d = document.createElement('div'); d.className = 'sheets bw'; d.style.cssText = 'position:absolute;left:-9999px;top:0;display:block'; d.innerHTML = one; document.body.append(d); const w = d.querySelector('.ws'), k = d.querySelector('.key'), end = e => e.lastElementChild.getBoundingClientRect().bottom - e.getBoundingClientRect().top; const z = parseFloat(getComputedStyle(w).zoom) || 1, two = end(w) > (1056 - 38) * z || w.scrollWidth > w.clientWidth + 1 || [...w.querySelectorAll('.v')].some(x => /grid|protractor|crossing|parallel lines|box plot/.test(x.getAttribute('aria-label'))); const small = end(k) > (1056 - 38) * z; let out = one; if (two || small) { out = sheet0(m, seed, two, small); d.innerHTML = out; if ([...d.querySelectorAll('.ws:not(.key)')].some(e => end(e) > (1056 - 38) * z)) out = sheet0(m, seed, 2, small); } d.remove(); return out; } finally { V.paper(false); } }
/* questions that need a finger on screen get a pencil version */
const onPaper = it => { const I = it.input; if (it.paper || !['mark', 'point', 'order'].includes(I.kind)) return it; if (I.kind === 'mark') it.paper = { q: it.q.replace(/^Slide the marker to/, 'Mark'), vis: { t: 'nl', a: I.a, b: I.b, step: I.step, every: I.every }, a: H.n(it.ans) }; if (I.kind === 'point') it.paper = { q: it.q, vis: { t: 'cg', a: I.a, b: I.b }, a: it.how }; if (I.kind === 'order') it.paper = { q: `Write them in order, <b>least to greatest</b>: ${I.items.join(', ')}`, a: it.ans.join(', ') }; return it; };
const pairText = it => { const I = it.input, [a, b] = it.ans.map(H.n); return I.sep === 'x +' ? `${I.pre || ''} ${H.lin(...it.ans)}` : I.pow ? `${a} × 10<sup>${b}</sup>` : I.sep === ',' ? `(${a}, ${b})` : I.sep === 'y =' ? `x = ${a}, y = ${b}` : I.sep === 'adult and' ? `${a} adult, ${b} kid` : `${a} ${I.sep} ${b}${I.post ? ' ' + I.post : ''}`; };
function sheet0(m, seed, two, small) {
  G.seed(seed); const pickItem = (id, t) => { for (let i = 0; i < 60; i++) { const it = onPaper(G.make(id, t)); if ((['int', 'frac', 'choice', 'num', 'pair'].includes(it.input.kind) || it.paper) && !it.story) return it; } return onPaper(G.make(id, 2)); };
  const [a, b, c] = m.skills.map(s => s[0]), set = [[a, 1], [b, 1], [c, 1], [b, 2], [a, 2], [c, 2], [a, 3], [c, 3], [b, 3]], used = new Set();
  const its = set.map(([id, t]) => { let it; for (let i = 0; i < 20; i++) { it = pickItem(id, t); if (!used.has(it.q)) break; } used.add(it.q); return it; }); G.unseed();
  const ansOf = it => it.paper ? it.paper.a : it.input.kind === 'choice' ? it.input.vis ? `Board ${'ABC'[it.input.opts.findIndex(o => o.ok)]}` : it.ans : it.input.kind === 'frac' ? (() => { const f = it.ans, s = it.form === 'simplest' || it.form === 'top' ? `{${f.n}/${f.d}}` : G.mix(f); return s; })() : it.input.kind === 'num' ? H.n(it.ans) : it.input.kind === 'pair' ? pairText(it) : String(it.ans);
  const q = (it, i) => { let v = it.paper ? it.paper.vis : it.vis; if (i > 2 && !it.paper && v && ['array', 'area', 'sheet'].includes(v.t)) v = null; if (i > 2 && v && v.t === 'tape') v = { ...v, W: 250 }; return `<li class="${v || it.input.vis ? 'hasv' : ''}"><b class="no">${i + 1}</b><div><p>${fmt(it.paper ? it.paper.q : it.q)}</p>${v ? V.draw(v) : ''}${!it.paper && it.input.kind === 'choice' ? `<ul class="${it.input.vis ? 'pv' : it.input.opts.every(o => String(o.v).replace(/[{}]/g, '').length < 9) ? 'two' : ''}">${it.input.opts.map((o, j) => `<li><i></i>${it.input.vis ? `<span>${'ABC'[j]}</span>` + V.draw(o.vis) : `<span>${fmt(o.v)}</span>`}</li>`).join('')}</ul>` : it.paper && it.paper.vis ? '' : '<div class="work"></div>'}</div></li>`; };
  const head = (k, pg) => `<header><div><b>Allgood<em>Academy</em></b><span>Math, Level ${m.lv}</span></div>${k ? '<strong>Answer key. Teacher keeps this page.</strong>' : '<span>Name ______________________ Date __________</span>'}</header><h1>${pg ? m.name.replace(/[?]$/, '') + ', page 2' : m.name}</h1>`;
  const TURN = `<p class="turn">More on the next page</p></article><article class="ws two ${two === 2 ? 'even' : ''}">${head(0, 1)}`;
  return `<article class="ws ${two ? 'two' : ''}">${head()}<p class="can">${m.skills.map(s => s[2]).join(' ')}</p>${['place', 'addsub'].includes(m.id) ? PKEY() : ''}<h2>Warm up</h2><ol class="rows">${its.slice(0, 3).map(q).join('')}</ol>${two === 2 ? TURN : ''}<h2>On your own</h2><ol class="g3">${its.slice(3, 6).map((x, i) => q(x, i + 3)).join('')}</ol>${two && two !== 2 ? TURN : ''}<h2>Stretch</h2><ol class="g3">${its.slice(6).map((x, i) => q(x, i + 6)).join('')}</ol><div class="talk"><b>Explain it to someone.</b> ${fmt(m.explain || EXPLAIN[m.id])} Draw or write how you know.</div></article>
  <article class="ws key ${small ? 'small' : ''}">${head(1)}<ol class="keys">${its.map((it, i) => `<li><b class="no">${i + 1}</b><div><strong>${fmt(ansOf(it))}</strong><p>${fmt(it.how)}</p></div></li>`).join('')}</ol><p><b>Words:</b> ${m.words.map(w => w[0].toLowerCase()).join(', ')}.</p>${its.some(x => x.input.kind === 'frac') ? '<p>Any equal fraction counts, unless the question asks for the smallest numbers.</p>' : ''}<h2>Explain it to someone</h2><p>Listen for something like: ${fmt(m.listen || LISTEN[m.id])}</p><h2>When you teach the lesson together</h2><p>${fmt(m.teach.watch)}</p><p><b>The mistaken idea it goes after:</b> "${fmt(m.trap)}"</p><p class="fine">Standards: ${m.std.join(', ')} (Common Core). allgoodacademy.com</p></article>`;
}
const LISTEN = {
  place: 'No. The zero holds the tens place. In 304 the 3 is worth 300. In 34 it is worth 30.',
  addsub: 'No. The ten bales went from stacked to loose. The total is the same.',
  multiply: '7 groups of 8 is 5 groups and 2 more groups. 40 + 16 = 56.',
  divide: 'Three trips move 24. The last 2 bales still need a ride, so it takes a fourth trip.',
  bigger: 'He left out 10 × 3 = 30 and 4 × 20 = 80. The answer is 322.',
  which: 'Marcus is the one with more, so Sarah has fewer. 20 − 5 = 15. The word "more" does not always mean add.',
  factors: '9 bales make 3 even rows of 3, so 9 has a factor besides 1 and 9. It is odd, but it is not prime.',
  sharing: 'Cut each board into 3. Each friend takes 1 piece from each board, so each gets {2/3} of a board.',
  number: 'Longer. {4/4} makes a whole foot, and there is {1/4} more.',
  same: 'Each half was cut into 4 smaller pieces. There are more pieces, but the same amount of board.',
  compare: 'Cutting into 8 makes smaller pieces than cutting into 4, so {1/8} is less than {1/4}.',
  addfrac: '{2/5} is less than {1/2}, but he started with {1/2} and added more. The answer is {5/6}.',
  multfrac: 'Less. You are taking only {3/4} of the 20, which is 15.',
  divfrac: 'It asks how many halves fit in 3. Two fit in each whole, so 6.'
};
let seedN = 1;
function paper(m) {
  const s = MODS.indexOf(m) * 1000 + seedN; show(`<div class="page wide"><div class="ptop"><button class="back" data-go="${m.id}">Back</button><h1 tabindex="-1">Paper sheet: ${m.name}</h1><div class="row"><button class="btn" id="dl" hidden>Download this sheet</button><button class="btn line" id="new">New numbers</button></div></div><div class="sheets bw">${sheet(m, s)}</div></div>`, 'paper', m.lv);
  $('#new').onclick = () => { seedN++; paper(m); };
  const file = `math-level-${m.lv}-${m.id}-sheet-${seedN}.html`, html = () => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${m.name}: paper sheet</title><style>${[...document.styleSheets].filter(s => s.ownerNode === $('#css')).flatMap(s => [...s.cssRules]).map(r => r.cssText).join('\n').replace(/url\("?\//g, m => m.replace('/', location.origin + '/'))}</style></head><body class="paper print"><svg width="0" height="0" style="position:absolute">${$('#pats').innerHTML}</svg><div class="sheets bw">${sheet(m, s)}</div><script>onload=()=>print()<\/script></body></html>`;
  const b = $('#dl'); if (window.claude?.use) window.claude.use('downloads').then(d => { if (d && b.isConnected) { b.hidden = false; b.onclick = async () => { try { await d.save({ filename: file, data: html() }); say('Saved. Open the file to print it.'); } catch (e) { say('The sheet was not saved.'); } }; } }); else { b.hidden = false; b.onclick = () => { const x = document.createElement('a'); x.href = URL.createObjectURL(new Blob([html()], { type: 'text/html' })); x.download = file; x.click(); }; }
}

/* ---------- routes ---------- */
function route() {
  keyer = null; document.querySelectorAll('dialog.flagbox').forEach(d => d.close()); const h = decodeURIComponent(location.hash.slice(1)); if (h.startsWith('q=')) return again(h.slice(2)); const [id, what] = h.split('-'), m = mod(id);
  if (id === 'finder') return finder(); if (!m) return home(); if (OFF.has(id)) return resting(m); if (what) tell('start', id, what);
  ({ learn: () => lesson(m, 0), teach: () => lesson(m, 0, true), practice: () => practice(m), paper: () => paper(m) }[what] || (() => stop(m)))();
}
const resting = m => show(`<div class="page"><div class="stopcard"><div class="sv">${J('thinking')}</div><div><h1 tabindex="-1">We're fixing this lesson</h1><p>"${m.name}" will be back soon. Every other lesson is open.</p><div class="row"><button class="btn big" data-go="">See all the levels</button></div></div></div></div>`, 'stop', m.lv);
/* #q=<skill>~<tier>~<seed> opens one question exactly as it was made, and #q=<lesson>:<part> opens that part of a lesson.
   For checking a report. Nothing done here is saved or counted. */
function again(x) {
  const [id, t, n] = x.split('~'); if (x.includes(':')) { const [l, p] = x.split(':'), m = mod(l); return m && m.beats[p - 1] ? lesson(m, p - 1) : home(); }
  if (!owner(id) || ![1, 2, 3].includes(+t) || !/^\d{1,10}$/.test(n || '')) return home(); const it = made(id, +t, +n), m = owner(id); let w;
  show(`<div class="top"><button class="x" data-go="" aria-label="Close">✕</button><strong>One question, just as it was</strong></div><div class="card q ${TYPED.includes(it.input.kind) ? 'two' : ''}"><div class="ask"><p class="tag">${NAME[id]}</p><h1 tabindex="-1" class="${it.big ? 'huge' : ''}">${fmt(it.q)}</h1>${it.vis ? `<div class="vis">${V.draw(it.vis)}</div>` : ''}</div><div id="w"></div></div><div class="sheet" id="sheet"><div class="msg"></div><div class="acts"><button class="btn big" id="ck" disabled>Check</button></div></div>`, 'play', m.lv);
  w = widget(it, () => { if ($('#ck')) $('#ck').disabled = w.get() == null; }); $('#w').append(w.el); fit(); const c = () => { const a = w.get(); if (a == null) return; const j = judge(it, a); foot(j.r === 'ok' ? 'proud' : 'thinking', j.r === 'ok' ? 'Marked right' : j.r === 'nudge' ? 'Almost' : 'Marked wrong', `${j.why || ''} ${it.how}`, 'Check'); }; $('#ck').onclick = c; keyer = e => { if (e.key === 'Enter' && !e.target.closest?.('button')) c(); else w.key(e); };
}
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
addEventListener('hashchange', route); 
/* what site.js can do to the lessons */
/* Drawn again when something arrives after the page did. Only the path and a lesson's own page are: nobody loses a question, a
   finished screen or their place, and the words in the search box and the focus stay put. A lesson that is now off always goes. */
const redraw = () => {
  const [id, what] = location.hash.slice(1).split('-'); if (OFF.has(id)) return route(); if (id.startsWith('q=') || id === 'finder' || what) return;
  const y = scrollY, f = document.activeElement, at = f && f !== document.body && app.contains(f) ? f.id ? '#' + f.id : ['go', 'lv'].filter(k => k in f.dataset).map(k => `[data-${k}="${f.dataset[k]}"]`)[0] : null; route(); scrollTo(0, y); if (at) $(at, app)?.focus({ preventScroll: true });
};
const keepS = () => { if (!quiet()) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
window.MathJodi = { fit, setOff: ids => { OFF = new Set(ids); redraw(); }, progress: () => S, restore: x => { if (x && x.v === 1) { S = { ...S, ...x }; keepS(); redraw(); } }, blank: () => { S = { v: 1, skills: {}, mods: {}, days: [], sound: 1, start: null }; try { localStorage.removeItem(KEY); } catch (e) {} route(); } };
window.mod2 = mod; window.__math = { sheet, S: () => S }; route();
if (SITE.openLevel && !location.hash) $(`[data-lv="${SITE.openLevel}"]`)?.scrollIntoView();
}
