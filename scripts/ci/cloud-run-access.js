#!/usr/bin/env node
// Two things the Deploy functions workflow needs that `firebase deploy` cannot do here.
//
//   node scripts/ci/cloud-run-access.js open
//     Turns on "Allow public access" (Cloud Run's invoker IAM check disabled) on the service
//     of every function a browser or Stripe calls. This is the supported alternative to
//     granting allUsers the Cloud Run Invoker role, which the Workspace organisation policy
//     blocks. The list is not written down anywhere: it is every HTTPS or callable function
//     functions/index.js exports, so a new one is covered the day it is added, and a
//     scheduled or Firestore-triggered function is never opened. It is a service-level
//     setting (no new revision is created), safe to repeat, and re-applied after every
//     deploy so a redeploy cannot undo it. Each function still checks its caller itself.
//
//   node scripts/ci/cloud-run-access.js sa-exists <email>
//     Exits 0 and prints the email when that service account exists, prints nothing when it
//     does not (the workflow then deploys the admin functions on the default account).
//
// Needs GOOGLE_APPLICATION_CREDENTIALS (the deploy service account) and functions/ installed.
'use strict';
const path = require('path');
const PROJECT = 'allgood-academy';
const fnDir = path.join(__dirname, '..', '..', 'functions');

// name -> { region } for every exported function with an HTTPS or callable trigger.
function browserCalled(exportsObj) {
  const out = [];
  for (const [name, fn] of Object.entries(exportsObj)) {
    const ep = fn && fn.__endpoint;
    if (!ep || !(ep.httpsTrigger || ep.callableTrigger)) continue;
    const region = Array.isArray(ep.region) ? ep.region[0] : ep.region;
    out.push({ name, region: region || 'us-central1', service: name.toLowerCase() });
  }
  return out;
}
module.exports = { browserCalled };

async function client() {
  const { GoogleAuth } = require(require.resolve('google-auth-library', { paths: [fnDir] }));
  return new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] }).getClient();
}

async function open() {
  process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || PROJECT;
  const list = browserCalled(require(path.join(fnDir, 'index.js')));
  if (!list.length) { console.error('No HTTPS or callable function found in functions/index.js.'); process.exit(1); }
  const c = await client();
  let failed = 0;
  for (const f of list) {
    const url = `https://run.googleapis.com/v2/projects/${PROJECT}/locations/${f.region}/services/${f.service}?updateMask=invokerIamDisabled`;
    try {
      await c.request({ url, method: 'PATCH', data: { invokerIamDisabled: true } });
      console.log(`✓ ${f.name}: public access on (invoker IAM check disabled)`);
    } catch (e) {
      failed++;
      const status = e.response && e.response.status;
      const msg = (e.response && e.response.data && e.response.data.error && e.response.data.error.message) || e.message;
      console.error(`✗ ${f.name}: ${status || ''} ${msg}`);
      if (status === 404) console.error('  (the service does not exist yet: was this function deployed?)');
      if (status === 403) console.error('  (the deploy service account needs Cloud Run Admin on the project)');
    }
  }
  if (failed) { console.error(`\n${failed} of ${list.length} service(s) could not be opened. A function left closed answers 403 to the browser.`); process.exit(1); }
  console.log(`\nAll ${list.length} browser-called function(s) are reachable. Each checks its own caller.`);
}

async function saExists(email) {
  if (!/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(email || '')) { console.error('usage: cloud-run-access.js sa-exists <service-account-email>'); process.exit(2); }
  try {
    const c = await client();
    await c.request({ url: `https://iam.googleapis.com/v1/projects/${PROJECT}/serviceAccounts/${encodeURIComponent(email)}` });
    process.stdout.write(email);
  } catch (e) {
    const status = e.response && e.response.status;
    // Not found is the normal "not set up yet". Anything else is said out loud, and treated the same.
    if (status !== 404) console.error(`Could not check ${email} (${status || e.message}); deploying on the default service account.`);
  }
}

if (require.main === module) {
  const [cmd, arg] = process.argv.slice(2);
  (cmd === 'open' ? open() : cmd === 'sa-exists' ? saExists(arg) : Promise.reject(new Error('usage: cloud-run-access.js open | sa-exists <email>')))
    .catch((e) => { console.error(e.message || e); process.exit(1); });
}
