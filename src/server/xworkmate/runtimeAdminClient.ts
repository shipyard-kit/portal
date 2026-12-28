import {
  DSH_BUILTIN_PLUGIN_MATRIX,
  DSH_KERNEL_BASELINE,
  FORBIDDEN_HOST_SERVICES,
  JUICEFS_STORAGE_CONTRACT,
  REMOTE_DESKTOP_SYSTEMD_SERVICES,
  evaluateRuntimeCompliance,
  summarizePluginMatrix,
  type GatewayWiringStatus,
  type RuntimeProbeResult,
  type RuntimeSnapshotResponse,
} from "@extensions/builtin/user-center/lib/xworkmate-runtime-admin";
import { callGateway, readGatewayConfig } from "@server/ai-gateway/adminClient";

const DEFAULT_RUNTIME_BASE_URL = "https://xworkmate-remote-desktop.svc.plus";
const DEFAULT_TIMEOUT_MS = 4000;

export function resolveRuntimeBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const candidate = (
    env.XWORKMATE_REMOTE_DESKTOP_URL ||
    env.BRIDGE_SERVER_URL ||
    DEFAULT_RUNTIME_BASE_URL
  ).trim();
  if (!candidate || /[\u0000-\u001f\u007f\\]/.test(candidate)) {
    return DEFAULT_RUNTIME_BASE_URL;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.username || parsed.password) {
      return DEFAULT_RUNTIME_BASE_URL;
    }
    const isLoopback =
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    const isAllowedSvcPlus =
      parsed.protocol === "https:" &&
      (parsed.hostname === "xworkmate-remote-desktop.svc.plus" ||
        parsed.hostname.endsWith(".svc.plus"));
    if (!isLoopback && !isAllowedSvcPlus) {
      return DEFAULT_RUNTIME_BASE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_RUNTIME_BASE_URL;
  }
}

function readHeader(res: Response, name: string): string | null {
  const val = res.headers.get(name)?.trim();
  return val ? val.slice(0, 64) : null;
}

async function runSingleProbe(
  spec: {
    id: string;
    label: string;
    url: string;
    evaluate: (res: Response) => Promise<Partial<RuntimeProbeResult> & { ok: boolean; detail: string }>;
  },
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<RuntimeProbeResult> {
  const start = Date.now();
  try {
    const res = await fetchImpl(spec.url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json, text/plain, */*" },
    });
    const latencyMs = Math.max(0, Date.now() - start);
    const extra = await spec.evaluate(res);
    return {
      id: spec.id,
      label: spec.label,
      url: spec.url,
      statusCode: res.status,
      latencyMs,
      fluxgateUpstream: readHeader(res, "x-fluxgate-upstream"),
      fluxgateFallback: readHeader(res, "x-fluxgate-fallback"),
      ...extra,
    };
  } catch {
    return {
      id: spec.id,
      label: spec.label,
      url: spec.url,
      ok: false,
      statusCode: null,
      latencyMs: Math.max(0, Date.now() - start),
      detail: "unreachable",
      fluxgateUpstream: null,
      fluxgateFallback: null,
    };
  }
}

async function probeGatewayStatus(
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch,
): Promise<GatewayWiringStatus> {
  const config = readGatewayConfig(env);
  if (!config) {
    return {
      configured: false,
      healthy: false,
      statusCode: null,
      baseUrlHost: null,
      error: "gateway_not_configured",
    };
  }
  let baseUrlHost: string | null = null;
  try {
    const parsed = new URL(config.baseUrl);
    baseUrlHost = `${parsed.host}${parsed.pathname === "/" ? "" : parsed.pathname}`;
  } catch {
    baseUrlHost = null;
  }
  const health = await callGateway(config, "GET", "/health", undefined, fetchImpl);
  return {
    configured: true,
    healthy: health.ok,
    statusCode: health.status,
    baseUrlHost,
    error: health.ok ? null : health.error ?? "gateway_unhealthy",
  };
}

export async function probeXWorkmateRuntime(options?: {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<RuntimeSnapshotResponse> {
  const env = options?.env ?? process.env;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const hostUrl = resolveRuntimeBaseUrl(env);

  const probeSpecs = [
    {
      id: "fluxgate-health",
      label: "Fluxgate (:443)",
      url: `${hostUrl}/healthz`,
      evaluate: async (res: Response) => ({
        ok: res.status === 200,
        detail: res.status === 200 ? "ok" : `HTTP ${res.status}`,
      }),
    },
    {
      id: "bridge-ping",
      label: "XWorkmate Bridge (:8787)",
      url: `${hostUrl}/api/ping`,
      evaluate: async (res: Response) => ({
        ok: res.status === 200 || res.status === 401,
        authEnforced: res.status === 401,
        detail:
          res.status === 401
            ? "auth_enforced (401)"
            : res.status === 200
              ? "reachable (200)"
              : `HTTP ${res.status}`,
      }),
    },
    {
      id: "ai-desktop-auth",
      label: "AI Desktop (:8090)",
      url: `${hostUrl}/api/v1/auth/status`,
      evaluate: async (res: Response) => {
        if (res.status !== 200) {
          return { ok: false, tokenLeakFree: true, detail: `HTTP ${res.status}` };
        }
        const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (!json) {
          return { ok: true, tokenLeakFree: true, detail: "ok (non-json)" };
        }
        const tokenLeakFree = !("xrd_token" in json) && !("XRD_TOKEN" in json);
        const accountsEnabled = Boolean(json.accounts_enabled);
        return {
          ok: tokenLeakFree,
          tokenLeakFree,
          accountsEnabled,
          detail: tokenLeakFree
            ? `accounts_enabled=${String(accountsEnabled)}`
            : "token_leak_detected",
        };
      },
    },
    {
      id: "openapi",
      label: "OpenAPI Schema",
      url: `${hostUrl}/api/v1/openapi.json`,
      evaluate: async (res: Response) => ({
        ok: res.status === 200,
        detail: res.status === 200 ? "schema_ok" : `HTTP ${res.status}`,
      }),
    },
  ];

  const [probes, gateway] = await Promise.all([
    Promise.all(probeSpecs.map((spec) => runSingleProbe(spec, fetchImpl, timeoutMs))),
    probeGatewayStatus(env, fetchImpl),
  ]);

  return {
    ok: true,
    checkedAt: new Date().toISOString(),
    hostUrl,
    kernel: DSH_KERNEL_BASELINE,
    probes,
    gateway,
    compliance: evaluateRuntimeCompliance(probes),
    storage: JUICEFS_STORAGE_CONTRACT,
    services: REMOTE_DESKTOP_SYSTEMD_SERVICES,
    forbiddenServices: FORBIDDEN_HOST_SERVICES,
    pluginSummary: summarizePluginMatrix(DSH_BUILTIN_PLUGIN_MATRIX),
  };
}
