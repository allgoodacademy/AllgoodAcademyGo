// WHAT AN EVENT'S `meta` MAY CARRY (AA-80, the module reporting contract v1).
//
// One list of keys, used three times:
//   /js/telemetry.js        cleans every event's meta with cleanMeta() before it is written
//   firestore.rules #11     accepts only these keys, with these value shapes (its own copy of
//                           the list in metaKeyPattern(), after `// META KEYS`: rules cannot import)
//   scripts/check-modules.js  fails the build when a page sends a key that is not here, or
//                           when the rules' copy differs (scripts/lib/meta-keys.js reads the
//                           JSON block below)
//
// THE SHAPES. A value is a string (at most maxString characters), a number, a boolean or
// null. That keeps typed text out of the event stream: there is no room in it for a
// paragraph. A few keys that live readers depend on carry a little structure, and only
// those: a `listKeys` key may be a list (at most maxList items, each a simple value or a
// flat map of simple values), a `mapKeys` key a flat map (at most maxMap entries, each a
// simple value or a list of simple values), and one event carries at most maxStructured of
// them. The rules check the size of those, not every element; cleanMeta() checks every
// element. The limits are the rules engine's budget as much as a policy: firestore.rules
// checks each key with one regex and each value once, and a 16-key meta fits with up to 8
// structured values (measured on the emulator, 2026-12-09; events today carry at most 3).
//
// ONE FREE-TEXT KEY, on purpose: `q`, the Help Center search a TEACHER typed (help.js
// cleans it to 80 characters with emails and long numbers masked; students' searches are
// not recorded). Insider's Help page reads it. It is listed here so it is a decision, not
// an accident.
//
// ADDING A KEY. Add it to `keys` here AND to metaKeyPattern() in firestore.rules, give
// it a row in docs/data-dictionary.md (with the event that sends it), and deploy the rules
// with the page. A key that is not here is dropped from the event by cleanMeta() (the event
// itself is still written) and fails `npm run check:modules`.

// BEGIN META (JSON: scripts/lib/meta-keys.js parses this block, so keep it valid JSON)
export const META = {
  "maxKeys": 16,
  "maxString": 120,
  "maxList": 40,
  "maxMap": 12,
  "maxStructured": 8,
  "keys": [
    "action", "activeMs", "answer", "answeredReal", "article", "at", "attempt", "attemptKey",
    "balance", "baseHp", "baseHpLeft", "bestChoice", "bestStreak", "botsStopped",
    "calls", "cardsReal", "case", "case1_first", "case1_match", "category", "checks",
    "choice", "choiceId", "choiceIndex", "choices", "chosen", "city", "classCode", "classMode", "control", "correct",
    "count", "counts", "creditMeansPermission",
    "daysSinceFirst", "decKwh", "deleteMeansGone", "dials", "destination", "device", "draft", "durationMs",
    "effectiveness", "entry", "env", "event",
    "failLine", "failReason", "failYear", "finalScore", "fired", "firstCheck", "firstPlay",
    "first_try_match",     "firstTry", "flags", "fork", "forkId", "form", "found", "from",
    "game", "gate", "grade", "guide", "gutCall",
    "heartsLeft", "hint", "how",
    "id", "intro", "isBest", "isReal", "item", "itemId", "itemType", "items", "itemsAnswered",
    "itemsPlanned",
    "junKwh", "k", "key",
    "labVersion", "layer", "level", "leverChanged", "lineId", "livesLost", "lookedUp",
    "match", "matched", "matches", "maxScore", "meet", "meet_match", "method", "minutes", "mode", "moduleId", "monthly",
    "mountainFt", "ms", "msToAnswer", "multiplied",
    "noAI",
    "oceanF", "on", "oneMoreWord", "orbitPct", "order", "order_match", "outcome",
    "pair", "paired_item", "pairsBoth", "part", "pass", "path", "pct", "percentage", "phase", "pick", "pickedReal",
    "picks", "playing", "pos", "prediction",
    "present", "q", "question",
    "rank", "rate", "reachesNext", "realOrBaitScore", "reason", "release", "replay", "reread", "res", "results",
    "right", "role", "round", "rounds", "routingReason", "row", "rule", "run",
    "scenarioId", "scenarioIndex", "scenariosPlayed", "scope", "score", "scroll", "secs", "seed", "servedAt", "setting",
    "shortcut", "shot", "sim", "skill", "skill_level", "slideImage", "source", "speedSetting", "src", "startAge", "startLevel",
    "step", "stepsWatched", "stop", "stopsAnswered", "stoppedEarly", "strangerRead", "subtest", "success",
    "t", "taken", "teacherView", "technique", "techniques", "tilt", "to", "total", "toward_goal", "tour", "try", "turn",
    "usedCheck",
    "v", "valley", "value", "verifyUsed", "via", "view", "vote", "votes",
    "whatsWrong", "whoCanSee", "whoReads", "wind", "won", "word", "wrong",
    "yoursToFix"
  ],
  "listKeys": ["cardsReal", "checks", "choices", "items", "lookedUp", "order", "res", "techniques"],
  "mapKeys": ["calls", "counts", "dials", "flags", "picks", "votes"]
}
// END META

const KEYS = new Set(META.keys);
const LIST_KEYS = new Set(META.listKeys);
const MAP_KEYS = new Set(META.mapKeys);
const INNER_KEY = /^[A-Za-z0-9_-]{1,40}$/;
const SKIP = Symbol('skip');

// A simple value as the rules accept it, or SKIP.
function simple(v) {
    if (v === null) return null;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : SKIP;
    if (typeof v === 'string') return v.length > META.maxString ? v.slice(0, META.maxString) : v;
    return SKIP;
}
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function flatMap(v, inner) {
    const out = {};
    let n = 0;
    for (const [k, x] of Object.entries(v)) {
        if (n >= META.maxMap || !INNER_KEY.test(k)) continue;
        let c = simple(x);
        if (c === SKIP && inner && Array.isArray(x)) c = list(x, false);
        if (c === SKIP) continue;
        out[k] = c; n++;
    }
    return out;
}
function list(v, maps) {
    const out = [];
    for (const x of v.slice(0, META.maxList)) {
        let c = simple(x);
        if (c === SKIP && maps && plain(x)) c = flatMap(x, false);
        if (c !== SKIP) out.push(c);
    }
    return out;
}

/**
 * The event's meta as firestore.rules #11 will accept it. Unknown keys and values of the
 * wrong shape are left out (and reported to `onDrop(key, why)`), so one stray field can
 * never cost the whole event. Strings are cut to maxString; undefined is left out silently.
 */
export function cleanMeta(meta, onDrop = () => {}) {
    const out = {};
    if (!plain(meta)) return out;
    let n = 0, structured = 0;
    for (const [k, v] of Object.entries(meta)) {
        if (v === undefined) continue;
        if (!KEYS.has(k)) { onDrop(k, 'not on the allowlist (public/js/event-meta.js)'); continue; }
        if (n >= META.maxKeys) { onDrop(k, `more than ${META.maxKeys} keys`); continue; }
        let c = simple(v);
        if (c === SKIP && (Array.isArray(v) || plain(v)) && structured >= META.maxStructured) { onDrop(k, `more than ${META.maxStructured} lists or maps`); continue; }
        if (c === SKIP && Array.isArray(v) && LIST_KEYS.has(k)) c = list(v, true);
        if (c === SKIP && plain(v) && MAP_KEYS.has(k)) c = flatMap(v, true);
        if (c === SKIP) { onDrop(k, 'not a string, number, boolean or null'); continue; }
        if (typeof c === 'object' && c !== null) structured++;
        out[k] = c; n++;
    }
    return out;
}
