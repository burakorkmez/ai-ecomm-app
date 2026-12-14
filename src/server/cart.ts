"use server";

import { and, asc, eq, gte, isNull, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import * as s from "@/db/schema";
import { getUser } from "@/lib/auth/server";
import { sendLowStockAlert, type LowStockRow } from "@/lib/email";
import { EXPRESS_SHIPPING_CENTS, FREE_SHIPPING_CENTS, STANDARD_SHIPPING_CENTS, type CartLine } from "@/lib/catalog";
import { stripe } from "@/lib/stripe";
import { releaseOrder } from "@/server/checkout";

// Guest carts live behind an httpOnly cart_id cookie. A signed-in user's cart is found by user id; the first
// read after sign-in claims or merges the guest cart (PLAN.md "Cart merge"), so no auth hook is needed.

const COOKIE = "cart_id";
const uuid = z.uuid();
const lineSchema = z.object({
  slug: z.string().min(1).max(200),
  color: z.string().max(100).optional(),
  size: z.string().max(20).optional(),
  qty: z.number().int().min(1).max(99),
});

async function findCart(create: boolean): Promise<string | null> {
  const [user, jar] = await Promise.all([getUser(), cookies()]);
  const cookieId = jar.get(COOKIE)?.value;
  // Only an unowned cart may be reached through the cookie.
  const guest = uuid.safeParse(cookieId).success
    ? (await db.select({ id: s.carts.id }).from(s.carts).where(and(eq(s.carts.id, cookieId!), isNull(s.carts.userId))))[0]?.id
    : undefined;

  if (!user) {
    if (guest || !create) return guest ?? null;
    const [cart] = await db.insert(s.carts).values({}).returning({ id: s.carts.id });
    jar.set(COOKIE, cart.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return cart.id;
  }

  let mine = (await db.select({ id: s.carts.id }).from(s.carts).where(eq(s.carts.userId, user.id)))[0]?.id;
  if (guest && !mine) {
    // First sign-in with a guest cart: it simply becomes theirs. If a concurrent request (a second render, a
    // prefetch) claimed it first, this update matches nothing, so read back the cart that request claimed.
    mine =
      (await db.update(s.carts).set({ userId: user.id, updatedAt: new Date() }).where(and(eq(s.carts.id, guest), isNull(s.carts.userId))).returning({ id: s.carts.id }))[0]?.id ??
      (await db.select({ id: s.carts.id }).from(s.carts).where(eq(s.carts.userId, user.id)))[0]?.id;
  } else if (guest && mine) {
    // One statement: moving rows with DELETE … RETURNING can't double-count if two requests merge at once.
    await db.execute(sql`
      with moved as (delete from cart_items where cart_id = ${guest} returning variant_id, qty)
      insert into cart_items (cart_id, variant_id, qty) select ${mine}, variant_id, qty from moved
      on conflict (cart_id, variant_id) do update set qty = least(cart_items.qty + excluded.qty, 99)`);
    await db.delete(s.carts).where(and(eq(s.carts.id, guest), isNull(s.carts.userId)));
  }
  if (cookieId) {
    try {
      jar.delete(COOKIE);
    } catch {
      // Rendering can't write cookies; the stale id points at a claimed/deleted cart and is ignored until an action clears it.
    }
  }
  if (!mine && create) {
    mine = (
      await db
        .insert(s.carts)
        .values({ userId: user.id })
        .onConflictDoUpdate({ target: s.carts.userId, set: { updatedAt: new Date() } })
        .returning({ id: s.carts.id })
    )[0].id;
  }
  return mine ?? null;
}

async function linesOf(cartId: string | null): Promise<CartLine[]> {
  if (!cartId) return [];
  const rows = await db
    .select({ slug: s.products.slug, color: s.productVariants.color, size: s.productVariants.size, qty: s.cartItems.qty })
    .from(s.cartItems)
    .innerJoin(s.productVariants, eq(s.productVariants.id, s.cartItems.variantId))
    .innerJoin(s.products, eq(s.products.id, s.productVariants.productId))
    .where(and(eq(s.cartItems.cartId, cartId), eq(s.products.status, "active")))
    .orderBy(asc(s.cartItems.createdAt));
  return rows.map((r) => ({ slug: r.slug, color: r.color ?? undefined, size: r.size ?? undefined, qty: r.qty }));
}

async function variantId(line: Omit<CartLine, "qty">) {
  const [v] = await db
    .select({ id: s.productVariants.id })
    .from(s.productVariants)
    .innerJoin(s.products, eq(s.products.id, s.productVariants.productId))
    .where(
      and(
        eq(s.products.slug, line.slug),
        eq(s.products.status, "active"),
        line.color ? eq(s.productVariants.color, line.color) : isNull(s.productVariants.color),
        line.size ? eq(s.productVariants.size, line.size) : isNull(s.productVariants.size),
      ),
    );
  if (!v) throw new Error("That option is no longer available");
  return v.id;
}

export async function getCartLines() {
  return linesOf(await findCart(false));
}

export async function addToCart(input: CartLine) {
  const line = lineSchema.parse(input);
  const [cartId, vid] = await Promise.all([findCart(true), variantId(line)]);
  await db
    .insert(s.cartItems)
    .values({ cartId: cartId!, variantId: vid, qty: line.qty })
    .onConflictDoUpdate({ target: [s.cartItems.cartId, s.cartItems.variantId], set: { qty: sql`least(${s.cartItems.qty} + excluded.qty, 99)` } });
  return linesOf(cartId);
}

/** qty 0 removes the line. */
export async function setCartQty(input: CartLine) {
  const line = lineSchema.extend({ qty: z.number().int().min(0).max(99) }).parse(input);
  const [cartId, vid] = await Promise.all([findCart(false), variantId(line)]);
  if (!cartId) return [];
  const where = and(eq(s.cartItems.cartId, cartId), eq(s.cartItems.variantId, vid));
  if (line.qty === 0) await db.delete(s.cartItems).where(where);
  else await db.update(s.cartItems).set({ qty: line.qty }).where(where);
  return linesOf(cartId);
}

export async function getWishlistSlugs() {
  const user = await getUser();
  if (!user) return [];
  const rows = await db
    .select({ slug: s.products.slug })
    .from(s.wishlistItems)
    .innerJoin(s.products, eq(s.products.id, s.wishlistItems.productId))
    .where(and(eq(s.wishlistItems.userId, user.id), eq(s.products.status, "active")))
    .orderBy(asc(s.wishlistItems.createdAt));
  return rows.map((r) => r.slug);
}

/** Returns the new saved state, or null when signed out. */
export async function toggleWishlist(slug: string): Promise<boolean | null> {
  const user = await getUser();
  if (!user) return null;
  const [product] = await db.select({ id: s.products.id }).from(s.products).where(eq(s.products.slug, z.string().max(200).parse(slug)));
  if (!product) throw new Error("Product not found");
  const removed = await db
    .delete(s.wishlistItems)
    .where(and(eq(s.wishlistItems.userId, user.id), eq(s.wishlistItems.productId, product.id)))
    .returning();
  if (removed.length) return false;
  await db.insert(s.wishlistItems).values({ userId: user.id, productId: product.id }).onConflictDoNothing();
  return true;
}

class UserError extends Error {}

const shippingRate = (display_name: string, amount: number) => ({
  shipping_rate_data: { type: "fixed_amount" as const, display_name, fixed_amount: { amount, currency: "usd" }, tax_behavior: "exclusive" as const },
});

/**
 * Holds the bag's stock and opens Stripe Checkout (PLAN.md "Checkout and stock reservation"). Prices come from the DB,
 * never the client. The hold is released when the session expires (30 min) or the shopper cancels.
 */
export async function startCheckout(): Promise<{ url: string } | { error: string } | { signIn: true }> {
  const user = await getUser();
  if (!user) return { signIn: true };
  const cartId = await findCart(false);
  if (!cartId) return { error: "Your bag is empty." };

  let order;
  const lowStock: LowStockRow[] = [];
  try {
    order = await db.transaction(async (tx) => {
      const lines = await tx
        .select({
          variantId: s.productVariants.id,
          productId: s.products.id,
          name: s.products.name,
          sku: s.productVariants.sku,
          color: s.productVariants.color,
          size: s.productVariants.size,
          priceCents: s.productVariants.priceCents,
          qty: s.cartItems.qty,
          colors: s.products.colors,
          image: sql<string | null>`(select url from product_media m where m.product_id = ${s.products.id} and m.type = 'image' order by m.position limit 1)`,
        })
        .from(s.cartItems)
        .innerJoin(s.productVariants, eq(s.productVariants.id, s.cartItems.variantId))
        .innerJoin(s.products, eq(s.products.id, s.productVariants.productId))
        .where(and(eq(s.cartItems.cartId, cartId), eq(s.products.status, "active")))
        .orderBy(asc(s.cartItems.createdAt));
      if (!lines.length) throw new UserError("Your bag is empty.");

      for (const l of lines) {
        const [held] = await tx
          .update(s.productVariants)
          .set({ stock: sql`${s.productVariants.stock} - ${l.qty}` })
          .where(and(eq(s.productVariants.id, l.variantId), gte(s.productVariants.stock, l.qty)))
          .returning({ stock: s.productVariants.stock, threshold: s.productVariants.lowStockThreshold });
        if (!held) {
          const [{ stock }] = await tx.select({ stock: s.productVariants.stock }).from(s.productVariants).where(eq(s.productVariants.id, l.variantId));
          throw new UserError(stock ? `Only ${stock} left of ${l.name}. Lower the quantity to continue.` : `${l.name} just sold out.`);
        }
        // Alert once per crossing: this hold took the variant from above its threshold to at/below it.
        // ponytail: a hold that expires puts the stock back, so an abandoned checkout can still trigger an alert.
        if (held.stock <= held.threshold && held.stock + l.qty > held.threshold) lowStock.push({ name: l.name, sku: l.sku, stock: held.stock });
      }

      const subtotalCents = lines.reduce((n, l) => n + l.priceCents * l.qty, 0);
      const [o] = await tx.insert(s.orders).values({ userId: user.id, email: user.email, subtotalCents, totalCents: subtotalCents }).returning({ id: s.orders.id });
      const items = lines.map((l) => ({
        orderId: o.id,
        productId: l.productId,
        variantId: l.variantId,
        name: l.name,
        sku: l.sku,
        options: [l.color, l.size].filter(Boolean).join(" · ") || null,
        imageUrl: l.colors.find((c) => c.name === l.color)?.image ?? l.image ?? "",
        unitPriceCents: l.priceCents,
        qty: l.qty,
      }));
      await tx.insert(s.orderItems).values(items);
      await tx.insert(s.orderEvents).values({ orderId: o.id, status: "pending", actor: "Customer" });
      return { id: o.id, items, subtotalCents };
    });
  } catch (err) {
    if (err instanceof UserError) return { error: err.message };
    throw err;
  }

  const app = process.env.NEXT_PUBLIC_APP_URL;
  const free = order.subtotalCents >= FREE_SHIPPING_CENTS;
  let url: string;
  try {
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: user.email,
        client_reference_id: String(order.id),
        metadata: { orderId: String(order.id) },
        line_items: order.items.map((i) => ({
          quantity: i.qty,
          price_data: {
            currency: "usd",
            unit_amount: i.unitPriceCents,
            tax_behavior: "exclusive",
            // Stripe can only show images it can fetch, so local /images paths are left out.
            product_data: { name: i.name, ...(i.options && { description: i.options }), ...(i.imageUrl.startsWith("https://") && { images: [i.imageUrl] }) },
          },
        })),
        automatic_tax: { enabled: true },
        shipping_address_collection: { allowed_countries: ["US"] },
        shipping_options: [
          shippingRate(free ? "Free standard shipping (3–5 business days)" : "Standard (3–5 business days)", free ? 0 : STANDARD_SHIPPING_CENTS),
          shippingRate("Express (1–2 business days)", EXPRESS_SHIPPING_CENTS),
        ],
        allow_promotion_codes: true,
        allowed_payment_method_types: ["card"], // wallets (Apple Pay, Google Pay) ride on card
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60, // Stripe's minimum is 30 min after creation
        success_url: `${app}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${app}/checkout/cancel?order=${order.id}`,
      },
      { idempotencyKey: `checkout-${order.id}` },
    );
    await db.update(s.orders).set({ stripeCheckoutSessionId: session.id }).where(eq(s.orders.id, order.id));
    url = session.url!;
  } catch (err) {
    console.error("[checkout] Stripe session failed:", err);
    await releaseOrder(order.id, "Checkout couldn’t start");
    return { error: "Checkout couldn’t start. Please try again." };
  }
  updateTag("products"); // stock moved
  if (lowStock.length) after(() => sendLowStockAlert(lowStock));
  return { url };
}
