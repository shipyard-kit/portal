// @vitest-environment node

import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AccountSessionUser } from "@server/account/session";

import { CloudflareFlagshipAdapter } from "./adapters/cloudflare";
import {
  GuanceAdapter,
  buildGuanceBulkUrl,
  buildGuanceHealthUrl,
  buildGuanceSingleUrl,
} from "./adapters/guance";
import { SelfHostedAdapter, computeBucket } from "./adapters/self-hosted";
import {
  ANON_COOKIE_NAME,
  resetOfrepRateLimitForTesting,
} from "./context";
import {
  handleOfrepBulkEvaluate,
  handleOfrepSingleEvaluate,
} from "./handlers";
import { createOfrepRouter } from "./router";
import {
  loadOfrepSchemaBundle,
  parseAndValidateOfrepBundle,
  resetOfrepSchemaCacheForTesting,
} from "./schema";
import {
  getOfrepTelemetrySnapshot,
  resetOfrepTelemetryForTesting,
} from "./telemetry";
import type { FlagBackendAdapter, TrustedEvaluationContext } from "./types";
import { middleware } from "../../middleware";

const SCHEMA_DIR = path.join(
  process.cwd(),
  "src",
  "config",
  "feature-flags",
);

function readCanonicalYamls() {
  return {
    schemaYaml: fs.readFileSync(path.join(SCHEMA_DIR, "flags.schema.yaml"), "utf8"),
    rulesYaml: fs.readFileSync(path.join(SCHEMA_DIR, "flags.rules.yaml"), "utf8"),
  };
}

function makeRequest(
  url: string,
  body?: unknown,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body:
      body === undefined
        ? "{}"
        : typeof body === "string"
          ? body
          : JSON.stringify(body),
  });
}

const TENANT_USER: AccountSessionUser = {
  id: "user-tenant-1",
  uuid: "user-tenant-1",
  proxyUuid: "",
  email: "secret-tenant@example.com",
  role: "user",
  groups: [],
  permissions: [],
  tenantId: "tenant-acme",
};

const ADMIN_USER: AccountSessionUser = {
  id: "user-admin-1",
  uuid: "user-admin-1",
  proxyUuid: "",
  email: "admin-secret@example.com",
  role: "admin",
  groups: ["ops"],
  permissions: ["*"],
  tenantId: "tenant-internal",
};

const SAMPLE_TRUSTED_CONTEXT: TrustedEvaluationContext = {
  targetingKey: "user-tenant-1",
  authenticated: true,
  userId: "user-tenant-1",
  tenantId: "tenant-acme",
  role: "tenant",
  isInternal: false,
  environment: "prod",
  clientAttrs: {
    appVersion: "1.2.7",
    platform: "macos",
    locale: "zh-CN",
  },
};

afterEach(() => {
  resetOfrepRateLimitForTesting();
  resetOfrepSchemaCacheForTesting();
  resetOfrepTelemetryForTesting();
  vi.restoreAllMocks();
});

describe("OFREP schema & rules contract validation", () => {
  it("loads and validates the canonical 5-flag GitOps schema and rules bundle", () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    expect(bundle.schema.schemaVersion).toBe(1);
    expect(bundle.schema.revision).toBe("2026.12.28-r1");
    expect(bundle.rules.revision).toBe("2026.12.28-r1");
    expect(bundle.schema.flags).toHaveLength(5);
    expect(bundle.publicFlags.map((f) => f.key)).toEqual([
      "panel-ai-workspace-cloud-web",
      "xworkmate-web-canary-cohort",
      "ui.mobile-compact-composer",
    ]);
  });

  it("rejects flags missing owner, invalid expiresAt, type mismatch, or rules revision mismatch", () => {
    const { schemaYaml, rulesYaml } = readCanonicalYamls();

    expect(() =>
      parseAndValidateOfrepBundle(
        schemaYaml.replace("owner: team-ai-workspace", 'owner: ""'),
        rulesYaml,
      ),
    ).toThrow(/owner/);

    expect(() =>
      parseAndValidateOfrepBundle(
        schemaYaml.replace(
          'expiresAt: "2027-03-31T00:00:00Z"',
          'expiresAt: "not-a-date"',
        ),
        rulesYaml,
      ),
    ).toThrow(/expiresAt/);

    expect(() =>
      parseAndValidateOfrepBundle(
        schemaYaml.replace(
          "defaultValue: false",
          'defaultValue: "wrong-type"',
        ),
        rulesYaml,
      ),
    ).toThrow(/defaultValue/);

    expect(() =>
      parseAndValidateOfrepBundle(
        schemaYaml,
        rulesYaml.replace('revision: "2026.12.28-r1"', 'revision: "2026.12.29-r1"'),
      ),
    ).toThrow(/revision/);
  });
});

describe("OFREP v1 protocol conformance (TC-OFREP-01~04)", () => {
  it("TC-OFREP-01: evaluates bulk & single public flags with standard OFREP fields", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const router = createOfrepRouter({ bundle, env: { FLAG_BACKEND: "selfhosted" } });
    const sessionResolver = vi.fn().mockResolvedValue({ user: ADMIN_USER });

    const bulkRes = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        context: { appVersion: "1.2.7", platform: "macos", locale: "zh-CN" },
      }),
      { bundle, router, sessionResolver },
    );
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.headers.get("etag")).toMatch(/^W\/"2026\.12\.28-r1-2026\.12\.28-r1-[0-9a-f]{16}"$/);
    expect(bulkRes.headers.get("x-ofrep-cache")).toBe("MISS");
    expect(bulkRes.headers.get("cache-control")).toBe(
      "private, max-age=15, must-revalidate",
    );

    const bulkJson = (await bulkRes.json()) as {
      flags: Array<{ key: string; value: unknown; variant?: string; reason: string }>;
    };
    expect(bulkJson.flags.map((f) => f.key)).toEqual([
      "panel-ai-workspace-cloud-web",
      "xworkmate-web-canary-cohort",
      "ui.mobile-compact-composer",
    ]);
    const workspaceFlag = bulkJson.flags.find(
      (f) => f.key === "panel-ai-workspace-cloud-web",
    );
    expect(workspaceFlag).toMatchObject({
      key: "panel-ai-workspace-cloud-web",
      value: true,
      variant: "on",
      reason: "TARGETING_MATCH",
    });

    const singleRes = await handleOfrepSingleEvaluate(
      makeRequest(
        "https://console.svc.plus/ofrep/v1/evaluate/flags/xworkmate-web-canary-cohort",
        { context: { platform: "web" } },
      ),
      "xworkmate-web-canary-cohort",
      { bundle, router, sessionResolver },
    );
    expect(singleRes.status).toBe(200);
    const singleJson = await singleRes.json();
    expect(singleJson).toMatchObject({
      key: "xworkmate-web-canary-cohort",
      value: "canary",
      variant: "canary",
      reason: "TARGETING_MATCH",
    });
  });

  it("TC-OFREP-02: returns 304 Not Modified on matching If-None-Match BEFORE invoking backend", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const spyEvaluateAll = vi.fn().mockResolvedValue({
      flags: [
        {
          key: "panel-ai-workspace-cloud-web",
          value: false,
          variant: "off",
          reason: "DEFAULT",
        },
      ],
    });
    const fakeAdapter: FlagBackendAdapter = {
      id: "selfhosted",
      evaluateFlag: vi.fn(),
      evaluateAllPublicFlags: spyEvaluateAll,
      healthCheck: vi.fn(),
    };
    const router = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "selfhosted" },
      adapters: { selfhosted: fakeAdapter },
    });
    const sessionResolver = vi.fn().mockResolvedValue({ user: TENANT_USER });

    const first = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        context: { appVersion: "1.2.7", platform: "web" },
      }),
      { bundle, router, sessionResolver },
    );
    expect(first.status).toBe(200);
    const etag = first.headers.get("etag")!;
    expect(spyEvaluateAll).toHaveBeenCalledTimes(1);

    const second = await handleOfrepBulkEvaluate(
      makeRequest(
        "https://console.svc.plus/ofrep/v1/evaluate/flags",
        { context: { appVersion: "1.2.7", platform: "web" } },
        { "If-None-Match": etag },
      ),
      { bundle, router, sessionResolver },
    );
    expect(second.status).toBe(304);
    expect(await second.text()).toBe("");
    expect(second.headers.get("etag")).toBe(etag);
    expect(second.headers.get("x-ofrep-cache")).toBe("304");
    expect(spyEvaluateAll).toHaveBeenCalledTimes(1);
    expect(getOfrepTelemetrySnapshot().cache304Total).toBe(1);
  });

  it("TC-OFREP-03: rejects > 4KB body or nesting depth > 2 with 400 INVALID_CONTEXT", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const oversized = JSON.stringify({
      context: { appVersion: "x".repeat(4200) },
    });
    const sizeRes = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", oversized),
      { bundle },
    );
    expect(sizeRes.status).toBe(400);
    expect(await sizeRes.json()).toMatchObject({ errorCode: "INVALID_CONTEXT" });

    const tooDeep = {
      context: {
        nested: {
          deeper: {
            tooDeep: "nope",
          },
        },
      },
    };
    const depthRes = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", tooDeep),
      { bundle },
    );
    expect(depthRes.status).toBe(400);
    expect(await depthRes.json()).toMatchObject({ errorCode: "INVALID_CONTEXT" });
  });

  it("TC-OFREP-04: returns 429 with integer Retry-After when rate limit is exceeded", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const router = createOfrepRouter({ bundle, env: { FLAG_BACKEND: "selfhosted" } });
    const sessionResolver = vi.fn().mockResolvedValue({ user: TENANT_USER });
    const headers = { "x-forwarded-for": "203.0.113.10" };

    const r1 = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {}, headers),
      { bundle, router, sessionResolver, rateLimitPerMinute: 2 },
    );
    const r2 = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {}, headers),
      { bundle, router, sessionResolver, rateLimitPerMinute: 2 },
    );
    const r3 = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {}, headers),
      { bundle, router, sessionResolver, rateLimitPerMinute: 2 },
    );

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    const retryAfter = r3.headers.get("retry-after");
    expect(retryAfter).toMatch(/^\d+$/);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
    expect(await r3.json()).toEqual({
      errorCode: "GENERAL",
      errorDetails: "Rate limit exceeded",
    });
  });
});

describe("OFREP security & anti-spoofing (TC-SEC-01~03)", () => {
  it("TC-SEC-01: hides internal flags from bulk and returns identical 404 for internal and unknown keys", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const router = createOfrepRouter({ bundle, env: { FLAG_BACKEND: "selfhosted" } });
    const sessionResolver = vi.fn().mockResolvedValue({ user: ADMIN_USER });

    const bulkRes = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {}),
      { bundle, router, sessionResolver },
    );
    const bulkJson = (await bulkRes.json()) as { flags: Array<{ key: string }> };
    const keys = bulkJson.flags.map((f) => f.key);
    expect(keys).not.toContain("ops.litellm-live-model-discovery");
    expect(keys).not.toContain("ops.feature-flags-kill-switch");

    const internalRes = await handleOfrepSingleEvaluate(
      makeRequest(
        "https://console.svc.plus/ofrep/v1/evaluate/flags/ops.litellm-live-model-discovery",
        {},
      ),
      "ops.litellm-live-model-discovery",
      { bundle, router, sessionResolver },
    );
    const unknownRes = await handleOfrepSingleEvaluate(
      makeRequest(
        "https://console.svc.plus/ofrep/v1/evaluate/flags/does-not-exist",
        {},
      ),
      "does-not-exist",
      { bundle, router, sessionResolver },
    );
    expect(internalRes.status).toBe(404);
    expect(unknownRes.status).toBe(404);
    expect(await internalRes.json()).toEqual({
      key: "ops.litellm-live-model-discovery",
      errorCode: "FLAG_NOT_FOUND",
      errorDetails: "Flag not found",
    });
    expect(await unknownRes.json()).toEqual({
      key: "does-not-exist",
      errorCode: "FLAG_NOT_FOUND",
      errorDetails: "Flag not found",
    });
  });

  it("TC-SEC-02: forcibly overwrites forged client role, isInternal, userId, tenantId, plan", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    let capturedContext: TrustedEvaluationContext | undefined;
    const captureAdapter: FlagBackendAdapter = {
      id: "selfhosted",
      evaluateFlag: vi.fn(),
      evaluateAllPublicFlags: vi.fn<FlagBackendAdapter["evaluateAllPublicFlags"]>(
        async (schemas, ctx) => {
          capturedContext = ctx;
          return {
            flags: schemas.map((s) => ({
              key: s.key,
              value: s.defaultValue,
              reason: "DEFAULT" as const,
            })),
          };
        },
      ),
      healthCheck: vi.fn(),
    };
    const router = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "selfhosted" },
      adapters: { selfhosted: captureAdapter },
    });
    const sessionResolver = vi.fn().mockResolvedValue({ user: TENANT_USER });

    const res = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        context: {
          targetingKey: "forged-admin-id",
          userId: "forged-admin-id",
          tenantId: "forged-tenant",
          role: "admin",
          isInternal: true,
          plan: "enterprise",
          appVersion: "2.0.0",
          platform: "ios",
          locale: "en-US",
          deviceTier: "flagship",
          secretKey: "should-be-dropped",
        },
      }),
      { bundle, router, sessionResolver },
    );
    expect(res.status).toBe(200);
    expect(capturedContext).toEqual({
      targetingKey: "user-tenant-1",
      authenticated: true,
      userId: "user-tenant-1",
      tenantId: "tenant-acme",
      role: "tenant",
      isInternal: false,
      environment: "prod",
      clientAttrs: {
        appVersion: "2.0.0",
        platform: "ios",
        locale: "en-US",
        deviceTier: "flagship",
      },
    });
    expect(capturedContext).not.toHaveProperty("plan");
  });

  it("TC-SEC-03: never leaks tokens, emails, or raw targeting keys in responses or structured logs", async () => {
    const logSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const secretToken = "gf_super_secret_token_xyz_12345";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }),
    );
    const guance = new GuanceAdapter({
      endpoint: "https://cn6-openway.guance.com",
      clientToken: secretToken,
      environment: "prod",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const router = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "guance" },
      adapters: { guance },
    });
    const sessionResolver = vi.fn().mockResolvedValue({ user: TENANT_USER });

    const res = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        context: { platform: "web" },
      }),
      { bundle, router, sessionResolver },
    );
    const bodyText = await res.text();
    const health = await guance.healthCheck();
    const logs = logSpy.mock.calls.map((c) => c.join(" ")).join("\n");
    const combined = `${bodyText}\n${JSON.stringify(health)}\n${logs}`;

    expect(combined).not.toContain(secretToken);
    expect(combined).not.toContain(TENANT_USER.email);
    expect(combined).not.toContain(TENANT_USER.id);
    expect(logs).toContain('"targetingKey_hash"');
    expect(logs).toContain('"feature_flag.key"');
    expect(logs).toContain('"feature_flag.provider.name"');
  });
});

describe("SelfHostedAdapter deterministic monotonic bucketing (TC-BKT-01~02)", () => {
  it("TC-BKT-01: 10% -> 30% rollout over 10,000 keys has 0% flip-back and accurate distribution", async () => {
    const { schemaYaml, rulesYaml } = readCanonicalYamls();
    const rules10 = parseAndValidateOfrepBundle(schemaYaml, rulesYaml);
    const rules30 = parseAndValidateOfrepBundle(
      schemaYaml,
      rulesYaml.replace(/\brolloutPercent: 10\b/, "rolloutPercent: 30"),
    );

    const adapter10 = new SelfHostedAdapter({ bundle: rules10 });
    const adapter30 = new SelfHostedAdapter({ bundle: rules30 });

    const matchedAt10 = new Set<string>();
    let matchedAt30 = 0;

    for (let i = 0; i < 10_000; i += 1) {
      const tk = `user_${i}`;
      const ctx: TrustedEvaluationContext = {
        targetingKey: tk,
        authenticated: true,
        userId: tk,
        role: "tenant",
        isInternal: false,
        environment: "prod",
        clientAttrs: {},
      };
      const b = computeBucket("panel-ai-workspace-cloud-web", tk);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(100);

      const r10 = await adapter10.evaluateFlag(
        "panel-ai-workspace-cloud-web",
        false,
        ctx,
      );
      const r30 = await adapter30.evaluateFlag(
        "panel-ai-workspace-cloud-web",
        false,
        ctx,
      );

      if (r10.value === true) {
        matchedAt10.add(tk);
        expect(r30.value).toBe(true); // Zero flip-back!
      }
      if (r30.value === true) {
        matchedAt30 += 1;
      }
    }

    const rate30 = matchedAt30 / 10_000;
    expect(matchedAt10.size).toBeGreaterThan(880);
    expect(matchedAt10.size).toBeLessThan(1120);
    expect(rate30).toBeGreaterThanOrEqual(0.288);
    expect(rate30).toBeLessThanOrEqual(0.312);
  });

  it("TC-BKT-02: issues stable ofrep_anon_tk cookie and produces identical buckets across 10 anonymous requests", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const router = createOfrepRouter({ bundle, env: { FLAG_BACKEND: "selfhosted" } });
    const sessionResolver = vi.fn().mockResolvedValue({ user: null });

    const first = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        context: { platform: "web" },
      }),
      { bundle, router, sessionResolver },
    );
    const anonCookie = first.cookies.get(ANON_COOKIE_NAME);
    expect(anonCookie?.value).toMatch(/^anon_[0-9a-f]{32}$/);
    expect(anonCookie?.httpOnly).toBe(true);
    expect(anonCookie?.sameSite).toBe("lax");
    expect(anonCookie?.path).toBe("/");
    const firstPayload = await first.json();

    for (let i = 0; i < 10; i += 1) {
      const req = makeRequest(
        "https://console.svc.plus/ofrep/v1/evaluate/flags",
        { context: { platform: "web" } },
        { Cookie: `${ANON_COOKIE_NAME}=${anonCookie!.value}` },
      );
      const res = await handleOfrepBulkEvaluate(req, {
        bundle,
        router,
        sessionResolver,
      });
      expect(await res.json()).toEqual(firstPayload);
      expect(res.cookies.get(ANON_COOKIE_NAME)).toBeUndefined();
    }
  });
});

describe("Fail-safe timeout, static routing & provider adapters (TC-FAIL-01~02)", () => {
  it("TC-FAIL-01: 600ms upstream delay fails safe within <= 500ms with defaultValue, ERROR, no-store, and OTel counter", async () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const slowAdapter: FlagBackendAdapter = {
      id: "guance",
      evaluateFlag: () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                key: "panel-ai-workspace-cloud-web",
                value: true,
                reason: "TARGETING_MATCH",
              }),
            600,
          ),
        ),
      evaluateAllPublicFlags: () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                flags: [
                  {
                    key: "panel-ai-workspace-cloud-web",
                    value: true,
                    reason: "TARGETING_MATCH",
                  },
                ],
              }),
            600,
          ),
        ),
      healthCheck: vi.fn(),
    };
    const router = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "guance", FLAG_UPSTREAM_TIMEOUT_MS: "450" },
      adapters: { guance: slowAdapter },
    });
    const sessionResolver = vi.fn().mockResolvedValue({ user: TENANT_USER });

    const startedAt = Date.now();
    const res = await handleOfrepBulkEvaluate(
      makeRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {}),
      { bundle, router, sessionResolver },
    );
    const elapsedMs = Date.now() - startedAt;

    expect(elapsedMs).toBeLessThanOrEqual(520);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-ofrep-cache")).toBe("FALLBACK");
    const json = (await res.json()) as {
      flags: Array<{ key: string; value: unknown; reason: string; errorCode?: string }>;
    };
    expect(json.flags[0]).toMatchObject({
      key: "panel-ai-workspace-cloud-web",
      value: false,
      reason: "ERROR",
      errorCode: "GENERAL",
    });
    const telemetry = getOfrepTelemetrySnapshot();
    expect(telemetry.fallbackTotal).toBe(1);
    expect(telemetry.fallbacksByReason["guance:UPSTREAM_TIMEOUT"]).toBe(1);
  });

  it("TC-FAIL-02: supports deterministic FLAG_BACKEND switching and opt-in prefixOverrides", () => {
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);

    const explicitGuance = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "guance" },
    });
    expect(explicitGuance.resolveBackendForKey("ui.mobile-compact-composer")).toBe(
      "guance",
    );
    expect(explicitGuance.resolveBackendForKey("panel-ai-workspace-cloud-web")).toBe(
      "guance",
    );

    const prefixOptIn = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "guance", OFREP_USE_PREFIX_OVERRIDES: "true" },
    });
    expect(prefixOptIn.resolveBackendForKey("ui.mobile-compact-composer")).toBe(
      "cloudflare",
    );
    expect(prefixOptIn.resolveBackendForKey("ops.feature-flags-kill-switch")).toBe(
      "selfhosted",
    );
    expect(prefixOptIn.resolveBackendForKey("panel-ai-workspace-cloud-web")).toBe(
      "guance",
    );
  });

  it("GuanceAdapter builds verified DataWay OFREP v1 URLs/headers and fails safe on 401/500", async () => {
    expect(
      buildGuanceBulkUrl("https://cn6-openway.guance.com/", "prod", "proj-a"),
    ).toBe(
      "https://cn6-openway.guance.com/v1/gfeature/ofrep/v1/evaluate/flags?environment=prod&to_headless=true&project=proj-a",
    );
    expect(
      buildGuanceSingleUrl(
        "https://cn6-openway.guance.com",
        "panel-ai-workspace-cloud-web",
        "prod",
      ),
    ).toBe(
      "https://cn6-openway.guance.com/v1/gfeature/ofrep/v1/evaluate/flags/panel-ai-workspace-cloud-web?environment=prod&to_headless=true",
    );
    expect(
      buildGuanceHealthUrl("https://cn6-openway.guance.com", "prod"),
    ).toBe(
      "https://cn6-openway.guance.com/v1/gfeature/healthz?environment=prod&to_headless=true",
    );

    const secret = "tok_should_never_leak_999";
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          flags: [
            {
              key: "panel-ai-workspace-cloud-web",
              value: true,
              variant: "on",
              reason: "TARGETING_MATCH",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const adapter = new GuanceAdapter({
      endpoint: "https://cn6-openway.guance.com",
      clientToken: secret,
      environment: "prod",
      project: "xworkmate",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const bulk = await adapter.evaluateAllPublicFlags(
      [
        {
          key: "panel-ai-workspace-cloud-web",
          type: "boolean",
          defaultValue: false,
        },
      ],
      SAMPLE_TRUSTED_CONTEXT,
    );
    expect(bulk.flags[0]).toEqual({
      key: "panel-ai-workspace-cloud-web",
      value: true,
      variant: "on",
      reason: "TARGETING_MATCH",
    });
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe(
      "https://cn6-openway.guance.com/v1/gfeature/ofrep/v1/evaluate/flags?environment=prod&to_headless=true&project=xworkmate",
    );
    expect(calledInit.method).toBe("POST");
    expect(calledInit.headers).toEqual({
      "Content-Type": "application/json",
      Accept: "application/json",
      "x-token": secret,
      "x-gfeature-sdk": "node",
    });

    fetchMock.mockResolvedValueOnce(new Response("err", { status: 500 }));
    await expect(
      adapter.evaluateFlag(
        "panel-ai-workspace-cloud-web",
        false,
        SAMPLE_TRUSTED_CONTEXT,
      ),
    ).rejects.toThrow("guance_http_500");
  });

  it("CloudflareFlagshipAdapter fails cleanly when unconfigured", async () => {
    const unconfigured = new CloudflareFlagshipAdapter({});
    const health = await unconfigured.healthCheck();
    expect(health.healthy).toBe(false);
    expect(health.message).toBe("cloudflare_flagship_not_configured");
    await expect(
      unconfigured.evaluateFlag(
        "ui.mobile-compact-composer",
        false,
        SAMPLE_TRUSTED_CONTEXT,
      ),
    ).rejects.toThrow("cloudflare_flagship_not_configured");
  });
});

describe("middleware /ofrep/* pass-through & CORS policy", () => {
  it("never redirects anonymous /ofrep/v1/evaluate/* calls to /login and handles CORS with If-None-Match", () => {
    const anonPost = middleware(
      new NextRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        method: "POST",
      }),
    );
    expect(anonPost).toBeUndefined();

    const preflight = middleware(
      new NextRequest("https://console.svc.plus/ofrep/v1/evaluate/flags", {
        method: "OPTIONS",
        headers: {
          origin: "https://xworkmate-cloud.svc.plus",
          "access-control-request-method": "POST",
        },
      }),
    );
    expect(preflight?.status).toBe(204);
    expect(preflight?.headers.get("access-control-allow-origin")).toBe(
      "https://xworkmate-cloud.svc.plus",
    );
    expect(preflight?.headers.get("access-control-allow-headers")).toContain(
      "If-None-Match",
    );
    expect(preflight?.headers.get("access-control-expose-headers")).toContain(
      "ETag",
    );
  });
});
