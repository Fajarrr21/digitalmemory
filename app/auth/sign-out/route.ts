import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  // Signing out also unlinks this account's widgets (RLS: own rows only).
  const { data } = await supabase.auth.getUser();
  if (data.user) await supabase.from("devices").delete().eq("user_id", data.user.id);
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
}
