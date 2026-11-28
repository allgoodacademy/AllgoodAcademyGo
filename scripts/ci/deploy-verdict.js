#!/usr/bin/env node
// Decides whether a failed `firebase deploy --only functions` failed ONLY for the reason we
// expect and handle, so the workflow can carry on to the steps that fix it.
//
//   node scripts/ci/deploy-verdict.js <deploy.log>     exit 0 = expected, exit 1 = a real failure
//
// THE EXPECTED FAILURE. The first time the CLI creates a callable function it tries to grant
// allUsers the Cloud Run Invoker role, and the Workspace organisation policy refuses. The
// function itself is deployed; the next workflow step gives the browser access the supported
// way (scripts/ci/cloud-run-access.js). The CLI words this differently depending on how many
// functions failed, so this reads its SUMMARY, which is the same every time:
//
//     Functions deploy had errors with the following functions:
//             adminPullChannels(us-central1)
//
//     Unable to set the invoker for the IAM policy on the following functions:
//             adminPullChannels(us-central1)
//
// With several failures it also prints one "- Error Failed to set invoker function X …" line
// each; with exactly one it prints only "Error: There was an error deploying functions"
// (runs 15 and 16 on 2026-11-28, which an earlier check that looked for those lines rejected).
//
// EXPECTED means: at least one function failed, EVERY failed function is in the "Unable to
// set the invoker" list, and there is no other error line. Anything else is a real failure.
'use strict';
const fs = require('fs');

const strip = (text) => text.replace(/\x1b\[[0-9;]*m/g, '').replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z /gm, '');
// The indented names under a summary heading, up to the first blank line.
function listAfter(lines, heading) {
  const i = lines.findIndex((l) => l.trim() === heading);
  if (i === -1) return null;
  const out = [];
  for (let j = i + 1; j < lines.length && lines[j].trim() !== ''; j++) out.push(lines[j].trim());
  return out;
}
const INVOKER_LINE = /Failed to set invoker function |Failed to set the IAM Policy on the Service /;
const GENERIC = /^Error: (There was an error deploying functions|Functions did not deploy properly)/;

function verdict(log) {
  const lines = strip(log).split(/\r?\n/);
  const failed = listAfter(lines, 'Functions deploy had errors with the following functions:');
  const invoker = listAfter(lines, 'Unable to set the invoker for the IAM policy on the following functions:');
  if (!failed || !failed.length) return { expected: false, reason: 'the log has no list of failed functions, so this is not the invoker case' };
  if (!invoker || !invoker.length) return { expected: false, reason: `these functions failed for a reason other than the invoker: ${failed.join(', ')}`, failed };
  const other = failed.filter((f) => !invoker.includes(f));
  if (other.length) return { expected: false, reason: `these functions failed for a reason other than the invoker: ${other.join(', ')}`, failed, invoker };
  // Any explicit error line must be about the invoker (or the CLI's generic closing line).
  const errorLines = lines.map((l) => l.trim()).filter((l) => /^(- )?Error[: ]/.test(l));
  const stray = errorLines.filter((l) => !INVOKER_LINE.test(l) && !GENERIC.test(l));
  if (stray.length) return { expected: false, reason: `there is another error in the log: ${stray[0].slice(0, 200)}`, failed, invoker };
  return { expected: true, failed, invoker };
}
module.exports = { verdict };

if (require.main === module) {
  const file = process.argv[2];
  if (!file) { console.error('usage: deploy-verdict.js <deploy.log>'); process.exit(2); }
  const v = verdict(fs.readFileSync(file, 'utf8'));
  if (v.expected) { console.log(`Expected: the only failure was granting allUsers the invoker role on ${v.failed.join(', ')} (blocked by the org policy). Public access is set in the next step.`); process.exit(0); }
  console.log(`Not the expected invoker failure: ${v.reason}.`);
  process.exit(1);
}
