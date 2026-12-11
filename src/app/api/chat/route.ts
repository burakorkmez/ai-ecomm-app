import OpenAI from "openai";
import { FingerprintServerApiClient, Region } from "@fingerprint/node-sdk";
import { z } from "zod";
import { categoryName, LOW_STOCK, orders, orderStatusLabel, products, user } from "@/lib/fake-data";
import { formatPrice } from "@/lib/utils";

const openai = new OpenAI(); // reads OPENAI_API_KEY
const MODEL = "gpt-6.2-sol";
const FREE_CREDITS = 3;

const fingerprint = new FingerprintServerApiClient({
  apiKey: process.env.FINGERPRINT_SECRET_API_KEY!,
  region: ({ eu: Region.EU, ap: Region.AP } as Record<string, Region>)[process.env.NEXT_PUBLIC_FINGERPRINT_REGION ?? ""] ?? Region.Global,
});

// ponytail: in memory, so counts reset on restart and aren't shared between server instances.
// Before a public deploy, move to the ai_usage table keyed by visitor ID (PLAN.md, Phase 8).
const creditsUsed = new Map<string, number>();

// The visitor ID comes from Fingerprint's server, never from the client, so it can't be spoofed.
// Bots (bad and good) and replayed identification payloads get null.
async function humanVisitorId(eventId: string | null) {
  if (!eventId) return null;
  // Rulesets only apply when their ID is passed; set FINGERPRINT_RULESET_ID after building one in the dashboard.
  const rulesetId = process.env.FINGERPRINT_RULESET_ID;
  const event = await fingerprint
    .getEvent(eventId, rulesetId ? { ruleset_id: rulesetId } : undefined)
    .catch((err) => void console.error("[fingerprint]", err));
  if (event?.source !== "device" || event.replayed) return null;
  if (event.rule_action?.type === "block") {
    console.warn("[fingerprint] blocked by rule", event.rule_action.rule_id);
    return null;
  }
  if (!event.bot) console.error("[fingerprint] event has no bot result: is Bot Detection enabled for this workspace?");
  return event.bot === "not_detected" ? (event.identification?.visitor_id ?? null) : null;
}

const unverified = () => Response.json({ error: "We couldn’t verify your browser, so the stylist is unavailable." }, { status: 403 });

// ponytail: the whole fake catalog fits in the prompt. Swap for a search_products tool once the DB lands.
const catalog = products
  .map((p) =>
    [
      p.slug,
      p.name,
      categoryName(p.category),
      formatPrice(p.priceCents) + (p.compareAtCents ? ` (was ${formatPrice(p.compareAtCents)})` : ""),
      p.stock <= LOW_STOCK ? `only ${p.stock} left` : "in stock",
      p.colors && `colors: ${p.colors.map((c) => c.name).join(", ")}`,
      p.sizes && `sizes: ${p.sizes.join(", ")}`,
      `rated ${p.rating}/5 (${p.reviewCount})`,
      p.description,
      p.specs.map(([k, v]) => `${k}: ${v}`).join("; "),
    ]
      .filter(Boolean)
      .join(" | "),
  )
  .join("\n");

const orderList = orders
  .map((o) => `${o.number} | ${o.date} | ${orderStatusLabel[o.status]} | ${o.carrier ?? ""} ${o.trackingNumber ?? ""} | ${formatPrice(o.totalCents)} | ${o.items.map((i) => i.name).join(", ")} | ${o.events.at(-1)?.note ?? ""}`)
  .join("\n");

const instructions = `You are the Maison Stylist, the shopping assistant for Maison ("Goods for living"), a store for home goods and knitwear. Prices are in USD; shipping is free over $75.
Be warm and concise: 2-4 sentences, plain text, no markdown. Only recommend products from the catalog below and never invent products, prices or stock. You can't place orders or change the cart: the shopper adds items from the product cards.
When you recommend products, call show_products with up to 3 slugs first, then write your reply naming them. When asked about an order, call show_order first, then reply.
The shopper is ${user.firstName}. Their orders (number | date | status | carrier tracking | total | items | latest update):
${orderList}

Catalog (slug | name | category | price | stock | options | rating | description | specs):
${catalog}`;

const tools: OpenAI.Responses.Tool[] = [
  {
    type: "function",
    name: "show_products",
    description: "Show product cards (image, price, Add to bag) in the chat.",
    strict: true,
    parameters: {
      type: "object",
      properties: { slugs: { type: "array", items: { type: "string", enum: products.map((p) => p.slug) } } },
      required: ["slugs"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "show_order",
    description: "Show an order status card with its tracking number.",
    strict: true,
    parameters: {
      type: "object",
      properties: { number: { type: "string", enum: orders.map((o) => o.number) } },
      required: ["number"],
      additionalProperties: false,
    },
  },
];

const base = { model: MODEL, instructions, tools, reasoning: { effort: "low" }, max_output_tokens: 2000, stream: true } as const;

const Body = z.object({
  eventId: z.string().max(100),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(20),
});

export async function GET(req: Request) {
  const visitorId = await humanVisitorId(new URL(req.url).searchParams.get("eventId"));
  if (!visitorId) return unverified();
  return Response.json({ credits: Math.max(0, FREE_CREDITS - (creditsUsed.get(visitorId) ?? 0)) });
}

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "That message couldn’t be sent." }, { status: 400 });

  const visitorId = await humanVisitorId(body.data.eventId);
  if (!visitorId) return unverified();

  const used = creditsUsed.get(visitorId) ?? 0;
  if (used >= FREE_CREDITS) {
    return Response.json({ error: `You’ve used your ${FREE_CREDITS} free messages.` }, { status: 402, headers: { "x-credits-left": "0" } });
  }
  creditsUsed.set(visitorId, used + 1); // reserve before awaiting OpenAI, so parallel requests can't overspend

  const first = await openai.responses.create({ ...base, input: body.data.messages }).catch((err) => void console.error("[chat]", err));
  if (!first) {
    creditsUsed.set(visitorId, creditsUsed.get(visitorId)! - 1); // refund: a bad key or an outage shouldn't burn a credit
    return Response.json({ error: "The stylist is unavailable right now. Please try again." }, { status: 502 });
  }

  // NDJSON events: {type:"text",delta} | {type:"products",slugs} | {type:"order",number}
  const events = async function* () {
    let stream = first;
    try {
      for (let round = 0; round < 3; round++) {
        let responseId = "";
        const outputs: OpenAI.Responses.ResponseInputItem[] = [];
        for await (const e of stream) {
          if (e.type === "response.created") responseId = e.response.id;
          else if (e.type === "response.output_text.delta") yield { type: "text", delta: e.delta };
          else if (e.type === "response.output_item.done" && e.item.type === "function_call") {
            yield { type: e.item.name === "show_order" ? "order" : "products", ...JSON.parse(e.item.arguments) };
            outputs.push({ type: "function_call_output", call_id: e.item.call_id, output: "Shown to the shopper. Now reply in text." });
          } else if (e.type === "response.failed" || e.type === "error") console.error("[chat]", e);
        }
        if (!outputs.length) return;
        stream = await openai.responses.create({ ...base, previous_response_id: responseId, input: outputs });
      }
    } catch (err) {
      console.error("[chat]", err); // the client keeps any partial text and shows a fallback otherwise
    }
  };

  const gen = events();
  const encoder = new TextEncoder();
  // pull-based so nothing is enqueued after the client disconnects; cancel() stops the OpenAI stream.
  const ndjson = new ReadableStream({
    async pull(controller) {
      const { value, done } = await gen.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(JSON.stringify(value) + "\n"));
    },
    async cancel() {
      await gen.return(undefined);
    },
  });
  return new Response(ndjson, { headers: { "Content-Type": "application/x-ndjson", "x-credits-left": String(FREE_CREDITS - used - 1) } });
}
