"use client";

import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export const DEFAULT_XWORKMATE_DSH_URL =
  "https://xworkmate-remote-desktop.svc.plus";

const ALLOWED_DSH_HOST = "xworkmate-remote-desktop.svc.plus";
const ALLOWED_DSH_SUFFIX = ".svc.plus";

type ProfilePayload = {
  target?: { url?: unknown } | null;
  bridgeServerUrl?: unknown;
};

/**
 * Validates that a candidate Cloud DSH workspace URL is strictly HTTPS,
 * free of embedded credentials or control characters, and scoped to
 * xworkmate-remote-desktop.svc.plus or a *.svc.plus subdomain.
 */
export function validateDshWorkspaceUrl(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || /[\\\x00-\x20\x7f]/.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(trimmed);
    const hostname = url.hostname.toLowerCase();
    const isAllowedHost =
      hostname === ALLOWED_DSH_HOST ||
      (hostname.endsWith(ALLOWED_DSH_SUFFIX) &&
        hostname.length > ALLOWED_DSH_SUFFIX.length);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !isAllowedHost
    ) {
      return null;
    }

    return `${url.origin}${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/**
 * Resolves the Cloud DSH URL with strict fail-closed validation:
 * profile candidate -> NEXT_PUBLIC_XWORKMATE_DSH_URL -> DEFAULT_XWORKMATE_DSH_URL.
 */
export function resolveSafeDshWorkspaceUrl(
  candidate?: string | null,
  envDefault: string | undefined = process.env.NEXT_PUBLIC_XWORKMATE_DSH_URL,
): string {
  return (
    validateDshWorkspaceUrl(candidate) ??
    validateDshWorkspaceUrl(envDefault) ??
    DEFAULT_XWORKMATE_DSH_URL
  );
}

function extractProfileWorkspaceUrl(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const data = payload as ProfilePayload;
  // Profile responses expose target.url on resolved bridge targets and
  // bridgeServerUrl on flat profile payloads.
  if (typeof data.target?.url === "string") {
    return data.target.url;
  }
  if (typeof data.bridgeServerUrl === "string") {
    return data.bridgeServerUrl;
  }
  return null;
}

export function DshCloudWorkspaceShell() {
  const fallbackUrl = useMemo(
    () => resolveSafeDshWorkspaceUrl(null),
    [],
  );
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const response = await fetch("/api/xworkmate/profile", {
          credentials: "include",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!active) return;

        if (!response.ok) {
          setResolvedUrl(fallbackUrl);
          return;
        }

        const payload = (await response.json().catch(() => null)) as unknown;
        if (!active) return;

        const candidate = extractProfileWorkspaceUrl(payload);
        setResolvedUrl(resolveSafeDshWorkspaceUrl(candidate));
      } catch {
        if (!active || controller.signal.aborted) return;
        setResolvedUrl(fallbackUrl);
      }
    }

    void loadProfile();

    return () => {
      active = false;
      controller.abort();
    };
  }, [fallbackUrl]);

  const externalHref = resolvedUrl ?? fallbackUrl;

  return (
    <section
      data-testid="dsh-cloud-workspace-shell"
      className="relative flex h-full w-full flex-col overflow-hidden bg-slate-50 dark:bg-surface"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-surface-border dark:bg-surface">
        <span className="text-xs font-medium text-slate-600 dark:text-text-muted">
          XWorkmate Cloud Workspace (DSH)
        </span>
        <a
          href={externalHref}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="dsh-open-external"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-slate-900 dark:text-text-muted dark:hover:text-text"
        >
          <span>独立窗口打开</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="relative min-h-0 flex-1">
        {!iframeLoaded ? (
          <div
            data-testid="dsh-loading-indicator"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600 dark:bg-surface dark:text-text-muted"
          >
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <p className="text-sm">正在连接 XWorkmate Cloud Workspace...</p>
          </div>
        ) : null}

        {resolvedUrl ? (
          <iframe
            data-testid="dsh-workspace-iframe"
            src={resolvedUrl}
            title="XWorkmate Cloud Workspace (DSH)"
            allow="clipboard-read; clipboard-write; microphone"
            className="h-full w-full border-0"
            onLoad={() => setIframeLoaded(true)}
          />
        ) : null}
      </div>
    </section>
  );
}
