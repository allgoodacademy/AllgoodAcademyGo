// The made-up month behind the Insider canvas, run through the REAL rollup (BI1, AA-121,
// 2026-12-19). Used by scripts/build-insider-canvas.mjs (the canvas's data) and
// scripts/lib/drill-check.mjs (check-invariants [drill]), so the canvas and the check see the
// same numbers. No real student or teacher data: scripts/lib/insider-canvas-seed.mjs makes it up.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { buildSeed, SEED_NOW } = await import('./insider-canvas-seed.mjs');
const { createMemDb, memAuth } = await import('./memdb.mjs');
const { createRollups } = require('../../functions/rollups.js');

export const APP = 'allgood-academy';
export { SEED_NOW };
export const loadCatalog = async () => (await import('../../functions/shared/insider-registry.mjs')).buildCatalog(require('../../functions/shared/modules-registry.json'));

export async function runCanvasRollup({ now = SEED_NOW, seedNow = now } = {}) {
    const seed = buildSeed(seedNow);
    const mem = createMemDb(seed.docs.map((d) => ({ path: `artifacts/${APP}/${d.path}`, data: d.data })), { now: () => now });
    const quiet = { log() {}, info() {}, warn() {}, error: console.error };
    const ran = await createRollups({ db: mem.db, appId: APP, FieldValue: mem.FieldValue, loadCatalog, auth: memAuth(seed.accounts), now: () => now, log: quiet }).run({ by: 'canvas' });
    const get = (name) => mem.docs.get(`artifacts/${APP}/insider_summary/${name}`);
    return { seed, mem, ran, modules: get('modules'), learners: get('learners'), questions: get('questions'), today: get('today'), growth: get('growth'), days: [0, 1, 2, 3].map((i) => get(`days_${i}`)), memAuth };
}
