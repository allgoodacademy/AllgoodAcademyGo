#!/usr/bin/env bash
# Publishes the Insider Playbook (AA-33). Run by the publish_playbook job in
# .github/workflows/firebase-firestore-rules.yml, on main only.
#
# pipefail is the point of this file. The first main run (2026-11-29) was refused with
# 7 PERMISSION_DENIED, yet the job went green: GitHub's default `bash -e` has no pipefail, so
# `node ... | tee` reported tee's success. tests/publish-playbook.test.mjs runs THIS script with
# the Firestore write forced to fail and asserts a non-zero exit, so a refused publish is red.
set -euo pipefail
cd "$(dirname "$0")/../.."
node scripts/build-playbook.js --publish 2>&1 | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
