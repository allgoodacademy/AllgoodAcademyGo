// The [days] invariant (DR1, AA-124, 2026-12-19), run by scripts/check-invariants.js.
// Insider shows any range (This week, 7 / 30 / 90 days, Custom…) by folding the rollup's per-day
// document (functions/rollups.js DAYS, insider_summary/days_0..3) with public/insider/range.js,
// the page's own code. For a range that ends on the rollup's day, the days must give exactly the
// fixed-range figures the same run stores: Today's five figures and busiest modules, Growth's
// funnel and sources, and each module's learners, finished, solo finishers, raters, ratings and
// rating rate. Checked for 7, 30 and 90 days on the canvas's made-up month (run with `now` on a
// UTC midnight, so the fixed ranges are whole days). checkDays() is also used by the emulator
// walk (tests/insider-days-walk.test.mjs). Prints one JSON line: { breaks: [text...], checked }.
import { fileURLToPath } from 'node:url';
const RG = await import('../../public/insider/range.js');

const DAY = 86400000;
const MOD_FIELDS = ['learners', 'finished', 'soloFinishers', 'raters', 'ratingCount', 'rating', 'ratingRate', 'soloFinishPlays'];

// summary: { today, growth, modules, days: [part0..3] } as the rollup wrote them; now: its run time.
export function checkDays(summary, now) {
    const breaks = []; let checked = 0;
    const D = RG.mergeParts(summary.days);
    if (!D.asOfDay) return { breaks: ['the rollup wrote no insider_summary/days_0 (asOfDay missing)'], checked };
    if (now % DAY) breaks.push('checkDays needs a rollup run at a UTC midnight, so 7 / 30 / 90 days are whole days');
    const end = RG.dayKey(now - 1);
    for (const r of [7, 30, 90]) {
        const b = RG.bounds({ kind: String(r) }, end);
        const say = (what, fixed, days) => breaks.push(`${r} days, ${what}: the stored figure is ${JSON.stringify(fixed)}, the days ${b.from}..${b.to} add up to ${JSON.stringify(days)}`);
        // Today
        const t = RG.todayFigures(D, b.from, b.to), fixedT = summary.today && summary.today.ranges && summary.today.ranges[r];
        if (!fixedT) breaks.push(`Today has no stored ${r}-day figures (today.ranges)`);
        else for (const k of Object.keys(fixedT)) { checked++; if (fixedT[k] !== t[k]) say(`Today ${k}`, fixedT[k], t[k]); }
        if (r === 7 && summary.today) {
            checked++;
            const a = (summary.today.busiest || []).map((x) => `${x.module}:${x.learners}/${x.finished}`).join(', '), c = t.busiest.map((x) => `${x.module}:${x.learners}/${x.finished}`).join(', ');
            if (a !== c) say('Today busiest modules', a, c);
        }
        // Growth
        const g = RG.growthFigures(D, b.from, b.to), fixedG = summary.growth && summary.growth.ranges && summary.growth.ranges[r];
        if (!fixedG) breaks.push(`Growth has no stored ${r}-day figures`);
        else {
            for (const k of Object.keys(fixedG.funnel)) { checked++; if (fixedG.funnel[k] !== g.funnel[k]) say(`Growth ${k}`, fixedG.funnel[k], g.funnel[k]); }
            const row = (list, k) => list.find((x) => x.group === k) || {};
            for (const x of fixedG.sources) for (const f of ['views', 'sessions', 'teacherSignups', 'classes']) { checked++; if ((x[f] || 0) !== (row(g.sources, x.group)[f] || 0)) say(`Growth source ${x.group} ${f}`, x[f], row(g.sources, x.group)[f] || 0); }
        }
        // Learning
        const m = RG.moduleFigures(D, b.from, b.to);
        for (const rowM of (summary.modules && summary.modules.rows) || []) {
            const fixed = rowM.ranges && rowM.ranges[r]; if (!fixed) continue;
            const got = m[rowM.id] || { learners: 0, finished: 0, soloFinishers: 0, raters: 0, ratingCount: 0, rating: null, ratingRate: null, soloFinishPlays: 0 };
            for (const f of MOD_FIELDS) { checked++; if ((fixed[f] ?? null) !== (got[f] ?? null)) say(`${rowM.name} ${f}`, fixed[f], got[f]); }
        }
    }
    return { breaks, checked };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { runCanvasRollup, SEED_NOW } = await import('./canvas-rollup.mjs');
    // The canvas month, its rollup run at the first UTC midnight after the seed's "now".
    const now = Math.ceil(SEED_NOW / DAY) * DAY;
    const out = await runCanvasRollup({ now, seedNow: SEED_NOW });
    console.log(JSON.stringify(checkDays(out, now)));
}
