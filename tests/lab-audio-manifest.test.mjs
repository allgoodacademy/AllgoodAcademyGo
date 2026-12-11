// AA-98: every clip in a Digital Decisions Lab's audio manifest must survive that page's
// manifest filter (the .filter() in audio.load()), i.e. the page knows a line for it.
// A clip the filter drops never plays and its Hear button never shows. This is the check
// that would have caught the SI v3 bug (#190), where the filter was `JODI_LINES[k]` only
// and silently dropped all 16 computed c7.debrief.* clips.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const LAB_DIR = new URL('../public/jsh/digital-decisions-lab/', import.meta.url);
const AUDIO_DIR = new URL('../public/assets/audio/', import.meta.url);

// Every Lab page that ships an audio manifest. New Labs with audio join automatically.
const labs = fs.readdirSync(LAB_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(new URL(`${d.name}/manifest.json`, AUDIO_DIR)))
  .map((d) => d.name);

// The page's line table and any helpers after it (e.g. SI's lineText and its debrief
// tables), up to the ICONS block. Data and pure functions only, no DOM.
function linesContext(src, lab) {
  const start = src.indexOf('    const JODI_LINES = {');
  const end = src.indexOf('\n    // ── ICONS', start);
  assert.ok(start > 0 && end > start, `${lab}: found the Jodi lines block`);
  const ctx = vm.createContext({});
  vm.runInContext(src.slice(start, end).replace(/^    const /gm, '    var '), ctx);
  return ctx;
}

// The manifest filter's predicate, exactly as the page has it.
function filterPredicate(src, lab) {
  const all = [...src.matchAll(/Object\.entries\(m\)\.filter\(\(\[k, v\]\) => (.*)\)\)\s*\n\s*: \{\}/g)];
  assert.equal(all.length, 1, `${lab}: exactly one manifest filter in load()`);
  return all[0][1];
}

const survivors = (ctx, predicate, manifest) => {
  const keep = vm.runInContext(`(([k, v]) => Boolean(${predicate}))`, ctx);
  return Object.entries(manifest).filter(keep).map(([k]) => k);
};

test('Labs with audio are found', () => {
  assert.deepEqual([...labs].sort(), ['digital-citizenship', 'privacy-security', 'social-intelligence']);
});

for (const lab of labs) {
  test(`${lab}: every manifest clip survives the page's manifest filter`, () => {
    const src = fs.readFileSync(new URL(`${lab}/index.html`, LAB_DIR), 'utf8');
    const manifest = JSON.parse(fs.readFileSync(new URL(`${lab}/manifest.json`, AUDIO_DIR), 'utf8'));
    const ids = Object.keys(manifest);
    assert.ok(ids.length > 0, 'manifest has clips');
    const kept = survivors(linesContext(src, lab), filterPredicate(src, lab), manifest);
    assert.deepEqual(ids.filter((id) => !kept.includes(id)), [], 'clips the page would drop');
  });
}

test('social-intelligence: the computed c7.debrief.* clips are in the manifest and pass', () => {
  const src = fs.readFileSync(new URL('social-intelligence/index.html', LAB_DIR), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(new URL('social-intelligence/manifest.json', AUDIO_DIR), 'utf8'));
  const ctx = linesContext(src, 'social-intelligence');
  const debrief = Object.keys(manifest).filter((id) => id.startsWith('c7.debrief.'));
  assert.equal(debrief.length, 16, 'one clip per Case 7 callback combination');
  const kept = survivors(ctx, filterPredicate(src, 'social-intelligence'), manifest);
  for (const id of debrief) assert.ok(kept.includes(id), `${id} survives`);
  // Guard on the guard: SI v3's original filter (JODI_LINES[k] only) drops every one of them.
  const old = survivors(ctx, "typeof v === 'string' && v && JODI_LINES[k]", manifest);
  assert.deepEqual(debrief.filter((id) => old.includes(id)), [], 'the #190 filter would have dropped them');
});
