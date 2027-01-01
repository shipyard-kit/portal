// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { createDefaultAdsProviderConfig } from "@/lib/ads-config";

const mocks = vi.hoisted(() => ({
  getAccountSession: vi.fn(),
  userHasRole: vi.fn(),
  userHasPermission: vi.fn(),
  userHasRoleOrPermission: vi.fn(),
}));

vi.mock("@server/account/session", () => ({
  getAccountSession: mocks.getAccountSession,
  userHasRole: mocks.userHasRole,
  userHasPermission: mocks.userHasPermission,
  userHasRoleOrPermission: mocks.userHasRoleOrPermission,
}));

vi.mock("@server/account/requestHost", () => ({
  resolveForwardedHost: () => "console.svc.plus",
}));

vi.mock("@server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "https://accounts.test/api/auth",
}));

import { GET, PUT } from "./route";

describe("/api/admin/ads-config BFF route", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    mocks.getAccountSession.mockReset();
    mocks.userHasRole.mockReset();
    mocks.userHasPermission.mockReset();
    mocks.userHasRoleOrPermission.mockReset();

    mocks.getAccountSession.mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
      token: "admin-bearer-token",
    });
    mocks.userHasRoleOrPermission.mockResolvedValue(true);
    mocks.userHasRole.mockResolvedValue(true);
    mocks.userHasPermission.mockResolvedValue(false);
  });

  it("returns 401 when unauthenticated on GET and PUT", async () => {
    mocks.getAccountSession.mockResolvedValue({ user: null });

    const getRes = await GET(
      new NextRequest("https://console.svc.plus/api/admin/ads-config"),
    );
    expect(getRes.status).toBe(401);

    const putRes = await PUT(
      new NextRequest("https://console.svc.plus/api/admin/ads-config", {
        method: "PUT",
        body: JSON.stringify(createDefaultAdsProviderConfig()),
      }),
    );
    expect(putRes.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enforces RBAC on GET (admin/operator) and PUT (admin/write permission)", async () => {
    mocks.userHasRoleOrPermission.mockResolvedValue(false);
    const getRes = await GET(
      new NextRequest("https://console.svc.plus/api/admin/ads-config"),
    );
    expect(getRes.status).toBe(403);

    mocks.userHasRole.mockResolvedValue(false);
    mocks.userHasPermission.mockResolvedValue(false);
    const putRes = await PUT(
      new NextRequest("https://console.svc.plus/api/admin/ads-config", {
        method: "PUT",
        body: JSON.stringify(createDefaultAdsProviderConfig()),
      }),
    );
    expect(putRes.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies GET to accounts /api/auth/admin/ads-config with Bearer token", async () => {
    const config = createDefaultAdsProviderConfig();
    fetchMock.mockResolvedValue(Response.json(config));

    const res = await GET(
      new NextRequest("https://console.svc.plus/api/admin/ads-config"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://accounts.test/api/auth/admin/ads-config");
    expect(init.method).toBe("GET");
    expect(init.headers.get("Authorization")).toBe("Bearer admin-bearer-token");
    expect(await res.json()).toEqual(config);
  });

  it("rejects invalid JSON or invalid config payload on PUT with 400 before calling upstream", async () => {
    const badJsonRes = await PUT(
      new NextRequest("https://console.svc.plus/api/admin/ads-config", {
        method: "PUT",
        body: "{bad-json",
      }),
    );
    expect(badJsonRes.status).toBe(400);

    const invalidPayload = createDefaultAdsProviderConfig();
    invalidPayload.houseAds[0].href = "javascript:alert(1)";
    const badConfigRes = await PUT(
      new NextRequest("https://console.svc.plus/api/admin/ads-config", {
        method: "PUT",
        body: JSON.stringify(invalidPayload),
      }),
    );
    expect(badConfigRes.status).toBe(400);
    const body = await badConfigRes.json();
    expect(body.error).toBe("invalid_ads_config");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies validated PUT payload to accounts and returns updated config", async () => {
    const payload = createDefaultAdsProviderConfig();
    const updated = { ...payload, version: 2, updatedAt: "2027-01-01T00:00:00Z" };
    fetchMock.mockResolvedValue(Response.json(updated));

    const res = await PUT(
      new NextRequest("https://console.svc.plus/api/admin/ads-config", {
        method: "PUT",
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://accounts.test/api/auth/admin/ads-config");
    expect(init.method).toBe("PUT");
    expect(init.headers.get("Authorization")).toBe("Bearer admin-bearer-token");
    expect(await res.json()).toEqual(updated);
  });
});
