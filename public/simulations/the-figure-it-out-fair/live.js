/* THE FIGURE-IT-OUT FAIR, taught live: what the shared live kit needs from the nine booths. docs/live-kit.md,
   /jsh/shared/lab-live.js. One adapter, one `group` for each booth. The kit owns the board, the votes, the talk, the second vote
   and every count.

   HOW A CLASS GOES, about 15 minutes for one booth: Jodi's explainer plays on the board. Then three votes, one for each bulb
   (class.js: the same three every time). Then each student does that booth's ribbon round alone, with new questions and no hints.
   That round is the only part that counts as theirs. If the class stops early, a student gets the bulbs it didn't reach first.

   A teacher with no class, or nobody signed in, gets the same board with raised hands: that is this lesson's Present mode. */

/* A question's picture as it is asked and once it is answered. Also on the paper sheets (paper.js). */
function pictures(it) {
  const right = it.opts.find(o => o.ok);
  return {
    words: () => { const how = 'Say how they go together', pr = it.kind === 'pair' && right.t.split(' \u2192 ');
      return it.kind === 'say' ? [shelf(it.a, 'How do they go together?', it.b), shelf(it.a, it.right, it.b, 1)]
        : pr ? [shelf(it.a, how, it.b), shelf(it.a, it.s1, it.b, 1) + shelf(pr[0], it.right, pr[1], 1)]
        : [shelf(it.a, how, it.b) + shelf(it.c, '', '?'), shelf(it.a, it.s1, it.b, 1) + shelf(it.c, it.right, it.ans, 1)]; },
    numbers: () => [towerSVG(it.shown, it.jumps, { show: 0 }), towerSVG(it.shown, it.jumps, { show: 9, last: it.ans })],
    shapes: () => { const seq = seqPics(); return [seq, `<div class="fair-open">${seq}<figure><svg ${T0} role="img" aria-label="Opened up: holes at ${where16(it.ans)}">${openTicket(it.ans, it.folds.map(k => foldLine(k)).join(''))}</svg><figcaption>Opened up. The red ${it.folds.length > 1 ? 'lines are the folds' : 'line is the fold'}.</figcaption></figure></div>`]; },
    wclass: () => it.kind === 'name' ? [hoopW(it, null, '?'), hoopW(it, null, it.name)] : [hoopW(it, '?', ''), hoopW(it, right.t, Cap(it.name), 1)],
    nanalog: () => [machH(it), machH(it, { chip: ruleOf(it).chip, val: it.ans })],
    fclass: () => [hoopS(it), hoopS(it, right.sh)],
    sentence: () => [`<div class="marq">${gapS(it.s)}</div>`, `<div class="marq">${gapS(markS(it.s, it.kind === 'clue' ? it.clue : it.kind === 'turn' ? it.turn : ''), it.ans, 'won')}</div>`],
    npuzzle: () => { const t = fullSide(it); return [defH(it) + balSVG(it.L, it.R), defH(it) + balSVG(it.L, it.R, { val: it.ans, good: 1, tot: [t, t] })]; },
    matrix: () => [quiltH(it), quiltH(it, 1)],
  }[it.lesson]();
}
/* What Jodi says about one choice: the same words a student alone gets. The page's own functions read the question from `item`. */
function about(it, o) {
  return { words: wordSay, numbers: numSay, shapes: x => foldSay(x.ok, x.m), wclass: groupSay, nanalog: machSay, fclass: shgSay, sentence: sentSay, npuzzle: balSay, matrix: quiltSay }[it.lesson](o);
}
const withItem = (it, fn) => { const was = item; item = it; try { return fn(); } finally { item = was; } };

(() => {
const SEAT = location.hash, NAME = 'The Figure-It-Out Fair';
/* A choice that is a picture still has its words: for a screen reader, the hands and the report. */
const PICS = new Map(), words = o => { if (o.t && !o.sh) return o.t; const t = o.sh ? Cap(o.t) : `Holes at ${where16(o.holes)}`; PICS.set(t, `<span class="fair-pick">${o.sh ? shPic(o.sh) : `<svg ${T0} aria-hidden="true">${openTicket(o.holes)}</svg>`}<span class="sr">${esc(t)}</span></span>`); return t; };
const made = new Map(), stops = id => { if (!made.has(id)) made.set(id, CLASS[id] ? CLASS[id].stops.map((s, i) => withItem(s.it, () => stop(id, s, i))) : []); return made.get(id); };
function stop(id, s, i) {
  const [pic, picAfter] = pictures(s.it).map(h => `<div class="fair-q" style="--accent:${ACC[booth(id).part]}">${h}</div>`);
  return { id: `${id}-${i + 1}`, at: i, title: s.q, q: s.q, setup: '', head: s.head, body: `<p>${about(s.it, s.it.opts.find(o => o.ok))}</p>`, pic, picAfter,
    say: s.it.opts.map(o => about(s.it, o)), opts: s.it.opts.map((o, k) => [`c${k + 1}`, words(o), !!o.ok]),
    ...(i ? {} : { before: { title: INTROS[id].title, tag: 'Watch first', todo: 'Watch this with your class. Then open the vote.', go: 'Watch it' } }) };
}
let at = '', film = false, wonAt = '';   /* the booth on this board; Jodi's explainer is up; the ribbon this student won for the class */
const quietFilm = () => { film = false; if (stopAnim) { stopAnim(); stopAnim = null; } };
const lit = n => `<div class="bulbs fair-lit" role="img" aria-label="${n} of 3 bulbs lit">${[0, 1, 2].map(i => bulb(i < n ? 1 : 0)).join('')}</div>`;
const paper = id => `<p><a class="fair-paper" href="#${id}-paper" target="_blank" rel="noopener">Paper sheet for anyone off their device<span class="sr"> (opens in a new tab)</span></a></p>`;
const ROUND = '<p>Each student is in the <b>ribbon round</b>: five new questions, with no hints. Four right wins the ribbon.</p>';
LabLive.init({ id: 'the-figure-it-out-fair', name: NAME, local: true, lazy: true,
  voice: { get available() { return film && !$('#snd').hidden; }, get on() { return Voice.on; }, set(v) { if (v !== Voice.on) Voice.set(v); }, saved: () => Voice.on ? 'listen' : 'read', stop() {}, queue() {} },
  begin() { quietFilm(); const id = at; at = ''; id ? goIn(id) : map(); }, clear() {},
  opened(r) { at = r.group; },
  lesson: {
    html: t => PICS.get(t) || esc(t), plain: t => String(t), noFilm: true, noPlace: true, wrapLine: 'The fair is here if you want to play it on your own.',
    groups: BOOTHS.map(b => [b.id, b.name, b.part]), groupAsk: 'Which booth?', firstGroup: () => at || BOOTHS[0].id, groupName: id => (booth(id) || { name: '' }).name,
    stops, order: id => Object.fromEntries(stops(id).map(s => [s.id, shuffle(Math.random, s.opts.map(o => o[0]))])),
    takeaway: { head: id => booth(id).name, line: id => CLASS[id].line },
    stopWord: 'Question', checkWord: 'Show the answer', answerWord: 'The answer', agreeWord: 'You found it', hitWord: 'found it',
    talkAsk: 'What rule did you find? Say it out loud.', talkSeat: 'Tell someone the rule you found.', paceWords: ['Lighting bulbs', 'Ribbon round'],
    aloneButton: 'On to the ribbon round', ownHead: 'Now it\u2019s the ribbon round', ownLine: id => ROUND + paper(id), ownText: id => ROUND + paper(id),
    ownLocal: id => `<p>Open <b>${NAME}</b> and pick <b>${booth(id).name}</b>. The questions are new each time, and they get easier or harder to fit you.</p>${paper(id)}`,
    reportHead: 'How your class voted', reportHits: 'Votes for the answer', reportAlone: 'Votes don\u2019t count toward anyone\u2019s ribbon. The ribbon round does, and each student does that alone.',
    take(s, hit, id) { return `<div class="lk-you"><p>${s.say[id ? id.slice(1) - 1 : 0]}</p></div>`; },
  },
  scene(phase, s) { quietFilm(); LabLive.voiceReady(); return !s ? '' : phase === 'before' ? ' ' : `${lit(s.at + (phase === 'rock'))}${phase === 'rock' ? s.picAfter : s.pic}`; },
  /* Jodi's explainer, on the picture side. The teacher can open the vote at any point. */
  before(s, scene, ready) { film = true; play(s.id.split('-')[0], null, scene); LabLive.voiceReady(); ready(); },
  place() {}, savePlace() {},
  /* A bulb the class lit together is lit for them here, never counted as their own work. A run of their own keeps what it had. */
  solo(r) {
    at = r.group; let mine = S.runs[at];
    if (wonAt === at) { run = mine; window.FairLive.pace(); return done(); }   /* called back after winning it: still won */
    if (!mine || has(at) || mine.phase === 'done') mine = S.runs[at] = newRun(at);
    const did = stops(at).map(s => r.done.includes(s.id)), was = mine.obj;
    if (mine.phase === 'practice') { did.forEach((d, i) => { if (d) mine.lit[i] = 1; }); const next = mine.lit.indexOf(0); if (next < 0) mine.phase = 'ribbon-ready'; else mine.obj = next; if (mine.obj !== was || next < 0) Object.assign(mine, { fill: 0, help: 0, miss: 0, together: 0, cur: null }); }
    run = mine; save(); resume();
  },
  pause() { quietFilm(); history.replaceState(null, '', location.pathname + location.search + SEAT); },
});
window.FairLive = {
  /* where a student working alone is, for the board's three counts: practice, the ribbon round, finished */
  pace() { if (!at || !LabLive.alone()) return; const r = S.runs[at]; if (r && r.phase === 'done') wonAt = at; LabLive.at(wonAt === at ? 3 : r && /ribbon/.test(r.phase) ? 2 : 1, 2); },
  async start(id) { const b = [...document.querySelectorAll('[data-fair-teach]')]; b.forEach(x => { x.disabled = true; }); at = id; try { await LabLive.start(id); } catch (e) { console.warn('[figure-it-out-fair] the board did not open', e); $('.forclass span').textContent = 'The board didn\u2019t open. Check your connection, then reload this page.'; } finally { b.forEach(x => { x.disabled = false; }); } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-fair-teach]'); if (b) window.FairLive.start(b.dataset.fairTeach); });
/* The Back button with the board or a seat up: the page starts over at that address, and the class stays live to come back to. */
addEventListener('hashchange', () => { if (LabLive.holds() && document.documentElement.matches('.lk-live,.lk-seated')) location.reload(); });
})();
