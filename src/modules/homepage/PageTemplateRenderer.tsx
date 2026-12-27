"use client";

import type { CSSProperties, ReactNode } from "react";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { HomepageSectionRegistry } from "./registry";
import type {
  HomepageLocale,
  HomepageManifest,
  HomepageThemeTokens,
} from "./schema";
import { createDefaultHomepageSectionRegistry } from "./sections";
import { isSectionVisible } from "./visibility";

export interface PageTemplateRendererProps {
  readonly manifest: HomepageManifest;
  readonly registry?: HomepageSectionRegistry;
  readonly locale?: HomepageLocale;
  readonly host?: string | null;
  readonly campaign?: string;
  readonly initialIntent?: string;
  readonly slots?: Readonly<Record<string, ReactNode>>;
  readonly className?: string;
}

function buildThemeStyle(
  tokens: HomepageThemeTokens | undefined,
): CSSProperties | undefined {
  if (!tokens) return undefined;
  const style: Record<string, string> = {};
  if (tokens.primary) style["--hm-primary"] = tokens.primary;
  if (tokens.gradientFrom) style["--hm-gradient-from"] = tokens.gradientFrom;
  if (tokens.gradientTo) style["--hm-gradient-to"] = tokens.gradientTo;
  if (tokens.radius) style["--hm-radius"] = tokens.radius;
  return Object.keys(style).length > 0 ? (style as CSSProperties) : undefined;
}

function resolveSectionSlots(
  slotOverrides: Readonly<Record<string, string>> | undefined,
  allowedSlots: readonly string[] | undefined,
  availableSlots: Readonly<Record<string, ReactNode>> | undefined,
): Readonly<Record<string, ReactNode>> | undefined {
  if (!slotOverrides || !availableSlots) return undefined;
  const allowed = allowedSlots ? new Set(allowedSlots) : null;
  const resolved: Record<string, ReactNode> = {};
  for (const [slotName, slotKey] of Object.entries(slotOverrides)) {
    if (allowed && !allowed.has(slotName)) continue;
    const node = availableSlots[slotKey];
    if (node !== undefined) {
      resolved[slotName] = node;
    }
  }
  return Object.keys(resolved).length > 0 ? resolved : undefined;
}

const defaultRegistry = createDefaultHomepageSectionRegistry();

export default function PageTemplateRenderer({
  manifest,
  registry = defaultRegistry,
  locale: localeOverride,
  host = null,
  campaign = "",
  initialIntent,
  slots,
  className = "bg-white text-[#0F172A]",
}: PageTemplateRendererProps) {
  const { language } = useLanguage();
  const locale: HomepageLocale =
    localeOverride ?? (language === "en" ? "en" : "zh");
  const isStaticExport = process.env.CONTENT_LANGUAGE_MODE === "static";

  const renderedEntries = manifest.sections
    .filter((section) => isSectionVisible(section, { host, locale }))
    .map((section) => {
      const definition = registry.get(section.type);
      if (!definition) return null;
      if (isStaticExport && !definition.supportsStaticExport) return null;
      return { section, definition };
    })
    .filter(
      (
        entry,
      ): entry is NonNullable<typeof entry> => entry !== null,
    );

  const jsonLdPayloads = renderedEntries
    .map(({ section, definition }) =>
      definition.jsonLdExtractor
        ? definition.jsonLdExtractor(section.props, locale, { host })
        : null,
    )
    .filter(
      (payload): payload is Record<string, unknown> => payload !== null,
    );

  return (
    <div
      className={className}
      data-homepage-template={manifest.templateId}
      data-homepage-surface={manifest.surfaceKey}
      style={buildThemeStyle(manifest.themeTokens)}
    >
      {jsonLdPayloads.map((payload, idx) => (
        <script
          key={`jsonld-${idx}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(payload).replace(/</g, "\\u003c"),
          }}
        />
      ))}

      {renderedEntries.map(({ section, definition }) => {
        const Component = definition.component;
        const sectionSlots = resolveSectionSlots(
          section.slotOverrides,
          definition.allowedSlots,
          slots,
        );
        return (
          <Component
            key={section.id}
            id={section.id}
            props={section.props}
            locale={locale}
            host={host}
            campaign={campaign}
            initialIntent={initialIntent}
            themeTokens={manifest.themeTokens}
            slots={sectionSlots}
          />
        );
      })}
    </div>
  );
}
