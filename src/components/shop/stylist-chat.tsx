"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon, PackageIcon, SearchIcon, SparklesIcon, XIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { getProduct, orders, orderStatusLabel, products, searchProducts, user, type Order, type Product } from "@/lib/fake-data";
import { cn, formatPrice } from "@/lib/utils";
import { LogoMark } from "./logo";
import { useStore } from "./store";

type Msg = { id: number; role: "user" | "assistant"; text: string; tool?: string; products?: Product[]; order?: Order };

const SUGGESTIONS = ["A cozy gift under $100", "Lighting for a reading nook", "Which knit is warmer?", "Where’s my order?"];

const pick = (...slugs: string[]) => slugs.map(getProduct).filter((p): p is Product => !!p);

// ponytail: canned keyword replies stand in for the streamed agent (Phase 5: AI SDK + catalog tools).
function replyFor(input: string): Omit<Msg, "id" | "role"> {
  const t = input.toLowerCase();
  if (/order|track|ship|deliver/.test(t)) {
    const order = orders[0];
    return {
      tool: "Checked your recent orders",
      text: `Your most recent order, ${order.number}, is ${orderStatusLabel[order.status].toLowerCase()} with ${order.carrier}. It should arrive in the next two days.`,
      order,
    };
  }
  if (/gift|present|under|\$/.test(t)) {
    return {
      tool: "Searched products · under $100",
      text: "Here are three under-$100 pieces that feel personal rather than generic. The throw is the crowd-pleaser; the cashmere beanie is the quiet-luxury pick.",
      products: pick("waffle-wool-throw", "cashmere-rib-beanie", "speckled-mug-set"),
    };
  }
  if (/lamp|light|read|nook/.test(t)) {
    return {
      tool: "Searched products · lighting",
      text: "For reading you want warm, diffused light near eye level. The pleated linen lamp gives a soft glow (only a few left); the travertine dome is the sculptural option.",
      products: pick("pleated-linen-table-lamp", "travertine-dome-lamp"),
    };
  }
  if (/knit|sweater|cardigan|warm/.test(t)) {
    return {
      tool: "Compared 2 products",
      text: "The cable-knit cardigan is the heavier, warmer knit, made for cold days. The merino crew is finer and layers easily under a coat. Both run true to size.",
      products: pick("cable-knit-cardigan", "merino-crew-sweater"),
    };
  }
  const hits = searchProducts(input).slice(0, 3);
  return hits.length
    ? { tool: `Searched products · “${input}”`, text: "Here’s what I found. Want me to narrow it down by price or color?", products: hits }
    : {
        tool: `Searched products · “${input}”`,
        text: "I couldn’t find an exact match, but these are what customers are loving this week. Tell me a bit more about the room or the person and I’ll refine.",
        products: products.slice(0, 3),
      };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function StylistChat() {
  const { chatOpen, setChatOpen, compare } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  async function send(text: string) {
    text = text.trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    const id = (nextId.current += 2);
    const reply = replyFor(text);
    const patch = (p: Partial<Msg>) => setMsgs((m) => m.map((x) => (x.id === id + 1 ? { ...x, ...p } : x)));

    setMsgs((m) => [...m, { id, role: "user", text }, { id: id + 1, role: "assistant", text: "" }]);
    await sleep(500);
    patch({ tool: reply.tool });
    await sleep(700);
    const words = reply.text.split(" ");
    for (let i = 1; i <= words.length; i++) {
      patch({ text: words.slice(0, i).join(" ") });
      await sleep(28);
    }
    patch({ products: reply.products, order: reply.order });
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setChatOpen(true)}
        aria-label="Ask the AI stylist"
        className={cn(
          "fixed right-4 z-40 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-lg shadow-foreground/15 transition-all hover:-translate-y-0.5 sm:right-6 sm:px-5",
          compare.length ? "bottom-22 sm:bottom-6" : "bottom-4 sm:bottom-6",
          chatOpen && "pointer-events-none scale-90 opacity-0",
        )}
      >
        <SparklesIcon className="size-4" />
        <span className="hidden sm:inline">Ask the stylist</span>
      </button>

      <section
        role="dialog"
        aria-label="AI stylist"
        aria-hidden={!chatOpen}
        inert={!chatOpen}
        className={cn(
          "fixed inset-0 z-50 flex flex-col bg-background transition-all duration-300 sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(40rem,calc(100svh-3rem))] sm:w-[25rem] sm:origin-bottom-right sm:rounded-2xl sm:border sm:shadow-2xl sm:shadow-foreground/15",
          !chatOpen && "pointer-events-none translate-y-4 opacity-0 sm:scale-95",
        )}
      >
        <header className="flex items-center gap-3 border-b px-5 py-4">
          <span className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
            <LogoMark className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg leading-tight">Maison Stylist</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-600" /> AI assistant · knows our whole catalog
            </p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Close stylist" onClick={() => setChatOpen(false)}>
            <XIcon />
          </Button>
        </header>

        <div ref={listRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
          <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-secondary px-4 py-3 text-sm">
            Hi {user.firstName}! I can find pieces, compare options, check sizing or track an order. What are you shopping for?
          </div>
          {msgs.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border bg-card px-3 py-1.5 text-xs transition-colors hover:bg-muted">
                  {s}
                </button>
              ))}
            </div>
          )}

          {msgs.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-sm text-primary-foreground">
                {m.text}
              </div>
            ) : (
              <div key={m.id} className="space-y-3">
                {m.tool && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <SearchIcon className="size-3" /> {m.tool}
                  </p>
                )}
                {m.text ? (
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-secondary px-4 py-3 text-sm">{m.text}</div>
                ) : (
                  <div className="flex w-fit gap-1 rounded-2xl rounded-tl-sm bg-secondary px-4 py-3.5" aria-label="Stylist is typing">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                )}
                {m.products && (
                  <ul className="space-y-2">
                    {m.products.map((p) => (
                      <ChatProduct key={p.slug} product={p} onNavigate={() => setChatOpen(false)} />
                    ))}
                  </ul>
                )}
                {m.order && (
                  <Link
                    href={`/account/orders/${m.order.id}`}
                    onClick={() => setChatOpen(false)}
                    className="flex items-center gap-3 rounded-xl border bg-card p-3 text-sm transition-colors hover:bg-muted"
                  >
                    <span className="grid size-10 place-items-center rounded-full bg-secondary">
                      <PackageIcon className="size-4" />
                    </span>
                    <span className="flex-1">
                      <span className="block font-medium">{m.order.number}</span>
                      <span className="block text-xs text-muted-foreground">
                        {orderStatusLabel[m.order.status]} · {m.order.carrier} {m.order.trackingNumber}
                      </span>
                    </span>
                    <span className="text-xs underline underline-offset-4">Details</span>
                  </Link>
                )}
              </div>
            ),
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="border-t p-4"
        >
          <div className="flex items-center gap-2 rounded-full border bg-card py-1 pr-1 pl-4 focus-within:ring-3 focus-within:ring-ring/30">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe what you’re looking for…"
              aria-label="Message the stylist"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <Button type="submit" size="icon" className="rounded-full" disabled={busy || !input.trim()} aria-label="Send">
              <ArrowUpIcon />
            </Button>
          </div>
          <p className="mt-2 text-center text-[0.7rem] text-muted-foreground">AI can make mistakes. Prices and stock are always live.</p>
        </form>
      </section>
    </>
  );
}

function ChatProduct({ product, onNavigate }: { product: Product; onNavigate: () => void }) {
  const { addToCart } = useStore();
  const needsOptions = !!product.sizes || (product.colors?.length ?? 0) > 1;
  return (
    <li className="flex items-center gap-3 rounded-xl border bg-card p-2 pr-3">
      <Image src={product.image} alt="" width={56} height={70} className="h-17.5 w-14 rounded-lg bg-muted object-cover" />
      <div className="min-w-0 flex-1">
        <Link href={`/products/${product.slug}`} onClick={onNavigate} className="block truncate text-sm font-medium hover:underline">
          {product.name}
        </Link>
        <p className="text-xs text-muted-foreground">
          {formatPrice(product.priceCents)} · ★ {product.rating}
        </p>
      </div>
      {needsOptions ? (
        <Link href={`/products/${product.slug}`} onClick={onNavigate} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full")}>
          Options
        </Link>
      ) : (
        <Button size="sm" className="rounded-full" onClick={() => addToCart({ slug: product.slug, qty: 1 }, false)}>
          Add
        </Button>
      )}
    </li>
  );
}

export function AskStylistButton({ className }: { className?: string }) {
  const { setChatOpen } = useStore();
  return (
    <Button size="lg" className={cn("h-11 rounded-full px-5", className)} onClick={() => setChatOpen(true)}>
      <SparklesIcon /> Ask the stylist
    </Button>
  );
}
