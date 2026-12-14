// Thinking with AI (AID1, AA-106): unit checks shared by the four AI Decisions labs
// (tests/helpers/ai-lab-unit.mjs). The walk in a browser is tests/thinking-with-ai-walk.test.mjs.
import { labUnitTests } from './helpers/ai-lab-unit.mjs';

// The scores table as approved in thinking-with-ai-mockup-v1.13.html (value → [choiceIndex, score]),
// with AIF1 (AA-109): c3a `reasons` (1) → `self` (3) and c4b `shorter` (1) → `cards` (3), both no-AI.
const MOCKUP_COMMIT = {"c1": {"yes": [0, null], "again": [1, null], "depends": [2, null]}, "c2b": {"hint": [0, 3], "copy": [1, 0], "close": [2, 3]}, "c3a": {"write": [0, 0], "counter": [1, 3], "self": [2, 3]}, "c4b": {"quiz": [0, 3], "reread": [1, 0], "cards": [2, 3]}, "c5b": {"feedback": [0, 3], "reword": [1, 0], "skip": [2, 3]}};

labUnitTests({
    slug: 'thinking-with-ai',
    name: "Thinking with AI",
    expectedCommit: MOCKUP_COMMIT,
    neutral: [["c2b", "close"], ["c3a", "self"], ["c4b", "cards"], ["c5b", "skip"]],   // "not using AI" options: full credit, shown green like the best answer
    labVersion: 2,
    ungraded: ["c1"],
    classOnlyCase: null,
});
