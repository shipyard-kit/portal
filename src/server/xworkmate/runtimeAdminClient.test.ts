import { describe, expect, it, vi } from "vitest";
import { probeXWorkmateRuntime, resolveRuntimeBaseUrl } from "./runtimeAdminClient";

describe("resolveRuntimeBaseUrl", () => {
  it("fails closed on untrusted or malformed URLs", () => {
    expect(resolveRuntimeBaseUrl({})).toBe("https://xworkmate-remote-desktop.svc.plus");
    expect(
      resolveRuntimeBaseUrl({ XWORKMATE_REMOTE_DESKTOP_URL: "https://evil.example.com" }),
    ).toBe("https://xworkmate-remote-desktop.svc.plus");
    expect(
      resolveRuntimeBaseUrl({
        XWORKMATE_REMOTE_DESKTOP_URL: "https://user:pass@xworkmate-remote-desktop.svc.plus",
      }),
    ).toBe("https://xworkmate-remote-desktop.svc.plus");
    expect(
      resolveRuntimeBaseUrl({ XWORKMATE_REMOTE_DESKTOP_URL: "http://127.0.0.1:8080/foo" }),
    ).toBe("http://127.0.0.1:8080");
  });
});

describe("probeXWorkmateRuntime", () => {
  it("captures probe health, auth enforcement, FluxGate headers, and unconfigured gateway status", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/healthz")) {
        return new Response("ok", {
          status: 200,
          headers: { "X-Fluxgate-Upstream": "xworkmate_web" },
        });
      }
      if (url.endsWith("/api/ping")) {
        return new Response("unauthorized", { status: 401 });
      }
      if (url.endsWith("/api/v1/auth/status")) {
        return new Response(JSON.stringify({ accounts_enabled: true }), { status: 200 });
      }
      if (url.endsWith("/api/v1/openapi.json")) {
        return new Response("{}", { status: 200 });
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;

    const snap = await probeXWorkmateRuntime({
      env: {},
      fetchImpl: fetchMock,
    });

    expect(snap.ok).toBe(true);
    expect(snap.compliance.allEdgeProbesHealthy).toBe(true);
    expect(snap.compliance.desktopTokenLeakFree).toBe(true);
    expect(snap.probes.find((p) => p.id === "fluxgate-health")?.fluxgateUpstream).toBe(
      "xworkmate_web",
    );
    expect(snap.probes.find((p) => p.id === "bridge-ping")?.authEnforced).toBe(true);
    expect(snap.gateway).toEqual({
      configured: false,
      healthy: false,
      statusCode: null,
      baseUrlHost: null,
      error: "gateway_not_configured",
    });
  });

  it("flags xrd_token disclosure and probes configured litellm-rs without exposing masterKey", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith("/api/v1/auth/status")) {
        return new Response(JSON.stringify({ xrd_token: "leaked" }), { status: 200 });
      }
      if (url.endsWith("/_internal/ai-gateway/health")) {
        return new Response(JSON.stringify({ status: "healthy" }), { status: 200 });
      }
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;

    const snap = await probeXWorkmateRuntime({
      env: {
        LITELLM_RS_BASE_URL: "https://xworkmate-remote-desktop.svc.plus/_internal/ai-gateway",
        LITELLM_RS_MASTER_KEY: "super-secret-master-key",
      },
      fetchImpl: fetchMock,
    });

    expect(snap.compliance.desktopTokenLeakFree).toBe(false);
    expect(snap.gateway).toEqual({
      configured: true,
      healthy: true,
      statusCode: 200,
      baseUrlHost: "xworkmate-remote-desktop.svc.plus/_internal/ai-gateway",
      error: null,
    });
    expect(JSON.stringify(snap)).not.toContain("super-secret-master-key");
  });
});
