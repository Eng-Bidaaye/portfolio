import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { config } from "../config.js";

const BCRYPT_ROUNDS = config.isTest ? 4 : 12;

export const hashPassword = (pw: string) => bcrypt.hash(pw, BCRYPT_ROUNDS);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");

/** Keyed hash so a leaked DB dump cannot be used to replay session tokens. */
export const hashToken = (token: string) => crypto.createHmac("sha256", config.SESSION_SECRET).update(token).digest("hex");

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Password policy: 10+ chars with upper, lower, digit. */
export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,128}$/;
export const PASSWORD_MESSAGE = "Password must be 10–128 characters and include upper-case, lower-case and a number.";
