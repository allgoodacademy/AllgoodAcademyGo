// npm run check:kid-safe (AA-227, in `npm test` and in CI): would every line a student can meet pass in a room full of 12-year-olds?
// Reads every Math with Jodi line, generated questions included, and the student-facing text of every other lesson, game, sim, story,
// Challenge and video, with the registry, skills and simulations data. The rules and the lists: scripts/lib/kid-safe.mjs.
//   --look    also prints every LOOK line (they never fail the build; without it, only how many)
// A STOP hit fails. If the line is there on purpose, put that exact line in scripts/kid-safe-allow.json with who it is for and why.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linesOf, mathLines, scan } from './lib/kid-safe.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
// Where students go. Pages only grown-ups open (Insider, Mission Control, Help, articles) are not in it.
export const PLACES = ['public/jsh', 'public/educational-games', 'public/simulations', 'public/espanol', 'public/videos', 'public/pattern-lab', 'public/join', 'public/dashboard', 'public/world', 'public/js', 'public/data'];
const NOT = /\.min\.js$|\/vendor\/|public\/data\/(how-i-build-articles|search-synonyms)\.json$/;
export function sources() {
    const files = PLACES.flatMap((p) => readdirSync(join(root, p), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(html?|js|mjs|json)$/.test(f.name)).map((f) => relative(root, join(f.parentPath || f.path, f.name)))).filter((f) => !NOT.test(f)).sort();
    return [['Math with Jodi, every line', mathLines()], ...files.map((f) => [f, linesOf(f, readFileSync(join(root, f), 'utf8'))])];
}
if (process.argv[1] && process.argv[1].endsWith('check-kid-safe.mjs')) {
    const allow = JSON.parse(readFileSync(new URL('./kid-safe-allow.json', import.meta.url), 'utf8')).lines, all = sources(), { stops, looks, stale } = scan(all, allow);
    if (process.argv.includes('--look')) looks.forEach((x) => console.log(`look  ${x.where}: [${x.word}] ${x.line.slice(0, 220)}`));
    const bad = allow.filter((a) => !a.line || !a.why);
    stops.forEach((x) => console.log(`STOP  ${x.where}: [${x.word}] ${x.line.slice(0, 400)}`));
    stale.forEach((a) => console.log(`GONE  the allow list clears a line no page has any more; take it out: ${a.line}`));
    bad.forEach((a) => console.log(`WHY?  every allowed line needs a reason: ${a.line}`));
    console.log(`check-kid-safe: ${all.reduce((n, [, l]) => n + l.length, 0).toLocaleString('en-US')} lines in ${all.length} places, ${stops.length} to stop on, ${allow.length} cleared by hand, ${looks.length} to look at (--look prints them).`);
    process.exit(stops.length || stale.length || bad.length ? 1 : 0);
}
