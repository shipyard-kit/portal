import { describe, expect, it } from "vitest";

import {
  filterAllowedModels,
  filterSpendLogs,
  formatUsd,
  isForbiddenClaudeModel,
  validateCreateVirtualKeyPayload,
  validateUpdateVirtualKeyPayload,
} from "./ai-gateway-admin";

describe("ai-gateway-admin pure validators", () => {
  it("enforces strict No Claude policy across model allowlists", () => {
    expect(isForbiddenClaudeModel("claude-sonnet-4-5")).toBe(true);
    expect(isForbiddenClaudeModel("anthropic/claude-3")).toBe(true);
    expect(isForbiddenClaudeModel("global.anthropic.claude-sonnet-4-5-20250929-v1:0")).toBe(true);
    expect(isForbiddenClaudeModel("aws-bedrock-claude")).toBe(true);
    expect(isForbiddenClaudeModel("gemini-3.5-flash-lite")).toBe(false);
    expect(isForbiddenClaudeModel("gpt-5")).toBe(false);
    expect(isForbiddenClaudeModel("deepseek-chat")).toBe(false);

    const rejected = validateCreateVirtualKeyPayload({
      tenant_id: "tenant-a",
      models: ["gemini-3.5-flash-lite", "claude-sonnet-4-5"],
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.error).toBe("claude_models_forbidden");
  });

  it("validates tenant virtual key creation and quota bounds", () => {
    const ok = validateCreateVirtualKeyPayload({
      tenant_id: "demo-shared",
      user_id: "demo@xworkmate.svc.plus",
      models: ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite"],
      max_budget: "20",
      daily_budget: "2",
      rpm_limit: "30",
      tpm_limit: "60000",
    });
    expect(ok.ok).toBe(true);
    expect(ok.data?.models).toEqual(["gemini-3.5-flash-lite"]);
    expect(ok.data?.max_budget).toBe(20);
    expect(ok.data?.rpm_limit).toBe(30);

    expect(
      validateCreateVirtualKeyPayload({
        tenant_id: "../evil",
        models: ["gemini-3.5-flash-lite"],
      }).error,
    ).toBe("invalid_tenant_id");

    expect(
      validateUpdateVirtualKeyPayload({ key: "hash-1", max_budget: -5 }).error,
    ).toBe("invalid_quota_value");

    expect(
      validateUpdateVirtualKeyPayload({ key: "hash-1", models: ["aws-bedrock-claude"] }).error,
    ).toBe("claude_models_forbidden");
  });

  it("filters forbidden models and spend logs accurately", () => {
    expect(
      filterAllowedModels([
        "gemini-3.5-flash",
        "claude-sonnet-4-5",
        "anthropic/claude-3",
        "aws-bedrock-claude",
        "gemini-3.5-flash",
        "deepseek-chat",
      ]),
    ).toEqual(["deepseek-chat", "gemini-3.5-flash"]);

    const nowMs = Date.parse("2026-12-28T02:00:00Z");
    const sample = [
      {
        id: "1",
        request_id: "r1",
        tenant_id: "demo-shared",
        user_id: "u1",
        model: "gemini-3.5-flash",
        upstream_id: "google-aistudio",
        prompt_tokens: 10,
        completion_tokens: 5,
        total_tokens: 15,
        cost_usd: 0.001,
        status_code: 200,
        latency_ms: 100,
        created_at: "2026-12-28T01:30:00Z",
      },
      {
        id: "2",
        request_id: "r2",
        tenant_id: "tenant-b",
        user_id: "u2",
        model: "deepseek-chat",
        upstream_id: "deepseek",
        prompt_tokens: 10,
        completion_tokens: 5,
        total_tokens: 15,
        cost_usd: 0.002,
        status_code: 200,
        latency_ms: 150,
        created_at: "2026-12-26T01:00:00Z",
      },
    ];
    expect(
      filterSpendLogs(sample, { model: "gemini", windowHours: 1, nowMs }).map((l) => l.id),
    ).toEqual(["1"]);
    expect(
      filterSpendLogs(sample, { tenant: "tenant-b", windowHours: null, nowMs }).map((l) => l.id),
    ).toEqual(["2"]);
  });

  it("formats USD values safely", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(0.000009)).toBe("$0.000009");
    expect(formatUsd(2.5)).toBe("$2.50");
    expect(formatUsd(null)).toBe("—");
  });
});
