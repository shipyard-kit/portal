// @vitest-environment node

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const ORIGINAL_ENV = { ...process.env };
const TX_ID = "a".repeat(64);
const POLL_SECRET = "b".repeat(64);

describe("POST /api/auth/qr/tx", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    process.env = { ...ORIGINAL_ENV };
    process.env.ACCOUNT_SERVICE_URL = "https://accounts-selfhost-prod-v6.svc.plus";
  });

  afterAll(() => {
    vi.unstubAllGlobals();
    process.env = ORIGINAL_ENV;
  });

  it("creates a QR transaction, hides pollSecret from JSON, and stores it in HttpOnly cookie", async () => {
    const expiresAt = new Date(Date.now() + 90_000).toISOString();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          txId: TX_ID,
          qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID}`,
          confirmCode: "482913",
          pollSecret: POLL_SECRET,
          expiresAt,
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("./route");
    const request = new NextRequest("https://console.svc.plus/api/auth/qr/tx", {
      method: "POST",
      headers: {
        host: "console.svc.plus",
        origin: "https://console.svc.plus",
        "user-agent": "Vitest Browser",
      },
    });

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toEqual({
      txId: TX_ID,
      qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID}`,
      confirmCode: "482913",
      expiresAt,
    });
    expect(body.pollSecret).toBeUndefined();

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("xc_qr_tx=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain("SameSite=lax");
    expect(setCookie).toContain("Path=/api/auth/qr");

    const [upstreamUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(upstreamUrl).toBe(
      "https://accounts-selfhost-prod-v6.svc.plus/api/auth/qr/tx",
    );
    expect(JSON.parse(String(init.body))).toEqual({
      clientId: "console",
      clientOrigin: "https://console.svc.plus",
      deviceSummary: "Vitest Browser",
    });
  });

  it("maps xworkmate.svc.plus to the portal client", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          txId: TX_ID,
          qrUrl: `https://accounts.svc.plus/app/qr-auth?tx=${TX_ID}`,
          confirmCode: "112233",
          pollSecret: POLL_SECRET,
          expiresAt: new Date(Date.now() + 90_000).toISOString(),
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("./route");
    const request = new NextRequest(
      "https://xworkmate.svc.plus/api/auth/qr/tx",
      {
        method: "POST",
        headers: {
          host: "xworkmate.svc.plus",
          origin: "https://xworkmate.svc.plus",
        },
      },
    );

    const response = await POST(request);
    expect(response.status).toBe(201);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({
      clientId: "portal",
      clientOrigin: "https://xworkmate.svc.plus",
    });
  });

  it("rejects mismatched Origin headers with 403", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("./route");
    const request = new NextRequest("https://console.svc.plus/api/auth/qr/tx", {
      method: "POST",
      headers: {
        host: "console.svc.plus",
        origin: "https://evil.example",
      },
    });

    const response = await POST(request);
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
