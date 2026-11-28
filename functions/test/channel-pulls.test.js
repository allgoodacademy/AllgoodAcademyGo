// Tests for the automated channel pulls (functions/channel-pulls.js), against the Firestore
// emulator. Every outside service is a fake fetch: nothing here reaches Google or Meta.
// Run: npm run test:functions
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { createChannelPulls, PLACEHOLDER } = require('../channel-pulls');

if (!process.env.FIRESTORE_EMULATOR_HOST) { console.error('Run through scripts/run-functions-tests.sh.'); process.exit(1); }
if (!getApps().length) initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const NOW = Date.parse('2026-12-02T06:20:00Z');
const quietLog = () => { const lines = []; return { lines, info: (m) => lines.push(m), error: (m) => lines.push(m) }; };
const json = (body, ok = true, status = 200) => ({ ok, status, text: async () => JSON.stringify(body) });

function setup(app, secrets, routes) {
    const calls = [], log = quietLog();
    const fetchImpl = async (url, opts = {}) => {
        calls.push({ url, opts });
        for (const [match, reply] of routes) if (url.includes(match)) return typeof reply === 'function' ? reply(url, opts) : json(reply);
        return json({ error: { message: `no fake for ${url.split('?')[0]}` } }, false, 404);
    };
    const pulls = createChannelPulls({ db, appId: app, FieldValue, getSecret: (n) => secrets[n] || '', fetchImpl, googleToken: async () => 'ga-token', now: () => NOW, log });
    const root = db.collection('artifacts').doc(app);
    return { pulls, calls, log, root };
}

test('built inactive: with no secrets (or the placeholder) every source is skipped and logged, and nothing is fetched', async () => {
    const { pulls, calls, log, root } = setup('pull-none', { GA_SA_KEY: PLACEHOLDER, YT_OAUTH_REFRESH: '', META_PAGE_TOKEN: '  ' }, []);
    const out = await pulls.run();
    assert.equal(calls.length, 0);
    assert.equal(out.written, 0);
    assert.deepEqual(Object.values(out.status).map((s) => s.state), ['skipped', 'skipped', 'skipped']);
    assert.equal(log.lines.filter((l) => /skipped/.test(l)).length, 3);
    const st = (await root.collection('channel_config').doc('status').get()).data();
    assert.match(st.sources.ga4.reason, /GA_SA_KEY/);
    assert.equal((await root.collection('channels_daily').get()).size, 0);
});

test('pulls the last three whole days, newest = yesterday', () => {
    const { pulls } = setup('pull-days', {}, []);
    assert.deepEqual(pulls.daysToPull(), ['2026-11-29', '2026-11-30', '2026-12-01']);
});

test('GA4: both properties, users, new users, top pages, top sources and key events', async () => {
    const { pulls, calls, root } = setup('pull-ga', { GA_SA_KEY: JSON.stringify({ client_email: 'x@y.iam.gserviceaccount.com', private_key: 'k' }) }, [
        [':runReport', (url, opts) => {
            const b = JSON.parse(opts.body), dim = b.dimensions && b.dimensions[0].name;
            if (!dim) return json({ rows: [{ metricValues: [{ value: '120' }, { value: '80' }, { value: '150' }] }] });
            if (dim === 'landingPage') return json({ rows: [{ dimensionValues: [{ value: '/for-teachers/' }], metricValues: [{ value: '60' }] }] });
            if (dim === 'sessionSource') return json({ rows: [{ dimensionValues: [{ value: 'google' }], metricValues: [{ value: '70' }] }] });
            if (b.metrics[0].name === 'keyEvents') return json({ error: { message: 'Field keyEvents is not a valid metric' } }, false, 400);
            return json({ rows: [{ dimensionValues: [{ value: 'get_pro_click' }], metricValues: [{ value: '3' }] }, { dimensionValues: [{ value: 'page_view' }], metricValues: [{ value: '0' }] }] });
        }],
    ]);
    await root.collection('channel_config').doc('main').set({ ga4Product: '111111111', ga4Marketing: '222222222' });
    const out = await pulls.run();
    assert.equal(out.status.ga4.state, 'ok');
    assert.equal(out.status.ga4.rows, 6);
    assert.ok(calls.every((c) => c.opts.headers.Authorization === 'Bearer ga-token'));
    const row = (await root.collection('channels_daily').doc('2026-12-01_ga4-marketing').get()).data();
    assert.equal(row.users, 120); assert.equal(row.newUsers, 80); assert.equal(row.auto, true);
    assert.deepEqual(row.topPages, [{ name: '/for-teachers/', sessions: 60 }]);
    assert.deepEqual(row.topSources, [{ name: 'google', sessions: 70 }]);
    assert.deepEqual(row.keyEvents, { get_pro_click: 3 }, 'falls back to "conversions" when keyEvents is refused; zero rows dropped');
    assert.equal(out.status.youtube.state, 'skipped');
});

test('GA4 with a secret but no property ID saved is skipped with a clear reason', async () => {
    const { pulls, calls } = setup('pull-ga-noid', { GA_SA_KEY: '{"client_email":"a"}' }, []);
    const out = await pulls.run();
    assert.equal(out.status.ga4.state, 'skipped');
    assert.match(out.status.ga4.reason, /property ID/);
    assert.equal(calls.length, 0);
});

test('YouTube: views, watch time, subscribers and per-video views', async () => {
    const { pulls, root } = setup('pull-yt', { YT_OAUTH_REFRESH: JSON.stringify({ client_id: 'c', client_secret: 's', refresh_token: 'r' }) }, [
        ['oauth2.googleapis.com/token', { access_token: 'yt-token' }],
        ['youtube/v3/channels', { items: [{ statistics: { subscriberCount: '512' } }] }],
        ['dimensions=video', { rows: [['vid123', 40], ['vid456', 9]] }],
        ['dimensions=day', { columnHeaders: [{ name: 'day' }, { name: 'views' }, { name: 'estimatedMinutesWatched' }, { name: 'subscribersGained' }, { name: 'subscribersLost' }], rows: [['2026-11-30', 55, 130, 2, 0], ['2026-12-01', 90, 210, 4, 1]] }],
    ]);
    const out = await pulls.run();
    assert.equal(out.status.youtube.state, 'ok');
    const last = (await root.collection('channels_daily').doc('2026-12-01_youtube').get()).data();
    assert.equal(last.reach, 90); assert.equal(last.watchMinutes, 210); assert.equal(last.followers, 512);
    assert.deepEqual(last.videos[0], { id: 'vid123', views: 40 });
    const earlier = (await root.collection('channels_daily').doc('2026-11-30_youtube').get()).data();
    assert.equal(earlier.reach, 55);
    assert.equal(earlier.followers, undefined, 'the subscriber total is "now", so only the newest day carries it');
    assert.equal((await root.collection('channels_daily').doc('2026-11-29_youtube').get()).data().reach, 0);
});

test('Meta: Page and Instagram reach, follows, per-post reach and clicks; one source failing does not stop the others', async () => {
    const end = (day) => `${day}T08:00:00+0000`;
    const { pulls, root, log } = setup('pull-meta', { META_PAGE_TOKEN: 'page-token', YT_OAUTH_REFRESH: 'not json' }, [
        ['/me?', { id: 'PAGE1', followers_count: 420, instagram_business_account: { id: 'IG1' } }],
        ['/PAGE1/insights', { data: [{ name: 'page_impressions_unique', values: [{ value: 300, end_time: end('2026-12-01') }, { value: 500, end_time: end('2026-12-02') }] }, { name: 'page_daily_follows_unique', values: [{ value: 3, end_time: end('2026-12-02') }] }] }],
        ['/PAGE1/posts', { data: [{ id: 'PAGE1_9', created_time: '2026-12-01T15:00:00+0000', permalink_url: 'https://facebook.com/p/9', insights: { data: [{ name: 'post_impressions_unique', values: [{ value: 260 }] }, { name: 'post_clicks', values: [{ value: 14 }] }] } }] }],
        ['/IG1/insights', { data: [{ name: 'reach', values: [{ value: 180, end_time: end('2026-12-02') }] }] }],
        ['/IG1/media', { data: [{ id: 'M1', timestamp: '2026-12-01T16:00:00+0000', permalink: 'https://instagram.com/p/M1', insights: { data: [{ name: 'reach', values: [{ value: 150 }] }] } }] }],
        ['/IG1?', { followers_count: 233 }],
    ]);
    const out = await pulls.run();
    assert.equal(out.status.meta.state, 'ok');
    assert.equal(out.status.youtube.state, 'error', 'a bad YouTube secret is an error for YouTube only');
    assert.match(out.status.youtube.reason, /client_id/);
    const fb = (await root.collection('channels_daily').doc('2026-12-01_facebook').get()).data();
    assert.deepEqual([fb.reach, fb.follows, fb.posts, fb.clicks, fb.followers], [500, 3, 1, 14, 420]);
    assert.deepEqual(fb.postsList, [{ id: 'PAGE1_9', url: 'https://facebook.com/p/9', reach: 260, clicks: 14 }]);
    assert.equal((await root.collection('channels_daily').doc('2026-11-30_facebook').get()).data().reach, 300);
    const ig = (await root.collection('channels_daily').doc('2026-12-01_instagram').get()).data();
    assert.deepEqual([ig.reach, ig.posts, ig.followers], [180, 1, 233]);
    // No token ever lands in a document or a log line.
    const everything = JSON.stringify([(await root.collection('channel_config').doc('status').get()).data(), fb, ig, log.lines]);
    assert.ok(!everything.includes('page-token'));
});
