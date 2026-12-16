// The rollup's read budget (AA-112, RB1). Every run reads every document; at about 60,000 a run
// the hourly schedule used up the $10/month budget, so it now runs twice a week. Data health
// shows the last run's documents read and flags a run over READ_BUDGET_DOCS: past that, the next
// step is incremental rollups (RB2). Pure; tests/read-budget.test.mjs.

export const READ_BUDGET_DOCS = 100000;
// Monday and Thursday 09:00 UTC: at most four days apart, so a run older than 4.5 days is late.
export const ROLLUP_LATE_MS = 4.5 * 86400000;
export const READ_BUDGET_TEXT = 'The rollup is getting big. Time for incremental rollups (RB2).';

// The warning for the last run's meta (insider_summary/meta), or null.
export function readBudgetWarning(meta, budget = READ_BUDGET_DOCS) {
    const n = meta && typeof meta.docsRead === 'number' ? meta.docsRead : 0;
    return n > budget ? { text: `${READ_BUDGET_TEXT} The last run read ${n.toLocaleString('en-US')} documents (over ${budget.toLocaleString('en-US')}).`, docsRead: n } : null;
}

export function rollupLate(meta, now = Date.now(), toMs = (x) => x) {
    return !!meta && now - toMs(meta.asOf) > ROLLUP_LATE_MS;
}
