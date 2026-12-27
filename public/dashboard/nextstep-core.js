// THE NEXT STEP CARD'S DECISIONS (AA-132, NS1, approved by William in the mockup 2026-12-19).
// No DOM: /dashboard/nextstep.js draws what this decides, and tests/next-step.test.mjs runs it.
//
// One step at a time, in the order a new teacher wants them:
//   1 try      See what your students get        (teacher preview, hasn't tried a lesson)
//   2 class    Make your free class               (teacher preview, tried)
//   2 code     Get your students in               (signed in, no students and the code not shown)
//   3 assign   What should they work on? / Give them one lesson   (signed in, nothing assigned;
//              AA-134: picks the class's focus skills first, then the Lab that teaches them)
//   4 results  Waiting on your students / See your first results
//   ✓          You're all set.
// Then, in the same place (AA-139, NX1): the What's next card, nxCard() below.
//
// The card's memory is one localStorage key, aa_ns_v1 (device-only, never sent):
//   { tried, codeShown, reportsSeen, hidden }: each a time (ms) when it happened, and
//   seenAt (AA-139): when this device last opened a teacher's Home (for "Pick up where you left off"),
//   and inviteAsked (AA-186): when the one-time invite ask first showed (invite-core.js askNow).
export const KEY = 'aa_ns_v1';
export const OLD_MS = 7 * 864e5;
export const BACK_MS = 14 * 864e5;
// An assigned item is still underway until this share of the students it reaches finished it.
export const NX_FINISHED = 0.75;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

// What each step's "Show me" points at, sub-step by sub-step (window.AgHelp.point).
export const PTR = {
    try: [{ sel: ['#sc-hero-in .sc-slide:not([hidden]) [data-ns-try]'], say: 'Press <b>Try it</b>. You\u2019ll play it as a student. Come back here when you\u2019re done.', mark: 'tried' }],
    class: [{ sel: '#sc-mkclass', say: 'Press <b>Make my free class</b>.' }],
    code: [
        { sel: '#sc-cls-btn', say: 'Open your class.' },
        { sel: '#sc-clsmenu [data-t="wall"]', say: 'Press <b>Show the code on screen</b>.', mark: 'codeShown' },
    ],
    assign: [
        { sel: '.sc-tabs [data-sc-view="labs"]', say: 'Open <b>Labs</b>.' },
        { sel: '.sc-view[data-v="labs"] .sc-card', say: 'Open any lesson. <b>Social Intelligence</b> is a good first one: 15 minutes (our estimate).' },
        { sel: '#sc-detail [data-t="assign"]', say: 'Press <b>Assign\u2026</b>' },
        { sel: '#sc-assign [data-asdone]', say: 'Leave <b>Whole class</b> picked and press this.' },
    ],
    results: [
        { sel: '.sc-tabs [data-sc-view="class"]', say: 'Open <b>Class</b>.' },
        { sel: '.sc-ctabs [data-sc-view="reports"]', say: 'Open <b>Reports</b>. Results come in as students play.', mark: 'reportsSeen' },
    ],
    // Step 4 while waiting: put the code up again.
    wall: [
        { sel: '#sc-cls-btn', say: 'Open your class.' },
        { sel: '#sc-clsmenu [data-t="wall"]', say: 'Press <b>Show the code on screen</b>.', mark: 'codeShown' },
    ],
};

// in: {
//   mode: 'preview' | 'signed-in' | '' ,  noClass (signed in, but her last class was deleted: AA-181),
//   asStudent (a teacher's student view),
//   s: aa_ns_v1,  later (Not now pressed on this visit),  justDone (Reports opened on this visit),
//   t: null | { code, teacherName, students (count), assigned (count), started (count),
//               firstResultAt (ms, 0 if none), focus?: { picked, lab (name) } (AA-134) },  now
// }
// out: null (no card) or { steps: [{ id, n, done }], cur: step | null (✓ all set) }
// where step = { id, n, title, why (HTML), go, ptr | act (AA-134: the focus sheet's screen), waiting? }
export function nextStep({ mode, noClass, asStudent, s = {}, later, justDone, t, now = Date.now() }) {
    // No class at all: the one step that matters, even if she hid the card for an earlier class.
    if (noClass && !asStudent && !later) {
        const steps = [
            { id: 'try', n: 1, done: true },
            { id: 'class', n: 2, done: false, title: 'Make your free class', why: 'You don\u2019t have a class right now. Name a new one and you get a new code for your students.', go: 'Show me', ptr: 'class' },
            { id: 'assign', n: 3, done: false },
            { id: 'results', n: 4, done: false },
        ];
        return { steps, cur: steps[1] };
    }
    if (asStudent || s.hidden || later) return null;
    if (mode === 'preview') {
        const steps = [
            { id: 'try', n: 1, done: !!s.tried, title: 'See what your students get', why: 'Try the first few minutes of a lesson the way a student would. No account needed.', go: 'Show me', ptr: 'try' },
            { id: 'class', n: 2, done: false, title: 'Make your free class', why: 'About a minute: sign in with Google or email, name your class, get a code for your students.', go: 'Show me', ptr: 'class' },
            { id: 'assign', n: 3, done: false },
            { id: 'results', n: 4, done: false },
        ];
        return { steps, cur: steps.find((x) => !x.done) };
    }
    if (mode !== 'signed-in' || !t) return null;
    const { students = 0, assigned = 0, started = 0 } = t;
    const resultsDone = started > 0 && !!s.reportsSeen;
    // Teachers who were here before the card: results and Reports already seen, or results from
    // a week or more ago. They start at ✓, hidden (Ms. Rivera gets no card). nextstep.js stores it.
    if (resultsDone && !justDone) return null;
    if (t.firstResultAt && now - t.firstResultAt >= OLD_MS) return null;
    const steps = [
        { id: 'try', n: 1, done: true },
        { id: 'code', n: 2, done: students > 0 || !!s.codeShown, title: 'Get your students in',
            why: `Put your class code <b>${esc(t.code)}</b> on the projector. Students type it at allgoodacademy.com/join. No accounts, no emails.`, go: 'Show me', ptr: 'code' },
        assignStep(t, assigned),
        started > 0
            ? { id: 'results', n: 4, done: resultsDone, title: 'See your first results',
                why: `${many(started, 'student has', 'students have')} started. See who finished, and the question most of them missed.`, go: 'Show me', ptr: 'results' }
            : { id: 'results', n: 4, done: false, waiting: true, title: 'Waiting on your students',
                why: `${students ? `${many(students, 'student has', 'students have')} joined; nobody has started yet.` : 'Nobody has joined yet.'} Their results show up here as soon as one starts.`, go: 'Put the code up again', ptr: 'wall' },
    ];
    return { steps, cur: steps.find((x) => !x.done) || null };
}

// Step 3. With the focus sheet (AA-134, FS1; t.focus from /dashboard/focus.js) it asks what the
// class should work on, then hands her the Lab that teaches it; `act` opens the sheet's screen
// ('pick' | 'done') in place of a pointer. Without it (the sheet didn't load), the AA-132 step.
function assignStep(t, assigned) {
    const base = { id: 'assign', n: 3, done: assigned > 0 };
    const f = t.focus;
    if (f && !f.picked) {
        return { ...base, title: 'What should they work on?',
            why: 'Pick 1\u20133 skills, like \u201cSpot a scam\u201d or \u201cPause before replying.\u201d We\u2019ll suggest the lesson that teaches them, and it shows first on their Home.',
            go: 'Pick skills', act: 'pick' };
    }
    if (f && f.picked) {
        return { ...base, title: 'Give them one lesson',
            why: f.lab ? `You picked what they\u2019ll work on. <b>${esc(f.lab)}</b> teaches it best. Assign it and it shows first on their Home, under \u201cFrom ${esc(t.teacherName || 'you')}.\u201d`
                : 'Pick one. It shows up first on their Home.',
            go: 'See the lesson', act: 'done' };
    }
    return { ...base, title: 'Give them one lesson',
        why: `Pick one. It shows up first on their Home, under \u201cFrom ${esc(t.teacherName || 'you')},\u201d the moment they join.`, go: 'Show me', ptr: 'assign' };
}

// Is this teacher one who was here before the card (start them at ✓, hidden)? Asked once, the
// first time the card would show for a signed-in teacher on this device.
export function startHidden({ s = {}, t, now = Date.now() }) {
    if (!t || s.tried || s.codeShown) return false;
    if (t.started > 0 && s.reportsSeen) return true;
    return !!(t.firstResultAt && now - t.firstResultAt >= OLD_MS);
}

// THE WHAT'S NEXT CARD (AA-139, NX1, happy path stage 4). It takes the "You're all set" place
// once getting started is behind her: something assigned, a student started, and Reports seen
// (or the Next step card hidden, or her first results a week or more old), and nothing she has
// assigned is still underway (under NX_FINISHED of its students finished, or nobody on it yet).
// It shows ONE lesson, picked by derive.js whatsNext() (the three rules and the why line).
// A teacher back after BACK_MS (14 days) since this device last saw her Home gets the same
// card as "Pick up where you left off".
// in: { mode, asStudent, s: aa_ns_v1, later, t: { assigned, started, firstResultAt, className,
//       items: [{ n, done }] per assigned item }, pick: whatsNext() or null, lastSeen, now }
// out: null or { kicker, back, pick, go: 'Assign to <class>' }
export function underway(items = []) {
    return items.filter((x) => !x.n || x.done < NX_FINISHED * x.n).length;
}
export function nxCard({ mode, asStudent, s = {}, later, t, pick, lastSeen = 0, now = Date.now() }) {
    if (asStudent || later || mode !== 'signed-in' || !t || !pick) return null;
    const results = t.assigned > 0 && t.started > 0;
    const pastStart = !!s.reportsSeen || !!s.hidden || !!(t.firstResultAt && now - t.firstResultAt >= OLD_MS);
    if (!results || !pastStart || underway(t.items)) return null;
    const back = !!(lastSeen && now - lastSeen >= BACK_MS);
    return { kicker: back ? 'Pick up where you left off' : 'What\u2019s next', back, pick, go: `Assign to ${t.className || 'your class'}` };
}
