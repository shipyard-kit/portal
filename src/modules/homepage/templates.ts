import {
  resolveSurfaceManifest,
  type SurfaceKey,
  type SurfaceManifest,
} from "@/config/surface-manifests";
import brandTemplateJson from "../../../templates/home/brand.json";
import xconnectTemplateJson from "../../../templates/home/xconnect.json";
import {
  assertHomepageManifest,
  isNonEmptyString,
  isRecord,
  type HomepageManifest,
} from "./schema";

export const DEFAULT_HOMEPAGE_MANIFEST: HomepageManifest =
  assertHomepageManifest(brandTemplateJson, "templates/home/brand.json");

export const XCONNECT_HOMEPAGE_MANIFEST: HomepageManifest =
  assertHomepageManifest(xconnectTemplateJson, "templates/home/xconnect.json");

/**
 * Git-backed static manifest registry.
 * Both Cloudflare Pages SSG and VPS self-hosted Node standalone SSR bundle
 * these JSON files directly with zero external CMS or Edge KV dependency.
 */
export const HOMEPAGE_TEMPLATES: Partial<Record<SurfaceKey, HomepageManifest>> =
  {
    console: DEFAULT_HOMEPAGE_MANIFEST,
    xconnect: XCONNECT_HOMEPAGE_MANIFEST,
  };

export function getHomepageManifest(surfaceKey: SurfaceKey): HomepageManifest {
  return HOMEPAGE_TEMPLATES[surfaceKey] ?? DEFAULT_HOMEPAGE_MANIFEST;
}

export function resolveHomepageManifestForHost(
  rawHost: string | null | undefined,
): { surface: SurfaceManifest; manifest: HomepageManifest } {
  const surface = resolveSurfaceManifest(rawHost);
  return {
    surface,
    manifest: getHomepageManifest(surface.key),
  };
}

export function extractGoalFinderItemIds(
  props: unknown,
): readonly string[] | undefined {
  if (!isRecord(props) || !Array.isArray(props.items)) {
    return undefined;
  }
  const ids = props.items
    .map((item) =>
      isRecord(item) && isNonEmptyString(item.id) ? item.id : null,
    )
    .filter((id): id is string => id !== null);
  return ids.length > 0 ? ids : undefined;
}

export function getManifestIntentIds(
  manifest: HomepageManifest,
): readonly string[] | undefined {
  for (const section of manifest.sections) {
    const ids = extractGoalFinderItemIds(section.props);
    if (ids) return ids;
  }
  return undefined;
}
