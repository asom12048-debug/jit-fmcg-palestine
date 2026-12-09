import { createHmac, randomBytes } from "node:crypto";

export const resetLifetimeMinutes = 20;
export const resetTokenPattern = /^[a-f0-9]{64}$/;
// A reset token is a uniformly random 256-bit key, not a user password.
export function digestResetValue(token: string) {
  if (!resetTokenPattern.test(token)) throw new Error("Invalid reset token");
  return createHmac("sha256", Buffer.from(token, "hex")).update("hasad:password-reset:v1").digest("hex");
}
export const createResetToken = () => randomBytes(32).toString("hex");

export function validResetPassword(password: unknown, confirmation: unknown): password is string {
  return typeof password === "string" && password === confirmation && Array.from(password).length >= 12 && Buffer.byteLength(password, "utf8") <= 72 && !password.includes("\0") && password.trim().length > 0;
}

export function makeResetLink(origin: string, token: string) {
  const base = new URL(origin);
  if (base.protocol !== "https:" || base.username || base.password || base.pathname !== "/" || base.search || base.hash || !resetTokenPattern.test(token)) throw new Error("Invalid password recovery configuration");
  const link = new URL("/reset-password", base);
  link.hash = `token=${token}`;
  return link.href;
}
