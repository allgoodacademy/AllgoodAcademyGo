// The [drill] invariant's data half (BI1, AA-121, 2026-12-19), run by scripts/check-invariants.js.
// Every list behind a module tile must add up to its tile. The rollup (functions/rollups.js, the
// code the scheduled job runs) is run over the canvas's made-up month (scripts/lib/canvas-rollup.mjs:
// 4 classes, 45 students, every module type, replays, class plays, ratings, students with no
// class), then, for every module and every range, Insider's own drill.js recomputes each tile
// figure from insider_summary/learners and compares it with insider_summary/modules. The splits
// a detail page shows (finished vs stopped, the time and rating lists) must sum to the same.
// Prints one JSON line: { breaks: [text...], checked }. Exit 0 either way; the caller decides.
const { runCanvasRollup } = await import('./canvas-rollup.mjs');
const DR = await import('../../public/insider/drill.js');

const breaks = [];
let checked = 0;
const { modules, learners } = await runCanvasRollup();
if (!modules || !learners) breaks.push('the rollup wrote no insider_summary/modules or insider_summary/learners');
else {
    if (learners.asOf !== modules.asOf && learners.asOf == null) breaks.push('insider_summary/learners has no asOf');
    for (const row of modules.rows) {
        const mod = learners.modules[row.id];
        for (const r of DR.RANGE_KEYS) {
            const tile = row.ranges && row.ranges[r];
            if (!tile) continue;
            if (tile.learners && !mod) { breaks.push(`${row.name} (${r}): ${tile.learners} learners on the tile, no list in insider_summary/learners`); continue; }
            if (!mod) continue;
            checked++;
            const opts = { stepsTotal: row.stepsTotal, mastery: !!row.mastery };
            for (const d of DR.tileDiffs(tile, mod, r, learners.asOf, opts)) {
                breaks.push(`${row.name} (${r === '0' ? 'All' : r + ' days'}): the ${d.key} tile says ${JSON.stringify(d.tile)}, its list adds up to ${JSON.stringify(d.list)}`);
            }
            const rows = DR.inRange(mod, r, learners.asOf);
            const f = DR.finishedSplit(rows, row.stepsTotal);
            const stopped = f.stopped.reduce((n, g) => n + g.list.length, 0);
            if (f.finishers.length !== tile.finished || f.finishers.length + stopped !== tile.learners) breaks.push(`${row.name} (${r}): Finished page lists ${f.finishers.length} finishers and ${stopped} stopped, the tiles say ${tile.finished} of ${tile.learners}`);
            const w = DR.worksFor(rows);
            for (const [k, list] of Object.entries(w)) {
                if (list.reduce((n, x) => n + x.learners, 0) !== tile.learners) breaks.push(`${row.name} (${r}): Who it works for ${k} does not add up to ${tile.learners} learners`);
            }
            const rs = DR.ratingSplit(rows, DR.ratingsIn(mod, r, learners.asOf));
            if (rs.rated.length !== (tile.ratingCount || 0)) breaks.push(`${row.name} (${r}): Rating page lists ${rs.rated.length} ratings, the tile says ${tile.ratingCount}`);
        }
    }
    // The fixture must exercise what it claims, or the check proves nothing (the Dec 18 table's shape).
    const dig = modules.rows.find((m) => m.id === 'dig');
    const d30 = dig && dig.ranges['30'];
    if (!(d30 && d30.learners === 28 && d30.finished === 19 && d30.drop && d30.drop.step === 5 && d30.ratingCount === 18)) breaks.push(`the canvas month's The Dig is not 28 learners / 19 finished / Step 5 drop / 18 ratings (${JSON.stringify(d30 && { l: d30.learners, f: d30.finished, drop: d30.drop, n: d30.ratingCount })}): update scripts/lib/insider-canvas-seed.mjs`);
    if (!modules.rows.some((m) => m.mastery && m.ranges['30'] && m.ranges['30'].mastered > 0)) breaks.push('no module in the canvas month has a mastery rule with a mastered student: the Mastered list is not exercised');
}
console.log(JSON.stringify({ breaks, checked }));
