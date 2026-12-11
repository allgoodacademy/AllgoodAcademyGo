// AA-99: the per-listing TPT logic Insider > TPT draws from (public/insider/tpt.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findColumns, keyOf, titleKey, listingRows, guessHub, guessPaid, reconcile, storeLog, pickBase, listingTable, storeRate, worthALook, weeklyGains, rateOf } from '../public/insider/tpt.js';

// The Dec 10 backfill, exactly as the Work Item gives it.
const DEC10_CSV = `id,title,pageviews,downloads,wishlists,price
14345001,Digital Decisions Lab Pack,494,441,14,0
18500658,Simulation Facilitator Guides Bundle,38,0,0,6.99
18500508,Compound Interest: The Snowball guide,21,0,0,2.99
18577989,La selva class playbook,11,1,0,0
18546981,La maleta video guide,8,8,0,0
18577879,El Mundial class playbook,7,6,0,0
18695522,Real or Bait? Unplugged,6,1,0,0
17667976,Real World Ready SEL guide,5,0,0,4.95
18500441,Water Cycle guide,5,2,0,0
18577569,La Habana class playbook,2,2,1,0
,The Dig guide,2,3,0,0
18704297,Escape the Scam escape room,1,1,0,0
18696186,La maleta perdida sub plan,0,0,0,0
,Privacy & Security guide,0,0,0,0
18500493,Wolves & Deer guide,0,0,0,2.99
18500462,Seasons guide,0,0,0,2.99`;
// The same parse Insider's CSV box does (numbers kept as numbers).
function parse(text) {
  const lines = text.trim().split('\n').map((l) => l.split(','));
  const cell = (v) => { const s = String(v).trim(); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : s; };
  return { columns: lines[0], rows: lines.slice(1).map((r) => ({ c: lines[0].map((_, i) => cell(r[i] == null ? '' : r[i])) })) };
}
const snap = (date, csv, totals = {}) => ({ date, pageviews: 624, downloads: 490, listings: 16, ...totals, ...(csv ? parse(csv) : {}) });
const dec10 = snap('2026-12-10', DEC10_CSV);

test('columns: an ID column in any of its spellings, case-insensitive', () => {
  for (const c of ['id', 'ID', 'Product ID', 'item id', 'product_id']) assert.equal(findColumns([c, 'Title']).id, 0, c);
  assert.equal(findColumns(['Title', 'Pageviews']).id, -1);
});

test('keys: the ID, else the /Product/...-digits URL, else the normalized title', () => {
  const cols = findColumns(['id', 'url', 'title']);
  assert.equal(keyOf([18577989, '', 'La selva'], cols), '18577989');
  assert.equal(keyOf(['', 'https://www.teacherspayteachers.com/Product/La-selva-class-playbook-18577989', 'La selva'], cols), '18577989');
  assert.equal(keyOf(['', 'https://www.teacherspayteachers.com/Product/The-Dig-guide-1234567?st=abc', 'The Dig'], cols), '1234567');
  assert.equal(keyOf(['', '', 'Privacy & Security guide'], cols), 't-privacy-security-guide');
  assert.equal(titleKey('  The   Dig guide '), 't-the-dig-guide');
  assert.equal(titleKey('¿Ser o estar?'), 't-ser-o-estar');
  assert.equal(titleKey(''), null);
});

test('the Dec 10 CSV gives 16 listings; empty ids fall back to the title key', () => {
  const rows = listingRows(dec10);
  assert.equal(rows.size, 16);
  assert.ok(rows.has('t-the-dig-guide') && rows.has('t-privacy-security-guide'));
  assert.deepEqual(rows.get('18577989'), { key: '18577989', title: 'La selva class playbook', views: 11, downloads: 1, price: 0 });
});

test('hub and paid guesses', () => {
  assert.equal(guessHub('La selva class playbook'), 'Spanish');
  assert.equal(guessHub('El Mundial class playbook'), 'Spanish');
  assert.equal(guessHub('La maleta video guide'), 'Spanish');
  assert.equal(guessHub('La maleta perdida sub plan'), 'Unplugged');
  assert.equal(guessHub('Escape the Scam escape room'), 'Unplugged');
  assert.equal(guessHub('Real or Bait? Unplugged'), 'Unplugged');
  assert.equal(guessHub('Water Cycle guide'), 'Simulations');
  assert.equal(guessHub('Digital Decisions Lab Pack'), 'Other');
  assert.equal(guessPaid(6.99), true); assert.equal(guessPaid(0), false); assert.equal(guessPaid(null), false);
});

test('reconcile: one snapshot creates every listing; nothing changes on a second run', () => {
  const w = reconcile([dec10]);
  assert.equal(w.length, 16);
  const selva = w.find((x) => x.key === '18577989').data;
  assert.deepEqual(selva, { schemaVersion: 1, title: 'La selva class playbook', hub: 'Spanish', paid: false, aliases: [], notes: [], firstSeen: '2026-12-10', lastSeen: '2026-12-10', removedOn: null });
  assert.equal(w.find((x) => x.key === '18500658').data.paid, true);
  const existing = new Map(w.map((x) => [x.key, { ...x.data, updatedAt: 1 }]));
  assert.deepEqual(reconcile([dec10], existing), []);
});

// Dec 15: La selva grows, Seasons guide is gone, a new listing appears, and El Mundial is renamed.
const DEC15_CSV = DEC10_CSV
  .replace('18577989,La selva class playbook,11,1', '18577989,La selva class playbook,31,4')
  .replace('18577879,El Mundial class playbook,7,6', '18577879,El Mundial playbook,9,7')
  .replace('14345001,Digital Decisions Lab Pack,494,441', '14345001,Digital Decisions Lab Pack,520,460')
  .replace(/\n18500462,Seasons guide.*$/, '\n18712345,Ser o estar class playbook,4,2,0,0');
const dec15 = snap('2026-12-15', DEC15_CSV, { pageviews: 680, downloads: 520 });

test('reconcile: removed keeps the history, renamed keeps the old title, hub and paid and notes are kept', () => {
  const first = new Map(reconcile([dec10]).map((x) => [x.key, { ...x.data }]));
  first.get('18577879').hub = 'Labs'; first.get('18577879').notes = [{ date: '2026-12-11', text: 'Featured' }];
  const w = new Map(reconcile([dec10, dec15], first).map((x) => [x.key, x]));
  assert.deepEqual({ removedOn: w.get('18500462').data.removedOn, lastSeen: w.get('18500462').data.lastSeen }, { removedOn: '2026-12-15', lastSeen: '2026-12-10' });
  const mundial = w.get('18577879').data;
  assert.equal(mundial.title, 'El Mundial playbook');
  assert.deepEqual(mundial.aliases, ['El Mundial class playbook']);
  assert.equal(mundial.hub, 'Labs');
  assert.deepEqual(mundial.notes, [{ date: '2026-12-11', text: 'Featured' }]);
  assert.ok(w.get('18712345').isNew);
  assert.equal(w.get('18712345').data.firstSeen, '2026-12-15');
  assert.equal(w.get('14345001').data.lastSeen, '2026-12-15', 'every live listing moves its lastSeen');
  assert.ok(!w.has('18500462') || w.get('18500462').data.lastSeen === '2026-12-10');
});

test('store log: began, added, renamed, removed', () => {
  const log = storeLog([dec10, dec15]);
  assert.deepEqual(log.map((e) => [e.date, e.kind, e.title]), [
    ['2026-12-15', 'added', 'Ser o estar class playbook'],
    ['2026-12-15', 'renamed', 'El Mundial playbook'],
    ['2026-12-15', 'removed', 'Seasons guide'],
    ['2026-12-10', 'began', undefined],
  ]);
  assert.equal(log[1].from, 'El Mundial class playbook');
  assert.equal(log[3].count, 16);
});

test('the period base: last snapshot, two weeks back, since tracking began', () => {
  const list = ['2026-12-01', '2026-12-04', '2026-12-08', '2026-12-11', '2026-12-15', '2026-12-18'].map((date) => ({ date }));
  assert.equal(pickBase(list, 'last').date, '2026-12-15');
  assert.equal(pickBase(list, '2w').date, '2026-12-04');
  assert.equal(pickBase(list, 'all').date, '2026-12-01');
  assert.equal(pickBase(list.slice(-2), '2w').date, '2026-12-15');
  assert.equal(pickBase(list.slice(0, 1), '2w'), null);
});

test('one snapshot: no gains anywhere', () => {
  const t = listingTable([dec10]);
  assert.equal(t.base, null);
  assert.ok(t.rows.every((r) => r.dv === null && r.dd === null && r.rate === null));
  assert.equal(t.rows.length, 16);
});

test('two snapshots: gains, new, removed, paid and the 10-view floor', () => {
  const t = listingTable([dec10, dec15]);
  const by = Object.fromEntries(t.rows.map((r) => [r.key, r]));
  assert.deepEqual([by['18577989'].dv, by['18577989'].dd, by['18577989'].rate], [20, 3, 15]);
  assert.deepEqual([by['18577879'].dv, by['18577879'].rate], [2, null], 'under 10 new views: no percentage');
  assert.equal(by['18712345'].isNew, true);
  assert.equal(by['18712345'].dv, 4);
  assert.equal(by['18500462'].live, false);
  assert.equal(by['18500462'].removedOn, '2026-12-15');
  assert.equal(by['18500462'].dv, null);
  assert.equal(by['18500658'].paid, true);
  assert.equal(by['18500658'].dd, null);
  assert.equal(by['18500658'].rate, null);
  assert.deepEqual(by['18577989'].trend, [11, 31]);
  const sr = storeRate(t.rows);
  assert.equal(sr.dv, 26 + 20 + 2 + 4);
  assert.equal(sr.rate, Math.round(((19 + 3 + 1 + 2) / 52) * 100));
  const w = worthALook(t.rows);
  assert.deepEqual(w.growing.map((r) => r.key), ['14345001', '18577989', '18712345']);
  assert.deepEqual(w.leaking.map((r) => r.key), ['18577989']);
  assert.ok(w.quiet.every((r) => r.dv <= 2) && w.quiet.some((r) => r.key === '18577879'));
});

test('rates: never on a paid listing or under 10 new views', () => {
  assert.equal(rateOf(5, 9), null);
  assert.equal(rateOf(5, 10), 50);
  assert.equal(rateOf(5, 10, true), null);
});

test('weekly gains are scaled to 7 days', () => {
  const g = weeklyGains([dec10, dec15]);
  assert.equal(g.length, 1);
  assert.equal(g[0].days, 5);
  assert.equal(Math.round(g[0].views * 10) / 10, Math.round(((680 - 624) / 5) * 7 * 10) / 10);
});
