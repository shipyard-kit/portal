import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import {
  AD_TIER_ALLOWED_ORIGIN,
  isAdTier,
  type AdTier,
  type AdTierContentSection,
} from "@/lib/ads-config";

export const AD_TIER_HANDOFF_TTL_SECONDS = 60;

export function signAdTierToken(
  tier: AdTier,
  expSec: number,
  secret: string,
): string {
  if (!isAdTier(tier)) {
    throw new Error(`Invalid ad tier: ${String(tier)}`);
  }
  if (!Number.isInteger(expSec) || expSec <= 0) {
    throw new Error("Expiration timestamp must be a positive integer.");
  }
  const normalizedSecret = secret.trim();
  if (!normalizedSecret) {
    throw new Error("Signing secret is required.");
  }

  const payload = `${tier}.${expSec}`;
  const sigHex = createHmac("sha256", normalizedSecret)
    .update(payload, "utf8")
    .digest("hex")
    .toLowerCase();

  return `${payload}.${sigHex}`;
}

export type VerifiedAdTierToken =
  | { ok: true; tier: AdTier; expSec: number }
  | { ok: false; error: string };

const HEX_64_RE = /^[0-9a-f]{64}$/;

export function verifyAdTierToken(
  token: string,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): VerifiedAdTierToken {
  const normalizedSecret = secret.trim();
  if (!normalizedSecret) {
    return { ok: false, error: "missing_secret" };
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, error: "malformed_token" };
  }
  const [tierRaw, expRaw, sigRaw] = parts;
  if (!isAdTier(tierRaw)) {
    return { ok: false, error: "invalid_tier" };
  }
  if (!/^\d+$/.test(expRaw)) {
    return { ok: false, error: "invalid_exp" };
  }
  const expSec = Number.parseInt(expRaw, 10);
  if (!Number.isSafeInteger(expSec) || expSec < nowSec) {
    return { ok: false, error: "expired_token" };
  }
  if (!HEX_64_RE.test(sigRaw)) {
    return { ok: false, error: "invalid_signature_format" };
  }

  const expectedHex = createHmac("sha256", normalizedSecret)
    .update(`${tierRaw}.${expSec}`, "utf8")
    .digest("hex")
    .toLowerCase();

  const actualBuf = Buffer.from(sigRaw, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (
    actualBuf.length !== expectedBuf.length ||
    !timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return { ok: false, error: "signature_mismatch" };
  }

  return { ok: true, tier: tierRaw, expSec };
}

export function buildAdTierSyncRedirectUrl(params: {
  section: AdTierContentSection;
  token: string;
  relativePath: string;
}): string {
  const { section, token, relativePath } = params;
  const query = new URLSearchParams({
    token,
    return_to: relativePath,
  });
  return `${AD_TIER_ALLOWED_ORIGIN}/${section}/_api/ad-tier/sync?${query.toString()}`;
}
