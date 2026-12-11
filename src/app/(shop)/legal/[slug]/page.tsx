import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NavLinks } from "@/components/account/account-nav";
import { Eyebrow } from "@/components/shop/section-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/utils";

// PLACEHOLDER COPY: pending legal review before launch. Do not treat as final terms.

type Doc = { title: string; updated: string; intro: string; sections: [heading: string, ...paragraphs: string[]][] };

const DOCS: Record<string, Doc> = {
  terms: {
    title: "Terms of service",
    updated: "2026-12-01",
    intro: "These terms cover your use of the Maison store and any purchase you make from us. By placing an order you agree to them.",
    sections: [
      ["Who we are", "Maison is an online store selling home goods and apparel to customers in the United States. All prices are shown and charged in US dollars."],
      ["Your account", "You need an account to check out. Keep your sign-in details private; you’re responsible for activity on your account. You can delete your account at any time from your account page."],
      [
        "Orders and pricing",
        "An order is accepted once payment succeeds and you receive a confirmation email. We may cancel and fully refund an order if an item is unavailable or was listed at a clearly wrong price.",
        "Sales tax is calculated at checkout based on your shipping address.",
      ],
      ["Payments", "Payments are processed by Stripe. We never see or store your full card number."],
      ["Reviews", "Reviews can be written for items you bought and received. Keep them honest and on topic; we may remove reviews that are abusive or unrelated to the product."],
      ["AI shopping assistant", "Our assistant can recommend products and answer questions, but it can make mistakes. Product pages and your order confirmation are the source of truth for prices, stock and policies."],
    ],
  },
  privacy: {
    title: "Privacy policy",
    updated: "2026-12-01",
    intro: "We collect only what we need to run the store, and we never sell your personal information.",
    sections: [
      ["What we collect", "Your name, email and sign-in details; the shipping address and order details from each purchase; and your cart, wishlist, reviews and AI assistant conversations while your account exists."],
      ["Payments", "Card details go directly to Stripe, our payment processor. We receive only a confirmation and the last four digits."],
      ["Email", "Order confirmations and shipping updates are sent through Resend. We don’t send marketing email unless you opt in."],
      ["Visual search", "Photos you upload to search by image are processed in memory to find similar products and are never stored."],
      [
        "Deleting your account",
        "Deleting your account removes your profile, cart, wishlist, reviews and AI conversations. Orders are kept for tax and accounting records but are no longer linked to you.",
      ],
      ["Contact", "Questions about your data? Email privacy@maison.example."],
    ],
  },
  "shipping-returns": {
    title: "Shipping & returns",
    updated: "2026-12-01",
    intro: "We ship from our Brooklyn studio to addresses in the United States.",
    sections: [
      [
        "Shipping rates",
        "Standard shipping is $5.99, or free on orders over $75. Express shipping is $14.99.",
        "Orders are packed within one business day. Standard delivery takes 3–5 business days; Express takes 1–2.",
      ],
      ["Tracking", "You’ll get an email with a tracking link when your order ships. You can also follow it from Orders in your account."],
      [
        "Returns",
        "You can return unused items in their original condition within 30 days of delivery. Email help@maison.example with your order number to start a return and we’ll send a prepaid label.",
        "Refunds go back to your original payment method within 5–10 business days after we receive the item.",
      ],
      ["Damaged or wrong items", "If something arrives damaged or isn’t what you ordered, email us within 7 days with a photo and we’ll replace or refund it at no cost."],
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(DOCS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  return { title: DOCS[(await params).slug]?.title ?? "Not found" };
}

const NAV = Object.entries(DOCS).map(([slug, d]) => ({ href: `/legal/${slug}`, label: d.title }));

export default function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-4 pt-10 sm:px-6 md:grid-cols-[12rem_1fr] md:gap-16 md:pt-16">
      <NavLinks
        items={NAV}
        label="Legal"
        className="-mx-4 flex gap-1 overflow-x-auto px-4 text-sm md:sticky md:top-28 md:mx-0 md:flex-col md:self-start md:px-0"
        linkClassName="shrink-0 rounded-lg px-3 py-2 text-muted-foreground hover:text-foreground aria-[current=page]:bg-secondary aria-[current=page]:font-medium aria-[current=page]:text-foreground"
      />
      <Suspense
        fallback={
          <div className="max-w-2xl space-y-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-12 w-80 max-w-full" />
            <Skeleton className="h-40" />
          </div>
        }
      >
        <LegalDoc params={params} />
      </Suspense>
    </div>
  );
}

async function LegalDoc({ params }: { params: PageProps<"/legal/[slug]">["params"] }) {
  const doc = DOCS[(await params).slug];
  if (!doc) notFound();

  return (
    <article className="max-w-2xl">
      <Eyebrow>Legal</Eyebrow>
      <h1 className="mt-3 font-heading text-4xl font-medium tracking-tight md:text-5xl">{doc.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated {formatDate(doc.updated)}</p>
      <p className="mt-8 text-lg leading-8">{doc.intro}</p>
      {doc.sections.map(([heading, ...paragraphs]) => (
        <section key={heading} className="mt-10">
          <h2 className="font-heading text-2xl font-medium">{heading}</h2>
          {paragraphs.map((p) => (
            <p key={p} className="mt-3 leading-7 text-muted-foreground">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
