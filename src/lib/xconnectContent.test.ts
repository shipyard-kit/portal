import { describe, expect, it } from "vitest";
import content from "../data/content/xconnect.json";
import {
  validateXConnectLocale,
  XCONNECT_SERVICE_NAMES,
} from "./xconnectContent";

function contentWithCurrentServiceNames(locale: "zh" | "en") {
  const copy = structuredClone(content[locale]);
  copy.services.names = [...XCONNECT_SERVICE_NAMES];
  return copy;
}

describe("XConnect website content", () => {
  for (const locale of ["zh", "en"] as const) {
    it(`validates the complete ${locale} variant`, () => {
      expect(() =>
        validateXConnectLocale(contentWithCurrentServiceNames(locale), locale),
      ).not.toThrow();
      expect(content[locale].wizard.steps.map((step) => step.step)).toEqual([
        1, 2, 3,
      ]);
    });
  }
  it("requires purchase and VPN disclosures in both languages", () => {
    for (const locale of ["zh", "en"] as const) {
      const copy = contentWithCurrentServiceNames(locale);
      expect(copy.apple.subscriptions).toContain("Apple");
      expect(copy.apple.vpnData).toContain("VPN");
      expect(copy.guide.note).toContain("Plus Go");
      copy.apple.accountData = "";
      expect(() => validateXConnectLocale(copy, locale)).toThrow("apple.accountData");
    }
  });
  it("rejects missing section copy", () => {
    const copy = contentWithCurrentServiceNames("zh");
    copy.diagnostics.privacyNote = "";
    expect(() => validateXConnectLocale(copy, "test")).toThrow(
      "diagnostics.privacyNote",
    );
  });
  it("rejects executable CTA URLs", () => {
    const copy = contentWithCurrentServiceNames("zh");
    copy.hero.cta.href = "javascript:alert(1)";
    expect(() => validateXConnectLocale(copy, "test")).toThrow("hero.cta.href");
  });
  it("rejects missing or out-of-order setup steps", () => {
    const copy = contentWithCurrentServiceNames("zh");
    copy.wizard.steps[2].step = 4;
    expect(() => validateXConnectLocale(copy, "test")).toThrow(
      "wizard.steps.order",
    );
    copy.wizard.steps.pop();
    expect(() => validateXConnectLocale(copy, "test")).toThrow("wizard.steps");
  });
  it("keeps the shared guide and source entrypoints", () => {
    expect(content.zh.guide.cta.href).toBe(content.en.guide.cta.href);
    expect(content.zh.source.cta.href).toBe(content.en.source.cta.href);
    expect(content.zh.hero.cta.href).toBe("/register");
    expect(content.zh.hero.secondaryCta.href).toBe(
      "/download?product=xconnect",
    );
  });
  it("points the guide entrypoints at the docs site instead of GitHub", () => {
    const docsGuide =
      "https://xworktech.com/docs/get-started/overseas-ai-service-access-guide/";
    for (const locale of ["zh", "en"] as const) {
      expect(content[locale].guide.cta.href).toBe(docsGuide);
      const guideNav = content[locale].navigation.links.find((link) =>
        ["使用攻略", "Guide"].includes(link.label),
      );
      expect(guideNav?.href).toBe(docsGuide);
    }
  });
  it("rejects incomplete plan comparisons", () => {
    const copy = contentWithCurrentServiceNames("zh");
    copy.plans.rows[0].values.pop();
    expect(() => validateXConnectLocale(copy, "test")).toThrow(
      "plans.rows.values",
    );
  });
  it("accepts older content without plans", () => {
    const { plans: _plans, ...copy } = contentWithCurrentServiceNames("zh");
    expect(() => validateXConnectLocale(copy, "test")).not.toThrow();
  });
});
