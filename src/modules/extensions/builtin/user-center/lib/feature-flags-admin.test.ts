import { describe, expect, it } from "vitest";

import {
  FEATURE_FLAG_CATALOG,
  formatFlagValue,
  isValidHyphenatedFlagKey,
  reasonContainsSensitiveData,
  summarizeFlagSource,
  validateSetOverrideInput,
} from "./feature-flags-admin";

describe("feature-flags-admin pure domain", () => {
  it("contains only valid hyphenated flag keys", () => {
    expect(FEATURE_FLAG_CATALOG.length).toBeGreaterThanOrEqual(2);
    for (const flag of FEATURE_FLAG_CATALOG) {
      expect(isValidHyphenatedFlagKey(flag.key)).toBe(true);
    }
    expect(isValidHyphenatedFlagKey("panel_ai_workspace_cloud_web")).toBe(false);
    expect(isValidHyphenatedFlagKey("Panel-Flag")).toBe(false);
  });

  it("rejects PII and secrets in override reasons", () => {
    expect(reasonContainsSensitiveData("canary test rollout")).toBe(false);
    expect(reasonContainsSensitiveData("notify alice@example.com")).toBe(true);
    expect(reasonContainsSensitiveData("token=supersecret")).toBe(true);
    expect(reasonContainsSensitiveData("Bearer abc.def.ghi")).toBe(true);
    expect(reasonContainsSensitiveData("sk-1234567890abcdef")).toBe(true);
  });

  it("validates boolean and string override inputs strictly", () => {
    expect(
      validateSetOverrideInput({
        key: "panel-ai-workspace-cloud-web",
        value: true,
        reason: "enable for admin smoke test",
      }),
    ).toEqual({
      ok: true,
      data: {
        key: "panel-ai-workspace-cloud-web",
        value: true,
        reason: "enable for admin smoke test",
      },
    });

    expect(
      validateSetOverrideInput({
        key: "xworkmate-web-canary-cohort",
        value: "canary",
      }),
    ).toEqual({
      ok: true,
      data: {
        key: "xworkmate-web-canary-cohort",
        value: "canary",
        reason: undefined,
      },
    });

    expect(
      validateSetOverrideInput({
        key: "xworkmate-web-canary-cohort",
        value: "invalid-lane",
      }),
    ).toEqual({ ok: false, error: "value_not_allowed" });

    expect(
      validateSetOverrideInput({
        key: "panel-ai-workspace-cloud-web",
        value: true,
        reason: "contact admin@svc.plus",
      }),
    ).toEqual({ ok: false, error: "reason_contains_sensitive_data" });

    expect(
      validateSetOverrideInput({
        key: "panel-ai-workspace-cloud-web",
        value: "true",
      }),
    ).toEqual({ ok: false, error: "invalid_boolean_value" });
  });

  it("formats values and summarizes sources", () => {
    expect(formatFlagValue(true)).toBe("ON");
    expect(formatFlagValue(false)).toBe("OFF");
    expect(formatFlagValue("canary")).toBe("canary");
    expect(summarizeFlagSource("override")).toBe("运行时覆盖");
    expect(summarizeFlagSource("remote")).toBe("远端下发");
    expect(summarizeFlagSource("fallback")).toBe("声明式默认");
  });
});
