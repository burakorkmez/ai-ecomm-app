import "server-only";
import { z } from "zod";

// Validated once on first import; a missing/invalid var fails loudly instead of at the first API call.
const schema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
  DATABASE_URL: z.url(),
  NEON_AUTH_BASE_URL: z.url(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32),
  NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT: z.url(),
  NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY: z.string().min(1),
  IMAGEKIT_PRIVATE_KEY: z.string().min(1),
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  OPENAI_API_KEY: z.string().min(1),
  NEXT_PUBLIC_FINGERPRINT_PUBLIC_API_KEY: z.string().min(1),
  NEXT_PUBLIC_FINGERPRINT_REGION: z.enum(["us", "eu", "ap"]).default("us"),
  FINGERPRINT_SECRET_API_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().startsWith("re_"),
  EMAIL_FROM: z.string().min(1),
  ADMIN_ALERT_EMAIL: z.email(),
});

export const env = schema.parse(process.env);
