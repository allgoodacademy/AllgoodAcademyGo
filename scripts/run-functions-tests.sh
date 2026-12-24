#!/usr/bin/env bash
# Runs the Cloud Functions tests (functions/test/) against the Firestore and Auth emulators.
#   ./scripts/run-functions-tests.sh      (or: npm run test:functions)
# Requires Java (the emulators are JARs). Installs functions/ dependencies from its lockfile
# when they aren't there yet.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -x node_modules/.bin/firebase ]; then
  echo "firebase-tools is not installed. Run 'npm ci' first." >&2
  exit 1
fi
if [ ! -d functions/node_modules ]; then
  (cd functions && npm ci --no-audit --no-fund)
fi

node_modules/.bin/firebase emulators:exec --only firestore,auth --project allgood-functions-test \
  "node --test --test-concurrency=1 functions/test/stripe-webhook.test.js functions/test/espanol-idea-email.test.js functions/test/spam-score.test.js functions/test/admin-users.test.js functions/test/deploy-shape.test.js functions/test/rollups.test.js functions/test/people.test.js functions/test/upkeep.test.js functions/test/retention.test.js functions/test/channel-pulls.test.js functions/test/teacher-emails.test.js functions/test/teacher-messages.test.js functions/test/new-users.test.js functions/test/test-mark.test.js functions/test/rescue-notes.test.js functions/test/live-sweep.test.js"
