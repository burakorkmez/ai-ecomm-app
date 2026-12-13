// Client-safe shapes, constants and helpers shared by the storefront, account and admin UIs.
// Money is integer cents. Data comes from src/server/*; nothing here touches the database.
import type { Address, Color, OrderStatus, ProductStatus } from "@/db/schema";
import { formatPrice } from "@/lib/utils";

export type { Address, Color, OrderStatus, ProductStatus };

export const LOW_STOCK = 5;
export const FREE_SHIPPING_CENTS = 7500;
export const STANDARD_SHIPPING_CENTS = 599;
export const EXPRESS_SHIPPING_CENTS = 1499;
/** Listing price filter: [URL value "min-max" in dollars, label]. Shared by the server listing and the client filter form. */
export const PRICE_RANGES = [
  ["0-100", "Under $100"],
  ["100-300", "$100 – $300"],
  ["300-1000", "$300 – $1,000"],
  ["1000-", "$1,000 and up"],
] as const;

export type Variant = {
  id: number;
  sku: string;
  color?: string;
  size?: string;
  priceCents: number;
  compareAtCents?: number;
  stock: number;
  lowStockThreshold: number;
};

export type Product = {
  id: number;
  slug: string;
  name: string;
  category: string; // category slug
  categoryName: string;
  priceCents: number; // lowest variant price
  compareAtCents?: number;
  rating: number;
  reviewCount: number;
  image: string;
  gallery: string[];
  video?: string;
  colors?: Color[];
  sizes?: string[];
  soldOutSizes?: string[];
  stock: number; // sum over variants; ≤ LOW_STOCK shows "Only N left"
  isNew?: boolean;
  description: string;
  highlights: string[];
  specs: [label: string, value: string][];
  variants: Variant[];
};

export type AdminProduct = Product & {
  status: ProductStatus;
  updatedAt: string;
  brand: string;
  tags: string[];
  totalStock: number;
  seoTitle?: string;
  seoDescription?: string;
};

export type Category = { id: number; slug: string; name: string; image: string; blurb: string; count: number };
export type Catalog = { products: Product[]; categories: Category[] };

export type CartLine = { slug: string; color?: string; size?: string; qty: number };
export const lineKey = (l: Omit<CartLine, "qty">) => [l.slug, l.color, l.size].join("|");

export type Order = {
  id: string;
  number: string;
  date: string;
  status: OrderStatus;
  items: { slug: string; name: string; image: string; options?: string; unitPriceCents: number; qty: number }[];
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
  refundedCents: number;
  carrier?: string;
  trackingNumber?: string;
  events: { status: OrderStatus; at: string; note?: string; actor: string }[];
};

export type AdminOrder = Order & { customer: { name: string; email: string }; shippingAddress: Address; payment: string };

export type InventoryRow = Variant & { productId: number; productSlug: string; productName: string; image: string };

export const orderNumber = (id: number) => `ORD-${id}`;

export const orderStatusLabel: Record<OrderStatus, string> = {
  pending: "Pending",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
};

/** Instant client-side matching for the search box: every word must appear in name, category, description or a color. */
export function searchProducts(q: string, pool: Product[]) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const inName = (p: Product) => words.filter((w) => p.name.toLowerCase().includes(w)).length;
  return pool
    .filter((p) => {
      const text = [p.name, p.categoryName, p.description, ...(p.colors?.map((c) => c.name) ?? [])].join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .sort((a, b) => inName(b) - inName(a)); // name hits first
}

/** The variant a cart line points at (color/size are undefined for products without that option). */
export const variantOf = (p: Product, l: Omit<CartLine, "qty" | "slug">) =>
  p.variants.find((v) => v.color === l.color && v.size === l.size) ?? p.variants[0];

/** Human-readable activity log for the admin order page, newest first. */
export function activityOf(o: AdminOrder) {
  const msg: Record<OrderStatus, string> = {
    pending: "Checkout started, awaiting payment",
    paid: `Payment of ${formatPrice(o.totalCents)} captured`,
    processing: "Marked as processing",
    shipped: o.carrier ? `Shipped via ${o.carrier} · ${o.trackingNumber}` : "Marked as shipped",
    delivered: "Delivered",
    cancelled: "Order cancelled, payment voided",
    refunded: `Refunded ${formatPrice(o.refundedCents)}`,
    partially_refunded: `Refunded ${formatPrice(o.refundedCents)} (partial)`,
  };
  const rows = o.events.flatMap((e) => {
    const text = msg[e.status];
    const row = { at: e.at, title: orderStatusLabel[e.status], actor: e.actor, text: e.note ? `${text}. ${e.note}` : text };
    return e.status === "paid"
      ? [row, { at: new Date(Date.parse(e.at) + 60_000).toISOString(), title: "Email", actor: "System", text: `Order confirmation sent to ${o.customer.email}` }]
      : [row];
  });
  return rows.reverse();
}
