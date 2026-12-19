// AA-127 (TR1): Insider's tour funnel (public/insider/help-funnel.js), the code Insider's Help
// page and Data health run. Pause and resume are not steps; a finish counts as Finished only
// after an event for the tour's last step, else it is a skip; Data health's alarm catches it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tourFunnel, tourAlarms } from '../public/insider/help-funnel.js';

let ms = 0;
const ev = (event, step, { uid = 'u1', sessionId = 's1', tour = 'first5' } = {}) => ({ uid, sessionId, ms: ++ms, event: 'help_tour', meta: { tour, event, step } });

test('a full run: every step, then Finished', () => {
    const f = tourFunnel([ev('start', 1), ev('step', 2), ev('step', 3), ev('step', 4), ev('step', 5), ev('done', 5)], 5);
    assert.equal(f.started, 1);
    assert.deepEqual(f.reached, [1, 1, 1, 1, 1]);
    assert.equal(f.done, 1);
    assert.equal(f.doneEarly, 0);
});

test('pause and resume are not steps, and do not end a run', () => {
    const f = tourFunnel([ev('start', 1, { tour: 'teacher-welcome' }), ev('pause', 1), ev('resume', 1), ev('pause', 1), ev('resume', 1), ev('step', 2), ev('step', 3), ev('done', 3)], 3);
    assert.deepEqual(f.reached, [1, 1, 1]);
    assert.equal(f.done, 1);
    const paused = tourFunnel([ev('start', 1), ev('pause', 1)], 3);
    assert.deepEqual(paused.reached, [1, 0, 0], 'a pause never counts as reaching a step');
    assert.equal(paused.runs[0].end, null, 'a paused run is still open');
});

test('a finish without a last-step event is a skip, so Finished never exceeds the last step', () => {
    // The alarm Insider showed: Step 5 0%, Finished 100%.
    const rows = [ev('start', 1, { uid: 'a' }), ev('step', 2, { uid: 'a' }), ev('step', 3, { uid: 'a' }), ev('step', 4, { uid: 'a' }), ev('done', 5, { uid: 'a' }),
        ev('start', 1, { uid: 'b' }), ev('step', 2, { uid: 'b' }), ev('step', 3, { uid: 'b' }), ev('step', 4, { uid: 'b' }), ev('done', 5, { uid: 'b' })];
    const f = tourFunnel(rows, 5);
    assert.deepEqual(f.reached, [2, 2, 2, 2, 0]);
    assert.equal(f.done, 0, 'not Finished');
    assert.equal(f.doneRaw, 2);
    assert.equal(f.doneEarly, 2);
    assert.ok(f.done <= f.reached[4]);
    const alarms = tourAlarms({ first5: { title: 'Your first 5 minutes', who: 'teacher', steps: [1, 2, 3, 4, 5] }, 'insider-bi': { who: 'owner', title: 'x', steps: [1] } }, rows);
    assert.deepEqual(alarms.map((a) => [a.id, a.doneRaw, a.last]), [['first5', 2, 0]]);
    assert.deepEqual(tourAlarms({ first5: { title: 'Your first 5 minutes', who: 'teacher', steps: [1, 2, 3, 4, 5] } }, [ev('start', 1, { uid: 'c' }), ev('step', 5, { uid: 'c' }), ev('done', 5, { uid: 'c' })]), [], 'no alarm when the last step was recorded');
});

test('runs are per person and visit; Skip counts the step it skipped from', () => {
    const f = tourFunnel([ev('start', 1, { sessionId: 'x' }), ev('start', 1, { sessionId: 'y' }), ev('skip', 4, { sessionId: 'x' }), ev('step', 5, { sessionId: 'x' }), ev('exit', 2, { sessionId: 'y' })], 5);
    assert.equal(f.started, 2);
    assert.deepEqual(f.reached, [2, 1, 1, 1, 1]);
    assert.deepEqual(f.exits, [2]);
});
