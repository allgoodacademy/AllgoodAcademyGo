// The Dig (AA-63, /simulations/the-dig/): the rules the page has to keep, checked on the page
// itself so a later edit can't quietly break them.
//   - deal(): the matching answer's letter never repeats back to back, no letter is used more
//     than twice, and no three Cases in a row step A-B-C or C-B-A (also for Grades 3 to 5, which
//     plays the first five Cases).
//   - Telemetry: exactly the storyboard's section 7 events, and dig_check_done carries the first
//     answer to Case 1.
//   - No typed text anywhere (the vote tally is number boxes, counts only).
//   - William's copy decisions on the wrap screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const PAGE = fs.readFileSync(new URL('../public/simulations/the-dig/index.html', import.meta.url), 'utf8');

const fnSource = (name) => {
    const at = PAGE.indexOf(`function ${name}(`);
    assert.ok(at > -1, `the page defines ${name}()`);
    // Walk to the matching closing brace of the function body.
    let depth = 0, i = PAGE.indexOf('{', at);
    for (; i < PAGE.length; i++) {
        if (PAGE[i] === '{') depth++;
        else if (PAGE[i] === '}' && --depth === 0) break;
    }
    return PAGE.slice(at, i + 1);
};

// Each Case's option count, read from its opts:[...] line.
const optCounts = [...PAGE.matchAll(/^ opts:\[(.*)\],$/gm)].map((m) => (m[1].match(/\['[a-z]+',/g) || []).length);

test('the page has six Cases, the last (The cut) with three options', () => {
    assert.equal(optCounts.length, 6);
    assert.deepEqual(optCounts, [4, 4, 4, 4, 4, 3]);
});

test('deal(): no repeat, no letter more than twice, no A-B-C or C-B-A run, in 5,000 deals', () => {
    const CASES = optCounts.map((n, k) => ({ id: `c${k}`, opts: Array.from({ length: n }, (_, j) => [`o${j}`, 'x', j === 0 ? 1 : undefined]) }));
    const make = new Function('CASES', 'S', `${fnSource('shuffle')}\n${fnSource('deal')}\nreturn deal;`);
    for (let run = 0; run < 5000; run++) {
        const S = { order: {} };
        make(CASES, S)();
        const pos = CASES.map((c) => S.order[c.id].findIndex((o) => o[2]));
        CASES.forEach((c, k) => assert.equal(S.order[c.id].length, c.opts.length, 'every option is dealt once'));
        for (const n of [6, 5]) { // Grades 6 to 8 and Mixed play all six; Grades 3 to 5 the first five
            const p = pos.slice(0, n), seen = {};
            p.forEach((x, k) => {
                seen[x] = (seen[x] || 0) + 1;
                assert.ok(seen[x] <= 2, `letter ${'ABCD'[x]} used more than twice: ${p}`);
                if (k) assert.notEqual(x, p[k - 1], `same letter back to back: ${p}`);
                if (k > 1) {
                    const a = p[k - 1] - p[k - 2], b = x - p[k - 1];
                    assert.ok(!(a === b && Math.abs(a) === 1), `a three-step run: ${p}`);
                }
            });
        }
    }
});

test('telemetry: exactly the storyboard events, on stream dig, version 1.0', () => {
    const logged = new Set([...PAGE.matchAll(/\blog\('([a-z_]+)'/g)].map((m) => `dig_${m[1]}`));
    assert.deepEqual([...logged].sort(), ['dig_check_done', 'dig_deep_open', 'dig_finish', 'dig_intro_end', 'dig_predict',
        'dig_present', 'dig_skip_challenge', 'dig_start', 'dig_time_step'].sort());
    assert.match(PAGE, /Telemetry\.init\(\{ module:'the-dig', gameName:'The Dig', stepsTotal:7, stream:'dig' \}\)/);
    assert.match(PAGE, /var VERSION='1\.0';/);
    assert.match(fnSource('report'), /case1_first:S\.picks\.meet/, 'dig_check_done carries the first answer to Case 1');
    assert.doesNotMatch(PAGE, /console\.log/, 'no console telemetry left from the mockup');
});

test('no typed text: only radios, the time slider and the vote count boxes take input', () => {
    assert.doesNotMatch(PAGE, /<textarea|contenteditable/i);
    const types = new Set([...PAGE.matchAll(/<input[^>]*type="([a-z]+)"/g)].map((m) => m[1]));
    assert.deepEqual([...types].sort(), ['number', 'radio', 'range']);
});

test('ported, not previewed: no preview-only pieces left', () => {
    assert.doesNotMatch(PAGE, /data:image|fonts\.googleapis|navmock|sim mockup/);
    assert.match(PAGE, /<!-- BEGIN GENERATED NAV -->/);
    for (const href of ['/assets/css/design-tokens.css', '/assets/css/fonts.css', '/js/reduced-motion.js',
        '/assets/jodi/jodi-happy.svg', '/assets/jodi/jodi-encouraging.svg', '/assets/jodi/jodi-proud.svg', '/assets/brand/allgood-lightbulb.svg']) {
        assert.ok(PAGE.includes(href), `uses ${href}`);
    }
});

test("William's wrap-screen copy (AA-63)", () => {
    assert.ok(PAGE.includes('Level up: three levels for your class'));
    assert.ok(PAGE.includes('<b>Extension question:</b>'));
    assert.ok(PAGE.includes('The free teacher guide has all three sheets.'));
    assert.ok(PAGE.includes('A real log at Petrified Forest National Park, Arizona. Photo: William Allgood.'));
    assert.doesNotMatch(PAGE, /Family (question|Unit)|one sheet for each learner|Mockup note/);
    assert.doesNotMatch(PAGE, /\b(wrong|incorrect)\b/i, 'no "wrong" anywhere: the rock says, it never grades');
});
