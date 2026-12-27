export { default as PageTemplateRenderer } from "./PageTemplateRenderer";
export type { PageTemplateRendererProps } from "./PageTemplateRenderer";
export {
  createHomepageSectionRegistry,
  defineHomepageSection,
} from "./registry";
export type {
  AnyHomepageSectionDefinition,
  HomepageJsonLdContext,
  HomepageSectionComponentProps,
  HomepageSectionDefinition,
  HomepageSectionRegistry,
} from "./registry";
export {
  assertHomepageManifest,
  HOMEPAGE_LOCALES,
  pickLocalizedText,
  VALID_SURFACE_KEYS,
  validateHomepageManifest,
} from "./schema";
export type {
  HomepageLocale,
  HomepageManifest,
  HomepageSectionInstance,
  HomepageSeoConfig,
  HomepageThemeTokens,
  LocalizedText,
  SectionFeatureToggle,
  SectionVisibility,
  ValidationResult,
} from "./schema";
export {
  DEFAULT_HOMEPAGE_MANIFEST,
  getHomepageManifest,
  getManifestIntentIds,
  HOMEPAGE_TEMPLATES,
  resolveHomepageManifestForHost,
  XCONNECT_HOMEPAGE_MANIFEST,
} from "./templates";
export { isSectionVisible } from "./visibility";
export type { SectionVisibilityContext } from "./visibility";
export {
  BUILTIN_HOMEPAGE_SECTIONS,
  createDefaultHomepageSectionRegistry,
} from "./sections";
