import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRightIcon } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ProductEditor } from "@/components/admin/product-editor";
import { DetailSkeleton } from "@/components/admin/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { adminProducts, getAdminProduct } from "@/lib/fake-admin-data";
import { cn, formatDate } from "@/lib/utils";

export const generateStaticParams = () => adminProducts.map((p) => ({ id: p.slug }));

export async function generateMetadata({ params }: PageProps<"/admin/products/[id]">): Promise<Metadata> {
  return { title: getAdminProduct((await params).id)?.name ?? "Product" };
}

// params are URL data: read them inside Suspense so the admin shell stays instant on navigation.
export default function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const product = getAdminProduct((await params).id);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title={product.name}
        description={`Last updated ${formatDate(product.updatedAt)}`}
        back={{ href: "/admin/products", label: "Products" }}
        actions={
          <Link href={`/products/${product.slug}`} className={cn(buttonVariants({ variant: "outline" }))}>
            View in store <ArrowUpRightIcon />
          </Link>
        }
      />
      <ProductEditor key={product.slug} product={product} />
    </>
  );
}
