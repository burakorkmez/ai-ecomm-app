import type { Metadata } from "next";
import Link from "next/link";
import { MapPinIcon, SparklesIcon } from "lucide-react";
import { DeleteAccountDialog, ProfileForm } from "@/components/account/account-forms";
import { AddressLines, OrderCard } from "@/components/account/order";
import { SectionHeading } from "@/components/shop/section-heading";
import { orders, user } from "@/lib/fake-data";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Your account" };

// ponytail: fake until the AI assistant persists conversations (Phase 6).
const conversations = [
  { id: "c1", title: "Gift for my sister under $100", date: "2026-12-04", messages: 6 },
  { id: "c2", title: "Reading lamp for a small bedroom", date: "2026-11-15", messages: 4 },
  { id: "c3", title: "Does the merino crew run small?", date: "2026-10-22", messages: 2 },
];

const card = "rounded-2xl border bg-card p-5 sm:p-6";
const cardTitle = "font-heading text-xl font-medium";

export default function AccountPage() {
  return (
    <div className="space-y-12">
      <div className="space-y-2">
        <SectionHeading as="h1" eyebrow="Your account" title={`Good to see you, ${user.firstName}.`} />
        <p className="text-sm text-muted-foreground">Member since {formatDate(user.memberSince)}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className={card}>
          <h2 className={cardTitle}>Profile</h2>
          <div className="mt-5">
            <ProfileForm />
          </div>
        </section>
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className={cardTitle}>Default address</h2>
            <MapPinIcon className="size-4 text-caramel" />
          </div>
          <p className="mt-5 text-sm font-medium">{user.name}</p>
          <AddressLines address={user.address} />
          <p className="mt-5 border-t pt-4 text-xs leading-5 text-muted-foreground">
            Saved from your last order. You can enter a different address at checkout.
          </p>
        </section>
      </div>

      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-heading text-2xl font-medium">Recent orders</h2>
          <Link href="/account/orders" className="text-sm font-medium underline-offset-4 hover:underline">
            View all
          </Link>
        </div>
        <div className="space-y-3">
          {orders.slice(0, 2).map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <div>
          <h2 className="font-heading text-2xl font-medium">Your AI conversations</h2>
          <p className="mt-1 text-sm text-muted-foreground">Chats with the Maison assistant are saved to your account.</p>
        </div>
        <ul className="divide-y rounded-2xl border bg-card">
          {conversations.map((c) => (
            <li key={c.id} className="flex items-center gap-4 px-5 py-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary">
                <SparklesIcon className="size-4 text-caramel" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{c.title}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(c.date)} · {c.messages} messages
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-destructive/30 p-5 sm:p-6">
        <h2 className="font-heading text-xl font-medium">Delete account</h2>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Permanently remove your profile, wishlist, reviews and AI conversations. Your past orders are kept for
          accounting but unlinked from you.
        </p>
        <div className="mt-5">
          <DeleteAccountDialog />
        </div>
      </section>
    </div>
  );
}
