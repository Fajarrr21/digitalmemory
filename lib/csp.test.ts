import { describe, expect, it } from "vitest";
import { buildCsp, makeNonce } from "./csp";

const supabaseUrl = "https://abc.supabase.co";

describe("buildCsp", () => {
  const prod = buildCsp({ nonce: "N0nce==", dev: false, supabaseUrl });
  const dir = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

  it("scripts: self + nonce + YouTube only, never unsafe-inline/eval in prod", () => {
    const s = dir(prod, "script-src");
    expect(s).toContain("'nonce-N0nce=='");
    expect(s).toContain("https://www.youtube.com");
    expect(s).not.toContain("unsafe-inline");
    expect(s).not.toContain("unsafe-eval");
  });
  it("locks the dangerous doors", () => {
    expect(dir(prod, "object-src")).toBe("object-src 'none'");
    expect(dir(prod, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(dir(prod, "base-uri")).toBe("base-uri 'self'");
    expect(dir(prod, "form-action")).toBe("form-action 'self'");
    expect(prod).toContain("upgrade-insecure-requests");
  });
  it("lets Supabase REST + Realtime through, nothing else to connect to", () => {
    const c = dir(prod, "connect-src");
    expect(c).toContain("https://abc.supabase.co");
    expect(c).toContain("wss://abc.supabase.co");
    expect(c).not.toContain("https:;");
    expect(c.split(" ")).not.toContain("https:");
  });
  it("dev allows eval + HMR socket only in dev", () => {
    const dev = buildCsp({ nonce: "x", dev: true, supabaseUrl });
    expect(dir(dev, "script-src")).toContain("'unsafe-eval'");
    expect(dir(dev, "connect-src")).toContain("ws:");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });
});

describe("makeNonce", () => {
  it("is fresh and matches Next's nonce pattern", () => {
    const a = makeNonce();
    expect(a).not.toBe(makeNonce());
    expect(`'nonce-${a}'`).toMatch(/^'nonce-([A-Za-z0-9+/_-]+={0,2})'$/);
  });
});
