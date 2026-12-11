"use client";

import { createContext, use, useEffect, useState } from "react";
import { toast } from "sonner";
import { getProduct, seedCart, seedWishlist, type CartLine } from "@/lib/fake-data";

// ponytail: in-memory fake for the UI phase. Cart + wishlist become server actions with
// useOptimistic in Phase 4; the compare tray stays client-side (localStorage) per PLAN.md.

export const MAX_COMPARE = 4;
export const lineKey = (l: Omit<CartLine, "qty">) => [l.slug, l.color, l.size].join("|");

type Store = {
  cart: CartLine[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  addToCart: (line: CartLine, openDrawer?: boolean) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  wishlist: string[];
  toggleWishlist: (slug: string) => void;
  compare: string[];
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState(seedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [wishlist, setWishlist] = useState(seedWishlist);
  const [compare, setCompare] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("compare");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
    if (saved) setCompare(JSON.parse(saved));
  }, []);
  // Persist on change (not in an effect: a write-on-mount would clobber the saved list).
  const saveCompare = (next: string[]) => {
    setCompare(next);
    localStorage.setItem("compare", JSON.stringify(next));
  };

  const store: Store = {
    cart,
    cartOpen,
    setCartOpen,
    chatOpen,
    setChatOpen,
    addToCart(line, openDrawer = true) {
      const key = lineKey(line);
      setCart((c) =>
        c.some((l) => lineKey(l) === key)
          ? c.map((l) => (lineKey(l) === key ? { ...l, qty: l.qty + line.qty } : l))
          : [...c, line],
      );
      if (openDrawer) setCartOpen(true);
      else toast("Added to bag", { description: getProduct(line.slug)?.name });
    },
    setQty: (key, qty) => setCart((c) => c.map((l) => (lineKey(l) === key ? { ...l, qty: Math.max(1, qty) } : l))),
    removeLine: (key) => setCart((c) => c.filter((l) => lineKey(l) !== key)),
    wishlist,
    toggleWishlist(slug) {
      const saved = wishlist.includes(slug);
      setWishlist((w) => (saved ? w.filter((s) => s !== slug) : [...w, slug]));
      toast(saved ? "Removed from wishlist" : "Saved to wishlist", { description: getProduct(slug)?.name });
    },
    compare,
    toggleCompare(slug) {
      if (compare.includes(slug)) return saveCompare(compare.filter((s) => s !== slug));
      if (compare.length >= MAX_COMPARE) return void toast(`You can compare up to ${MAX_COMPARE} pieces`);
      saveCompare([...compare, slug]);
    },
    clearCompare: () => saveCompare([]),
  };

  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore() {
  const store = use(StoreContext);
  if (!store) throw new Error("useStore must be used inside <StoreProvider>");
  return store;
}

/** Cart lines joined with product data + totals. */
export function useCartDetails() {
  const { cart } = useStore();
  const lines = cart.flatMap((l) => {
    const product = getProduct(l.slug);
    return product ? [{ ...l, key: lineKey(l), product, lineTotalCents: product.priceCents * l.qty }] : [];
  });
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  return { lines, subtotalCents, count };
}
