#!/usr/bin/env bash
# Builds the persona demo (public/demo/, AA-133) in a deploy workflow, before firebase deploy.
# docs/demo.md is the runbook.
#
#   1. The sample data: scripts/demo-seed/seed.json (committed) unless a page the bot plays,
#      module-data.js or the bot changed since it was made (needs-reseed.mjs). Then the bot
#      plays them again; if that fails, the last good seed is used and, with DEMO_ISSUES=1
#      (the live deploy), an issue is opened.
#   2. scripts/build-demo.mjs. If the build fails, public/demo/ is removed: the site deploys
#      without a demo rather than with a broken one.
#   3. tests/demo-personas.test.mjs against the built demo.
#
# Exits non-zero when any step went wrong, so the workflow can say so AFTER the deploy: the
# workflow runs this with continue-on-error, and the site deploy never waits on the demo.
set -uo pipefail
cd "$(dirname "$0")/../.."
status=0
note() { echo "::warning::$*"; }
issue() {
    [ "${DEMO_ISSUES:-}" = "1" ] && [ -n "${GH_TOKEN:-}" ] || return 0
    gh api "repos/${GITHUB_REPOSITORY}/issues" -f title="$1" -f body="$2

Run: ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}
Runbook: docs/demo.md" >/dev/null || note "could not open an issue"
}

npm install --no-save --no-package-lock playwright@1.63.0 >/dev/null 2>&1 && npx playwright install --with-deps chromium >/dev/null 2>&1 \
    || { note "Playwright did not install; the demo is built without walks or a fresh seed"; status=1; }

SEED=scripts/demo-seed/seed.json
if [ "$status" = 0 ] && [ "$(node scripts/demo-seed/needs-reseed.mjs | cut -c1-3)" = "yes" ]; then
    fresh="${RUNNER_TEMP:-/tmp}/demo-seed.json"
    if timeout 900 node scripts/demo-seed/play.mjs --out "$fresh"; then
        SEED="$fresh"
        echo "A fresh seed was made: commit it as scripts/demo-seed/seed.json (the demo-seed artifact) so later deploys reuse it."
    else
        note "The demo seed bot failed; deploying the demo with the last good seed."
        issue "Persona demo: the sample-data bot failed on deploy" "scripts/demo-seed/play.mjs failed, so /demo/ was deployed with the last committed seed. A page it plays probably changed; see the log."
        status=1
    fi
fi

if ! node scripts/build-demo.mjs --seed "$SEED"; then
    note "The demo did not build; deploying the site without /demo/."
    rm -rf public/demo
    issue "Persona demo: the build failed on deploy" "scripts/build-demo.mjs failed, so this deploy has no /demo/."
    exit 1
fi

if [ "$status" = 0 ] || [ -d node_modules/playwright ]; then
    if ! DEMO_SHOTS="${RUNNER_TEMP:-/tmp}/demo-shots" node --test tests/demo-personas.test.mjs; then
        note "A persona walk failed: a person's path in /demo/ is broken."
        issue "Persona demo: a persona walk failed on deploy" "tests/demo-personas.test.mjs failed against the built demo. The site and the demo deployed; a persona's path is broken."
        status=1
    fi
fi
exit "$status"
