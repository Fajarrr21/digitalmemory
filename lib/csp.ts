/**
 * Content-Security-Policy for the whole site (also what the Android app's
 * WebView loads). Scripts: our own + a per-request nonce (Next stamps it on its
 * inline scripts) + YouTube's IFrame API. Frames/media/images may come from any
 * https host because Watch Together plays links people paste and pages show
 * Spotify/YouTube embeds and covers; the site itself can never be framed.
 */
export function buildCsp({ nonce, dev, supabaseUrl }: { nonce: string; dev: boolean; supabaseUrl: string }) {
  const supabase = new URL(supabaseUrl).host;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "https://www.youtube.com",
      "https://s.ytimg.com",
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      `https://${supabase}`,
      `wss://${supabase}`,
      "data:",
      "blob:",
      ...(dev ? ["ws:"] : []),
    ],
    "frame-src": ["https:"],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!dev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

/** A fresh nonce per request (base64 of 16 random bytes). */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}
