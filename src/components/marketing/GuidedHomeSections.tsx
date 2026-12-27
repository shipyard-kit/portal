"use client";

import {
  DEFAULT_HOMEPAGE_MANIFEST,
  PageTemplateRenderer,
} from "@/modules/homepage";

export type OfferingId =
  | "xworkmate"
  | "xconnect"
  | "xconnect-zero"
  | "open-platform";

/**
 * Backward-compatible shim delegating to the declarative HomepageManifest
 * renderer with the default Git-backed brand template (`templates/home/brand.json`).
 */
export default function GuidedHomeSections({
  initialIntent = "xworkmate",
  campaign = "",
}: { initialIntent?: OfferingId | string; campaign?: string } = {}) {
  return (
    <PageTemplateRenderer
      manifest={DEFAULT_HOMEPAGE_MANIFEST}
      initialIntent={initialIntent}
      campaign={campaign}
    />
  );
}
