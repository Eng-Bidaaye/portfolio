import nodemailer from "nodemailer";
import { config } from "../config.js";

const transport =
  config.SMTP_HOST && config.SMTP_FROM
    ? nodemailer.createTransport({
        host: config.SMTP_HOST,
        port: config.SMTP_PORT ?? 587,
        secure: (config.SMTP_PORT ?? 587) === 465,
        auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASS } : undefined,
      })
    : null;

export const mailEnabled = () => transport !== null;

/** Sends mail when SMTP is configured. Returns false (never throws) when it isn't or fails. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!transport) return false;
  try {
    await transport.sendMail({ from: config.SMTP_FROM, to, subject, text });
    return true;
  } catch (e) {
    console.error("SMTP send failed:", (e as Error).message);
    return false;
  }
}
