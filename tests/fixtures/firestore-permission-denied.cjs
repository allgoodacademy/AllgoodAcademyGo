// Test-only preload for tests/publish-playbook.test.mjs. Replaces firebase-admin with a
// stand-in whose Firestore write is refused exactly as production refused it on 2026-11-29
// (gRPC code 7, PERMISSION_DENIED). Never loaded by anything but that test.
const Module = require('module');
const load = Module._load;
Module._load = function (request, ...rest) {
    if (request === 'firebase-admin/app') return { initializeApp: () => ({}), applicationDefault: () => ({}) };
    if (request === 'firebase-admin/firestore') {
        return {
            getFirestore: () => ({
                doc: () => ({
                    set: async () => {
                        const e = new Error('7 PERMISSION_DENIED: Missing or insufficient permissions.');
                        e.code = 7; throw e;
                    },
                }),
            }),
        };
    }
    return load.call(this, request, ...rest);
};
