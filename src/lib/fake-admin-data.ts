// Fake admin data. Fully deterministic (seeded PRNG + fixed "today") so server and client render the same numbers.
import { formatPrice } from "@/lib/utils";
import {
  LOW_STOCK,
  orders as myOrders,
  orderStatusLabel,
  products,
  user,
  variantsOf,
  type Order,
  type OrderStatus,
  type Product,
} from "@/lib/fake-data";

// mulberry32
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TODAY = Date.UTC(2026, 11, 9);
const DAY = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/* ---------------- Revenue: last 90 days ---------------- */

const rand = seeded(42);
const PEAKS: Record<string, number> = { "2026-11-27": 2.6, "2026-11-28": 1.8, "2026-11-30": 2.1, "2026-12-01": 1.4 };

export const revenueSeries = Array.from({ length: 90 }, (_, i) => {
  const date = isoDay(TODAY - (89 - i) * DAY);
  const dow = new Date(date).getUTCDay();
  const boost = (1 + i / 150) * (dow === 0 || dow === 6 ? 1.2 : 1) * (PEAKS[date] ?? 1);
  const orders = Math.round((9 + rand() * 7) * boost);
  return { date, orders, revenueCents: orders * Math.round(14500 + rand() * 5500) };
});

const sum = (rows: typeof revenueSeries, k: "orders" | "revenueCents") => rows.reduce((s, r) => s + r[k], 0);
const pct = (now: number, before: number) => Math.round(((now - before) / before) * 1000) / 10;
const last30 = revenueSeries.slice(-30);
const prev30 = revenueSeries.slice(-60, -30);
const rev = [sum(last30, "revenueCents"), sum(prev30, "revenueCents")];
const cnt = [sum(last30, "orders"), sum(prev30, "orders")];

/* ---------------- Products (admin view) ---------------- */

export type ProductStatus = "draft" | "active" | "archived";
const STATUS: Record<string, ProductStatus> = { "speckled-mug-set": "draft", "terra-vase-trio": "archived" };

export type AdminProduct = Product & {
  status: ProductStatus;
  updatedAt: string;
  brand: string;
  tags: string[];
  variants: ReturnType<typeof variantsOf>;
  totalStock: number;
};

export const adminProducts: AdminProduct[] = products.map((p, i) => {
  const variants = variantsOf(p);
  return {
    ...p,
    status: STATUS[p.slug] ?? "active",
    updatedAt: new Date(TODAY - ((i * 7) % 23) * DAY - i * 3_600_000).toISOString(),
    brand: "Maison Studio",
    tags: [p.category, ...(p.isNew ? ["new-arrival"] : []), ...(p.compareAtCents ? ["sale"] : [])],
    variants,
    totalStock: variants.reduce((s, v) => s + v.stock, 0),
  };
});

export const getAdminProduct = (id: string) => adminProducts.find((p) => p.slug === id);

/* ---------------- Inventory ---------------- */

export const inventoryRows = adminProducts.flatMap((p) =>
  p.variants.map((v) => ({ ...v, productId: p.slug, productName: p.name, image: p.image })),
);
export type InventoryRow = (typeof inventoryRows)[number];
export const lowStockVariants = inventoryRows.filter((v) => v.stock <= v.lowStockThreshold).sort((a, b) => a.stock - b.stock);

/* ---------------- Top products (30d) ---------------- */

const unitsRand = seeded(7);
export const topProducts = adminProducts
  .filter((p) => p.status === "active")
  .map((p) => {
    const units = Math.round(8 + unitsRand() * 60 * (p.priceCents < 15000 ? 1.6 : 0.6));
    return { id: p.slug, name: p.name, image: p.image, units, revenueCents: units * p.priceCents };
  })
  .sort((a, b) => b.revenueCents - a.revenueCents)
  .slice(0, 5);

/* ---------------- Orders (all customers) ---------------- */

export type Address = { line1: string; line2?: string; city: string; state: string; zip: string; country: string };
export type AdminOrder = Order & {
  customer: { name: string; email: string };
  shippingAddress: Address;
  payment: string;
};

const TAX = 0.08875;
type LineSpec = [slug: string, qty: number, options?: string];

function makeOrder(
  id: string,
  at: string,
  status: OrderStatus,
  customer: AdminOrder["customer"],
  shippingAddress: Address,
  lines: LineSpec[],
  opts: { discountCents?: number; refundedCents?: number; carrier?: string; trackingNumber?: string; payment?: string } = {},
): AdminOrder {
  const items = lines.map(([slug, qty, options]) => {
    const p = products.find((x) => x.slug === slug)!;
    return { slug, name: p.name, image: p.image, options, unitPriceCents: p.priceCents, qty };
  });
  const subtotalCents = items.reduce((s, it) => s + it.unitPriceCents * it.qty, 0);
  const discountCents = opts.discountCents ?? 0;
  const shippingCents = subtotalCents >= 7500 ? 0 : 599;
  const taxCents = Math.round((subtotalCents - discountCents) * TAX);
  const totalCents = subtotalCents - discountCents + shippingCents + taxCents;

  // Event trail implied by the status.
  const flow: OrderStatus[] = {
    pending: ["pending"],
    paid: ["paid"],
    processing: ["paid", "processing"],
    shipped: ["paid", "processing", "shipped"],
    delivered: ["paid", "processing", "shipped", "delivered"],
    cancelled: ["paid", "cancelled"],
    refunded: ["paid", "processing", "refunded"],
    partially_refunded: ["paid", "processing", "shipped", "delivered", "partially_refunded"],
  }[status] as OrderStatus[];
  const hoursAfter = [0, 5, 26, 74, 120];
  const t0 = Date.parse(at);
  const events = flow.map((s, i) => ({ status: s, at: new Date(t0 + hoursAfter[i] * 3_600_000).toISOString() }));

  return {
    id,
    number: `ORD-${id}`,
    date: at.slice(0, 10),
    status,
    items,
    subtotalCents,
    shippingCents,
    taxCents,
    discountCents,
    totalCents,
    refundedCents: status === "refunded" ? totalCents : (opts.refundedCents ?? 0),
    carrier: opts.carrier,
    trackingNumber: opts.trackingNumber,
    events,
    customer,
    shippingAddress,
    payment: opts.payment ?? "Visa •••• 4242",
  };
}

const addr = (line1: string, city: string, state: string, zip: string): Address => ({ line1, city, state, zip, country: "United States" });

const others: AdminOrder[] = [
  makeOrder("1056", "2026-12-09T08:12:00Z", "pending", { name: "Maya Chen", email: "maya.chen@example.com" }, addr("88 Valencia St", "San Francisco", "CA", "94103"), [["travertine-dome-lamp", 1]], { payment: "Awaiting payment" }),
  makeOrder("1055", "2026-12-08T21:40:00Z", "paid", { name: "Jonah Whitfield", email: "jonah.w@example.com" }, addr("12 Elm Row", "Portland", "OR", "97205"), [["cable-knit-cardigan", 1, "Camel · M"], ["cashmere-rib-beanie", 1, "Oatmeal"]]),
  makeOrder("1054", "2026-12-08T14:05:00Z", "processing", { name: "Priya Raman", email: "priya.raman@example.com" }, addr("455 Oak Ave", "Austin", "TX", "78704"), [["cove-boucle-lounge-chair", 1]], { payment: "Amex •••• 1005" }),
  makeOrder("1053", "2026-12-07T19:22:00Z", "processing", { name: "Theo Laurent", email: "theo@example.com" }, addr("9 Harbor Ln", "Boston", "MA", "02110"), [["speckled-mug-set", 2], ["dune-stoneware-vase", 1]]),
  makeOrder("1051", "2026-12-06T16:48:00Z", "shipped", { name: "Hannah Okafor", email: "hannah.okafor@example.com" }, addr("301 Pine St", "Seattle", "WA", "98101"), [["waffle-wool-throw", 1, "Oatmeal"], ["pleated-linen-table-lamp", 1]], { carrier: "UPS", trackingNumber: "1Z999AA10123451051" }),
  makeOrder("1049", "2026-12-04T11:30:00Z", "delivered", { name: "Sam Rivera", email: "sam.rivera@example.com" }, addr("77 Mission Blvd", "Denver", "CO", "80202"), [["arc-walnut-side-table", 1]], { carrier: "FedEx", trackingNumber: "794612345678" }),
  makeOrder("1044", "2026-11-30T10:02:00Z", "partially_refunded", { name: "Elena Petrova", email: "elena.p@example.com" }, addr("16 Court St", "Chicago", "IL", "60607"), [["merino-crew-sweater", 2, "Charcoal · S"], ["cashmere-rib-beanie", 1, "Oatmeal"]], { carrier: "USPS", trackingNumber: "9400111899223100001044", refundedCents: 10670 }),
  makeOrder("1039", "2026-11-27T07:55:00Z", "delivered", { name: "Marcus Bell", email: "marcus.bell@example.com" }, addr("500 Grand Ave", "Oakland", "CA", "94610"), [["everyday-leather-tote", 1, "Tan"], ["speckled-mug-set", 1]], { carrier: "UPS", trackingNumber: "1Z999AA10123451039", discountCents: 2870 }),
  makeOrder("1036", "2026-11-24T13:15:00Z", "cancelled", { name: "Ava Lindqvist", email: "ava.l@example.com" }, addr("4 Birch Ct", "Minneapolis", "MN", "55401"), [["terra-vase-trio", 1]]),
];

const myAddress: Address = { ...user.address };
const mine: AdminOrder[] = myOrders.map((o) => ({
  ...o,
  customer: { name: user.name, email: user.email },
  shippingAddress: myAddress,
  payment: "Visa •••• 4242",
}));

export const adminOrders: AdminOrder[] = [...others, ...mine].sort((a, b) => b.id.localeCompare(a.id));
export const getAdminOrder = (id: string) => adminOrders.find((o) => o.id === id);

/** Human-readable activity log for the order detail page. */
export function activityOf(o: AdminOrder) {
  const msg: Record<OrderStatus, [actor: string, text: string]> = {
    pending: ["Customer", "Checkout started, awaiting payment"],
    paid: ["Stripe", `Payment of ${formatPrice(o.totalCents)} captured`],
    processing: [user.name, "Marked as processing"],
    shipped: [user.name, o.carrier ? `Shipped via ${o.carrier} · ${o.trackingNumber}` : "Marked as shipped"],
    delivered: [o.carrier ?? "Carrier", "Delivered"],
    cancelled: [user.name, "Order cancelled, payment voided"],
    refunded: [user.name, `Refunded ${formatPrice(o.refundedCents)}`],
    partially_refunded: [user.name, `Refunded ${formatPrice(o.refundedCents)} (partial)`],
  };
  const rows = o.events.flatMap((e) => {
    const [actor, text] = msg[e.status];
    const row = { at: e.at, title: orderStatusLabel[e.status], actor, text: e.note ? `${text}. ${e.note}` : text };
    return e.status === "paid"
      ? [row, { at: new Date(Date.parse(e.at) + 60_000).toISOString(), title: "Email", actor: "System", text: `Order confirmation sent to ${o.customer.email}` }]
      : [row];
  });
  return rows.reverse();
}

/* ---------------- Webhook failures (stripe_events.error) ---------------- */

export const webhookFailures = [
  { id: "evt_3QkR8tL2wXbZ1a", type: "charge.refund.updated", error: "Refund re_3QkR… not linked to any order", attempts: 3, at: "2026-12-08T22:14:00Z" },
  { id: "evt_3QjN2mL2wXbZ7c", type: "payment_intent.succeeded", error: "Timeout after 10s writing order ORD-1052", attempts: 5, at: "2026-12-07T03:41:00Z" },
  { id: "evt_3QhT9vL2wXbZ4e", type: "checkout.session.expired", error: "Variant MCS-CHA-XL reservation already released", attempts: 1, at: "2026-12-05T17:09:00Z" },
];

/* ---------------- KPIs ---------------- */

const aov = [rev[0] / cnt[0], rev[1] / cnt[1]];
export const kpis = [
  { label: "Revenue", hint: "Last 30 days", value: formatPrice(Math.round(rev[0] / 100) * 100), delta: pct(rev[0], rev[1]) },
  { label: "Orders", hint: "Last 30 days", value: cnt[0].toLocaleString("en-US"), delta: pct(cnt[0], cnt[1]) },
  { label: "Avg. order value", hint: "Last 30 days", value: formatPrice(Math.round(aov[0])), delta: pct(aov[0], aov[1]) },
  { label: "Low stock", hint: `Variants at or under ${LOW_STOCK}`, value: String(lowStockVariants.length), delta: null },
];
