import { eq, isNotNull } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { stripeEvents } from "@/db/schema";
import { stripe } from "@/lib/stripe";
import { markPaid, releaseOrder, syncRefund } from "@/server/checkout";

const HANDLED = new Set(["checkout.session.completed", "checkout.session.expired", "charge.refunded"]);

export async function POST(req: Request) {
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  if (!HANDLED.has(event.type)) return Response.json({ received: true });

  // Claim the event: a redelivery of one that succeeded is skipped; one that failed is claimed again and retried.
  const [claimed] = await db
    .insert(stripeEvents)
    .values({ eventId: event.id, type: event.type })
    .onConflictDoUpdate({ target: stripeEvents.eventId, set: { error: null, processedAt: new Date() }, setWhere: isNotNull(stripeEvents.error) })
    .returning({ id: stripeEvents.eventId });
  if (!claimed) return Response.json({ received: true });

  try {
    // Re-read through the SDK: the event body follows the endpoint's API version, which may predate the fields we read.
    if (event.type === "checkout.session.completed") await markPaid(await stripe.checkout.sessions.retrieve(event.data.object.id));
    else if (event.type === "checkout.session.expired") await releaseOrder(Number(event.data.object.metadata?.orderId) || 0, "Checkout expired; items back in stock");
    else if (event.type === "charge.refunded") await syncRefund(event.data.object);
    return Response.json({ received: true });
  } catch (err) {
    // Recorded for the admin dashboard's webhook-failure list; the 500 makes Stripe retry.
    console.error(`[stripe] ${event.type} ${event.id} failed:`, err);
    await db.update(stripeEvents).set({ error: err instanceof Error ? err.message : String(err) }).where(eq(stripeEvents.eventId, event.id));
    return new Response("Webhook handler failed", { status: 500 });
  }
}
