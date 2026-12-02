import { createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { glimpsePushEnabled, isDeadToken, parseServiceAccount, serviceAccountJwt } from "./fcm-logic";

describe("fcm logic", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const sa = {
    project_id: "p",
    client_email: "x@p.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };

  it("parses only complete service accounts", () => {
    expect(parseServiceAccount(JSON.stringify(sa))).toEqual(sa);
    expect(parseServiceAccount("{}")).toBeNull();
    expect(parseServiceAccount("nope")).toBeNull();
  });

  it("signs a verifiable RS256 JWT with the FCM scope", () => {
    const [h, c, s] = serviceAccountJwt(sa, 1000).split(".");
    const claims = JSON.parse(Buffer.from(c, "base64url").toString());
    expect(claims).toMatchObject({ iss: sa.client_email, iat: 1000, exp: 4600 });
    expect(claims.scope).toContain("firebase.messaging");
    expect(createVerify("RSA-SHA256").update(`${h}.${c}`).verify(publicKey, Buffer.from(s, "base64url"))).toBe(true);
  });

  it("spots dead tokens only", () => {
    expect(isDeadToken(404, "")).toBe(true);
    expect(isDeadToken(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}')).toBe(true);
    expect(isDeadToken(400, "INVALID_ARGUMENT other")).toBe(false);
    expect(isDeadToken(500, "UNREGISTERED")).toBe(false);
  });

  it("push is on unless turned off", () => {
    expect(glimpsePushEnabled(null)).toBe(true);
    expect(glimpsePushEnabled({})).toBe(true);
    expect(glimpsePushEnabled({ glimpse_push: false })).toBe(false);
  });
});
