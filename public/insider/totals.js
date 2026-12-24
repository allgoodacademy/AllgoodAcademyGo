// INSIDER → TOTALS (AA-193 TO1): the page an AI tool reads. It shows insider_totals/overview,
// /modules and /questions exactly as the rollup wrote them (functions/totals.js) and reads
// nothing else: no name, no uid, and no figure about 1 to 4 students. Pure: strings in, HTML out.
export const TOTALS_KEYS = ['totals@overview', 'totals@modules', 'totals@questions'];
export const FEW_TEXT = 'Too few to show';
const TYPE = { lab: 'Lesson', challenge: 'Challenge', game: 'Game', practice: 'Practice game', sim: 'Simulation', story: 'Story', video: 'Video' };
const RANGE_TEXT = { 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 90 days', 0: 'All time' };

export function renderTotals({ overview, modules, questions, range = 30, esc, stamp }) {
    const r = RANGE_TEXT[range] ? range : 30;
    if (!overview || !modules || !questions) {
        return '<section class="v2-card p-4"><h2 class="text-base font-bold v2-ink">No totals yet</h2><p class="text-sm v2-ink mt-1">They appear after the next rollup, which runs Monday and Thursday.</p></section>';
    }
    const few = `<span class="v2-soft">${FEW_TEXT}</span>`;
    const n = (v) => (v === null || v === undefined ? few : v.toLocaleString());
    const stars = (v) => (v === null || v === undefined ? few : `${v} of 5`);
    const o = overview.ranges[r];
    const tile = (key, label, value, note = '') => `<div class="v2-card p-4" data-total="${key}"><h3 class="text-sm font-bold v2-ink">${label}</h3><p class="text-2xl font-bold v2-ink mt-1">${value}</p>${note ? `<p class="text-xs v2-soft mt-1">${note}</p>` : ''}</div>`;
    const th = (t, right = true) => `<th scope="col" class="py-2 px-2 font-bold ${right ? 'text-right' : 'text-left'}">${t}</th>`;
    const td = (t) => `<td class="py-2 px-2 text-right v2-ink">${t}</td>`;
    const table = (label, head, rows) => `<div class="overflow-x-auto" tabindex="0" role="region" aria-label="${label}"><table class="w-full text-sm"><caption class="sr-only">${label}</caption><thead><tr class="v2-soft text-xs">${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
    const rowHead = (t) => `<th scope="row" class="py-2 px-2 text-left font-bold v2-ink">${t}</th>`;
    const line = 'class="border-t border-[var(--color-hairline)]"';
    const label = RANGE_TEXT[r];
    const mods = modules.modules.map((m) => { const x = m.ranges[r]; return `<tr ${line}>${rowHead(`${esc(m.name)} <span class="font-normal v2-soft text-xs">${TYPE[m.type] || ''}</span>`)}${td(n(x.started))}${td(n(x.finished))}${td(n(x.raters))}${td(stars(x.rating))}</tr>`; }).join('');
    const qs = questions.modules.map((m) => `<details class="border-t border-[var(--color-hairline)]"><summary class="py-3 text-sm font-bold v2-ink cursor-pointer">${esc(m.name)}</summary>${table(`${esc(m.name)}: questions, ${label.toLowerCase()}`, th('Question', false) + th('Answered') + th('Right on the first try'),
        m.questions.map((q) => `<tr ${line}>${rowHead(esc(q.title))}${td(n(q.answered[r]))}${td(q.right[r] === null ? few : `${q.right[r]}%`)}</tr>`).join(''))}</details>`).join('');
    return `<p class="text-sm v2-ink mb-1">Counts are rounded down to the nearest 5. Under 5 students shows "${FEW_TEXT}".</p>
        <p class="text-xs v2-soft mb-4">${label} · last updated ${esc(stamp(overview.asOf))}</p>
        <section aria-label="Students, ${label.toLowerCase()}" class="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-3">
            ${tile('learners', 'Students learning', n(o.learners))}${tile('finished', 'Finished something', n(o.finished))}${tile('returning', 'Came back', n(o.returning), 'Learned on 2 or more days')}${tile('raters', 'Gave a rating', n(o.raters))}${tile('rating', 'Average rating', stars(o.rating), 'To the nearest half star')}
        </section>
        <section aria-label="Teachers and classes, all time" class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            ${tile('teachers', 'Teachers', overview.teachers.toLocaleString(), 'All time')}${tile('classes', 'Classes', overview.classes.toLocaleString(), 'All time')}${tile('classesOfFive', 'Classes with 5 or more students', overview.classesOfFive.toLocaleString(), 'All time')}
        </section>
        <section class="v2-card p-4 mb-4"><h2 class="text-base font-bold v2-ink mb-2">By module</h2>${table(`Every module, ${label.toLowerCase()}`, th('Module', false) + th('Started') + th('Finished') + th('Rated') + th('Average rating'), mods)}</section>
        <section class="v2-card p-4"><h2 class="text-base font-bold v2-ink mb-2">Questions</h2>${qs || '<p class="text-sm v2-ink">No question has enough answers yet.</p>'}<p class="text-xs v2-soft mt-3">"Right on the first try" is rounded to the nearest 10%. It also shows "${FEW_TEXT}" when 1 to 4 students were right, or wrong, and for a question with no right answer.</p></section>`;
}
