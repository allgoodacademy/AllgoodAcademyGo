// Runs the Insider rollup once from CI (HF3, AA-131): functions/rollups.js createRollups().run(),
// the same job Insider → Refresh now runs, against production, with the credential in
// GOOGLE_APPLICATION_CREDENTIALS. Used only by .github/workflows/rollup-check.yml, by hand on
// main. Prints counts and time (and any per-day error), never a name, uid or email.
const path = require('path');
const fn = path.resolve(__dirname, '../../functions');
const need = (m) => require(require.resolve(m, { paths: [fn] }));
const { initializeApp } = need('firebase-admin/app');
const { getFirestore, FieldValue } = need('firebase-admin/firestore');
const { getAuth } = need('firebase-admin/auth');
const { createRollups } = require(path.join(fn, 'rollups.js'));

const APP_ID = 'allgood-academy';
const mask = (s) => String(s).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>');
initializeApp({ projectId: APP_ID });
const db = getFirestore();
const say = (...a) => console.log(...a.map((x) => mask(x && x.message ? x.message : x)));
const rollups = createRollups({
    db, appId: APP_ID, FieldValue, auth: getAuth(), log: { info: say, warn: say, error: say },
    loadCatalog: async () => (await import(path.join(fn, 'shared/insider-registry.mjs'))).buildCatalog(require(path.join(fn, 'shared/modules-registry.json'))),
});
const t = Date.now();
rollups.run({ by: 'ci' }).then((r) => {
    const parts = 4;
    console.log(`Rollup finished in ${((Date.now() - t) / 1000).toFixed(1)} s (compute ${(r.tookMs / 1000).toFixed(1)} s): ${r.docsRead.toLocaleString()} documents read; wrote the summary documents, ${parts * 2} per-day parts, ${r.days} insider_daily day(s), ${r.classes} class summaries, ${r.people.toLocaleString()} People rows.`);
    if (r.totalsError) console.log(`Totals documents (insider_totals) NOT written: ${mask(r.totalsError)}`);
    if (r.daysError) { console.log(`Per-day documents NOT written: ${mask(r.daysError)}`); process.exit(2); }
}).catch((e) => { console.log('Rollup FAILED:', mask((e && e.stack) || e)); process.exit(1); });
