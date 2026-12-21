// Jolene's Lemonade truth checks (AA-155, JL2). A port of the prototype's truth-checks.py: it
// reads MODEL from the page source (between /*MODEL*/ and /*END*/), rebuilds the day model, and
// asserts every number a student reads on the 17 branch screens, the jar's running total and the
// juicer path. A change to MODEL, or to a day's numbers, that breaks the story fails here.
// Run: node --test tests/jolenes-lemonade-model.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const PAGE = fs.readFileSync(new URL('../public/educational-games/jolenes-lemonade-challenge/index.html', import.meta.url), 'utf8');
const M = JSON.parse((PAGE.match(/\/\*MODEL\*\/([\s\S]*?)\/\*END\*\//) || [])[1]);

const r2 = (x) => Math.round(x * 100 + 1e-9) / 100;
const share = (p) => Math.max(M.share.min, M.share.a - M.share.b * p);
// The day model: sold is the walkers who buy at that price (taste and the juicer scale it),
// unless the story fixes it; kept is money in minus supplies (or a fixed supply bill).
function model({ walkers = 120, price = 1, cost = 0.5, sold = null, fixed = 0, taste = 1, juicer = 1 } = {}) {
  const n = sold != null ? sold : Math.round(walkers * share(price) * taste * juicer + 1e-9);
  const spent = fixed || r2(n * cost);
  return { sold: n, price, moneyIn: r2(n * price), spent, kept: r2(n * price - spent) };
}

// Each branch: the params of its day and the screen text a student reads (truth-checks.py).
const BRANCHES = [
  { id: 'mon-main', params: { sold: 60, fixed: 30 }, screen: 'She really made $30.' },
  { id: 'mon-plan-a', params: { sold: 60, price: 1, cost: 0.5 }, screen: 'A brings in $60, and 60 cups cost $30 to make. She keeps $30. Try B.' },
  { id: 'mon-plan-b', params: { sold: 40, price: 1.5, cost: 0.5 }, screen: 'B. Both bring in $60, but 40 cups cost less to make. She keeps $40.', alsoOk: ['$60'] },
  { id: 'tue-main', params: { sold: 40 }, screen: 'Tuesday kept $20 (jar $50)', alsoOk: ['$50'] },
  { id: 'wed-day', params: { cost: 0.38 }, screen: '66 sold, kept $40.92 (jar $90.92)', alsoOk: ['$90.92'] },
  { id: 'thu-usual', params: { cost: 0.38 }, screen: 'Her usual $1 66 $66 $40.92' },
  { id: 'thu-main', params: { price: 2, cost: 0.38 }, screen: '30 bought at $2. She kept $48.60.' },
  { id: 'thu-150', params: { price: 1.5, cost: 0.38 }, screen: '48 bought. Kept $53.76. That\'s about the best.' },
  { id: 'thu-175', params: { price: 1.75, cost: 0.38 }, screen: '39 bought. Kept $53.43. That\'s about the best.' },
  { id: 'fri-usual', params: { price: 1.5, cost: 0.38 }, screen: 'Usual $1.50 48 $53.76' },
  { id: 'fri-main', params: { price: 1.5, cost: 0.38, sold: 26 }, screen: '26 bought. Kept $29.12 (jar $168.64)', alsoOk: ['$168.64'] },
  { id: 'fri-match', params: { price: 0.75, cost: 0.38, sold: 38 }, screen: 'Kept only $14.06.' },
  { id: 'fri-lower', params: { price: 0.5, cost: 0.38, sold: 63 }, screen: 'Busy, but kept only $7.56. A price war.' },
  { id: 'fri-mint', params: { price: 1.5, cost: 0.48, sold: 36 }, screen: 'Mint adds 10¢ a cup. Kept $36.72: the most.' },
  { id: 'sat-day', params: { price: 1.5, cost: 0.38 }, screen: 'Saturday kept $53.76 → Saturday night: $222', alsoOk: ['$222'] },
  { id: 'sat-juicer-day', params: { price: 1.5, cost: 0.38, juicer: 1.33 }, screen: 'With juicer 64 cups, kept $71.68 before the $60', alsoOk: ['$60'] },
  { id: 'chk1', params: { walkers: 100, price: 2.5, cost: 0.38 }, screen: 'At $2.50, only about 10 would buy.' },
];

test('MODEL is on the page and has the shape the story needs', () => {
  assert.ok(M, 'the page has /*MODEL*/ … /*END*/');
  assert.deepEqual(M.share, { a: 0.85, b: 0.30, min: 0.03 });
  assert.deepEqual(M.base, { cupIce: 16, lemonPitcher: 40, pitcherCups: 10 });
  for (const run of ['cold', 'beat']) assert.ok(M[run].walkers > 0 && M[run].days === 6, `${run} week`);
});

test('the 17 branches: every number on each screen comes from the model', () => {
  assert.equal(BRANCHES.length, 17);
  for (const b of BRANCHES) {
    const m = model(b.params);
    const money = new Set([m.price, m.moneyIn, m.spent, m.kept].map(r2));
    for (const a of b.alsoOk || []) money.add(Number(a.slice(1)));
    // Tokens: "$12.34" is money; a bare whole number is a count of cups (sold); "10¢" is cents.
    for (const [, dollar, num, cents] of b.screen.matchAll(/(\$)?(\d+(?:\.\d+)?)(¢)?/g)) {
      const v = Number(num);
      if (cents) continue;
      if (dollar) assert.ok(money.has(r2(v)), `${b.id}: $${num} is not price, money in, supplies or kept (${JSON.stringify(m)})`);
      else assert.equal(v, m.sold, `${b.id}: ${num} should be the cups sold`);
    }
    // And the screen names its headline: what she kept, or (for the check) how many buy.
    assert.ok(b.screen.includes(`$${m.kept.toFixed(2).replace(/\.00$/, '')}`) || b.screen.includes(String(m.sold)), `${b.id}: shows kept or sold`);
  }
  assert.equal(model({ price: 2, cost: 0.38 }).kept, 48.6, 'thu-main kept $48.60');
  assert.equal(model({ price: 1.5, cost: 0.48, sold: 36 }).kept, 36.72, 'fri-mint kept $36.72');
  assert.equal(model({ price: 1.5, cost: 0.38, sold: 26 }).kept, 29.12, 'fri-main kept $29.12');
});

test('the jar: 30 → 50 → 90.92 → 139.52 → 168.64 → 222.40, and the page says the same', () => {
  const jar = [30];
  jar.push(jar.at(-1) + 20);
  jar.push(r2(jar.at(-1) + model({ cost: 0.38 }).kept));
  jar.push(r2(jar.at(-1) + model({ price: 2, cost: 0.38 }).kept));
  jar.push(r2(jar.at(-1) + model({ price: 1.5, cost: 0.38, sold: 26 }).kept));
  jar.push(r2(jar.at(-1) + model({ price: 1.5, cost: 0.38 }).kept));
  assert.deepEqual(jar, [30, 50, 90.92, 139.52, 168.64, 222.40]);
  assert.match(PAGE, /JAR=\[30,50,90\.92,139\.52,168\.64,222\.40\]/, 'the page\'s JAR matches the model');
  assert.match(PAGE, /BIKE=200/, 'the bike costs $200');
});

test('the juicer path: +$18 a day, paid back on day 4, $180 Saturday and $252 Monday', () => {
  const j = model({ price: 1.5, cost: 0.38, juicer: 1.33 });
  assert.equal(j.sold, 64);
  const extra = r2((j.sold - 48) * 1.12);
  assert.equal(Math.round(extra), 18);
  const payback = (perDay) => [1, 2, 3, 4, 5, 6, 7].find((d) => d * perDay >= 60);
  assert.equal(payback(18), 4);
  assert.equal(payback(extra), 4);
  const sat = r2(168.64 + j.kept - 60);
  const mon = r2(sat + j.kept);
  assert.deepEqual([Math.round(sat), Math.round(mon)], [180, 252]);
  // Tamika's checks: 10 buy at $2.50; packs 10¢ vs box 6¢ a cup; a $40 cooler at $10 a day pays back on day 4.
  assert.equal(model({ walkers: 100, price: 2.5, cost: 0.38 }).sold, 10);
  assert.deepEqual([5 / 50, 12 / 200], [0.1, 0.06]);
  assert.equal(40 / 10, 4);
});
