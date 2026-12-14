import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import type Stripe from "stripe";
import { db } from "@/db";
import * as s from "@/db/schema";
import { sendOrderEmail } from "@/lib/email";
import { stripe } from "@/lib/stripe";
import { formatPrice } from "@/lib/utils";
import { loadOrder } from "./orders";

// Stripe → order state. Every transition is a conditional UPDATE, so the webhook, the success page and Stripe's
// retries can all call these and each change still lands once.

/** pending → paid: copies Stripe's totals and address, clears the bought lines from the bag, emails the receipt. */
export async function markPaid(session: Stripe.Checkout.Session) {
  const orderId = Number(session.metadata?.orderId);
  if (session.payment_status !== "paid" || !orderId) return; // not ours (e.g. a Payment Link) or not paid yet
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const ship = session.collected_information?.shipping_details;
  const t = session.total_details;
  const paymentMethod = await paymentLabel(pi);

  const paid = await db.transaction(async (tx) => {
    const [o] = await tx
      .update(s.orders)
      .set({
        status: "paid",
        stripePaymentIntentId: pi ?? null,
        subtotalCents: session.amount_subtotal ?? 0,
        shippingCents: t?.amount_shipping ?? 0,
        taxCents: t?.amount_tax ?? 0,
        discountCents: t?.amount_discount ?? 0,
        totalCents: session.amount_total ?? 0,
        shippingAddress: ship && {
          name: ship.name,
          line1: ship.address.line1 ?? "",
          line2: ship.address.line2 ?? undefined,
          city: ship.address.city ?? "",
          state: ship.address.state ?? "",
          zip: ship.address.postal_code ?? "",
          country: ship.address.country ?? "",
        },
        paymentMethod,
        updatedAt: new Date(),
      })
      .where(and(eq(s.orders.id, orderId), eq(s.orders.status, "pending")))
      .returning({ id: s.orders.id, userId: s.orders.userId });
    if (!o) return null;
    await tx.insert(s.orderEvents).values({ orderId: o.id, status: "paid", actor: "Stripe" });
    if (o.userId)
      await tx.execute(sql`delete from cart_items where cart_id = (select id from carts where user_id = ${o.userId})
        and variant_id in (select variant_id from order_items where order_id = ${o.id})`);
    return o;
  });

  if (paid)
    after(async () => {
      const order = await loadOrder(paid.id);
      if (order) await sendOrderEmail("confirmation", order);
    });
}

async function paymentLabel(pi?: string) {
  if (!pi) return "Card";
  const intent = await stripe.paymentIntents.retrieve(pi, { expand: ["latest_charge"] });
  const card = (intent.latest_charge as Stripe.Charge | null)?.payment_method_details?.card;
  if (!card) return "Card";
  if (card.wallet?.type === "apple_pay") return "Apple Pay";
  if (card.wallet?.type === "google_pay") return "Google Pay";
  const brand = card.brand ?? "card";
  return `${brand.charAt(0).toUpperCase()}${brand.slice(1)} •••• ${card.last4}`;
}

/** pending → cancelled (session expired, or it never started): the held stock goes back. */
export async function releaseOrder(orderId: number, note: string) {
  const released = await db.transaction(async (tx) => {
    const [o] = await tx
      .update(s.orders)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(s.orders.id, orderId), eq(s.orders.status, "pending")))
      .returning({ id: s.orders.id });
    if (!o) return false;
    await tx.execute(sql`update product_variants v set stock = v.stock + i.qty from order_items i where i.order_id = ${o.id} and i.variant_id = v.id`);
    await tx.insert(s.orderEvents).values({ orderId: o.id, status: "cancelled", note, actor: "Stripe" });
    return true;
  });
  if (released) revalidateTag("products", "max");
}

/**
 * Mirrors the charge's running refund total, so refunds from the admin dialog and the Stripe dashboard both land,
 * and emails the customer once per refund (a repeat call sees no change and sends nothing).
 */
export async function syncRefund(charge: Stripe.Charge, actor = "Stripe") {
  const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!pi) return;
  const refund = await db.transaction(async (tx) => {
    const [o] = await tx.select().from(s.orders).where(eq(s.orders.stripePaymentIntentId, pi)).for("update");
    if (!o || o.refundedCents === charge.amount_refunded) return null;
    const status = charge.amount_refunded >= o.totalCents ? "refunded" : "partially_refunded";
    const cents = charge.amount_refunded - o.refundedCents;
    await tx.update(s.orders).set({ refundedCents: charge.amount_refunded, status, updatedAt: new Date() }).where(eq(s.orders.id, o.id));
    await tx.insert(s.orderEvents).values({ orderId: o.id, status, note: `${formatPrice(cents)} refunded`, actor });
    return { orderId: o.id, cents };
  });

  if (refund)
    after(async () => {
      const order = await loadOrder(refund.orderId);
      if (order) await sendOrderEmail("refunded", order, refund.cents);
    });
}

/** Success page: the shopper can land before the webhook does, so settle the order from the session itself. */
export async function confirmCheckout(sessionId: string, userId: string) {
  const [o] = await db
    .select({ id: s.orders.id, status: s.orders.status })
    .from(s.orders)
    .where(and(eq(s.orders.stripeCheckoutSessionId, sessionId), eq(s.orders.userId, userId)));
  if (!o) return undefined;
  if (o.status === "pending") await markPaid(await stripe.checkout.sessions.retrieve(sessionId));
  return loadOrder(o.id);
}

/** Cancel page: expire the session now; the `checkout.session.expired` webhook then puts the stock back. */
export async function cancelCheckout(orderId: number, userId: string) {
  const [o] = await db
    .select({ sessionId: s.orders.stripeCheckoutSessionId })
    .from(s.orders)
    .where(and(eq(s.orders.id, orderId), eq(s.orders.userId, userId), eq(s.orders.status, "pending")));
  // Throws if it was paid or already expired; either way there is nothing to release here.
  if (o?.sessionId) await stripe.checkout.sessions.expire(o.sessionId).catch(() => {});
}
