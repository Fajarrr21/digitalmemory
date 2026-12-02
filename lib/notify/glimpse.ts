import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { glimpsePushEnabled, isDeadToken, parseServiceAccount, serviceAccountJwt } from "@/lib/notify/fcm-logic";

/**
 * Sekilas push: a DATA-only FCM message to the partner's linked phones. The
 * phone then fetches the photo itself via /api/widget (so no photo URL ever
 * goes through Google) and updates the widget + shows a notification.
 * Best-effort — never blocks sending; every failure is swallowed.
 */

let cached: { token: string; until: number } | null = null;

async function accessToken(): Promise<{ token: string; project: string } | null> {
  const sa = parseServiceAccount(serverEnv.firebaseServiceAccount);
  if (!sa) return null;
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.until > now + 60) return { token: cached.token, project: sa.project_id };
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: serviceAccountJwt(sa, now),
    }),
  });
  if (!res.ok) return null;
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, until: now + j.expires_in };
  return { token: j.access_token, project: sa.project_id };
}

export async function notifyGlimpse(recipientId: string): Promise<void> {
  try {
    const auth = await accessToken();
    if (!auth) return;
    const admin = createAdminClient();
    const [{ data: profile }, { data: devices }] = await Promise.all([
      admin.from("profiles").select("notif_prefs").eq("id", recipientId).maybeSingle(),
      admin.from("devices").select("id, fcm_token").eq("user_id", recipientId).not("fcm_token", "is", null),
    ]);
    if (!glimpsePushEnabled(profile?.notif_prefs)) return;
    await Promise.all(
      (devices ?? []).map(async (d) => {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${auth.project}/messages:send`, {
          method: "POST",
          headers: { Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: { token: d.fcm_token, data: { type: "glimpse" }, android: { priority: "high", ttl: "86400s" } },
          }),
        });
        if (!res.ok && isDeadToken(res.status, await res.text())) {
          await admin.from("devices").update({ fcm_token: null }).eq("id", d.id);
        }
      }),
    );
  } catch {
    // best-effort
  }
}
