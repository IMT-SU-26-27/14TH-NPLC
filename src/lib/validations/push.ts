import { z } from "zod";

// The server sends a request to this address, so only the push services of Chrome/Edge/Android, Firefox, Safari and
// Windows are accepted. Anything else could point our server at another host.
const PUSH_HOST = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)+(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;

// PushSubscription.toJSON() from the browser, plus the language the notifications should be written in.
export const pushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/, hostname: PUSH_HOST }).max(1000),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
  locale: z.enum(["id", "en"]),
  userAgent: z.string().max(400).optional(),
});

export const pushEndpointSchema = z.url().startsWith("https://").max(1000);
