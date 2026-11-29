// A Playbook publish that Firestore refuses must turn the CI job red (AA-33 follow-up).
// Runs scripts/ci/publish-playbook.sh, the exact command the publish_playbook job runs, with
// the Firestore write forced to fail as it did on 2026-11-29 (7 PERMISSION_DENIED).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const preload = fileURLToPath(new URL('./fixtures/firestore-permission-denied.cjs', import.meta.url));
const env = { ...process.env, NODE_OPTIONS: `--require ${preload}`, GITHUB_STEP_SUMMARY: '/dev/null' };
delete env.FIRESTORE_EMULATOR_HOST;

test('publish-playbook.sh exits non-zero when Firestore refuses the write', () => {
    const r = spawnSync('bash', ['scripts/ci/publish-playbook.sh'], { cwd: root, env, encoding: 'utf8' });
    assert.match(r.stdout + r.stderr, /PERMISSION_DENIED/, 'the refusal reaches the log');
    assert.notEqual(r.status, 0, 'a refused publish must fail the step (red), not pass it');
});

test('without pipefail the same refusal would have passed (the bug this guards against)', () => {
    const r = spawnSync('bash', ['-e', '-c', 'node scripts/build-playbook.js --publish 2>&1 | tee /dev/null'], { cwd: root, env, encoding: 'utf8' });
    assert.match(r.stdout, /PERMISSION_DENIED/);
    assert.equal(r.status, 0, 'GitHub\'s default bash -e reports tee\'s exit code');
});
