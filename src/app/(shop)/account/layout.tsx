import { AccountNav } from "@/components/account/account-nav";

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 pt-8 sm:px-6 md:grid-cols-[13rem_1fr] md:gap-12 md:pt-14 lg:gap-16">
      <AccountNav />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
