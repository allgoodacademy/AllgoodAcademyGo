// ONE RATING PER STUDENT PER MODULE (RT3, AA-105, 2026-12-11). Since RT3 each student has one
// course_feedback document per module ({uid}_{slug}) and their last save wins. Rows written
// before RT3 have random ids, and a student who tapped 4 then 5 on the corner card left two;
// they stay until the prune. Every figure that counts ratings (functions/rollups.js, and
// scripts/rating-audit.js, which requires this file) keeps only each student's LATEST row per
// key, so an old duplicate never counts twice. Pure: no Firebase, no I/O.
'use strict';

const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis()
    : typeof t.seconds === 'number' ? t.seconds * 1000 : typeof t._seconds === 'number' ? t._seconds * 1000 : 0);

// When a row was last saved: updatedAt (RT3) or, for an older row, timestamp.
const savedMs = (f) => Math.max(toMs(f && f.timestamp), toMs(f && f.updatedAt));

// rows: course_feedback rows, each with uid. key(row): what "one per student" is per (the
// gameName, or a module id when several gameNames name one module). msOf(row): the save time
// to compare. A row with no uid cannot be told apart from another student's and is kept.
// Ties keep the later row in the input. Input order is otherwise preserved.
function latestPerStudent(rows, key = (f) => f.gameName, msOf = savedMs) {
    const best = new Map();
    const loose = [];
    (rows || []).forEach((f, i) => {
        if (!f || !f.uid) { loose.push([i, f]); return; }
        const k = `${f.uid}\u0000${key(f)}`;
        const had = best.get(k);
        if (!had || msOf(f) >= msOf(had[1])) best.set(k, [i, f]);
    });
    return [...best.values(), ...loose].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

module.exports = { latestPerStudent, savedMs };
