// ¿Ser o estar? (AA-66): which 10 of the 24 sentences a game uses, and in what order.
// Pure, no DOM: the page imports it, and tests/ser-o-estar.test.mjs deals 1,000 games with it.
//
// A game is 3 of the 4 meaning pairs (both halves of each, 6 rounds) plus 4 of the 16 other
// sentences. An order is rejected (orderOk) if:
//   - 3 rounds in a row have the same right answer ('both', the casa round, breaks a run);
//   - 5 rounds in a row strictly alternate ser / estar;
//   - the two halves of a pair sit back to back;
//   - it has fewer than 4 or more than 5 rounds whose right answer is ser.
// The domino SIDES are a separate, per-round coin flip on the page.

export const PAIRS_PER_GAME = 3;
export const OTHERS_PER_GAME = 4;
export const ROUNDS = PAIRS_PER_GAME * 2 + OTHERS_PER_GAME;
export const SER_MIN = 4;
export const SER_MAX = 5;

export function shuffle(list, rnd = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export function orderOk(seq) {
    const a = seq.map((x) => x.match);
    const ser = a.filter((x) => x === 'es').length;
    if (ser < SER_MIN || ser > SER_MAX) return false;
    for (let k = 0; k + 2 < a.length; k++) {
        if (a[k] !== 'both' && a[k] === a[k + 1] && a[k] === a[k + 2]) return false;
    }
    for (let k = 0; k + 4 < a.length; k++) {
        let alt = true;
        for (let m = k; m < k + 4; m++) {
            if (a[m] === 'both' || a[m + 1] === 'both' || a[m] === a[m + 1]) { alt = false; break; }
        }
        if (alt) return false;
    }
    for (let k = 0; k + 1 < seq.length; k++) {
        if (seq[k].pair && seq[k].pair === seq[k + 1].pair) return false;
    }
    return true;
}

// Deal one game from the full item list. Retries until an order passes; with this pool a
// valid order turns up within a few dozen tries, so the cap is only a guard against a future
// item list that can never pass (then it throws rather than hand out a broken order).
export function dealGame(items, rnd = Math.random) {
    const pairIds = [...new Set(items.filter((x) => x.pair).map((x) => x.pair))];
    const others = items.filter((x) => !x.pair);
    for (let t = 0; t < 20000; t++) {
        const keep = shuffle(pairIds, rnd).slice(0, PAIRS_PER_GAME);
        const pick = items.filter((x) => x.pair && keep.includes(x.pair)).concat(shuffle(others, rnd).slice(0, OTHERS_PER_GAME));
        const seq = shuffle(pick, rnd);
        if (orderOk(seq)) return seq;
    }
    throw new Error('ser-o-estar: no valid order found for this item list');
}

export const isMatch = (it, pick) => it.match === 'both' || it.match === pick;

// The pairs where the student matched BOTH halves in one game (the E1 evidence): a pair id
// counts only when both of its items were played and both matched.
export function pairsBoth(results) {
    const by = {};
    for (const r of results) {
        if (!r.pair) continue;
        const p = by[r.pair] || (by[r.pair] = { n: 0, ok: 0 });
        p.n += 1;
        if (r.match) p.ok += 1;
    }
    return Object.keys(by).filter((k) => by[k].n === 2 && by[k].ok === 2).sort();
}
