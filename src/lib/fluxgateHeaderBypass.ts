import type { DatafluxRumGlobal } from "./guanceBypass";

/**
 * FluxGate hybrid_proxy 响应头旁路记录器 — 默认关闭、失败开放（fail-open）、零业务阻断。
 *
 * 仅读取 `X-Fluxgate-Upstream` 与 `X-Fluxgate-Fallback` 两个非敏感路由观测头，
 * 将 pathname（剥离 origin/query/hash）+ 上游命中结果写入有界内存环缓存并可选上报 DATAFLUX_RUM。
 */

export type FluxgateHeaderObservation = {
  routePath: string;
  upstream: string;
  fallback: string;
  status: number;
  observedAt: string;
};

const MAX_PATH_LENGTH = 120;
const MAX_HEADER_LENGTH = 64;
const DEFAULT_MAX_ENTRIES = 20;

function sanitizeHeaderValue(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, MAX_HEADER_LENGTH);
}

function sanitizeRoutePath(inputUrl: string): string {
  const trimmed = inputUrl.trim();
  if (!trimmed) return "/";
  try {
    const parsed = new URL(trimmed, "https://local.invalid");
    const pathname = parsed.pathname || "/";
    return pathname.slice(0, MAX_PATH_LENGTH);
  } catch {
    const withoutQuery = trimmed.split("?")[0]?.split("#")[0] ?? "/";
    const normalized = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
    return normalized.slice(0, MAX_PATH_LENGTH);
  }
}

export function extractFluxgateObservation(
  inputUrl: string,
  response: Pick<Response, "headers" | "status">,
  now: () => string = () => new Date().toISOString(),
): FluxgateHeaderObservation | null {
  try {
    const rawUpstream = response.headers.get("x-fluxgate-upstream");
    const rawFallback = response.headers.get("x-fluxgate-fallback");
    const hasUpstream = Boolean(rawUpstream && rawUpstream.trim());
    const hasFallback = Boolean(rawFallback && rawFallback.trim());
    if (!hasUpstream && !hasFallback) {
      return null;
    }
    return {
      routePath: sanitizeRoutePath(inputUrl),
      upstream: sanitizeHeaderValue(rawUpstream, "unknown"),
      fallback: sanitizeHeaderValue(rawFallback, "none"),
      status: response.status,
      observedAt: now(),
    };
  } catch {
    return null;
  }
}

function resolveInputUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (typeof URL !== "undefined" && input instanceof URL) return input.toString();
  if (input && typeof input === "object" && "url" in input && typeof input.url === "string") {
    return input.url;
  }
  return "";
}

function emitRumObservation(
  rumClient: DatafluxRumGlobal | null | undefined,
  obs: FluxgateHeaderObservation,
): void {
  if (!rumClient) return;
  try {
    rumClient.setGlobalContextProperty?.("fluxgate_upstream", obs.upstream);
    rumClient.setGlobalContextProperty?.("fluxgate_fallback", obs.fallback);
    rumClient.addAction?.("fluxgate_route_observed", {
      route_path: obs.routePath,
      fluxgate_upstream: obs.upstream,
      fluxgate_fallback: obs.fallback,
      http_status: obs.status,
    });
  } catch {
    // Observability must never interrupt product flows.
  }
}

export function installFluxgateHeaderBypass(options: {
  targetWindow: Window;
  getRumClient?: () => DatafluxRumGlobal | null | undefined;
  rumClient?: DatafluxRumGlobal | null;
  maxEntries?: number;
  now?: () => string;
}): {
  uninstall: () => void;
  getObservations: () => readonly FluxgateHeaderObservation[];
} {
  const { targetWindow, maxEntries = DEFAULT_MAX_ENTRIES, now } = options;
  const originalFetch = targetWindow.fetch;
  const observations: FluxgateHeaderObservation[] = [];

  if (typeof originalFetch !== "function") {
    return {
      uninstall: () => {},
      getObservations: () => [],
    };
  }

  const limit = Number.isFinite(maxEntries) && maxEntries > 0 ? Math.floor(maxEntries) : DEFAULT_MAX_ENTRIES;

  const wrappedFetch: typeof fetch = function fluxgateObservedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const requestPromise = originalFetch.call(targetWindow, input, init);
    return requestPromise.then((response) => {
      try {
        const obs = extractFluxgateObservation(resolveInputUrl(input), response, now);
        if (obs) {
          observations.push(obs);
          if (observations.length > limit) {
            observations.splice(0, observations.length - limit);
          }
          const rum = options.getRumClient ? options.getRumClient() : options.rumClient;
          emitRumObservation(rum, obs);
        }
      } catch {
        // Fail-open: never disturb fetch responses.
      }
      return response;
    });
  };

  targetWindow.fetch = wrappedFetch;

  return {
    uninstall: () => {
      if (targetWindow.fetch === wrappedFetch) {
        targetWindow.fetch = originalFetch;
      }
    },
    getObservations: () => [...observations],
  };
}
