// Tests for the Stripe webhook (functions/stripe-webhook.js), against the Firestore and Auth
// emulators. Every request is signed the way Stripe signs it
// (Stripe.webhooks.generateTestHeaderString), so the real signature check runs each time.
//
// Run: npm run test:functions   (scripts/run-functions-tests.sh starts the emulators)
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Stripe = require('stripe');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { createStripeWebhookHandler, YEAR_MS, addMonth } = require('../stripe-webhook');

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error('Run through scripts/run-functions-tests.sh (needs the Firestore and Auth emulators).');
    process.exit(1);
}

const APP = 'allgood-academy';
const SECRET = 'whsec_test_secret_for_unit_tests';
const NOW = Date.parse('2026-12-01T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

initializeApp({ projectId: 'allgood-functions-test' });
const db = getFirestore();
const auth = getAuth();
const quiet = { info() {}, warn() {}, error() {} };
const handler = createStripeWebhookHandler({ db, auth, appId: APP, getSecret: () => SECRET, now: () => NOW, log: quiet });

const col = (n) => db.collection('artifacts').doc(APP).collection(n);
const plan = async (uid) => { const s = await col('teacher_plans').doc(uid).get(); return s.exists ? s.data() : null; };
const ms = (t) => (t ? t.toMillis() : 0);

let seq = 0;
function evt(type, object, id) {
    return { id: id || `evt_test_${++seq}`, object: 'event', type, created: Math.floor(NOW / 1000), data: { object } };
}
async function send(event, { secret = SECRET, tamper = false, signature } = {}) {
    const payload = JSON.stringify(event);
    const header = signature !== undefined ? signature : Stripe.webhooks.generateTestHeaderString({ payload, secret });
    const raw = Buffer.from(tamper ? payload.replace('"paid"', '"PAID"') : payload);
    const res = { statusCode: 0, body: '', status(c) { this.statusCode = c; return this; }, send(b) { this.body = b; return this; } };
    await handler({ method: 'POST', headers: header ? { 'stripe-signature': header } : {}, rawBody: raw }, res);
    return res;
}
const checkout = (o) => ({ id: `cs_test_${++seq}`, object: 'checkout.session', mode: 'payment', payment_status: 'paid',
    amount_total: 4900, currency: 'usd', customer: null, payment_intent: `pi_test_${seq}`, ...o });

test.before(async () => {
    await auth.createUser({ uid: 'teacher_pay', email: 'pay@school.org' });
    await auth.createUser({ uid: 'teacher_mail', email: 'mail@school.org' });
    await auth.createUser({ uid: 'teacher_founding', email: 'founding@school.org' });
    await auth.createUser({ uid: 'teacher_sub', email: 'sub@school.org' });
    await auth.createUser({ uid: 'teacher_refund', email: 'refund@school.org' });
    await auth.createUser({ uid: 'teacher_partial', email: 'partial@school.org' });
});

test('a valid payment turns Pro on for one year (client_reference_id)', async () => {
    const res = await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_pay', customer_details: { email: 'pay@school.org' } })));
    assert.equal(res.statusCode, 200);
    const p = await plan('teacher_pay');
    assert.equal(p.plan, 'pro');
    assert.equal(ms(p.proUntil), NOW + YEAR_MS);
    assert.equal(p.grantedBy, 'stripe');
    assert.match(p.note, /^Stripe cs_test_/);
    assert.deepEqual(Object.keys(p).sort(), ['grantedBy', 'interval', 'note', 'plan', 'proUntil', 'updatedAt']);   // firestore.rules #13's shape (interval since AA-34)
    assert.equal(p.interval, 'year');
});

test('a duplicate event (Stripe retry) is skipped: Pro is not extended twice', async () => {
    const e = evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_mail' }));
    assert.equal((await send(e)).body, 'pro_extended');
    const first = ms((await plan('teacher_mail')).proUntil);
    const again = await send(e);
    assert.equal(again.statusCode, 200);
    assert.equal(again.body, 'duplicate');
    assert.equal(ms((await plan('teacher_mail')).proUntil), first);
});

test('a bad signature is rejected with 400 and writes nothing', async () => {
    const e = evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_partial' }), 'evt_bad_sig');
    for (const opts of [{ secret: 'whsec_wrong' }, { tamper: true }, { signature: '' }, { signature: 't=1,v1=deadbeef' }]) {
        const res = await send(e, opts);
        assert.equal(res.statusCode, 400);
    }
    assert.equal(await plan('teacher_partial'), null);
    assert.equal((await col('stripe_events').doc('evt_bad_sig').get()).exists, false);
});

test('a missing or unknown uid falls back to the Auth user with that email', async () => {
    await send(evt('checkout.session.completed', checkout({ client_reference_id: null, customer_details: { email: 'Sub@School.org' } })));
    assert.equal((await plan('teacher_sub')).plan, 'pro');
    // A client_reference_id that isn't a real account: the email wins, not the bogus uid.
    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'no_such_uid', customer_details: { email: 'refund@school.org' } })));
    assert.equal(await plan('no_such_uid'), null);
    assert.equal((await plan('teacher_refund')).plan, 'pro');
});

test('no match goes to stripe_unmatched, and no plan is written', async () => {
    const e = evt('checkout.session.completed', checkout({ client_reference_id: null, customer_details: { email: 'stranger@nowhere.org' } }), 'evt_unmatched');
    const res = await send(e);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, 'unmatched');
    const u = (await col('stripe_unmatched').doc('evt_unmatched').get()).data();
    assert.equal(u.email, 'stranger@nowhere.org');
    assert.equal(u.amount, 4900);
    assert.equal(u.reason, 'no_account');
    assert.equal(ms(u.date), NOW);
});

test('a Founding Teacher who pays early loses nothing: the year adds on to their proUntil', async () => {
    const june2027 = Date.parse('2027-06-30T23:59:59Z');
    await col('teacher_plans').doc('teacher_founding').set({ plan: 'pro', proUntil: Timestamp.fromMillis(june2027), grantedBy: 'admin', note: 'Founding Teacher', updatedAt: Timestamp.now() });
    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_founding' })));
    assert.equal(ms((await plan('teacher_founding')).proUntil), june2027 + YEAR_MS);
});

test('subscription: checkout saves the customer; the first invoice adds nothing; a renewal extends a year', async () => {
    await auth.createUser({ uid: 'teacher_renew', email: 'renew@school.org' });
    await send(evt('checkout.session.completed', checkout({ mode: 'subscription', client_reference_id: 'teacher_renew', customer: 'cus_renew', payment_intent: null, subscription: 'sub_1' })));
    assert.equal((await col('stripe_customers').doc('cus_renew').get()).data().uid, 'teacher_renew');
    const afterCheckout = ms((await plan('teacher_renew')).proUntil);
    assert.equal(afterCheckout, NOW + YEAR_MS);

    const first = await send(evt('invoice.paid', { id: 'in_first', object: 'invoice', billing_reason: 'subscription_create', customer: 'cus_renew', amount_paid: 4900, currency: 'usd' }));
    assert.equal(first.statusCode, 200);
    assert.equal(ms((await plan('teacher_renew')).proUntil), afterCheckout);

    const renewal = await send(evt('invoice.paid', { id: 'in_renew', object: 'invoice', billing_reason: 'subscription_cycle', customer: 'cus_renew', customer_email: 'other@x.org', amount_paid: 4900, currency: 'usd' }));
    assert.equal(renewal.body, 'pro_extended');
    const p = await plan('teacher_renew');
    assert.equal(ms(p.proUntil), afterCheckout + YEAR_MS);
    assert.match(p.note, /renewal in_renew/);
});

test('a renewal for an unknown customer goes to stripe_unmatched', async () => {
    const res = await send(evt('invoice.paid', { id: 'in_x', object: 'invoice', billing_reason: 'subscription_cycle', customer: 'cus_ghost', customer_email: 'ghost@x.org', amount_paid: 4900, currency: 'usd' }, 'evt_ghost_renewal'));
    assert.equal(res.body, 'unmatched');
    assert.equal((await col('stripe_unmatched').doc('evt_ghost_renewal').get()).data().reason, 'renewal_no_account');
});

test('subscription cancelled: nothing changes (Pro runs to proUntil)', async () => {
    const before = await plan('teacher_renew');
    const res = await send(evt('customer.subscription.deleted', { id: 'sub_1', object: 'subscription', customer: 'cus_renew' }));
    assert.equal(res.statusCode, 200);
    assert.equal(ms((await plan('teacher_renew')).proUntil), ms(before.proUntil));
});

test('a full refund ends Pro now (found via the payment intent); a partial refund only adds a note', async () => {
    // teacher_refund paid in the fallback test above; find its payment intent.
    const q = await col('stripe_events').where('uid', '==', 'teacher_refund').limit(1).get();
    const pi = q.docs[0].data().paymentIntent;
    assert.ok(pi);
    const full = await send(evt('charge.refunded', { id: 'ch_full', object: 'charge', amount: 4900, amount_refunded: 4900, refunded: true, currency: 'usd', customer: null, payment_intent: pi }));
    assert.equal(full.body, 'pro_ended_refund');
    const p = await plan('teacher_refund');
    assert.equal(ms(p.proUntil), NOW);
    assert.match(p.note, /Refunded ch_full/);

    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_partial', payment_intent: 'pi_partial' })));
    const before = await plan('teacher_partial');
    const part = await send(evt('charge.refunded', { id: 'ch_part', object: 'charge', amount: 4900, amount_refunded: 1000, refunded: false, currency: 'usd', payment_intent: 'pi_partial' }));
    assert.equal(part.body, 'partial_refund_noted');
    const after = await plan('teacher_partial');
    assert.equal(ms(after.proUntil), ms(before.proUntil));
    assert.match(after.note, /Partial refund ch_part \(10\.00 USD\)/);
});

test('a full refund for a Founding Teacher takes back only the paid year, not their free months', async () => {
    // teacher_founding had free Pro to June 2027, then paid (+1 year) in the test above.
    const june2027 = Date.parse('2027-06-30T23:59:59Z');
    const q = await col('stripe_events').where('uid', '==', 'teacher_founding').limit(1).get();
    const pi = q.docs[0].data().paymentIntent;
    assert.ok(pi);
    const res = await send(evt('charge.refunded', { id: 'ch_founding', object: 'charge', amount: 4900, amount_refunded: 4900, refunded: true, currency: 'usd', customer: null, payment_intent: pi }));
    assert.equal(res.body, 'paid_year_refunded');
    const p = await plan('teacher_founding');
    assert.equal(p.plan, 'pro');
    assert.equal(ms(p.proUntil), june2027);
    assert.match(p.note, /Refunded ch_founding/);
});

test('a checkout that has not been paid yet grants nothing and is listed for the founder', async () => {
    await auth.createUser({ uid: 'teacher_unpaid', email: 'unpaid@school.org' });
    const res = await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_unpaid', payment_status: 'unpaid' }), 'evt_unpaid'));
    assert.equal(res.body, 'unmatched');
    assert.equal(await plan('teacher_unpaid'), null);
    assert.equal((await col('stripe_unmatched').doc('evt_unpaid').get()).data().reason, 'not_paid_yet');
});

// MONTHLY (AA-34): $7.17/month on the same Pro product. A payment buys a calendar month.
const MONTHLY_PRICE = 'price_1Ugzm0R6nKocGJkCQNzz1p5y';
test('addMonth is a calendar month, clamped to the month\'s last day', () => {
    assert.equal(new Date(addMonth(Date.parse('2026-01-31T12:00:00Z'))).toISOString(), '2026-02-28T12:00:00.000Z');
    assert.equal(new Date(addMonth(Date.parse('2026-12-01T12:00:00Z'))).toISOString(), '2027-01-01T12:00:00.000Z');
});

test('a monthly checkout turns Pro on for one month and records interval month', async () => {
    await auth.createUser({ uid: 'teacher_month', email: 'month@school.org' });
    const res = await send(evt('checkout.session.completed', checkout({ mode: 'subscription', client_reference_id: 'teacher_month', customer: 'cus_month', payment_intent: null, amount_subtotal: 717, amount_total: 717 })));
    assert.equal(res.body, 'pro_extended');
    const p = await plan('teacher_month');
    assert.equal(ms(p.proUntil), addMonth(NOW));
    assert.equal(p.interval, 'month');
    const q = await col('stripe_events').where('uid', '==', 'teacher_month').limit(1).get();
    assert.equal(q.docs[0].data().interval, 'month');
});

test('a promo code does not turn a yearly payment into a monthly one (amount before discount decides)', async () => {
    await auth.createUser({ uid: 'teacher_promo', email: 'promo@school.org' });
    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_promo', amount_subtotal: 4900, amount_total: 717 })));
    const p = await plan('teacher_promo');
    assert.equal(ms(p.proUntil), NOW + YEAR_MS);
    assert.equal(p.interval, 'year');
});

test('a monthly renewal extends one month (price id on the invoice line), from the current end date', async () => {
    const before = ms((await plan('teacher_month')).proUntil);
    const res = await send(evt('invoice.paid', { id: 'in_month_2', object: 'invoice', billing_reason: 'subscription_cycle', customer: 'cus_month', amount_paid: 717, currency: 'usd',
        lines: { data: [{ price: { id: MONTHLY_PRICE, recurring: { interval: 'month' } }, period: { start: 0, end: 0 } }] } }));
    assert.equal(res.body, 'pro_extended');
    assert.equal(ms((await plan('teacher_month')).proUntil), addMonth(before));
});

test('a monthly renewal with no line items still extends one month (the plan says monthly)', async () => {
    const before = ms((await plan('teacher_month')).proUntil);
    await send(evt('invoice.paid', { id: 'in_month_3', object: 'invoice', billing_reason: 'subscription_cycle', customer: 'cus_month', amount_paid: 717, currency: 'usd' }));
    assert.equal(ms((await plan('teacher_month')).proUntil), addMonth(before));
});

test('switching monthly -> yearly in the portal runs Pro to the end of the new yearly period', async () => {
    const end = Math.floor((NOW + YEAR_MS + 5 * DAY) / 1000);
    const res = await send(evt('invoice.paid', { id: 'in_switch', object: 'invoice', billing_reason: 'subscription_update', customer: 'cus_month', amount_paid: 4200, currency: 'usd',
        lines: { data: [{ price: { id: MONTHLY_PRICE }, period: { start: 0, end: Math.floor(NOW / 1000) } }, { price: { id: 'price_1UfYA4R6nKocGJkCEgrFeCuH', recurring: { interval: 'year' } }, period: { start: Math.floor(NOW / 1000), end } }] } }));
    assert.equal(res.body, 'plan_changed');
    const p = await plan('teacher_month');
    assert.equal(ms(p.proUntil), end * 1000);
    assert.equal(p.interval, 'year');
});

test('a full refund of a monthly first payment takes back one month, and keeps refundedBefore', async () => {
    await auth.createUser({ uid: 'teacher_mrefund', email: 'mrefund@school.org' });
    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_mrefund', payment_intent: 'pi_mrefund', amount_subtotal: 717, amount_total: 717 })));
    await col('teacher_plans').doc('teacher_mrefund').set({ refundedBefore: true }, { merge: true });
    const res = await send(evt('charge.refunded', { id: 'ch_mfull', object: 'charge', amount: 717, amount_refunded: 717, refunded: true, currency: 'usd', payment_intent: 'pi_mrefund' }));
    assert.equal(res.body, 'pro_ended_refund');
    const p = await plan('teacher_mrefund');
    assert.equal(ms(p.proUntil), NOW);
    assert.equal(p.refundedBefore, true);
    assert.equal(p.interval, 'month');
});

// AA-36 (RF1): a refund takes back the REFUNDED PAYMENT's own interval, not the plan's.
const YEARLY_PRICE = 'price_1UfYA4R6nKocGJkCEgrFeCuH';
const SEC = (t) => Math.floor(t / 1000);
const refund = (id, o) => ({ id, object: 'charge', currency: 'usd', refunded: true, amount_refunded: o.amount, ...o });
// A teacher who pays monthly (a subscription), then switches to yearly in the portal.
async function monthlyThenYearly(uid, cus, { firstInvoice = null } = {}) {
    await auth.createUser({ uid, email: `${uid}@school.org` });
    await send(evt('checkout.session.completed', checkout({ mode: 'subscription', client_reference_id: uid, customer: cus, payment_intent: null, invoice: firstInvoice, amount_subtotal: 717, amount_total: 717 })));
    assert.equal(ms((await plan(uid)).proUntil), addMonth(NOW));
    const end = SEC(NOW + YEAR_MS);
    const res = await send(evt('invoice.paid', { id: `in_${uid}_switch`, object: 'invoice', billing_reason: 'subscription_update', customer: cus, amount_paid: 4183, currency: 'usd', payment_intent: `pi_${uid}_switch`,
        lines: { data: [{ price: { id: MONTHLY_PRICE }, period: { start: SEC(NOW), end: SEC(addMonth(NOW)) } }, { price: { id: YEARLY_PRICE, recurring: { interval: 'year' } }, period: { start: SEC(NOW), end } }] } }));
    assert.equal(res.body, 'plan_changed');
    const p = await plan(uid);
    assert.equal(p.interval, 'year');
    assert.equal(ms(p.proUntil), end * 1000);
    return end * 1000;
}

test('RF1: switched monthly -> yearly, then the old monthly charge is refunded: the year stays', async () => {
    const yearEnd = await monthlyThenYearly('teacher_sw', 'cus_sw', { firstInvoice: 'in_sw_first' });
    // The charge names its invoice (API versions before 2025-03).
    const res = await send(evt('charge.refunded', refund('ch_sw_month', { amount: 717, customer: 'cus_sw', payment_intent: 'pi_sw_first', invoice: 'in_sw_first' }), 'evt_sw_refund'));
    assert.equal(res.body, 'refund_kept_paid_period');
    const p = await plan('teacher_sw');
    assert.equal(p.plan, 'pro');
    assert.equal(ms(p.proUntil), yearEnd);          // before AA-36 this fell to NOW: a whole year lost
    assert.equal(p.interval, 'year');
    assert.match(p.note, /Refunded ch_sw_month/);
    const rec = (await col('stripe_events').doc('evt_sw_refund').get()).data();
    assert.equal(rec.interval, 'month');
    assert.equal(rec.intervalFrom, 'payment');
    assert.equal(rec.charge, 'ch_sw_month');
    assert.ok(rec.refunds);
});

test('RF1: the same, on an API version whose charge names no invoice (matched by amount and time)', async () => {
    const yearEnd = await monthlyThenYearly('teacher_sw2', 'cus_sw2');
    const res = await send(evt('charge.refunded', refund('ch_sw2_month', { amount: 717, customer: 'cus_sw2', payment_intent: 'pi_sw2_first', created: SEC(NOW) - 5 })));
    assert.equal(res.body, 'refund_kept_paid_period');
    assert.equal(ms((await plan('teacher_sw2')).proUntil), yearEnd);
});

test('RF1: payments recorded before AA-36 (no interval, no period): an old monthly refund takes a month, not the year', async () => {
    await auth.createUser({ uid: 'teacher_old', email: 'old@school.org' });
    const yearEnd = NOW + 300 * DAY;
    await col('stripe_customers').doc('cus_old').set({ uid: 'teacher_old' });
    await col('teacher_plans').doc('teacher_old').set({ plan: 'pro', proUntil: Timestamp.fromMillis(yearEnd), grantedBy: 'stripe', note: 'Stripe plan change in_old', interval: 'year', updatedAt: Timestamp.now() });
    await col('stripe_events').doc('evt_old_renewal').set({ type: 'invoice.paid', uid: 'teacher_old', customer: 'cus_old', kind: 'renewal', amount: 717, currency: 'usd', result: 'pro_extended', receivedAt: Timestamp.fromMillis(NOW - 90 * DAY) });
    await col('stripe_events').doc('evt_old_switch').set({ type: 'invoice.paid', uid: 'teacher_old', customer: 'cus_old', kind: 'plan_change', amount: 4183, currency: 'usd', result: 'plan_changed', receivedAt: Timestamp.fromMillis(NOW - 65 * DAY) });
    const res = await send(evt('charge.refunded', refund('ch_old_month', { amount: 717, customer: 'cus_old', created: SEC(NOW - 90 * DAY) }), 'evt_old_refund'));
    assert.equal(res.body, 'paid_year_refunded');
    const back = new Date(yearEnd); back.setUTCMonth(back.getUTCMonth() - 1);
    assert.equal(ms((await plan('teacher_old')).proUntil), back.getTime());
    const rec = (await col('stripe_events').doc('evt_old_refund').get()).data();
    assert.equal(rec.refunds, 'evt_old_renewal');
    assert.equal(rec.intervalFrom, 'amount');
});

test('RF1: refunding the yearly switch itself takes the year back, to the end of the month still paid for', async () => {
    await monthlyThenYearly('teacher_sw3', 'cus_sw3');
    const res = await send(evt('charge.refunded', refund('ch_sw3_year', { amount: 4183, customer: 'cus_sw3', payment_intent: 'pi_teacher_sw3_switch' })));
    assert.equal(res.body, 'refund_kept_paid_period');
    assert.equal(ms((await plan('teacher_sw3')).proUntil), addMonth(NOW));
});

test('RF1: monthly only: refunding an earlier month leaves the month in progress; refunding that one too ends Pro', async () => {
    await auth.createUser({ uid: 'teacher_m2', email: 'm2@school.org' });
    await col('stripe_customers').doc('cus_m2').set({ uid: 'teacher_m2' });
    // Paid a month ago; that month has just run out and the renewal is paid today.
    await col('teacher_plans').doc('teacher_m2').set({ plan: 'pro', proUntil: Timestamp.fromMillis(NOW - 1000), grantedBy: 'stripe', note: 'Stripe cs_m2', interval: 'month', updatedAt: Timestamp.now() });
    await col('stripe_events').doc('evt_m2_first').set({ type: 'checkout.session.completed', uid: 'teacher_m2', customer: 'cus_m2', invoice: 'in_m2_1', kind: 'payment', interval: 'month', amount: 717, currency: 'usd', result: 'pro_extended', periodEnd: Timestamp.fromMillis(NOW - 1000), receivedAt: Timestamp.fromMillis(NOW - 30 * DAY) });
    const renewal = await send(evt('invoice.paid', { id: 'in_m2_2', object: 'invoice', billing_reason: 'subscription_cycle', customer: 'cus_m2', amount_paid: 717, currency: 'usd', payment_intent: 'pi_m2_2',
        lines: { data: [{ price: { id: MONTHLY_PRICE, recurring: { interval: 'month' } }, period: { start: SEC(NOW), end: SEC(addMonth(NOW)) } }] } }));
    assert.equal(renewal.body, 'pro_extended');
    assert.equal(ms((await plan('teacher_m2')).proUntil), addMonth(NOW));

    const first = await send(evt('charge.refunded', refund('ch_m2_1', { amount: 717, customer: 'cus_m2', invoice: 'in_m2_1' })));
    assert.equal(first.body, 'refund_kept_paid_period');
    assert.equal(ms((await plan('teacher_m2')).proUntil), addMonth(NOW));

    const second = await send(evt('charge.refunded', refund('ch_m2_2', { amount: 717, customer: 'cus_m2', payment_intent: 'pi_m2_2' })));
    assert.equal(second.body, 'pro_ended_refund');
    assert.equal(ms((await plan('teacher_m2')).proUntil), NOW);
});

test('RF1: yearly only, paid twice by mistake: refunding either payment leaves exactly one year', async () => {
    for (const [uid, which] of [['teacher_twice_a', 'pi_twice_a_1'], ['teacher_twice_b', 'pi_twice_b_2']]) {
        await auth.createUser({ uid, email: `${uid}@school.org` });
        const tag = uid.slice(-1);
        await send(evt('checkout.session.completed', checkout({ client_reference_id: uid, payment_intent: `pi_twice_${tag}_1` })));
        await send(evt('checkout.session.completed', checkout({ client_reference_id: uid, payment_intent: `pi_twice_${tag}_2` })));
        assert.equal(ms((await plan(uid)).proUntil), NOW + 2 * YEAR_MS);
        const res = await send(evt('charge.refunded', refund(`ch_${uid}`, { amount: 4900, payment_intent: which })));
        assert.equal(res.body, 'paid_year_refunded');
        assert.equal(ms((await plan(uid)).proUntil), NOW + YEAR_MS);
    }
});

test('RF1: a replayed refund takes time back once: same event id, and the same charge under a new event id', async () => {
    await auth.createUser({ uid: 'teacher_replay', email: 'replay@school.org' });
    const june2027 = Date.parse('2027-06-30T23:59:59Z');
    await col('teacher_plans').doc('teacher_replay').set({ plan: 'pro', proUntil: Timestamp.fromMillis(june2027), grantedBy: 'admin', note: 'Founding Teacher', updatedAt: Timestamp.now() });
    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_replay', payment_intent: 'pi_replay_1', amount_subtotal: 717, amount_total: 717 })));
    await send(evt('checkout.session.completed', checkout({ client_reference_id: 'teacher_replay', payment_intent: 'pi_replay_2', amount_subtotal: 717, amount_total: 717 })));
    const two = addMonth(addMonth(june2027));
    assert.equal(ms((await plan('teacher_replay')).proUntil), two);
    const charge = refund('ch_replay', { amount: 717, payment_intent: 'pi_replay_1' });
    const e = evt('charge.refunded', charge, 'evt_replay');
    assert.equal((await send(e)).body, 'paid_year_refunded');
    const after = ms((await plan('teacher_replay')).proUntil);
    assert.ok(after < two && after > june2027);     // one month back, the free months and the other month kept
    assert.equal((await send(e)).body, 'duplicate');
    assert.equal((await send(evt('charge.refunded', charge, 'evt_replay_again'))).body, 'refund_already_applied');
    assert.equal(ms((await plan('teacher_replay')).proUntil), after);
    assert.equal((await col('stripe_events').doc('evt_replay_again').get()).data().amount, 0);
});

test('other event types get 200 and are ignored; GET is refused', async () => {
    const res = await send(evt('payment_intent.created', { id: 'pi_x' }, 'evt_other'));
    assert.equal(res.statusCode, 200);
    assert.equal(res.body, 'ignored');
    assert.equal((await col('stripe_events').doc('evt_other').get()).exists, false);
    const r = { status(c) { this.statusCode = c; return this; }, send() { return this; } };
    await handler({ method: 'GET', headers: {} }, r);
    assert.equal(r.statusCode, 405);
});
