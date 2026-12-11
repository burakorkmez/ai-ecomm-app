import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBagIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Checkout cancelled" };

export default function CheckoutCancelPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 pt-16 text-center sm:px-6 md:pt-24">
      <span className="grid size-14 place-items-center rounded-full bg-secondary">
        <ShoppingBagIcon className="size-6 text-caramel" />
      </span>
      <h1 className="mt-6 font-heading text-3xl font-medium tracking-tight md:text-4xl">Checkout cancelled</h1>
      <p className="mt-3 text-muted-foreground">
        No payment was taken. Your cart is saved just as you left it, and the items we were holding for you have been
        released back to stock, so check out soon if you have your eye on something low in stock.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/cart" className={cn(buttonVariants(), "h-12 rounded-full px-7")}>
          Back to cart
        </Link>
        <Link href="/products" className={cn(buttonVariants({ variant: "outline" }), "h-12 rounded-full px-7")}>
          Keep shopping
        </Link>
      </div>
    </div>
  );
}
