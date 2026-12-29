// RATING COVERAGE (AA-119, 2026-12-18): every module in the registry asks for a rating once, on
// its finish, through the shared save path (docs/ratings.md). This test reads each live module's
// page and checks that it loads its type's rating path and has its mount. A new module with no
// rating fails `npm test` here.
//
// The paths, by type:
//   lab        /jsh/shared/lab-end.js (+ <div data-lab-end>) or the Case 6/7 box through
//              /js/rating-core.js (AgRating.create + #case6-rating / #case7-rating)
//   challenge  /js/rating-core.js, AgRating.create, a [data-ag-rating] box, hidden unless askable
//   story      /js/story-tracking.js (it loads rating-core.js + story-rating.js) + data-story-rating,
//              and since AA-120 the corner card too (story-tracking.js → rating-prompt.js
//              askOnStory), both on the one course_feedback document. Estampas niveles are
//              registry stories, so they are checked here as well.
//              Español, Level 1's two units are stories that ask with their own screens instead: a thumb per
//              activity and stars at the end (/js/opina.js), so no box and no corner card (OPINA below)
//   game, sim  the corner card: /js/telemetry.js loads /js/rating-prompt.js after .complete(),
//              and rating-prompt.js must not skip the type
//   video      the same corner card (AA-129): the thin page loads /js/telemetry.js and
//              /js/watch-answer.js, which calls .complete() on the finish
// Retired modules (no page) and hidden ones outside the student product (Pattern Lab, which
// rating-prompt.js skips by name) are left out, and the test says so.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../public/', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p.replace(/^\//, ''), root), 'utf8');
const registry = JSON.parse(read('data/modules-registry.json'));
const modules = registry.modules.filter((m) => !m.retired && m.url && m.id !== 'pattern-lab');
const page = (m, file = 'index.html') => read(`${m.url.replace(/^\//, '')}${file}`);

const OPINA = ['espanol-n1-u1', 'espanol-n1-u2'];
const LAB_END = /<script src="\/jsh\/shared\/lab-end\.js"><\/script>/;
const CORE = /<script src="\/js\/rating-core\.js"><\/script>/;

test('every live registry module is covered, and only known types exist', () => {
    const types = new Set(modules.map((m) => m.type));
    for (const t of types) assert.ok(['lab', 'challenge', 'story', 'game', 'sim', 'video'].includes(t), `type "${t}" has no rating path: add one to docs/ratings.md and this test`);
    assert.ok(modules.length >= 38, `expected the whole registry, got ${modules.length}`);
});

for (const m of modules) {
    test(`${m.id} (${m.type}) asks through the shared rating path`, () => {
        // A video's page is generated and thin: its finish is reported by the shared watch-answer.js.
        const src = page(m) + (m.type === 'video' ? read('js/watch-answer.js') : '');
        if (m.type === 'lab') {
            if (LAB_END.test(src)) {
                assert.match(src, CORE, 'rating-core.js loads before lab-end.js');
                assert.ok(src.search(CORE) < src.search(LAB_END), 'rating-core.js comes first');
                assert.match(src, /data-lab-end>/, 'has the lab-end mount');
            } else {
                assert.match(src, CORE, 'loads rating-core.js');
                assert.match(src, /window\.AgRating\.create\(\{ gameName: '/, 'creates its rating through AgRating');
                assert.match(src, /id="case[67]-rating"/, 'has the Case 6/7 box');
                assert.match(src, /hideUnlessAskable\(/, 'hides the box in Present mode and for teachers');
                assert.doesNotMatch(src, /submitCourseFeedback\(/, 'saves only through AgRating, never AuthCore directly');
            }
        } else if (m.type === 'challenge') {
            assert.match(src, CORE, 'loads rating-core.js');
            assert.match(src, /AgRating\.create\(\{ gameName: "/, 'creates its rating through AgRating');
            assert.match(src, /data-ag-rating/, 'has a rating box marked for the save card');
            assert.match(src, /hideUnlessAskable\(/, 'hides the box in Present mode and for teachers');
            assert.doesNotMatch(src, /submitCourseFeedback\(/, 'saves only through AgRating');
        } else if (m.type === 'story') {
            assert.match(src, /\/js\/story-tracking\.js/, 'loads story-tracking.js');
            if (OPINA.includes(m.id)) {   // one ask, not three
                const site = page({ url: `${m.url}js/` }, 'site.js');
                assert.match(src, /<script src="\/js\/opina\.js"><\/script>/, 'loads opina.js');
                assert.equal((src.match(/id="rate"/g) || []).length, 1, 'one place for the stars');
                assert.doesNotMatch(src, /data-story-rating/, 'no story box');
                assert.match(site, /ST\.ownRating\(\)/, 'no box and no corner card from story-tracking.js');
                assert.match(site, /R\.askable\(\)/, 'the one who-is-asked rule');
                assert.match(site, /saveCourseRating\(\{ gameName: NAME, rating: n, kind, why \}\)/, 'the stars go through the shared save path');
                assert.ok(m.gameNames.some((n) => site.includes(`NAME = '${n}'`)), 'under a name the registry lists');
            } else assert.equal((src.match(/data-story-rating/g) || []).length, 1, 'one story rating mount');
            // AA-120: no page of its own calls the card: story-tracking.js does it for every story.
            assert.doesNotMatch(src, /rating-prompt\.js/, 'the corner card comes from story-tracking.js, not the page');
        } else {
            assert.match(src, /\/js\/telemetry\.js/, 'loads telemetry.js (which brings the corner card)');
            // A sim split into its own files reports from one of them, or from the drag simulations' shared /js/sim-kit.js (AA-292).
            const own = [...src.matchAll(new RegExp(`<script src="((?:${m.url}|/js/sim-kit)[^"?]*\\.js)`, 'g'))].map((x) => read(x[1])).join('\n');
            assert.match(src + own, /\.complete\(/, 'reports its finish (the corner card waits for it)');
        }
        // The rating's name must be one the rollup and the Feedback page match.
        const names = m.gameNames || [m.name];
        const named = [...src.matchAll(/gameName: ["']([^"']+)["']/g)].map((x) => x[1]);
        for (const n of named) assert.ok(names.includes(n) || n === m.name, `${m.id}: rating saved as "${n}", which the registry's gameNames (${names.join(', ')}) do not list`);
    });
}

test('the shared pieces hold the rule', () => {
    const core = read('js/rating-core.js');
    assert.match(core, /function isRating\(n\)/);
    assert.match(core, /if \(!isRating\(n\)\) return false;/, 'a star outside 1 to 5 is never sent');
    assert.match(core, /window\.AgRating = \{ isRating: isRating, create: create, askable: askable, hideUnlessAskable: hideUnlessAskable, announce: announce, onSaved: onSaved \}/);
    assert.match(core, /if \(ok !== false && n\) announce\(/, 'every saved star is announced, so a second UI shows it');
    const tracking = read('js/story-tracking.js');
    assert.match(tracking, /\['\/js\/rating-core\.js', ?'\/js\/story-rating\.js'\]/, 'stories load rating-core first');
    assert.match(tracking, /function ownRating\(\) \{ ratingOffered = true; \}/, 'a page with its own stars gets neither');
    assert.match(tracking, /AgRating\.askable\(\)/, 'stories ask askable() before showing the box');
    assert.match(read('js/story-rating.js'), /AgRating\.create\(/);
    assert.match(read('jsh/shared/lab-end.js'), /AgRating\.create\(/);
    // The corner card covers games and sims through telemetry (maybeAsk); labs and Challenges ask on
    // their own screen; stories through story-tracking.js (askOnStory, AA-120), after their own checks.
    const prompt = read('js/rating-prompt.js');
    assert.match(prompt, /const OWN_PROMPT = new Set\(\['lab', 'challenge', 'story'\]\)/);
    assert.match(prompt, /export async function askOnStory\(/);
    assert.match(tracking, /C\.askOnStory\(\{/, 'stories open the corner card');
    assert.ok(tracking.indexOf('C.askOnStory({') > tracking.indexOf('AgRating.askable()'), 'only after askable()');
    assert.match(tracking, /if \(!box \|\| answered\(box\)\) return true;/, 'never once the box is answered');
    // AA-120: the card's who-is-asked is the one rule, not its own copy.
    assert.match(prompt, /await R\.askable\(\)/, 'rating-prompt.js asks AgRating.askable()');
    assert.doesNotMatch(prompt, /role === 'teacher'|classList\.contains\('presentar'\)/, 'no copy of the who-is-asked checks');
    assert.match(prompt, /AgRating\.onSaved\(gameName, 'card'/, 'the card shows a star saved in the box');
    assert.match(read('js/story-rating.js'), /AgRating\.onSaved\(opts\.gameName, 'box'/, 'the box shows a star saved on the card');
    const auth = read('js/auth-core.js');
    assert.match(auth, /function isRating\(n\)/, 'AuthCore rejects anything not 1 to 5');
});
