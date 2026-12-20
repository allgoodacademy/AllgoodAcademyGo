// THE STRIPE WEBHOOK: turns Mission Control Pro on after a payment (2026-11-25).
//
// Stripe POSTs an event here; we verify its signature, then write teacher_plans/{uid} with
// the Admin SDK (which bypasses firestore.rules, but keeps rule #13's exact shape: plan,
// proUntil, grantedBy, note, updatedAt). Insider's Plan control stays the manual override.
//
// This file is the whole behaviour, kept free of firebase-functions so the tests can drive it
// directly against the Firestore and Auth emulators (functions/test/). index.js wires it up.
//
// WHAT IS NEVER DONE HERE
//   - No call to the Stripe API. Everything needed is in the signed event itself, and
//     signature checking (Stripe.webhooks.constructEvent) is local HMAC work, no API key.
//   - No full payload, email address or secret in any log line. Logs carry event id and type.
//   - No guessing. A payment we can't tie to an account goes to stripe_unmatched for the
//     founder, never to "the closest" teacher.

'use strict';

const Stripe = require('stripe');
const { Timestamp, FieldValue } = require('firebase-admin/firestore');

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

// THE TWO PRO PRICES (AA-34, 2026-11-29), both on Stripe product prod_VgvpVARJeFnacO. Mirrors
// public/mission-control/plan-config.js (PRO_PLANS); change both together. A payment buys a
// year or a calendar month depending on which price it was for.
const PRO_PRICES = {
    year: { priceId: 'price_1UfYA4R6nKocGJkCEgrFeCuH', amount: 4900 },
    month: { priceId: 'price_1Ugzm0R6nKocGJkCQNzz1p5y', amount: 717, lookupKey: 'pro_monthly' },
};
const INTERVAL_BY_PRICE = { [PRO_PRICES.year.priceId]: 'year', [PRO_PRICES.month.priceId]: 'month' };

// One calendar month later (UTC), clamped to the month's last day: Jan 31 -> Feb 28.
function addMonth(ms) {
    const d = new Date(ms);
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
    return d.getTime();
}
// Months back, for a refund of a monthly payment.
function subMonth(ms) {
    const d = new Date(ms);
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 1);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
    return d.getTime();
}
const addInterval = (ms, interval) => (interval === 'month' ? addMonth(ms) : ms + YEAR_MS);
const subInterval = (ms, interval) => (interval === 'month' ? subMonth(ms) : ms - YEAR_MS);

/* Which price a checkout session or invoice was for, from the signed event alone (no Stripe
   API call). In order: a price id or recurring interval on its line items (invoices carry
   them; a session only when expanded), then the amount BEFORE discounts (so a promo code
   can't turn a yearly payment into a monthly one), else 'year', the behaviour before AA-34. */
function priceOfLine(line) {
    if (!line) return null;
    const p = line.price || (line.plan ? { id: line.plan.id, recurring: { interval: line.plan.interval } } : null);
    const pd = line.pricing && line.pricing.price_details;   // API versions from 2025-03 on
    const id = (p && (typeof p === 'string' ? p : p.id)) || (pd && (typeof pd.price === 'string' ? pd.price : pd.price && pd.price.id)) || null;
    if (id && INTERVAL_BY_PRICE[id]) return INTERVAL_BY_PRICE[id];
    const iv = p && p.recurring && p.recurring.interval;
    if (iv === 'month' || iv === 'year') return iv;
    return null;
}
function intervalOf(obj, fallback = 'year') {
    const lines = ((obj && (obj.line_items || obj.lines) && (obj.line_items || obj.lines).data) || []).slice()
        // The line that runs latest is the plan going forward (a switch lists the old price too).
        .sort((a, b) => ((b.period && b.period.end) || 0) - ((a.period && a.period.end) || 0));
    for (const l of lines) { const iv = priceOfLine(l); if (iv) return iv; }
    const before = typeof obj.amount_subtotal === 'number' ? obj.amount_subtotal : (typeof obj.subtotal === 'number' ? obj.subtotal : null);
    if (before === PRO_PRICES.month.amount) return 'month';
    if (before === PRO_PRICES.year.amount) return 'year';
    return fallback;
}
const amountInterval = (a) => (a === PRO_PRICES.month.amount ? 'month' : a === PRO_PRICES.year.amount ? 'year' : null);
const idOf = (v) => (typeof v === 'string' ? v : (v && v.id) || null);
// A refunded charge with no id in common with a recorded payment is tied to the payment of
// the same amount made within a day of it (AA-36).
const MATCH_WINDOW_MS = 24 * 60 * 60 * 1000;
const NOTE_MAX = 500;                       // firestore.rules #13 caps note at 500 characters
const UID_RE = /^[A-Za-z0-9_-]{1,128}$/;    // what a Firebase Auth uid looks like

const HANDLED = new Set([
    'checkout.session.completed',
    'invoice.paid',
    'customer.subscription.deleted',
    'charge.refunded',
]);

function toMs(t) {
    if (!t) return 0;
    if (typeof t.toMillis === 'function') return t.toMillis();
    if (typeof t === 'number') return t;
    return 0;
}

/**
 * Build the request handler.
 *   db, auth     firebase-admin Firestore and Auth instances
 *   appId        'allgood-academy' (artifacts/{appId}/...)
 *   getSecret()  returns the webhook signing secret (defineSecret's .value() in production)
 *   now()        clock, overridable in tests
 *   log          { info, warn, error } — never handed a payload or an email
 */
function createStripeWebhookHandler({ db, auth, appId, getSecret, now = () => Date.now(), log = console }) {
    const col = (name) => db.collection('artifacts').doc(appId).collection(name);
    const planRef = (uid) => col('teacher_plans').doc(uid);
    const paidAt = (event) => Timestamp.fromMillis((event.created || Math.floor(now() / 1000)) * 1000);

    // ── who paid ────────────────────────────────────────────────────────────────
    async function authUidExists(uid) {
        if (!uid || !UID_RE.test(uid)) return false;
        try { await auth.getUser(uid); return true; } catch (e) { return false; }
    }
    async function uidByEmail(email) {
        if (!email || typeof email !== 'string') return null;
        try { return (await auth.getUserByEmail(email.trim().toLowerCase())).uid; } catch (e) { return null; }
    }
    async function uidByCustomer(customerId) {
        if (!customerId) return null;
        const snap = await col('stripe_customers').doc(customerId).get();
        return snap.exists ? (snap.data().uid || null) : null;
    }
    // A one-time Payment Link usually creates no Stripe customer, so a refund's charge may
    // carry only its payment_intent. The checkout event we recorded remembers it.
    async function uidByPaymentIntent(paymentIntent) {
        if (!paymentIntent) return null;
        const q = await col('stripe_events').where('paymentIntent', '==', paymentIntent).limit(1).get();
        return q.empty ? null : (q.docs[0].data().uid || null);
    }

    // ── writes ──────────────────────────────────────────────────────────────────
    // One transaction per event: the "seen" marker and the plan change land together, so a
    // crash between them can't leave an event marked done with no plan, and a retry of an
    // event already applied changes nothing.
    async function applyOnce(event, record, mutate) {
        const evRef = col('stripe_events').doc(event.id);
        return db.runTransaction(async (tx) => {
            const seen = await tx.get(evRef);
            if (seen.exists) return 'duplicate';
            // mutate returns the result, or { result, record } when the transaction itself
            // works out something worth keeping on the event (what the payment bought, AA-36).
            const out = mutate ? await mutate(tx) : 'ok';
            const result = typeof out === 'string' ? out : out.result;
            tx.set(evRef, {
                type: event.type,
                receivedAt: FieldValue.serverTimestamp(),
                result,
                ...record,
                ...(typeof out === 'string' ? {} : out.record),
            });
            return result;
        });
    }

    // Extend Pro by what was paid for (a year, or a calendar month since AA-34) from
    // max(now, current proUntil): a Founding Teacher whose free Pro runs to June 2027 and pays
    // today gets June 2028, losing nothing. refundedBefore (set by hand in Insider) is kept.
    function extendPlan(tx, uid, note, interval) {
        return tx.get(planRef(uid)).then((snap) => {
            const cur = snap.exists ? snap.data() : {};
            const curUntil = cur.plan === 'pro' ? toMs(cur.proUntil) : 0;
            const until = addInterval(Math.max(now(), curUntil), interval);
            // periodEnd (AA-36): kept on the event only when this payment's period starts at
            // the payment itself. A payment stacked on Pro the teacher already had (a Founding
            // Teacher, a second payment by mistake) fixes no date of its own. A refund of some
            // other payment never cuts Pro below a recorded periodEnd.
            const record = curUntil <= now() ? { periodEnd: Timestamp.fromMillis(until) } : {};
            tx.set(planRef(uid), {
                plan: 'pro',
                proUntil: Timestamp.fromMillis(until),
                grantedBy: 'stripe',
                note: String(note).slice(0, NOTE_MAX),
                interval,
                ...(cur.refundedBefore === true ? { refundedBefore: true } : {}),
                updatedAt: FieldValue.serverTimestamp(),
            });
            return { result: 'pro_extended', record };
        });
    }

    async function unmatched(event, fields) {
        return applyOnce(event, { uid: null }, async (tx) => {
            tx.set(col('stripe_unmatched').doc(event.id), {
                type: event.type,
                email: fields.email || null,
                amount: typeof fields.amount === 'number' ? fields.amount : null,   // minor units (cents)
                currency: fields.currency || null,
                date: Timestamp.fromMillis((event.created || Math.floor(now() / 1000)) * 1000),
                stripeId: fields.stripeId || null,
                reason: fields.reason,
            });
            return 'unmatched';
        });
    }

    // ── events ──────────────────────────────────────────────────────────────────
    async function onCheckoutCompleted(event) {
        const s = event.data.object;
        const email = (s.customer_details && s.customer_details.email) || s.customer_email || null;
        const base = { email, amount: s.amount_total, currency: s.currency, stripeId: s.id };
        // 'unpaid' means a delayed payment method that hasn't cleared. Nothing is granted
        // for money not received; the founder sees it in Insider instead.
        if (s.payment_status && !['paid', 'no_payment_required'].includes(s.payment_status)) {
            return unmatched(event, { ...base, reason: 'not_paid_yet' });
        }
        let uid = (await authUidExists(s.client_reference_id)) ? s.client_reference_id : null;
        let matchedBy = 'client_reference_id';
        if (!uid) { uid = await uidByEmail(email); matchedBy = 'email'; }
        if (!uid) return unmatched(event, { ...base, reason: 'no_account' });

        const customer = typeof s.customer === 'string' ? s.customer : (s.customer && s.customer.id) || null;
        const paymentIntent = typeof s.payment_intent === 'string' ? s.payment_intent : (s.payment_intent && s.payment_intent.id) || null;
        // amount / currency (minor units, e.g. cents) are kept on the event record since 2026-11-28
        // so Insider's Revenue card can add payments up; `kind` says which way the money went.
        const interval = intervalOf(s);
        // invoice and paidAt (AA-36) let a later refund find the payment it gives back.
        return applyOnce(event, { uid, matchedBy, customer, paymentIntent, invoice: idOf(s.invoice), paidAt: paidAt(event), mode: s.mode || null, kind: 'payment', interval, amount: typeof s.amount_total === 'number' ? s.amount_total : null, currency: s.currency || null }, async (tx) => {
            const out = await extendPlan(tx, uid, `Stripe ${s.id}`, interval);
            if (customer) {
                tx.set(col('stripe_customers').doc(customer), { uid, updatedAt: FieldValue.serverTimestamp() });
            }
            return out;
        });
    }

    async function onInvoicePaid(event) {
        const inv = event.data.object;
        // Renewals ('subscription_cycle') extend Pro by the price's interval. A plan switch in
        // the customer portal ('subscription_update', e.g. monthly -> yearly, which Stripe
        // prorates and charges at once) runs Pro to the end of the new period. The first
        // invoice of a subscription ('subscription_create') arrives alongside
        // checkout.session.completed, which already granted the period; counting it too would
        // give two periods for one payment.
        const isCycle = inv.billing_reason === 'subscription_cycle';
        const isSwitch = inv.billing_reason === 'subscription_update' && typeof inv.amount_paid === 'number' && inv.amount_paid > 0;
        if (!isCycle && !isSwitch) return applyOnce(event, { uid: null }, null).then(() => 'ignored');
        const customer = typeof inv.customer === 'string' ? inv.customer : (inv.customer && inv.customer.id) || null;
        let uid = await uidByCustomer(customer);
        let matchedBy = 'customer';
        if (!uid) { uid = await uidByEmail(inv.customer_email); matchedBy = 'email'; }
        if (!uid) {
            return unmatched(event, { email: inv.customer_email, amount: inv.amount_paid, currency: inv.currency, stripeId: inv.id, reason: 'renewal_no_account' });
        }
        const kind = isCycle ? 'renewal' : 'plan_change';
        // What a refund needs to find this payment again (AA-36): its invoice id, and the payment
        // intent and charge on API versions that still put them on the invoice.
        const link = { invoice: inv.id || null, paymentIntent: idOf(inv.payment_intent), charge: idOf(inv.charge), paidAt: paidAt(event) };
        return applyOnce(event, { uid, matchedBy, customer, kind, ...link, amount: typeof inv.amount_paid === 'number' ? inv.amount_paid : null, currency: inv.currency || null }, async (tx) => {
            const snap = await tx.get(planRef(uid));
            const cur = snap.exists ? snap.data() : {};
            const interval = intervalOf(inv, cur.interval === 'month' ? 'month' : 'year');
            if (isCycle) {
                const out = await extendPlan(tx, uid, `Stripe renewal ${inv.id}`, interval);
                return { result: out.result, record: { interval, ...out.record } };
            }
            // A switch: the latest period end on the invoice's lines, never earlier than what
            // the teacher already has.
            const ends = ((inv.lines && inv.lines.data) || []).map((l) => (l.period && l.period.end ? l.period.end * 1000 : 0));
            const curUntil = cur.plan === 'pro' ? toMs(cur.proUntil) : 0;
            const periodEnd = Math.max(0, ...ends);
            const until = Math.max(curUntil, periodEnd || addInterval(Math.max(now(), curUntil), interval));
            tx.set(planRef(uid), {
                plan: 'pro',
                proUntil: Timestamp.fromMillis(until),
                grantedBy: 'stripe',
                note: `Stripe plan change ${inv.id}`.slice(0, NOTE_MAX),
                interval,
                ...(cur.refundedBefore === true ? { refundedBefore: true } : {}),
                updatedAt: FieldValue.serverTimestamp(),
            });
            // Stripe's own period end when the invoice states one; else the same rule as extendPlan.
            const fixed = periodEnd || (curUntil <= now() ? until : 0);
            return { result: 'plan_changed', record: { interval, ...(fixed ? { periodEnd: Timestamp.fromMillis(fixed) } : {}) } };
        });
    }

    // ── refunds (AA-36) ─────────────────────────────────────────────────────────
    // A signed charge.refunded event carries the charge only: no invoice lines, no price. So
    // what the refunded payment bought comes from our own record of that payment.
    const isPayment = (d) => !!d.uid && (['payment', 'renewal', 'plan_change'].includes(d.kind) || (!d.kind && d.type === 'checkout.session.completed'));
    function paymentFor(ch, payments) {
        const pi = idOf(ch.payment_intent);
        const inv = idOf(ch.invoice);
        const byId = payments.find((p) => pi && p.data.paymentIntent === pi)
            || payments.find((p) => inv && p.data.invoice === inv)
            || payments.find((p) => p.data.charge && p.data.charge === ch.id);
        if (byId) return byId;
        if (typeof ch.amount !== 'number' || !ch.created) return null;
        const at = ch.created * 1000;
        const near = payments
            .filter((p) => p.data.amount === ch.amount)
            .map((p) => ({ p, gap: Math.abs((toMs(p.data.paidAt) || toMs(p.data.receivedAt)) - at) }))
            .filter((x) => x.gap <= MATCH_WINDOW_MS)
            .sort((x, y) => x.gap - y.gap);
        return near.length ? near[0].p : null;
    }

    async function onChargeRefunded(event) {
        const ch = event.data.object;
        const customer = typeof ch.customer === 'string' ? ch.customer : (ch.customer && ch.customer.id) || null;
        const paymentIntent = typeof ch.payment_intent === 'string' ? ch.payment_intent : (ch.payment_intent && ch.payment_intent.id) || null;
        let uid = (await uidByCustomer(customer)) || (await uidByPaymentIntent(paymentIntent));
        if (!uid) uid = await uidByEmail(ch.billing_details && ch.billing_details.email);
        if (!uid) {
            return unmatched(event, {
                email: (ch.billing_details && ch.billing_details.email) || null,
                amount: ch.amount_refunded, currency: ch.currency, stripeId: ch.id, reason: 'refund_no_account',
            });
        }
        const full = ch.refunded === true || (typeof ch.amount === 'number' && ch.amount_refunded >= ch.amount);
        return applyOnce(event, { uid, customer, paymentIntent, charge: ch.id || null, full, kind: 'refund', amount: typeof ch.amount_refunded === 'number' ? ch.amount_refunded : null, currency: ch.currency || null }, async (tx) => {
            const snap = await tx.get(planRef(uid));
            const cur = snap.exists ? snap.data() : null;
            if (!cur) return 'refund_no_plan';
            if (!full) {
                const amt = typeof ch.amount_refunded === 'number' ? ` (${(ch.amount_refunded / 100).toFixed(2)} ${String(ch.currency || '').toUpperCase()})` : '';
                tx.set(planRef(uid), {
                    note: `${cur.note ? `${cur.note} · ` : ''}Partial refund ${ch.id}${amt}`.slice(0, NOTE_MAX),
                    updatedAt: FieldValue.serverTimestamp(),
                }, { merge: true });
                return 'partial_refund_noted';
            }
            // Full refund: take back only the period that was paid for (founder decision,
            // 2026-11-25). A teacher who just paid ends at about now; a Founding Teacher whose
            // free Pro ran to June 2027 and who then paid and was refunded goes back to June
            // 2027 instead of losing the free months. Never earlier than now. The plan stays
            // 'pro' with its end date, so Mission Control reads an ended plan as "ended" and
            // nothing is deleted.
            //
            // AA-36: the period is the REFUNDED PAYMENT's own (a month for a monthly payment, a
            // year for a yearly one), not the plan the teacher is on today. A teacher who paid
            // monthly, switched to yearly and is then refunded the old monthly charge must not
            // lose the year.
            const events = (await tx.get(col('stripe_events').where('uid', '==', uid))).docs.map((d) => ({ id: d.id, data: d.data() }));
            // This charge's time was already taken back under another event id: nothing more.
            if (ch.id && events.some((e) => e.data.kind === 'refund' && e.data.full === true && e.data.charge === ch.id && e.data.result !== 'refund_no_plan')) {
                return { result: 'refund_already_applied', record: { amount: 0 } };
            }
            const refunded = new Set(events.filter((e) => e.data.kind === 'refund' && e.data.full === true && e.data.refunds).map((e) => e.data.refunds));
            const standing = events.filter((e) => isPayment(e.data) && !refunded.has(e.id));
            const paid = paymentFor(ch, standing);

            // Which interval the refunded payment bought, best evidence first: lines on the
            // charge's own invoice (only when Stripe sends the invoice expanded), our record of
            // the payment, the price it matches ($7.17 monthly, $49 yearly), and only then the
            // plan as it stands today (the rule before AA-36).
            let interval = ch.invoice && typeof ch.invoice === 'object' ? intervalOf(ch.invoice, null) : null;
            let intervalFrom = 'charge';
            if (!interval && paid && (paid.data.interval === 'month' || paid.data.interval === 'year')) { interval = paid.data.interval; intervalFrom = 'payment'; }
            if (!interval) { interval = amountInterval(paid ? paid.data.amount : null) || amountInterval(ch.amount); intervalFrom = 'amount'; }
            if (!interval) { interval = cur.interval === 'month' ? 'month' : 'year'; intervalFrom = 'plan'; }

            const curUntil = cur.plan === 'pro' ? toMs(cur.proUntil) : 0;
            const takenBack = Math.max(now(), subInterval(curUntil, interval));
            // Never below the end of a period another payment, still standing, has paid for
            // (and never above what the teacher has now).
            const paidFor = Math.max(0, ...standing.filter((e) => !paid || e.id !== paid.id).map((e) => toMs(e.data.periodEnd)));
            const until = Math.max(takenBack, Math.min(paidFor, curUntil));
            tx.set(planRef(uid), {
                plan: cur.plan === 'pro' ? 'pro' : 'free',
                proUntil: Timestamp.fromMillis(until),
                grantedBy: 'stripe',
                note: `${until > now() && cur.note ? `${cur.note} · ` : ''}Refunded ${ch.id}`.slice(0, NOTE_MAX),
                ...(cur.interval ? { interval: cur.interval } : {}),
                ...(cur.refundedBefore === true ? { refundedBefore: true } : {}),
                updatedAt: FieldValue.serverTimestamp(),
            });
            const result = until > takenBack ? 'refund_kept_paid_period' : (until > now() ? 'paid_year_refunded' : 'pro_ended_refund');
            return { result, record: { refunds: paid ? paid.id : null, interval, intervalFrom } };
        });
    }

    // ── the endpoint ────────────────────────────────────────────────────────────
    return async function handleStripeWebhook(req, res) {
        if (req.method !== 'POST') { res.status(405).send('Method not allowed'); return; }
        const sig = req.headers && req.headers['stripe-signature'];
        const raw = req.rawBody;
        if (!sig || !raw) { res.status(400).send('Missing signature'); return; }
        let event;
        try {
            event = Stripe.webhooks.constructEvent(raw, sig, getSecret());
        } catch (e) {
            log.warn('[stripe] rejected: bad signature');
            res.status(400).send('Bad signature');
            return;
        }
        if (!HANDLED.has(event.type)) { res.status(200).send('ignored'); return; }
        try {
            let result;
            if (event.type === 'checkout.session.completed') result = await onCheckoutCompleted(event);
            else if (event.type === 'invoice.paid') result = await onInvoicePaid(event);
            else if (event.type === 'charge.refunded') result = await onChargeRefunded(event);
            else {
                // customer.subscription.deleted: Pro runs to its proUntil and then lapses on its
                // own (firestore.rules isProTeacher). Recorded so retries are cheap, nothing else.
                result = await applyOnce(event, { uid: null }, null).then((r) => (r === 'duplicate' ? r : 'no_change'));
            }
            log.info(`[stripe] ${event.id} ${event.type} -> ${result}`);
            res.status(200).send(result);
        } catch (e) {
            // A 500 makes Stripe retry later, which is what we want for a transient failure.
            log.error(`[stripe] ${event.id} ${event.type} failed: ${e && e.code ? e.code : 'error'}`);
            res.status(500).send('error');
        }
    };
}

module.exports = { createStripeWebhookHandler, YEAR_MS, PRO_PRICES, addMonth, intervalOf };
