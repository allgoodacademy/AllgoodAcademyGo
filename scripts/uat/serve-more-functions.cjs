// LOCAL TESTING ONLY: more callables for scripts/uat/serve-admin-functions.cjs.
'use strict';
const path = require('node:path');
const fnDir = path.join(__dirname, '../../functions');
module.exports = (deps) => {
    const { isAdmin } = require(path.join(fnDir, 'admin-users.js'));
    const guard = (fn) => async (request) => {
        if (!isAdmin(request.auth)) { const e = new Error('Admins only.'); e.code = 'permission-denied'; e.adminCode = true; throw e; }
        return fn(request);
    };
    const { createRollups } = require(path.join(fnDir, 'rollups.js'));
    const rollups = createRollups({
        db: deps.db, appId: deps.appId, FieldValue: deps.FieldValue, log: console,
        loadCatalog: async () => (await import(path.join(fnDir, 'shared/insider-registry.mjs'))).buildCatalog(require(path.join(fnDir, 'shared/modules-registry.json'))),
    });
    const out = { adminRefreshRollup: guard((request) => rollups.run({ by: request.auth.token.email, full: !!(request.data && request.data.full) })) };
    // AA-112: Insider's Today -> New users (functions/new-users.js), against the Auth emulator.
    const { createNewUsers } = require(path.join(fnDir, 'new-users.js'));
    const newUsers = createNewUsers({ db: deps.db, auth: deps.auth, appId: deps.appId });
    out.adminNewUsers = guard(() => newUsers.list());
    try { Object.assign(out, require('./serve-phase-d-functions.cjs')(deps, guard)); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
    return out;
};
