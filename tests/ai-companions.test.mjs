// AI Companions & Real Friends (AID1, AA-106): unit checks shared by the four AI Decisions labs
// (tests/helpers/ai-lab-unit.mjs). The walk in a browser is tests/ai-companions-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { labUnitTests } from './helpers/ai-lab-unit.mjs';

// The scores table as approved in ai-companions-mockup-v1.4.html (value → [choiceIndex, score]).
const MOCKUP_COMMIT = {"c1": {"great": [0, null], "notenough": [1, null], "notfriend": [2, null]}, "c2b": {"coach": [0, 3], "quit": [1, 0], "more": [2, 0]}, "c5": {"adult": [0, 3], "bot": [1, 0], "text": [2, 0]}};

labUnitTests({
    slug: 'ai-companions',
    name: "AI Companions & Real Friends",
    expectedCommit: MOCKUP_COMMIT,
    neutral: [],   // "not using AI" options: full credit, shown green like the best answer
    ungraded: ["c1"],
    classOnlyCase: 4,
});

// Case 5 (the lunch fight) commits with teacherView "class-only" (outside review #3).
test('AI Companions: Case 5 commits teacherView class-only', () => {
    const src = fs.readFileSync(new URL('../public/jsh/ai-decisions-lab/ai-companions/index.html', import.meta.url), 'utf8');
    assert.match(src, /commit\("c5", v, 4, \{ teacherView: "class-only" \}\)/);
});
