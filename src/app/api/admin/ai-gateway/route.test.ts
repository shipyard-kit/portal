import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const getAccountSessionMock = vi.fn();

vi.mock("@server/account/session", () => ({
  getAccountSession: (...args: unknown[]) => getAccountSessionMock(...args),
}));

import { GET, POST } from "./route";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  vi.clearAllMocks();
});

describe("/api/admin/ai-gateway route", () => {
  it("rejects unauthenticated requests with 401 and private no-store", async () => {
    getAccountSessionMock.mockResolvedValue({ user: null, token: null });
    const res = await GET(new NextRequest("https://console.svc.plus/api/admin/ai-gateway"));
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects regular users with 403", async () => {
    getAccountSessionMock.mockResolvedValue({
      user: { id: "u1", role: "user", email: "user@svc.plus", groups: [], permissions: [] },
      token: "tok",
    });
    const res = await GET(new NextRequest("https://console.svc.plus/api/admin/ai-gateway"));
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns 503 when gateway env is unconfigured and denies operators on POST key generation", async () => {
    delete process.env.LITELLM_RS_BASE_URL;
    delete process.env.XWORKMATE_LLM_GATEWAY_URL;
    delete process.env.LITELLM_RS_MASTER_KEY;

    getAccountSessionMock.mockResolvedValue({
      user: { id: "op1", role: "operator", email: "op@svc.plus", groups: [], permissions: [] },
      token: "tok",
    });

    const getRes = await GET(new NextRequest("https://console.svc.plus/api/admin/ai-gateway"));
    expect(getRes.status).toBe(503);
    expect(getRes.headers.get("Cache-Control")).toBe("private, no-store");

    const postRes = await POST(
      new NextRequest("https://console.svc.plus/api/admin/ai-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_key",
          tenant_id: "t1",
          models: ["gemini-3.5-flash-lite"],
        }),
      }),
    );
    expect(postRes.status).toBe(403);
  });

  it("rejects Claude models server-side even for admin", async () => {
    process.env.LITELLM_RS_BASE_URL = "http://127.0.0.1:4000";
    process.env.LITELLM_RS_MASTER_KEY = "sk-master-test";

    getAccountSessionMock.mockResolvedValue({
      user: { id: "a1", role: "admin", email: "admin@svc.plus", groups: ["admin"], permissions: ["*"] },
      token: "tok",
    });

    const res = await POST(
      new NextRequest("https://console.svc.plus/api/admin/ai-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_key",
          tenant_id: "tenant-x",
          models: ["claude-sonnet-4-5"],
        }),
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe("claude_models_forbidden");
  });
});
