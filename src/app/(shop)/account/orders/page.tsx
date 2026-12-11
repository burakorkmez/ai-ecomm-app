import type { Metadata } from "next";
import { OrderCard } from "@/components/account/order";
import { SectionHeading } from "@/components/shop/section-heading";
import { orders } from "@/lib/fake-data";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <SectionHeading as="h1" eyebrow="Your account" title="Orders" />
        <p className="text-sm text-muted-foreground">{orders.length} orders, newest first.</p>
      </div>
      <div className="space-y-3">
        {orders.map((o) => (
          <OrderCard key={o.id} order={o} />
        ))}
      </div>
    </div>
  );
}
