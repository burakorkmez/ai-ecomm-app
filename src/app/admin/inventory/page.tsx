import type { Metadata } from "next";
import { InventoryTable } from "@/components/admin/inventory-table";
import { PageHeader } from "@/components/admin/page-header";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <>
      <PageHeader title="Inventory" description="Stock levels for every variant. Edit a number and tab away to save." />
      <div className="p-8">
        <InventoryTable />
      </div>
    </>
  );
}
