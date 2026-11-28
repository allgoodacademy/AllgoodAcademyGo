// LOCAL TESTING ONLY: the phase D callables for scripts/uat/serve-admin-functions.cjs.
'use strict';
const path = require('node:path');
const fnDir = path.join(__dirname, '../../functions');
module.exports = (deps, guard) => {
    const { createAdminUsers, ADMIN_EMAILS } = require(path.join(fnDir, 'admin-users.js'));
    const { createUpkeep } = require(path.join(fnDir, 'upkeep.js'));
    const admin = createAdminUsers({ ...deps, sendMail: async () => {} });
    const upkeep = createUpkeep({ db: deps.db, auth: deps.auth, appId: deps.appId, Timestamp: deps.Timestamp, purgeUser: admin.purgeUser, adminEmails: ADMIN_EMAILS, to: 'learning@allgoodacademy.com', from: 'local', sendMail: async (o) => console.log('[mail not sent, local]', o.subject), log: console });
    // Phase E: the channel pulls, with no secrets (every source is skipped), as on a fresh deploy.
    const { createChannelPulls } = require(path.join(fnDir, 'channel-pulls.js'));
    const pulls = createChannelPulls({ db: deps.db, appId: deps.appId, FieldValue: deps.FieldValue, getSecret: () => 'unset', googleToken: async () => '', log: console });
    return {
        adminPullChannels: guard(async (request) => { const out = await pulls.run({ by: request.auth.token.email, back: 7 }); return { status: out.status, written: out.written, days: out.days }; }),
        adminRunUpkeep: guard(async (request) => {
            const d = request.data || {}, live = d.live === true;
            if (live && d.confirm !== 'DELETE') { const e = new Error('Type DELETE to run this for real.'); e.code = 'failed-precondition'; e.adminCode = true; throw e; }
            const out = await upkeep.run({ jobs: d.jobs, dryRun: !live, by: request.auth.token.email });
            return { results: out.results, emailed: out.emailed };
        }),
    };
};
