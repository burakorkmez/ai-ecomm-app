import Link from "next/link";
import { HeartIcon, MenuIcon, ShoppingBagIcon, UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "./theme-toggle";

export const STORE_NAME = "Maison";

const NAV = [
  { href: "/products", label: "Shop all" },
  { href: "/products?sort=newest", label: "New in" },
  { href: "/products?maxPrice=100", label: "Gifts under $100" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Sheet>
          <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />}>
            <MenuIcon />
          </SheetTrigger>
          <SheetContent side="left" className="p-6">
            <SheetTitle className="font-heading text-2xl">{STORE_NAME}</SheetTitle>
            <nav className="flex flex-col gap-4 text-lg">
              {NAV.map((item) => (
                <SheetClose key={item.href} render={<Link href={item.href} />}>
                  {item.label}
                </SheetClose>
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        <Link href="/" className="font-heading text-2xl tracking-tight">
          {STORE_NAME}
        </Link>

        <nav className="hidden gap-6 text-sm text-muted-foreground md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" size="icon" aria-label="Wishlist" render={<Link href="/wishlist" />}>
            <HeartIcon />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Account" render={<Link href="/account" />}>
            <UserIcon />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Cart" render={<Link href="/cart" />}>
            <ShoppingBagIcon />
          </Button>
        </div>
      </div>
    </header>
  );
}
