import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { bearerToken, hashDeviceToken } from "@/lib/devices/logic";

/** The phone (Bearer device token) registers or clears its FCM token. */
export async function POST(request: NextRequest) {
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { fcmToken?: unknown };
  const fcm = body.fcmToken;
  if (fcm !== null && (typeof fcm !== "string" || !/^[\w:.-]{20,4096}$/.test(fcm))) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data } = await admin
    .from("devices")
    .update({ fcm_token: fcm })
    .eq("token_hash", hashDeviceToken(token))
    .select("id");
  if (!data?.length) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true });
}
