import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Public routes reachable without a session. `/api/cron` is not really public
 * — it guards itself with CRON_SECRET — but it must never be bounced to the
 * sign-in page, since the scheduler has no session to offer.
 */
const PUBLIC_PREFIXES = ["/welcome", "/sign-in", "/auth", "/api/cron", "/api/csp-report", "/api/widget", "/vendor", "/_next", "/favicon"];

function isPublic(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(p));
}

/**
 * Refreshes the Supabase auth session on every request and guards protected
 * routes. Must return the `response` object it creates so refreshed auth
 * cookies are propagated. See @supabase/ssr docs.
 */
export async function updateSession(request: NextRequest, forwardHeaders: Record<string, string> = {}) {
  // Pass extra request headers (CSP nonce) on to the app — rebuilt after a
  // cookie refresh too, so the refreshed session and the nonce both arrive.
  const next = () => {
    const headers = new Headers(request.headers);
    for (const [k, v] of Object.entries(forwardHeaders)) headers.set(k, v);
    return NextResponse.next({ request: { headers } });
  };
  let response = next();

  const supabase = createServerClient<Database>(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = next();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: do not run any code between creating the client and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // A visitor at the front door gets the welcome page, not a login form.
  if (!user && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/welcome";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Signed-in users shouldn't sit on the sign-in page.
  if (user && pathname === "/sign-in") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
