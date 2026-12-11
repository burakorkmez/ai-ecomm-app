import { FingerprintProvider } from "@fingerprint/react";
import { SiteHeader } from "@/components/shop/site-header";
import { SiteFooter } from "@/components/shop/site-footer";
import { StoreProvider } from "@/components/shop/store";
import { CartSheet } from "@/components/shop/cart";
import { CompareTray } from "@/components/shop/compare";
import { StylistChat } from "@/components/shop/stylist-chat";

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return (
    <StoreProvider>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <CartSheet />
      <CompareTray />
      {/* One identification per tab per hour: the server re-checks the event on every message. */}
      <FingerprintProvider
        apiKey={process.env.NEXT_PUBLIC_FINGERPRINT_PUBLIC_API_KEY!}
        region={process.env.NEXT_PUBLIC_FINGERPRINT_REGION as "us" | "eu" | "ap" | undefined}
        cache={{ storage: "sessionStorage", duration: "optimize-cost" }}
      >
        <StylistChat />
      </FingerprintProvider>
    </StoreProvider>
  );
}
