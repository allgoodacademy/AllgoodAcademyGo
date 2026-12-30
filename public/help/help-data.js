/* THE HELP CENTER'S CONTENT (storyboard: claude/help-center-storyboard-v1.0.md, approved 2026-11-27;
 * rewritten for the Showcase dashboard in SC4 / AA-61 from help-and-playbook-redesign-v1.4.md,
 * approved 2026-12-09).
 *
 * One file for every article, tour and shortcut, read by /help/ and by the ? panel on the
 * dashboard (/help/help.js). Edit words here; nothing else needs to change.
 *
 * ARTICLES
 *   id        stable slug: telemetry and deep links (/help/#a/<id>) use it. Never rename one.
 *   who       'teacher' | 'student' | 'any' (both; today only the policies)
 *   group     the heading it sits under on /help/
 *   title     a "How do I…?" answer, in the words people search with
 *   steps     one sentence each. **Bold** is a button or label exactly as it appears on
 *             screen: scripts/check-help.js fails the build if that text disappears from the
 *             dashboard's source (list a label in `dynamic` when the screen builds it from
 *             parts, e.g. "Assign to these 3").
 *   tip       optional "Good to know" line
 *   tour      optional tour id (TOURS below) -> a "Show me" button
 *   shortcuts optional shortcut ids (SHORTCUTS below) -> "Do it for me" buttons
 *   success   optional success key: the dashboard announces it (ag:track) when the job is
 *             actually done, and help.js records help_success if that happens within
 *             10 minutes of reading this article or touring it. See SUCCESS below.
 *   words     extra search words (what people type that isn't in the title)
 *   links     optional [{ label, href }] under the text: another article ('#a/<id>'), a page on
 *             this site ('/privacy.html#deletion') or a mailto:
 *   policy    true for a rule we keep (below): its steps are shown as paragraphs, not a list.
 *
 * POLICIES (AA-191): the group 'Policies and privacy' is the public, plain-English version of
 * docs/playbook/policies/*.md. It replaced the page at /policies/, whose section anchors are these
 * articles' ids, so /policies/#pro-billing still lands on the right one (firebase.json, help.js).
 * Change a rule in its policy file first, then here. tests/policies.test.mjs holds the words to the
 * policy files, plan-config.js and /privacy.html. Never state a response time for a deletion
 * request: one isn't set (docs/playbook/policies/deletion.md).
 *
 * TOURS: each step rings `target` (a CSS selector on the dashboard, or a list tried in order)
 * and moves on when the person does the thing: clicks something matching `click`, or
 * `done()` becomes true. `miss` is what the card says if the target can't be seen.
 * `also` lists clicks that belong to the step without finishing it (ticking one more name).
 * `mine: true` marks the step that changes something: the tour rings the button and the
 * person presses it; a tour never presses anything. `check` lists the literal strings the
 * dashboard's source must contain for the step's target to exist (scripts/check-help.js).
 *
 * AA-127 (tours that survive real use): when the step's target is under an open dialog,
 *   `inside` { dialog, target, text, dock }: the step is done IN that dialog. The card moves into
 *             it (docked in the flow at the top of `dock`, so it covers no control), says `text`
 *             and rings `target`.
 *   `close`   { dialog, target, text }: that dialog has to close first. The card says `text` and
 *             rings its close control (`target`). Any other dialog over the target gets the same,
 *             with "Close this window first, then carry on."
 *   `pause`   { when, text }: while `when` holds (help.js PAUSE), the tour is paused: no ring, the
 *             card says `text` ({n} = this step, {of} = the number of steps) with Exit tour, and
 *             it resumes at the same step on its own. help_tour records 'pause' and 'resume'.
 *   `done: 'assigned'` moves on when the dashboard announces a saved assignment.
 */

export const SUCCESS = {
    // dashboard event name (ag:track detail.name) -> success key
    content_assigned: 'assign',
    class_created: 'class',
    class_deleted: 'class',
    guide_download: 'guide',
    get_pro_click: 'pro',
    save_code_created: 'save',
    save_google: 'save',
    class_joined: 'join',
    save_code_used: 'device',
};

export const GROUPS = {
    teacher: ['Getting started', 'Your class', 'Pro and guides', 'Students and privacy', 'Policies and privacy'],
    student: ['Getting started', 'Saving your progress', 'More', 'Policies and privacy'],
    any: ['Policies and privacy'],
};
// Shown whole on /help/ whichever tab is picked, and what /policies/ redirects to (/help/#policies).
export const POLICY_GROUP = 'Policies and privacy';

export const ARTICLES = [
    /* ---------- teachers ---------- */
    {
        id: 'first-5-minutes', who: 'teacher', group: 'Getting started', read: '45-second read',
        title: 'Your first 5 minutes: start a class and share the code',
        steps: [
            'Press **Teacher sign in** at the top of the site and sign in with Google or email. The first time, read what we collect, check the box, name your class and press **I agree — continue**.',
            'Your class and its code are in the pill at the top right. Open it and press **Copy**, or **Show the code on screen** for the projector.',
            'Students go to allgoodacademy.com/join and type the code. They don\'t need accounts or email.',
            'Open anything in **Labs**, **Games**, **Simulations** or **Español** and press **Assign…**. Leave **Whole class** picked and press the button at the bottom (**Assign to the whole class**, or **Save to the whole class** if it\'s already assigned).',
            'Open **Class** to see who joined, who is done and who could use a check-in.',
            'Signed up with email? Your password needs at least 12 characters, and we send you a link to confirm your email. Lost it? Press **Email me the link** in **Class**. A new account gets the Friday report only after that.',
            'No one joined after three school days? We send you one short note with your code. Turn these notes off in **Class**, under **Emails from us**.',
        ],
        tip: 'the **?** at the top of every page shows help for that page. Mission Control (your teacher dashboard: the **Class** tab and your class pill) is where your class lives.',
        tour: 'first5', shortcuts: ['copy-code', 'show-code'], success: 'assign',
        words: 'confirm verify email link password length friday report mission control setup start begin new class code join share projector where is',
        dynamic: ['Assign to the whole class', 'Save to the whole class'],
    },
    {
        id: 'assign-whole-class', who: 'teacher', group: 'Getting started', read: '30-second read',
        title: 'Assign work to the whole class',
        steps: [
            'Open anything and press **Assign…**.',
            'Leave **Whole class** picked. Pick a due date, or leave **No due date**.',
            'Press **Assign to the whole class**. It shows on every student\'s Home under "From" your name, including students who join later.',
            'To change it or take it off, open it again and press **Edit** (then **Remove assignment** to take it off).',
            'Planning a whole unit? In **Class**, press **Assign several**.',
        ],
        tip: 'After your first results, the What\'s next card suggests a lesson. It says why it picked it.',
        shortcuts: ['open-assign-several'], success: 'assign',
        words: 'assign homework give lesson unit several many bulk unassign remove due date deadline next what next suggestion',
        dynamic: ['Assign to the whole class'],
    },
    {
        id: 'class-focus', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Tell us what your class is working on',
        steps: [
            'On Home, the Next step card asks **What should they work on?** Press **Pick skills**. (Already set? Press **Change** on the "is working on" strip.)',
            'Pick up to 3 skills, like "Spot a scam" or "Pause before replying". Not sure? Press **Not sure yet**. Telling us what the class is (subject and grades) is optional.',
            'Press **Save and suggest a lesson**. We show the Lab that teaches what you picked. Press **Assign to** your class, or **Look inside** first.',
            'Your students see "wants you to work on" with your name at the top of **Up next**, the first row on their Home, with those skills in their own words. Everything else stays open to them.',
        ],
        success: 'assign',
        words: 'focus skills goals working on this term pick skills class type subject grades suggest lesson what should they work on',
        dynamic: ['Assign to'],
    },
    {
        id: 'assign-group', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Assign to one student or a group',
        steps: [
            'Open anything and press **Assign…**, then **Choose students**. Tick names, or use a quick pick: **Could use a check-in** or **Haven\'t started**.',
            'Or start from the students: in **Class** → **Students**, tick names and press **Assign something to these** students. Open anything; they\'re already ticked.',
            'From one student\'s panel, press **Assign something to** them.',
        ],
        tip: 'their work adds to what the whole class has. Nobody else\'s list changes.',
        tour: 'group', shortcuts: ['open-students'], success: 'assign',
        words: 'individual one student small group differentiate extra intervention just for choose students',
        dynamic: ['Assign something to these'],
    },
    {
        // AA-136 (GC1): Share to Google Classroom, Level 1 (Google's share button, no Google sign-in).
        id: 'google-classroom', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Post a lesson in Google Classroom',
        steps: [
            'Assign it as usual. When the sheet says it\'s assigned, press **Also post it in Google Classroom**. Or, on any lesson\'s page, press **Share to Google Classroom**.',
            'Google Classroom opens in a new window. Pick your class, then post it as an assignment or material.',
            'Students open the post, type a nickname if it asks, and land straight in the lesson. The link carries your class code, so nobody types it.',
            'The post already says what students will do, the skills they\'ll practise and one question to talk about in class. Each lesson has its own.',
            'If your browser blocks the Google window, we say so and show **Copy link for Classroom**. Press it and paste the post and link into a Classroom assignment yourself.',
        ],
        tip: 'students don\'t need a Google account, and we never see their Google details. They join with a nickname, like always.',
        success: 'assign',
        words: 'google classroom share post stream assignment link gc google drive chromebook',
    },
    {
        id: 'watch-answer-videos', who: 'teacher', group: 'Your class', read: '45-second read',
        title: 'Watch + Answer videos',
        steps: [
            'Open **Videos** and pick an episode. Each video stops a few times for a question students answer by tapping. Nobody types anything.',
            'Press **Assign…** and choose **How should students use it?** **Answer to finish** (the default): students can\'t skip ahead of a question, and it counts as finished once they\'ve watched it and answered every stop. **Just watch**: no stops; it\'s finished at 95% watched. **Students choose**: they pick **Just watch** or **Watch + think**, and can skip any stop.',
            'To watch together, press **Present to class**. It opens full screen with big controls. On a check, press **Show the answer** when the room is ready, then **Continue the video**. Nothing is saved for students.',
            'In **Class** → **Reports**, open the video to see who finished, how far the class watched, and each stop\'s answers. Each stop has a question to **Talk about it tomorrow**.',
        ],
        tip: 'the class\'s answer bars show on a student\'s screen only once 5 or more classmates have answered, and never with a name.',
        words: 'video videos watch answer stops questions present projector full screen captions transcript brain episode series just watch',
        dynamic: ['Talk about it tomorrow'],
    },
    // AA-188 (TL1): the live kit (docs/live-kit.md). Its labels are in /js/live-board.js.
    {
        id: 'teach-live', who: 'teacher', group: 'Your class', read: '1-minute read',
        title: 'Teach a lesson live',
        steps: [
            'Open **The Dig**, **Privacy & Security**, **Reading the Room**, **Conflict Has a Winner**, **Money as a Skill**, **What Did You Just Tell It?**, **Talking Through Conflict**, any **Math with Jodi** lesson, a booth of **The Figure-It-Out Fair**, a Spanish story (**La Habana**, **La selva**, **El Mundial** or **El Viaje**) or **Español, Level 1** and press **Teach it live** (in Español, Level 1, it says **Teach Week 1 live**). In Talking Through Conflict, pick a level first. If you have more than one class, pick one, then press **Open the lobby**. Put this screen on your board.',
            'Students already in your class press **Join now** on their Home. Anyone else goes to allgoodacademy.com/join and types the code on the board. In The Dig, they read a warm-up wall on their own screen while they wait. In a Spanish story, each one does **Embarque**, four quick questions on their own. In Español, Level 1, each one picks a traveler. Press **Launch** when they\'re in.',
            'Read each case together (in a Spanish story, watch it on the board: it stops at each question). If there\'s something to tap on the board, do that with the class, then press **Open the vote**. Students tap an answer on their own device, and the board counts how many have answered. Press **Show answers** once 5 have.',
            'To see who has answered, sign in on your phone or in a second window and open **Class** → **Live now**. It shows who has answered and who the class is waiting on, never what anyone picked. Keep it off the board.',
            'If the room is split, press **Talk it over, 1 minute**, then **Vote again**. The board shows both votes. Press **Show the answer** (**Check the rock** in The Dig, **Show the best answer** in the Real World Ready labs and What Did You Just Tell It?, **Hear what they say back** in Talking Through Conflict, where no line is right or wrong) when you\'re ready to move on.',
            'Few devices, or none? Press **Count hands** and type how many raise a hand for each answer.',
            'Press **Let them finish on their own** any time: the lesson opens on each device at the next case. The last case is always each student\'s own work (Monday, in What Did You Just Tell It?; **Aduana**, in a Spanish story, and Caridad\'s house too in La Habana; ten questions of their own, in Math with Jodi; the ribbon round, in The Figure-It-Out Fair; the first practice day, in Español, Level 1).',
            'Press **Play the debrief** once they\'ve finished the last case (Red Mesa in The Dig, Case 6 in a lab, Monday in What Did You Just Tell It?). Press **End class** when you\'re done.',
            'The board ends on **Mission complete** and the one thing to remember. Your class counts, and one case to look at again, are in **Live now**, and later in **Class** → **Reports**, under the lesson\'s name.',
        ],
        tip: 'the board only ever shows counts, never a name, and nobody but the student sees what they picked. If your computer reloads or sleeps, open the lesson again and press Back to your live class.',
        words: 'live math with jodi figure it out fair reasoning booth la habana la selva el mundial el viaje spanish story historia español ser estar singular plural past tense preterite imperfect teach together whole class board projector vote poll answers join code hands clicker kahoot talk discuss the dig privacy security lab passwords scams data privacy week real world ready reading the room conflict has a winner money as a skill no devices raise hands who answered waiting names private phone second screen mission control',
        dynamic: ['Teach Week 1 live', 'Launch', 'Live now', 'Mission complete', 'The Dig', 'Privacy & Security', 'Reading the Room', 'Conflict Has a Winner', 'Money as a Skill', 'Open the vote', 'Talk it over, 1 minute', 'Check the rock', 'Show the answer', 'Show the best answer', 'Hear what they say back'],
    },
    {
        id: 'present-mode', who: 'teacher', group: 'Your class', read: '20-second read',
        title: 'Show a lesson on the board (Present mode)',
        steps: [
            'Sign in as a teacher and open a simulation, a Skills Lab or a Spanish story. Press **Present** on its page (**Show on screen** for ¿Ser o estar?, **Presentar en clase** for an Estampa).',
            'Everything gets bigger for the projector. Ask the class to vote with their hands, then show the answer.',
            'Press **Present mode** again to leave it.',
        ],
        tip: 'only teachers see Present mode, and it never saves anything as a student\'s work. To have students answer on their own devices, use Teach it live in The Dig, Privacy & Security, What Did You Just Tell It?, Talking Through Conflict, Math with Jodi, The Figure-It-Out Fair, La Habana, La selva, El Mundial, El Viaje, Español, Level 1 or a Real World Ready lab.',
        words: 'present presentar projector board full screen smartboard whole class show on screen show of hands',
        dynamic: ['Present mode'],
    },
    // AA (2026-12-29): /js/open-view.js, docs/open-view.md.
    {
        id: 'open-everything', who: 'teacher', group: 'Your class', read: '20-second read',
        title: 'Open any case, week or level yourself',
        steps: [
            'Sign in as a teacher and open the lesson. Every case, week and level is open to you, in any order: the labs with Cases, Take the Bait, and Español, Level 1.',
            'In a lab, press the menu at the top and pick any Case.',
            'Press **See it as a student** to see the locks your students see. Press **Back to teacher view** to open everything again.',
        ],
        tip: 'looking around never counts. Nothing is marked done, and it never shows in your students\' numbers.',
        words: 'teacher view unlock locked lock case cases week weeks level levels preview skip ahead jump see as a student look around plan',
        dynamic: ['See it as a student', 'Back to teacher view'],
    },
    {
        id: 'see-where-stuck', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'See where your class got stuck',
        steps: [
            'Open **Class** → **Reports** and pick an assignment.',
            'The top card is **Worth five minutes tomorrow**: the one thing worth reteaching, with the real question and the answer most students picked. It\'s built from what your class picked, not written by AI.',
            'Below it: the evidence (for Spanish stories, the before-and-after check), then each student. The Digital Decisions Challenge shows which topics each student finished; it counts as finished at all 28 situations.',
            'Press **Download gradebook CSV** to take it to your gradebook. It holds only what the report shows.',
        ],
        shortcuts: ['open-reports'],
        words: 'reports data results scores progress drill down analytics stuck struggling check in reteach gradebook csv export who finished',
    },
    // MH1 (AA-138): the teacher check-in card (public/mission-control/checkin.js).
    {
        id: 'teacher-checkin', who: 'teacher', group: 'Your class', read: '20-second read',
        title: 'The "How did it go?" card',
        steps: [
            'Once half your class finishes a module, or its due date passes, a small card at the top of **Class** asks how it went.',
            'We ask one quick question at a time, never more than once a week.',
            'Tap an answer and press **Send**, or press **Not now**. Nothing is blocked while you decide.',
        ],
        tip: 'it goes straight to the person who builds the modules. Please don\'t include student names in the note.',
        words: 'check in check-in survey feedback question how did it go level too hard easy assign again length too long opinion',
    },
    {
        id: 'skills-labs', who: 'teacher', group: 'Your class', read: '20-second read',
        title: 'What a Skills Lab is, and how to use one',
        steps: [
            'A Skills Lab is a short lesson with Jodi: getting things done, or making decisions. About 10 minutes a level (our estimate).',
            'Find them on **Home**, in the **Skills Labs** row, or in **Labs**. Press **Assign…** like anything else.',
            'Students practice in one story, then try a new story on their own. Finished levels and badges are there when they come back.',
            'To see results, open **Class**, then **Reports**, then **Skills Labs**. It shows how many got each part right on the first try, on their own.',
        ],
        tip: 'to teach one to the whole class, open it and press **Present mode**. Nothing you do there is saved.',
        words: 'skills lab start it plan it finish it dominoes levels executive function getting things done organize make the call balloon decisions decide choices',
    },
    {
        id: 'math-with-jodi', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Find one math skill with Math with Jodi',
        steps: [
            'On **Home** or in **Labs**, find **Jodi\'s Schoolhouse**, our row for core subjects. Press **Math with Jodi**, or go straight to a level like Fractions.',
            'Type a skill in the search box, like factors or equivalent fractions, and open the lesson. Each result says what it teaches. Nothing is locked.',
            'To send one lesson or a whole level, press **Details** on the card, then **Link to a level or one lesson**. Each one says what it teaches. Press **Copy link** and paste it wherever your class gets its work. No sign-in is needed.',
            'Already on the lesson? Press **Copy the link to this lesson**.',
            'To teach the whole class, press **Teach it live** on the lesson. The lesson goes on your board, each student answers two questions on their own device, and then they practice alone. We think it takes about 10 minutes. No devices, or no class yet? The board counts raised hands.',
            'For paper, press **Paper sheet**, then **Download this sheet**. The answer key prints with it.',
            'In Level 1, Jodi says her part of the lesson out loud. Press the speaker at the top to turn her voice off or on. Her words are always on the screen.',
            'See something wrong? Press the flag at the top of any question and pick what looks off. It sends us that exact question, with no name and nothing typed.',
        ],
        tip: '**Assign…** gives the class all of Math with Jodi. In **Class**, then **Reports**, then **Jodi\'s Schoolhouse**, you see how many lessons each student practiced in each level.',
        words: 'math jodi schoolhouse core subject level voice speaker sound listen read aloud practice skill fractions decimals percent ratios equations slope factors multiply divide integers geometry worksheet printable paper answer key one student stuck wrong question report flag link board teach live together vote raise hands whole class grade 3 4 5 6 7 8',
    },
    {
        id: 'whole-computer', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Teach computer basics with The Whole Computer',
        steps: [
            'Open **The Whole Computer** and press **Assign…**. It has six levels, about 10 minutes each (our estimate), then one big job that uses everything.',
            'Students who already know some of it can take the **Quick check** first. It gives stickers for what they know. It never marks a level finished for you.',
            'To send the class to one level, open **Link to one level** and press **Copy link**. Paste it wherever your class gets its work.',
            'To see results, open **Class**, then **Reports**, then **Simulations**. You see which levels each student has and what they got right on the first try. Finished means the big job is done.',
        ],
        tip: 'it works by touch and by keyboard. On a shared laptop with no sign-in, the next student presses "Not you? Start over".',
        words: 'computer basics chromebook laptop tabs files download copy paste email attach turn in google classroom slides technology skills beginner level link quick check',
    },
    {
        id: 'your-move', who: 'teacher', group: 'Your class', read: '30-second read',
        waits: 'your-move',
        title: 'Use Your Move, the decision-making game',
        steps: [
            'Find **Your Move** on **Home**, right after Skills Labs. It has five short levels, 5 to 8 minutes each (our estimate). Any level works first. Save Level 5 for last.',
            'Press **Assign…** on a level. Then pick that level or **The whole game**.',
            'To play it with the class, press **Present**. The films fill the screen, and every choice waits for the class. Nothing is saved.',
            'To see results, open **Class**, then **Reports**. You see which levels each student finished, and what they got right on the first try with no help.',
        ],
        tip: 'which move a student plays is never marked right or wrong. The report leaves it out.',
        words: 'your move decisions decide choices choose cards levels price plan present social emotional advisory',
    },
    {
        id: 'espanol-n1-u1', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Use Español, Level 1',
        dynamic: ['Para imprimir', 'Teach Week 1 live', 'Say it in Spanish', 'See it as a student'],
        steps: [
            'Open **Español**. **Español, Level 1** is first, one card with a stop for each of its ten units. Two units are open: Unit 1, **¡Hola!**, and Unit 2, **Números y fechas**. The rest say **Not open yet**. Press a stop to see that unit, then **See the course** for its skills, weeks and standards. Each unit is four weeks, about an hour a week (our estimate). You don\'t have to speak Spanish. Students hear every line.',
            'Press the unit\'s stop, then **Assign**. You assign one unit at a time. A student can start Unit 2 without finishing Unit 1. Students follow the path down the page, one week at a time. When you\'re signed in as a teacher, every week is open to you, in any order, and nothing you do there is saved. Press **See it as a student** to see the locks.',
            'To teach Unit 1\'s Week 1 with the whole class, open the course and press **Teach Week 1 live**, in the yellow Week 1 band. It takes about 35 minutes (our estimate). The class votes four times, trades names with a partner, then practices alone. The page says all the Spanish. The free two-page guide is on **For teachers**.',
            'In Unit 2, press **Say it in Spanish**, in **See the course** or at the top of the path. Tap a classroom phrase to hear it, then use it with your class. Only teachers see it.',
            'For Unit 1, print the week\'s worksheets: in **See the course**, or on the path, under **Para imprimir**, open the week\'s workbook. In Unit 2, students write and draw in any notebook. Speaking and writing happen off the screen, with you or a partner.',
            'Practice is four short days a week, about 5 minutes each. Students can do one new day per calendar day. One finished day opens the next week.',
            'To see results, open **Class**, then **Reports**, then **Español**. You see the stops each student finished, their practice days, and what they got right on the first try in the checkpoint at the end.',
        ],
        tip: 'only the checkpoint shows what a student can do. Practice and stories never count against anyone.',
        words: 'teach live whole class vote guide spanish español course curso level 1 beginner unit unidad hola unit 2 unidad 2 números numeros fechas numbers dates birthday age days calendar phrases classroom say pronounce notebook worksheets workbook print practice checkpoint weeks homeschool cursos standards actfl',
    },
    {
        id: 'talking-through-conflict', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Teach Talking Through Conflict',
        steps: [
            'Open **Talking Through Conflict** and press **Assign…**. It has five levels, about 5 minutes each (our estimate). Students can play them in any order.',
            'To send the class to one level, open **Link to one level** and press **Copy link**.',
            'To run it with the class, press **Teach it live** and pick a level. Everyone votes on what they\'d say first, then the board plays the conversation on. No line is marked right or wrong.',
            'To see results, open **Class**, then **Reports**, then **Simulations**. You see which levels each student played and what they got right on the first try.',
        ],
        tip: 'no devices? Press **Count hands** in the live lesson, or use **Present**.',
        words: 'conflict resolution friends group project feedback argue sel speak up middle school high school talk',
    },
    {
        id: 'more-classes', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Run more than one class (switch, rename or delete)',
        steps: [
            'Open the class pill at the top right. Pick a class to switch.',
            'Choose **New class** to add one. More than one class is part of Pro.',
            'Choose **Rename this class** or **Delete this class** for the class you\'re in.',
        ],
        tip: 'Deleting asks you to type the class code, then removes the class, its roster, rubric marks and class reports. Students keep their own accounts and work. You can delete any class, even your only one, then make a new one right away. If you delete your free class and have others, one of them becomes your free class. If the page says **The class was deleted** and asks you to reload, press **Reload**: the class is gone and your next one opens.',
        success: 'class',
        words: 'section period another second multiple switch rename delete remove class pill',
    },
    // RM1 (AA-187): Remove from class (public/mission-control/teacher.js).
    {
        id: 'remove-student', who: 'teacher', group: 'Your class', read: '20-second read',
        title: 'Remove a student from your class',
        steps: [
            'Open **Class** → **Students**.',
            'Press the three dots (⋯) at the end of the student\'s row, then **Remove from class**.',
            'Press **Remove**. They leave your list and reports.',
        ],
        tip: 'Removing a student doesn\'t delete anything they\'ve done. They keep their account, progress and badges, and they stay in any other class. They can join again with your class code. Work you assigned just to them and your rubric marks on them don\'t come back. If a parent wants their child\'s data deleted, email learning@allgoodacademy.com.',
        shortcuts: ['open-students'],
        words: 'kick out wrong student take off roster list left moved unenroll drop duplicate twice extra name',
    },
    {
        // AA-192 (PO1). Never says who asked, here or on the dashboard.
        id: 'activity-off', who: 'teacher', group: 'Your class', read: '20-second read',
        title: 'What "Activity details are off" means',
        steps: [
            'Open **Class** → **Students**. The note is on that student\'s row.',
            'Press their name. You see the work they finished, and nothing about answers or time.',
            'Keep assigning as usual. Lessons work the same for them.',
        ],
        tip: 'we don\'t record this student\'s answers, time or visits. They\'re never marked **Quiet** or **Needs support** because of it, and they can\'t earn skill badges or leave star ratings or thumbs. We can\'t say who asked or why.',
        shortcuts: ['open-students'],
        words: 'activity details off tracking parent privacy opt out no data missing answers time blank dash student',
    },
    {
        // AA-186 (IC1): the sheet is /dashboard/invite.js.
        id: 'invite-colleague', who: 'teacher', group: 'Your class', read: '30-second read',
        title: 'Share a lesson with another teacher',
        steps: [
            'Open your profile menu at the top right and press **Invite a colleague**.',
            'Your message is ready, with a lesson to try. Change anything you like.',
            'Press **Copy message**, then paste it into an email or a message. On a phone you can also press **Share…**.',
        ],
        tip: 'you send it yourself. We never ask for your colleague\'s email, and the message says nothing about your class or students.',
        words: 'invite colleague friend coworker another teacher share send recommend tell refer link email message',
    },
    {
        id: 'new-semester', who: 'teacher', group: 'Your class', read: '1-minute read',
        title: 'Start a new semester',
        steps: [
            'Open the class pill at the top right and choose **Start a new semester**. In January and in August and September, Home also asks: press **Start fresh**.',
            'Press **Download my results**. You get one file with each student, each lesson you assigned, whether they finished, and how many they got right on the first try. It opens in Excel and Google Sheets.',
            'Name the new class. On Pro, press **Make the new class**: your old class stays. On the free plan, type the old class code and press **Replace my class**.',
            'Press **Assign** on a first lesson, then **Show the code on screen**. Students join with the new code.',
        ],
        tip: 'On the free plan the old class goes, with its reports, and its code stops working, so save your results first. Students keep their own work. If you shared lessons in Google Classroom, those posts have the old code: share them again. Happy with the class you have? Press **Keep my class** and we won\'t ask again until next semester.',
        success: 'class',
        words: 'new semester term year january august fresh start over reset class archive export download results csv spreadsheet excel google sheets grades save new code keep my class replace',
    },
    {
        id: 'pro', who: 'teacher', group: 'Pro and guides', read: '30-second read',
        title: 'Pro: what you get and how to pay',
        steps: [
            'Free: 1 class, and Mission Control shows the first 30 students. Every student can still join and play, and everyone\'s progress is saved.',
            'Pro is $49 a year or $7.17 a month: unlimited classes and students, every facilitator guide, and a CSV export of every choice. Yearly is the better value if you teach all year.',
            'Open your avatar menu and press **Plan & billing**. Choose **Yearly** or **Monthly**, then press **Get Pro**. Pro turns on by itself once you\'ve paid.',
            'Cancel any time from **Plan & billing**. That\'s also where you switch between monthly and yearly. You keep Pro until the end of the month or year you\'ve paid for.',
            'Paying by school invoice or purchase order? Email learning@allgoodacademy.com.',
        ],
        links: [{ label: 'Our refund rules', href: '#a/pro-billing' }],
        success: 'pro',
        words: 'price cost pay buy upgrade subscription invoice purchase order receipt plan free limit monthly yearly cancel renewal billing mission control pro',
    },
    {
        id: 'guides', who: 'teacher', group: 'Pro and guides', read: '20-second read',
        title: 'Download the facilitator guides',
        steps: [
            'Open **For teachers** at the top of the page. **Teaching guides** has a row for each lesson with a guide.',
            'With Pro, press **Download**. Free guides open on Teachers Pay Teachers, or as a PDF.',
            'You can also open any lesson: its guide is on its page.',
        ],
        tip: 'only guides that exist are listed. New ones appear there when they\'re ready.',
        links: [{ label: 'Open For teachers', href: '/for-teachers/' }], success: 'guide',
        words: 'playbook for teachers standards sub plan facilitator guide lesson plan pdf download teachers pay teachers tpt answer key',
    },
    {
        id: 'lost-progress', who: 'teacher', group: 'Students and privacy', read: '30-second read',
        title: 'A student lost their progress',
        steps: [
            'A student\'s progress lives on the device they used, until they save it.',
            'If they saved with a code: on the new device, go to allgoodacademy.com, choose **I have a save code** and type it.',
            'If they saved with Google: on the new device, sign in with **Continue with Google**.',
            'If they never saved: their progress is still on the first device. Have them open their dashboard there, press their initial at the top right, and choose **Save my progress**.',
        ],
        tip: 'The best fix is ahead of time: ask students to save once, on day one.',
        words: 'lost progress missing gone reset new computer chromebook save code recover',
    },
    {
        id: 'privacy', who: 'teacher', group: 'Students and privacy', read: '30-second read',
        title: 'What you can see about your students, and what you can\'t',
        steps: [
            'You see the name each student chose (a first name or a nickname), what they finished, their scores, and their step-by-step choices on the work in your class.',
            'You see when they were active and for how long.',
            'You can add a due date; students see it on the card.',
            'The gradebook CSV holds only what your reports show: never anything a student typed.',
            'You never see a student\'s email, on screen or in a file you download. You never see another teacher\'s class.',
            'Allgood Academy has no ads, and student data is never sold or shared.',
        ],
        words: 'privacy data ferpa coppa safe what can i see student information parents gradebook csv due date',
    },
    {
        id: 'principal-it', who: 'teacher', group: 'Students and privacy', read: '20-second read',
        title: 'My principal or IT asked about Allgood Academy',
        steps: [
            'Send them one link: allgoodacademy.com/for-schools/. It takes about two minutes to read.',
            'For your principal, it says what Allgood Academy is, what it costs, what we keep about students and how to ask us to delete it.',
            'For IT, it lists every web address to allow, what each one is for, and which ones are optional.',
            'Prefer paper? Open the page and press **Print**. It fits on two black-and-white pages.',
            'Is there a question it doesn\'t answer? Email learning@allgoodacademy.com.',
        ],
        words: 'principal administrator admin it tech department school network filter blocked allow whitelist allowlist unblock firewall web address domain url district approve approval permission cost safe chromebook',
        dynamic: ['Print'],
    },
    {
        id: 'message-us-teacher', who: 'teacher', group: 'Getting started', read: '15-second read',
        title: 'Send us a message',
        steps: [
            'Press the speech-bubble button at the top right.',
            'Press **Write to the team**, type your note and press **Send**. A real person reads every one.',
            'Comms then shows **Your note reached HQ**. We can\'t reply in Comms, so if you need an answer, email learning@allgoodacademy.com.',
        ],
        tip: 'only teachers have this button. Students can\'t message us, and nothing you write here reaches a student.',
        shortcuts: ['open-comms'],
        words: 'message contact help question bug problem report feedback note hq comms email support',
    },
    // WL1 (AA-89): the 3-step tour a new teacher gets after "I'm a teacher" on the welcome card,
    // kept here so it can be played again.
    {
        id: 'teacher-tour', who: 'teacher', group: 'Getting started', read: '3-step tour',
        title: 'Take the 3-step teacher tour',
        steps: [
            'Home shows the same Labs and games your students see, plus Assign buttons that only you get. Open anything to try it the way a student would.',
            '**Class** is Mission Control: your class code, what you\'ve assigned, and who\'s quiet or needs support.',
            'When you\'re ready, press **Make my free class** at the top. It takes about a minute: sign in with Google or email, name your class, get a code.',
        ],
        tip: 'New here? The Next step card at the top of Home walks you through it, one step at a time. In the teacher preview, tap **See it as a student** to see exactly what students get.',
        tour: 'teacher-welcome',
        words: 'tour welcome preview look around new teacher start show me first time student view as a student',
    },

    /* ---------- policies: everyone (AA-191; see POLICIES at the top) ---------- */
    {
        id: 'student-data', who: 'any', policy: true, group: 'Policies and privacy', read: '20-second read',
        title: 'Student data: what we keep and for how long',
        steps: [
            'Students never need an account. Student data is never sold, and we never show ads. We don\'t knowingly collect personal information from a student under 13 beyond a first name or nickname they choose, and that\'s optional.',
            'Each month, we automatically delete student records that haven\'t been used in the past 2 years. After that we keep only anonymous totals, which can\'t be traced back to any student.',
        ],
        links: [{ label: 'The detail, in the Privacy Policy', href: '/privacy.html#retention' }],
        words: 'policy policies privacy retention how long keep sold sell ads advertising under 13 children kids parent safe',
    },
    {
        id: 'deleting-data', who: 'any', policy: true, group: 'Policies and privacy', read: '15-second read',
        title: 'Ask us to delete data',
        steps: [
            'A student, parent or teacher can ask us to delete a student\'s data by emailing learning@allgoodacademy.com. We delete everything tied to that student and confirm by reply. You don\'t need an account to ask, and you don\'t need to say why.',
        ],
        links: [
            { label: 'Email a deletion request', href: 'mailto:learning@allgoodacademy.com?subject=Data%20deletion%20request' },
            { label: 'What to include, in the Privacy Policy', href: '/privacy.html#deletion' },
        ],
        words: 'policy delete data deletion deleting erase remove records request parent child privacy account',
    },
    {
        id: 'accessibility', who: 'any', policy: true, group: 'Policies and privacy', read: '15-second read',
        title: 'Accessibility',
        steps: [
            'Everything we build must meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA, and we aim for 2.2 AA. If you hit a barrier, email learning@allgoodacademy.com and we\'ll fix it or offer another way in.',
        ],
        links: [{ label: 'Email us about a barrier', href: 'mailto:learning@allgoodacademy.com?subject=Accessibility%20barrier' }],
        words: 'policy accessible wcag ada screen reader keyboard captions disability barrier accommodation contrast',
    },
    {
        // A teacher's article: a student's dashboard never brings up Pro. /help/ shows it to everyone.
        id: 'pro-billing', who: 'teacher', policy: true, group: 'Policies and privacy', read: '20-second read',
        title: 'Pro billing and refunds',
        steps: [
            'Pro is an optional plan for teachers; learning is free for students. Pro is $49 a year or $7.17 a month. Try it for 30 days, and if it isn\'t right, we refund your first payment in full, no questions asked (once per teacher).',
            'Cancel any time and Pro runs to the end of the month or year you paid for. If your yearly plan renews and you haven\'t used Pro since, email us within 30 days of the renewal and we\'ll refund it. Otherwise payments aren\'t refunded, but write to us anyway and we\'ll always look.',
        ],
        links: [
            { label: 'Email us about a refund', href: 'mailto:learning@allgoodacademy.com?subject=Pro%20refund' },
            { label: 'How to pay, cancel or switch plans', href: '#a/pro' },
        ],
        words: 'policy refund refunds money back cancel cancellation renewal renew charge charged billing price cost',
    },
    {
        id: 'ai', who: 'any', policy: true, group: 'Policies and privacy', read: '10-second read',
        title: 'How we use AI',
        steps: [
            'I set the vision, and AI tools help me build it. I check research claims and anything about student safety, and I play every new lesson through once. AI never chats with your students or grades anyone.',
        ],
        links: [{ label: 'About Allgood Academy', href: '/about/#ai' }],
        words: 'policy ai artificial intelligence chatgpt claude human review generated',
    },
    /* ---------- students ---------- */
    {
        id: 'join', who: 'student', group: 'Getting started', read: '20-second read',
        title: 'Join your class',
        steps: [
            'Go to allgoodacademy.com/join, or press your initial at the top right and choose **Join a class**.',
            'Type the class code your teacher gives you.',
            'Use your first name or a nickname. No last names.',
        ],
        tip: 'In two classes, like math and advisory? Join each one with its own code. You stay in both, and each teacher sees the name you typed for their class. Joined the wrong class? Leave it on your profile, then join with the right code.',
        success: 'join',
        words: 'join class code teacher enter two classes second another advisory',
    },
    {
        id: 'find-assigned', who: 'student', group: 'Getting started', read: '10-second read',
        title: 'Find what your teacher assigned',
        steps: [
            'It\'s the first row on **Home**: **From your teacher**. If there\'s a due date, it\'s on the card.',
            'In more than one class? Each teacher has their own row, with their name on it.',
        ],
        words: 'assigned homework teacher todo what do i do where due',
        dynamic: ['From your teacher'],
    },
    {
        id: 'challenge-topics', who: 'student', group: 'Getting started', read: '15-second read',
        title: 'Do a Challenge one topic at a time',
        steps: [
            'Open the Digital Decisions Challenge or the Real World Ready Challenge and press a topic. Each one is 7 or 8 situations, about 8 to 10 minutes (our estimate).',
            'When a topic is done, go on to the next one or stop. Stopping is fine: your place is saved.',
            'When you come back, press the button to pick up where you left off. Each topic says how far you got.',
            'The full result and the badge need every topic.',
        ],
        words: 'digital decisions real world ready challenge topic topics start stop resume where i left off how long minutes 28 situations scenarios badge',
    },
    {
        id: 'save', who: 'student', group: 'Saving your progress', read: '30-second read',
        title: 'Save your progress',
        steps: [
            'Press your initial at the top right, then **Save my progress**.',
            'Answer one question about your age. Either answer is fine.',
            'Type your first name or a nickname, then press **Get my save code**.',
            'Take a photo of your code or write it down. Then press **I saved it**.',
        ],
        tip: 'Your save code is the only way to get your progress on a different computer. We can\'t email it to you.',
        tour: 'save', success: 'save',
        words: 'save progress code keep account lose',
        dynamic: ['I saved it'],
    },
    {
        id: 'other-device', who: 'student', group: 'Saving your progress', read: '20-second read',
        title: 'Open your progress on another computer or device',
        steps: [
            'On the new device, go to allgoodacademy.com.',
            'When it asks **Have you used Allgood Academy before?**, choose **Yes, I have a save code** and type your code. It looks like WORD-WORD-WORD-1234.',
            'Got a class code? Type it next. You join as the same student, so your teacher sees one of you.',
            'Saved with Google instead? Press **Continue with Google**.',
        ],
        success: 'device',
        words: 'another new different computer device home chromebook phone tablet login sign in code',
    },
    {
        id: 'sign-out', who: 'student', group: 'Saving your progress', read: '15-second read',
        title: 'Sign out on a shared computer',
        steps: [
            'Press your initial at the top right, then **Sign out on this device**.',
            'If you haven\'t saved yet, it asks you to save first.',
        ],
        words: 'sign out log out shared computer leave',
    },
    {
        id: 'world', who: 'student', group: 'More', read: '20-second read',
        title: 'Step into the world',
        steps: [
            'On **Home**, press **Step into the world**. Drag the map or use the arrows, then press a place to see what\'s there.',
            'Rather read a list? Press **List**. Everything on the map is in it.',
            'Short true stories are under **People you’ll meet** on Home and on the map. Pick what you\'d do or say. There\'s no score, and nobody sees what you pick.',
            'Want the view from space? Press **See it from space** on Home.',
        ],
        words: 'world map space globe earth stories people meet true story travel places schoolhouse list fly',
        dynamic: ['Step into the world', 'See it from space', 'List'],
    },
    {
        id: 'badges', who: 'student', group: 'More', read: '15-second read',
        title: 'Earn badges',
        steps: [
            'Press your initial at the top right, then **My badges**. Or open **My skills** on Home and press **See my badges**.',
            'Milestone badges are for finishing things: lessons, games, whole Lab Packs, Challenges, historias and videos.',
            'Every badge says how to earn it, right on the badge. Missed a skill? Some give you a new question on another day.',
        ],
        words: 'badges awards earn unlock see all profile',
    },
    {
        id: 'skills-and-badges', who: 'student', group: 'More', read: '20-second read',
        title: 'Skills and badges',
        steps: [
            'On **Home**, press **My skills**. Switch between **Chart**, **Growth** and **Cards** to see your skills three ways. Press an area, then a skill, to read what it means and see its next lesson.',
            'Press **Help me pick a mission** to choose a skill to work on. **Start** opens the lesson for it. If you\'re in a class, your teacher can see your mission. You can change or remove it any time.',
            'You earn a skill badge when you get the skill right on the first try in two different lessons, like a Lab and its Challenge. After one, it says **On its way · 1 of 2 lessons**.',
            'Missed one? For some skills a new question opens the next day. Press **Try it again**, on Home or in **My skills**. Get it right and it counts for the lesson you missed.',
            'A skill that\'s On its way or Not yet has a button to the lesson where you can show it next.',
            'A **Badge earned** stays yours for good. Finishing things earns milestone badges, never a skill badge. Your badges aren\'t a grade.',
        ],
        words: 'mission goal goals pick a mission chart growth cards can say skills my skills my badges badge milestone shown on its way not yet next lesson first try try it again missed wrong second chance new question tomorrow',
        dynamic: ['Try it again', 'Help me pick a mission', 'My skills', 'See my badges', 'Start', 'Chart', 'Growth', 'Cards'],
    },
];

/* "On this page": which articles the ? panel ("Help on this page") shows first, by Showcase
   tab. For a teacher, the Class tab's sections count as their own pages: class (Overview),
   students and reports. */
export const ON_VIEW = {
    teacher: {
        home: ['first-5-minutes', 'assign-whole-class', 'see-where-stuck'],
        class: ['see-where-stuck', 'assign-group', 'more-classes', 'new-semester'],
        students: ['assign-group', 'remove-student', 'lost-progress', 'privacy'],
        reports: ['see-where-stuck', 'assign-group', 'privacy'],
        labs: ['assign-whole-class', 'assign-group'],
        games: ['assign-whole-class', 'assign-group'],
        sims: ['teach-live', 'present-mode', 'assign-whole-class', 'assign-group'],
        espanol: ['present-mode', 'assign-whole-class', 'assign-group'],
        videos: ['watch-answer-videos', 'assign-whole-class', 'assign-group'],
    },
    student: {
        home: ['find-assigned', 'save', 'join'],
        profile: ['save', 'badges', 'sign-out'],
        labs: ['find-assigned', 'challenge-topics'], games: ['find-assigned'], sims: ['find-assigned'], espanol: ['find-assigned'], videos: ['find-assigned'],
    },
};

/* "Do it for me": only things that change nothing. Never assign, delete, pay or sign out.
   `click` is one selector or a list pressed in turn; `view` is the tab (or Class section)
   to open first. */
export const SHORTCUTS = {
    'copy-code': { label: 'Copy my class code', who: 'teacher', click: ['#sc-cls-btn', '#sc-clsmenu [data-t="copy"]'], check: ['id="sc-cls-btn"', 'data-t="copy"'] },
    'show-code': { label: 'Show the code on screen', who: 'teacher', click: ['#sc-cls-btn', '#sc-clsmenu [data-t="wall"]'], check: ['id="sc-cls-btn"', 'data-t="wall"'] },
    'open-assign-several': { label: 'Open Assign several', who: 'teacher', view: 'class', click: '#btn-assign-several', check: ['id="btn-assign-several"'] },
    'open-students': { label: 'Open Students', who: 'teacher', view: 'students', check: ['data-pane="students"'] },
    'open-reports': { label: 'Open Reports', who: 'teacher', view: 'reports', check: ['data-pane="reports"'] },
    'open-comms': { label: 'Open the message box', who: 'teacher', call: 'openMessageModal', check: ['window.openMessageModal', 'id="sc-comms"'] },
};

/* The tours, re-plotted on the Showcase (help-and-playbook-redesign-v1.4.md). Tab selectors
   work on a laptop (tabs across the top) and a phone (the bottom tab bar): same links. */
const TAB = (v) => `.sc-tabs [data-sc-view="${v}"]`;
// AA-127: the Welcome tour invites "See it as a student", so it pauses in a teacher's student view.
const AS_STUDENT = { when: 'asStudent', text: 'You\'re seeing exactly what a student sees. Tap **Back to teacher view** to finish the tour (step {n} of {of}).' };
export const TOURS = {
    first5: {
        // AA-132: it needs a class (step 1 is the class pill), so a teacher preview gets "Make your
        // free class first" in its Show me's place.
        who: 'teacher', needsClass: true, article: 'first-5-minutes', title: 'Your first 5 minutes', view: 'home',
        steps: [
            { target: ['#sc-clsmenu [data-t="copy"]', '#sc-cls-btn'], text: 'This is your class and its code. Open it, then press **Copy**, or **Show the code on screen** for the projector.', click: ['#sc-clsmenu [data-t="copy"]', '#sc-clsmenu [data-t="wall"]'], check: ['id="sc-cls-btn"', 'data-t="copy"', 'data-t="wall"'] },
            { target: TAB('labs'), text: 'Now pick something to assign. Open **Labs**.', click: [TAB('labs')], miss: 'Can\'t see it? Close the code screen (or anything that\'s open) first.', check: ["['labs', 'Labs', 'Labs']", 'data-v="labs"'] },
            { target: '.sc-view[data-v="labs"] .sc-card', text: 'Open any lesson.', click: ['.sc-view[data-v="labs"] .sc-card'], check: ['class="sc-card" type="button" data-id='] },
            // AA-127: the step lives on in the Assign sheet (the card moves into it) and moves on
            // when the sheet saves, not when it opens. Its button reads "Assign to…" or, on an
            // item that's already assigned, "Save to…", so the card names neither.
            { target: '#sc-detail [data-t="assign"]', text: 'Press **Assign…**. Then leave **Whole class** picked and press the button at the bottom, or choose students. Add a due date if you like.', also: ['#sc-detail [data-t="assign"]'], done: 'assigned', mine: true, skip: 'Skip: I\'ll assign later',
                inside: { dialog: '#sc-assign', target: '#sc-assign [data-asdone]', dock: '.sc-sheet-b', text: 'Leave **Whole class** picked and press the button at the bottom, or choose students. Add a due date if you like.' },
                check: ['data-t="assign" data-tid=', 'id="sc-assign"', 'data-asdone', 'class="sc-sheet-b"'] },
            { target: TAB('class'), text: 'Last one: **Class** is where you see who joined, who\'s done and who could use a check-in.', click: [TAB('class')],
                close: { dialog: '#sc-detail', target: '#sc-detail [data-close]', text: 'Close this page, then open **Class**.' },
                check: ["['class', 'Class', 'Class']", 'data-v="class"', 'id="sc-detail"', 'data-close aria-label="Close"'] },
        ],
        doneText: 'That\'s it. Students who join with your code will see everything you assigned.',
    },
    group: {
        who: 'teacher', article: 'assign-group', title: 'Assign to a group', view: 'home',
        steps: [
            { target: TAB('class'), text: 'Open **Class**.', click: [TAB('class')], check: ["['class', 'Class', 'Class']", 'data-v="class"'] },
            { target: '.sc-ctabs [data-sc-view="students"]', text: 'Open **Students**.', click: ['.sc-ctabs [data-sc-view="students"]'], check: ["['students', 'Students']", 'data-pane="students"'] },
            { target: '[data-tick]', text: 'Tick the students who need it.', done: 'ticked', empty: 'No students have joined this class yet. Come back once someone has.', check: ['data-tick='] },
            { target: '#btn-assign-sel', text: 'Press **Assign something to these** students. Then open anything: they\'re already ticked in the Assign sheet.', click: ['#btn-assign-sel'], also: ['[data-tick]'], check: ['id="btn-assign-sel"'] },
        ],
        doneText: 'Now open anything and press **Assign…**: the students you ticked are already picked. Saving is yours to press. Their work adds to the whole class\'s.',
    },
    save: {
        who: 'student', article: 'save', title: 'Save your progress', view: 'home',
        steps: [
            { target: '#sc-av', text: 'Press your initial at the top right.', click: ['#sc-av'], already: 'saved', check: ['id="sc-av"'] },
            { target: '#sc-acct [data-acct="save"]', text: 'Press **Save my progress**.', click: ['#sc-acct [data-acct="save"]'], check: ['data-acct="save"'] },
            { target: '[data-a="u13"], [data-a="o13"]', text: 'Answer the question. Either answer is fine.', click: ['[data-a="u13"]', '[data-a="o13"]'], check: ['data-a="u13"', 'data-a="o13"'] },
            { target: ['#save-name', '[data-a="gsave"]'], text: 'Type your first name or a nickname, then press **Get my save code**. (Saving with Google? Press **Continue with Google**.)', click: ['[data-a="mkcode"]', '[data-a="gsave"]'], check: ['id="save-name"', 'data-a="mkcode"'] },
            { target: '#big-code', text: 'This is your save code. Take a photo or write it down, then press **I saved it**.', click: ['#saved-it'], mine: true, check: ['id="big-code"', 'id="saved-it"'] },
        ],
        doneText: 'Saved. Your progress is safe, even on a different computer.',
    },
    // WL1 (AA-89): "look at this" steps (title, next, actions: see help.js drawStep). It runs in a
    // teacher preview (`preview`), with no class yet. /dashboard/welcome.js starts it after
    // "I'm a teacher" and counts its steps (/welcome/tour/<step>/, /welcome/tour/skip/).
    'teacher-welcome': {
        who: 'teacher', preview: true, article: 'teacher-tour', title: 'Welcome, teacher', view: 'home',
        steps: [
            { target: ['#sc-hero-in .sc-slide:not([hidden])', '#sc-hero'], title: 'The same Labs and games your students see', text: 'Every Lab, game, simulation and story is free and open. Students get these same cards, just without the Assign buttons: those are yours. Tap “See it as a student” for their exact view. Click anything to try it the way a student would.', next: 'Next', pause: AS_STUDENT, check: ['id="sc-hero-in"', 'id="sc-asstu"', 'aa_asstu'] },
            { target: TAB('class'), title: 'Class is Mission Control', text: 'Your class code, what you\'ve assigned, and who\'s quiet or needs support. It lives right here in the same dashboard.', next: 'Next', click: [TAB('class')], pause: AS_STUDENT, check: ["['class', 'Class', 'Class']", 'data-v="class"'] },
            { target: '#sc-mkclass', title: 'Make a free class when you\'re ready', text: 'About a minute: sign in with Google or email, name your class, get a code. Or keep looking around first.', actions: [{ label: 'Keep looking', end: true }, { label: 'Make my free class', href: '/mission-control/?new=1', teal: true }], pause: AS_STUDENT, check: ['id="sc-mkclass"'] },
        ],
        doneText: 'The tour lives under the ? button any time.',
    },
    // BI1 (AA-121): INSIDER's drill-downs, for the owner only (`who: 'owner'`). It runs in
    // Insider (/insider/tour.js plays it; help.js never shows it: no article lists it), and each
    // step's `go` opens a page first. scripts/check-help.js holds its `check` strings to
    // Insider's source, not the dashboard's.
    'insider-bi': {
        who: 'owner', title: 'Insider\'s drill-downs', view: 'insider',
        steps: [
            { go: '#/today', target: '#attention', title: 'What needs attention', text: 'Cards made by written rules (docs/insider-insights.md). Each names the seat it matters to, says what to do, and links to the students behind it.', next: 'Next', check: ['id="attention"'] },
            { go: '#/module/dig', target: '#module-tiles', title: 'Every tile opens its list', text: 'On a module page, each tile is a link: Learners, Finished, Mastered, Median time and Average rating each open the students behind the number. The **i** opens what the number means.', next: 'Next', check: ['id="module-tiles"', 'data-tile='] },
            { go: '#/module/dig/learners', target: '#adds-up', title: 'Every list adds up', text: 'The list and the tile come from the same rollup run, and this line says so. If they ever disagree, a warning shows here.', next: 'Next', check: ['id="adds-up"'] },
            { target: ['[data-learner]'], title: 'A student opens the side panel', text: 'Press a student to see this module step by step and their other modules, with links to their profile and class. Lists show initials until you press **Show names**.', next: 'Next', check: ['data-learner=', 'Show names'] },
            { go: '#/module/dig', target: '#works-for', title: 'Who it works for', text: 'The finish rate by class, by device, and on their own or in class mode.', next: 'Next', check: ['id="works-for"'] },
            { target: '#hardest-steps', title: 'Hardest steps', text: 'Right on the first try against right eventually, and the wrong answer picked most. A class page has the same students in a grid: modules across the top.', next: 'Next', check: ['id="hardest-steps"', 'id="class-grid"'] },
            { go: '#/questions', target: '#q-hardest', title: 'Questions', text: 'The hardest questions across every module, and where students gained most from the first try to eventually.', next: 'Next', check: ['id="q-hardest"', 'id="q-gains"'] },
            { go: '#/numbers', target: '#nm-h', title: 'What the numbers mean', text: 'Every figure, word for word from the data dictionary.', next: 'Done', check: ['id="nm-h"'] },
        ],
        doneText: 'Tour finished.',
    },
};
