import { z } from "zod";

// WhatsApp number: required, the committee contacts teams on it (LINE ID is no longer asked for).
const phone = z
  .string()
  .trim()
  .min(1, "validation.phoneRequired")
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\+?[0-9]{8,15}$/, "validation.phone"));

const nisn = z.string().trim().regex(/^[0-9]{10}$/, "validation.nisn");

const fullName = z.string().trim().min(2, "validation.fullName").max(100);
// The name on the bank account the fee was sent from, as it appears in the bank statement.
const payerName = z.string().trim().min(2, "validation.payerName").max(100, "validation.payerName");

export const schoolSchema = z.string().trim().min(2, "validation.school").max(120, "validation.school");

export const referralCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{8}$/, "validation.referralCode");

// The participant's own Instagram post with the twibbon: https, instagram.com, a post or reel path. The same rule as
// the check on registration_members.twibbon_post_url, so what passes here is also saved.
export function isInstagramPostUrl(value: string): boolean {
  return /^https:\/\/(www\.)?instagram\.com\/(p|reel|reels)\/[A-Za-z0-9_-]+/.test(value);
}

// Empty while the competition has no twibbon link yet; the database requires it once a link is set.
const twibbonPostUrl = z
  .union([
    z.literal("").transform(() => undefined),
    z.string().trim().max(500, "validation.twibbonPostUrl").refine(isInstagramPostUrl, "validation.twibbonPostUrl"),
  ])
  .optional();

export const PAYMENT_PROOF_FORMATS = ["jpg", "jpeg", "png", "webp", "pdf"] as const;

export const createRegistrationSchema = z.object({
  competitionId: z.uuid(),
  paymentProofPublicId: z.string().min(1, "errors.proofRequired"),
  paymentProofFormat: z.enum(PAYMENT_PROOF_FORMATS, "errors.proofRequired"),
  teamName: z.string().trim().min(2, "validation.teamNameMin").max(60, "validation.teamNameMax"),
  school: schoolSchema,
  leaderName: fullName,
  leaderPhone: phone,
  leaderNisn: nisn,
  payerName,
  twibbonPostUrl,
});

export const joinTeamSchema = z.object({
  referralCode: referralCodeSchema,
  fullName,
  nisn,
  phone,
  twibbonPostUrl,
});

export const submitPaymentSchema = z.object({
  registrationId: z.uuid(),
  publicId: z.string().min(1),
  format: z.enum(PAYMENT_PROOF_FORMATS),
  payerName,
});

export const registrationIdSchema = z.uuid();
