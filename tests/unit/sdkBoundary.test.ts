// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("keeps known telemetry SDKs out of Node startup and both client entrypoints", () => {
  for (const file of [
    "Dockerfile", "Dockerfile.frontend-server", "scripts/start-all-in-one.sh",
    "instrumentation.ts", "src/server/observability.ts", "src/app/layout.tsx",
    "src/components/analytics/GuanceBypass.tsx", "static-dashboard/app/layout.tsx",
    "yarn.lock",
  ]) {
    expect(readFileSync(file, "utf8"), file).not.toMatch(
      /dd-trace|ddtrace-preload|@datadog\/|@vercel\/analytics|@giscus\/react|dataflux-rum|googletagmanager\.com|cloudflareinsights\.com/i,
    );
  }
});
