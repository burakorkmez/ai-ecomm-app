import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { requireAdmin, requireUser } from "@/lib/auth/server";
import { LOW_STOCK, orderNumber, type AdminOrder, type Order } from "@/lib/catalog";
import { formatPrice } from "@/lib/utils";
import { getAllProducts } from "./catalog";

// Orders are read fresh (never cached): they're per-user or admin-only, and change with every status update.

type OrderRow = typeof s.orders.$inferSelect;

/** Rows → the UI's Order shape, with items (+ product slug for links) and the event timeline. */
async function hydrate(rows: OrderRow[]): Promise<AdminOrder[]> {
  if (!rows.length) return [];
  const ids = rows.map((o) => o.id);
  const [items, events] = await Promise.all([
    db
      .select({ item: s.orderItems, slug: s.products.slug })
      .from(s.orderItems)
      .leftJoin(s.products, eq(s.products.id, s.orderItems.productId))
      .where(inArray(s.orderItems.orderId, ids))
      .orderBy(asc(s.orderItems.id)),
    db.select().from(s.orderEvents).where(inArray(s.orderEvents.orderId, ids)).orderBy(asc(s.orderEvents.createdAt), asc(s.orderEvents.id)),
  ]);
  return rows.map((o) => ({
    id: String(o.id),
    number: orderNumber(o.id),
    date: o.createdAt.toISOString(),
    status: o.status,
    items: items
      .filter((r) => r.item.orderId === o.id)
      .map(({ item, slug }) => ({
        slug: slug ?? "",
        name: item.name,
        image: item.imageUrl,
        options: item.options ?? undefined,
        unitPriceCents: item.unitPriceCents,
        qty: item.qty,
      })),
    subtotalCents: o.subtotalCents,
    shippingCents: o.shippingCents,
    taxCents: o.taxCents,
    discountCents: o.discountCents,
    totalCents: o.totalCents,
    refundedCents: o.refundedCents,
    carrier: o.carrier ?? undefined,
    trackingNumber: o.trackingNumber ?? undefined,
    events: events
      .filter((e) => e.orderId === o.id)
      .map((e) => ({ status: e.status, at: e.createdAt.toISOString(), note: e.note ?? undefined, actor: e.actor })),
    customer: { name: o.shippingAddress?.name || o.email, email: o.email },
    shippingAddress: o.shippingAddress ?? { name: "", line1: "", city: "", state: "", zip: "", country: "" },
    payment: o.paymentMethod ?? "Card",
  }));
}

/* ---------- Customer ---------- */

// A checkout attempt becomes a real order only once Stripe has taken payment; until then (or once it expires) shoppers don't see it.
const placed = or(isNull(s.orders.stripeCheckoutSessionId), isNotNull(s.orders.stripePaymentIntentId));

export async function getMyOrders(): Promise<AdminOrder[]> {
  const user = await requireUser();
  return hydrate(await db.select().from(s.orders).where(and(eq(s.orders.userId, user.id), placed)).orderBy(desc(s.orders.createdAt)));
}

/** Ownership-checked: someone else's order id reads as "not found". */
export async function getMyOrder(id: string): Promise<AdminOrder | undefined> {
  const user = await requireUser();
  const n = Number(id);
  if (!Number.isSafeInteger(n)) return undefined;
  const rows = await db.select().from(s.orders).where(and(eq(s.orders.id, n), eq(s.orders.userId, user.id), placed));
  return (await hydrate(rows))[0];
}

/** For the stylist chat: the signed-in shopper's orders, or none. */
export async function getOrdersFor(userId: string): Promise<Order[]> {
  return hydrate(await db.select().from(s.orders).where(and(eq(s.orders.userId, userId), placed)).orderBy(desc(s.orders.createdAt)).limit(10));
}

/* ---------- Admin ---------- */

// ponytail: loads every order for the client-side table (fine for a few thousand); paginate in SQL past that.
export async function getAdminOrders() {
  await requireAdmin();
  return hydrate(await db.select().from(s.orders).orderBy(desc(s.orders.createdAt)));
}

export async function getAdminOrder(id: string) {
  await requireAdmin();
  const n = Number(id);
  return Number.isSafeInteger(n) ? loadOrder(n) : undefined;
}

/** No auth check: for trusted server code only (Stripe webhook, confirmation emails). */
export async function loadOrder(id: number) {
  return (await hydrate(await db.select().from(s.orders).where(eq(s.orders.id, id))))[0];
}

const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
// Money that actually came in: paid orders onward, minus refunds.
const counted = sql`${s.orders.status} not in ('pending', 'cancelled')`;

export async function getDashboard() {
  await requireAdmin();
  const since = new Date(Date.now() - 90 * DAY);
  const [daily, top, recent, failures, catalog] = await Promise.all([
    db
      .select({
        day: sql<string>`to_char(${s.orders.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`,
        orders: sql<number>`count(*)::int`,
        revenueCents: sql<number>`coalesce(sum(${s.orders.totalCents} - ${s.orders.refundedCents}), 0)::int`,
      })
      .from(s.orders)
      .where(and(gte(s.orders.createdAt, since), counted))
      .groupBy(sql`1`),
    db
      .select({
        id: s.orderItems.productId,
        units: sql<number>`sum(${s.orderItems.qty})::int`,
        revenueCents: sql<number>`sum(${s.orderItems.qty} * ${s.orderItems.unitPriceCents})::int`,
      })
      .from(s.orderItems)
      .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .where(and(gte(s.orders.createdAt, new Date(Date.now() - 30 * DAY)), counted, isNotNull(s.orderItems.productId)))
      .groupBy(s.orderItems.productId)
      .orderBy(sql`3 desc`)
      .limit(5),
    db.select().from(s.orders).orderBy(desc(s.orders.createdAt)).limit(6).then(hydrate),
    db.select().from(s.stripeEvents).where(isNotNull(s.stripeEvents.error)).orderBy(desc(s.stripeEvents.processedAt)).limit(5),
    getAllProducts(),
  ]);

  // Dense 90-day series (days without orders are zero), oldest first.
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const revenueSeries = Array.from({ length: 90 }, (_, i) => {
    const date = isoDay(new Date(Date.now() - (89 - i) * DAY));
    return { date, orders: byDay.get(date)?.orders ?? 0, revenueCents: byDay.get(date)?.revenueCents ?? 0 };
  });

  const products = catalog.products;
  const lowStock = products
    .flatMap((p) => p.variants.map((v) => ({ ...v, productId: p.id, productSlug: p.slug, productName: p.name, image: p.image })))
    .filter((v) => v.stock <= v.lowStockThreshold)
    .sort((a, b) => a.stock - b.stock);
  const topProducts = top.flatMap((t) => {
    const p = products.find((x) => x.id === t.id);
    return p ? [{ id: p.id, name: p.name, image: p.image, units: t.units, revenueCents: t.revenueCents }] : [];
  });

  // Last 30 days vs the 30 before.
  const sum = (rows: typeof revenueSeries, k: "orders" | "revenueCents") => rows.reduce((n, r) => n + r[k], 0);
  const pct = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null);
  const [last, prev] = [revenueSeries.slice(-30), revenueSeries.slice(-60, -30)];
  const rev = [sum(last, "revenueCents"), sum(prev, "revenueCents")];
  const cnt = [sum(last, "orders"), sum(prev, "orders")];
  const aov = [cnt[0] ? rev[0] / cnt[0] : 0, cnt[1] ? rev[1] / cnt[1] : 0];
  const kpis = [
    { label: "Revenue", hint: "Last 30 days", value: formatPrice(Math.round(rev[0] / 100) * 100), delta: pct(rev[0], rev[1]) },
    { label: "Orders", hint: "Last 30 days", value: cnt[0].toLocaleString("en-US"), delta: pct(cnt[0], cnt[1]) },
    { label: "Avg. order value", hint: "Last 30 days", value: formatPrice(Math.round(aov[0])), delta: pct(aov[0], aov[1]) },
    { label: "Low stock", hint: `Variants at or under ${LOW_STOCK}`, value: String(lowStock.length), delta: null },
  ];

  return {
    kpis,
    revenueSeries,
    topProducts,
    lowStock,
    recentOrders: recent,
    webhookFailures: failures.map((f) => ({ id: f.eventId, type: f.type, error: f.error!, at: f.processedAt.toISOString() })),
  };
}
