import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import brandTemplateJson from "../../../templates/home/brand.json";
import xconnectTemplateJson from "../../../templates/home/xconnect.json";

const languageState = vi.hoisted(() => ({ language: "zh" as "zh" | "en" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
}));

vi.mock("@/i18n/LanguageProvider", () => ({
  useLanguage: () => ({
    language: languageState.language,
    setLanguage: vi.fn(),
  }),
}));

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children?: ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import {
  createDefaultHomepageSectionRegistry,
  createHomepageSectionRegistry,
  DEFAULT_HOMEPAGE_MANIFEST,
  defineHomepageSection,
  getManifestIntentIds,
  isSectionVisible,
  PageTemplateRenderer,
  resolveHomepageManifestForHost,
  validateHomepageManifest,
  XCONNECT_HOMEPAGE_MANIFEST,
  type HomepageManifest,
} from "./index";

describe("HomepageManifest schema & registry", () => {
  beforeEach(() => {
    languageState.language = "zh";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("validates brand.json and xconnect.json against the builtin section registry", () => {
    const registry = createDefaultHomepageSectionRegistry();
    expect(registry.validateManifest(brandTemplateJson)).toMatchObject({
      ok: true,
    });
    expect(registry.validateManifest(xconnectTemplateJson)).toMatchObject({
      ok: true,
    });
  });

  it("rejects duplicate section IDs, invalid surface keys, and unknown section types", () => {
    const badManifest = {
      templateId: "bad-v1",
      surfaceKey: "unknown-surface",
      version: "1.0.0",
      sections: [
        { id: "dup", type: "unknown.section", enabled: true, props: {} },
        { id: "dup", type: "unknown.section", enabled: true, props: {} },
      ],
    };
    const baseResult = validateHomepageManifest(badManifest);
    expect(baseResult.ok).toBe(false);
    if (!baseResult.ok) {
      expect(baseResult.errors.some((e) => e.includes("surfaceKey"))).toBe(true);
      expect(baseResult.errors.some((e) => e.includes("duplicate"))).toBe(true);
    }

    const registry = createDefaultHomepageSectionRegistry();
    const unknownTypeResult = registry.validateManifest({
      templateId: "bad-type-v1",
      surfaceKey: "console",
      version: "1.0.0",
      sections: [
        { id: "s1", type: "nonexistent.block", enabled: true, props: {} },
      ],
    });
    expect(unknownTypeResult.ok).toBe(false);
    if (!unknownTypeResult.ok) {
      expect(
        unknownTypeResult.errors.some((e) =>
          e.includes("unregistered section type"),
        ),
      ).toBe(true);
    }
  });

  it("rejects slotOverrides not declared in allowedSlots", () => {
    const registry = createDefaultHomepageSectionRegistry();
    const badSlot = structuredClone(brandTemplateJson) as {
      sections: Array<Record<string, unknown>>;
    };
    badSlot.sections[0].slotOverrides = { unauthorizedSlot: "custom" };
    const result = registry.validateManifest(badSlot);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("unauthorizedSlot"))).toBe(
        true,
      );
    }
  });

  it("resolves host manifests with clean VPS/SSG fallback to brand.json", () => {
    expect(resolveHomepageManifestForHost(null).manifest.templateId).toBe(
      "brand-guided-v1",
    );
    expect(resolveHomepageManifestForHost(undefined).manifest.templateId).toBe(
      "brand-guided-v1",
    );
    expect(
      resolveHomepageManifestForHost("xworktech.com").manifest.templateId,
    ).toBe("brand-guided-v1");
    expect(
      resolveHomepageManifestForHost("xconnect.svc.plus").manifest.templateId,
    ).toBe("xconnect-landing-v1");
    expect(
      resolveHomepageManifestForHost("unknown.example.com").manifest.templateId,
    ).toBe("brand-guided-v1");
    expect(getManifestIntentIds(DEFAULT_HOMEPAGE_MANIFEST)).toEqual([
      "xworkmate",
      "xconnect",
      "xconnect-zero",
      "open-platform",
    ]);
    expect(getManifestIntentIds(XCONNECT_HOMEPAGE_MANIFEST)).toEqual([
      "xconnect",
    ]);
  });

  it("filters sections by enabled, host, locale, and env toggle override", () => {
    vi.stubEnv("NEXT_PUBLIC_TEST_SECTION_FLAG", "false");
    expect(
      isSectionVisible(
        { id: "a", type: "t", enabled: false, props: {} },
        { locale: "zh" },
      ),
    ).toBe(false);
    expect(
      isSectionVisible(
        {
          id: "b",
          type: "t",
          enabled: true,
          visibility: { locales: ["en"] },
          props: {},
        },
        { locale: "zh" },
      ),
    ).toBe(false);
    expect(
      isSectionVisible(
        {
          id: "c",
          type: "t",
          enabled: true,
          visibility: { hosts: ["xconnect"] },
          props: {},
        },
        { host: "xconnect.svc.plus", locale: "zh" },
      ),
    ).toBe(true);
    expect(
      isSectionVisible(
        {
          id: "d",
          type: "t",
          enabled: true,
          visibility: { hosts: ["xconnect"] },
          props: {},
        },
        { host: "xworktech.com", locale: "zh" },
      ),
    ).toBe(false);
    expect(
      isSectionVisible(
        {
          id: "e",
          type: "t",
          enabled: true,
          visibility: {
            featureToggle: {
              category: "xconnect",
              feature: "ai_aggregator",
              envVar: "NEXT_PUBLIC_TEST_SECTION_FLAG",
            },
          },
          props: {},
        },
        { locale: "en" },
      ),
    ).toBe(false);
  });

  it("emits FAQPage and ItemList JSON-LD directly in rendered HTML without svc.plus leak on brand", () => {
    const { container } = render(
      <PageTemplateRenderer
        manifest={DEFAULT_HOMEPAGE_MANIFEST}
        locale="en"
        host="xworktech.com"
      />,
    );
    const scripts = Array.from(
      container.querySelectorAll('script[type="application/ld+json"]'),
    ).map((s) => JSON.parse(s.textContent ?? "{}"));

    expect(scripts.some((s) => s["@type"] === "FAQPage")).toBe(true);
    expect(scripts.some((s) => s["@type"] === "ItemList")).toBe(true);
    expect(container.innerHTML).not.toMatch(/svc\.plus/i);
  });

  it("renders xconnect.json manifest independently via the same kernel", () => {
    const { container } = render(
      <PageTemplateRenderer
        manifest={XCONNECT_HOMEPAGE_MANIFEST}
        locale="en"
        host="xconnect.svc.plus"
      />,
    );
    expect(
      screen.getByRole("heading", { level: 1 }),
    ).toHaveTextContent("Cross-Platform AI Connectivity & Diagnostics");
    const wrapper = container.querySelector(
      '[data-homepage-template="xconnect-landing-v1"]',
    );
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute("data-homepage-surface")).toBe("xconnect");
  });

  it("supports custom registered sections, allowedSlots, and themeTokens", () => {
    const customSection = defineHomepageSection<{ label: string }>({
      type: "custom.banner",
      version: "1.0.0",
      allowedSlots: ["extra"],
      supportsStaticExport: true,
      component: ({ props, slots }) => (
        <div data-testid="custom-banner">
          {props.label}
          {slots?.extra}
        </div>
      ),
    });
    const registry = createHomepageSectionRegistry([customSection]);
    const manifest: HomepageManifest = {
      templateId: "custom-v1",
      surfaceKey: "console",
      version: "1.0.0",
      themeTokens: { primary: "#123456" },
      sections: [
        {
          id: "banner-1",
          type: "custom.banner",
          enabled: true,
          props: { label: "Hello Kernel" },
          slotOverrides: { extra: "badgeSlot" },
        },
      ],
    };

    const { container } = render(
      <PageTemplateRenderer
        manifest={manifest}
        registry={registry}
        slots={{ badgeSlot: <span data-testid="slot-badge">NEW</span> }}
      />,
    );
    expect(screen.getByTestId("custom-banner")).toHaveTextContent("Hello Kernel");
    expect(screen.getByTestId("slot-badge")).toHaveTextContent("NEW");
    const root = container.querySelector('[data-homepage-template="custom-v1"]');
    expect(root?.getAttribute("style")).toContain("--hm-primary: #123456");
  });
});
