// Automated channel pulls (2026-11-28): once a day, fetch yesterday's numbers from the
// services that hold them and store them in channels_daily, so Insider > Channels fills in
// without anyone typing.
//
//   GA4 Data API        both properties: users, new users, top landing pages, top sources,
//                       key events                                     secret GA_SA_KEY
//   YouTube Analytics   views, watch time, subscribers, per-video views secret YT_OAUTH_REFRESH
//   Meta Graph          Facebook Page and Instagram: reach, follows, per-post reach and
//                       clicks                                          secret META_PAGE_TOKEN
//
// BUILT INACTIVE. A source whose secret is missing (or still the placeholder the deploy
// workflow creates) is SKIPPED and logged; the others still run. A source that errors is
// logged and does not stop the rest. The outcome of every source is written to
// channel_config/status, which Insider shows.
//
// WHAT IS STORED: aggregate numbers about our own pages and channel, per day:
//   channels_daily/{day}_{platform}  { day, platform, reach, followers, clicks, posts, ...detail }
// Nothing about a visitor or a student: these APIs return totals, and only totals are asked for.
// Admin-read-only (firestore.rules #19); written here with the Admin SDK only.
//
// Setup is browser-only and documented in docs/insider-analytics.md ("Automated pulls").
'use strict';

const DAY = 86400000;
const PLACEHOLDER = 'unset';
const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const present = (v) => typeof v === 'string' && v.trim() !== '' && v.trim() !== PLACEHOLDER;
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

class SourceError extends Error {}

function createChannelPulls({ db, appId, FieldValue, getSecret, fetchImpl = fetch, googleToken, now = Date.now, log = console }) {
    const root = db.collection('artifacts').doc(appId);

    async function getJson(url, opts = {}, label = 'request') {
        const res = await fetchImpl(url, opts);
        const text = await res.text();
        let body = null; try { body = text ? JSON.parse(text) : {}; } catch (e) { body = null; }
        if (!res.ok || !body) {
            // Never log a token: keep the service's own message only.
            const msg = body && body.error ? (body.error.message || body.error.status || JSON.stringify(body.error).slice(0, 200)) : `HTTP ${res.status}`;
            throw new SourceError(`${label}: ${msg}`);
        }
        return body;
    }

    // ---- GA4 Data API (service account) ------------------------------------------------
    async function pullGa4(days, config) {
        const raw = getSecret('GA_SA_KEY');
        if (!present(raw)) return { skipped: 'the GA_SA_KEY secret is not set' };
        const props = [['ga4-product', config.ga4Product], ['ga4-marketing', config.ga4Marketing]].filter(([, id]) => /^\d{5,15}$/.test(String(id || '')));
        if (!props.length) return { skipped: 'no GA4 property ID is saved yet (Insider > Channels > Automated pulls)' };
        let credentials; try { credentials = JSON.parse(raw); } catch (e) { throw new SourceError('GA_SA_KEY is not the JSON key file of a service account'); }
        const token = await googleToken(credentials, ['https://www.googleapis.com/auth/analytics.readonly']);
        const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
        const rows = [];
        for (const [platform, id] of props) {
            const report = (body, label) => getJson(`https://analyticsdata.googleapis.com/v1beta/properties/${id}:runReport`, { method: 'POST', headers, body: JSON.stringify(body) }, `GA4 ${label}`);
            for (const day of days) {
                const range = { dateRanges: [{ startDate: day, endDate: day }] };
                const totals = await report({ ...range, metrics: [{ name: 'activeUsers' }, { name: 'newUsers' }, { name: 'sessions' }] }, 'totals');
                const t = ((totals.rows || [])[0] || {}).metricValues || [];
                const top = async (dimension, label) => ((await report({ ...range, dimensions: [{ name: dimension }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 }, label)).rows || [])
                    .map((r) => ({ name: String(r.dimensionValues[0].value).slice(0, 120), sessions: num(r.metricValues[0].value) }));
                // "Key events" were called conversions until 2024; ask for the new name, fall back to the old.
                let keyRows;
                try { keyRows = (await report({ ...range, dimensions: [{ name: 'eventName' }], metrics: [{ name: 'keyEvents' }], limit: 25 }, 'key events')).rows || []; } catch (e) {
                    keyRows = (await report({ ...range, dimensions: [{ name: 'eventName' }], metrics: [{ name: 'conversions' }], limit: 25 }, 'key events')).rows || [];
                }
                rows.push({
                    day, platform, users: num((t[0] || {}).value), newUsers: num((t[1] || {}).value), sessions: num((t[2] || {}).value),
                    topPages: await top('landingPage', 'landing pages'), topSources: await top('sessionSource', 'sources'),
                    keyEvents: Object.fromEntries(keyRows.map((r) => [String(r.dimensionValues[0].value).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 40), num(r.metricValues[0].value)]).filter(([, n]) => n > 0)),
                });
            }
        }
        return { rows };
    }

    // ---- YouTube Analytics (OAuth refresh token) -----------------------------------------
    async function pullYouTube(days) {
        const raw = getSecret('YT_OAUTH_REFRESH');
        if (!present(raw)) return { skipped: 'the YT_OAUTH_REFRESH secret is not set' };
        let c; try { c = JSON.parse(raw); } catch (e) { c = null; }
        if (!c || !c.client_id || !c.client_secret || !c.refresh_token) throw new SourceError('YT_OAUTH_REFRESH must be JSON with client_id, client_secret and refresh_token');
        const tok = await getJson('https://oauth2.googleapis.com/token', {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, refresh_token: c.refresh_token, grant_type: 'refresh_token' }).toString(),
        }, 'YouTube sign-in');
        const headers = { Authorization: `Bearer ${tok.access_token}` };
        const first = days[0], last = days[days.length - 1];
        const q = (params) => `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: 'channel==MINE', startDate: first, endDate: last, ...params })}`;
        const daily = await getJson(q({ metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost', dimensions: 'day', sort: 'day' }), { headers }, 'YouTube daily report');
        const stats = await getJson('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true', { headers }, 'YouTube channel');
        const subscribers = num((((stats.items || [])[0] || {}).statistics || {}).subscriberCount);
        const col = (name) => (daily.columnHeaders || []).findIndex((h) => h.name === name);
        const iDay = col('day'), iV = col('views'), iM = col('estimatedMinutesWatched'), iG = col('subscribersGained'), iL = col('subscribersLost');
        const byDay = new Map((daily.rows || []).map((r) => [r[iDay], r]));
        const rows = [];
        for (const day of days) {
            const r = byDay.get(day) || [];
            const vids = await getJson(`https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: 'channel==MINE', startDate: day, endDate: day, metrics: 'views', dimensions: 'video', sort: '-views', maxResults: '10' })}`, { headers }, 'YouTube per-video report');
            rows.push({
                day, platform: 'youtube', reach: num(r[iV]), watchMinutes: num(r[iM]), subscribersGained: num(r[iG]), subscribersLost: num(r[iL]),
                // The subscriber total is "now", so it is only stored on the newest day pulled.
                ...(day === last ? { followers: subscribers } : {}),
                videos: (vids.rows || []).map((v) => ({ id: String(v[0]).slice(0, 20), views: num(v[1]) })),
            });
        }
        return { rows };
    }

    // ---- Meta Graph: the Facebook Page and its Instagram account (Page token) -------------
    async function pullMeta(days) {
        const token = getSecret('META_PAGE_TOKEN');
        if (!present(token)) return { skipped: 'the META_PAGE_TOKEN secret is not set' };
        const G = 'https://graph.facebook.com/v21.0';
        const auth = `access_token=${encodeURIComponent(token.trim())}`;
        const me = await getJson(`${G}/me?fields=id,followers_count,instagram_business_account&${auth}`, {}, 'Facebook Page');
        const first = days[0], last = days[days.length - 1];
        const since = Math.floor(Date.parse(`${first}T00:00:00Z`) / 1000), until = Math.floor(Date.parse(`${last}T00:00:00Z`) / 1000) + 86400;
        // A Graph "day" value is stamped with the END of that day (end_time), so shift back one.
        const series = (ins, metric) => { const m = (ins.data || []).find((x) => x.name === metric); return new Map(((m && m.values) || []).map((v) => [dayKey(Date.parse(v.end_time) - DAY), num(v.value)])); };
        const fbIns = await getJson(`${G}/${me.id}/insights?metric=page_impressions_unique,page_daily_follows_unique&period=day&since=${since}&until=${until}&${auth}`, {}, 'Facebook insights');
        const fbReach = series(fbIns, 'page_impressions_unique'), fbFollows = series(fbIns, 'page_daily_follows_unique');
        const posts = await getJson(`${G}/${me.id}/posts?fields=id,created_time,permalink_url,insights.metric(post_impressions_unique,post_clicks)&since=${since}&until=${until}&limit=50&${auth}`, {}, 'Facebook posts');
        const postRows = (posts.data || []).map((p) => {
            const m = (name) => { const x = ((p.insights || {}).data || []).find((i) => i.name === name); return x && x.values && x.values[0] ? num(x.values[0].value) : 0; };
            return { day: String(p.created_time || '').slice(0, 10), id: String(p.id).slice(0, 60), url: String(p.permalink_url || '').slice(0, 300), reach: m('post_impressions_unique'), clicks: m('post_clicks') };
        });
        const rows = days.map((day) => {
            const mine = postRows.filter((p) => p.day === day);
            return { day, platform: 'facebook', reach: fbReach.get(day) || 0, follows: fbFollows.get(day) || 0, posts: mine.length, clicks: mine.reduce((a, p) => a + p.clicks, 0), postsList: mine.map(({ day: _d, ...rest }) => rest), ...(day === last ? { followers: num(me.followers_count) } : {}) };
        });
        const ig = me.instagram_business_account && me.instagram_business_account.id;
        if (ig) {
            const igMe = await getJson(`${G}/${ig}?fields=followers_count&${auth}`, {}, 'Instagram account');
            const igIns = await getJson(`${G}/${ig}/insights?metric=reach&period=day&since=${since}&until=${until}&${auth}`, {}, 'Instagram insights');
            const igReach = series(igIns, 'reach');
            const media = await getJson(`${G}/${ig}/media?fields=id,timestamp,permalink,insights.metric(reach)&since=${since}&until=${until}&limit=50&${auth}`, {}, 'Instagram posts');
            const mediaRows = (media.data || []).map((p) => ({ day: String(p.timestamp || '').slice(0, 10), id: String(p.id).slice(0, 60), url: String(p.permalink || '').slice(0, 300), reach: (() => { const x = ((p.insights || {}).data || [])[0]; return x && x.values && x.values[0] ? num(x.values[0].value) : 0; })() }));
            days.forEach((day) => { const mine = mediaRows.filter((p) => p.day === day); rows.push({ day, platform: 'instagram', reach: igReach.get(day) || 0, posts: mine.length, postsList: mine.map(({ day: _d, ...rest }) => rest), ...(day === last ? { followers: num(igMe.followers_count) } : {}) }); });
        }
        return { rows };
    }

    // The last `back` whole UTC days, oldest first (yesterday is the newest: today is not over).
    function daysToPull(back = 3) { return Array.from({ length: back }, (_, i) => dayKey(now() - (back - i) * DAY)); }

    async function run({ by = 'schedule', back = 3 } = {}) {
        const days = daysToPull(back);
        const cfgSnap = await root.collection('channel_config').doc('main').get();
        const config = cfgSnap.exists ? cfgSnap.data() : {};
        const status = {};
        let written = 0;
        const writer = db.bulkWriter();
        for (const [name, fn] of [['ga4', pullGa4], ['youtube', pullYouTube], ['meta', pullMeta]]) {
            try {
                const out = await fn(days, config);
                if (out.skipped) { status[name] = { state: 'skipped', reason: out.skipped, at: now() }; log.info(`channelPull: ${name} skipped (${out.skipped})`); continue; }
                out.rows.forEach((r) => { writer.set(root.collection('channels_daily').doc(`${r.day}_${r.platform}`), { ...r, auto: true, pulledAt: FieldValue.serverTimestamp() }, { merge: true }); written++; });
                status[name] = { state: 'ok', rows: out.rows.length, days: `${days[0]} to ${days[days.length - 1]}`, at: now() };
                log.info(`channelPull: ${name} ok, ${out.rows.length} row(s)`);
            } catch (e) {
                // One source failing never stops the others. Only the message is kept.
                status[name] = { state: 'error', reason: String((e && e.message) || e).slice(0, 300), at: now() };
                log.error(`channelPull: ${name} failed: ${status[name].reason}`);
            }
        }
        writer.set(root.collection('channel_config').doc('status'), { sources: status, by, ranAt: FieldValue.serverTimestamp(), ranAtMs: now() });
        await writer.close();
        return { status, written, days };
    }

    return { run, daysToPull };
}

module.exports = { createChannelPulls, PLACEHOLDER };
