// Fact-Checking AI (AID1, AA-106): unit checks shared by the four AI Decisions labs
// (tests/helpers/ai-lab-unit.mjs). The walk in a browser is tests/fact-checking-ai-walk.test.mjs.
import { labUnitTests } from './helpers/ai-lab-unit.mjs';

// The scores table as approved in fact-checking-ai-mockup-v1.6.html (value → [choiceIndex, score]).
const MOCKUP_COMMIT = {"c1": {"always": [0, null], "sometimes": [1, null], "never": [2, null]}, "c2b": {"fix": [0, 3], "keep": [1, 0], "drop": [2, 3]}, "c3a": {"opened": [0, 3], "all": [1, 0], "journal": [2, 0]}, "c4a": {"lateral": [0, 3], "ask": [1, 0], "friend": [2, 0]}};

labUnitTests({
    slug: 'fact-checking-ai',
    name: "Fact-Checking AI",
    expectedCommit: MOCKUP_COMMIT,
    neutral: [["c2b", "drop"]],   // "not using AI" options: full credit, shown green like the best answer
    ungraded: ["c1"],
    classOnlyCase: null,
});
