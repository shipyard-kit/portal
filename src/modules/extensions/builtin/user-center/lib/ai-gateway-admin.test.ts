import { describe, expect, it } from "vitest";

import {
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
  });

  it("formats USD values safely", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(0.000009)).toBe("$0.000009");
    expect(formatUsd(2.5)).toBe("$2.50");
    expect(formatUsd(null)).toBe("—");
  });
});
