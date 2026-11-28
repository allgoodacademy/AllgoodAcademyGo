// scripts/ci/deploy-verdict.js: which failed function deploys the workflow may carry on from.
// The logs below are the CLI's real output from Deploy functions runs 12 and 16 (2026-11-28).
// Run: node --test tests/deploy-verdict.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { verdict } = createRequire(import.meta.url)('../scripts/ci/deploy-verdict.js');

const ts = (lines) => lines.map((l) => `2026-11-28T22:07:51.0708261Z ${l}`).join('\n');
const COMMON = [
  'Some common causes of this:', '',
  '- You may not have the roles/functions.admin IAM role. Note that roles/functions.developer does not allow you to change IAM policies.', '',
  '- An organization policy that restricts Network Access on your project.',
  '\u001b[1mFunction URL\u001b[22m (stripeWebhook(us-central1)): https://stripewebhook-522epqsq4q-uc.a.run.app',
  '\u001b[36m\u001b[1mi \u001b[22m\u001b[39m \u001b[1m\u001b[36mfunctions: \u001b[39m\u001b[22mcleaning up build files...',
  '\u001b[33m\u001b[1m⚠  functions:\u001b[22m\u001b[39m Unhandled error cleaning up build images. This could result in a small monthly bill if not corrected.', '',
];
// Run 16: ONE function, so the CLI prints no "- Error" lines, only its generic closing line.
const ONE = ts([
  '\u001b[32m\u001b[1m✔ \u001b[22m\u001b[39m \u001b[1m\u001b[32mfunctions[insiderRollup(us-central1)]\u001b[39m\u001b[22m Successful update operation.', '',
  'Functions deploy had errors with the following functions:', '\tadminPullChannels(us-central1)', '',
  'Unable to set the invoker for the IAM policy on the following functions:', '\tadminPullChannels(us-central1)', '',
  ...COMMON, '\u001b[1m\u001b[31mError:\u001b[39m\u001b[22m There was an error deploying functions',
]);
// Run 12: SEVERAL functions, each with its own "- Error Failed to set invoker function" line.
const MANY = ts([
  'Functions deploy had errors with the following functions:', '\tadminCreateUser(us-central1)', '\tadminDeleteUsers(us-central1)', '\tstripeWebhook(us-central1)', '',
  'Unable to set the invoker for the IAM policy on the following functions:', '\tadminCreateUser(us-central1)', '\tadminDeleteUsers(us-central1)', '\tstripeWebhook(us-central1)', '',
  ...COMMON, '\u001b[1m\u001b[31mError:\u001b[39m\u001b[22m \u001b[4mThere was an error deploying functions\u001b[24m:',
  '- \u001b[1mError\u001b[22m Failed to set invoker function adminDeleteUsers in region us-central1',
  '- \u001b[1mError\u001b[22m Failed to set invoker function adminCreateUser in region us-central1',
  '- \u001b[1mError\u001b[22m Failed to set invoker function stripeWebhook in region us-central1',
]);

test('one function that only failed on the invoker is the expected failure (run 16)', () => {
  const v = verdict(ONE);
  assert.equal(v.expected, true, v.reason);
  assert.deepEqual(v.failed, ['adminPullChannels(us-central1)']);
});

test('several functions that only failed on the invoker are the expected failure (run 12)', () => {
  assert.equal(verdict(MANY).expected, true);
});

test('the other wording, "Failed to set the IAM Policy on the Service", is the same failure', () => {
  const log = ONE.replace('Error:\u001b[39m\u001b[22m There was an error deploying functions', 'Error:\u001b[39m\u001b[22m There was an error deploying functions\n- Error Failed to set the IAM Policy on the Service projects/allgood-academy/locations/us-central1/services/adminpullchannels');
  assert.equal(verdict(log).expected, true);
});

test('a function that failed for any other reason is a real failure', () => {
  const build = ts([
    'Functions deploy had errors with the following functions:', '\tadminPullChannels(us-central1)', '\tinsiderRollup(us-central1)', '',
    'Unable to set the invoker for the IAM policy on the following functions:', '\tadminPullChannels(us-central1)', '',
    'Error: There was an error deploying functions:', '- Error Failed to set invoker function adminPullChannels in region us-central1', '- Error Failed to update function insiderRollup in region us-central1',
  ]);
  const v = verdict(build);
  assert.equal(v.expected, false);
  assert.match(v.reason, /insiderRollup/);
});

test('a failure with no invoker list, an extra error line, or no summary at all is a real failure', () => {
  assert.equal(verdict(ts(['Functions deploy had errors with the following functions:', '\tinsiderRollup(us-central1)', '', 'Error: There was an error deploying functions'])).expected, false);
  assert.equal(verdict(ONE + '\n2026-11-28T22:07:52Z Error: HTTP Error: 403, Permission denied on resource project allgood-academy').expected, false);
  assert.equal(verdict(ts(['Error: Failed to load function definition from source: SyntaxError'])).expected, false);
  assert.equal(verdict('').expected, false);
});
