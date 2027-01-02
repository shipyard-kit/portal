// @vitest-environment node

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const ORIGINAL_ENV = { ...process.env };
const HANDOFF_CODE = "d".repeat(64);

describe("GET /api/auth/portal-handoff", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    process.env = { ...ORIGINAL_ENV };
    process.env.ACCOUNT_SERVICE_URL = "https://accounts-selfhost-prod-v6.svc.plus";
    process.env.INTERNAL_SERVICE_TOKEN = "internal-test-secret";
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    process.env = ORIGINAL_ENV;
  });

  it("redeems handoff code, sets HttpOnly Secure SameSite=Lax cookie, and redirects to safe relative path", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          valid: true,
          targetOrigin: "https://console.svc.plus",
          returnPath: "/panel/billing?tab=plans",
          sessionToken: "handoff-session-token",
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
          expires_in: 3600,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/portal-handoff?code=${HANDOFF_CODE}`,
      {
        headers: { host: "console.svc.plus" },
      },
    );

    const response = await GET(request);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://console.svc.plus/panel/billing?tab=plans",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");

    const sessionCookie = response.headers
      .getSetCookie()
      .find((c) => c.startsWith("xc_session="));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain("handoff-session-token");
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("Secure");
    expect(sessionCookie).toContain("SameSite=lax");
    expect(sessionCookie).toContain("Domain=.svc.plus");

    const [upstreamUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(upstreamUrl).toBe(
      "https://accounts-selfhost-prod-v6.svc.plus/api/internal/portal/handoff/redeem",
    );
    expect(
      new Headers(init.headers).get("X-Service-Token"),
    ).toBe("internal-test-secret");
    expect(JSON.parse(String(init.body))).toEqual({
      handoffCode: HANDOFF_CODE,
      targetOrigin: "https://console.svc.plus",
    });
  });

  it.each([
    "https://evil.example/phish",
    "//evil.example/phish",
    "/\\evil.example",
    "javascript:alert(1)",
  ])("sanitizes unsafe returnPath %s to /panel", async (unsafePath) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            valid: true,
            targetOrigin: "https://console.svc.plus",
            returnPath: unsafePath,
            sessionToken: "safe-tok",
            expires_in: 3600,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const { GET } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/portal-handoff?code=${HANDOFF_CODE}`,
      { headers: { host: "console.svc.plus" } },
    );
    const response = await GET(request);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://console.svc.plus/panel");
  });

  it("rejects reused/invalid handoff codes with 401 and sets no cookie", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "invalid_handoff_code" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const { GET } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/portal-handoff?code=${HANDOFF_CODE}`,
      { headers: { host: "console.svc.plus" } },
    );
    const response = await GET(request);
    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("fails closed with 503 when INTERNAL_SERVICE_TOKEN is missing", async () => {
    delete process.env.INTERNAL_SERVICE_TOKEN;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { GET } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/portal-handoff?code=${HANDOFF_CODE}`,
      { headers: { host: "console.svc.plus" } },
    );
    const response = await GET(request);
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects targetOrigin mismatch with 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            valid: true,
            targetOrigin: "https://xworkmate-cloud.svc.plus",
            returnPath: "/app/hosts",
            sessionToken: "wrong-origin-tok",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const { GET } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/portal-handoff?code=${HANDOFF_CODE}`,
      { headers: { host: "console.svc.plus" } },
    );
    const response = await GET(request);
    expect(response.status).toBe(403);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});
