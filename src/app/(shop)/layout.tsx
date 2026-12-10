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
      <StylistChat />
    </StoreProvider>
  );
}
