import Link from "next/link";
import { Button } from "@/components/ui/button";

// Placeholder hero — real home (featured categories, curated products, AI teaser) lands in Phase 3.
export default function Home() {
  return (
    <section className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-4 py-24 sm:px-6 md:py-40">
      <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">New season</p>
      <h1 className="max-w-3xl font-heading text-5xl leading-[1.05] tracking-tight md:text-7xl">
        Thoughtfully chosen goods for everyday living.
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Not sure where to start? Ask our shopping assistant for a gift, a budget, or a vibe.
      </p>
      <Button size="lg" className="h-11 px-6" render={<Link href="/products" />}>
        Shop the collection
      </Button>
    </section>
  );
}
