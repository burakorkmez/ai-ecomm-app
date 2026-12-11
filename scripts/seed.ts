// Loads the catalog, reviews and ~3 months of orders. Run: npm run db:seed  (add -- --reset to wipe app data first).
// Plain Node (type stripping), so imports use explicit .ts paths and no "@/" aliases.
import { Pool } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as s from "../src/db/schema.ts";
import { categories, customers, myOrders, otherOrders, ownerAddress, products, reviewAuthors, reviewTemplates } from "../src/db/seed-data.ts";

type Status = s.OrderStatus;
const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
const db = drizzle({ client: pool, schema: s });

// Deterministic PRNG (mulberry32) so every seed produces the same store.
let seed = 42;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const TAX = 0.08875;
const FREE_SHIPPING = 7500;
const SHIPPING = 599;

async function main() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(s.products);
  if (count > 0 && !process.argv.includes("--reset")) {
    throw new Error(`Database already has ${count} products. Re-run with --reset to wipe app data (never touches neon_auth).`);
  }
  await db.execute(sql`truncate categories, products, product_variants, product_media, carts, cart_items, wishlist_items,
    orders, order_items, order_events, reviews, ai_usage, stripe_events restart identity cascade`);

  /* ---------- Catalog ---------- */
  const catRows = await db
    .insert(s.categories)
    .values(categories.map((c, i) => ({ slug: c.slug, name: c.name, description: c.blurb, imageUrl: c.image, position: i })))
    .returning();
  const catId = new Map(catRows.map((c) => [c.slug, c.id]));

  const productRows = await db
    .insert(s.products)
    .values(
      products.map((p, i) => ({
        slug: p.slug,
        name: p.name,
        description: p.description,
        highlights: p.highlights,
        categoryId: catId.get(p.category)!,
        brand: "Maison Studio",
        tags: [...(p.isNew ? ["new-arrival"] : []), ...(p.compareAtCents ? ["sale"] : [])],
        specs: p.specs,
        colors: p.colors ?? [],
        status: "active" as const,
        position: i,
      })),
    )
    .returning({ id: s.products.id, slug: s.products.slug });
  const productId = new Map(productRows.map((p) => [p.slug, p.id]));

  // One variant per color × size; the product's stock is spread across them, sold-out sizes get 0.
  const variantValues = products.flatMap((p) => {
    const colors = p.colors?.map((c) => c.name) ?? [null];
    const sizes = p.sizes ?? [null];
    const combos = colors.flatMap((color) => sizes.map((size) => ({ color, size })));
    const initials = p.slug.split("-").map((w) => w[0]).join("").toUpperCase();
    return combos.map(({ color, size }, i) => ({
      productId: productId.get(p.slug)!,
      sku: [initials, color?.slice(0, 3).toUpperCase(), size].filter(Boolean).join("-"),
      color,
      size,
      priceCents: p.priceCents,
      compareAtCents: p.compareAtCents ?? null,
      stock: size && p.soldOutSizes?.includes(size) ? 0 : Math.max(1, Math.round(p.stock / combos.length) + ((i * 3) % 4) - 1),
      position: i,
    }));
  });
  const variantRows = await db.insert(s.productVariants).values(variantValues).returning();
  const variantFor = (slug: string, options?: string) => {
    const [a, b] = options?.split(" · ") ?? [];
    const pid = productId.get(slug)!;
    const vs = variantRows.filter((v) => v.productId === pid);
    return vs.find((v) => (v.color ?? undefined) === a && (v.size ?? undefined) === b) ?? vs.find((v) => v.color === a || v.size === a) ?? vs[0];
  };

  await db.insert(s.productMedia).values(
    products.flatMap((p) => [
      ...p.gallery.map((url, i) => ({ productId: productId.get(p.slug)!, url, alt: p.name, position: i })),
      ...(p.video ? [{ productId: productId.get(p.slug)!, type: "video" as const, url: p.video, alt: `${p.name} in a room`, position: p.gallery.length }] : []),
    ]),
  );

  /* ---------- Reviews (then denormalize the rating onto products) ---------- */
  const now = Date.now();
  const reviewValues = products.flatMap((p, pi) =>
    Array.from({ length: 3 + (pi % 4) }, (_, i) => {
      const t = reviewTemplates[(pi + i) % reviewTemplates.length];
      return {
        productId: productId.get(p.slug)!,
        authorName: reviewAuthors[(pi * 3 + i) % reviewAuthors.length],
        rating: rand() < 0.75 ? 5 : rand() < 0.8 ? 4 : 3,
        title: t.title,
        body: t.body,
        createdAt: new Date(now - Math.floor(rand() * 120) * DAY),
      };
    }),
  );
  await db.insert(s.reviews).values(reviewValues);
  await db.execute(sql`update products p set rating_avg = r.avg, rating_count = r.n
    from (select product_id, round(avg(rating)::numeric, 1)::real as avg, count(*)::int as n from reviews group by product_id) r
    where r.product_id = p.id`);

  /* ---------- Orders ---------- */
  const owner = (
    await db.execute<{ id: string; name: string; email: string }>(
      sql`select id, name, email from neon_auth."user" order by (role = 'admin') desc, "createdAt" limit 1`,
    )
  ).rows[0];

  type Line = { slug: string; qty: number; options?: string; unitPriceCents?: number };
  type Draft = {
    at: number;
    status: Status;
    userId: string | null;
    name: string;
    email: string;
    address: s.Address;
    lines: Line[];
    discountCents?: number;
    refundedCents?: number;
    carrier?: string;
    trackingNumber?: string;
    payment?: string;
    events?: { status: Status; at: string; note?: string }[];
  };
  const drafts: Draft[] = [];

  if (owner) {
    for (const o of myOrders) {
      drafts.push({
        at: Date.parse(o.events[0].at),
        status: o.status,
        userId: owner.id,
        name: owner.name,
        email: owner.email,
        address: { name: owner.name, ...ownerAddress },
        lines: o.items.map((it) => ({ slug: it.slug, qty: it.qty, options: it.options, unitPriceCents: it.unitPriceCents })),
        discountCents: o.discountCents,
        refundedCents: o.refundedCents,
        carrier: o.carrier,
        trackingNumber: o.trackingNumber,
        events: o.events,
      });
    }
  } else console.warn("No Neon Auth user yet: skipping the owner's orders. Sign in once, then re-seed with --reset.");

  for (const [at, status, name, email, line1, city, state, zip, lines, opts = {}] of otherOrders) {
    drafts.push({
      at: Date.parse(at),
      status,
      userId: null,
      name,
      email,
      address: { name, line1, city, state, zip, country: "United States" },
      lines: lines.map(([slug, qty, options]) => ({ slug, qty, options })),
      ...opts,
    });
  }

  // History behind the dashboard: ~2-4 orders a day for 90 days, busier on weekends.
  const active = products.filter((p) => p.slug !== "terra-vase-trio");
  for (let daysAgo = 90; daysAgo >= 1; daysAgo--) {
    const dayStart = now - daysAgo * DAY;
    const weekend = [0, 6].includes(new Date(dayStart).getUTCDay());
    const n = Math.round((1.5 + rand() * 2.5) * (weekend ? 1.3 : 1));
    for (let k = 0; k < n; k++) {
      const [name, city, state, zip] = pick(customers);
      const lines = Array.from({ length: 1 + Math.floor(rand() * rand() * 3) }, () => {
        const p = pick(active);
        const color = p.colors ? pick(p.colors).name : undefined;
        const size = p.sizes ? pick(p.sizes.filter((x) => !p.soldOutSizes?.includes(x))) : undefined;
        return { slug: p.slug, qty: rand() < 0.85 ? 1 : 2, options: [color, size].filter(Boolean).join(" · ") || undefined };
      });
      const r = rand();
      const status: Status =
        daysAgo > 7 ? (r < 0.04 ? "refunded" : r < 0.07 ? "cancelled" : "delivered") : daysAgo > 3 ? (r < 0.5 ? "delivered" : "shipped") : r < 0.5 ? "shipped" : "processing";
      const carrier = pick(["UPS", "USPS", "FedEx"]);
      drafts.push({
        at: dayStart + Math.floor(rand() * 20 * HOUR),
        status,
        userId: null,
        name,
        email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
        address: { name, line1: `${10 + Math.floor(rand() * 890)} ${pick(["Oak", "Maple", "Cedar", "Park", "Lake", "Hill"])} St`, city, state, zip, country: "United States" },
        lines,
        carrier: ["shipped", "delivered"].includes(status) ? carrier : undefined,
        trackingNumber: ["shipped", "delivered"].includes(status) ? `${carrier === "UPS" ? "1Z999AA1" : "9400"}${Math.floor(rand() * 1e10)}` : undefined,
        discountCents: rand() < 0.1 ? 1000 : 0,
      });
    }
  }
  drafts.sort((a, b) => a.at - b.at); // ids grow with time

  const FLOW: Record<Status, Status[]> = {
    pending: ["pending"],
    paid: ["paid"],
    processing: ["paid", "processing"],
    shipped: ["paid", "processing", "shipped"],
    delivered: ["paid", "processing", "shipped", "delivered"],
    cancelled: ["paid", "cancelled"],
    refunded: ["paid", "processing", "refunded"],
    partially_refunded: ["paid", "processing", "shipped", "delivered", "partially_refunded"],
  };
  const ACTOR: Record<Status, string> = {
    pending: "Customer",
    paid: "Stripe",
    processing: "Store",
    shipped: "Store",
    delivered: "Carrier",
    cancelled: "Store",
    refunded: "Store",
    partially_refunded: "Store",
  };
  const OFFSETS = [0, 5, 26, 74, 120];

  const built = drafts.map((d) => {
    const items = d.lines.map((l) => {
      const v = variantFor(l.slug, l.options);
      const p = products.find((x) => x.slug === l.slug)!;
      const image = p.colors?.find((c) => c.name === v.color)?.image ?? p.image;
      return { productId: v.productId, variantId: v.id, name: p.name, sku: v.sku, options: l.options ?? null, imageUrl: image, unitPriceCents: l.unitPriceCents ?? v.priceCents, qty: l.qty };
    });
    const subtotal = items.reduce((sum, it) => sum + it.unitPriceCents * it.qty, 0);
    const discount = d.discountCents ?? 0;
    const shipping = subtotal >= FREE_SHIPPING ? 0 : SHIPPING;
    const tax = Math.round((subtotal - discount) * TAX);
    const total = subtotal - discount + shipping + tax;
    const events = d.events ?? FLOW[d.status].map((st, i) => ({ status: st, at: new Date(d.at + OFFSETS[i] * HOUR).toISOString(), note: undefined }));
    return {
      order: {
        userId: d.userId,
        email: d.email,
        status: d.status,
        subtotalCents: subtotal,
        shippingCents: shipping,
        taxCents: tax,
        discountCents: discount,
        totalCents: total,
        refundedCents: d.status === "refunded" ? total : (d.refundedCents ?? 0),
        shippingAddress: d.address,
        paymentMethod: d.payment ?? pick(["Visa •••• 4242", "Mastercard •••• 4444", "Amex •••• 1005", "Apple Pay"]),
        carrier: d.carrier ?? null,
        trackingNumber: d.trackingNumber ?? null,
        createdAt: new Date(d.at),
        updatedAt: new Date(Date.parse(events.at(-1)!.at)),
      },
      items,
      events: events.map((e) => ({ status: e.status, note: e.note ?? null, actor: ACTOR[e.status], createdAt: new Date(e.at) })),
    };
  });

  const orderRows = await db.insert(s.orders).values(built.map((b) => b.order)).returning({ id: s.orders.id, createdAt: s.orders.createdAt });
  orderRows.forEach((r, i) => {
    if (r.createdAt.getTime() !== built[i].order.createdAt.getTime()) throw new Error("RETURNING order mismatch"); // guards the id mapping below
  });
  await db.insert(s.orderItems).values(built.flatMap((b, i) => b.items.map((it) => ({ ...it, orderId: orderRows[i].id }))));
  await db.insert(s.orderEvents).values(built.flatMap((b, i) => b.events.map((e) => ({ ...e, orderId: orderRows[i].id }))));

  console.log(
    `Seeded ${catRows.length} categories, ${productRows.length} products, ${variantRows.length} variants, ${reviewValues.length} reviews, ${orderRows.length} orders` +
      (owner ? ` (${myOrders.length} for ${owner.email})` : ""),
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
