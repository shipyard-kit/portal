import { NextRequest, NextResponse } from "next/server";

import {
  evaluateSiteBaseline,
  type BaselineManagedSite,
  type SiteBaselineReport,
} from "@/lib/aiBotPolicyBaseline";
import { BASELINE_MANAGED_SITES } from "@/lib/seoHostPolicy";
import { requireOpsWafAccess } from "@server/waf/auth";

export const dynamic = "force-dynamic";

const PROBE_USER_AGENT = "XWork-SEO-Baseline-Probe/1.0";
const PROBE_TIMEOUT_MS = 8_000;

type ProbeFetchOutcome = {
  status: number | null;
  text: string;
  error?: string;
};

async function probeResource(url: string): Promise<ProbeFetchOutcome> {
  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      headers: {
        "User-Agent": PROBE_USER_AGENT,
      },
    });
    const text = await response.text().catch(() => "");
    return {
      status: response.status,
      text,
    };
  } catch (error) {
    return {
      status: null,
      text: "",
      error: error instanceof Error ? error.message : "probe_fetch_failed",
    };
  }
}

async function inspectManagedSite(
  site: BaselineManagedSite,
): Promise<SiteBaselineReport> {
  const [robotsOutcome, llmsOutcome, homeOutcome] = await Promise.all([
    probeResource(`${site.origin}/robots.txt`),
    probeResource(`${site.origin}/llms.txt`),
    probeResource(`${site.origin}/`),
  ]);

  const errors = [
    robotsOutcome.error ? `robots.txt: ${robotsOutcome.error}` : null,
    llmsOutcome.error ? `llms.txt: ${llmsOutcome.error}` : null,
    homeOutcome.error ? `home: ${homeOutcome.error}` : null,
  ].filter((msg): msg is string => Boolean(msg));

  return evaluateSiteBaseline({
    site,
    robotsStatus: robotsOutcome.status,
    robotsTxt: robotsOutcome.text,
    llmsTxtStatus: llmsOutcome.status,
    llmsTxt: llmsOutcome.text,
    homeStatus: homeOutcome.status,
    homeHtml: homeOutcome.text,
    error: errors.length > 0 ? errors.join("; ") : undefined,
  });
}

export async function GET(request: NextRequest) {
  const auth = await requireOpsWafAccess(request);
  if (!auth.ok) {
    return auth.response;
  }

  // SSRF-safe: ignore any user-supplied URL/query params and inspect only hardcoded managed sites.
  const sites = await Promise.all(
    BASELINE_MANAGED_SITES.map((site) =>
      inspectManagedSite({
        domain: site.domain,
        origin: site.origin,
        label: site.label,
        role: site.role,
      }),
    ),
  );

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    sites,
  });
}
