// @vitest-environment node

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const ORIGINAL_ENV = { ...process.env };
const TX_ID = "a".repeat(64);
const POLL_SECRET = "b".repeat(64);

function cookieHeader(txId = TX_ID, pollSecret = POLL_SECRET, clientId = "console") {
  return `xc_qr_tx=${encodeURIComponent(JSON.stringify({ txId, pollSecret, clientId }))}`;
}

describe("POST /api/auth/qr/tx/[txId]/redeem", () => {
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

  it("sets HttpOnly Secure SameSite=Lax session cookie on approval without leaking token in JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          token: "fresh-session-tok-123",
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
          expires_in: 3600,
          clientId: "console",
          clientOrigin: "https://console.svc.plus",
          user: { id: "u-1", email: "user@svc.plus" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/qr/tx/${TX_ID}/redeem`,
      {
        method: "POST",
        headers: {
          host: "console.svc.plus",
          origin: "https://console.svc.plus",
          cookie: cookieHeader(),
        },
      },
    );

    const response = await POST(request, {
      params: Promise.resolve({ txId: TX_ID }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.authenticated).toBe(true);
    expect(body.token).toBeUndefined();
    expect(body.access_token).toBeUndefined();

    const setCookies = response.headers.getSetCookie();
    const sessionCookie = setCookies.find((c) => c.startsWith("xc_session="));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain("fresh-session-tok-123");
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("Secure");
    expect(sessionCookie).toContain("SameSite=lax");
    expect(sessionCookie).toContain("Domain=.svc.plus");

    const clearedQrCookie = setCookies.find((c) => c.startsWith("xc_qr_tx="));
    expect(clearedQrCookie).toContain("Max-Age=0");
  });

  it("keeps xc_qr_tx cookie while transaction is pending", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: "qr_tx_not_approved", status: "pending" }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const { POST } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/qr/tx/${TX_ID}/redeem`,
      {
        method: "POST",
        headers: {
          host: "console.svc.plus",
          origin: "https://console.svc.plus",
          cookie: cookieHeader(),
        },
      },
    );

    const response = await POST(request, {
      params: Promise.resolve({ txId: TX_ID }),
    });
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: "qr_tx_not_approved",
      status: "pending",
    });
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("clears xc_qr_tx cookie on expiration or rejection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "qr_tx_expired" }), {
          status: 410,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const { POST } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/qr/tx/${TX_ID}/redeem`,
      {
        method: "POST",
        headers: {
          host: "console.svc.plus",
          origin: "https://console.svc.plus",
          cookie: cookieHeader(),
        },
      },
    );

    const response = await POST(request, {
      params: Promise.resolve({ txId: TX_ID }),
    });
    expect(response.status).toBe(410);
    const cleared = response.headers.getSetCookie().find((c) => c.startsWith("xc_qr_tx="));
    expect(cleared).toContain("Max-Age=0");
  });

  it("rejects redeem when cookie is missing or txId does not match", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("./route");
    const request = new NextRequest(
      `https://console.svc.plus/api/auth/qr/tx/${TX_ID}/redeem`,
      {
        method: "POST",
        headers: {
          host: "console.svc.plus",
          origin: "https://console.svc.plus",
          cookie: cookieHeader("c".repeat(64)),
        },
      },
    );

    const response = await POST(request, {
      params: Promise.resolve({ txId: TX_ID }),
    });
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
