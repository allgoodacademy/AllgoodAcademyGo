// THE RESULTS FILE (AA-185, RK1): "Save your results" in Start a new semester. One CSV: a row for
// each student and each lesson assigned to them. Pure: no Firestore, no DOM; teacher.js gathers the
// students (only the ones her plan shows) and downloads it. tests/restart-kit.test.mjs runs this.
//
// Only what Mission Control already shows her: the name on her roster, started or finished
// (derive.js itemStatus), and first tries by the Skills card's own rule (gradedFirstPass and
// firstRounds). A question shown as class totals only (AA-142) is left out of a student's count.
// Never an email, a uid, or anything a student typed besides the nickname she already sees.
import {
    ACTIVITY_OFF, itemStatus, topicsLabel, gradedFirstPass, firstRounds, storyCheckRounds, roundKeyFor, isRoundItems, skillTotalsOnly,
} from './derive.js';

// One cell, always quoted. A value a spreadsheet would run as a formula (= + - @, their full-width
// forms, or a leading tab or line break; spaces in front don't make it safe) gets a ' in front.
export function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[\s\u00a0\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20]/.test(s) || /^[\t\r\n]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
}

// One student's first tries in one lesson: { right, tries }. `row` is its registry row.
export function firstTryCount(s, id, row, { moduleData = {}, catalog = {} } = {}) {
    const items = (row && row.items) || {};
    const totalsOnly = (item) => ((item && item.skills) || []).some((id) => skillTotalsOnly({ id }, catalog));
    let right = 0, tries = 0;
    const meta = moduleData[id];
    if (meta && Array.isArray(meta.steps)) {
        meta.steps.forEach((st, i) => {
            if ((st && st.classOnly) || totalsOnly(items[i])) return;
            const pass = gradedFirstPass(s, meta, i);
            tries += pass.length;
            right += pass.filter((c) => c.score >= 3).length;
        });
    } else if (isRoundItems(items)) {
        for (const r of [...firstRounds(s, id), ...storyCheckRounds(s, id)]) {
            const key = roundKeyFor(items, r);
            if (!key || totalsOnly(items[key])) continue;
            tries += 1;
            if (r.correct) right += 1;
        }
    }
    return { right, tries };
}

export const HEAD = ['Student', 'Lesson', 'Status', 'Right on the first try'];
// students: derive.js students (with .mine and .events); itemOf(id): itemFromRegistry's shape;
// rowOf(id): the registry row. The byte order mark is what makes Excel read the accents.
export function resultsCsv({ students = [], itemOf, rowOf = () => null, moduleData, catalog }) {
    const lines = [HEAD];
    for (const s of students) {
        const ids = [...s.mine.modules, ...s.mine.games, ...s.mine.sims];
        if (!ids.length) lines.push([s.name, 'Nothing assigned', '', '']);
        for (const id of ids) {
            const it = itemOf(id);
            const st = itemStatus(s, it);
            const f = firstTryCount(s, id, rowOf(id), { moduleData, catalog: catalog || {} });
            lines.push([s.name, it.name, st.done ? 'Finished' : st.started ? (st.topics ? `Started: ${topicsLabel(st.topics)}` : 'Started') : st.unknown ? ACTIVITY_OFF.label : 'Not started', f.tries ? `${f.right} of ${f.tries}` : '']);
        }
    }
    return `\ufeff${lines.map((l) => l.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

// "Period 3 · Digital Citizenship" -> allgood-results-period-3-digital-citizenship-2027-01-05.csv
export function resultsFileName(className, now = Date.now()) {
    const slug = String(className || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'class';
    const d = new Date(now), p = (n) => String(n).padStart(2, '0');
    return `allgood-results-${slug}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.csv`;
}

// THE ROSTER FILE ("Export CSV" on the class list, moved here from teacher.js in AA-177 so a test can read it):
// name, last active, then where each student is in each assigned lesson. No email, ever: a teacher
// knows her students by the name they chose, and a 13+ student who saved with Google has one.
// cols: the ids assigned to anyone in the class. tests/restart-kit.test.mjs runs this too.
export function rosterCsv({ students = [], cols = [], itemOf, moduleData = {} }) {
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const statusOf = (s, id) => {
        const m = s.modules[id];
        if (!m) return moduleData[id] ? 'not_started' : 'assigned_no_progress_data';
        if (m.completed) return 'completed';
        return m.maxStep > 0 ? `in_progress_step_${m.maxStep}_of_${m.meta.stepsTotal}` : (s.activityOff ? 'activity_details_off' : 'not_started');
    };
    const lines = [['Name', 'Last Active', ...cols.map((id) => itemOf(id).name)]];
    for (const s of students) {
        const mine = new Set(s.mine.modules);
        lines.push([s.name, s.activityOff ? 'activity_details_off' : s.lastActive ? new Date(s.lastActive).toISOString() : 'never',
            ...cols.map((id) => (mine.has(id) ? statusOf(s, id) : 'not_assigned'))]);
    }
    return `${lines.map((l) => l.map(q).join(',')).join('\n')}\n`;
}
