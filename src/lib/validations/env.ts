import { z } from "zod";

// Web push asks for a contact as "mailto:…" or "https://…". A bare email address is accepted and gets "mailto:".
const vapidSubject = z
  .string()
  .trim()
  .transform((v) => (v.includes("@") && !/^(mailto:|https:\/\/)/.test(v) ? `mailto:${v}` : v))
  .pipe(z.string().regex(/^(mailto:|https:\/\/)/));

// Web push is optional and must never stop the rest of the site (registration uploads, judging): a missing or broken
// VAPID value only turns push off. Without the keys the notification switch is hidden and nothing is sent.
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1).optional().catch(undefined),
});

// "contest" runs the same image as a contest-only site (no home page, registration, Rally or dashboard): see
// src/lib/site-mode.ts. Anything else, or nothing, is the full site.
export const siteModeSchema = z.enum(["full", "contest"]).default("full").catch("full");

export const serverEnvSchema = publicEnvSchema.extend({
  SITE_MODE: siteModeSchema,
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  JUDGE0_URL: z.url(),
  JUDGE0_AUTH_TOKEN: z.string().min(1),
  // Web-side judge queue (cp_judge_queue): how many Runs/Submits may be in Judge0 at once (match Judge0's worker COUNT),
  // and how long a request may wait for its turn before it gives up. The wait plus up to 120 s of judging must
  // stay under the host's request limit (Vercel: 300 s); the Docker prod server has none, so it can wait longer.
  JUDGE0_MAX_CONCURRENT: z.coerce.number().int().min(1).max(32).default(2).catch(2),
  JUDGE_QUEUE_MAX_WAIT_SECONDS: z.coerce.number().int().min(30).max(3600).default(150).catch(150),
  VAPID_PRIVATE_KEY: z.string().min(1).optional().catch(undefined),
  VAPID_SUBJECT: vapidSubject.optional().catch(undefined),
  // Team review emails, optional like push: without the SMTP values nothing is sent and reviews still work.
  SMTP_HOST: z.string().trim().min(1).optional().catch(undefined),
  SMTP_PORT: z.coerce.number().int().positive().default(465).catch(465),
  SMTP_USER: z.string().trim().min(1).optional().catch(undefined),
  SMTP_PASS: z.string().min(1).optional().catch(undefined),
  SMTP_FROM: z.string().trim().min(1).optional().catch(undefined),
});
