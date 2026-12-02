import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { buildCsp, makeNonce } from "@/lib/csp";
import { publicEnv } from "@/lib/env";

// Next.js 16 "proxy" convention (formerly "middleware"). Runs on the edge of
// every matched request to refresh the Supabase session and guard routes.
// It also sets the Content-Security-Policy with a fresh nonce per request.
// CSP_ENFORCE=1 enforces it; otherwise it's Report-Only (violations are POSTed
// to /api/csp-report and show up in the Vercel logs) so nothing can break.
export async function proxy(request: NextRequest) {
  const nonce = makeNonce();
  const csp = buildCsp({ nonce, dev: process.env.NODE_ENV !== "production", supabaseUrl: publicEnv.supabaseUrl });
  const enforce = process.env.CSP_ENFORCE === "1";
  const header = enforce ? "content-security-policy" : "content-security-policy-report-only";

  // Next reads the nonce from this request header and stamps its own scripts.
  const response = await updateSession(request, { [header]: csp, "x-nonce": nonce });
  response.headers.set(header, enforce ? csp : `${csp}; report-uri /api/csp-report`);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
