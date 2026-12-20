#!/usr/bin/env node
// THE "MOST TEACHERS ASSIGN THIS" RANKING (AA-139, NX1): rule 3 of the What's next card
// (public/mission-control/derive.js whatsNext). Run at deploy time by firebase-hosting-merge.yml,
// before the demo build, never blocking the deploy:
//
//   GOOGLE_APPLICATION_CREDENTIALS=sa.json node scripts/ci/build-assign-ranking.mjs
//
// Reads every class (artifacts/allgood-academy/classrooms: teacherUid and the class-wide
// assignedModules / assignedGames / assignedSims) and the users' isTest flag, and writes
// public/data/assign-ranking.json: { schema, builtAt, minTeachers, items: [ids] }, the ids that
// at least MIN_TEACHERS different real teachers have assigned, most teachers first.
//
// What it publishes: lesson ids in an order, nothing else. No uid, class code, name or count,
// and an id needs MIN_TEACHERS teachers before it is listed, so no one teacher's choice shows.
// Test accounts (users/{uid}.isTest) and test classes (isTest) are left out. The repo holds an
// empty copy (items: []), so staging, PR previews and a failed run serve that: rule 3 never picks.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export const APP_ID = 'allgood-academy';
export const MIN_TEACHERS = 3;
export const OUT = 'public/data/assign-ranking.json';

// classes: [{ teacherUid, isTest, assignedModules, assignedGames, assignedSims }]
// testUids: Set of test accounts. -> ids, most teachers first (ties by id), MIN_TEACHERS or more.
export function rankAssigned(classes = [], testUids = new Set(), { min = MIN_TEACHERS } = {}) {
    const by = new Map();
    for (const c of classes) {
        if (!c || !c.teacherUid || c.isTest === true || testUids.has(c.teacherUid)) continue;
        const ids = [...(c.assignedModules || []), ...(c.assignedGames || []), ...(c.assignedSims || [])];
        for (const id of ids) {
            if (typeof id !== 'string' || !id) continue;
            if (!by.has(id)) by.set(id, new Set());
            by.get(id).add(c.teacherUid);
        }
    }
    return [...by.entries()].filter(([, who]) => who.size >= min)
        .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
        .map(([id]) => id);
}

async function main() {
    const require = createRequire(import.meta.url);
    const { initializeApp, applicationDefault } = require('firebase-admin/app');
    const { getFirestore } = require('firebase-admin/firestore');
    initializeApp({ credential: applicationDefault(), projectId: APP_ID });
    const base = getFirestore().collection('artifacts').doc(APP_ID);
    const [classes, tests] = await Promise.all([
        base.collection('classrooms').select('teacherUid', 'isTest', 'assignedModules', 'assignedGames', 'assignedSims').get(),
        base.collection('users').where('isTest', '==', true).select().get(),
    ]);
    const items = rankAssigned(classes.docs.map((d) => d.data()), new Set(tests.docs.map((d) => d.id)));
    writeFileSync(OUT, `${JSON.stringify({ schema: 1, builtAt: new Date().toISOString(), minTeachers: MIN_TEACHERS, items }, null, 2)}\n`);
    console.log(`assign-ranking: ${items.length} lessons listed (each assigned by ${MIN_TEACHERS}+ teachers).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((e) => { console.error('assign-ranking failed:', e.message); process.exit(1); });
}
