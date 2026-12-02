import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { bearerToken, hashDeviceToken, tooSoon } from "@/lib/devices/logic";
import { getFlameData } from "@/lib/flame";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * The home-screen widget's one read (Bearer device token, no cookie). Returns
 * the bare minimum: the newest photo FROM the partner (short-lived signed URL),
 * caption, partner name, time, streak, and this device's privacy mode.
 */
export async function GET(request: NextRequest) {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });

  const admin = createAdminClient();
  const { data: device } = await admin
    .from("devices")
    .select("id, user_id, space_id, private_mode, last_seen_at")
    .eq("token_hash", hashDeviceToken(token))
    .maybeSingle();
  if (!device) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });

  const now = new Date();
  if (tooSoon(device.last_seen_at, now)) {
    return NextResponse.json({ error: "slow_down" }, { status: 429, headers: { ...NO_STORE, "Retry-After": "5" } });
  }
  await admin.from("devices").update({ last_seen_at: now.toISOString() }).eq("id", device.id);

  const [{ data: me }, { data: partnerRow }] = await Promise.all([
    admin.from("profiles").select("timezone").eq("id", device.user_id).maybeSingle(),
    admin
      .from("space_members")
      .select("user_id")
      .eq("space_id", device.space_id)
      .neq("user_id", device.user_id)
      .limit(1)
      .maybeSingle(),
  ]);
  const partnerId = partnerRow?.user_id ?? null;

  const [{ data: partner }, { data: glimpse }, flame] = await Promise.all([
    partnerId
      ? admin.from("profiles").select("nickname, display_name").eq("id", partnerId).maybeSingle()
      : Promise.resolve({ data: null }),
    partnerId
      ? admin
          .from("glimpses")
          .select("photo_path, caption, created_at, seen_at")
          .eq("space_id", device.space_id)
          .eq("sender_id", partnerId)
          .eq("recipient_id", device.user_id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    getFlameData(device.space_id, device.user_id, partnerId, me?.timezone ?? "Asia/Jakarta", admin),
  ]);

  let photo: string | null = null;
  if (glimpse) {
    const { data } = await admin.storage.from("media").createSignedUrl(glimpse.photo_path, 600);
    photo = data?.signedUrl ?? null;
  }

  return NextResponse.json(
    {
      partnerName: partner?.nickname || partner?.display_name || "Dia",
      streak: flame.state.streak,
      privateMode: device.private_mode,
      glimpse: glimpse
        ? { photoUrl: photo, caption: glimpse.caption, createdAt: glimpse.created_at, seen: !!glimpse.seen_at }
        : null,
    },
    { headers: NO_STORE },
  );
}
