import Link from "next/link";
import { STORE_NAME } from "./site-header";

const LINKS = [
  { href: "/legal/shipping-returns", label: "Shipping & returns" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/privacy", label: "Privacy" },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="font-heading text-xl text-foreground">{STORE_NAME}</p>
        <nav className="flex gap-6">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
