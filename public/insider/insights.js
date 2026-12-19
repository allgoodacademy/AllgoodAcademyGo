// "What needs attention" (BI1, AA-121, 2026-12-19): the card row at the top of Insider's
// Today. Written rules, never a model: each rule is a sentence in docs/insider-insights.md,
// and tests/insider-drill.test.mjs holds this file to that list (ids, seats, thresholds).
//
// Input: the rollup's insider_summary/modules (rows[].ranges[r]) and insider_summary/learners
// (for the class rule), both from one run. Output: one card per hit, worst first, each naming
// the seat it matters to, saying what was seen, one "Do this" line and a link to the proof
// (the drill-down page that lists the students behind it). Pure: no Firestore, no names.
import { inRange } from './drill.js';
import { pulseAlerts } from './pulse.js';

export const MIN_LEARNERS = 5;   // rules 1, 2, 3, 5 and 7 wait for 5 learners (Learning's MIN_CLASS)
const dot = (t) => (/[.?!]$/.test(String(t)) ? String(t) : `${t}.`);
export const RULES = [
    { id: 'stop-step', seat: 'Instructional Designer', test: 'a step where at least 25% of learners stop' },
    { id: 'step1-drop', seat: 'Product Designer', test: 'a step-1 drop of at least 25%' },
    { id: 'click-through', seat: 'Learning Engineer', test: 'a median time under 1 minute with a finish rate under 25%' },
    { id: 'zero-finish', seat: 'Technical Lead & Reliability', test: 'a 0% finish with at least 5 learners' },
    { id: 'long', seat: 'Veteran Teacher', test: 'a median over 25 minutes' },
    { id: 'unrated', seat: 'Product Designer', test: '5+ solo finishers with 0 ratings' },
    { id: 'class-behind', seat: 'Customer Success & Implementation', test: 'a class finish rate 20+ points below the module\'s' },
    { id: 'teacher-pulse', seat: 'Veteran Teacher', test: 'two or more "Too long" or "Too hard" check-ins on one module in 30 days' },
];
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const mins = (ms) => Math.round(ms / 60000);

/* stepName(row, k) and className(code) give the words; both optional. checkins (TF1, AA-123) are
   teacher_checkins rows ({ moduleId, time, level, ms }) for rule 8, read live; nowMs its clock. */
export function attention(modulesDoc, learnersDoc, { range = '30', stepName = (row, k) => `Step ${k}`, className = (code) => `Class ${code}`, checkins = [], nowMs = Date.now(), moduleName = (id) => id } = {}) {
    const out = [];
    const rows = (modulesDoc && modulesDoc.rows) || [];
    const href = (row, tile, q = '') => `#/module/${encodeURIComponent(row.id)}/${tile}${q}`;
    rows.forEach((row) => {
        const x = (row.ranges || {})[range];
        if (!x || !x.learners) return;
        const L = x.learners, fin = x.finished || 0, N = row.stepsTotal || 0;
        const add = (rule, sev, text, doThis, proof) => out.push({ rule, seat: RULES.find((r) => r.id === rule).seat, module: row.id, name: row.name, sev, text, doThis, href: proof });
        // 1 and 2. Where they stop: from the funnel (funnel[k-1] reached step k), unfinished only.
        if (L >= MIN_LEARNERS && N && Array.isArray(x.funnel) && x.funnel.length === N) {
            for (let k = 1; k <= N; k++) {
                // Stopped at step k, unfinished: reached k, not k + 1 (a finish counts as step N).
                const stopped = Math.max(0, x.funnel[k - 1] - (k < N ? x.funnel[k] : fin));
                if (!stopped || pct(stopped, L) < 25) continue;
                if (k === 1) add('step1-drop', pct(stopped, L), `${stopped} of ${L} learners (${pct(stopped, L)}%) left at ${dot(stepName(row, 1))}`, 'Check that step 1 tells a student what to do in its first 10 seconds.', href(row, 'finished'));
                else add('stop-step', pct(stopped, L), `${stopped} of ${L} learners (${pct(stopped, L)}%) stopped at ${dot(stepName(row, k))}`, `Play ${stepName(row, k)} yourself and find what makes students leave there.`, href(row, 'finished'));
            }
        }
        // 3. Clicking through: under a minute on screen, and under a quarter finish.
        if (L >= MIN_LEARNERS && x.medianMs != null && x.medianMs < 60000 && pct(fin, L) < 25) add('click-through', 80, `Median time on screen is ${Math.round(x.medianMs / 1000)} seconds and ${pct(fin, L)}% finish.`, 'Watch one student start it: they are clicking through, so check what the opening screen asks of them.', href(row, 'time'));
        // 4. Nobody finishes.
        if (L >= 5 && fin === 0) add('zero-finish', 90, `${L} learners, and none has finished.`, 'Check that the last screen can be reached and records a finish (completed: true).', href(row, 'finished'));
        // 5. Too long for a class period.
        if (L >= MIN_LEARNERS && x.medianMs != null && x.medianMs > 25 * 60000) add('long', 40, `Median time on screen is ${mins(x.medianMs)} minutes.`, 'Say on the teacher card that it takes a full period, or split it into two sittings.', href(row, 'time'));
        // 6. Finished on their own, nobody rated.
        if ((x.soloFinishers || 0) >= 5 && !(x.ratingCount || 0)) add('unrated', 30, `${x.soloFinishers} students finished it on their own and nobody rated it.`, 'Finish it yourself and check that the rating card shows after the last screen.', href(row, 'rating'));
        // 7. A class far behind the module.
        const mod = learnersDoc && learnersDoc.modules ? learnersDoc.modules[row.id] : null;
        if (mod && L >= MIN_LEARNERS) {
            const all = pct(fin, L), byClass = new Map();
            inRange(mod, range, learnersDoc.asOf).forEach((l) => { if (!l.c) return; const g = byClass.get(l.c) || byClass.set(l.c, { n: 0, d: 0 }).get(l.c); g.n++; if (l.d) g.d++; });
            byClass.forEach((g, code) => {
                if (g.n < MIN_LEARNERS) return;
                const gap = all - pct(g.d, g.n);
                if (gap >= 20) add('class-behind', 50 + gap / 2, `${className(code)} finished ${pct(g.d, g.n)}% (${g.d} of ${g.n}); the module overall finished ${all}%.`, `Ask ${className(code)}'s teacher how it was run: time given, device, whole class or alone.`, href(row, 'learners', `?class=${encodeURIComponent(code)}`));
            });
        }
    });
    // 8. Teachers say it is too long or too hard (TF1, AA-123): their check-ins, not the rollup.
    pulseAlerts(checkins, nowMs, 30).forEach((g) => {
        // A check-in names the registry id (the-dig); the rollup's row may use its catalog id (dig).
        const row = rows.find((r) => r.registryId === g.moduleId) || rows.find((r) => r.id === g.moduleId);
        const name = row ? row.name : moduleName(g.moduleId);
        const said = [g.long ? `${g.long} said too long` : '', g.hard ? `${g.hard} said too hard` : ''].filter(Boolean).join(' and ');
        out.push({ rule: 'teacher-pulse', seat: RULES.find((r) => r.id === 'teacher-pulse').seat, module: g.moduleId, name, sev: 60 + g.flagged * 5, text: `${g.flagged} of ${g.n} teacher check-in${g.n === 1 ? '' : 's'}: ${said}.`, doThis: "Read the teachers' comments, then shorten, split or scaffold the step they name.", href: `#/module/${encodeURIComponent(row ? row.id : g.moduleId)}`, linkText: "Read the teachers' check-ins" });
    });
    return out.sort((a, b) => b.sev - a.sev || a.name.localeCompare(b.name));
}
