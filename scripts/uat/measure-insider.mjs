// Times Insider's Overview in a real browser against the local emulators (seed them first
// with scripts/uat/seed-insider-scale.mjs). Prints seconds, documents read and JS heap.
//
//   node scripts/uat/measure-insider.mjs http://127.0.0.1:5055            (this checkout)
//   node scripts/uat/measure-insider.mjs http://127.0.0.1:5056 --legacy   (a checkout from before
//                                                     2026-11-28, which has no ?emu=1 hook)
// Playwright is not a dependency of this repo: install it beside (npm i --no-save playwright).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.argv[2] || 'http://127.0.0.1:5055';
const legacy = process.argv.includes('--legacy');
const EMAIL = 'learning@allgoodacademy.com';
// A page rewritten by route.fulfill() counts as a public origin, and Chromium then blocks its
// calls to the loopback emulators; these flags turn that check off for this test browser.
const browser = await chromium.launch({ args: ['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests,PrivateNetworkAccessRespectPreflightResults'] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
let docs = 0;
// Count documents in Firestore's streamed Listen/RunQuery responses (rough but comparable).
page.on('response', async (r) => {
  if (!/google\.firestore\.v1\.Firestore/.test(r.url())) return;
  try { const t = await r.text(); docs += (t.match(/"documentChange"|"document":\s*\{/g) || []).length; } catch (e) { /* stream still open */ }
});
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300), (m.location().url || '').slice(0, 120)); });
if (legacy) {
  await page.route('**/insider/', async (route) => {
    const res = await route.fetch();
    let html = await res.text();
    html = html.replace('const db = getFirestore(app);', `
      const { connectAuthEmulator, signInWithCredential } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js');
      const { connectFirestoreEmulator, initializeFirestore } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
      const db = initializeFirestore(app, { experimentalForceLongPolling: true });
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080);
      window.__insiderSignIn = (email) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: 'emu-' + email, email, email_verified: true })));`);
    await route.fulfill({ response: res, body: html });
  });
}
const cdp = await ctx.newCDPSession(page);
await cdp.send('Performance.enable');
const heap = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  const m = await cdp.send('Performance.getMetrics');
  return Math.round(m.metrics.find((x) => x.name === 'JSHeapUsedSize').value / 1048576);
};
const settled = () => page.waitForFunction(() => { const s = document.getElementById('loading-strip'); const p = document.getElementById('page'); return s && s.classList.contains('hidden') && p && p.textContent.includes('Total accounts'); }, null, { timeout: 180000 });
const painted = () => page.waitForFunction(() => (document.getElementById('page') || {}).textContent?.includes('Total accounts'), null, { timeout: 180000 });

await page.goto(`${base}/insider/${legacy ? '' : '?emu=1'}`);
await page.waitForFunction(() => typeof window.__insiderSignIn === 'function');
let t = Date.now(); docs = 0;
await page.evaluate((e) => window.__insiderSignIn(e), EMAIL);
await settled();
console.log(`first open (nothing saved): ${((Date.now() - t) / 1000).toFixed(1)} s, ~${docs} docs`);
await page.waitForTimeout(1500);
t = Date.now(); docs = 0;
await page.click('#btn-refresh');
await page.waitForTimeout(50);
await settled();
console.log(`warm Refresh on Overview:   ${((Date.now() - t) / 1000).toFixed(1)} s, ~${docs} docs, heap ${await heap()} MB`);
if (!legacy) {
  t = Date.now();
  await page.reload();
  await painted();
  console.log(`reopen, saved copy painted: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  await settled();
  console.log(`reopen, live data in:       ${((Date.now() - t) / 1000).toFixed(1)} s`);
  console.log('header:', await page.textContent('#loaded-at'));
}
await browser.close();
