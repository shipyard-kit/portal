import {
  isUserCenterFeatureEnabled,
  resolveRuntimeEnvironment,
  type RuntimeEnvironment,
} from "@/lib/featureToggles";
import { normalizeHost, resolveHostProfile } from "@/lib/seoHostPolicy";
import type { HomepageLocale, HomepageSectionInstance } from "./schema";

export interface SectionVisibilityContext {
  readonly host?: string | null;
  readonly locale: HomepageLocale;
  readonly env?: RuntimeEnvironment;
}

function parseExplicitToggle(raw: string | undefined): boolean | undefined {
  if (!raw) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "1" || normalized === "true") return true;
  if (normalized === "0" || normalized === "false") return false;
  return undefined;
}

export function isSectionVisible(
  section: HomepageSectionInstance<unknown>,
  context: SectionVisibilityContext,
): boolean {
  if (!section.enabled) {
    return false;
  }

  const visibility = section.visibility;
  if (!visibility) {
    return true;
  }

  if (visibility.locales && !visibility.locales.includes(context.locale)) {
    return false;
  }

  if (visibility.hosts && visibility.hosts.length > 0) {
    const normalizedHost = normalizeHost(context.host);
    const profile = resolveHostProfile(context.host);
    const matchesHost = visibility.hosts.some((candidate) => {
      const normalizedCandidate = normalizeHost(candidate);
      return (
        normalizedCandidate === normalizedHost ||
        normalizedCandidate === profile
      );
    });
    if (!matchesHost) {
      return false;
    }
  }

  if (visibility.featureToggle) {
    const { category, feature, envVar } = visibility.featureToggle;
    if (envVar && typeof process !== "undefined") {
      const override = parseExplicitToggle(process.env[envVar]);
      if (override !== undefined) {
        return override;
      }
    }
    const env = context.env ?? resolveRuntimeEnvironment();
    if (!isUserCenterFeatureEnabled(category, feature, env)) {
      return false;
    }
  }

  return true;
}
