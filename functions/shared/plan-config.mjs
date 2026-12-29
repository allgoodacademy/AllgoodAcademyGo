// GENERATED COPY of public/mission-control/plan-config.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.
// MISSION CONTROL PRO — every number and link the founder may want to change, in one file.
//
// Change a value here and push; nothing else needs editing. The two limits are mirrored in
// exactly one other place each, and both are stated below so the pair cannot drift silently:
//   - FREE_CLASS_LIMIT is enforced in firestore.rules (#5 / #14: the free-class marker). The
//     rules allow exactly one class on the free plan; raising this number here alone would
//     change the page's wording, not what the rules permit.
//   - FREE_STUDENT_LIMIT is page-level BY DESIGN: joining is never refused and every
//     student's progress is recorded whatever the plan. The free plan only changes how many
//     students Mission Control shows (the first N by join time).

export const FREE_CLASS_LIMIT = 1;
export const FREE_STUDENT_LIMIT = 30;   // The board floated 17; see the storyboard. One line to change.

// TWO PRICES, ONE STRIPE PRODUCT (AA-34, approved by William 2026-11-29): Mission Control Pro,
// prod_VgvpVARJeFnacO. Yearly is the default and the "best value"; monthly is for a teacher
// who only needs Pro for a unit. The price ids and amounts are mirrored in
// functions/stripe-webhook.js (PRO_PRICES there), which uses them to tell a monthly payment
// from a yearly one. Change both together.
//
// Each Payment Link opens in a new tab with two query parameters added by the page, so a
// payment can be matched to the teacher: prefilled_email (their sign-in email, when they have
// one) and client_reference_id (their uid). The Stripe webhook (functions/) then turns Pro on
// automatically; Insider's Plan control is the manual override. Never build card fields into
// this page.
//
// STRIPE_PRO_MONTHLY_LINK: the LIVE monthly Payment Link (William, 2026-11-29): the $7.17/month
// price, same settings as the yearly link (collect full name, allow promotion codes, after
// payment redirect to https://allgoodacademy.com/mission-control/?pro=welcome). Set it to ''
// and Monthly shows "coming soon" instead of a button.
export const STRIPE_PRO_MONTHLY_LINK = 'https://buy.stripe.com/cNi14pafN8AH0KK5l92go01';
export const STRIPE_PRO_YEARLY_LINK = 'https://buy.stripe.com/6oUaEZafNdV1alkfZN2go00';
// STRIPE_PORTAL_LOGIN_URL: Stripe's customer portal login link (William, 2026-11-29; Settings →
// Billing → Customer portal → "Login link"). It is where a teacher cancels (at the end of the
// paid period) or switches monthly ↔ yearly (monthly → yearly is prorated and charged at once;
// yearly → monthly takes effect at the end of the year). Set it to '' and "Manage billing"
// emails us instead.
export const STRIPE_PORTAL_LOGIN_URL = 'https://billing.stripe.com/p/login/6oUaEZafNdV1alkfZN2go00';

export const PRO_PLANS = {
    year: {
        key: 'year', name: 'Yearly', label: '$49/year', short: '$49/yr', amountCents: 4900,
        priceId: 'price_1UfYA4R6nKocGJkCEgrFeCuH', checkoutUrl: STRIPE_PRO_YEARLY_LINK, badge: 'best value',
    },
    month: {
        key: 'month', name: 'Monthly', label: '$7.17/month', short: '$7.17/mo', amountCents: 717,
        priceId: 'price_1Ugzm0R6nKocGJkCQNzz1p5y', lookupKey: 'pro_monthly', checkoutUrl: STRIPE_PRO_MONTHLY_LINK, badge: '',
    },
};
export const PRO_DEFAULT_PLAN = 'year';
// Kept for older callers: the default (yearly) price and link.
export const PRO_PRICE_LABEL = PRO_PLANS.year.label;
export const PRO_CHECKOUT_URL = PRO_PLANS.year.checkoutUrl;
// Under the buy button, word for word (board decision, pro-pricing-and-refunds v1.1).
export const PRO_PROMISE = "Try Pro for 30 days. If it isn't right for your classroom, we'll refund your first payment, no questions asked. Cancel any time.";
export const PRO_REFUND_POLICY_URL = '/help/#a/pro-billing';
export const PRO_CONTACT_EMAIL = 'learning@allgoodacademy.com';
// true once the Stripe webhook (functions/stripeWebhook) is deployed and its Stripe endpoint
// is set up. Until then the Pro panel keeps the honest "by hand" line; flip it the same day.
export const PRO_AUTO_ON = true;  // webhook live 2026-11-25

/* THE TEACHER GUIDES. One line per guide; /for-teachers/hub-data.js puts each on its lesson's row (AA-261).
 *   kind         'Lab Pack' | 'Simulation' | 'Historia' | 'Sub plan' | 'Escape room' — the small label above the title
 *   tpt          'FREE', a price like '$4.95', or null when the guide is not on TPT yet
 *   tptUrl       its Teachers Pay Teachers listing (opens in a new tab)
 *   storagePath  for a PAID guide: the PDF in Firebase Storage. storage.rules lets only an
 *                active Pro teacher read it; /js/guide-actions.js asks Storage for a download link
 *                when a Pro teacher clicks Download. On the free plan the tile shows
 *                "Included with Pro" and the TPT price instead. The PDFs are NOT in public/
 *                or anywhere in this (public) repo: upload them in the Firebase console
 *                (Storage → facilitator-guides/).
 *   pdfUrl       for a FREE guide the site hosts itself: its PDF under public/for-teachers/guides/
 *                (AA-218). Never a paid guide: anyone can open it.
 *                None of storagePath, tptUrl or pdfUrl = not shown (hasGuide below).
 *   teacherSheet not shown in Mission Control (kept for reference)
 *   paper        the free paper version of the pack's lessons: a small link under the button
 */
export const GUIDES = [
    { id: 'digital-decisions', kind: 'Lab Pack', title: 'Digital Decisions', sub: '4 lessons + the Challenge',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Digital-Decisions-Lab-Pack-Free-Interactive-Digital-Citizenship-Unit-6-12-14345001',
      storagePath: null, teacherSheet: '/for-teachers/digital-decisions-teacher-sheet/' },
    { id: 'real-or-bait-unplugged', kind: 'Sub plan', title: 'Real or Bait? Unplugged', sub: 'No-tech scam-spotting sub plan · pairs with Take the Bait',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Real-or-Bait-Unplugged-Online-Scams-No-Tech-Sub-Plan-Digital-Citizenship-6-8-18695522',
      storagePath: null },
    { id: 'la-maleta-unplugged', kind: 'Sub plan', title: 'La maleta perdida: Unplugged', sub: 'Preterite vs. imperfect sub plan · pairs with El Viaje',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Spanish-Preterite-vs-Imperfect-No-Prep-Sub-Plan-La-maleta-perdida-Story-18696186',
      storagePath: null },
    { id: 'escape-the-scam-unplugged', kind: 'Escape room', title: 'Escape the Scam: Unplugged', sub: 'No-tech scam escape room · pairs with Take the Bait',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Escape-the-Scam-No-Tech-Escape-Room-Online-Scams-Digital-Citizenship-6-8-18704297',
      storagePath: null },
    { id: 'the-figure-it-out-fair', kind: 'Simulation', title: 'The Figure-It-Out Fair', sub: 'Reasoning, grades 3–5 · 9 booths',
      tpt: '$4.95', tptUrl: 'https://www.teacherspayteachers.com/Product/19032988',
      storagePath: 'facilitator-guides/the-figure-it-out-fair.pdf' },
    { id: 'privacy-security', kind: 'Lab Pack', title: 'Privacy & Security', sub: 'Scams, passwords, app permissions · 7 Cases',
      tpt: '$2.99', tptUrl: 'https://www.teacherspayteachers.com/Product/Online-Scams-Passwords-Lesson-Privacy-Security-Guide-Digital-Citizenship-18706329',
      storagePath: 'facilitator-guides/privacy-security.pdf' },
    { id: 'real-world-ready', kind: 'Lab Pack', title: 'Real World Ready', sub: '3 lessons + the Challenge',
      tpt: '$4.95', tptUrl: 'https://www.teacherspayteachers.com/Product/Real-World-Ready-Facilitation-Guide-SEL-Money-Conflict-Perspective-Grades-17667976',
      storagePath: 'facilitator-guides/real-world-ready.pdf', teacherSheet: '/for-teachers/real-world-ready-teacher-sheet/',
      paper: '/for-teachers/real-world-ready-paper/' },
    { id: 'is-jordan-mad-unplugged', kind: 'Sub plan', title: 'Is Jordan mad?', sub: 'No-prep sub plan on reading people · pairs with Real World Ready',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Is-Jordan-Mad-No-Prep-SEL-Sub-Plan-Reading-People-Texting-Grades-6-9-18955782',
      storagePath: null },
    { id: 'room-to-think', kind: 'Lab Pack', title: 'Room to Think', sub: '4 lessons + the Challenge',
      tpt: null, tptUrl: null,
      storagePath: null, teacherSheet: '/for-teachers/room-to-think-teacher-sheet/' },
    { id: 'water-cycle', kind: 'Simulation', title: 'Where Rain Comes From', sub: 'Water cycle and rain shadow',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Water-Cycle-Rain-Shadow-Simulation-Free-Facilitator-Guide-Lesson-Plan-18500441',
      storagePath: null },
    { id: 'snowball', kind: 'Simulation', title: 'The Snowball', sub: 'Compound interest and saving',
      tpt: '$2.99', tptUrl: 'https://www.teacherspayteachers.com/Product/Compound-Interest-Simulation-Lesson-Plan-Saving-Financial-Literacy-18500508',
      storagePath: 'facilitator-guides/the-snowball.pdf' },
    { id: 'seasons', kind: 'Simulation', title: 'Reasons for the Seasons', sub: "Earth's tilt · MS-ESS1-1",
      tpt: '$2.99', tptUrl: 'https://www.teacherspayteachers.com/Product/Seasons-Simulation-Lesson-Plan-Earths-Tilt-Facilitator-Guide-MS-ESS1-1-18500462',
      storagePath: 'facilitator-guides/reasons-for-the-seasons.pdf' },
    { id: 'wolves-and-deer', kind: 'Simulation', title: 'Wolves & Deer', sub: 'Predator and prey · MS-LS2-2',
      tpt: '$2.99', tptUrl: 'https://www.teacherspayteachers.com/Product/Predator-Prey-Simulation-Lesson-Plan-Wolves-Deer-MS-LS2-2-Guide-18500493',
      storagePath: 'facilitator-guides/wolves-and-deer.pdf' },
    { id: 'the-dig', kind: 'Simulation', title: 'The Dig', sub: 'Rock layers and fossils · MS-ESS1-4',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/The-Dig-Rock-Layers-and-Fossils-Simulation-Lesson-Free-Earth-Science-5-8-18705976',
      storagePath: null },
    { id: 'the-whole-computer', kind: 'Simulation', title: 'The Whole Computer', sub: 'Computer basics · lesson plan, poster, exit check',
      tpt: 'FREE', tptUrl: 'https://www.teacherspayteachers.com/Product/Computer-Basics-Lesson-Plan-Poster-Exit-Check-Chromebook-Skills-Grades-4-7-18982601',
      storagePath: null },
    { id: 'what-did-you-just-tell-it', kind: 'Simulation', title: 'What Did You Just Tell It? Teach it live', sub: 'A full lesson plan for a live class vote, with student worksheets and a paper version.',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/what-did-you-just-tell-it-lesson-plan-v1.0.pdf' },
    { id: 'talking-through-conflict', kind: 'Simulation', title: 'Talking Through Conflict', sub: 'A free lesson plan with partner cards, a worksheet and a paper version.',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/talking-through-conflict-lesson-plan-v1.0.pdf' },
    // Español, Level 1: one guide a week it can be taught live (AA-268). Source: scripts/guides/.
    { id: 'espanol-n1-u1', kind: 'Course', title: 'Español, Level 1', sub: 'Week 1, taught live',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/espanol-level-1-week-1-teacher-guide-v1.0.pdf' },
    // The four historias with a guide: each has its own free PDF here (AA-286, AA-287, AA-288, AA-290).
    { id: 'el-viaje', kind: 'Historia', title: 'El Viaje', sub: 'In the middle of it, or finished: two past tenses',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/el-viaje-teacher-guide-v2.0.pdf' },
    { id: 'el-mundial', kind: 'Historia', title: 'El Mundial', sub: 'Verbs that change meaning in the past',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/el-mundial-teacher-guide-v2.0.pdf' },
    { id: 'la-selva', kind: 'Historia', title: 'La selva', sub: 'One and more than one',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/la-selva-teacher-guide-v2.0.pdf' },
    { id: 'la-habana', kind: 'Historia', title: 'La Habana', sub: 'Ser vs. estar',
      tpt: 'FREE', tptUrl: null, storagePath: null, pdfUrl: '/for-teachers/guides/la-habana-teacher-guide-v2.0.pdf' },
];
// A guide with somewhere to get it.
export const hasGuide = (g) => !!(g && (g.storagePath || g.tptUrl || g.pdfUrl));
// Which guide goes with a dashboard item (AA-58): a Lab's or Challenge's pack id, a
// simulation's registry id or a story's id. Only where the ids differ.
export const GUIDE_FOR_ITEM = { 'reasons-for-the-seasons': 'seasons' };

// Shown under the grid on the free plan only.
export const GUIDE_BUNDLE = {
    title: 'Simulation guides bundle (Seasons, Wolves & Deer, The Snowball)',
    tpt: '$6.99',
    tptUrl: 'https://www.teacherspayteachers.com/Product/Simulation-Facilitator-Guides-Bundle-Seasons-Predator-Prey-Compound-Interest-18500658',
};
