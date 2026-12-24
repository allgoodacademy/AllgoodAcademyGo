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
const { browserCalled, scheduled, openService } = require('../../scripts/ci/cloud-run-access.js');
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
    for (const n of ['stripeWebhook', 'adminCreateUser', 'adminUpdateUser', 'adminSetPassword', 'adminSendPasswordReset', 'adminDeleteUsers', 'adminSetActivityOff', 'adminDeleteClass', 'adminRetention', 'teacherDeleteClass', 'teacherRemoveStudent', 'adminUpdateMessages', 'adminMessageTeachers', 'adminRefreshRollup', 'adminNewUsers']) assert.ok(names.includes(n), n);
    for (const [name, fn] of Object.entries(fns)) {
        const ep = fn.__endpoint || {};
        if (ep.scheduleTrigger || ep.eventTrigger) assert.ok(!names.includes(name), `${name} is not called from a browser and must stay closed`);
    }
    assert.ok(browserCalled(fns).every((f) => f.service === f.name.toLowerCase() && f.region === 'us-central1'));
});

test('the functions that manage sign-in accounts run as the dedicated service account when it is configured', () => {
    const withSa = load(SA);
    for (const n of ['adminCreateUser', 'adminUpdateUser', 'adminSetPassword', 'adminSendPasswordReset', 'adminDeleteUsers', 'adminDeleteClass']) assert.equal(withSa[n].__endpoint.serviceAccountEmail, SA, n);
    assert.notEqual(withSa.stripeWebhook.__endpoint.serviceAccountEmail, SA, 'the webhook does not need Auth admin');
    for (const n of ['adminRunUpkeep', 'upkeepReport', 'adminRetention', 'retentionMonthly']) assert.equal(withSa[n].__endpoint.serviceAccountEmail, SA, `${n} deletes sign-in accounts`);
    // ON1 (AA-100): the rollup lists Auth accounts for People's Joined and Last active dates.
    assert.equal(withSa.insiderRollup.__endpoint.serviceAccountEmail, SA, 'the rollup reads Auth account dates');
    // AA-112: Insider's New users panel lists Auth accounts too.
    assert.equal(withSa.adminNewUsers.__endpoint.serviceAccountEmail, SA, 'New users lists Auth accounts');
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
    // AA-112 (RB1): twice a week, Monday and Thursday 09:00 UTC, never hourly again.
    assert.equal(fns.insiderRollup.__endpoint.scheduleTrigger.schedule, '0 9 * * 1,4');
    assert.equal(fns.insiderRollup.__endpoint.scheduleTrigger.timeZone, 'Etc/UTC');
    assert.ok(!browserCalled(fns).some((f) => want.includes(f.name)), 'a scheduled function is never opened to the browser');
});

// A stand-in for Cloud Run: one service, a script of answers to PATCH, and a record of what was sent.
const fakeRun = (service, patchAnswers = []) => {
    const sent = [];
    const fail = (status, message) => Object.assign(new Error(message), { response: { status, data: { error: { message } } } });
    return {
        sent,
        request: async ({ url, method, data }) => {
            if (!service) throw fail(404, 'not found');
            if (method !== 'PATCH') return { data: JSON.parse(JSON.stringify(service)) };
            sent.push({ url, data });
            const status = patchAnswers.shift();
            if (status) throw fail(status, status === 409 ? `Revision named ${service.template.revision} with different configuration already exists` : 'refused');
            Object.assign(service, data);
            return { data: {} };
        },
    };
};
const SVC = { name: 'adminRunUpkeep', service: 'adminrunupkeep', region: 'us-central1' };
const closed = () => ({ invokerIamDisabled: false, ingress: 'INGRESS_TRAFFIC_ALL', template: { revision: 'adminrunupkeep-00005-wuy', serviceAccount: 'x@y', containers: [{ image: 'img' }] }, traffic: [{ percent: 100 }] });
const quick = { waitMs: 0 };

test('public access: a service that already has it is not written to', async () => {
    const c = fakeRun({ ...closed(), invokerIamDisabled: true });
    assert.deepEqual(await openService(c, SVC, quick), { before: true, how: 'kept' });
    assert.equal(c.sent.length, 0);
});

test('public access: the whole service goes back with only the flag changed (run 17: the flag alone was a 409)', async () => {
    const c = fakeRun(closed());
    assert.deepEqual(await openService(c, SVC, quick), { before: false, how: 'same-revision' });
    assert.equal(c.sent.length, 1);
    assert.deepEqual(c.sent[0].data, { ...closed(), invokerIamDisabled: true }, 'same template and revision name, so Cloud Run has nothing to recreate');
    assert.ok(!c.sent[0].url.includes('updateMask'));
});

test('public access: a 409 is retried once without the pinned revision name', async () => {
    const c = fakeRun(closed(), [409]);
    assert.deepEqual(await openService(c, SVC, quick), { before: false, how: 'new-revision' });
    assert.equal(c.sent.length, 2);
    assert.ok(!('revision' in c.sent[1].data.template));
    assert.deepEqual(c.sent[1].data.template.containers, closed().template.containers, 'the rest of the template is untouched');
    assert.equal(c.sent[1].data.invokerIamDisabled, true);
});

test('public access: other failures are reported, never retried or called "on"', async () => {
    await assert.rejects(openService(fakeRun(closed(), [403]), SVC, quick), (e) => e.response.status === 403);
    await assert.rejects(openService(fakeRun(closed(), [409, 409]), SVC, quick), (e) => e.response.status === 409);
    await assert.rejects(openService(fakeRun(null), SVC, quick), (e) => e.response.status === 404);
    // Accepted by the API but the service still says "closed": that is a failure too.
    const stuck = fakeRun(closed());
    const req = stuck.request;
    stuck.request = async (o) => (o.method === 'PATCH' ? { data: {} } : req(o));
    await assert.rejects(openService(stuck, SVC, { waitMs: 0, tries: 2 }), /still reports/);
});
