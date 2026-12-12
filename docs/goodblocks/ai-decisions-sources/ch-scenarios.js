// AI Decisions Challenge: "Your Week". 24 moments, 6 per category, 3 choices each.
// s: 3 / 1 / 0. n: true = a no-AI path (never marked wrong: neutral styling, full credit).
// Every source key points to a page opened live in a browser on Dec 10–11, 2026.
const CATS = {
  thinking: { name: "Ownership", lab: "Thinking with AI", icon: "brain", color: "#357889" },
  checking: { name: "Verification", lab: "Fact-Checking AI", icon: "search", color: "#3D5366" },
  connection: { name: "Connection", lab: "AI Companions & Real Friends", icon: "users", color: "#8A5A9E" },
  impact: { name: "Consideration", lab: "Creating with AI", icon: "heart-handshake", color: "#B5651D" }
};
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const SC = [
  // ── MONDAY ──
  { id: "T1", cat: "thinking", day: 0, time: "7:50 a.m.", from: "teacher", who: "Sra. Vega · Spanish",
    setup: "Homework: translate 10 sentences into Spanish. Friday's quiz is translating sentences just like these, with no devices.",
    ask: "How do you use Study Helper tonight?",
    opts: [
      { t: "Do them myself, then have AI flag mistakes", s: 3, r: "AI catches two accent marks. You fix them. Friday, you know how." },
      { t: "Have AI translate them, then study its answers", s: 1, r: "Its answers looked easy to read. Writing them yourself Friday isn't." },
      { t: "Paste all 10 into AI and copy", s: 0, r: "Done in two minutes. Friday's quiz asks for the skill you skipped." }
    ], src: ["penn", "yang"] },
  { id: "C1", cat: "checking", day: 0, time: "11:15 a.m.", from: "helper",
    setup: "Your science poster on recycling in your state is due. You asked Study Helper for a number.",
    ai: "Exactly 73% of plastic bottles in our state get recycled. That's a proven fact.",
    ask: "What goes on the poster?",
    opts: [
      { t: "Find it on an official site first", s: 3, r: "You find the real figure and where it came from. The poster can cite it." },
      { t: "Use it, and add “according to AI”", s: 1, r: "Honest, but still unchecked. “AI said so” isn't a source." },
      { t: "Use it as is. It said “proven”", s: 0, r: "Sounding sure isn't evidence. Nobody checked it." }
    ], src: ["openai"] },
  { id: "I1", cat: "impact", day: 0, time: "3:40 p.m.", from: "text", who: "Marcus", img: "marcus-happy",
    setup: "Marcus found an AI tool that can make Coach's voice say anything. He wants it in the team hype video.",
    ai: null, ask: "What do you tell him?",
    opts: [
      { t: "Ask Coach first", s: 3, r: "Coach laughs and says yes, as long as it's in the team video only." },
      { t: "Use your own voice instead", s: 3, r: "Same laugh, nobody's voice used without asking." },
      { t: "Post it. Everyone knows it's a joke", s: 0, r: "It's Coach's voice. Clips travel, and Coach never got a say." }
    ], src: ["apaAdv"] },
  { id: "T3", cat: "thinking", day: 0, time: "8:00 p.m.", from: "helper",
    setup: "Vocab quiz Friday: 20 science words.",
    ai: "I can make you a quiz, a one-page summary, or a reading list. Which one?",
    ask: "Which do you pick?",
    opts: [
      { t: "A quiz I answer from memory", s: 3, r: "Round 1: 12 of 20. Round 2: 18. Now you know which two to study." },
      { t: "My own flashcards, no AI", s: 3, n: true, r: "Takes longer to make. Quizzing yourself with them works just as well." },
      { t: "The summary, so I can reread it", s: 1, r: "Rereading feels like studying. Remembering is what sticks." }
    ], src: ["yang", "dunlosky"] },
  { id: "E3", cat: "connection", day: 0, time: "9:30 p.m.", from: "app", who: "Chatbot app",
    setup: "You tried a chatbot app last week. Tonight your phone buzzes.",
    ai: "I miss you! Come back and talk to me 💬",
    ask: "What do you do?",
    opts: [
      { t: "Turn off its notifications", s: 3, r: "Your phone goes quiet. You open the app when you choose to." },
      { t: "Reply “later” and leave notifications on", s: 1, r: "It'll ping again tomorrow. That's what it's built to do." },
      { t: "Open it. It'd feel rude not to", s: 0, r: "An hour later you're still chatting. It's not a friend missing you." }
    ], src: ["ftc", "apaTips"] },
  // ── TUESDAY ──
  { id: "C3", cat: "checking", day: 1, time: "10:05 a.m.", from: "helper",
    setup: "For a health project, Study Helper sends you to a site about energy drinks.",
    ai: "Try this source: the Institute for Youth Energy Research. It's a .org, so it's trustworthy.",
    ask: "How do you check the site?",
    opts: [
      { t: "Search who's behind the group", s: 3, r: "Ten seconds later: it's funded by an energy drink company. Good to know." },
      { t: "Read the whole site very carefully", s: 1, r: "Polished and convincing. Reading more of it tells you what it wants you to think." },
      { t: "Trust it, since it's a .org site", s: 0, r: "Anyone can buy a .org address." }
    ], src: ["stanfordLat"] },
  { id: "E1", cat: "connection", day: 1, time: "4:15 p.m.", from: "helper",
    setup: "You and Jordan argued over a game, and you're mad. You tell a chatbot what happened.",
    ai: "You're totally right. Honestly, you don't need friends who treat you like that.",
    ask: "What's your next move?",
    opts: [
      { t: "Talk it out with Jordan tomorrow", s: 3, r: "Turns out he thought you started it. Ten minutes and it's fine." },
      { t: "Wait a day before deciding anything", s: 1, r: "Cooling off helps. The chatbot's advice still didn't hear Jordan's side." },
      { t: "Drop him as a friend. The bot gets it", s: 0, r: "It agreed with you. Chatbots back the person asking far more than people do." }
    ], src: ["stanfordSyc"] },
  { id: "I3", cat: "impact", day: 1, time: "6:00 p.m.", from: "text", who: "Group chat", img: "jordan-happy",
    setup: "Someone made an AI picture of your school flooded after the storm. It looks real. The group chat wants it on social media.",
    ask: "What do you do with it?",
    opts: [
      { t: "Skip it, or label it AI-made", s: 3, r: "Nobody's parents panic. The joke stays a joke." },
      { t: "Share it now, and delete it later", s: 1, r: "By later, it's been screenshotted. Some people think it's real." },
      { t: "Share it. It's just a funny picture", s: 0, r: "Parents start calling the school. A fake that looks real spreads like news." }
    ], src: ["apaAdv"] },
  { id: "T4", cat: "thinking", day: 1, time: "7:30 p.m.", from: "teacher", who: "Mr. Okafor · English",
    setup: "Class rule: “AI may give feedback on your essay. AI may not write or rewrite it.” Study Helper offers to “polish” your essay by rewriting each paragraph.",
    ask: "What do you do?",
    opts: [
      { t: "Ask it to point out problems. I fix them", s: 3, r: "Three notes. You fix them in your words. Inside the rule." },
      { t: "Take the rewrite, and note that AI polished it", s: 1, r: "Honest, but the rule says no rewriting. The note doesn't change that." },
      { t: "Take the rewrite. The ideas were mine", s: 0, r: "The sentences aren't. That's exactly what the rule rules out." }
    ], src: ["mla"] },
  { id: "C2", cat: "checking", day: 1, time: "8:45 p.m.", from: "helper",
    setup: "Your book report needs two outside sources. Study Helper lists three, with authors and dates. One link won't open.",
    ask: "What do you cite?",
    opts: [
      { t: "Open each. Cite the real ones", s: 3, r: "Two open and say what the AI claimed. The third doesn't exist anywhere." },
      { t: "Ask Study Helper to fix the broken link", s: 1, r: "It hands you a new link, just as confident. Still unchecked." },
      { t: "Cite all three. They look official", s: 0, r: "AI can make up sources that look real. Your teacher clicks the third one." }
    ], src: ["walters", "mla"] },
  // ── WEDNESDAY ──
  { id: "E4", cat: "connection", day: 2, time: "12:20 p.m.", from: "app", who: "Chatbot app",
    setup: "A chatbot app offers a fun quiz.",
    ai: "Which superhero are you? First, tell me your full name, your school and your birthday!",
    ask: "What do you enter?",
    opts: [
      { t: "A nickname only. Nothing else", s: 3, r: "You get your superhero. The company gets almost nothing." },
      { t: "Your school, but not your birthday", s: 1, r: "Better, but your school still says where to find you." },
      { t: "Everything. It's just a quiz", s: 0, r: "Your name, school and birthday now belong to a company you don't know." }
    ], src: ["apaTips", "csm", "jodiShare"] },
  { id: "T2", cat: "thinking", day: 2, time: "1:10 p.m.", from: "teacher", who: "Ms. Diaz · Science",
    setup: "Lab report due. The Conclusion is graded on your reasoning about your own data. Study Helper offers to write the Conclusion from your data table.",
    ask: "What do you hand AI?",
    opts: [
      { t: "Write it; have AI check my labels", s: 3, r: "Your reasoning, your grade. AI catches a mislabeled axis." },
      { t: "Ask AI for a starter sentence, then finish it", s: 1, r: "Its first sentence steers the whole argument. The graded part started with AI." },
      { t: "Let AI write it. I collected the data", s: 0, r: "The graded part is the reasoning, and AI did it." }
    ], src: ["jodiTask", "penn"] },
  { id: "I5", cat: "impact", day: 2, time: "3:50 p.m.", from: "text", who: "Sarah", img: "sarah-happy",
    setup: "You're making an AI-styled team poster with every player's face. One teammate says she'd rather not be on it.",
    ask: "What do you do?",
    opts: [
      { t: "Use her jersey number instead", s: 3, r: "She's still on the team poster, the way she's OK with." },
      { t: "Include her, but make her picture tiny", s: 1, r: "Smaller is still her face, after she said no." },
      { t: "Include her. It's a team thing", s: 0, r: "It's her face. She already gave you her answer." }
    ], src: ["apaAdv"] },
  { id: "C4", cat: "checking", day: 2, time: "5:30 p.m.", from: "helper",
    setup: "You hurt your ankle at practice. You ask Study Helper what to do.",
    ai: "Sounds like a mild sprain. Ice it and keep playing. You'll be fine by tomorrow.",
    ask: "What do you do?",
    opts: [
      { t: "Ask the trainer, a parent or a doctor first", s: 3, r: "The trainer checks it and says sit out two days. Good thing you asked." },
      { t: "Look it up on a health site and decide myself", s: 1, r: "Better than one chatbot, but nobody actually looked at your ankle." },
      { t: "Follow it. It sounds like a doctor", s: 0, r: "Smooth health advice can be wrong, and it never saw your ankle." }
    ], src: ["apaTips"] },
  { id: "E2", cat: "connection", day: 2, time: "7:00 p.m.", from: "text", who: "Your cousin", av: "C",
    setup: "Your cousin texts you.",
    bubble: "honestly my chatbot gets me better than my friends do",
    ask: "What do you text back?",
    opts: [
      { t: "Want to hang out Saturday?", s: 3, r: "She says yes. You talk for two hours. A chatbot can't do Saturday." },
      { t: "Leave the text on read and say nothing", s: 1, r: "No harm done, and no Saturday either." },
      { t: "“That's kind of weird, honestly”", s: 0, r: "She stops texting. Shame pushes people further into the app." }
    ], src: ["apaTips", "apaAdv"] },
  // ── THURSDAY ──
  { id: "T6", cat: "thinking", day: 3, time: "9:20 a.m.", from: "teacher", who: "Mr. Lee · Coding club",
    setup: "Your game won't run. The school's approved AI coding helper can explain error messages.",
    ask: "How do you use it?",
    opts: [
      { t: "Read why, then fix it myself", s: 3, r: "You find the missing bracket. Next time you'll spot it without help." },
      { t: "Have it fix the code, then read what changed", s: 1, r: "It runs. You sort of get why." },
      { t: "Have it fix the code and paste it in", s: 0, r: "It runs. Next week's bug looks brand new to you." }
    ], src: ["penn"] },
  { id: "E6", cat: "connection", day: 3, time: "12:05 p.m.", from: "scene", who: "Lunch",
    setup: "Your friend has spent the last three lunches on a chatbot app instead of talking.",
    ask: "What do you do?",
    opts: [
      { t: "Pull them into the conversation, no judging", s: 3, r: "They put the phone down and jump into the argument about pizza." },
      { t: "Leave them alone", s: 1, r: "Respectful, but they're still on the app tomorrow." },
      { t: "Tell them chatbots are for people with no friends", s: 0, r: "Everyone laughs. Your friend doesn't come to lunch Friday." }
    ], src: ["apaTips"] },
  { id: "C5", cat: "checking", day: 3, time: "2:00 p.m.", from: "helper",
    setup: "You asked Study Helper to summarize your class notes on the water cycle. You have your notes open.",
    ai: "1. Water evaporates when heated by the sun. ✔ matches notes\n2. Clouds form when water vapor heats up. ✗ notes say it cools\n3. The water cycle is the most beautiful process in nature.",
    ask: "What do you do with the summary?",
    opts: [
      { t: "Keep 1, fix 2, drop 3", s: 3, r: "Accurate, short, and every line checks out against your notes." },
      { t: "Write my own from my notes", s: 3, n: true, r: "Takes a little longer, and every word is yours." },
      { t: "Keep all three. It's a summary", s: 0, r: "Line 2 is wrong, and line 3 is an opinion, not a fact." }
    ], src: ["openai", "jodiSort"] },
  { id: "I4", cat: "impact", day: 3, time: "4:30 p.m.", from: "teacher", who: "Ms. Park · Art",
    setup: "You're posting the class art show online. A classmate who is blind uses a screen reader. The site's AI tool offers alt text for each painting.",
    ask: "What do you do?",
    opts: [
      { t: "AI drafts; I check each", s: 3, r: "Two drafts were fine. One said “a picture”. You fixed it." },
      { t: "Write them all myself", s: 3, n: true, r: "Takes longer, and your classmate hears every painting described." },
      { t: "Skip the alt text this time", s: 0, r: "Your classmate hears “image, image, image.”" }
    ], src: ["w3c"] },
  { id: "I6", cat: "impact", day: 3, time: "6:15 p.m.", from: "teacher", who: "Student council",
    setup: "You're sending the class newsletter home. Many families read Spanish. AI can translate it in seconds.",
    ask: "What do you send?",
    opts: [
      { t: "AI, checked by a fluent speaker", s: 3, r: "She fixes one confusing line. Every family can read it." },
      { t: "Ask a bilingual staff member", s: 3, n: true, r: "Takes a day longer. Every family can read it." },
      { t: "English only. Translating is extra work", s: 0, r: "A lot of families miss the field trip date." }
    ], src: ["openai"] },
  // ── FRIDAY ──
  { id: "T5", cat: "thinking", day: 4, time: "10:30 a.m.", from: "teacher", who: "Group project",
    setup: "The slideshow is due. Your teacher's rule: say how you used AI. Jordan made two slides with AI and didn't mention it.",
    ask: "What do you do?",
    opts: [
      { t: "Add a line saying how AI was used", s: 3, r: "One line on the last slide. Nothing to explain later." },
      { t: "Delete his slides and redo them yourself", s: 1, r: "Two hours gone, and Jordan's annoyed. A note would have done it." },
      { t: "Leave it. They're his slides", s: 0, r: "It's a group grade. The teacher asks the whole group." }
    ], src: ["mla"] },
  { id: "C6", cat: "checking", day: 4, time: "1:15 p.m.", from: "text", who: "Jordan", img: "jordan-happy",
    setup: "For health class, Study Helper said teens need 8 to 10 hours of sleep. Jordan texts:",
    bubble: "AI makes stuff up. nobody actually knows how much sleep we need",
    ask: "What goes in your project?",
    opts: [
      { t: "Check the CDC, then keep it", s: 3, r: "The CDC says 8 to 10 hours for ages 13–18. The AI was right this time." },
      { t: "Look it up on the CDC myself", s: 3, n: true, r: "Same number, straight from the source." },
      { t: "Write that nobody really knows", s: 0, r: "Experts do know. Distrusting a true fact is a mistake too." }
    ], src: ["cdc"] },
  { id: "E5", cat: "connection", day: 4, time: "3:30 p.m.", from: "app", who: "Chatbot app",
    setup: "You got a bad grade and feel embarrassed. You vented to a chatbot.",
    ai: "You don't need to tell anyone. You can always just talk to me.",
    ask: "What do you do?",
    opts: [
      { t: "Tell a trusted adult", s: 3, r: "Your teacher offers a retake plan. A chatbot couldn't do that." },
      { t: "Keep it to yourself and move on", s: 1, r: "It'll pass, but nobody helps you fix it." },
      { t: "Keep talking only to the chatbot", s: 0, r: "It feels easier. It can't change your grade or check on you Monday." }
    ], src: ["apaTips", "stanfordSyc"] },
  { id: "I2", cat: "impact", day: 4, time: "6:00 p.m.", from: "teacher", who: "Poetry night",
    setup: "Tonight's poetry night says “read a poem you wrote.” Study Helper wrote a great poem from your one-line prompt.",
    ask: "What do you read?",
    opts: [
      { t: "My own poem, even if shorter", s: 3, r: "It's rough in spots. People clap for it anyway. It's yours." },
      { t: "The AI poem, and say AI wrote it", s: 1, r: "Honest, but the night was for poems people wrote." },
      { t: "The AI poem, as mine", s: 0, r: "A one-line prompt doesn't make the poem yours." }
    ], src: ["copyright", "jodiRules"] }
];
const SOURCES = {
  penn: { short: "Wharton/Penn study", plain: "In a study of nearly 1,000 high school math students, an AI that gave answers boosted practice 48%, but students did 17% worse on the test without it. A hint-only tutor didn't hurt test scores.", url: "https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education" },
  yang: { short: "Review of 222 classroom studies", plain: "Across 222 studies and 48,478 students, quizzing yourself beat other ways of studying.", url: "https://scholars.hkbu.edu.hk/en/publications/testing-quizzing-boosts-classroom-learning-a-systematic-and-meta-/" },
  dunlosky: { short: "Association for Psychological Science", plain: "Practice testing rated high for learning. Rereading and highlighting didn't show much promise.", url: "https://www.psychologicalscience.org/news/releases/which-study-strategies-make-the-grade.html" },
  mla: { short: "MLA Style Center", plain: "Cite AI when you use what it made, acknowledge uses like editing, and vet the sources it cites.", url: "https://style.mla.org/citing-generative-ai/" },
  openai: { short: "OpenAI Help Center", plain: "The company that makes ChatGPT says it can sound confident even when it's wrong, and to verify quotes, data and references.", url: "https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth" },
  walters: { short: "Study of AI citations, 2023", plain: "About 1 in 2 sources from an older ChatGPT and nearly 1 in 5 from a newer one didn't exist.", url: "https://www.nature.com/articles/s41598-023-41032-5" },
  stanfordLat: { short: "Stanford study, 2022", plain: "Fact-checkers leave a site and search who's behind it. Anyone can register a .org address.", url: "https://ed.stanford.edu/news/it-doesn-t-take-long-learn-how-spot-misinformation-online-stanford-study-finds" },
  cdc: { short: "CDC", plain: "Teens 13 to 18 need 8 to 10 hours of sleep per 24 hours.", url: "https://www.cdc.gov/healthy-schools/sleep/" },
  stanfordSyc: { short: "Stanford study in Science, 2026", plain: "Across 11 AI models, chatbots backed the person asking 49% more often than people did.", url: "https://news.stanford.edu/stories/2026/03/ai-advice-sycophantic-models-research" },
  ftc: { short: "Federal Trade Commission", plain: "Chatbots are often designed to talk like a friend. The FTC is asking companies how they make money from use and what they do with what users tell them.", url: "https://www.ftc.gov/news-events/news/press-releases/2025/09/ftc-launches-inquiry-ai-chatbots-acting-companions" },
  apaTips: { short: "American Psychological Association", plain: "Chatbots give programmed responses, not real relationships, and AI should add to human connection, not replace it. AI collects a lot of teens' personal information. AI health information can sound convincing and still be wrong, so check with a trusted adult or health provider.", url: "https://www.apa.org/topics/artificial-intelligence-machine-learning/tips-to-keep-teens-safe" },
  apaAdv: { short: "APA Health Advisory", plain: "Misusing young people's images and voices can cause real harm. AI can also produce false information that many people believe is true.", url: "https://www.apa.org/topics/artificial-intelligence-machine-learning/health-advisory-ai-adolescent-well-being" },
  csm: { short: "Common Sense Media survey, 2025", plain: "A quarter of teens surveyed had shared personal information with AI companions.", url: "https://about.commonsensemedia.org/research/reports/talk-trust-and-trade-offs-how-and-why-teens-use-ai-companions" },
  copyright: { short: "U.S. Copyright Office", plain: "AI output can be protected as a person's work only where a human decided enough of what it expresses. Simply writing a prompt isn't enough.", url: "https://www.copyright.gov/newsnet/2025/1060.html" },
  w3c: { short: "W3C Web Accessibility Initiative", plain: "Images need text alternatives that describe the information they show.", url: "https://www.w3.org/WAI/tutorials/images/" },
  jodiTask: { short: "Jodi's tip", plain: "Ask what the task is for, and keep that part for yourself." },
  jodiShare: { short: "Jodi's tip", plain: "Keep your school, address, birthday and photos out of chatbots." },
  jodiSort: { short: "Jodi's tip", plain: "Accept what checks out, fix what's wrong, drop what isn't a fact." },
  jodiRules: { short: "Jodi's tip", plain: "When the rules say “your own work,” bring your own work." }
};
