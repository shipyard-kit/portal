// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { verifyAdTierToken } from "@server/ads/handoff";

const mocks = vi.hoisted(() => ({
  getAccountSession: vi.fn(),
}));

vi.mock("@server/account/session", () => ({
  getAccountSession: mocks.getAccountSession,
}));

vi.mock("@server/account/requestHost", () => ({
  resolveForwardedHost: () => "console.svc.plus",
}));

vi.mock("@server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "https://accounts.test/api/auth",
}));

import { GET } from "./route";

describe("/api/auth/ad-tier-handoff route", () => {
  const fetchMock = vi.fn();
  const originalSecret = process.env.AD_TIER_SIGNING_SECRET;

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    mocks.getAccountSession.mockReset();
    process.env.AD_TIER_SIGNING_SECRET = "test-hmac-key-" + "0".repeat(16);
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.AD_TIER_SIGNING_SECRET;
    } else {
      process.env.AD_TIER_SIGNING_SECRET = originalSecret;
    }
  });

  it("rejects missing or open-redirect return_to URLs with 400", async () => {
    for (const candidate of [
      "",
      "https://evil.example/blogs/post",
      "https://evil.example/products/xworkmate",
      "http://xworktech.com/blogs/post",
      "https://xworktech.com:8443/products/xworkmate",
      "https://xworktech.com/blogs/../products/secret",
    ]) {
      const url = candidate
        ? `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(candidate)}`
        : "https://console.svc.plus/api/auth/ad-tier-handoff";
      const res = await GET(new NextRequest(url));
      expect(res.status, candidate).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 when AD_TIER_SIGNING_SECRET is unset rather than unsigned redirect", async () => {
    delete process.env.AD_TIER_SIGNING_SECRET;

    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/blogs/hello-world/")}`,
      ),
    );
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      error: "ad_tier_handoff_unconfigured",
    });
  });

  it("redirects guests with a signed 60s zero-PII guest token without calling upstream", async () => {
    mocks.getAccountSession.mockResolvedValue({ user: null });

    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/blogs/hello-world/?utm_source=x")}`,
      ),
    );
    expect(res.status).toBe(302);
    expect(fetchMock).not.toHaveBeenCalled();

    const location = res.headers.get("location");
    expect(location).toBeTruthy();
    const redirectUrl = new URL(location!);
    expect(redirectUrl.origin).toBe("https://xworktech.com");
    expect(redirectUrl.pathname).toBe("/blogs/_api/ad-tier/sync");
    expect(redirectUrl.searchParams.get("return_to")).toBe(
      "/blogs/hello-world/?utm_source=x",
    );

    const token = redirectUrl.searchParams.get("token")!;
    const verified = verifyAdTierToken(
      token,
      process.env.AD_TIER_SIGNING_SECRET!,
    );
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.tier).toBe("guest");
    }
  });

  it("fetches /api/auth/ad-tier for logged-in paid subscribers and redirects to /ebooks/_api/ad-tier/sync", async () => {
    mocks.getAccountSession.mockResolvedValue({
      user: { id: "u-paid", email: "paid@example.com", role: "user" },
      token: "paid-session-token",
    });
    fetchMock.mockResolvedValue(
      Response.json({
        authenticated: true,
        hasActivePaidSubscription: true,
        tier: "paid",
      }),
    );

    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/ebooks/kubernetes/ch-1/")}`,
      ),
    );
    expect(res.status).toBe(302);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://accounts.test/api/auth/ad-tier");
    expect(init.headers.get("Authorization")).toBe("Bearer paid-session-token");

    const location = res.headers.get("location")!;
    expect(location).not.toContain("paid@example.com");
    expect(location).not.toContain("u-paid");

    const redirectUrl = new URL(location);
    expect(redirectUrl.pathname).toBe("/ebooks/_api/ad-tier/sync");
    const verified = verifyAdTierToken(
      redirectUrl.searchParams.get("token")!,
      process.env.AD_TIER_SIGNING_SECRET!,
    );
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.tier).toBe("paid");
    }
  });

  it("fails closed to 'free' when logged-in session exists and upstream /ad-tier fails", async () => {
    mocks.getAccountSession.mockResolvedValue({
      user: { id: "u-free", role: "user" },
      token: "free-session-token",
    });
    fetchMock.mockRejectedValue(new Error("accounts offline"));

    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/blogs/post-1/")}`,
      ),
    );
    expect(res.status).toBe(302);
    const redirectUrl = new URL(res.headers.get("location")!);
    const verified = verifyAdTierToken(
      redirectUrl.searchParams.get("token")!,
      process.env.AD_TIER_SIGNING_SECRET!,
    );
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.tier).toBe("free");
    }
  });

  it("redirects guest with prompt=login to /login?redirect=/api/auth/ad-tier-handoff?return_to=...", async () => {
    mocks.getAccountSession.mockResolvedValue({ user: null });
    const docsTarget = "https://xworktech.com/docs/getting-started/?lang=zh";

    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(docsTarget)}&prompt=login`,
      ),
    );
    expect(res.status).toBe(302);
    expect(fetchMock).not.toHaveBeenCalled();

    const location = res.headers.get("location");
    expect(location).toBe(
      `/login?redirect=${encodeURIComponent(`/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(docsTarget)}`)}`,
    );
  });

  it("ignores prompt=login for already authenticated users and immediately syncs /docs/_api/ad-tier/sync", async () => {
    mocks.getAccountSession.mockResolvedValue({
      user: { id: "u-docs-paid", role: "user" },
      token: "session-token-" + "0".repeat(8),
    });
    fetchMock.mockResolvedValue(
      Response.json({
        authenticated: true,
        hasActivePaidSubscription: true,
        tier: "paid",
      }),
    );

    const docsTarget = "https://xworktech.com/docs/xworkmate/quickstart/";
    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(docsTarget)}&prompt=login`,
      ),
    );
    expect(res.status).toBe(302);
    const redirectUrl = new URL(res.headers.get("location")!);
    expect(redirectUrl.origin).toBe("https://xworktech.com");
    expect(redirectUrl.pathname).toBe("/docs/_api/ad-tier/sync");
    expect(redirectUrl.searchParams.get("return_to")).toBe(
      "/docs/xworkmate/quickstart/",
    );

    const verified = verifyAdTierToken(
      redirectUrl.searchParams.get("token")!,
      process.env.AD_TIER_SIGNING_SECRET!,
    );
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.tier).toBe("paid");
    }
  });

  it("routes homepage '/' and '/products/*' sync through /docs/_api/ad-tier/sync with full-site Path=/ cookie", async () => {
    mocks.getAccountSession.mockResolvedValue({
      user: { id: "u-home-paid", role: "user" },
      token: "session-token-" + "1".repeat(8),
    });
    fetchMock.mockResolvedValue(
      Response.json({
        authenticated: true,
        hasActivePaidSubscription: true,
        tier: "paid",
      }),
    );

    const homeTarget = "https://xworktech.com/products/xworkmate";
    const res = await GET(
      new NextRequest(
        `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(homeTarget)}`,
      ),
    );
    expect(res.status).toBe(302);
    const redirectUrl = new URL(res.headers.get("location")!);
    expect(redirectUrl.origin).toBe("https://xworktech.com");
    expect(redirectUrl.pathname).toBe("/docs/_api/ad-tier/sync");
    expect(redirectUrl.searchParams.get("return_to")).toBe(
      "/products/xworkmate",
    );
  });
});
