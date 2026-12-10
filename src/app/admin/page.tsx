import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangleIcon,
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  PlusIcon,
  WebhookIcon,
} from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ReindexButton } from "@/components/admin/reindex-button";
import { RevenueChart } from "@/components/admin/revenue-chart";
import { OrderStatusBadge, Pill } from "@/components/admin/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  adminOrders,
  kpis,
  lowStockVariants,
  topProducts,
  webhookFailures,
} from "@/lib/fake-admin-data";
import { user } from "@/lib/fake-data";
import { cn, formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Dashboard · Maison Admin" },
};

const viewAll = cn(
  buttonVariants({ variant: "ghost", size: "sm" }),
  "text-muted-foreground",
);

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title={`Good morning, ${user.firstName}`}
        description="Here's how the store is doing today."
        actions={
          <>
            <ReindexButton />
            <Link href="/admin/products/new" className={buttonVariants()}>
              <PlusIcon /> New product
            </Link>
          </>
        }
      />

      <div className="grid gap-6 p-8">
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <Card key={k.label}>
              <CardHeader>
                <CardDescription>{k.label}</CardDescription>
                <CardTitle className="font-heading text-3xl font-normal tabular-nums">
                  {k.value}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
                {k.delta === null ? (
                  <AlertTriangleIcon className="size-3.5 text-caramel" />
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 font-medium",
                      k.delta >= 0 ? "text-emerald-700" : "text-red-700",
                    )}
                  >
                    {k.delta >= 0 ? (
                      <ArrowUpRightIcon className="size-3.5" />
                    ) : (
                      <ArrowDownRightIcon className="size-3.5" />
                    )}
                    {Math.abs(k.delta)}%
                  </span>
                )}
                {k.hint}
                {k.delta !== null && " vs prior"}
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <RevenueChart />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Top products</CardTitle>
              <CardDescription>By revenue, last 30 days</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {topProducts.map((p, i) => (
                <Link
                  key={p.id}
                  href={`/admin/products/${p.id}`}
                  className="group flex items-center gap-3"
                >
                  <span className="w-3 text-xs text-muted-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <Image
                    src={p.image}
                    alt=""
                    width={40}
                    height={40}
                    className="size-10 rounded-md object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium group-hover:underline">
                      {p.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.units} sold
                    </p>
                  </div>
                  <span className="font-medium tabular-nums">
                    {formatPrice(p.revenueCents)}
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Recent orders</CardTitle>
              <CardAction>
                <Link href="/admin/orders" className={viewAll}>
                  View all
                </Link>
              </CardAction>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="pr-4 text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adminOrders.slice(0, 8).map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="pl-4 font-medium">
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="hover:underline"
                        >
                          {o.number}
                        </Link>
                      </TableCell>
                      <TableCell>{o.customer.name}</TableCell>
                      <TableCell>
                        <OrderStatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDate(o.date)}
                      </TableCell>
                      <TableCell className="pr-4 text-right tabular-nums">
                        {formatPrice(o.totalCents)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Low stock</CardTitle>
              <CardDescription>
                {lowStockVariants.length} variants need restocking
              </CardDescription>
              <CardAction>
                <Link href="/admin/inventory" className={viewAll}>
                  Inventory
                </Link>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-2.5">
              {lowStockVariants.slice(0, 7).map((v) => (
                <div
                  key={v.sku}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{v.productName}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {v.sku}
                    </p>
                  </div>
                  <Pill tone={v.stock === 0 ? "bad" : "warn"}>
                    {v.stock} left
                  </Pill>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <WebhookIcon className="size-4 text-destructive" /> Webhook
                failures
              </CardTitle>
              <CardDescription>
                Stripe events that failed to process
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 lg:grid-cols-3">
              {webhookFailures.map((w) => (
                <div
                  key={w.id}
                  className="rounded-lg border border-destructive/20 bg-destructive/5 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-mono text-xs font-medium">
                      {w.type}
                    </p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDate(w.at)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-destructive">{w.error}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {w.id} · {w.attempts}{" "}
                    {w.attempts === 1 ? "attempt" : "attempts"}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>
      </div>
    </>
  );
}
