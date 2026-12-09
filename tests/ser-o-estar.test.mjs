// ¿Ser o estar? (AA-66, /espanol/ser-o-estar/): the rules the game has to keep.
//   - deal.js: 1,000 deals never break the order rules (3 of 4 pairs with both halves + 4
//     others; no 3 same right answers in a row; no 5 in a row strictly alternating; pair
//     halves never back to back; 4-5 ser answers).
//   - items.json: the 24 approved sentences, every picture on disk with alt text.
//   - The page: real clips only (never speechSynthesis), its Telemetry.init, keys 1/2, the
//     La Habana link, aria-live on the reveal, no text inputs.
//   - Mission Control: the per-student row and the "Reteach this one" line (derive.js).
//   node --test tests/ser-o-estar.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dealGame, orderOk, pairsBoth, isMatch, ROUNDS } from '../public/espanol/ser-o-estar/deal.js';
import {
    gameSessionsFromTelemetry, soeSessionsFromScores, summarizeGameSessions, drillSoe, itemStatus,
    SOE_RETEACH_MIN_PLAYERS,
} from '../public/mission-control/derive.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ITEMS = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/espanol/ser-o-estar/items.json'), 'utf8'));
const PAGE = fs.readFileSync(path.join(ROOT, 'public/espanol/ser-o-estar/index.html'), 'utf8');
const JS = PAGE.slice(PAGE.lastIndexOf('<script type="module">'));

// A seeded generator, so a failure names a seed that reproduces it.
function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function assertRules(seq, label) {
    assert.equal(seq.length, ROUNDS, `${label}: ${ROUNDS} rounds`);
    assert.equal(new Set(seq.map((x) => x.id)).size, ROUNDS, `${label}: no item twice`);
    const pairs = {};
    for (const x of seq) if (x.pair) pairs[x.pair] = (pairs[x.pair] || 0) + 1;
    assert.equal(Object.keys(pairs).length, 3, `${label}: 3 of the 4 pairs`);
    assert.ok(Object.values(pairs).every((n) => n === 2), `${label}: both halves of each pair`);
    assert.equal(seq.filter((x) => !x.pair).length, 4, `${label}: 4 of the 16 others`);
    const a = seq.map((x) => x.match);
    const ser = a.filter((x) => x === 'es').length;
    assert.ok(ser >= 4 && ser <= 5, `${label}: 4-5 ser answers (got ${ser})`);
    for (let k = 0; k + 2 < a.length; k++) {
        assert.ok(!(a[k] !== 'both' && a[k] === a[k + 1] && a[k] === a[k + 2]), `${label}: 3 "${a[k]}" in a row at ${k}: ${a.join(' ')}`);
    }
    for (let k = 0; k + 4 < a.length; k++) {
        const w = a.slice(k, k + 5);
        const alt = !w.includes('both') && w.every((x, i) => i === 0 || x !== w[i - 1]);
        assert.ok(!alt, `${label}: 5 strictly alternating at ${k}: ${a.join(' ')}`);
    }
    for (let k = 0; k + 1 < seq.length; k++) {
        assert.ok(!(seq[k].pair && seq[k].pair === seq[k + 1].pair), `${label}: pair ${seq[k].pair} back to back at ${k}`);
    }
}

test('1,000 deals never break the order rules', () => {
    for (let seed = 1; seed <= 1000; seed++) assertRules(dealGame(ITEMS, rng(seed)), `seed ${seed}`);
});

test('1,000 deals with Math.random never break the order rules either', () => {
    for (let i = 0; i < 1000; i++) assertRules(dealGame(ITEMS), `run ${i}`);
});

test('the deal varies: every item and every pair turns up across games', () => {
    const seen = new Set();
    const pairSets = new Set();
    for (let seed = 1; seed <= 300; seed++) {
        const seq = dealGame(ITEMS, rng(seed));
        seq.forEach((x) => seen.add(x.id));
        pairSets.add([...new Set(seq.filter((x) => x.pair).map((x) => x.pair))].sort().join());
    }
    assert.equal(seen.size, ITEMS.length, 'all 24 sentences get played');
    assert.equal(pairSets.size, 4, 'all four 3-of-4 pair choices happen');
});

test('orderOk rejects each broken pattern', () => {
    const it = (id, match, pair) => ({ id, match, pair });
    const good = [it('a', 'es'), it('b', 'esta'), it('c', 'esta'), it('d', 'es'), it('e', 'both'), it('f', 'es'), it('g', 'esta'), it('h', 'esta'), it('i', 'es'), it('j', 'esta')];
    assert.ok(orderOk(good));
    assert.ok(!orderOk([it('a', 'es'), it('b', 'es'), it('c', 'es'), it('d', 'esta'), it('e', 'esta'), it('f', 'both'), it('g', 'esta'), it('h', 'es'), it('i', 'esta'), it('j', 'esta')]), '3 in a row');
    assert.ok(!orderOk([it('a', 'es'), it('b', 'esta'), it('c', 'es'), it('d', 'esta'), it('e', 'es'), it('f', 'esta'), it('g', 'esta'), it('h', 'both'), it('i', 'esta'), it('j', 'es')]), '5 alternating');
    assert.ok(!orderOk([it('a', 'es', 'p1'), it('b', 'esta', 'p1'), it('c', 'esta'), it('d', 'es'), it('e', 'both'), it('f', 'es'), it('g', 'esta'), it('h', 'esta'), it('i', 'es'), it('j', 'esta')]), 'pair halves adjacent');
    assert.ok(!orderOk(['es', 'es', 'esta', 'es', 'es', 'esta', 'both', 'es', 'es', 'esta'].map((m, i) => it(`x${i}`, m))), 'six ser answers');
});

test('items.json: the 24 approved sentences, 4 pairs + 16 others, every picture on disk', () => {
    assert.equal(ITEMS.length, 24);
    const pairs = {};
    for (const x of ITEMS) if (x.pair) (pairs[x.pair] = pairs[x.pair] || []).push(x);
    assert.deepEqual(Object.keys(pairs).sort(), ['p1', 'p2', 'p3', 'p4']);
    for (const [p, xs] of Object.entries(pairs)) {
        assert.equal(xs.length, 2, `${p} has two halves`);
        assert.notEqual(xs[0].match, xs[1].match, `${p}: the halves take different verbs`);
        assert.equal(xs[0].say.es, xs[1].say.es, `${p}: the same sentence`);
    }
    assert.equal(ITEMS.filter((x) => !x.pair).length, 16);
    assert.equal(ITEMS.filter((x) => x.match === 'both').length, 1, 'one both-work round (casa)');
    for (const x of ITEMS) {
        assert.ok(['es', 'esta', 'both'].includes(x.match), `${x.id} match`);
        assert.ok(x.alt && x.alt.length > 8, `${x.id} has alt text that says what it means`);
        assert.ok(x.say.es && x.say.esta, `${x.id} has both sentences`);
        const pics = [x.pic, ...Object.values(x.other || {})];
        for (const pic of pics) assert.ok(fs.existsSync(path.join(ROOT, `public/assets/espanol/ser-o-estar/${pic}-v1.svg`)), `${x.id}: /assets/espanol/ser-o-estar/${pic}-v1.svg`);
        for (const k of Object.keys(x.other || {})) assert.ok(x.mean && x.mean[k], `${x.id}: a "Dijiste…" picture for ${k} needs its meaning as alt text`);
        // A wrong pick always has a why line; the match line too (or the "both" line).
        if (x.match === 'both') assert.ok(x.why.both);
        else for (const k of ['es', 'esta']) assert.ok(x.why[k], `${x.id}: why.${k}`);
    }
    for (const f of fs.readdirSync(path.join(ROOT, 'public/assets/espanol/ser-o-estar'))) {
        const svg = fs.readFileSync(path.join(ROOT, 'public/assets/espanol/ser-o-estar', f), 'utf8');
        assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${f} draws as an <img>`);
    }
});

test('pairsBoth counts a pair only when both halves were played and matched', () => {
    const r = (id, pair, match) => ({ id, pair, match });
    assert.deepEqual(pairsBoth([r('p1a', 'p1', true), r('p1b', 'p1', true), r('p2a', 'p2', true), r('p2b', 'p2', false), r('s1', null, true)]), ['p1']);
    assert.deepEqual(pairsBoth([r('p3a', 'p3', true)]), []);
    assert.ok(isMatch({ match: 'both' }, 'es') && isMatch({ match: 'both' }, 'esta'));
});

test('the page: recorded clips only, never the browser voice', () => {
    assert.ok(!/speechSynthesis|SpeechSynthesisUtterance/.test(PAGE), 'no speechSynthesis anywhere on the page');
    assert.ok(JS.includes('/assets/audio/espanol/la-habana/manifest.json'), 'reads La Habana\'s manifest');
    assert.ok(!/elevenlabs\.io/i.test(PAGE), 'never calls ElevenLabs');
    assert.match(JS, /AudioContext/, 'the clack is synthesized');
    assert.match(JS, /function clack\(\) \{\s*if \(!S\.sound\) return;/, 'no clack with the sound off');
});

test('the page: telemetry, keys, the La Habana link, aria-live, no typing', () => {
    assert.match(JS, /Telemetry\.init\(\{ module: 'ser-o-estar', gameName: '¿Ser o estar\?', stepsTotal: 10, stream: 'espanol' \}\)/);
    for (const e of ['soe_start', 'soe_round', 'soe_finish', 'soe_story_click', 'soe_again']) assert.ok(JS.includes(`'${e}'`), `sends ${e}`);
    assert.match(JS, /track\('soe_round', \{ round: S\.i \+ 1, item: it\.id, pick: k, match: m, classMode: S\.clase/);
    assert.ok(JS.includes("localStorage.getItem('soe_first_play')"), 'first-play date for returning devices');
    assert.match(PAGE, /href="\/espanol\/la-habana\/\?src=ser-o-estar"/);
    assert.match(PAGE, /<div id="rev" aria-live="polite">/);
    assert.match(JS, /e\.key === '1' \|\| e\.key === '2'/);
    assert.ok(!/<input(?![^>]*type="checkbox")/.test(PAGE) && !/<textarea/.test(PAGE), 'no text input anywhere');
    assert.match(PAGE, /<title>Ser o estar game: free Spanish practice \(no login\)<\/title>/);
});

test('Mission Control: per-student row and summaries from sessions and game_scores', () => {
    const soe = (matched, items = ['p1a', 'p1b', 'p2a', 'p2b', 'p3a', 'p3b', 's1', 's2', 'n1', 'n2'], both = ['p1']) => ({
        items, picks: items.map(() => 'es'), matched, pairsShown: ['p1', 'p2', 'p3'], pairsBoth: both, classMode: false,
    });
    const sess = [{ module: 'ser-o-estar', sessionId: 'a', lastSeenAt: 2000, summary: { scenariosPlayed: 10, correct: 7, soe: soe([1, 1, 0, 1, 1, 0, 1, 1, 0, 1]) } }];
    const fromS = gameSessionsFromTelemetry(sess);
    assert.equal(fromS.length, 1);
    const scores = [
        { gameName: '¿Ser o estar?', sessionId: 'a', score: 7, maxScore: 10, ...soe([1, 1, 0, 1, 1, 0, 1, 1, 0, 1]), lastUpdated: 2000 },
        { gameName: '¿Ser o estar?', sessionId: 'b', score: 9, maxScore: 10, ...soe([1, 1, 1, 1, 1, 1, 1, 1, 0, 1], undefined, ['p1', 'p2', 'p3']), lastUpdated: 5000 },
        { gameName: 'La Habana', completed: true },
    ];
    const fromScores = soeSessionsFromScores(scores, fromS);
    assert.equal(fromScores.length, 1, 'the game_scores twin of a session is not counted twice');
    const games = summarizeGameSessions([...fromS, ...fromScores]);
    const g = games.find((x) => x.id === 'ser-o-estar');
    assert.equal(g.plays, 2);
    assert.equal(g.soe.bestMatches, 9);
    assert.equal(g.soe.bothBest, 3);
    assert.equal(g.lastPlayed, 5000);
    const s = { uid: 'u1', name: 'Student A', games };
    assert.equal(itemStatus(s, { type: 'game', id: 'ser-o-estar' }).label, 'Best 9 of 10');
    const d = drillSoe([s, { uid: 'u2', name: 'Student B', games: [] }], ITEMS);
    assert.deepEqual(d.rows.map((r) => [r.name, r.plays, r.best, r.both, r.bothOf]), [['Student A', 2, 9, 3, 3], ['Student B', 0, null, null, 0]]);
    assert.equal(d.reteach, null, 'no reteach line under five players');
});

test('Mission Control: "Reteach this one" names the lowest first-try sentence once 5 have played', () => {
    const items = ['p1a', 'p1b', 's6', 'n7'];
    const student = (uid, firstMatched, later) => {
        const sessions = [{ game: 'ser-o-estar', id: `${uid}-1`, playedAt: 1000, scenariosPlayed: 4, correct: 0, soe: { items, picks: ['es', 'es', 'es', 'esta'], matched: firstMatched, pairsShown: ['p1'], pairsBoth: [], classMode: false } }];
        if (later) sessions.push({ game: 'ser-o-estar', id: `${uid}-2`, playedAt: 3000, scenariosPlayed: 4, correct: 4, soe: { items, picks: ['es', 'esta', 'es', 'es'], matched: [1, 1, 1, 1], pairsShown: ['p1'], pairsBoth: ['p1'], classMode: true } });
        return { uid, name: uid, games: summarizeGameSessions(sessions) };
    };
    // p1b (sick dog, está) is missed by 4 of 5 on the first try; the replay does not hide it.
    const who = ['a', 'b', 'c', 'd'].map((u) => student(u, [1, 0, 1, 0], true)).concat(student('e', [1, 1, 1, 1]));
    assert.ok(who.length >= SOE_RETEACH_MIN_PLAYERS);
    const d = drillSoe(who, ITEMS);
    assert.equal(d.played, 5);
    // n7 (son las ocho) is also missed 4 of 5; ties go to the item answered more, then by id.
    assert.ok(['p1b', 'n7'].includes(d.reteach.id));
    assert.equal(d.reteach.answered, 5);
    assert.equal(d.reteach.matched, 1);
    const byId = Object.fromEntries(ITEMS.map((x) => [x.id, x]));
    assert.equal(d.reteach.sentence, byId[d.reteach.id].say[byId[d.reteach.id].match]);
    // The casa round matches either way and is never named.
    const allMissCasa = drillSoe(['a', 'b', 'c', 'd', 'e'].map((u) => student(u, [1, 1, 0, 1])), ITEMS);
    assert.equal(allMissCasa.reteach, null);
});
