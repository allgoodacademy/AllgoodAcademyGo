// "SHOW MY CODE ON SCREEN" LINKS (AA-182, RN1). A rescue note's button is
//   /mission-control/?wall=<class code>&via=email   (or /?wall=<code>&via=comms from Comms)
// and its "Open a lesson" adds &lesson=the-dig: that lesson's page, with that class open.
// This keeps the class for this tab and takes it out of the address before anything else reads
// it: so it survives signing in on /mission-control/, and the class code never reaches Google
// Analytics, which records the page's address. Loaded in <head>, before the GA script, on
// /mission-control/ and the dashboard. /mission-control/teacher.js openLinkedCode() opens it, only
// for a class the signed-in teacher owns.
(function () {
    try {
        var q = new URLSearchParams(location.search), code = q.get('wall'), via = q.get('via'), lesson = q.get('lesson');
        if (code === null) return;
        q.delete('wall'); q.delete('via'); q.delete('lesson');
        var rest = q.toString();
        history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
        if (/^[A-Za-z0-9_-]{1,64}$/.test(code)) sessionStorage.setItem('ag_wall', JSON.stringify({ code: code, lesson: /^[a-z0-9-]{1,64}$/.test(lesson || '') ? lesson : '', via: via === 'comms' ? 'comms' : 'email' }));
    } catch (e) { /* storage blocked: she lands on her class as usual */ }
})();
