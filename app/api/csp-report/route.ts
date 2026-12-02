/**
 * Receives CSP violation reports (Report-Only mode) and logs a trimmed copy to
 * the server log. Public on purpose (the browser sends no session); it stores
 * nothing and echoes nothing back.
 */
export async function POST(request: Request) {
  const body = (await request.text()).slice(0, 4000);
  try {
    const r = JSON.parse(body)["csp-report"] ?? {};
    console.warn("[csp]", r["violated-directive"] ?? r["effective-directive"], r["blocked-uri"], r["document-uri"]);
  } catch {
    console.warn("[csp] unreadable report");
  }
  return new Response(null, { status: 204 });
}
