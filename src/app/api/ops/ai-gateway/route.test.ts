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

describe("/api/ops/ai-gateway route", () => {
  it("rejects unauthenticated requests with 401 and private no-store", async () => {
    getAccountSessionMock.mockResolvedValue({ user: null, token: null });
    const res = await GET(new NextRequest("https://console.svc.plus/api/ops/ai-gateway"));
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects regular users with 403", async () => {
    getAccountSessionMock.mockResolvedValue({
      user: { id: "u1", role: "user", email: "user@svc.plus", groups: [], permissions: [] },
      token: "tok",
    });
    const res = await GET(new NextRequest("https://console.svc.plus/api/ops/ai-gateway"));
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

    const getRes = await GET(new NextRequest("https://console.svc.plus/api/ops/ai-gateway"));
    expect(getRes.status).toBe(503);
    expect(getRes.headers.get("Cache-Control")).toBe("private, no-store");

    const postRes = await POST(
      new NextRequest("https://console.svc.plus/api/ops/ai-gateway", {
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

  it("rejects Claude, Anthropic, and Bedrock models server-side even for admin", async () => {
    process.env.LITELLM_RS_BASE_URL = "http://127.0.0.1:4000";
    process.env.LITELLM_RS_MASTER_KEY = "sk-master-test";

    getAccountSessionMock.mockResolvedValue({
      user: { id: "a1", role: "admin", email: "admin@svc.plus", groups: ["admin"], permissions: ["*"] },
      token: "tok",
    });

    for (const model of ["claude-sonnet-4-5", "anthropic/claude-3-5", "aws-bedrock-claude"]) {
      const res = await POST(
        new NextRequest("https://console.svc.plus/api/ops/ai-gateway", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "generate_key",
            tenant_id: "tenant-x",
            models: [model],
          }),
        }),
      );
      expect(res.status).toBe(400);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
      const json = (await res.json()) as { error?: string };
      expect(json.error).toBe("claude_models_forbidden");
    }
  });

  it("returns filtered live /v1/models in overview without forbidden Claude/Anthropic/Bedrock models", async () => {
    process.env.LITELLM_RS_BASE_URL = "http://127.0.0.1:4000";
    process.env.LITELLM_RS_MASTER_KEY = "sk-master-test";

    getAccountSessionMock.mockResolvedValue({
      user: { id: "op1", role: "operator", email: "op@svc.plus", groups: [], permissions: [] },
      token: "tok",
    });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/health")) {
        return new Response(
          JSON.stringify({ status: "healthy", service: "litellm-rs", version: "0.1.0", upstreams: 1 }),
          { status: 200 },
        );
      }
      if (url.includes("/v1/models")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "gemini-3.5-flash" },
              { id: "claude-sonnet-4-5" },
              { id: "anthropic/claude-opus" },
              { id: "aws-bedrock-claude" },
              { id: "deepseek-chat" },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("/spend/logs")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          user_id: "demo-shared",
          tenant_id: "demo-shared",
          user_info: { spend: 0, daily_spend: 0, max_budget: 20 },
          keys: [],
        }),
        { status: 200 },
      );
    });

    try {
      const res = await GET(new NextRequest("https://console.svc.plus/api/ops/ai-gateway"));
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("private, no-store");
      const json = (await res.json()) as { models?: string[]; noClaudePolicy?: boolean };
      expect(json.noClaudePolicy).toBe(true);
      expect(json.models).toEqual(["deepseek-chat", "gemini-3.5-flash"]);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
