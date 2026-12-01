import "server-only";
import nodemailer from "nodemailer";
import { getServerEnv } from "@/lib/server-env";
import type { EmailMessage } from "@/types/email";

let transport: ReturnType<typeof nodemailer.createTransport> | null | undefined;

// The same Gmail noreply account Supabase Auth uses for password resets. null: SMTP is not set, so nothing is sent.
function getTransport() {
  if (transport === undefined) {
    const env = getServerEnv();
    transport =
      env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS
        ? nodemailer.createTransport({
            host: env.SMTP_HOST,
            port: env.SMTP_PORT,
            secure: env.SMTP_PORT === 465,
            auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
          })
        : null;
  }
  return transport;
}

// One email to every address in `to`. Returns false when SMTP is not set; throws when sending fails.
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const smtp = getTransport();
  const to = [...new Set(message.to.filter(Boolean))];
  if (!smtp || to.length === 0) return false;

  const env = getServerEnv();
  await smtp.sendMail({ from: env.SMTP_FROM ?? `14th NPLC <${env.SMTP_USER}>`, to, subject: message.subject, text: message.text });
  return true;
}
