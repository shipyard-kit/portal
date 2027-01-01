import { describe, expect, it } from "vitest";

import {
  AD_TIER_COOKIE_NAME,
  adsCopy,
  buildAdsenseAdsTxtLine,
  buildContentAccountBridgeUrl,
  createDefaultAdsProviderConfig,
  DEFAULT_ADS_PROVIDER_CONFIG,
  getEffectiveAdProvider,
  isSafeAdUrl,
  readAdTierCookie,
  validateAdsProviderConfig,
  validateAdTierReturnTo,
} from "./ads-config";

describe("ads-config", () => {
  it("defaults to Phase 1 house ads enabled with 10% holdout and 3 verified product cards", () => {
    expect(DEFAULT_ADS_PROVIDER_CONFIG.provider).toBe("house");
    expect(DEFAULT_ADS_PROVIDER_CONFIG.killSwitch).toBe(false);
    expect(DEFAULT_ADS_PROVIDER_CONFIG.holdoutPercent).toBe(10);
    expect(DEFAULT_ADS_PROVIDER_CONFIG.houseAds.map((c) => c.id)).toEqual([
      "xworkmate-workspace",
      "xconnect-network",
      "xwork-suite",
    ]);
    expect(AD_TIER_COOKIE_NAME).toBe("xw_ad_tier");
    expect(AD_TIER_COOKIE_NAME).not.toContain("session");

    const validation = validateAdsProviderConfig(
      createDefaultAdsProviderConfig(),
    );
    expect(validation.ok).toBe(true);
  });

  it("computes effective provider respecting killSwitch", () => {
    expect(
      getEffectiveAdProvider({ provider: "ethicalads", killSwitch: true }),
    ).toBe("off");
    expect(
      getEffectiveAdProvider({ provider: "house", killSwitch: false }),
    ).toBe("house");
  });

  it("validates safe URLs and rejects javascript:, data:, http:, and protocol-relative URLs", () => {
    expect(isSafeAdUrl("https://xworktech.com/products/xworkmate")).toBe(true);
    expect(isSafeAdUrl("/marketing/xworkmate/desktop-overview.webp")).toBe(true);
    expect(isSafeAdUrl("", { allowEmpty: true })).toBe(true);
    expect(isSafeAdUrl("", { allowEmpty: false })).toBe(false);

    expect(isSafeAdUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeAdUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeAdUrl("http://xworktech.com/products/xworkmate")).toBe(false);
    expect(isSafeAdUrl("//evil.example/payload.js")).toBe(false);
    expect(isSafeAdUrl("/\\evil.example/payload.js")).toBe(false);
  });

  it("validates provider credential requirements only when killSwitch is false", () => {
    const ethicalWithoutKey = {
      ...createDefaultAdsProviderConfig(),
      provider: "ethicalads" as const,
      killSwitch: false,
      ethicalAds: { publisherId: "", adType: "image" as const, keywords: [] },
    };
    const res1 = validateAdsProviderConfig(ethicalWithoutKey);
    expect(res1.ok).toBe(false);

    const ethicalWithKillSwitch = {
      ...ethicalWithoutKey,
      killSwitch: true,
    };
    expect(validateAdsProviderConfig(ethicalWithKillSwitch).ok).toBe(true);

    const carbonMissingPlacement = {
      ...createDefaultAdsProviderConfig(),
      provider: "carbon" as const,
      killSwitch: false,
      carbonAds: { serveId: "CE7I123", placement: "" },
    };
    expect(validateAdsProviderConfig(carbonMissingPlacement).ok).toBe(false);

    const adsenseComplete = {
      ...createDefaultAdsProviderConfig(),
      provider: "adsense" as const,
      killSwitch: false,
      adsense: { clientId: "ca-pub-1234567890123456", slotId: "9988776655" },
    };
    expect(validateAdsProviderConfig(adsenseComplete).ok).toBe(true);
  });

  it("rejects out-of-bounds holdoutPercent, duplicate creative IDs, and unsafe URLs", () => {
    const bad = createDefaultAdsProviderConfig();
    bad.holdoutPercent = 101;
    bad.houseAds[0].href = "javascript:alert(1)";
    bad.houseAds[1].id = bad.houseAds[0].id;
    bad.adFreeCta.href = "http://insecure.example/sub";

    const res = validateAdsProviderConfig(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.join("\n")).toContain("holdoutPercent");
      expect(res.errors.join("\n")).toContain("houseAds[0].href");
      expect(res.errors.join("\n")).toContain("duplicated");
      expect(res.errors.join("\n")).toContain("adFreeCta.href");
    }
  });

  it("generates standard Google AdSense /ads.txt preview line", () => {
    expect(buildAdsenseAdsTxtLine("ca-pub-1234567890123456")).toBe(
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0",
    );
    expect(buildAdsenseAdsTxtLine("pub-1234567890123456")).toBe(
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0",
    );
    expect(buildAdsenseAdsTxtLine("invalid")).toBe("");
  });

  it("strictly enforces https://xworktech.com origin for return_to and routes /blogs/, /ebooks/, and all other paths via /docs/", () => {
    expect(validateAdTierReturnTo("https://xworktech.com/")).toEqual({
      ok: true,
      url: "https://xworktech.com/",
      section: "docs",
      relativePath: "/",
    });

    expect(
      validateAdTierReturnTo("https://xworktech.com/products/xworkmate?tab=cli"),
    ).toEqual({
      ok: true,
      url: "https://xworktech.com/products/xworkmate?tab=cli",
      section: "docs",
      relativePath: "/products/xworkmate?tab=cli",
    });

    const docRes = validateAdTierReturnTo(
      "https://xworktech.com/docs/getting-started/?lang=zh",
    );
    expect(docRes).toEqual({
      ok: true,
      url: "https://xworktech.com/docs/getting-started/?lang=zh",
      section: "docs",
      relativePath: "/docs/getting-started/?lang=zh",
    });

    const bareDocsRes = validateAdTierReturnTo("https://xworktech.com/docs");
    expect(bareDocsRes).toEqual({
      ok: true,
      url: "https://xworktech.com/docs/",
      section: "docs",
      relativePath: "/docs/",
    });

    const blogRes = validateAdTierReturnTo(
      "https://xworktech.com/blogs/ai-native/deepseek-guide/?ref=toc",
    );
    expect(blogRes).toEqual({
      ok: true,
      url: "https://xworktech.com/blogs/ai-native/deepseek-guide/?ref=toc",
      section: "blogs",
      relativePath: "/blogs/ai-native/deepseek-guide/?ref=toc",
    });

    const bareBlogsRes = validateAdTierReturnTo("https://xworktech.com/blogs");
    expect(bareBlogsRes).toEqual({
      ok: true,
      url: "https://xworktech.com/blogs/",
      section: "blogs",
      relativePath: "/blogs/",
    });

    const ebookRes = validateAdTierReturnTo(
      "https://xworktech.com/ebooks/cloud-native/chapter-1/",
    );
    expect(ebookRes).toEqual({
      ok: true,
      url: "https://xworktech.com/ebooks/cloud-native/chapter-1/",
      section: "ebooks",
      relativePath: "/ebooks/cloud-native/chapter-1/",
    });

    for (const badUrl of [
      "",
      null,
      "https://evil.com/",
      "https://evil.com/blogs/post",
      "https://evil.com/docs/post",
      "http://xworktech.com/blogs/post",
      "https://xworktech.com:8443/blogs/post",
      "https://user:pass@xworktech.com/blogs/post",
      "https://xworktech.com/blogs/../products/secret",
      "https://xworktech.com//evil.com/blogs/post",
      "https://xworktech.com/blogs//evil.com",
      "https://xworktech.com/blogs/\\evil",
      "javascript:alert(1)",
    ]) {
      expect(validateAdTierReturnTo(badUrl).ok, String(badUrl)).toBe(false);
    }
  });

  it("parses non-expired xw_ad_tier cookies and rejects expired or malformed values", () => {
    const validHex = "a".repeat(64);
    const futureSec = 2_000_000_000;
    const nowSec = 1_900_000_000;

    expect(
      readAdTierCookie(
        `theme=light; xw_ad_tier=paid.${futureSec}.${validHex}`,
        nowSec,
      ),
    ).toBe("paid");
    expect(
      readAdTierCookie(`xw_ad_tier=free.${futureSec}.${validHex}`, nowSec),
    ).toBe("free");
    expect(
      readAdTierCookie(`xw_ad_tier=paid.${nowSec - 10}.${validHex}`, nowSec),
    ).toBe("guest");
    expect(
      readAdTierCookie(`xw_ad_tier=admin.${futureSec}.${validHex}`, nowSec),
    ).toBe("guest");
    expect(readAdTierCookie("xw_ad_tier=paid.bad.short", nowSec)).toBe("guest");
    expect(readAdTierCookie("", nowSec)).toBe("guest");
  });

  it("wraps authenticated outbound xworktech.com links via buildContentAccountBridgeUrl", () => {
    const docsHref = "https://xworktech.com/docs/getting-started/";
    expect(buildContentAccountBridgeUrl(docsHref, false)).toBe(docsHref);
    expect(buildContentAccountBridgeUrl(docsHref, true)).toBe(
      `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(docsHref)}`,
    );

    expect(buildContentAccountBridgeUrl("https://xworktech.com/", true)).toBe(
      `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/")}`,
    );

    expect(
      buildContentAccountBridgeUrl("https://xworktech.com/products/xworkmate", true),
    ).toBe(
      `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/products/xworkmate")}`,
    );

    expect(
      buildContentAccountBridgeUrl("https://xworktech.com/blogs", true),
    ).toBe(
      `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/blogs/")}`,
    );

    expect(
      buildContentAccountBridgeUrl("https://xworktech.com/ebooks/k8s/ch1/", true),
    ).toBe(
      `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/ebooks/k8s/ch1/")}`,
    );

    // Leaves non-xworktech or relative console links untouched even when authenticated
    expect(
      buildContentAccountBridgeUrl("https://evil.example/docs/secret", true),
    ).toBe("https://evil.example/docs/secret");
    expect(buildContentAccountBridgeUrl("/panel", true)).toBe("/panel");
  });

  it("provides bilingual zh and en copy dictionaries", () => {
    expect(adsCopy("zh").tab).toBe("广告服务商");
    expect(adsCopy("en").tab).toBe("Ads");
  });
});
