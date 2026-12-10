import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon } from "lucide-react";
import { AdminNav, NavItems } from "@/components/admin/admin-nav";
import { LogoMark, STORE_NAME } from "@/components/shop/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { user } from "@/lib/fake-data";

export const metadata: Metadata = {
  title: { default: `${STORE_NAME} Admin`, template: `%s · ${STORE_NAME} Admin` },
  robots: { index: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-svh flex-1">
      <aside className="sticky top-0 flex h-svh w-60 shrink-0 flex-col border-r bg-secondary/40 px-3 py-5">
        <Link href="/admin" className="mb-7 flex items-center gap-2.5 px-3">
          <LogoMark className="size-7" />
          <span className="font-heading text-xl leading-none">
            {STORE_NAME} <span className="text-muted-foreground italic">Admin</span>
          </span>
        </Link>

        <Suspense fallback={<NavItems />}>
          <AdminNav />
        </Suspense>

        <div className="mt-auto grid gap-3">
          <Link
            href="/"
            className="flex h-9 items-center justify-between rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            View store
            <ArrowUpRightIcon className="size-4" />
          </Link>
          <div className="flex items-center gap-2.5 border-t px-3 pt-4">
            <Avatar size="sm">
              <AvatarFallback className="bg-primary text-[11px] text-primary-foreground">
                {user.name.split(" ").map((w) => w[0]).join("")}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground capitalize">{user.role}</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
