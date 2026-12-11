import type { Metadata } from "next";
import { OrdersTable } from "@/components/admin/orders-table";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <>
      <PageHeader title="Orders" description="Fulfil, track and refund customer orders." />
      <div className="p-8">
        <OrdersTable />
      </div>
    </>
  );
}
