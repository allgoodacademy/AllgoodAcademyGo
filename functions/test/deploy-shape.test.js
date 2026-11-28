// How the functions are declared for deploy: who can reach them and who they run as.
// No emulator needed. Run: npm run test:functions
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'allgood-functions-test';
const load = (env) => {
    for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}functions${path.sep}`) && !k.includes('node_modules')) delete require.cache[k];
    if (env === undefined) delete process.env.INSIDER_ADMIN_SA; else process.env.INSIDER_ADMIN_SA = env;
    return require('../index.js');
};
const { browserCalled, scheduled } = require('../../scripts/ci/cloud-run-access.js');
const SA = 'insider-admin@allgood-academy.iam.gserviceaccount.com';

test('an HTTPS function never asks the deploy to grant allUsers (the org policy refuses it)', () => {
    const fns = load(undefined);
    const https = Object.entries(fns).filter(([, fn]) => fn.__endpoint && fn.__endpoint.httpsTrigger);
    assert.ok(https.length >= 1);
    for (const [name, fn] of https) assert.deepEqual(fn.__endpoint.httpsTrigger.invoker, ['private'], `${name} must spread BROWSER_CALLED; public access is set by scripts/ci/cloud-run-access.js`);
});

test('the post-deploy step opens exactly the browser-called functions, never a scheduled or event one', () => {
    const fns = load(undefined);
    const names = browserCalled(fns).map((f) => f.name);
    for (const n of ['stripeWebhook', 'adminCreateUser', 'adminUpdateUser', 'adminSetPassword', 'adminSendPasswordReset', 'adminDeleteUsers']) assert.ok(names.includes(n), n);
    for (const [name, fn] of Object.entries(fns)) {
        const ep = fn.__endpoint || {};
        if (ep.scheduleTrigger || ep.eventTrigger) assert.ok(!names.includes(name), `${name} is not called from a browser and must stay closed`);
    }
    assert.ok(browserCalled(fns).every((f) => f.service === f.name.toLowerCase() && f.region === 'us-central1'));
});

test('the functions that manage sign-in accounts run as the dedicated service account when it is configured', () => {
    const withSa = load(SA);
    for (const n of ['adminCreateUser', 'adminUpdateUser', 'adminSetPassword', 'adminSendPasswordReset', 'adminDeleteUsers']) assert.equal(withSa[n].__endpoint.serviceAccountEmail, SA, n);
    assert.notEqual(withSa.stripeWebhook.__endpoint.serviceAccountEmail, SA, 'the webhook does not need Auth admin');
    for (const n of ['adminRunUpkeep', 'upkeepReport']) assert.equal(withSa[n].__endpoint.serviceAccountEmail, SA, `${n} deletes sign-in accounts`);
    assert.notEqual(withSa.insiderRollup.__endpoint.serviceAccountEmail, SA, 'the rollup only reads Firestore');
    const without = load(undefined);
    assert.notEqual(without.adminCreateUser.__endpoint.serviceAccountEmail, SA, 'not configured: the default account');
    const bad = load('not-an-email');
    assert.notEqual(bad.adminCreateUser.__endpoint.serviceAccountEmail, 'not-an-email', 'a malformed value is ignored');
});

test('every scheduled function is checked for its Cloud Scheduler job, under the name the Firebase CLI gives it', () => {
    const fns = load(undefined);
    const list = scheduled(fns);
    const want = Object.entries(fns).filter(([, fn]) => fn.__endpoint && fn.__endpoint.scheduleTrigger).map(([n]) => n);
    assert.deepEqual(list.map((s) => s.name), want);
    assert.ok(want.includes('insiderRollup'));
    assert.equal(list.find((s) => s.name === 'insiderRollup').job, 'firebase-schedule-insiderRollup-us-central1');
    assert.ok(!browserCalled(fns).some((f) => want.includes(f.name)), 'a scheduled function is never opened to the browser');
});
