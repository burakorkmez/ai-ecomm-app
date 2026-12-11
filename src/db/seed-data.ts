// Seed data for scripts/seed.ts (the storefront's original fake catalog, now loaded into Postgres).
// Plain data, no imports: plain Node runs this file.

type Color = { name: string; hex: string; image?: string };
type SeedProduct = {
  slug: string;
  name: string;
  category: string;
  priceCents: number;
  compareAtCents?: number;
  rating: number;
  reviewCount: number;
  image: string;
  gallery: string[];
  video?: string;
  colors?: Color[];
  sizes?: string[];
  soldOutSizes?: string[];
  stock: number;
  isNew?: boolean;
  description: string;
  highlights: string[];
  specs: [string, string][];
};
type Status = "pending" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "refunded" | "partially_refunded";
type SeedOrder = {
  id: string;
  number: string;
  date: string;
  status: Status;
  items: { slug: string; name: string; image: string; options?: string; unitPriceCents: number; qty: number }[];
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
  refundedCents: number;
  carrier?: string;
  trackingNumber?: string;
  events: { status: Status; at: string; note?: string }[];
};

// Product videos live in ImageKit (uploaded there; played via adaptive streaming).
const VIDEOS = `${process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT}/maison/products`;

export const categories = [
  { slug: "living", name: "Living", image: "/images/cat-living.jpg", blurb: "Sculptural, soft-edged furniture for rooms you actually live in." },
  { slug: "lighting", name: "Lighting", image: "/images/cat-lighting.jpg", blurb: "Warm, low light in linen, stone and paper." },
  { slug: "ceramics", name: "Ceramics", image: "/images/cat-ceramics.jpg", blurb: "Hand-thrown stoneware for the table and the shelf." },
  { slug: "textiles", name: "Textiles", image: "/images/cat-textiles.jpg", blurb: "Wool, linen and cotton woven to soften every room." },
  { slug: "knitwear", name: "Knitwear", image: "/images/cat-knitwear.jpg", blurb: "Merino, cashmere and wool knits made to be worn for years." },
  { slug: "accessories", name: "Accessories", image: "/images/cat-accessories.jpg", blurb: "Quiet, well-made pieces for every day." },
];


const SHIPPING_SPEC: [string, string] = ["Shipping", "Free over $75 · Standard 3–5 business days"];

export const products: SeedProduct[] = [
  {
    slug: "arc-walnut-side-table",
    name: "Arc Walnut Side Table",
    category: "living",
    priceCents: 34000,
    compareAtCents: 42000,
    rating: 4.8,
    reviewCount: 64,
    image: "/images/p-arc-side-table.jpg",
    gallery: ["/images/p-arc-side-table.jpg", "/images/l-arc-walnut-side-table.jpg"],
    video: `${VIDEOS}/arc-walnut-side-table.mp4`,
    stock: 14,
    description:
      "Turned from a single block of American walnut, the Arc side table has a soft, hourglass pedestal that looks just as good from every side. Sized to sit beside a sofa or a reading chair, with room for a lamp, a book and a cup of something warm.",
    highlights: ["Turned from solid American walnut", "Hand-rubbed natural oil finish", "Arrives fully assembled"],
    specs: [
      ["Material", "Solid American walnut, natural oil finish"],
      ["Dimensions", "Ø 45 × H 52 cm"],
      ["Weight", "9.5 kg"],
      ["Care", "Wipe with a soft, dry cloth. Re-oil yearly."],
      ["Origin", "Made in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "pleated-linen-table-lamp",
    name: "Pleated Linen Table Lamp",
    category: "lighting",
    priceCents: 14900,
    rating: 4.9,
    reviewCount: 112,
    image: "/images/p-pleated-lamp.jpg",
    gallery: ["/images/p-pleated-lamp.jpg", "/images/l-pleated-linen-table-lamp.jpg"],
    video: `${VIDEOS}/pleated-linen-table-lamp.mp4`,
    stock: 4,
    description:
      "A hand-pleated ivory linen shade on a ribbed stoneware base. Switched on, the linen glows a soft amber and throws a warm pool of light, made for evenings rather than offices.",
    highlights: ["Hand-pleated Belgian linen shade", "Ribbed stoneware base, glazed by hand", "Dimmable, warm 2700K bulb included"],
    specs: [
      ["Material", "Stoneware base, linen shade"],
      ["Dimensions", "Ø 36 × H 54 cm"],
      ["Bulb", "E26, 8W LED, 2700K (included)"],
      ["Cord", "2 m fabric cord with inline dimmer"],
      ["Origin", "Made in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "dune-stoneware-vase",
    name: "Dune Stoneware Vase",
    category: "ceramics",
    priceCents: 6800,
    rating: 4.7,
    reviewCount: 88,
    image: "/images/p-dune-vase.jpg",
    gallery: ["/images/p-dune-vase.jpg", "/images/l-dune-stoneware-vase.jpg"],
    video: `${VIDEOS}/dune-stoneware-vase.mp4`,
    stock: 32,
    description:
      "A tall, slender vase in a dry sand glaze with a soft speckle. It looks complete on its own and even better with a single dried stem.",
    highlights: ["Wheel-thrown, so each one is slightly different", "Speckled matte sand glaze", "Watertight glazed interior"],
    specs: [
      ["Material", "Stoneware"],
      ["Dimensions", "Ø 9 × H 34 cm"],
      ["Care", "Hand wash only"],
      ["Origin", "Made in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "merino-crew-sweater",
    name: "Merino Crew Sweater",
    category: "knitwear",
    priceCents: 9800,
    compareAtCents: 12800,
    rating: 4.9,
    reviewCount: 203,
    image: "/images/p-merino-crew.jpg",
    gallery: ["/images/p-merino-crew.jpg", "/images/l-merino-crew-sweater.jpg"],
    video: `${VIDEOS}/merino-crew-sweater.mp4`,
    colors: [
      { name: "Oat", hex: "#d8ccbb", image: "/images/p-merino-crew.jpg" },
      { name: "Charcoal", hex: "#4a4744", image: "/images/p-merino-crew-charcoal.jpg" },
    ],
    sizes: ["XS", "S", "M", "L", "XL"],
    soldOutSizes: ["XL"],
    stock: 41,
    description:
      "An everyday crew in fine extra-fine merino: light enough to layer, warm enough to wear alone. Relaxed through the body with neat ribbed cuffs and hem.",
    highlights: ["100% extra-fine Merino wool, 17.5 micron", "Relaxed fit: size down for a closer fit", "Machine washable on wool cycle"],
    specs: [
      ["Material", "100% extra-fine Merino wool"],
      ["Fit", "Relaxed. Model is 5'10\" and wears S."],
      ["Care", "Machine wash cold, wool cycle. Dry flat."],
      ["Origin", "Knitted in Italy"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "cove-boucle-lounge-chair",
    name: "Cove Bouclé Lounge Chair",
    category: "living",
    priceCents: 129000,
    rating: 4.8,
    reviewCount: 37,
    image: "/images/cat-living.jpg",
    gallery: ["/images/cat-living.jpg", "/images/l-cove-boucle-lounge-chair.jpg"],
    stock: 6,
    isNew: true,
    description:
      "A deep, enveloping lounge chair upholstered in a nubby cream bouclé, set on splayed solid oak legs. The rounded back hugs you without the bulk of an armchair.",
    highlights: ["Wool-blend bouclé upholstery", "Solid oak legs", "High-resilience foam seat that won't sag"],
    specs: [
      ["Material", "Wool-blend bouclé, solid oak, HR foam"],
      ["Dimensions", "W 78 × D 80 × H 74 cm · Seat H 42 cm"],
      ["Care", "Vacuum gently. Spot clean with mild soap."],
      ["Origin", "Made in Portugal"],
      ["Shipping", "White-glove delivery in 2–3 weeks"],
    ],
  },
  {
    slug: "travertine-dome-lamp",
    name: "Travertine Dome Lamp",
    category: "lighting",
    priceCents: 28900,
    rating: 4.6,
    reviewCount: 45,
    image: "/images/cat-lighting.jpg",
    gallery: ["/images/cat-lighting.jpg", "/images/l-travertine-dome-lamp.jpg"],
    stock: 9,
    isNew: true,
    description:
      "A honed travertine column topped with a soft linen dome. Every base is cut from a single piece of stone, so the veining is yours alone.",
    highlights: ["Honed Italian travertine base", "Linen dome shade", "Dimmable, warm 2700K bulb included"],
    specs: [
      ["Material", "Travertine, linen, brass fittings"],
      ["Dimensions", "Ø 38 × H 48 cm"],
      ["Bulb", "E26, 8W LED, 2700K (included)"],
      ["Origin", "Made in Italy"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "terra-vase-trio",
    name: "Terra Vase Trio",
    category: "ceramics",
    priceCents: 12400,
    rating: 4.8,
    reviewCount: 59,
    image: "/images/cat-ceramics.jpg",
    gallery: ["/images/cat-ceramics.jpg", "/images/l-terra-vase-trio.jpg"],
    stock: 18,
    description:
      "Three hand-thrown vases in cream, speckled sand and terracotta, glazed to sit together. Group them, or split them across a shelf.",
    highlights: ["Set of three, in three heights", "Mixed matte and satin glazes", "Watertight glazed interiors"],
    specs: [
      ["Material", "Stoneware"],
      ["Dimensions", "H 16, 24 and 30 cm"],
      ["Care", "Hand wash only"],
      ["Origin", "Made in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "waffle-wool-throw",
    name: "Waffle Wool Throw",
    category: "textiles",
    priceCents: 9600,
    rating: 4.9,
    reviewCount: 140,
    image: "/images/cat-textiles.jpg",
    gallery: ["/images/cat-textiles.jpg", "/images/l-waffle-wool-throw.jpg"],
    colors: [{ name: "Oatmeal", hex: "#d9cdb9" }],
    stock: 27,
    description:
      "A deep waffle-weave throw in soft lambswool, finished with a clean hem. Generous enough for two on the sofa, light enough to keep at the foot of the bed.",
    highlights: ["100% lambswool", "130 × 180 cm, generous for two", "Woven in a family mill in Portugal"],
    specs: [
      ["Material", "100% lambswool"],
      ["Dimensions", "130 × 180 cm"],
      ["Care", "Dry clean or hand wash cold"],
      ["Origin", "Woven in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "cable-knit-cardigan",
    name: "Cable-Knit Cardigan",
    category: "knitwear",
    priceCents: 16800,
    rating: 4.7,
    reviewCount: 76,
    image: "/images/cat-knitwear.jpg",
    gallery: ["/images/cat-knitwear.jpg", "/images/l-cable-knit-cardigan.jpg"],
    colors: [{ name: "Camel", hex: "#a8784b" }],
    sizes: ["XS", "S", "M", "L", "XL"],
    soldOutSizes: ["XS"],
    stock: 22,
    isNew: true,
    description:
      "A chunky cable cardigan in warm camel wool with real horn buttons. Cut a little oversized, so it layers over everything.",
    highlights: ["80% wool, 20% alpaca", "Real horn buttons", "Oversized fit: take your usual size"],
    specs: [
      ["Material", "80% wool, 20% alpaca"],
      ["Fit", "Oversized"],
      ["Care", "Hand wash cold. Dry flat."],
      ["Origin", "Knitted in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "everyday-leather-tote",
    name: "Everyday Leather Tote",
    category: "accessories",
    priceCents: 24500,
    rating: 4.8,
    reviewCount: 91,
    image: "/images/cat-accessories.jpg",
    gallery: ["/images/cat-accessories.jpg", "/images/l-everyday-leather-tote.jpg"],
    colors: [{ name: "Tan", hex: "#b07a4a" }],
    stock: 3,
    description:
      "A structured, unlined tote in vegetable-tanned leather that darkens and softens with every day you carry it. Fits a 15\" laptop and everything else.",
    highlights: ["Vegetable-tanned full-grain leather", "Fits a 15\" laptop", "Interior zip pocket"],
    specs: [
      ["Material", "Full-grain vegetable-tanned leather"],
      ["Dimensions", "W 40 × H 34 × D 14 cm · Handle drop 24 cm"],
      ["Care", "Condition every few months"],
      ["Origin", "Made in Spain"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "speckled-mug-set",
    name: "Speckled Mug, Set of 2",
    category: "ceramics",
    priceCents: 4200,
    rating: 4.9,
    reviewCount: 154,
    image: "/images/p-speckled-mug-set.jpg",
    gallery: ["/images/p-speckled-mug-set.jpg", "/images/l-speckled-mug-set.jpg"],
    video: `${VIDEOS}/speckled-mug-set.mp4`,
    stock: 60,
    isNew: true,
    description:
      "Two generous stoneware mugs in a speckled cream glaze, with the raw clay left bare at the base. Heavy in the hand, the way a good mug should be.",
    highlights: ["Set of two, 350 ml each", "Dishwasher and microwave safe", "Raw clay foot"],
    specs: [
      ["Material", "Stoneware"],
      ["Capacity", "350 ml each"],
      ["Care", "Dishwasher and microwave safe"],
      ["Origin", "Made in Portugal"],
      SHIPPING_SPEC,
    ],
  },
  {
    slug: "cashmere-rib-beanie",
    name: "Cashmere Rib Beanie",
    category: "accessories",
    priceCents: 5800,
    rating: 4.8,
    reviewCount: 67,
    image: "/images/p-cashmere-rib-beanie.jpg",
    gallery: ["/images/p-cashmere-rib-beanie.jpg", "/images/l-cashmere-rib-beanie.jpg"],
    colors: [{ name: "Oatmeal", hex: "#d6c9b5" }],
    stock: 35,
    description: "A soft rib-knit beanie in pure cashmere with a deep turn-up cuff. The small luxury you'll reach for all winter.",
    highlights: ["100% Grade-A cashmere", "Deep turn-up cuff", "One size"],
    specs: [
      ["Material", "100% cashmere"],
      ["Size", "One size"],
      ["Care", "Hand wash cold. Dry flat."],
      ["Origin", "Knitted in Scotland"],
      SHIPPING_SPEC,
    ],
  },
];


export const reviewTemplates = [
  {
    id: "r1",
    name: "Hannah W.",
    rating: 5,
    date: "2026-11-28",
    title: "Exactly as pictured",
    body: "The quality is obvious the moment you unbox it. It looks even better in our living room than in the photos, and the packaging was plastic-free.",
  },
  {
    id: "r2",
    name: "Daniel K.",
    rating: 5,
    date: "2026-11-12",
    title: "Worth the wait",
    body: "Arrived two days earlier than promised. Solid, beautifully finished and it already feels like it has always been here.",
  },
  {
    id: "r3",
    name: "Sofia L.",
    rating: 4,
    date: "2026-10-30",
    title: "Lovely, slightly smaller than expected",
    body: "Gorgeous piece. Check the dimensions: it's a touch smaller than I imagined, but it suits the space perfectly.",
  },
  {
    id: "r4",
    name: "Jonah P.",
    rating: 5,
    date: "2026-10-04",
    title: "Second one I've bought",
    body: "Bought one for a friend after living with mine for a month. Customer service answered my questions within the hour.",
  },
];


export const myOrders: SeedOrder[] = [
  {
    id: "1048",
    number: "ORD-1048",
    date: "2026-12-06",
    status: "shipped",
    items: [
      { slug: "merino-crew-sweater", name: "Merino Crew Sweater", image: "/images/p-merino-crew.jpg", options: "Oat · M", unitPriceCents: 9800, qty: 1 },
      { slug: "dune-stoneware-vase", name: "Dune Stoneware Vase", image: "/images/p-dune-vase.jpg", unitPriceCents: 6800, qty: 1 },
    ],
    subtotalCents: 16600,
    shippingCents: 0,
    taxCents: 1473,
    discountCents: 0,
    totalCents: 18073,
    refundedCents: 0,
    carrier: "UPS",
    trackingNumber: "1Z999AA10123456784",
    events: [
      { status: "paid", at: "2026-12-06T10:14:00Z" },
      { status: "processing", at: "2026-12-06T15:30:00Z", note: "Packed at our Brooklyn studio" },
      { status: "shipped", at: "2026-12-07T09:02:00Z", note: "UPS Ground · est. delivery Dec 10" },
    ],
  },
  {
    id: "1031",
    number: "ORD-1031",
    date: "2026-11-18",
    status: "delivered",
    items: [
      { slug: "pleated-linen-table-lamp", name: "Pleated Linen Table Lamp", image: "/images/p-pleated-lamp.jpg", unitPriceCents: 14900, qty: 1 },
      { slug: "speckled-mug-set", name: "Speckled Mug, Set of 2", image: "/images/p-speckled-mug-set.jpg", unitPriceCents: 4200, qty: 1 },
    ],
    subtotalCents: 19100,
    shippingCents: 0,
    taxCents: 1695,
    discountCents: 1910,
    totalCents: 18885,
    refundedCents: 0,
    carrier: "USPS",
    trackingNumber: "9400111899223197428490",
    events: [
      { status: "paid", at: "2026-11-18T19:41:00Z", note: "Promo WELCOME10 applied" },
      { status: "processing", at: "2026-11-19T08:10:00Z" },
      { status: "shipped", at: "2026-11-19T16:45:00Z", note: "USPS Priority" },
      { status: "delivered", at: "2026-11-21T13:20:00Z" },
    ],
  },
  {
    id: "1017",
    number: "ORD-1017",
    date: "2026-10-29",
    status: "delivered",
    items: [{ slug: "waffle-wool-throw", name: "Waffle Wool Throw", image: "/images/cat-textiles.jpg", options: "Oatmeal", unitPriceCents: 9600, qty: 1 }],
    subtotalCents: 9600,
    shippingCents: 0,
    taxCents: 852,
    discountCents: 0,
    totalCents: 10452,
    refundedCents: 0,
    carrier: "UPS",
    trackingNumber: "1Z999AA10123450017",
    events: [
      { status: "paid", at: "2026-10-29T12:02:00Z" },
      { status: "processing", at: "2026-10-29T17:00:00Z" },
      { status: "shipped", at: "2026-10-30T10:30:00Z" },
      { status: "delivered", at: "2026-11-02T15:12:00Z" },
    ],
  },
  {
    id: "0996",
    number: "ORD-0996",
    date: "2026-09-30",
    status: "refunded",
    items: [{ slug: "everyday-leather-tote", name: "Everyday Leather Tote", image: "/images/cat-accessories.jpg", options: "Tan", unitPriceCents: 24500, qty: 1 }],
    subtotalCents: 24500,
    shippingCents: 0,
    taxCents: 2174,
    discountCents: 0,
    totalCents: 26674,
    refundedCents: 26674,
    events: [
      { status: "paid", at: "2026-09-30T09:15:00Z" },
      { status: "processing", at: "2026-09-30T14:00:00Z" },
      { status: "refunded", at: "2026-10-02T11:30:00Z", note: "Cancelled before shipping at customer's request" },
    ],
  },
];


/** The seeded admin's own address (their 4 orders ship here). */
export const ownerAddress = { line1: "214 Linden Street", line2: "Apt 3B", city: "Brooklyn", state: "NY", zip: "11221", country: "United States" };

type LineSpec = [slug: string, qty: number, options?: string];
type OtherOrder = [at: string, status: Status, name: string, email: string, line1: string, city: string, state: string, zip: string, lines: LineSpec[], opts?: { discountCents?: number; refundedCents?: number; carrier?: string; trackingNumber?: string; payment?: string }];

/** Detailed recent orders from other customers (were the admin demo data). */
export const otherOrders: OtherOrder[] = [
  ["2026-12-09T08:12:00Z", "pending", "Maya Chen", "maya.chen@example.com", "88 Valencia St", "San Francisco", "CA", "94103", [["travertine-dome-lamp", 1]], { payment: "Awaiting payment" }],
  ["2026-12-08T21:40:00Z", "paid", "Jonah Whitfield", "jonah.w@example.com", "12 Elm Row", "Portland", "OR", "97205", [["cable-knit-cardigan", 1, "Camel · M"], ["cashmere-rib-beanie", 1, "Oatmeal"]]],
  ["2026-12-08T14:05:00Z", "processing", "Priya Raman", "priya.raman@example.com", "455 Oak Ave", "Austin", "TX", "78704", [["cove-boucle-lounge-chair", 1]], { payment: "Amex •••• 1005" }],
  ["2026-12-07T19:22:00Z", "processing", "Theo Laurent", "theo@example.com", "9 Harbor Ln", "Boston", "MA", "02110", [["speckled-mug-set", 2], ["dune-stoneware-vase", 1]]],
  ["2026-12-06T16:48:00Z", "shipped", "Hannah Okafor", "hannah.okafor@example.com", "301 Pine St", "Seattle", "WA", "98101", [["waffle-wool-throw", 1, "Oatmeal"], ["pleated-linen-table-lamp", 1]], { carrier: "UPS", trackingNumber: "1Z999AA10123451051" }],
  ["2026-12-04T11:30:00Z", "delivered", "Sam Rivera", "sam.rivera@example.com", "77 Mission Blvd", "Denver", "CO", "80202", [["arc-walnut-side-table", 1]], { carrier: "FedEx", trackingNumber: "794612345678" }],
  ["2026-11-30T10:02:00Z", "partially_refunded", "Elena Petrova", "elena.p@example.com", "16 Court St", "Chicago", "IL", "60607", [["merino-crew-sweater", 2, "Charcoal · S"], ["cashmere-rib-beanie", 1, "Oatmeal"]], { carrier: "USPS", trackingNumber: "9400111899223100001044", refundedCents: 10670 }],
  ["2026-11-27T07:55:00Z", "delivered", "Marcus Bell", "marcus.bell@example.com", "500 Grand Ave", "Oakland", "CA", "94610", [["everyday-leather-tote", 1, "Tan"], ["speckled-mug-set", 1]], { carrier: "UPS", trackingNumber: "1Z999AA10123451039", discountCents: 2870 }],
  ["2026-11-24T13:15:00Z", "cancelled", "Ava Lindqvist", "ava.l@example.com", "4 Birch Ct", "Minneapolis", "MN", "55401", [["terra-vase-trio", 1]]],
];

/** Names + cities for the generated order history behind the dashboard charts. */
export const customers: [name: string, city: string, state: string, zip: string][] = [
  ["Olivia Grant", "New York", "NY", "10012"], ["Liam Novak", "Chicago", "IL", "60614"], ["Emma Sato", "Seattle", "WA", "98103"],
  ["Noah Adeyemi", "Atlanta", "GA", "30307"], ["Ava Morales", "Miami", "FL", "33137"], ["Lucas Berg", "Denver", "CO", "80205"],
  ["Mia Thompson", "Austin", "TX", "78702"], ["Ethan Park", "San Diego", "CA", "92104"], ["Isla Fraser", "Portland", "OR", "97214"],
  ["Leo Rossi", "Philadelphia", "PA", "19125"], ["Zoe Kaplan", "Boston", "MA", "02118"], ["Mateo Silva", "Phoenix", "AZ", "85004"],
  ["Chloe Dubois", "Nashville", "TN", "37206"], ["Henry Walsh", "Minneapolis", "MN", "55408"], ["Aria Patel", "San Jose", "CA", "95112"],
  ["Jack Okoro", "Detroit", "MI", "48201"], ["Nora Lind", "Salt Lake City", "UT", "84102"], ["Felix Wagner", "Pittsburgh", "PA", "15213"],
];

/** Extra review voices so every product gets a handful of reviews. */
export const reviewAuthors = ["Hannah W.", "Daniel K.", "Sofia L.", "Jonah P.", "Amelia R.", "Marcus T.", "Priya S.", "Grace H.", "Owen M.", "Lena V."];
