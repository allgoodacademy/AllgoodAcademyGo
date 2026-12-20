// The [path] invariant (MH1, AA-138, 2026-12-19), run by scripts/check-invariants.js.
// Insider → Growth → Happy path draws two funnels from the rollup's insider_summary/path (and
// test_path), folded for the page's range by metrics.js pathFold(). A funnel never grows: each
// stage's count is at most the stage before it, and at most the people who reached the stage on
// their own (`any`). Checked on the REAL rollup over the canvas's made-up month, for every day on
// its own and for 7 / 30 / 90 days and all time, both variants. Prints one JSON line:
// { breaks: [text...], checked }.
import { fileURLToPath } from 'node:url';
const M = await import('../../public/js/metrics.js');

const DAY = 86400000;
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

// docs: { path, test_path } as the rollup wrote them; now: its run time.
export function checkPath(docs, now) {
    const breaks = []; let checked = 0;
    for (const [name, doc] of Object.entries(docs)) {
        if (!doc) { breaks.push(`the rollup wrote no insider_summary/${name}`); continue; }
        for (const [who, stages] of [['teachers', M.TEACHER_PATH], ['students', M.STUDENT_PATH]]) {
            let days;
            try { days = JSON.parse(doc[who] || ''); } catch (e) { breaks.push(`${name}.${who} is not a JSON string`); continue; }
            const ranges = [['all time', null, null], ...[7, 30, 90].map((r) => [`${r} days`, dayKey(now - r * DAY), dayKey(now)])];
            Object.keys(days).forEach((d) => ranges.push([`the day ${d}`, d, d]));
            for (const [label, from, to] of ranges) {
                const f = M.pathFold(stages, days, from, to);
                f.forEach((s, i) => {
                    checked++;
                    if (i && s.n > f[i - 1].n) breaks.push(`${name} ${who}, ${label}: "${s.name}" counts ${s.n}, more than "${f[i - 1].name}" (${f[i - 1].n})`);
                    if (s.n > s.any) breaks.push(`${name} ${who}, ${label}: "${s.name}" counts ${s.n} in the funnel but only ${s.any} reached it at all`);
                });
            }
        }
        const c = doc.checkins;
        checked++;
        // The response rate's three counts (Data health). Not held to answered <= shown: a card shown
        // 31 days ago and answered today is in the window once.
        if (!c || !['shown', 'answered', 'dismissed'].every((k) => Number.isInteger(c[k]) && c[k] >= 0)) breaks.push(`${name}.checkins is missing its shown / answered / dismissed counts`);
        // SB1 (AA-141): the skill badges' counts; a student who earned one earned at least one.
        const bd = doc.badges;
        checked++;
        if (!bd || !['earned', 'students', 'nextClicks', 'opens'].every((k) => Number.isInteger(bd[k]) && bd[k] >= 0)) breaks.push(`${name}.badges is missing its earned / students / nextClicks / opens counts`);
        else if (bd.students > bd.earned) breaks.push(`${name}.badges: ${bd.students} students earned a badge but only ${bd.earned} badges were earned`);
    }
    return { breaks, checked };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { runCanvasRollup, SEED_NOW, APP } = await import('./canvas-rollup.mjs');
    const out = await runCanvasRollup({ now: SEED_NOW });
    const get = (n) => out.mem.docs.get(`artifacts/${APP}/insider_summary/${n}`);
    console.log(JSON.stringify(checkPath({ path: get('path'), test_path: get('test_path') }, SEED_NOW)));
}
