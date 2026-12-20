// The [dictionary] invariant (AA-70): every telemetry event a page emits has a row in
// docs/data-dictionary.md. Exercises scripts/lib/event-names.js on a fixture page, then runs
// the real check-invariants.js against a page with a made-up event.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { extractEvents, undocumented, documentedEvents } = require('../scripts/lib/event-names.js');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const fx = (f) => fs.readFileSync(path.join(here, 'fixtures', 'data-dictionary', f), 'utf8');

test('finds literal events, through wrappers, prefixes and ternaries; ignores comments', () => {
  const { events, prefixes } = extractEvents(fx('page.html'));
  assert.deepEqual(events, [
    'direct_literal', 'double_quoted', 'pick_a', 'pick_b', 'pre_prefixed', 'sim_wrapper', 'story_wrapper',
  ]);
  assert.deepEqual(prefixes, ['pre_']);
  for (const not of ['commented_out', 'block_commented_out', 'not_an_event']) assert.ok(!events.includes(not), not);
});

test('reports exactly the events the dictionary lacks; a prefix family covers its members', () => {
  const missing = undocumented([{ file: 'public/x/index.html', src: fx('page.html') }], fx('dictionary.md'));
  assert.deepEqual(missing, [
    { file: 'public/x/index.html', event: 'pick_b' },
    { file: 'public/x/index.html', event: 'sim_wrapper' },
  ]);
});

test('every event in public/ today has a row in docs/data-dictionary.md', () => {
  const md = fs.readFileSync(path.join(root, 'docs', 'data-dictionary.md'), 'utf8');
  const doc = documentedEvents(md);
  assert.ok(doc.names.has('module_open') && doc.names.has('module_complete'), 'core events documented');
  const out = execFileSync(process.execPath, [path.join(root, 'scripts', 'check-invariants.js')], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  assert.match(out, /all invariants hold/);
});

test('adding Telemetry.track(\'foo\') to a page fails check:invariants, naming the file, event and doc', () => {
  // Run the real script on a scratch copy of the repo's checked inputs, so the working tree is untouched.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-'));
  try {
    for (const d of ['scripts', 'public', 'docs', 'nav', 'functions', '.github', 'tests']) {
      if (fs.existsSync(path.join(root, d))) fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true, filter: (s) => !s.includes('node_modules') && !/\.(mp3|png|jpe?g|webp|woff2?)$/i.test(s) });
    }
    const page = path.join(tmp, 'public', 'help', 'help.js');
    const run = () => spawnSync(process.execPath, [path.join(tmp, 'scripts', 'check-invariants.js')], { cwd: tmp, encoding: 'utf8' });
    const before = run();
    assert.equal(before.status, 0, before.stderr);
    fs.appendFileSync(page, "\nwindow.Telemetry.track('foo', {});\n");
    const after = run();
    assert.equal(after.status, 1);
    assert.match(after.stderr, /\[dictionary\]/);
    assert.match(after.stderr, /public\/help\/help\.js: emits the event "foo", which has no row in docs\/data-dictionary\.md/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
