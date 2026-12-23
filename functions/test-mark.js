// TEST ACCOUNTS MARK THEMSELVES (AA-169, UT1). A profile (users/{uid}) whose name or email
// starts with the team's test label gets isTest: true, the mark Insider and the rollup already
// leave out. Wired into the users/{uid} trigger in index.js.
//
// The label is UAT-TEST, "UAT TEST" or UATTEST, any case, at the START only. It only ever sets
// the mark: nothing here removes one, so unmarking a labelled account in Insider does not stick
// (rename it first). No loop: the write this makes fires the trigger again, which sees
// isTest: true and stops.
'use strict';

const TEST_LABEL = /^\s*uat[- ]?test/i;
const FIELDS = ['displayName', 'nickname', 'email'];

function needsTestMark(profile) {
    if (!profile || profile.isTest === true) return false;
    return FIELDS.some((f) => typeof profile[f] === 'string' && TEST_LABEL.test(profile[f]));
}

// ref: the profile document. update(), not set(): a profile deleted in the meantime stays deleted.
async function markTestAccount(ref, profile, log = console) {
    if (!needsTestMark(profile)) return false;
    try {
        await ref.update({ isTest: true });
    } catch (e) {
        log.error(`test mark: could not mark ${ref.id}`, e);
        return false;
    }
    log.info(`test mark: marked ${ref.id}`);
    return true;
}

module.exports = { needsTestMark, markTestAccount };
