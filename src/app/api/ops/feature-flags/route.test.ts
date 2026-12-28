// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const getAccountSessionMock = vi.fn();

vi.mock("@server/account/session", () => ({
  getAccountSession: (...args: unknown[]) => getAccountSessionMock(...args),
}));

import {
  getBackendReadinessList,
  getHooksTelemetry,
  registerFeatureFlagHook,
  resetFeatureFlagStateForTesting,
  resolveFeatureFlagBackend,
  setFeatureFlagProviderForTesting,
} from "@server/featureFlags/provider";
import { GET, POST } from "./route";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  resetFeatureFlagStateForTesting();
  vi.clearAllMocks();
});

describe("/api/ops/feature-flags BFF", () => {
  it("rejects unauthenticated requests with 401 and private no-store", async () => {
    getAccountSessionMock.mockResolvedValue({ user: null, token: null });
    const res = await GET(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags"),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects regular tenant users with 403 on GET and POST", async () => {
    getAccountSessionMock.mockResolvedValue({
      user: {
        id: "u1",
        role: "user",
        email: "tenant@svc.plus",
        groups: [],
        permissions: [],
      },
      token: "tok",
    });

    const getRes = await GET(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags"),
    );
    expect(getRes.status).toBe(403);
    expect(getRes.headers.get("Cache-Control")).toBe("private, no-store");

    const postRes = await POST(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_override",
          key: "panel-ai-workspace-cloud-web",
          value: true,
        }),
      }),
    );
    expect(postRes.status).toBe(403);
  });

  it("supports admin set_override -> rollback -> sync and rejects PII in reason", async () => {
    const hookEvents: Array<{ outcome: string; flagKey: string }> = [];
    registerFeatureFlagHook({
      name: "test-hook",
      after: (e) => hookEvents.push({ outcome: e.outcome, flagKey: e.flagKey }),
      error: (e) => hookEvents.push({ outcome: e.outcome, flagKey: e.flagKey }),
    });
    getAccountSessionMock.mockResolvedValue({
      user: {
        id: "admin-1",
        role: "admin",
        email: "admin@svc.plus",
        groups: ["admin"],
        permissions: ["*"],
      },
      token: "tok",
    });

    const piiRes = await POST(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_override",
          key: "panel-ai-workspace-cloud-web",
          value: true,
          reason: "requested by bob@example.com",
        }),
      }),
    );
    expect(piiRes.status).toBe(400);
    expect((await piiRes.json()).error).toBe("reason_contains_sensitive_data");

    const setRes = await POST(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_override",
          key: "panel-ai-workspace-cloud-web",
          value: true,
          reason: "canary rollout stage 1",
        }),
      }),
    );
    expect(setRes.status).toBe(200);
    expect(setRes.headers.get("Cache-Control")).toBe("private, no-store");
    const setJson = await setRes.json();
    const flagAfterSet = setJson.flags.find(
      (f: { key: string }) => f.key === "panel-ai-workspace-cloud-web",
    );
    expect(flagAfterSet.effectiveValue).toBe(true);
    expect(flagAfterSet.source).toBe("override");

    const rollbackRes = await POST(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rollback",
          key: "panel-ai-workspace-cloud-web",
        }),
      }),
    );
    expect(rollbackRes.status).toBe(200);
    const rollbackJson = await rollbackRes.json();
    expect(rollbackJson.cleared).toEqual(["panel-ai-workspace-cloud-web"]);
    const flagAfterRollback = rollbackJson.flags.find(
      (f: { key: string }) => f.key === "panel-ai-workspace-cloud-web",
    );
    expect(flagAfterRollback.effectiveValue).toBe(false);
    expect(flagAfterRollback.source).toBe("fallback");

    const syncRes = await POST(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      }),
    );
    expect(syncRes.status).toBe(200);
    expect((await syncRes.json()).sync.flagsCount).toBe(2);
    expect(hookEvents.length).toBeGreaterThan(0);
    expect(getHooksTelemetry().totalEvaluations).toBeGreaterThan(0);
  });

  it("auto-detects all 4 multi-backends and emits error hook on failure", async () => {
    expect(resolveFeatureFlagBackend({})).toBe("fallback");
    expect(
      resolveFeatureFlagBackend({ FLAGD_HOST: "127.0.0.1" }),
    ).toBe("flagd");
    expect(
      resolveFeatureFlagBackend({ OFREP_ENDPOINT: "https://ofrep.svc.plus" }),
    ).toBe("ofrep");
    expect(
      resolveFeatureFlagBackend({
        FLAGSHIP_ENDPOINT: "https://flagship.svc.plus",
      }),
    ).toBe("cloudflare-flagship");
    expect(
      resolveFeatureFlagBackend({
        GFEATURE_ENDPOINT: "https://cn6-openway.guance.com",
      }),
    ).toBe("guance-gfeature");
    expect(
      resolveFeatureFlagBackend({
        GFEATURE_ENDPOINT: "https://cn6-openway.guance.com",
        FEATURE_FLAG_BACKEND: "flagd",
      }),
    ).toBe("flagd");

    const list = getBackendReadinessList({
      FEATURE_FLAG_BACKEND: "ofrep",
      OFREP_ENDPOINT: "https://ofrep.svc.plus",
    });
    expect(list.find((b) => b.backend === "ofrep")).toMatchObject({
      active: true,
      configured: true,
      endpointHost: "ofrep.svc.plus",
    });

    setFeatureFlagProviderForTesting({
      name: "failing-backend",
      mode: "remote_ofrep",
      getBooleanValue: vi.fn().mockRejectedValue(new Error("boom")),
    });
    getAccountSessionMock.mockResolvedValue({
      user: {
        id: "admin-1",
        role: "admin",
        groups: ["admin"],
        permissions: ["*"],
      },
      token: "tok",
    });
    const res = await GET(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags"),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.hooksTelemetry.errorCount).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(json)).not.toContain("GFEATURE_CLIENT_TOKEN");
  });

  it("evaluates guance-gfeature directly via GuanceAdapter fetch with zero vendor SDK import and zero errorCount", async () => {
    const secretToken = "gf_test_token_must_not_leak";
    process.env.GFEATURE_ENDPOINT = "https://cn6-openway.guance.com";
    process.env.GFEATURE_CLIENT_TOKEN = secretToken;
    process.env.GFEATURE_ENVIRONMENT = "prod";
    process.env.FLAG_UPSTREAM_TIMEOUT_MS = "800";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("panel-ai-workspace-cloud-web")) {
          return new Response(
            JSON.stringify({
              key: "panel-ai-workspace-cloud-web",
              value: true,
              variant: "treatment",
              reason: "TARGETING_MATCH",
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            key: "xworkmate-web-canary-cohort",
            value: "canary",
            variant: "canary",
            reason: "SPLIT",
          }),
          { status: 200 },
        );
      });

    getAccountSessionMock.mockResolvedValue({
      user: {
        id: "admin-1",
        role: "admin",
        email: "admin@svc.plus",
        groups: ["admin"],
        permissions: ["*"],
      },
      token: "tok",
    });

    const res = await GET(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags"),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.activeBackend).toBe("guance-gfeature");
    expect(json.hooksTelemetry.errorCount).toBe(0);
    expect(json.hooksTelemetry.totalEvaluations).toBe(2);

    const workspaceFlag = json.flags.find(
      (f: { key: string }) => f.key === "panel-ai-workspace-cloud-web",
    );
    expect(workspaceFlag).toMatchObject({
      effectiveValue: true,
      source: "remote",
    });
    const canaryFlag = json.flags.find(
      (f: { key: string }) => f.key === "xworkmate-web-canary-cohort",
    );
    expect(canaryFlag).toMatchObject({
      effectiveValue: "canary",
      source: "remote",
    });

    const recent = json.hooksTelemetry.recent as Array<{
      flagKey: string;
      variant: string;
      reason: string;
      outcome: string;
    }>;
    expect(
      recent.find((e) => e.flagKey === "panel-ai-workspace-cloud-web"),
    ).toMatchObject({
      variant: "treatment",
      reason: "TARGETING_MATCH",
      outcome: "ok",
    });
    expect(
      recent.find((e) => e.flagKey === "xworkmate-web-canary-cohort"),
    ).toMatchObject({
      variant: "canary",
      reason: "SPLIT",
      outcome: "ok",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const [firstUrl, firstInit] = fetchSpy.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(firstUrl).toBe(
      "https://cn6-openway.guance.com/v1/gfeature/ofrep/v1/evaluate/flags/panel-ai-workspace-cloud-web?environment=prod&to_headless=true",
    );
    expect(firstInit.headers).toMatchObject({
      "x-token": secretToken,
      "x-gfeature-sdk": "node",
    });
    expect(JSON.stringify(json)).not.toContain(secretToken);

    // Real HTTP 500 error triggers fail-safe fallback and increments errorCount.
    fetchSpy.mockResolvedValue(new Response("upstream error", { status: 500 }));
    const errRes = await GET(
      new NextRequest("https://console.svc.plus/api/ops/feature-flags"),
    );
    expect(errRes.status).toBe(200);
    const errJson = await errRes.json();
    expect(errJson.hooksTelemetry.errorCount).toBe(2);
    expect(JSON.stringify(errJson)).not.toContain(secretToken);
    fetchSpy.mockRestore();
  });
});
