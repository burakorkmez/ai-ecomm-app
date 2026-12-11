import "server-only";
import { Resend } from "resend";
import { OrderEmail, orderEmailSubject, type OrderEmailKind } from "@/emails/order-email";
import type { AdminOrder } from "@/lib/catalog";

const resend = new Resend(process.env.RESEND_API_KEY);

/** Emails the customer about their order. Resolves to an error message, or null once Resend accepts it. */
export async function sendOrderEmail(kind: OrderEmailKind, order: AdminOrder): Promise<string | null> {
  const to = order.customer.email;
  // Seeded customers use the reserved example.com domain, which can never receive mail.
  if (to.endsWith("@example.com")) return `${to} is a sample address and can’t receive email.`;

  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject: orderEmailSubject(kind, order),
    react: OrderEmail({ kind, order, orderUrl: `${process.env.NEXT_PUBLIC_APP_URL}/account/orders/${order.id}` }),
  });
  if (error) console.error(`[email] ${kind} for ${order.number} failed:`, error.message);
  return error?.message ?? null;
}
