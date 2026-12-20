// The [retired] invariant (AA-79): continuity_bank, topic_selections and comms_receipts.readAt
// had no reader and were stopped. No page under public/ may call recordContinuityEntry or
// recordTopicSelection, and recordCommsReceipt may not write readAt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUTH = path.join('public', 'js', 'auth-core.js');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (p !== path.join(root, 'public', 'demo')) walk(p, out); }   // AA-133: generated copy of public/
    else if (/\.(html|js|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

test('no page under public/ calls a retired writer', () => {
  const callers = walk(path.join(root, 'public'))
    .filter((f) => path.relative(root, f) !== AUTH)
    .filter((f) => /\brecord(ContinuityEntry|TopicSelection)\s*\(/.test(fs.readFileSync(f, 'utf8')))
    .map((f) => path.relative(root, f));
  assert.deepEqual(callers, []);
});

test('the retired writers are kept in auth-core.js, marked not called', () => {
  const src = fs.readFileSync(path.join(root, AUTH), 'utf8');
  for (const fn of ['recordContinuityEntry', 'recordTopicSelection']) {
    assert.match(src, new RegExp(`async function ${fn}\\(`), `${fn} is kept`);
  }
  assert.equal((src.match(/NOT CALLED\. Retired 2026-12-09 \(AA-79\)/g) || []).length, 2);
});

test('recordCommsReceipt no longer writes readAt', () => {
  const src = fs.readFileSync(path.join(root, AUTH), 'utf8');
  const start = src.indexOf('async function recordCommsReceipt');
  const body = src.slice(start, src.indexOf('\n}', start));
  assert.ok(start > -1 && body.includes('sentAt'), 'found recordCommsReceipt');
  assert.doesNotMatch(body, /readAt/);
});

test('calling a retired writer, or writing readAt again, fails check:invariants', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'retired-'));
  try {
    for (const d of ['scripts', 'public', 'docs', 'nav', 'functions', '.github', 'tests']) {
      if (fs.existsSync(path.join(root, d))) fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true, filter: (s) => !s.includes('node_modules') && !/\.(mp3|png|jpe?g|webp|woff2?)$/i.test(s) });
    }
    const run = () => spawnSync(process.execPath, [path.join(tmp, 'scripts', 'check-invariants.js')], { cwd: tmp, encoding: 'utf8' });
    const before = run();
    assert.equal(before.status, 0, before.stderr);

    fs.appendFileSync(path.join(tmp, 'public', 'js', 'message-hq.js'), "\nwindow.AuthCore.recordTopicSelection({ category: 'x' });\n");
    const lab = path.join(tmp, 'public', 'jsh', 'digital-decisions-lab', 'privacy-security', 'index.html');
    fs.writeFileSync(lab, fs.readFileSync(lab, 'utf8').replace('</body>', "<script>window.AuthCore.recordContinuityEntry('privacy-security', 'k', 1);</script>\n</body>"));
    const auth = path.join(tmp, AUTH);
    fs.writeFileSync(auth, fs.readFileSync(auth, 'utf8').replace(/(\n\s*sentAt: serverTimestamp\(\),)/, '$1\n            readAt: null,'));

    const after = run();
    assert.equal(after.status, 1);
    assert.match(after.stderr, /\[retired\]/);
    assert.match(after.stderr, /public\/js\/message-hq\.js: calls recordTopicSelection/);
    assert.match(after.stderr, /privacy-security\/index\.html: calls recordContinuityEntry/);
    assert.match(after.stderr, /recordCommsReceipt writes readAt again/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
