import { createSign } from "node:crypto";

/** FCM HTTP v1 — pure pieces (JWT for the OAuth exchange, error classification). */

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };

export function parseServiceAccount(raw: string): ServiceAccount | null {
  try {
    const sa = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!sa.project_id || !sa.client_email || !sa.private_key) return null;
    return { project_id: sa.project_id, client_email: sa.client_email, private_key: sa.private_key };
  } catch {
    return null;
  }
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

/** RS256 JWT asking Google for an FCM-scoped access token. */
export function serviceAccountJwt(sa: ServiceAccount, nowSec: number): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );
  const sig = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(sa.private_key);
  return `${header}.${claims}.${b64url(sig)}`;
}

/** True when FCM says this registration token is dead and should be forgotten. */
export function isDeadToken(status: number, body: string): boolean {
  if (status === 404) return true;
  return status === 400 && /UNREGISTERED|registration token is not a valid/i.test(body);
}

/** profiles.notif_prefs.glimpse_push — on unless explicitly turned off. */
export function glimpsePushEnabled(prefs: unknown): boolean {
  return !(prefs && typeof prefs === "object" && (prefs as Record<string, unknown>).glimpse_push === false);
}
