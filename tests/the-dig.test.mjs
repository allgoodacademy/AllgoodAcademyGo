// The Dig (AA-63, /simulations/the-dig/): the rules the page has to keep, checked on the page
// itself so a later edit can't quietly break them.
//   - deal(): the matching answer's letter never repeats back to back, no letter is used more
//     than twice, and no three Cases in a row step A-B-C or C-B-A (also for Grades 3 to 5, which
//     plays the first five Cases).
//   - Telemetry: exactly the storyboard's section 7 events, the shared prediction / reveal / mode
//     shapes, and dig_check_done carries the first answer to Case 1.
//   - The page's own CSS never styles the generated nav's classes (a bare .wrap once squeezed
//     the nav pill to 366px at 1366 wide).
//   - No typed text anywhere (the vote tally is number boxes, counts only).
//   - William's copy decisions on the wrap screen.
//   - Jodi's voice (AA-83): every line in scripts/dig-jodi-lines.json is on the page word for word,
//     has a hashed clip, was rendered from its current text, and plays for the right groups.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';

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
    assert.deepEqual([...logged].sort(), ['dig_check_done', 'dig_deep_open', 'dig_finish', 'dig_intro_end',
        'dig_prediction', 'dig_reveal', 'dig_skip_challenge', 'dig_start', 'dig_time_step'].sort());
    // The shared names carry the shared meta shapes Insider and functions/rollups.js read.
    assert.match(PAGE, /log\('prediction',pm\)/);
    assert.match(PAGE, /pm=\{step:st,choiceId:v,mode:PRESENT\?'class':'solo',case:c\.id,pick:v,match:ok,pos:/);
    assert.match(PAGE, /log\('reveal',\{step:st,prediction:v,matched:ok,case:c\.id\}\)/);
    // Present mode is the one shared, unprefixed event (AA-60 VS3); it replaced dig_mode.
    assert.match(PAGE, /send\('track','present_mode',\{on:on\}\)/);
    assert.doesNotMatch(PAGE, /log\('mode'/);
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
    assert.ok(PAGE.includes('The <a href="https://www.teacherspayteachers.com/Product/The-Dig-Rock-Layers-and-Fossils-Simulation-Lesson-Free-Earth-Science-5-8-18705976" target="_blank" rel="noopener">free teacher guide</a> has all three sheets, answer keys and a three-week check.'));
    assert.ok(PAGE.includes('A real log at Petrified Forest National Park, Arizona. Photo: William Allgood.'));
    assert.doesNotMatch(PAGE, /Family (question|Unit)|one sheet for each learner|Mockup note/);
    // The one exception is William's own line under a finished warm-up wall (AA-221), which says nothing is graded.
    assert.doesNotMatch(PAGE.replace('No right or wrong shown yet.', ''), /\b(wrong|incorrect)\b/i, 'no "wrong" anywhere: the rock says, it never grades');
});

// The warm-up wall (AA-221): every warm-up state with Red Mesa right and not yet prints William's exact words.
test('before and after: 5 warm-up states x Red Mesa right and not yet', () => {
    const said = pageValue('WARM'), raw = new Function(`${fnSource('warmLines')}\nreturn warmLines;`)();
    const lines = (w, mesa) => { const l = raw(w, mesa); return { ...l, jodi: said[l.jodi] }; };   // the id's words, as the box shows them
    const AT = 'At the start, on the warm-up wall: ';
    const TOP = `${AT}you started at the top. Most people read a wall like a page, top to bottom.`, THICK = `${AT}you picked the thickest layer as the oldest. Thick doesn't mean old.`;
    const SWITCH = "That's the switch scientists make. Rock reads from the bottom up, and now you read it that way too.";
    const states = [
        [['gray', 'green', 'tan'], `${AT}you read it bottom up, oldest first.`, "Bottom up, both times. That's how a geologist reads a cliff."],
        [['tan', 'green', 'gray'], TOP, SWITCH], [['tan', 'gray', 'green'], TOP, SWITCH],
        [['green', 'gray', 'tan'], THICK, SWITCH], [['green', 'tan', 'gray'], THICK, SWITCH],
        [['gray', 'tan', 'green'], `${AT}you started at the bottom, then mixed up the middle.`, 'You started at the bottom both times, and now the middle is in order too.'],
        [null, "You didn't get to the warm-up today.", "You started at the bottom. That's how a geologist reads a cliff."],
    ];
    for (const [w, start, jodi] of states) {
        assert.deepEqual(lines(w, true), { start, mesa: 'On Red Mesa: you started at the bottom and got all four in order.', jodi });
        assert.deepEqual(lines(w, false), { start, mesa: 'On Red Mesa: not yet. Try it again, starting at the bottom.', jodi: 'Flip it in your head: the bottom was there first. Give Red Mesa one more read.' });
    }
    // It never leaves her own place: not in an event, a session summary or anything the live kit is handed.
    for (const m of PAGE.matchAll(/^.*\b(?:log|send)\(.*$/gm)) assert.doesNotMatch(m[0], /S\.warm|W\.order/, 'no event carries the warm-up');
});
test('the warm-up in a saved place: read back only when it is the three layers', () => {
    const read = new Function(`var SPOT_V='1';${fnSource('readWarm')}\nreturn readWarm;`)();
    const at = (state, v = '1') => ({ v, state: JSON.stringify(state) });
    assert.deepEqual(read(at({ level: 'mixed', picks: {}, sat: 0, warm: ['tan', 'gray', 'green'] })), ['tan', 'gray', 'green']);
    for (const bad of [null, {}, at({ level: 'mixed', picks: { meet: 'no' }, sat: 0 }), at({ warm: ['tan'] }), at({ warm: ['tan', 'tan', 'gray'] }), at({ warm: 'tan' }), at({ warm: ['gray', 'green', 'tan'] }, '0'), { v: '1', state: '{oops' }]) assert.equal(read(bad), null);
});
test('the debrief: Case 1\'s own counts, one box or two, or none', () => {
    const at = PAGE.indexOf('debrief:function(counts){'), end = PAGE.indexOf('  say:function(t)', at);
    const { debrief } = new Function('JODI', 'DEBRIEF_SEND', 'hearBtn', `return {${PAGE.slice(at, end).trim().replace(/,$/, '')}};`)({ happy: 'x' }, pageValue('DEBRIEF_SEND'), () => '');
    const boxes = (c) => [...debrief(c).matchAll(/<div class="dbv">(.*?)<\/div><\/div>/g)].map((m) => strip(m[1].replace(/<\/div>/g, ' | ')));
    assert.deepEqual(boxes({ meet: { r1: { same: 3, no: 1, cliff: 1, cant: 0 }, r2: { same: 1, no: 5 } } }), ['First vote1 of 5 read the rock right | After talking5 of 6 read the rock right']);
    assert.deepEqual(boxes({ meet: { r1: { no: 9, same: 1 }, hands: [1] } }), ['9 of 10 read the rock right']);
    for (const none of [{}, { first: { r1: { bottom: 4 } } }, { meet: { r1: {} } }]) assert.doesNotMatch(debrief(none), /dbv|read the rock right/);
});

test('the page\'s own CSS leaves the generated nav alone', () => {
    const begin = PAGE.indexOf('<!-- BEGIN GENERATED NAV -->'), end = PAGE.indexOf('<!-- END GENERATED NAV -->');
    assert.ok(begin > -1 && end > begin, 'the generated nav block is there');
    const outside = PAGE.slice(0, begin) + PAGE.slice(end);
    const css = [...outside.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    // Every class the nav's own CSS styles: .wrap, .nav, .nav-shell, .bars and the rest.
    const navCss = [...PAGE.slice(begin, end).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
    const navClasses = new Set([...navCss.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
    for (const c of ['wrap', 'nav', 'nav-shell']) assert.ok(navClasses.has(c), `the nav styles .${c}`);
    const selectors = css.split('}').map((r) => r.split('{')[0]).flatMap((x) => x.split(',')).map((x) => x.trim()).filter((x) => x && !x.startsWith('@'));
    assert.ok(selectors.length > 100, 'read the page\'s CSS');
    for (const sel of selectors) {
        // No .wrap, .nav or .nav-shell anywhere in the page's own CSS.
        const bad = sel.match(/\.(wrap|nav|nav-shell)(?![\w-])/);
        assert.ok(!bad, `the page's CSS uses the nav's class .${bad && bad[1]} (selector: ${sel}); rename the page's own class`);
        // And no rule that starts from any class the nav styles (.bars, .x, .open...), which would
        // reach into the nav. html.present / body.present is the nav's own Present-mode hook.
        const lead = sel.match(/^\.([a-zA-Z][\w-]*)/);
        assert.ok(!lead || !navClasses.has(lead[1]), `the page's CSS starts a rule from the nav's class .${lead && lead[1]} (selector: ${sel})`);
    }
});

// ── Jodi's voice (AA-83) ─────────────────────────────────────────────────────────────────────
// scripts/dig-jodi-lines.json is the source of the 32 lines. Every line's text must be on the
// page word for word (HTML tags stripped), every id must have a hashed clip in the manifest, and
// the groups that hear a Case setup on their own must match the lines file.
const LINES = JSON.parse(fs.readFileSync(new URL('../scripts/dig-jodi-lines.json', import.meta.url), 'utf8'));
const RECORD = JSON.parse(fs.readFileSync(new URL('../scripts/dig-jodi-rendered.json', import.meta.url), 'utf8'));
const AUDIO_DIR = new URL('../public/assets/audio/the-dig/', import.meta.url);
const strip = (h) => String(h).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// A var's value as the page defines it, evaluated with stubs for what it only refers to.
const varSource = (name) => {
    const at = PAGE.indexOf(`var ${name}=`);
    assert.ok(at > -1, `the page defines ${name}`);
    let depth = 0, i = at + `var ${name}=`.length, q = null;
    for (; i < PAGE.length; i++) {
        const ch = PAGE[i];
        if (q) { if (ch === '\\') i++; else if (ch === q) q = null; continue; }
        if (ch === "'" || ch === '"') q = ch;
        else if ('[{('.includes(ch)) depth++;
        else if (']})'.includes(ch)) depth--;
        else if ((ch === ';' || ch === ',') && depth === 0) break;
    }
    return PAGE.slice(at + `var ${name}=`.length, i);
};
const pageValue = (name) => new Function('PHOTO', 'src', 'rangeTable', '$', `return (${varSource(name)});`)('', () => '', () => '', () => null);

const SHOTS = pageValue('SHOTS'), CASES = pageValue('CASES'), MESA = pageValue('MESA');
const WRAP_HEAD = pageValue('WRAP_HEAD'), WRAP_SEND = pageValue('WRAP_SEND'), VOICE_GROUPS = pageValue('VOICE_GROUPS');
const onPage = {};
SHOTS.forEach((s) => { onPage[s.line] = s.cap; });
CASES.forEach((c, k) => {
    onPage[`c${k + 1}.setup`] = `${strip(c.setup)} ${strip(c.q)}`;
    onPage[`c${k + 1}.hit`] = strip(c.hit);
    onPage[`c${k + 1}.miss`] = strip(c.miss);
});
onPage['mesa.all'] = MESA.all; onPage['mesa.some'] = MESA.some;
for (const [k, text] of Object.entries(pageValue('WARM'))) onPage[`warm.${k}`] = text;
onPage['debrief.send'] = pageValue('DEBRIEF_SEND');
onPage['wrap.send'] = `${WRAP_HEAD} ${WRAP_SEND}`;

test('voice: the lines file is Jodi v1.0, 32 lines, each with a tag and groups', () => {
    assert.equal(LINES.voice_id, 'aB4U67FJfwoHDsRCcI1A');
    assert.equal(LINES.model_id, 'eleven_v4');
    assert.equal(LINES.lines.length, 32);
    for (const l of LINES.lines) {
        assert.match(l.tag, /^\[[a-z ]+\]$/, `${l.id}: a delivery tag`);
        assert.ok(l.groups.length && l.groups.every((g) => ['explorer', 'builder', 'mixed'].includes(g)), `${l.id}: groups`);
    }
});

test('voice: every line\'s text is on the page word for word', () => {
    assert.deepEqual(Object.keys(onPage).sort(), LINES.lines.map((l) => l.id).sort(), 'the page voices exactly the lines file\'s ids');
    for (const l of LINES.lines) assert.equal(onPage[l.id], l.text, `${l.id} on the page`);
    // The hook card keeps its question; the intro film's first caption is intro.1.
    assert.ok(PAGE.includes('<p>Could a T. rex have fought a Stegosaurus?</p>'));
    assert.equal(SHOTS[0].line, 'intro.1');
    // The page's own id list (what it accepts from the manifest) is the same 32.
    const ids = new Function('SHOTS', 'CASES', 'WARM', `${fnSource('voiceIds')}\nreturn voiceIds();`)(SHOTS, CASES, pageValue('WARM'));
    assert.deepEqual([...ids].sort(), LINES.lines.map((l) => l.id).sort());
});

test('voice: group rules (who hears a Case setup on their own in Listen mode)', () => {
    // The page's VOICE_GROUPS lists exactly the lines that are not for everyone, as the lines file says.
    for (const l of LINES.lines) {
        const all = ['explorer', 'builder', 'mixed'].every((g) => l.groups.includes(g));
        if (all) assert.equal(VOICE_GROUPS[l.id], undefined, `${l.id} plays for everyone`);
        else assert.deepEqual(VOICE_GROUPS[l.id], l.groups, `${l.id}: the page's groups match the lines file`);
    }
    // What each group hears, over the Cases it plays (Grades 3 to 5 plays the first five).
    const auto = (level) => CASES.map((c, k) => ({ c, id: `c${k + 1}.setup` }))
        .filter(({ c }) => level !== 'explorer' || !c.challenge)
        .filter(({ id }) => !VOICE_GROUPS[id] || VOICE_GROUPS[id].includes(level))
        .map(({ id }) => id);
    assert.deepEqual(auto('builder'), [], 'Grades 6 to 8 auto-plays no setup');
    assert.deepEqual(auto('explorer'), ['c1.setup', 'c2.setup', 'c3.setup', 'c4.setup', 'c5.setup'], 'Grades 3 to 5 auto-plays setups 1-5');
    assert.deepEqual(auto('mixed'), ['c1.setup', 'c2.setup', 'c3.setup', 'c4.setup', 'c5.setup', 'c6.setup'], 'Mixed ages auto-plays all six');
    // Jodi's takes, the intro, the dig report and the send-off are for everyone.
    for (const id of Object.keys(onPage).filter((x) => !/\.setup$/.test(x))) assert.equal(VOICE_GROUPS[id], undefined, id);
});

test('voice: every line has a clip, hashed names match their bytes, no stray mp3s', () => {
    const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', AUDIO_DIR), 'utf8'));
    assert.deepEqual(Object.keys(manifest).sort(), LINES.lines.map((l) => l.id).sort(), 'one clip per line id');
    const files = new Set(fs.readdirSync(AUDIO_DIR).filter((f) => f.endsWith('.mp3')));
    for (const [id, p] of Object.entries(manifest)) {
        const m = p.match(/^\/assets\/audio\/the-dig\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
        assert.ok(m, `${id}: ${p} is a self-hosted, hashed mp3 path`);
        assert.equal(m[1], id.replace(/\./g, '-'), `${id}: the file is named for its id`);
        const bytes = fs.readFileSync(new URL(`${m[1]}-${m[2]}.mp3`, AUDIO_DIR));
        assert.ok(bytes.length > 10000, `${id}: a real clip`);
        assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m[2], `${id}: hash in the name matches the file`);
        files.delete(`${m[1]}-${m[2]}.mp3`);
    }
    assert.deepEqual([...files], [], 'no mp3 in the folder that the manifest does not use');
});

test('voice: every clip was rendered from the line as it reads now', () => {
    // scripts/render-dig-audio.mjs records voice|model|tag|text for each clip: a line edited
    // without a re-render (npm run audio:the-dig) fails here.
    for (const l of LINES.lines) {
        const r = RECORD[l.id];
        assert.ok(r, `${l.id} was rendered`);
        const key = createHash('sha256').update(`${LINES.voice_id}|${r.model}|${l.tag || ''}|${l.text}`).digest('hex').slice(0, 12);
        assert.equal(r.key, key, `${l.id}: its clip is out of date; run npm run audio:the-dig`);
        assert.equal(r.model, LINES.model_id, `${l.id}: rendered with ${LINES.model_id}`);
    }
});

test('voice: the setting is aa_jodi_voice everywhere, and nothing calls ElevenLabs at runtime', () => {
    assert.match(PAGE, /VOICE_KEY='aa_jodi_voice'/);
    assert.match(PAGE, /MANIFEST_URL='\/assets\/audio\/the-dig\/manifest\.json'/);
    assert.doesNotMatch(PAGE, /ag_jodi_voice|api\.elevenlabs|xi-api-key/i);
    assert.match(PAGE, /send\('track','audio_mode',\{mode:V\.on\?'listen':'read'\}\)/, 'the shared audio_mode event, nothing new');
    assert.equal((PAGE.match(/<audio [a-z]/g) || []).length, 1, 'one <audio> element plays everything');
    const SC = fs.readFileSync(new URL('../public/dashboard/showcase.js', import.meta.url), 'utf8');
    assert.match(SC, /const VOICE_KEY = 'aa_jodi_voice';/);
    assert.match(SC, /seg\('voice', "Jodi's voice", /, 'the dashboard label covers Labs and The Dig');
    assert.match(SC, /localStorage\.removeItem\('ag_jodi_voice'\)/, 'the old key is copied over once, then removed');
    assert.equal((SC.match(/ag_jodi_voice/g) || []).length, 3, 'ag_jodi_voice only in the one-time copy');
    for (const lab of ['privacy-security', 'social-intelligence', 'digital-citizenship', 'professional-brand']) {
        const L = fs.readFileSync(new URL(`../public/jsh/digital-decisions-lab/${lab}/index.html`, import.meta.url), 'utf8');
        assert.match(L, /'aa_jodi_voice'/, `${lab} reads the same key`);
    }
});
