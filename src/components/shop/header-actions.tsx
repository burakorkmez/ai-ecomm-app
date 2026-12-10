"use client";

import Link from "next/link";
import { useState } from "react";
import { HeartIcon, LayoutDashboardIcon, LogOutIcon, PackageIcon, SearchIcon, ShoppingBagIcon, UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { user } from "@/lib/fake-data";
import { SearchBox } from "./search-box";
import { useCartDetails, useStore } from "./store";

export function MobileSearch() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Search" />}>
        <SearchIcon />
      </SheetTrigger>
      <SheetContent side="top" className="max-h-[85svh] overflow-y-auto p-4 pt-12">
        <SheetTitle className="sr-only">Search</SheetTitle>
        <SearchBox inline autoFocus onDone={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

export function AccountMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Account menu" />}>
        <UserIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-60 p-1.5">
        <div className="flex items-center gap-3 px-1.5 py-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary font-heading">{user.firstName[0]}</span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
          </span>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuLinkItem render={<Link href="/account" />}>
          <UserIcon /> Account
        </DropdownMenuLinkItem>
        <DropdownMenuLinkItem render={<Link href="/account/orders" />}>
          <PackageIcon /> Orders
        </DropdownMenuLinkItem>
        <DropdownMenuLinkItem render={<Link href="/wishlist" />}>
          <HeartIcon /> Wishlist
        </DropdownMenuLinkItem>
        {user.role === "admin" && (
          <DropdownMenuLinkItem render={<Link href="/admin" />}>
            <LayoutDashboardIcon /> Admin dashboard
          </DropdownMenuLinkItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLinkItem render={<Link href="/auth/sign-in" />}>
          <LogOutIcon /> Sign out
        </DropdownMenuLinkItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function CartButton() {
  const { setCartOpen } = useStore();
  const { count } = useCartDetails();
  return (
    <Button variant="ghost" size="icon" className="relative" aria-label={`Open bag, ${count} items`} onClick={() => setCartOpen(true)}>
      <ShoppingBagIcon />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-primary text-[0.6rem] font-semibold text-primary-foreground">
          {count}
        </span>
      )}
    </Button>
  );
}
