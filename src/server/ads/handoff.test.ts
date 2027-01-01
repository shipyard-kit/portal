// @vitest-environment node
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
  buildAdTierSyncRedirectUrl,
  signAdTierToken,
  verifyAdTierToken,
} from "./handoff";

describe("ad-tier handoff signer", () => {
  const signingKey = "test-hmac-key-" + "0".repeat(16);

  it("signs exact UTF-8 '<tier>.<expSec>' with HMAC-SHA256 lowercase hex", () => {
    const expSec = 1893456000;
    const token = signAdTierToken("paid", expSec, signingKey);
    const expectedSig = createHmac("sha256", signingKey)
      .update(`paid.${expSec}`, "utf8")
      .digest("hex")
      .toLowerCase();

    expect(token).toBe(`paid.${expSec}.${expectedSig}`);
    expect(token.split(".")[2]).toMatch(/^[0-9a-f]{64}$/);

    expect(verifyAdTierToken(token, signingKey, expSec - 10)).toEqual({
      ok: true,
      tier: "paid",
      expSec,
    });
  });

  it("rejects expired, tampered, malformed, and wrong-secret tokens", () => {
    const expSec = 1893456000;
    const token = signAdTierToken("free", expSec, signingKey);

    expect(verifyAdTierToken(token, signingKey, expSec + 1)).toEqual({
      ok: false,
      error: "expired_token",
    });
    expect(
      verifyAdTierToken(token, "other-key-" + "1".repeat(16), expSec - 5),
    ).toEqual({
      ok: false,
      error: "signature_mismatch",
    });
    expect(
      verifyAdTierToken(
        token.replace(/^free\./, "paid."),
        signingKey,
        expSec - 5,
      ),
    ).toEqual({
      ok: false,
      error: "signature_mismatch",
    });
    expect(
      verifyAdTierToken("not-a-valid-value", signingKey, expSec - 5),
    ).toEqual({
      ok: false,
      error: "malformed_token",
    });
  });

  it("builds exact xworktech.com /{blogs|ebooks}/_api/ad-tier/sync redirect URL", () => {
    const sampleToken = `paid.1893456000.${"0".repeat(64)}`;
    const url = buildAdTierSyncRedirectUrl({
      section: "blogs",
      token: sampleToken,
      relativePath: "/blogs/ai-native/post-1/?lang=zh",
    });
    const parsed = new URL(url);
    expect(parsed.origin).toBe("https://xworktech.com");
    expect(parsed.pathname).toBe("/blogs/_api/ad-tier/sync");
    expect(parsed.searchParams.get("token")).toBe(sampleToken);
    expect(parsed.searchParams.get("return_to")).toBe(
      "/blogs/ai-native/post-1/?lang=zh",
    );
  });
});
