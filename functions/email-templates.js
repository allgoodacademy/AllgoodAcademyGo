// The three teacher emails (AA-40): HTML and plain text, built from data. Pure.
//
// Emails 1 and 2 are the founder's approved copy (2026-11-30), word for word: change a word
// here only with the founder's say-so, and update functions/test/teacher-emails.test.js,
// which holds the same copy. Plain HTML in the founder's outreach style: no images, one
// column, inline styles only (Gmail drops <style> blocks), a table wrapper for Outlook.
//
// Nothing about a student goes in any of these except, in the Friday report, counts and the
// names of what the class played. No student nickname is used at all.
'use strict';

const SITE = 'https://allgoodacademy.com';
const LINKS = {
    dashboard: `${SITE}/dashboard/`,
    guides: `${SITE}/dashboard/#guides`,
    classView: `${SITE}/dashboard/#class`,
    join: `${SITE}/join`,
    digitalDecisions: `${SITE}/jsh/digital-decisions-lab/`,
    simulations: `${SITE}/simulations/`,
    espanol: `${SITE}/espanol/`,
    theDig: `${SITE}/simulations/the-dig/`,
    startIt: `${SITE}/jsh/skills-labs/start-it-plan-it-finish-it/`,
    missionControl: `${SITE}/mission-control/`,
};
const ADDRESS = 'Allgood Academy · 301 McGill Park Ave NE, Atlanta, GA 30312';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oneLine = (s) => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();

const FONT = "font-family:Arial,Helvetica,sans-serif;";
const P = `margin:0 0 14px 0;${FONT}font-size:15px;line-height:1.55;color:#1f2933;`;
const A = 'color:#1d5f6e;text-decoration:underline;';
const a = (href, text) => `<a href="${esc(href)}" style="${A}">${esc(text)}</a>`;
const p = (html, extra = '') => `<p style="${P}${extra}">${html}</p>`;

function frame(inner, footerLines) {
    const foot = footerLines.map((l) => `<p style="margin:0 0 4px 0;${FONT}font-size:12px;line-height:1.5;color:#6b7680;">${l}</p>`).join('');
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title></title></head>
<body style="margin:0;padding:0;background:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;"><tr><td align="left" style="padding:24px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;"><tr><td style="${FONT}">
${inner}
<hr style="border:0;border-top:1px solid #e3e6e8;margin:24px 0 14px 0;">
${foot}
</td></tr></table>
</td></tr></table>
</body></html>`;
}

const signoff = () => p('Reply to this email with any question. It comes straight to me.')
    + p('William Allgood<br>Founder, Allgood Academy');
const signoffText = ['Reply to this email with any question. It comes straight to me.', '', 'William Allgood', 'Founder, Allgood Academy'];

// ---- Email 1: welcome, at sign-up ------------------------------------------------------
function welcomeEmail({ firstName }) {
    const name = oneLine(firstName) || 'there';
    const li = (html) => `<tr><td valign="top" style="${FONT}font-size:15px;line-height:1.55;color:#1f2933;padding:0 8px 8px 0;">·</td><td style="${FONT}font-size:15px;line-height:1.55;color:#1f2933;padding:0 0 8px 0;">${html}</td></tr>`;
    const ol = (n, html) => `<tr><td valign="top" style="${FONT}font-size:15px;line-height:1.55;color:#1f2933;padding:0 8px 8px 0;">${n}.</td><td style="${FONT}font-size:15px;line-height:1.55;color:#1f2933;padding:0 0 8px 0;">${html}</td></tr>`;
    const list = (rows) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">${rows}</table>`;
    const inner = p(`Hi ${esc(name)},`)
        + p("Thanks for signing up. You're two steps from playing with your class:", 'margin-bottom:8px;')
        + list(ol(1, `Open ${a(LINKS.dashboard, 'Mission Control')} and create a class. You'll get a short class code.`)
            + ol(2, `Students go to ${a(LINKS.join, 'allgoodacademy.com/join')}, type the code and a nickname. No student emails or passwords.`))
        + p('Good first picks for one class period:', 'margin-bottom:8px;')
        + list(li(`${a(LINKS.digitalDecisions, 'Digital Decisions')}: the class makes the call on a real situation online, like a private text screenshotted into the group chat, then sees how it plays out.`)
            + li(`${a(LINKS.simulations, 'A science simulation')}, like getting rain to the valley.`)
            + li(`${a(LINKS.espanol, 'A Spanish story')}, where the class votes on each choice in Spanish.`))
        + p(`Facilitator guides and lesson plans are in your teacher dashboard, under ${a(LINKS.guides, 'Teacher guides')}.`)
        + signoff();
    const text = [
        `Hi ${name},`, '',
        "Thanks for signing up. You're two steps from playing with your class:",
        `1. Open Mission Control (${LINKS.dashboard}) and create a class. You'll get a short class code.`,
        '2. Students go to allgoodacademy.com/join, type the code and a nickname. No student emails or passwords.', '',
        'Good first picks for one class period:',
        `· Digital Decisions: the class makes the call on a real situation online, like a private text screenshotted into the group chat, then sees how it plays out. (${LINKS.digitalDecisions})`,
        `· A science simulation, like getting rain to the valley. (${LINKS.simulations})`,
        `· A Spanish story, where the class votes on each choice in Spanish. (${LINKS.espanol})`, '',
        `Facilitator guides and lesson plans are in your teacher dashboard, under Teacher guides. (${LINKS.guides})`, '',
        ...signoffText, '', '--',
        ADDRESS, "You're getting this because you created a teacher account.",
    ].join('\n');
    return {
        subject: 'Welcome to Allgood Academy',
        html: frame(inner, [esc(ADDRESS), esc("You're getting this because you created a teacher account.")]),
        text,
    };
}

// ---- Email 2: class code, at the first class ---------------------------------------------
function classCodeEmail({ firstName, code, className }) {
    const name = oneLine(firstName) || 'there';
    const c = oneLine(code).toUpperCase();
    const cls = oneLine(className) || 'Your class';
    const inner = p(`Hi ${esc(name)},`)
        + p(`Your class ${esc(cls)} is ready. Here's the code to put on the board:`)
        + `<p style="margin:4px 0 18px 0;${FONT}font-size:26px;line-height:1.3;font-weight:bold;letter-spacing:6px;color:#1f2933;">${esc(c)}</p>`
        + p(`Students go to ${a(LINKS.join, 'allgoodacademy.com/join')} and type it in, plus a nickname. That's it.`)
        + p(`You'll see who joined and how far each student got in ${a(LINKS.dashboard, 'Mission Control')}. Facilitator guides and lesson plans are there too, under Teacher guides.`)
        + signoff();
    const text = [
        `Hi ${name},`, '',
        `Your class ${cls} is ready. Here's the code to put on the board:`, '',
        `    ${c}`, '',
        "Students go to allgoodacademy.com/join and type it in, plus a nickname. That's it.", '',
        `You'll see who joined and how far each student got in Mission Control (${LINKS.dashboard}). Facilitator guides and lesson plans are there too, under Teacher guides.`, '',
        ...signoffText, '', '--',
        ADDRESS, "You're getting this because you created a class on Allgood Academy.",
    ].join('\n');
    return {
        subject: `Your Allgood Academy class code: ${c}`,
        html: frame(inner, [esc(ADDRESS), esc("You're getting this because you created a class on Allgood Academy.")]),
        text,
    };
}

// ---- The Friday class report ------------------------------------------------------------
const TYPE_WORD = { lab: 'lesson', challenge: 'Challenge', game: 'game', sim: 'simulation', story: 'Spanish story' };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* How far the class got on one item, in one short phrase. */
/* Quiet / Needs support (the `struggling` flag) for the class (AA-81): the same counts as Mission Control's roster
   (derive.js flagCounts over the same students). Counts only: no student is named. */
function flagsPhrase(w) {
    return `Quiet: ${plural(w.quiet || 0, 'student')} (no work in 4 days or more). Needs support: ${plural(w.struggling || 0, 'student')} (fewer than half right on the first try).`;
}
function progressPhrase(row) {
    if (row.type === 'game') return `${row.finished} of ${row.n} have played it`;
    const part = Math.max(0, row.started - row.finished);
    return `${row.finished} of ${row.n} finished${part ? `, ${part} part-way` : ''}`;
}

/* classes: [{ name, code, week }] where week is derive.js weekForClass() (never null here).
   offUrl: the signed one-click link that turns these reports off. */
function weeklyReportEmail({ firstName, classes, offUrl }) {
    const name = oneLine(firstName) || 'there';
    const one = classes.length === 1;
    const blocks = [];
    const texts = [];
    for (const c of classes) {
        const w = c.week;
        const title = `${oneLine(c.name) || 'Your class'} (code ${oneLine(c.code)})`;
        const rows = w.played.map((r) => `<tr><td valign="top" style="${FONT}font-size:15px;line-height:1.55;color:#1f2933;padding:0 8px 6px 0;">·</td><td style="${FONT}font-size:15px;line-height:1.55;color:#1f2933;padding:0 0 6px 0;"><b>${esc(r.name)}</b> <span style="color:#6b7680;">(${esc(TYPE_WORD[r.kind] || TYPE_WORD[r.type] || 'activity')})</span>: ${esc(plural(r.players, 'student'))} this week. ${esc(progressPhrase(r))}.</td></tr>`).join('');
        blocks.push(
            `<p style="margin:22px 0 6px 0;${FONT}font-size:17px;line-height:1.4;font-weight:bold;color:#1f2933;">${esc(title)}</p>`
            + p(`${esc(w.active)} of ${esc(w.n)} students played this week.`, 'margin-bottom:8px;')
            + p(esc(flagsPhrase(w)), 'margin-bottom:8px;')
            + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px 0;">${rows}</table>`
            + (w.worth ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px 0;"><tr><td style="background:#f3f6f7;border-left:3px solid #1d5f6e;padding:10px 12px;${FONT}font-size:15px;line-height:1.55;color:#1f2933;"><b>Worth five minutes Monday:</b> ${esc(w.worth.text)}</td></tr></table>` : '')
            + (w.hiddenActive ? p(`${esc(w.hiddenActive)} more student${w.hiddenActive === 1 ? '' : 's'} played this week; see everyone with Pro.`, 'color:#4a5560;') : ''),
        );
        texts.push(
            title,
            `${w.active} of ${w.n} students played this week.`,
            flagsPhrase(w),
            ...w.played.map((r) => `· ${r.name} (${TYPE_WORD[r.kind] || TYPE_WORD[r.type] || 'activity'}): ${plural(r.players, 'student')} this week. ${progressPhrase(r)}.`),
            ...(w.worth ? ['', `Worth five minutes Monday: ${w.worth.text}`] : []),
            ...(w.hiddenActive ? ['', `${w.hiddenActive} more student${w.hiddenActive === 1 ? '' : 's'} played this week; see everyone with Pro.`] : []),
            '',
        );
    }
    const button = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 18px 0;"><tr><td style="background:#1d5f6e;border-radius:6px;"><a href="${esc(LINKS.classView)}" style="display:inline-block;padding:11px 18px;${FONT}font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">See it in Mission Control</a></td></tr></table>`;
    const inner = p(`Hi ${esc(name)},`)
        + p(`Here's how ${one ? 'your class' : 'your classes'} did on Allgood Academy this week.`)
        + blocks.join('')
        + button
        + p('Have a good weekend,<br>William');
    const off = `<a href="${esc(offUrl)}" style="color:#6b7680;text-decoration:underline;">Turn off weekly reports.</a>`;
    const text = [
        `Hi ${name},`, '',
        `Here's how ${one ? 'your class' : 'your classes'} did on Allgood Academy this week.`, '',
        ...texts,
        `See it in Mission Control: ${LINKS.classView}`, '',
        'Have a good weekend,', 'William', '', '--',
        ADDRESS, 'You get this because you have a class on Allgood Academy.', `Turn off weekly reports: ${offUrl}`,
    ].join('\n');
    return {
        subject: one ? `Your class's week: ${oneLine(classes[0].name) || 'Allgood Academy'}` : "Your classes' week on Allgood Academy",
        html: frame(inner, [esc(ADDRESS), `You get this because you have a class on Allgood Academy. ${off}`]),
        text,
    };
}

/* Message teachers (AA-75): William's own subject and text from Insider, to a teacher who
   opted in to product updates (users.productUpdates.optedIn). His text is the body; the
   greeting, the frame and the footer are fixed. A blank line starts a new paragraph; a single
   line break stays a line break. Everything he typed is escaped: no HTML, no links made
   from it. offUrl: the signed one-click unsubscribe (weeklyReportOff with k=updates). */
function productUpdateEmail({ firstName, subject, body, offUrl }) {
    const name = oneLine(firstName) || 'there';
    const paras = String(body == null ? '' : body).replace(/\r\n?/g, '\n').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    const inner = p(`Hi ${esc(name)},`)
        + paras.map((x) => p(esc(x).replace(/\n/g, '<br>'))).join('')
        + p('William Allgood<br>Founder, Allgood Academy');
    const off = `<a href="${esc(offUrl)}" style="color:#6b7680;text-decoration:underline;">Unsubscribe from product updates.</a>`;
    const text = [
        `Hi ${name},`, '',
        ...paras.flatMap((x) => [x, '']),
        'William Allgood', 'Founder, Allgood Academy', '', '--',
        ADDRESS, 'You get this because you asked for product updates from Allgood Academy.', `Unsubscribe: ${offUrl}`,
    ].join('\n');
    return {
        subject: oneLine(subject),
        html: frame(inner, [esc(ADDRESS), `You get this because you asked for product updates from Allgood Academy. ${off}`]),
        text,
    };
}

/* The rescue note (RN1, AA-182): a class with no students yet. The words are Customer Success and
   the Veteran Teacher's, approved by William 2026-12-23: change one only with his say-so, and
   functions/test/rescue-notes.test.js, which holds the same copy. The button opens the class
   code full screen, through sign-in when she is signed out (/js/code-link.js); "Open a lesson" goes
   the same way to The Dig's page in her dashboard, where Share to Google Classroom is. offUrl: the signed
   one-click link that turns only these notes off (weeklyReportOff with k=help). */
const RESCUE_SUBJECT = 'Your class code is ready when you are';
const RESCUE = {
    ready: "is set up, and no one has joined yet. That's an easy fix whenever you're ready.",
    one: 'Put the code on your screen.',
    reply: 'If something got in your way, just reply. A real person reads it.',
    button: 'Show my code on screen',
    // William's idea, added 2026-12-23. The button is the real one on a lesson's page (AA-136).
    gcAsk: 'Use Google Classroom?', gcOpen: 'Open a lesson', gcButton: 'Share to Google Classroom',
    gcThen: 'Students tap your post, type a nickname, and land right in the lesson. No code to type.',
};
function rescueNoteEmail({ firstName, className, code, offUrl }) {
    const name = oneLine(firstName) || 'there';
    const cls = oneLine(className) || 'Your class';
    const c = oneLine(code);
    const wall = `${LINKS.missionControl}?wall=${encodeURIComponent(c)}&via=email`;
    const lesson = `${LINKS.missionControl}?wall=${encodeURIComponent(c)}&lesson=the-dig&via=email`;
    const cell = `${FONT}font-size:15px;line-height:1.55;color:#1f2933;`;
    const step = (n, html) => `<tr><td valign="top" style="${cell}padding:0 8px 8px 0;">${n}.</td><td style="${cell}padding:0 0 8px 0;">${html}</td></tr>`;
    const inner = p(`Hi ${esc(name)},`)
        + p(`Your class <b>${esc(cls)}</b> ${esc(RESCUE.ready)}`)
        + p(`<b>Your class code: ${esc(c)}</b>`)
        + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">${step(1, esc(RESCUE.one))}${step(2, `Students go to ${a(LINKS.join, 'allgoodacademy.com/join')} and type it in. No account needed.`)}</table>`
        + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 18px 0;"><tr><td style="background:#1d5f6e;border-radius:6px;"><a href="${esc(wall)}" style="display:inline-block;padding:11px 18px;${FONT}font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">${esc(RESCUE.button)}</a></td></tr></table>`
        + p(`<b>${RESCUE.gcAsk}</b> ${a(lesson, RESCUE.gcOpen)} and press <b>${RESCUE.gcButton}</b>. ${RESCUE.gcThen}`)
        + p(`Not sure what to start with? ${a(LINKS.theDig, 'The Dig')} and ${a(LINKS.startIt, 'Start It, Plan It, Finish It')} are both good first lessons.`)
        + p(esc(RESCUE.reply))
        + p('Allgood Academy');
    const why = "You're getting this because you created a class on Allgood Academy.";
    const text = [
        `Hi ${name},`, '',
        `Your class ${cls} ${RESCUE.ready}`, '',
        `Your class code: ${c}`, '',
        `1. ${RESCUE.one}`,
        '2. Students go to allgoodacademy.com/join and type it in. No account needed.', '',
        `${RESCUE.button}: ${wall}`, '',
        `${RESCUE.gcAsk} ${RESCUE.gcOpen} (${lesson}) and press ${RESCUE.gcButton}. ${RESCUE.gcThen}`, '',
        `Not sure what to start with? The Dig (${LINKS.theDig}) and Start It, Plan It, Finish It (${LINKS.startIt}) are both good first lessons.`, '',
        RESCUE.reply, '',
        'Allgood Academy', '', '--',
        ADDRESS, why, `Turn off these notes: ${offUrl}`,
    ].join('\n');
    return {
        subject: RESCUE_SUBJECT,
        html: frame(inner, [esc(ADDRESS), `${esc(why)} <a href="${esc(offUrl)}" style="color:#6b7680;text-decoration:underline;">Turn off these notes.</a>`]),
        text,
    };
}
/* The same note in Comms: no greeting, no sign-off. message-hq.js adds the button, the links
   and the bold. */
function rescueNoteNotice({ className, code }) {
    return {
        subject: RESCUE_SUBJECT,
        body: [
            `Your class ${oneLine(className) || 'Your class'} ${RESCUE.ready}`, '',
            `Your class code: ${oneLine(code)}`, '',
            `1. ${RESCUE.one}`,
            '2. Students go to allgoodacademy.com/join and type it in. No account needed.', '',
            `${RESCUE.gcAsk} ${RESCUE.gcOpen} and press ${RESCUE.gcButton}. ${RESCUE.gcThen}`, '',
            'Not sure what to start with? The Dig and Start It, Plan It, Finish It are both good first lessons.', '',
            RESCUE.reply,
        ].join('\n'),
    };
}

module.exports = { rescueNoteEmail, rescueNoteNotice, welcomeEmail, classCodeEmail, weeklyReportEmail, productUpdateEmail, LINKS, ADDRESS, esc };
