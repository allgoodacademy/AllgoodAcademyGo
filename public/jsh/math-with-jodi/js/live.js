/* MATH WITH JODI, taught live (AA-282, MJ5): what the shared live kit needs from these lessons. docs/live-kit.md,
   /jsh/shared/lab-live.js. One adapter for all 73. The kit owns the board, the votes, the talk, the second vote and every count.

   HOW A CLASS GOES, about 10 minutes: the first question is a live vote. Then the lesson's steps and words on the board, moved by
   the teacher. Then each student tries one on their own screen (the kit's "their turn": nothing is sent or kept). Then the
   second question is a live vote. Then each student does that lesson's Practice alone, which is the only part that counts as theirs.

   The lesson the class is in is the live record's `group`. A stop's id and choice ids are the ones in
   public/data/math-with-jodi-live.json (npm run build:math-lessons), where the class report reads the words. Teacher notes are
   in that file and on the paper sheet's key, for the private view: never here, never on the board.

   A teacher with no class, or nobody signed in, gets the same board with raised hands. */
(() => {
const J = window.MathJodi, SITE = window.MathSite, { plain } = H, byId = id => MODS.find(m => m.id === id), on = m => !J.isOff(m.id);
const vis = (m, v, b) => v ? `<div class="mj-pic">${J.keyFor(m, b)}${V.draw(v)}</div>` : '';
const NOTE = '<p>Each student is doing ten questions of their own in <b>Practice</b>. They get easier or harder to fit the student.</p>';
const paper = id => `<p><a class="mj-paper" href="#${id}-paper" target="_blank" rel="noopener">Paper sheet for anyone off their device<span class="sr"> (opens in a new tab)</span></a></p>`;
/* the lesson's own five parts, always in this order: ask, show, words, do, ask */
const made = new Map(), stops = id => { if (!made.has(id)) { const m = byId(id); made.set(id, !m ? [] : m.beats.filter(b => b.k === 'ask').map((b, i) => stop(m, b, i))); } return made.get(id); };
function stop(m, b, i) {
  const s = { id: `${m.id}-${i + 1}`, m, b, title: b.q, q: b.q, setup: '', head: b.after[0], body: `<p>${J.fmt(b.after[1])}</p>`,
    opts: b.opts.map((o, k) => [`c${k + 1}`, o[0], o[1]]), pic: vis(m, b.vis, b), picAfter: vis(m, b.avis || b.vis, b) };
  if (b.opts.some(o => /\b[AB]\b/.test(plain(o[0]).replace(/^A (?=[a-z])/, '')))) s.marks = '1234';   /* "Mix A" is a choice: never beside a mark that says B */
  if (i) { s.before = { title: m.beats.find(x => x.k === 'show').title, tag: 'Watch how it works', go: 'See how it works' }; s.try = true; }
  return s;
}
/* The steps, then the words, one tap at a time. A view of the board only: a reload starts them over. */
function steps(s, scene, ready, { body, foot }) {
  const { m } = s, sh = m.beats.find(b => b.k === 'show'), wd = m.beats.find(b => b.k === 'words'), n = sh.steps.length, go = foot.querySelector('#lk-vote'); let i = 0, was = 0;
  const list = document.createElement('ol'); list.className = 'steplist'; body.append(list);
  const back = Object.assign(document.createElement('button'), { type: 'button', className: 'lk-ghost', id: 'mj-back', textContent: 'Back' }), next = Object.assign(document.createElement('button'), { type: 'button', className: 'lk-cta', id: 'mj-next' });
  go.before(back, next);
  const draw = () => {
    const last = i === n, v = last ? null : sh.steps[i][1], mv = v && v.t === 'trade';
    scene.innerHTML = last ? `<div class="mj-words"><h3>${wd.title}</h3>${J.wordPic(m)}${J.wordList(wd)}</div>` : `<div class="mj-pic">${J.keyFor(m, sh)}${V.draw(mv ? { ...v, from: was } : v)}</div>`; scene.scrollTop = 0;
    if (mv) { was = v.step; J.moveOn(scene); }
    list.innerHTML = sh.steps.slice(0, i + 1).map((x, j) => `<li class="${j === i ? 'now' : ''}">${J.fmt(x[0])}</li>`).join('') + (last ? `<li class="now">${wd.list.length > 1 ? 'Now the words. Say each one' : 'Now the word. Say it'} out loud together.</li>` : '');
    list.lastElementChild.scrollIntoView({ block: 'nearest' }); back.hidden = !i; next.hidden = last; go.hidden = !last; next.textContent = i === n - 1 ? wd.list.length > 1 ? 'Show the words' : 'Show the word' : 'Next step';
    document.getElementById('ll-say').textContent = last ? `${plain(wd.title)}. ${wd.list.map(w => plain(w.join(': '))).join(' ')}` : plain(sh.steps[i][0]);
    if (last) ready();
  };
  next.onclick = () => { i++; draw(); (i === n ? go : next).focus({ preventScroll: true }); }; back.onclick = () => { i--; draw(); next.focus({ preventScroll: true }); };
  draw();
}
let at = '';   /* the lesson on this board */
const mark = h => history.replaceState(null, '', location.pathname + location.search + h);
LabLive.init({ id: 'math-with-jodi', name: 'Math with Jodi', local: true, lazy: true,
  voice: { available: false, on: false, set() {}, saved: () => 'read', stop() {}, queue() {} },
  begin() { if (at) mark(`#${at}`); at = ''; J.route(); }, clear() {},
  opened(r) { at = r.group; if (!r.run) SITE.start(at, 'teach'); },
  lesson: {
    html: J.fmt, plain, noFilm: true, noPlace: true, wrapLine: 'Math with Jodi is here if you want to practice on your own.',
    sections: () => LEVELS.map(l => ({ id: String(l.n), name: `Level ${l.n}: ${l.sub}`, groups: MODS.filter(m => m.lv === l.n && on(m)).map(m => [m.id, m.topic, m.topic === m.name ? '' : plain(m.name)]) })).filter(x => x.groups.length),
    sectionAsk: 'Which level?', groupAsk: 'Which lesson?', firstGroup: () => MODS.find(on).id, groupName: id => (byId(id) || { name: '' }).name,
    stops, order: id => Object.fromEntries(stops(id).map(s => [s.id, G.shuf(s.opts.map(o => o[0]))])),
    takeaway: { head: id => plain(byId(id).name), line: id => byId(id).skills.map(k => plain(k[2])).join(' ') },
    stopWord: 'Question', checkWord: 'Show the answer', answerWord: 'The answer', agreeWord: 'You got it', hitWord: 'got it',
    talkAsk: 'Which one did you pick, and why?', talkSeat: 'Tell someone which one you picked, and why.', paceWords: ['Questions 1 to 5', 'Questions 6 to 10'],
    aloneButton: 'On to practice', ownHead: 'Now it\'s their own practice', ownLine: id => NOTE + paper(id), ownText: id => NOTE + paper(id),
    ownLocal: id => `<p>Open <b>Math with Jodi</b>, then <b>${J.fmt(byId(id).name)}</b>, then <b>Practice</b>. It's ten questions, and they get easier or harder to fit you.</p>${paper(id)}`,
    reportHead: 'How your class voted', reportHits: 'Votes for the answer', reportAlone: 'Votes don\'t count toward skills. What each student did in <b>Practice</b> does.',
    take(s, hit, id) { const o = id && s.b.opts[id.slice(1) - 1]; return `<div class="lk-you">${!hit && o && o[2] ? `<p>${J.fmt(o[2])}</p>` : ''}<p><b>${J.fmt(s.head)}.</b> ${J.fmt(s.b.after[1])}</p></div>`; },
    tryIt: (s, box) => J.tryOne(s.m, box),
  },
  scene(phase, s) { if (phase === 'report' && at) SITE.done(at, 'teach'); return !s ? '' : phase === 'before' || phase === 'try' ? ' ' : phase === 'rock' ? s.picAfter : s.pic; },
  before: steps, tryBoard: (s, scene) => J.tryOne(s.m, scene),
  /* a student's own ten questions: this lesson's, whatever page they came from */
  place() {}, savePlace() {}, solo(r) { LabLive.at(1, 2); J.practice(r.group); }, pause() { J.rest(); mark(SEAT); },
});
const SEAT = location.hash;
/* Start one lesson (or '' to pick), once the switches are read: a lesson that is off can't be started. */
window.MathLive = { async start(id) { const h = location.hash; await SITE.switches(); if (location.hash !== h) return; if (id && J.isOff(id)) return J.route(); 
  try { await LabLive.start(id, () => location.hash === h); if (location.hash !== h && !document.documentElement.matches('.lk-live')) J.route(); }
  catch (e) { console.warn('[math-with-jodi] the board did not open', e); const p = document.querySelector('.opening'); if (p) p.textContent = 'The board didn\'t open. Check your connection, then reload this page.'; } } };
const first = decodeURIComponent(location.hash.slice(1)); if (/^[a-z]+-teach$/.test(first) && byId(first.slice(0, -6))) window.MathLive.start(first.slice(0, -6));
/* The Back button with the board or a seat up: the page starts over at that address, and the class stays live to come back to. */
addEventListener('hashchange', () => { if (LabLive.holds() && document.documentElement.matches('.lk-live,.lk-seated')) location.reload(); });
})();
