// Creating with AI (AID1, AA-106): unit checks shared by the four AI Decisions labs
// (tests/helpers/ai-lab-unit.mjs). The walk in a browser is tests/creating-with-ai-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { labUnitTests } from './helpers/ai-lab-unit.mjs';

// The scores table as approved in creating-with-ai-mockup-v1.6.html (value → [choiceIndex, score]),
// with AIF1 (AA-109): c5a `paste` (unchecked alt text for a classmate who is blind) 1 → 0, as the Challenge's I4.
const MOCKUP_COMMIT = {"c1": {"me": [0, null], "init": [1, null], "more": [2, null]}, "c2a": {"ask": [0, 3], "post": [1, 0], "chat": [2, 0]}, "c3a": {"rules": [0, 3], "enter": [1, 0], "never": [2, 3]}, "c4a": {"own": [0, null], "ai": [1, null], "skip": [2, null]}, "c5a": {"check": [0, 3], "write": [1, 3], "paste": [2, 0]}};

labUnitTests({
    slug: 'creating-with-ai',
    name: "Creating with AI",
    expectedCommit: MOCKUP_COMMIT,
    neutral: [["c3a", "never"], ["c5a", "write"]],   // "not using AI" options: full credit, shown green like the best answer
    ungraded: ["c1", "c4a"],
    classOnlyCase: null,
    labVersion: 2,
});

// Case 4 is a values question: ungraded (score null), never marked right or wrong.
test('Creating with AI: c4a is ungraded', () => {
    const src = fs.readFileSync(new URL('../public/jsh/ai-decisions-lab/creating-with-ai/index.html', import.meta.url), 'utf8');
    assert.match(src, /c4a: \{ own: \[0, null\], ai: \[1, null\], skip: \[2, null\] \}/);
});
