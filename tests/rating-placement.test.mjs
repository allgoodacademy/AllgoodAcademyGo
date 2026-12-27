// RATING PLACEMENT (RT2, AA-102, 2026-12-11): the static half of the rating walk. The browser
// half (tests/rating-walk.test.mjs, needs the emulators) proves the stars are in view on arrival;
// this proves, in plain `npm test`, that the pieces that put them there stay in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
const LABS = ['social-intelligence', 'privacy-security', 'digital-citizenship', 'professional-brand'];

test('the four v2 labs use the one shared end screen, and carry no copy of their own', () => {
    for (const lab of LABS) {
        const src = read(`jsh/digital-decisions-lab/${lab}/index.html`);
        assert.match(src, /<script src="\/jsh\/shared\/lab-end\.js"><\/script>/, `${lab}: loads lab-end.js`);
        assert.match(src, /<link rel="stylesheet" href="\/jsh\/shared\/lab-end\.css">/, `${lab}: loads lab-end.css`);
        assert.match(src, new RegExp(`window\\.LabEnd\\.init\\(\\{ moduleId: '${lab}'`), `${lab}: inits it with its own id`);
        assert.doesNotMatch(src, /id="case7-rating"|selectCaseRating|finalizeCaseRating =|class="badge"/, `${lab}: no copied rating box`);
        // Case 7 opens with the end screen: before Jodi's debrief and the takeaways.
        const c7 = src.slice(src.indexOf('id="page-7"'));
        assert.ok(c7.indexOf('data-lab-end>') < c7.indexOf('id="c7-jodi"'), `${lab}: the rating box comes before the debrief`);
        assert.ok(c7.indexOf('id="c7-jodi"') < c7.indexOf('data-lab-end-nav'), `${lab}: the nav buttons come last`);
        // Completion is still logged on reaching Case 7, never by the rating.
        assert.match(src, /pageNum === TOTAL_PAGES - 1 && window\.logModuleCompletion/);
    }
    const end = read('jsh/shared/lab-end.js');
    assert.match(end, /How was this one\? <span>\(optional\)<\/span>/);
    assert.match(end, /Thanks! That helps us make the next one better\./);
    assert.match(end, /id="case7-rating" data-ag-rating/, 'marks itself for the save card');
    assert.doesNotMatch(end, /logModuleCompletion/, 'the rating never logs completion');
});

test('each story mounts its rating box above its passport and photos', () => {
    const before = (slug, mark) => {
        const src = read(`espanol/${slug}/index.html`);
        assert.equal((src.match(/data-story-rating/g) || []).length, 1, `${slug}: one mount`);
        assert.ok(src.indexOf('data-story-rating') < src.indexOf(mark), `${slug}: the box comes before ${mark}`);
    };
    // La Habana V2 (AA-267): under the picture from the start of the ending, over the end card's buttons.
    before('la-habana', '</main>');
    before('la-selva', '</main>');   // the same page as La Habana's since AA-286
    before('el-mundial', '</main>');   // and since AA-287
    before('el-viaje', '</main>');   // and since AA-288
    assert.match(read('js/story-rating.js'), /class="sr-ask" data-ag-rating/);
});

test('the save card waits while a rating box shows, and is only marked seen once shown', () => {
    const src = read('js/save-offer.js');
    assert.match(src, /function ratingShowing\(\)/);
    assert.match(src, /if \(ratingShowing\(\)\) \{ setTimeout\(wait, 500\); return; \}/);
    const offer = src.slice(src.indexOf('export async function maybeOffer'), src.indexOf('function ratingShowing'));
    assert.ok(offer.indexOf("localStorage.setItem(SEEN_KEY, '1')") > offer.indexOf('ratingShowing()'), 'seen is set after the wait, not before');
    assert.match(read('js/telemetry.js'), /hold\.prompt = Date\.now\(\) \+ 8000/);
    assert.match(read('js/story-tracking.js'), /hold\.story = Date\.now\(\) \+ 10000/);
});

test('the corner card has no timeout, and docks on narrow screens', () => {
    const src = read('js/rating-prompt.js');
    assert.doesNotMatch(src, /LEAVE_MS/, 'no auto-close');
    assert.match(src, /@media \(max-width:480px\)/);
    assert.match(src, /function covers\(box\)/);
});

test('Take the Bait asks after a game over; `complete` still means a Level 5 win', () => {
    const src = read('educational-games/takethebait/index.html');
    assert.match(src, /if\(won&&L===LEVELS\.length-1\)tm\.complete\(/, 'complete() only on the Level 5 win');
    assert.match(src, /if\(!won\)askRating\(\);/);
    assert.match(src, /r\.maybeAsk\(\{module:"take-the-bait",gameName:"Take the Bait"/);
});
