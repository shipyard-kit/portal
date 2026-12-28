// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getAccountSessionMock = vi.fn();

vi.mock("@server/account/session", () => ({
  getAccountSession: (...args: unknown[]) => getAccountSessionMock(...args),
}));

import {
  evaluateBooleanFlag,
  loadGFeatureConfigFromEnv,
  resolveDeclarativeFallback,
  sanitizeFlagContext,
  setFeatureFlagProviderForTesting,
} from "@server/featureFlags/provider";
import { GET } from "./route";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  setFeatureFlagProviderForTesting(null);
  vi.clearAllMocks();
});

describe("GFeature OpenFeature-compatible provider", () => {
  it("strips PII and secrets from targeting context", () => {
    expect(
      sanitizeFlagContext({
        targetingKey: "u-1",
        tenantId: "t-1",
        role: "tenant",
        edition: "cloud-web",
        email: "alice@example.com",
        sessionToken: "secret",
        authorization: "Bearer xyz",
        cookie: "xc_session=abc",
      }),
    ).toEqual({
      targetingKey: "u-1",
      tenantId: "t-1",
      role: "tenant",
      edition: "cloud-web",
    });
  });

  it("loads env config without requiring secrets when unset", () => {
    delete process.env.GFEATURE_ENDPOINT;
    delete process.env.GFEATURE_CLIENT_TOKEN;
    delete process.env.GFEATURE_ENVIRONMENT;
    const cfg = loadGFeatureConfigFromEnv(process.env);
    expect(cfg.configured).toBe(false);
    expect(cfg.mode).toBe("local_snapshot");

    const remoteCfg = loadGFeatureConfigFromEnv({
      GFEATURE_ENDPOINT: "https://gfeature.example.com",
      GFEATURE_CLIENT_TOKEN: "tok",
      GFEATURE_ENVIRONMENT: "prod",
      GFEATURE_MODE: "remote_ofrep",
      GFEATURE_WORKSPACE_ID: "wksp_test",
    });
    expect(remoteCfg.configured).toBe(true);
    expect(remoteCfg.mode).toBe("remote_ofrep");
  });

  it("evaluates true/false through pluggable provider and falls back safely on error", async () => {
    const providerFn = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    setFeatureFlagProviderForTesting({
      name: "mock-gfeature",
      mode: "local_snapshot",
      getBooleanValue: providerFn,
    });

    const on = await evaluateBooleanFlag("panel-ai-workspace-cloud-web", false, {
      targetingKey: "u-1",
      tenantId: "t-1",
      role: "tenant",
      email: "hidden@example.com",
    });
    expect(on).toEqual({
      value: true,
      provider: "mock-gfeature",
      mode: "local_snapshot",
      degraded: false,
    });
    expect(providerFn.mock.calls[0][2]).not.toHaveProperty("email");

    const off = await evaluateBooleanFlag("panel-ai-workspace-cloud-web", true, {
      targetingKey: "u-1",
    });
    expect(off.value).toBe(false);
    expect(off.degraded).toBe(false);

    setFeatureFlagProviderForTesting({
      name: "broken-gfeature",
      mode: "remote_ofrep",
      getBooleanValue: vi.fn().mockRejectedValue(new Error("503 unavailable")),
    });
    process.env.FEATURE_FLAG_OVERRIDES = JSON.stringify({
      "panel-ai-workspace-cloud-web": true,
    });
    const degraded = await evaluateBooleanFlag("panel-ai-workspace-cloud-web", false);
    expect(degraded).toEqual({
      value: true,
      provider: "declarative-fallback",
      mode: "fallback",
      degraded: true,
    });
  });

  it("supports instant rollback via declarative fallback overrides", () => {
    expect(
      resolveDeclarativeFallback("panel-ai-workspace-cloud-web", false, {
        FEATURE_FLAG_OVERRIDES: '{"panel-ai-workspace-cloud-web":true}',
      }),
    ).toBe(true);
    expect(
      resolveDeclarativeFallback("panel-ai-workspace-cloud-web", true, {
        GFEATURE_FLAG_PANEL_AI_WORKSPACE: "false",
      }),
    ).toBe(false);
  });
});

describe("GET /api/feature-flags", () => {
  it("returns private no-store response and never forwards email/token", async () => {
    const providerFn = vi.fn().mockResolvedValue(true);
    setFeatureFlagProviderForTesting({
      name: "mock-gfeature",
      mode: "local_snapshot",
      getBooleanValue: providerFn,
    });
    getAccountSessionMock.mockResolvedValue({
      user: {
        id: "user-42",
        role: "tenant",
        email: "tenant@example.com",
        tenantId: "tenant-a",
      },
      token: "raw-session-token",
    });

    const response = await GET(
      new NextRequest(
        "https://console.svc.plus/api/feature-flags?keys=panel-ai-workspace-cloud-web,unknown_flag",
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const json = await response.json();
    expect(json).toEqual({
      ok: true,
      flags: { "panel-ai-workspace-cloud-web": true },
      meta: {
        "panel-ai-workspace-cloud-web": {
          provider: "mock-gfeature",
          mode: "local_snapshot",
          degraded: false,
        },
      },
    });
    expect(providerFn.mock.calls[0][2]).toEqual({
      targetingKey: "user-42",
      tenantId: "tenant-a",
      role: "tenant",
      edition: "cloud-web",
    });
  });
});
