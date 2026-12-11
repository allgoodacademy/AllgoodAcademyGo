// Social Intelligence v2 (AA-37): keeps the page's choices, commits and Jodi line ids in step.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const PAGE = new URL('../public/jsh/digital-decisions-lab/social-intelligence/index.html', import.meta.url);
const src = fs.readFileSync(PAGE, 'utf8');
const { lines } = require('../scripts/list-si-audio-lines.js');
const { MODULE_DATA } = await import('../public/mission-control/module-data.js');

const literal = (name) => {
  const m = src.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n    \\]|\\{\\n[\\s\\S]*?\\n    \\});`));
  assert.ok(m, `const ${name} found`);
  return JSON.parse(JSON.stringify(vm.runInNewContext(`(${m[1]})`)));
};
const CASE_CHOICES = literal('CASE_CHOICES');
const COMMIT = literal('COMMIT');
const ALL = JSON.parse(JSON.stringify(lines()));

// data-v values offered on screen, per question
const offered = {};
for (const m of src.matchAll(/data-q="(c\d+b?)"[\s\S]*?(?=data-q="|<div id="c\d+b?-out")/g)) {
  offered[m[1]] = [...m[0].matchAll(/data-v="([a-z]+)"/g)].map((x) => x[1]);
}

test('every on-screen choice has a commit, and every commit points at real choice text', () => {
  const caseOf = { c1: 0, c2: 1, c3: 2, c4b: 3, c5: 4, c6: 5 };
  for (const [q, map] of Object.entries(COMMIT)) {
    assert.deepEqual(Object.keys(map).sort(), [...offered[q]].sort(), `${q}: commits cover exactly the buttons`);
    const choices = CASE_CHOICES[caseOf[q]];
    assert.equal(choices.length, Object.keys(map).length, `${q}: one choice text per option`);
    const idx = Object.values(map).map(([i]) => i).sort();
    assert.deepEqual(idx, choices.map((_, i) => i), `${q}: choice indexes are 0..n-1`);
    for (const [, score] of Object.values(map)) assert.ok(score === null || [0, 1, 3].includes(score), `${q}: score on the 0-3 scale`);
    const best = Object.values(map).filter(([, s]) => s === 3).length;
    assert.ok(q === 'c1' ? best === 0 : best === 1, `${q}: ${q === 'c1' ? 'ungraded' : 'exactly one best option'}`);
  }
  assert.equal(CASE_CHOICES[6], null, 'Case 7 commits nothing');
  assert.equal(CASE_CHOICES[1][COMMIT.c2.dm[0]], 'Message privately');
});

test('Mission Control data is generated from these arrays', () => {
  const si = MODULE_DATA['social-intelligence'];
  assert.deepEqual(si.steps.map((s) => s.choices && s.choices.map((c) => c.text)), CASE_CHOICES);
});

test('every Jodi line the page can show has a stable id and text', () => {
  const used = new Set([...src.matchAll(/data-jodi="([a-z0-9.]+)"/g)].map((m) => m[1]));
  for (const m of src.matchAll(/say\([^,]+, '([a-z0-9.]+)'/g)) used.add(m[1]);
  for (const q of ['c1', 'c2', 'c3', 'c5']) for (const v of offered[q]) used.add(`${q}.${v}`);
  for (const id of used) assert.ok(typeof ALL[id] === 'string' && ALL[id].length > 10, `${id} has text`);
  assert.equal(Object.keys(ALL).filter((id) => id.startsWith('c7.debrief.')).length, 16, 'each Case 7 callback combination has its own id');
  assert.match(ALL['c7.debrief.yep.dm'], /taken credit for your work before.*private message/);
});

test('no runtime call to ElevenLabs; audio comes from the self-hosted manifest', () => {
  assert.doesNotMatch(src, /elevenlabs\.io/i);
  assert.match(src, /'\/assets\/audio\/social-intelligence\/manifest\.json'/);
  assert.equal((src.match(/<audio id=/g) || []).length, 1, 'one <audio> element');
});

// AA-37 hotfix: restartModule() rebuilds everything inside <main id="lab">, so a listener
// attached straight to an element in it is lost after Restart ("Send my rating" went dead).
// Those clicks and keys must be handled on the document instead.
test('no element inside #lab gets a listener of its own (Restart would drop it)', () => {
  const lab = src.slice(src.indexOf('<main id="lab">'), src.indexOf('</main>'));
  const ids = [...lab.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.includes('c7-jodi') && ids.length > 20, 'found the ids inside #lab');
  for (const id of ids) {
    const esc = id.replace(/[-]/g, '\\-');
    const direct = new RegExp(`(\\$\\('#${esc}'\\)|getElementById\\('${esc}'\\))\\s*\\.(addEventListener|on[a-z]+\\s*=)`);
    assert.doesNotMatch(src, direct, `#${id} is inside #lab: handle its events on the document`);
  }
  // The rating box is the shared end screen (RT2): rendered into #lab before Restart keeps its
  // copy, with its clicks and keys on the document.
  assert.match(lab, /data-lab-end>/, 'Case 7 mounts the shared end screen');
  const end = fs.readFileSync(new URL('../public/jsh/shared/lab-end.js', import.meta.url), 'utf8');
  assert.match(end, /id="case7-submit-btn" hidden>Send comment</, 'Send comment starts hidden until a star is picked (RT3)');
  assert.match(end, /document\.addEventListener\('click', onClick\)/);
  assert.doesNotMatch(end, /getElementById\('[^']+'\)\s*\.(addEventListener|on[a-z]+\s*=)/, 'no listener on an element');
});

// AA-37 audio: Jodi v1.0 clips, cut from William's three recorded FLACs. Every line id has a
// clip, except a line listed here as pending a re-record (the page shows no Hear button for
// it, and Listen skips it). Names are <id-with-dashes>-<first 8 of sha256>.mp3, so a changed
// clip always gets a new name (mp3s are cached for a year).
const PENDING_AUDIO = {
  // none: c6.wait was re-rendered on its own (2026-11-29), trimmed and loudness-matched.
};
test('the audio manifest covers every Jodi line with a real, correctly named clip', async () => {
  const { createHash } = await import('node:crypto');
  const dir = new URL('../public/assets/audio/social-intelligence/', import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8'));
  const want = Object.keys(ALL).filter((id) => !PENDING_AUDIO[id]).sort();
  assert.deepEqual(Object.keys(manifest).sort(), want, 'one clip per line id, pending ones excepted');
  const files = new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.mp3')));
  for (const [id, p] of Object.entries(manifest)) {
    const m = p.match(/^\/assets\/audio\/social-intelligence\/([a-z0-9-]+)-([0-9a-f]{8})\.mp3$/);
    assert.ok(m, `${id}: ${p} is a self-hosted, hashed mp3 path`);
    assert.equal(m[1], id.replace(/\./g, '-'), `${id}: file name matches its id`);
    const bytes = fs.readFileSync(new URL(`${m[1]}-${m[2]}.mp3`, dir));
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 8), m[2], `${id}: hash in the name matches the file`);
    files.delete(`${m[1]}-${m[2]}.mp3`);
  }
  assert.deepEqual([...files], [], 'no mp3 in the folder that the manifest does not use');
});

// AA-39: the Listen/Read card on every fresh start (real page in Chromium; see the fixture).
import { startCardTests } from './fixtures/start-card-browser.mjs';
startCardTests({ lab: 'social-intelligence', midLab: (c1) => ({ v: 2, highestUnlocked: 1, answers: { c1 } }) });
