import { NextResponse, type NextRequest } from "next/server";
import { getSpaceContext } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashDeviceToken, MAX_DEVICES_PER_USER, newDeviceToken } from "@/lib/devices/logic";

/**
 * Link this phone's widget: called by the signed-in page inside the Android
 * app. Mints a device token, stores only its hash, returns the token ONCE.
 * A cross-site page can't read the response (no CORS), so it can't steal one.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const ctx = await getSpaceContext();
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { label?: unknown };
  const label = typeof body.label === "string" ? body.label.slice(0, 60) : null;

  const admin = createAdminClient();
  // Keep the newest few: an old reinstall's token stops working.
  const { data: existing } = await admin
    .from("devices")
    .select("id")
    .eq("user_id", ctx.userId)
    .order("created_at", { ascending: false });
  const stale = (existing ?? []).slice(MAX_DEVICES_PER_USER - 1).map((d) => d.id);
  if (stale.length) await admin.from("devices").delete().in("id", stale);

  const token = newDeviceToken();
  const { data, error } = await admin.from("devices").insert({
    user_id: ctx.userId,
    space_id: ctx.spaceId,
    token_hash: hashDeviceToken(token),
    label,
  }).select("id").single();
  if (error || !data) return NextResponse.json({ error: "not_ready" }, { status: 503 });
  return NextResponse.json({ token, id: data.id }, { headers: { "Cache-Control": "no-store" } });
}
