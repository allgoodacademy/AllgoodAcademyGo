/* How practice adapts. A small version of the idea Duolingo's engineers describe: every question has a difficulty,
   every student has a level for each skill, and both the guess and the result move that level.
   Only first tries count. Numbers marked (guess) are starting guesses to tune with real classes. */
const A = (() => {
  const DAY = 864e5, B = { 1: -1, 2: .1, 3: 1.1 };             /* difficulty of the three tiers (guess) */
  const AIM = .6;                                              /* pick the hardest tier with at least this chance (guess) */
  const WAIT = [1, 3, 7, 21];                                  /* days before a skill comes back (guess) */
  const chance = (th, tier) => 1 / (1 + Math.exp(-(th - B[tier])));
  const fresh = () => ({ th: .3, n: 0, last: [], days: [], seen: 0 });
  const tier = s => [3, 2, 1].find(t => chance(s.th, t) >= AIM) || 1;
  const day = t => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / DAY);
  const answer = (s, t, right, now) => {                       /* one first try */
    const k = s.n < 10 ? 1.1 : .6; s.th = Math.max(-3, Math.min(3.5, s.th + k * ((right ? 1 : 0) - chance(s.th, t)))); s.n++;
    s.last = [...s.last, [t, right ? 1 : 0]].slice(-4); s.seen = now;
    if (showing(s) && right && !s.days.includes(day(now))) s.days.push(day(now)); return s;
  };
  /* "Showed it": at least 3 of the last 4 first tries right, 2 or more of them without a picture to lean on */
  const showing = s => s.last.filter(x => x[1]).length >= 3 && s.last.filter(x => x[1] && x[0] >= 2).length >= 2;
  const status = s => !s || !s.n ? 'new' : s.days.length > 1 ? 'again' : s.days.length ? 'showed' : 'going';
  const due = (s, now) => !!s && s.days.length > 0 && now - s.seen > WAIT[Math.min(s.days.length, WAIT.length) - 1] * DAY;
  /* Ten questions. A first visit gives each new skill two in a row, then mixes. Later visits mix from the start.
     Up to three come from earlier skills: ones that are due first, then ones that are shaky. */
  const plan = (mod, mods, skills, now, shuf) => {
    const [a, b, c] = mod.skills.map(x => x[0]), first = [a, b, c].every(k => !(skills[k] || {}).n);
    const old = mods.filter(m => m !== mod).flatMap(m => m.skills.map(x => x[0])).filter(k => (skills[k] || {}).n);
    const rev = [...shuf(old.filter(k => due(skills[k], now))), ...shuf(old.filter(k => !due(skills[k], now))).sort((x, y) => skills[x].th - skills[y].th)].slice(0, 3);
    const base = first ? [a, a, b, b, 'R', c, c, 'R', 'M', 'M'] : [a, b, 'R', c, a, 'R', b, c, 'R', 'M'];
    let r = 0; const need = () => [a, b, c].sort((x, y) => ((skills[x] || {}).th || 0) - ((skills[y] || {}).th || 0));
    const out = []; for (const s of base) { let k = s; if (s === 'R') k = rev[r] ? rev[r++] : 'M'; if (k === 'M') { const n = need(); k = n.find(x => x !== out[out.length - 1] && out.filter(y => y === x).length < 4) || n[0]; } out.push(k); } return out;
  };
  return { chance, tier, answer, fresh, showing, status, due, plan, day, AIM };
})();
if (typeof module !== 'undefined') module.exports = A;
