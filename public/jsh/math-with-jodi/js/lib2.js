/* Short helpers for Levels 3 to 10. `expr`, `val`, `cls` and `eqx` say the math a second way, and check_gen.js works that out on its own. */
const H = (() => {
  const { SK, opts, until, ri, pick, shuf, T, F, same } = G;
  const R = x => Math.round(x * 1e6) / 1e6;
  const n = x => (R(x) < 0 ? '−' : '') + Math.abs(R(x)).toLocaleString('en-US', { maximumFractionDigits: 6 });
  const fx = (x, d) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(d);
  const pn = x => x < 0 ? `(${n(x)})` : n(x);
  const e = x => `(${R(x)})`;
  const M = x => '$' + (Number.isInteger(R(x)) ? n(x) : Number(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const near = (a, b) => Math.abs(a - b) < 1e-7;
  /* typed number. ms = [[a known wrong answer, what to say], ...] */
  const num = (q, ans, expr, how, ms = [], ex = {}) => ({ q, input: { kind: 'num' }, ans: R(ans), expr, how, miss: x => { const m = ms.find(y => y && near(y[0], x) && !near(y[0], ans)); return m ? m[1] : null; }, ...ex });
  const frc = (q, [a, b], expr, how, ms = [], ex = {}) => ({ q, input: { kind: 'frac' }, ans: F(a, b), expr, how, miss: x => { const m = ms.find(y => y && y[0][1] && same(F(...y[0]), x) && !same(F(...y[0]), F(a, b))); return m ? m[1] : null; }, ...ex });
  /* pick one. ex carries the second statement of the math: val (a number), cls ({label: condition}) or eqx (an expression in x) */
  const chs = (q, right, wrong, how, ex = {}, keep) => { const o = opts(right, wrong.filter(Boolean), keep); return { q, ans: String(right), expr: null, how, input: { kind: 'choice', opts: o }, ...ex }; };
  const two = (g) => g[ri(0, g.length - 1)];
  const K = (id, f) => { SK[id] = f; };
  const sgn = (x, first) => first ? n(x) : x < 0 ? ` − ${n(-x)}` : ` + ${n(x)}`;
  /* ax + b, written the way a person would */
  const lin = (a, b, v = 'x') => a === 0 ? n(b) : (a === 1 ? v : a === -1 ? '−' + v : n(a) + v) + (b ? sgn(b) : '');
  /* a line with its fractions and powers as plain characters, for a report, a label or a screen reader: {1 3/4} is 1 3/4, 10<sup>−2</sup> is 10⁻² */
  const UP = { '−': '⁻', '-': '⁻', '+': '⁺' }, plain = s => String(s == null ? '' : s).replace(/<sup>(.*?)<\/sup>/g, (x, t) => /^[\d−+-]+$/.test(t) ? [...t].map(c => UP[c] || '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('') : `^${t}`).replace(/<[^>]+>/g, '').replace(/[{}]/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return { plain, R, n, fx, pn, e, M, num, frc, chs, K, sgn, lin, two, near };
})();
/* lessons. Q = guess, S = worked example, D = hands on */
const Q = (say, q, vis, o, after, avis) => ({ k: 'ask', say, q, vis, opts: o, after, avis }), S_ = (title, ...steps) => ({ k: 'show', title, steps }), D = (q, input, ans, hint, done, ex) => ({ k: 'do', q, input: typeof input === 'string' ? { kind: input } : input, ans, hint, done, ...ex });
const NEW = {};
const LS = (id, icon, beats, ask, watch, words, explain, listen, wv) => { NEW[id] = { icon, beats, teach: { ask, watch }, words, explain, listen, wv }; beats[3].trap = 1; };
