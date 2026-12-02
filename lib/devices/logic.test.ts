import { describe, expect, it } from "vitest";
import { bearerToken, hashDeviceToken, newDeviceToken, tooSoon } from "./logic";

describe("device tokens", () => {
  it("mints fresh 43-char base64url tokens that pass the bearer parser", () => {
    const a = newDeviceToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(newDeviceToken());
    expect(bearerToken(`Bearer ${a}`)).toBe(a);
  });

  it("rejects anything else", () => {
    expect(bearerToken(null)).toBeNull();
    expect(bearerToken("Bearer short")).toBeNull();
    expect(bearerToken(`bearer ${newDeviceToken()}`)).toBeNull();
    expect(bearerToken(`Bearer ${newDeviceToken()} x`)).toBeNull();
  });

  it("hashes to 64 hex, stable", () => {
    expect(hashDeviceToken("x")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDeviceToken("x")).toBe(hashDeviceToken("x"));
  });

  it("rate-limits only very fast repeats", () => {
    const now = new Date("2026-12-03T10:00:10Z");
    expect(tooSoon(null, now)).toBe(false);
    expect(tooSoon("2026-12-03T10:00:08Z", now)).toBe(true);
    expect(tooSoon("2026-12-03T10:00:00Z", now)).toBe(false);
  });
});
