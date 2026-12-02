import { createHash, randomBytes } from "node:crypto";

/** Device tokens for the home-screen widget. Only the hash is ever stored. */

export const MAX_DEVICES_PER_USER = 3;
/** The widget may not ask more often than this (WorkManager is ~30 min anyway). */
export const WIDGET_MIN_GAP_MS = 5_000;

/** 32 random bytes, base64url — 256 bits, unguessable. */
export function newDeviceToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashDeviceToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** The token from `Authorization: Bearer …`, or null when missing/malformed. */
export function bearerToken(header: string | null): string | null {
  const m = header?.match(/^Bearer ([A-Za-z0-9_-]{43})$/);
  return m ? m[1] : null;
}

/** True when this device asked too recently. */
export function tooSoon(lastSeenAt: string | null, now: Date): boolean {
  if (!lastSeenAt) return false;
  const gap = now.getTime() - new Date(lastSeenAt).getTime();
  return gap >= 0 && gap < WIDGET_MIN_GAP_MS;
}
