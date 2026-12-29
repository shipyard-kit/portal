import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import brandTemplateJson from "../../../../templates/home/brand.json";
import xconnectTemplateJson from "../../../../templates/home/xconnect.json";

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

vi.mock("@/components/marketing/MarketingNav", () => ({
  default: () => <nav data-testid="marketing-nav" />,
}));

import HomePageView from "@/components/home/HomePageView";
import { parseHomeQuery } from "@/components/home/parseHomeQuery";
import GuidedHomeSections from "@/components/marketing/GuidedHomeSections";
import {
  assertHomepageManifest,
  createDefaultHomepageSectionRegistry,
  createHomepageSectionRegistry,
  DEFAULT_HOMEPAGE_MANIFEST,
  defineHomepageSection,
  getHomepageManifest,
  getManifestIntentIds,
  isSectionVisible,
  PageTemplateRenderer,
  resolveHomepageManifestForHost,
  validateHomepageManifest,
  XCONNECT_HOMEPAGE_MANIFEST,
  type HomepageManifest,
} from "../index";

describe("HomepageManifest parity & contract verification", () => {
  beforeEach(() => {
    languageState.language = "zh";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("registers all 6 atomic sections with static export support", () => {
    const registry = createDefaultHomepageSectionRegistry();
    const expectedTypes = [
      "hero.orbit",
      "goal.finder",
      "architecture.layers",
      "product.catalog",
      "verify.strip",
      "faq.hairline",
    ];

    expect(registry.list().map((d) => d.type)).toEqual(expectedTypes);
    for (const type of expectedTypes) {
      const def = registry.get(type);
      expect(def).toBeDefined();
      expect(def?.supportsStaticExport).toBe(true);
      expect(def?.version).toBe("1.0.0");
      expect(registry.has(type)).toBe(true);
    }
  });

  it("rejects malformed manifests, invalid visibility, bad slotOverrides, and invalid section props", () => {
    expect(validateHomepageManifest(null).ok).toBe(false);
    expect(validateHomepageManifest("not-an-object").ok).toBe(false);
    expect(() => assertHomepageManifest({}, "test-manifest")).toThrow(
      /Invalid test-manifest/,
    );

    const invalidBase = validateHomepageManifest({
      templateId: "",
      surfaceKey: "nonexistent",
      version: " ",
      themeTokens: { primary: 123 },
      seo: {
        title: { zh: "ok", en: "" },
        description: { zh: "", en: "ok" },
        jsonLdBuilders: [""],
      },
      sections: [
        {
          id: "s1",
          type: "hero.orbit",
          enabled: "yes",
          visibility: {
            hosts: [""],
            locales: ["fr"],
            featureToggle: { category: "", feature: "", envVar: 42 },
          },
          props: null,
          slotOverrides: { bad: 123 },
        },
      ],
    });

    expect(invalidBase.ok).toBe(false);
    if (!invalidBase.ok) {
      expect(invalidBase.errors.some((e) => e.includes("templateId"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("surfaceKey"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("version"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("themeTokens.primary"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("seo.title.en"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("seo.description.zh"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("seo.jsonLdBuilders"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("enabled"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("visibility.hosts"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("visibility.locales"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("featureToggle.category"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("featureToggle.feature"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("featureToggle.envVar"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("props: expected object"))).toBe(true);
      expect(invalidBase.errors.some((e) => e.includes("slotOverrides.bad"))).toBe(true);
    }

    const registry = createDefaultHomepageSectionRegistry();
    const badHref = structuredClone(brandTemplateJson) as {
      sections: Array<{ type: string; props: Record<string, unknown> }>;
    };
    const hero = badHref.sections.find((s) => s.type === "hero.orbit");
    if (hero) {
      (hero.props.primaryCta as Record<string, unknown>).href = "javascript:alert(1)";
    }
    const badHrefRes = registry.validateManifest(badHref);
    expect(badHrefRes.ok).toBe(false);
    if (!badHrefRes.ok) {
      expect(badHrefRes.errors.some((e) => e.includes("href must start with"))).toBe(true);
    }

    const badArch = structuredClone(brandTemplateJson) as {
      sections: Array<{ type: string; props: Record<string, unknown> }>;
    };
    const arch = badArch.sections.find((s) => s.type === "architecture.layers");
    if (arch) {
      ((arch.props.layers as Array<Record<string, unknown>>)[0]).icon = "laser";
    }
    const badArchRes = registry.validateManifest(badArch);
    expect(badArchRes.ok).toBe(false);
    if (!badArchRes.ok) {
      expect(badArchRes.errors.some((e) => e.includes("icon"))).toBe(true);
    }

    const badCatalog = structuredClone(xconnectTemplateJson) as {
      sections: Array<{ type: string; props: Record<string, unknown> }>;
    };
    const catalog = badCatalog.sections.find((s) => s.type === "product.catalog");
    if (catalog) {
      ((catalog.props.items as Array<Record<string, unknown>>)[0]).schemaType = "InvalidType";
    }
    const badCatalogRes = registry.validateManifest(badCatalog);
    expect(badCatalogRes.ok).toBe(false);
    if (!badCatalogRes.ok) {
      expect(badCatalogRes.errors.some((e) => e.includes("schemaType"))).toBe(true);
    }
  });

  it("gates visibility across hosts (exact/port/profile), locales, enabled, and featureToggle matrix", () => {
    const hostSection = {
      id: "xc-only",
      type: "hero.orbit",
      enabled: true,
      visibility: { hosts: ["xconnect.svc.plus"] },
      props: {},
    };
    expect(isSectionVisible(hostSection, { host: "xconnect.svc.plus", locale: "zh" })).toBe(true);
    expect(isSectionVisible(hostSection, { host: "XCONNECT.SVC.PLUS:443", locale: "en" })).toBe(true);
    expect(isSectionVisible(hostSection, { host: "console.svc.plus", locale: "zh" })).toBe(false);
    expect(isSectionVisible(hostSection, { host: null, locale: "zh" })).toBe(false);

    const toggleSection = {
      id: "ai-agg",
      type: "verify.strip",
      enabled: true,
      visibility: {
        featureToggle: {
          category: "xconnect",
          feature: "ai_aggregator", // channel: develop (true in uat, false in prod)
          envVar: "NEXT_PUBLIC_HM_PARITY_FLAG",
        },
      },
      props: {},
    };
    expect(isSectionVisible(toggleSection, { locale: "zh", env: "uat" })).toBe(true);
    expect(isSectionVisible(toggleSection, { locale: "zh", env: "prod" })).toBe(false);

    vi.stubEnv("NEXT_PUBLIC_HM_PARITY_FLAG", "1");
    expect(isSectionVisible(toggleSection, { locale: "zh", env: "prod" })).toBe(true);

    vi.stubEnv("NEXT_PUBLIC_HM_PARITY_FLAG", "0");
    expect(isSectionVisible(toggleSection, { locale: "zh", env: "uat" })).toBe(false);

    // Invalid env value falls through to feature-toggles.json matrix
    vi.stubEnv("NEXT_PUBLIC_HM_PARITY_FLAG", "maybe");
    expect(isSectionVisible(toggleSection, { locale: "zh", env: "uat" })).toBe(true);
    expect(isSectionVisible(toggleSection, { locale: "zh", env: "prod" })).toBe(false);
  });

  it("selects brand.json vs xconnect.json by host and falls back cleanly for unknown hosts", () => {
    const brandHosts = [
      null,
      undefined,
      "",
      "xworktech.com",
      "www.svc.plus",
      "console.svc.plus",
      "xworkmate.svc.plus",
      "xconnect-zero.svc.plus",
      "openplatform.svc.plus",
      "unknown-selfhost.internal:8443",
    ];
    for (const host of brandHosts) {
      expect(resolveHomepageManifestForHost(host).manifest.templateId).toBe("brand-guided-v1");
    }
    expect(resolveHomepageManifestForHost("xconnect.svc.plus").manifest.templateId).toBe(
      "xconnect-landing-v1",
    );
    expect(getHomepageManifest("openplatform").templateId).toBe("brand-guided-v1");
    expect(getHomepageManifest("xconnect").templateId).toBe("xconnect-landing-v1");
  });

  it("validates parseHomeQuery intents strictly against the resolved manifest", () => {
    const brandIntents = getManifestIntentIds(DEFAULT_HOMEPAGE_MANIFEST);
    const xconnectIntents = getManifestIntentIds(XCONNECT_HOMEPAGE_MANIFEST);

    expect(parseHomeQuery({ intent: "xworkmate", utm_source: "gh" }, brandIntents)).toEqual({
      initialIntent: "xworkmate",
      campaign: "utm_source=gh",
    });
    expect(parseHomeQuery({ focus: "xworkmate" }, xconnectIntents).initialIntent).toBeUndefined();
    expect(parseHomeQuery({ focus: "xconnect" }, xconnectIntents).initialIntent).toBe("xconnect");
    expect(parseHomeQuery({ intent: "../evil" }, brandIntents).initialIntent).toBeUndefined();
    expect(parseHomeQuery({ intent: "XConnect" }, brandIntents).initialIntent).toBeUndefined();
  });

  it("extracts inline JSON-LD for both manifests, honors emitJsonLd=false, and escapes '<'", () => {
    const brandRender = render(
      <PageTemplateRenderer
        manifest={DEFAULT_HOMEPAGE_MANIFEST}
        locale="en"
        host="xworktech.com"
      />,
    );
    const brandScripts = Array.from(
      brandRender.container.querySelectorAll('script[type="application/ld+json"]'),
    ).map((el) => JSON.parse(el.textContent ?? "{}"));
    const brandItemList = brandScripts.find((s) => s["@type"] === "ItemList");
    const brandFaq = brandScripts.find((s) => s["@type"] === "FAQPage");
    expect(brandItemList).toBeDefined();
    expect(brandFaq).toBeDefined();
    expect(brandItemList.itemListElement[0].item.url).toBe("https://xworktech.com/products/xworkmate");
    expect(brandItemList.itemListElement[3].item["@type"]).toBe("SoftwareSourceCode");
    cleanup();

    const xcRender = render(
      <PageTemplateRenderer
        manifest={XCONNECT_HOMEPAGE_MANIFEST}
        locale="zh"
        host="xconnect.svc.plus"
      />,
    );
    const xcScripts = Array.from(
      xcRender.container.querySelectorAll('script[type="application/ld+json"]'),
    ).map((el) => JSON.parse(el.textContent ?? "{}"));
    const xcItemList = xcScripts.find((s) => s["@type"] === "ItemList");
    expect(xcItemList.itemListElement).toHaveLength(1);
    expect(xcItemList.itemListElement[0].item.url).toBe("https://xconnect.svc.plus/products/xconnect");
    cleanup();

    const xssSection = defineHomepageSection<{ text: string }>({
      type: "custom.xss",
      version: "1.0.0",
      supportsStaticExport: true,
      jsonLdExtractor: (props) => ({ "@type": "Thing", name: props.text }),
      component: ({ props }) => <div>{props.text}</div>,
    });
    const xssRegistry = createHomepageSectionRegistry([xssSection]);
    const xssManifest: HomepageManifest = {
      templateId: "xss-v1",
      surfaceKey: "console",
      version: "1.0.0",
      sections: [
        {
          id: "x1",
          type: "custom.xss",
          enabled: true,
          props: { text: "</script><script>alert(1)</script>" },
        },
      ],
    };
    const xssRender = render(
      <PageTemplateRenderer manifest={xssManifest} registry={xssRegistry} />,
    );
    const rawHtml =
      xssRender.container.querySelector('script[type="application/ld+json"]')
        ?.innerHTML ?? "";
    expect(rawHtml).not.toContain("</script>");
    expect(rawHtml).toContain("\\u003c/script>");
    cleanup();

    const suppressedManifest: HomepageManifest = {
      ...XCONNECT_HOMEPAGE_MANIFEST,
      sections: XCONNECT_HOMEPAGE_MANIFEST.sections.map((section) =>
        section.type === "faq.hairline" || section.type === "product.catalog"
          ? { ...section, props: { ...section.props, emitJsonLd: false } }
          : section,
      ),
    };
    const suppressedRender = render(<PageTemplateRenderer manifest={suppressedManifest} />);
    expect(
      suppressedRender.container.querySelectorAll('script[type="application/ld+json"]'),
    ).toHaveLength(0);
  });

  it("skips non-static sections when CONTENT_LANGUAGE_MODE is static", () => {
    vi.stubEnv("CONTENT_LANGUAGE_MODE", "static");
    const dynamicOnly = defineHomepageSection<Record<string, unknown>>({
      type: "dynamic.widget",
      version: "1.0.0",
      supportsStaticExport: false,
      component: () => <div data-testid="dynamic-widget">SSR only</div>,
    });
    const staticOk = defineHomepageSection<Record<string, unknown>>({
      type: "static.widget",
      version: "1.0.0",
      supportsStaticExport: true,
      component: () => <div data-testid="static-widget">Static safe</div>,
    });
    const registry = createHomepageSectionRegistry([dynamicOnly, staticOk]);
    const manifest: HomepageManifest = {
      templateId: "static-check-v1",
      surfaceKey: "console",
      version: "1.0.0",
      sections: [
        { id: "d1", type: "dynamic.widget", enabled: true, props: {} },
        { id: "s1", type: "static.widget", enabled: true, props: {} },
      ],
    };

    render(<PageTemplateRenderer manifest={manifest} registry={registry} />);
    expect(screen.queryByTestId("dynamic-widget")).toBeNull();
    expect(screen.getByTestId("static-widget")).toBeInTheDocument();
  });

  it("wires HomePageView footer branding by surface and keeps GuidedHomeSections shim working", () => {
    render(<HomePageView host="xworktech.com" />);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("XWork Technologies");
    cleanup();

    render(<HomePageView host="xconnect.svc.plus" />);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("XConnect");
    expect(screen.getByRole("region", { name: "合规与支持链接" })).toBeVisible();
    cleanup();

    const shim = render(<GuidedHomeSections />);
    expect(
      shim.container.querySelector('[data-homepage-template="brand-guided-v1"]'),
    ).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("开放的 AI 工作空间");
  });

  it.each([
    { language: "zh" as const, downloads: "下载中心", pricing: "定价", ebooks: "电子书" },
    { language: "en" as const, downloads: "Downloads", pricing: "Pricing", ebooks: "Ebooks" },
  ])("consolidates the $language brand links in the footer", ({ language, downloads, pricing, ebooks }) => {
    languageState.language = language;
    render(<HomePageView host="xworktech.com" />);

    const main = within(screen.getByRole("main"));
    const footer = within(screen.getByRole("contentinfo"));
    expect(main.queryByRole("region", { name: /公司与合规信息|Company & compliance/ })).toBeNull();
    for (const [name, href] of [
      [downloads, "/download"],
      [pricing, "/prices"],
      [ebooks, "/ebooks"],
      ["support@xworktech.com", "/contact"],
      ["shipyard-kit", "https://github.com/shipyard-kit"],
      ["shipyard-products", "https://github.com/shipyard-products"],
      ["shipyard-platform", "https://github.com/shipyard-platform"],
    ]) {
      expect(footer.getByRole("link", { name })).toHaveAttribute("href", href);
    }
  });
});
