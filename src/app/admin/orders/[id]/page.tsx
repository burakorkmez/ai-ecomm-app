import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FulfillmentCard, RefundDialog, ResendConfirmationButton } from "@/components/admin/order-actions";
import { PageHeader } from "@/components/admin/page-header";
import { DetailSkeleton } from "@/components/admin/skeletons";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { activityOf, adminOrders, getAdminOrder } from "@/lib/fake-admin-data";
import { cn, formatDate, formatPrice } from "@/lib/utils";

export const generateStaticParams = () => adminOrders.map((o) => ({ id: o.id }));

export async function generateMetadata({ params }: PageProps<"/admin/orders/[id]">): Promise<Metadata> {
  return { title: getAdminOrder((await params).id)?.number ?? "Order" };
}

const time = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" });

// params are URL data: read them inside Suspense so the admin shell stays instant on navigation.
export default function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const order = getAdminOrder((await params).id);
  if (!order) notFound();
  const a = order.shippingAddress;

  const totals: [string, number][] = [
    ["Subtotal", order.subtotalCents],
    ...(order.discountCents ? [["Discount", -order.discountCents] as [string, number]] : []),
    ["Shipping", order.shippingCents],
    ["Tax", order.taxCents],
  ];

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            {order.number} <OrderStatusBadge status={order.status} />
          </span>
        }
        description={`Placed ${formatDate(order.date)} · ${order.payment}`}
        back={{ href: "/admin/orders", label: "Orders" }}
        actions={
          <>
            <ResendConfirmationButton email={order.customer.email} />
            <RefundDialog order={order} />
          </>
        }
      />

      <div className="grid gap-6 p-8 xl:grid-cols-3">
        <div className="grid content-start gap-6 xl:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {order.items.map((it) => (
                <div key={it.slug} className="flex items-center gap-4">
                  <Image src={it.image} alt="" width={56} height={56} className="size-14 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/products/${it.slug}`} className="font-medium hover:underline">
                      {it.name}
                    </Link>
                    {it.options && <p className="text-xs text-muted-foreground">{it.options}</p>}
                  </div>
                  <span className="text-muted-foreground tabular-nums">
                    {formatPrice(it.unitPriceCents)} × {it.qty}
                  </span>
                  <span className="w-20 text-right font-medium tabular-nums">{formatPrice(it.unitPriceCents * it.qty)}</span>
                </div>
              ))}

              <Separator />

              <dl className="ml-auto grid w-full max-w-xs gap-1.5 text-sm">
                {totals.map(([label, cents]) => (
                  <div key={label} className="flex justify-between">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="tabular-nums">{cents === 0 && label === "Shipping" ? "Free" : formatPrice(cents)}</dd>
                  </div>
                ))}
                <div className="flex justify-between border-t pt-2 font-medium">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatPrice(order.totalCents)}</dd>
                </div>
                {order.refundedCents > 0 && (
                  <>
                    <div className="flex justify-between text-destructive">
                      <dt>Refunded</dt>
                      <dd className="tabular-nums">−{formatPrice(order.refundedCents)}</dd>
                    </div>
                    <div className="flex justify-between font-medium">
                      <dt>Net</dt>
                      <dd className="tabular-nums">{formatPrice(order.totalCents - order.refundedCents)}</dd>
                    </div>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative grid gap-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-border">
                {activityOf(order).map((e, i) => (
                  <li key={i} className="relative grid grid-cols-[1fr_auto] gap-x-4 pl-6">
                    <span
                      className={cn(
                        "absolute top-1.5 left-0 size-[11px] rounded-full border-2 border-background ring-1 ring-foreground/20",
                        i === 0 ? "bg-caramel" : "bg-muted",
                      )}
                    />
                    <p className="font-medium">{e.title}</p>
                    <time className="text-xs text-muted-foreground tabular-nums">{time.format(new Date(e.at))}</time>
                    <p className="col-span-2 text-muted-foreground">
                      {e.text} <span className="text-xs">· {e.actor}</span>
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <FulfillmentCard order={order} />

          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm">
              <div>
                <p className="font-medium">{order.customer.name}</p>
                <a href={`mailto:${order.customer.email}`} className="text-muted-foreground hover:text-foreground hover:underline">
                  {order.customer.email}
                </a>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Shipping address</p>
                <address className="not-italic">
                  {order.customer.name}
                  <br />
                  {a.line1}
                  {a.line2 && `, ${a.line2}`}
                  <br />
                  {a.city}, {a.state} {a.zip}
                  <br />
                  {a.country}
                </address>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Payment</p>
                <p>{order.payment}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
