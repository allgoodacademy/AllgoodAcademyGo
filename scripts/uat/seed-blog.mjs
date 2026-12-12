// Seeds the LOCAL Firestore emulator (never production) for BL1 (AA-103): 30 days of How I
// build page views from every source group and device, the article counters, one session from
// a Try it in class link and one ?src=test view that must not count, then runs the real hourly
// rollup (functions/rollups.js) so insider_summary/blog is written exactly as production does.
//
//   firebase emulators:start --only auth,firestore --project allgood-academy
//   node scripts/uat/seed-blog.mjs
//   serve public/ on 127.0.0.1:5055, then node scripts/uat/bl1-blog.mjs
//
// Refuses to run unless FIRESTORE_EMULATOR_HOST points at localhost.
import { createRequire } from 'node:module';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8080';
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST)) throw new Error('FIRESTORE_EMULATOR_HOST must point at a local emulator');

const require = createRequire(import.meta.url);
const { createRollups } = require('../../functions/rollups.js');
const APP = 'allgood-academy';
initializeApp({ projectId: APP });
const db = getFirestore();
const root = db.collection('artifacts').doc(APP);
const NOW = Date.now(), DAY = 86400000;
const day = (n) => new Date(NOW - n * DAY).toISOString().slice(0, 10);

// [daysAgo, slug, src, refHost, device, count]. Small numbers on purpose: like today's.
const VIEWS = [
  [0, 'mistakes-that-teach', 'facebook', '', 'mobile', 2], [1, 'mistakes-that-teach', '', '', 'desktop', 3],
  [2, 'mistakes-that-teach', '', 'teacherspayteachers.com', 'desktop', 1], [4, 'mistakes-that-teach', 'facebook', '', 'mobile', 4],
  [6, 'mistakes-that-teach', '', 'linkedin.com', 'desktop', 1], [9, 'mistakes-that-teach', 'blog', '', 'tablet', 1],
  [13, 'mistakes-that-teach', '', '', 'desktop', 2], [20, 'mistakes-that-teach', 'facebook', '', 'mobile', 1],
  [27, 'mistakes-that-teach', 'email', '', 'desktop', 1],
  [1, 'teaching-ser-vs-estar', '', '', 'desktop', 1], [5, 'teaching-ser-vs-estar', 'tpt', '', 'desktop', 2],
  [11, 'teaching-ser-vs-estar', 'facebook', '', 'mobile', 1],
  [1, 'mistakes-that-teach', 'test', '', 'desktop', 9],   // ?src=test: never counted
];
const w = db.bulkWriter();
VIEWS.forEach(([n, slug, src, refHost, device, count], i) => w.set(root.collection('pageviews_daily').doc(`bl1-${i}`), { day: day(n), path: `/how-i-build/${slug}/`, src, utmSource: '', utmMedium: '', utmCampaign: '', refHost, device, count }));
w.set(root.collection('pageviews_daily').doc('bl1-hub'), { day: day(1), path: '/how-i-build/', src: '', utmSource: '', utmMedium: '', utmCampaign: '', refHost: '', device: 'desktop', count: 4 });
w.set(root.collection('article_daily').doc(`${day(1)}_mistakes-that-teach`), { day: day(1), slug: 'mistakes-that-teach', reads: 5, up: 2, down: 1, down_too_long: 1, try_clicks: 2 });
w.set(root.collection('article_daily').doc(`${day(5)}_teaching-ser-vs-estar`), { day: day(5), slug: 'teaching-ser-vs-estar', reads: 2, up: 1 });
w.set(root.collection('sessions').doc('bl1-s1'), { uid: 'bl1-v1', module: 'social-intelligence', stream: 'core', sessionId: 'bl1-s1', startedAt: Timestamp.fromMillis(NOW - DAY), completed: true, source: { src: 'blog', utmCampaign: 'mistakes-that-teach' } });
await w.close();

const loadCatalog = async () => (await import('../../functions/shared/insider-registry.mjs')).buildCatalog(require('../../functions/shared/modules-registry.json'));
const out = await createRollups({ db, appId: APP, FieldValue, loadCatalog, log: console }).run({ by: 'seed-blog' });
const b = (await root.collection('insider_summary').doc('blog').get()).data();
console.log('rollup', JSON.stringify(out).slice(0, 120));
console.log('30d mistakes-that-teach', JSON.stringify(b.ranges['30'].rows['mistakes-that-teach']));
process.exit(0);
