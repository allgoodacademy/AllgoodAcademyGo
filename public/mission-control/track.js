// MISSION CONTROL'S track(), FIRST-PARTY (AA-117, TA1, 2026-12-18). The one helper both of
// Mission Control's track() functions go through (/mission-control/teacher.js inside the
// dashboard, and /mission-control/'s sign-up page), so every action they send to GA is also
// written to Allgood's own events collection as one t_action on the teacher stream, which
// Insider's teacher profile reads back.
//
// Who: window.Telemetry.teacher (public/js/telemetry.js, THE TEACHER CHANNEL) writes only for
// a signed-in, non-anonymous account whose profile says role: 'teacher'; for a student, a guest
// or an anonymous session it writes nothing. firestore.rules #11 refuses it too.
// What: the action's name and only the keys listed for it below (each on the
// /js/event-meta.js allowlist). The keys only the first-party copy needs are kept out of GA
// (gaParams), so GA receives exactly what it did before AA-117.
export const T_ACTION_META = {
    // classCode (AA-150, MH2): the class it was assigned in, so "a second assignment within 14
    // days" can be counted per class for a teacher with several. Added by teacher.js track().
    content_assigned: ['scope', 'count', 'itemId', 'items', 'classCode'],
    assignment_removed: ['scope', 'count', 'itemId', 'items'],
    due_date_set: ['itemId'],
    guide_download: ['guide', 'via'],
    pro_panel_open: ['reason'],
    weekly_report_toggled: ['on'],
    // AA-182 (RN1): the rescue note's switch, and its links (via: 'email' | 'comms';
    // itemId: the lesson "Open a lesson" opened, absent for "Show my code on screen").
    help_notes_toggled: ['on'],
    rescue_open: ['via', 'classCode', 'itemId'],
    // AA-130 (SK1): the Skills card's "Open that report" (which lab's report) and "Who needs it".
    skills_open_report: ['itemId'],
    skills_who_needs_it: [],
    // AA-136 (GC1): Share to Google Classroom. outcome: 'opened' (Google's share window opened),
    // 'fallback_copy' (Copy link for Classroom was pressed), 'shared' (Google's onsharecomplete).
    // AA-150 (MH2): method 'window' | 'copy' (how the link left us) and classCode (the class in
    // the shared link), so a future comparison can tie a share to that class's joins.
    share_gc: ['itemId', 'outcome', 'method', 'classCode'],
    // AA-134 (FS1): the class focus sheet. `source`: what opened it (nextstep | home | comms).
    focus_open: ['source'],
    focus_save: ['source', 'count'],
    focus_later: ['source'],
    focus_assign: ['source', 'itemId'],
    // AA-138 (MH1): the teacher check-in (checkin.js): which row it asked, about which module.
    // Data health's response rate counts them; never sent from a student's page.
    checkin_shown: ['row', 'moduleId'],
    checkin_answered: ['row', 'moduleId'],
    checkin_dismissed: ['row', 'moduleId'],
    // AA-139 (NX1): the What's next card on Home. event: 'show' | 'assign' | 'other' (See other
    // options) | 'later' (Not now); rule: 1 (next in the pack), 2 (weakest skill), 3 (most
    // assigned); itemId: the lesson it suggested.
    nx_card: ['event', 'rule', 'itemId'],
    // AA-186 (IC1): Invite a colleague (/dashboard/invite.js). source: 'menu' (the avatar menu) |
    // 'next' (the one-time ask on the What's next card); itemId: the lesson in the message.
    // Never the message, and never who it goes to (we don't know).
    invite_open: ['source', 'itemId'],
    invite_copied: ['source', 'itemId'],
    // AA-185 (RK1): Start a new semester. event: the card ('show' | 'start' | 'keep'), the class
    // menu ('menu'), then the sheet ('saved' | 'skip_save' | 'fresh' | 'assign' | 'wall'); itemId:
    // the first lesson whose Assign was pressed ('assign' only).
    restart_kit: ['event', 'itemId'],
};
export const FIRST_PARTY_ONLY = ['count', 'itemId', 'items', 'outcome', 'event', 'rule', 'method', 'classCode'];

export function actionMeta(name, params) {
    const meta = {};
    (T_ACTION_META[name] || []).forEach((k) => { if (params && params[k] !== undefined) meta[k] = params[k]; });
    return meta;
}
export function gaParams(params) {
    return params ? Object.fromEntries(Object.entries(params).filter(([k]) => !FIRST_PARTY_ONLY.includes(k))) : params;
}
// One t_action. Returns the channel's promise (true when written), or a resolved false.
export function recordAction(name, params, channel = (typeof window !== 'undefined' && window.Telemetry && window.Telemetry.teacher) || null) {
    try {
        if (!channel || !name) return Promise.resolve(false);
        return channel.action(String(name), actionMeta(name, params), { module: 'mission-control' });
    } catch (e) { return Promise.resolve(false); }   // never break the page
}
