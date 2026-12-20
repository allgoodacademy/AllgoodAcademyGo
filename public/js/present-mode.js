// PRESENT MODE, the shared part (AA-60 VS2, 2026-12-19).
//
// Load as a CLASSIC script, before the page's own script:
//   <script src="/js/present-mode.js"></script>
//
// One rule for every activity that has a "Present mode" button (the four Español stories and
// ¿Ser o estar?; the model is The Dig):
//   - The button renders only for a signed-in TEACHER account. Students and signed-out
//     visitors never see it, and no link turns the mode on for them.
//   - Nothing turns it on by itself. It is on when the link asks (?mode=presentar or #present),
//     else when this teacher left it on last time, else off. ?mode=solo always plays solo.
//   - The last choice is remembered per teacher, on this device only: localStorage
//     `ag-present` holds { "<teacher uid>": 1 | 0 }. Nothing is sent anywhere.
//
// This file only answers those three questions. Each page draws its own button and owns what
// the mode does (stories: /js/story-tracking.js decides, /js/story-presentar.js runs it).
(function () {
    var KEY = 'ag-present';

    function read() {
        try {
            var o = JSON.parse(window.localStorage.getItem(KEY) || '{}');
            return o && typeof o === 'object' ? o : {};
        } catch (e) { return {}; }
    }
    // true / false once this teacher has chosen on this device, else null.
    function remembered(uid) {
        if (!uid) return null;
        var v = read()[uid];
        return v === 1 ? true : v === 0 ? false : null;
    }
    function remember(uid, on) {
        if (!uid) return;
        try {
            var o = read();
            o[uid] = on ? 1 : 0;
            window.localStorage.setItem(KEY, JSON.stringify(o));
        } catch (e) { /* private mode, storage full: the choice just is not kept */ }
    }
    // What the link asks for: 'on', 'off' or null (it says nothing).
    function urlAsk(loc) {
        loc = loc || window.location;
        var m = /[?&]mode=([a-z]+)(&|$)/.exec(String(loc.search || ''));
        if (m && m[1] === 'solo') return 'off';
        if ((m && m[1] === 'presentar') || String(loc.hash || '') === '#present') return 'on';
        return null;
    }
    // The link wins, then what this teacher chose last, then off.
    function decide(uid, ask) {
        if (ask === undefined) ask = urlAsk();
        if (ask) return ask === 'on';
        return remembered(uid) === true;
    }
    // The teacher check the stories use: a real (not anonymous) sign-in whose own profile says
    // role 'teacher'. Resolves { uid, classCode } for a teacher, null for anyone else and
    // whenever sign-in or the profile cannot be read.
    function teacher(core) {
        try {
            if (!core || !core.getAccount) return Promise.resolve(null);
            return Promise.resolve(core.startSession ? core.startSession() : null).then(function () {
                var user = core.auth && core.auth.currentUser;
                if (!user || user.isAnonymous) return null;
                return core.getAccount(user.uid).then(function (acct) {
                    if (!acct || acct.role !== 'teacher') return null;
                    return { uid: user.uid, classCode: acct.classroomCode ? String(acct.classroomCode) : '' };
                });
            }).catch(function () { return null; });
        } catch (e) { return Promise.resolve(null); }
    }

    window.AgPresent = { KEY: KEY, remembered: remembered, remember: remember, urlAsk: urlAsk, decide: decide, teacher: teacher };
})();
