import {
  SURFACE_MANIFESTS,
  type SurfaceKey,
} from "@/config/surface-manifests";

export type HomepageLocale = "zh" | "en";

export const HOMEPAGE_LOCALES: readonly HomepageLocale[] = ["zh", "en"];

export const VALID_SURFACE_KEYS = Object.keys(
  SURFACE_MANIFESTS,
) as readonly SurfaceKey[];

export interface LocalizedText {
  readonly zh: string;
  readonly en: string;
}

export interface SectionFeatureToggle {
  readonly category: string;
  readonly feature: string;
  readonly envVar?: string;
}

export interface SectionVisibility {
  readonly hosts?: readonly string[];
  readonly locales?: readonly HomepageLocale[];
  readonly featureToggle?: SectionFeatureToggle;
}

export interface HomepageThemeTokens {
  readonly primary?: string;
  readonly gradientFrom?: string;
  readonly gradientTo?: string;
  readonly radius?: string;
  readonly brandMarkSrc?: string;
}

export interface HomepageSeoConfig {
  readonly title: LocalizedText;
  readonly description: LocalizedText;
  readonly ogImage?: string;
  readonly jsonLdBuilders?: readonly string[];
}

export interface HomepageSectionInstance<
  TProps = Record<string, unknown>,
> {
  readonly id: string;
  readonly type: string;
  readonly version?: string;
  readonly enabled: boolean;
  readonly visibility?: SectionVisibility;
  readonly props: TProps;
  readonly slotOverrides?: Readonly<Record<string, string>>;
}

export interface HomepageManifest {
  readonly templateId: string;
  readonly surfaceKey: SurfaceKey;
  readonly version: string;
  readonly themeTokens?: HomepageThemeTokens;
  readonly seo?: HomepageSeoConfig;
  readonly sections: readonly HomepageSectionInstance[];
}

export type ValidationResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly errors: readonly string[] };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function isNonEmptyStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString);
}

export function isLocalizedText(value: unknown): value is LocalizedText {
  return (
    isRecord(value) &&
    isNonEmptyString(value.zh) &&
    isNonEmptyString(value.en)
  );
}

export function validateLocalizedText(
  value: unknown,
  path: string,
): string[] {
  if (!isRecord(value)) {
    return [`${path}: expected localized object { zh, en }`];
  }
  const errors: string[] = [];
  if (!isNonEmptyString(value.zh)) {
    errors.push(`${path}.zh: expected non-empty string`);
  }
  if (!isNonEmptyString(value.en)) {
    errors.push(`${path}.en: expected non-empty string`);
  }
  return errors;
}

export function validateOptionalString(
  value: unknown,
  path: string,
): string[] {
  if (value === undefined) return [];
  return typeof value === "string"
    ? []
    : [`${path}: expected string`];
}

export function validateHref(value: unknown, path: string): string[] {
  if (!isNonEmptyString(value)) {
    return [`${path}: expected non-empty href string`];
  }
  const trimmed = value.trim();
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    /^https?:\/\//i.test(trimmed)
  ) {
    return [];
  }
  return [`${path}: href must start with '/', '#', 'http://', or 'https://'`];
}

function validateThemeTokens(
  value: unknown,
  path: string,
): string[] {
  if (value === undefined) return [];
  if (!isRecord(value)) {
    return [`${path}: expected object`];
  }
  const errors: string[] = [];
  for (const key of [
    "primary",
    "gradientFrom",
    "gradientTo",
    "radius",
    "brandMarkSrc",
  ] as const) {
    errors.push(...validateOptionalString(value[key], `${path}.${key}`));
  }
  return errors;
}

function validateSeoConfig(value: unknown, path: string): string[] {
  if (value === undefined) return [];
  if (!isRecord(value)) {
    return [`${path}: expected object`];
  }
  const errors: string[] = [
    ...validateLocalizedText(value.title, `${path}.title`),
    ...validateLocalizedText(value.description, `${path}.description`),
    ...validateOptionalString(value.ogImage, `${path}.ogImage`),
  ];
  if (
    value.jsonLdBuilders !== undefined &&
    !isNonEmptyStringArray(value.jsonLdBuilders)
  ) {
    errors.push(`${path}.jsonLdBuilders: expected array of non-empty strings`);
  }
  return errors;
}

function validateSectionVisibility(
  value: unknown,
  path: string,
): string[] {
  if (value === undefined) return [];
  if (!isRecord(value)) {
    return [`${path}: expected object`];
  }
  const errors: string[] = [];
  if (value.hosts !== undefined && !isNonEmptyStringArray(value.hosts)) {
    errors.push(`${path}.hosts: expected array of non-empty strings`);
  }
  if (value.locales !== undefined) {
    if (
      !Array.isArray(value.locales) ||
      !value.locales.every(
        (loc) => loc === "zh" || loc === "en",
      )
    ) {
      errors.push(`${path}.locales: expected array of 'zh' | 'en'`);
    }
  }
  if (value.featureToggle !== undefined) {
    if (!isRecord(value.featureToggle)) {
      errors.push(`${path}.featureToggle: expected object`);
    } else {
      if (!isNonEmptyString(value.featureToggle.category)) {
        errors.push(`${path}.featureToggle.category: expected non-empty string`);
      }
      if (!isNonEmptyString(value.featureToggle.feature)) {
        errors.push(`${path}.featureToggle.feature: expected non-empty string`);
      }
      errors.push(
        ...validateOptionalString(
          value.featureToggle.envVar,
          `${path}.featureToggle.envVar`,
        ),
      );
    }
  }
  return errors;
}

function validateSlotOverrides(value: unknown, path: string): string[] {
  if (value === undefined) return [];
  if (!isRecord(value)) {
    return [`${path}: expected record of string -> string`];
  }
  const errors: string[] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (!isNonEmptyString(entry)) {
      errors.push(`${path}.${key}: expected non-empty string`);
    }
  }
  return errors;
}

export function validateHomepageManifest(
  raw: unknown,
): ValidationResult<HomepageManifest> {
  if (!isRecord(raw)) {
    return {
      ok: false,
      errors: ["manifest: expected object"],
    };
  }

  const errors: string[] = [];

  if (!isNonEmptyString(raw.templateId)) {
    errors.push("manifest.templateId: expected non-empty string");
  }
  if (
    !isNonEmptyString(raw.surfaceKey) ||
    !VALID_SURFACE_KEYS.includes(raw.surfaceKey as SurfaceKey)
  ) {
    errors.push(
      `manifest.surfaceKey: expected one of ${VALID_SURFACE_KEYS.join(", ")}`,
    );
  }
  if (!isNonEmptyString(raw.version)) {
    errors.push("manifest.version: expected non-empty string");
  }

  errors.push(...validateThemeTokens(raw.themeTokens, "manifest.themeTokens"));
  errors.push(...validateSeoConfig(raw.seo, "manifest.seo"));

  if (!Array.isArray(raw.sections)) {
    errors.push("manifest.sections: expected array");
  } else {
    const seenIds = new Set<string>();
    raw.sections.forEach((section, index) => {
      const path = `manifest.sections[${index}]`;
      if (!isRecord(section)) {
        errors.push(`${path}: expected object`);
        return;
      }
      if (!isNonEmptyString(section.id)) {
        errors.push(`${path}.id: expected non-empty string`);
      } else if (seenIds.has(section.id)) {
        errors.push(`${path}.id: duplicate section id "${section.id}"`);
      } else {
        seenIds.add(section.id);
      }
      if (!isNonEmptyString(section.type)) {
        errors.push(`${path}.type: expected non-empty string`);
      }
      errors.push(...validateOptionalString(section.version, `${path}.version`));
      if (typeof section.enabled !== "boolean") {
        errors.push(`${path}.enabled: expected boolean`);
      }
      errors.push(
        ...validateSectionVisibility(section.visibility, `${path}.visibility`),
      );
      if (!isRecord(section.props)) {
        errors.push(`${path}.props: expected object`);
      }
      errors.push(
        ...validateSlotOverrides(section.slotOverrides, `${path}.slotOverrides`),
      );
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: raw as unknown as HomepageManifest,
  };
}

export function assertHomepageManifest(
  raw: unknown,
  sourceLabel = "HomepageManifest",
): HomepageManifest {
  const result = validateHomepageManifest(raw);
  if (!result.ok) {
    throw new Error(
      `Invalid ${sourceLabel}:\n- ${result.errors.join("\n- ")}`,
    );
  }
  return result.data;
}

export function pickLocalizedText(
  text: LocalizedText,
  locale: HomepageLocale,
): string {
  return locale === "en" ? text.en : text.zh;
}
