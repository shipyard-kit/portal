import type {
  CreateVirtualKeyInput,
  UpdateVirtualKeyInput,
} from "@extensions/builtin/user-center/lib/ai-gateway-admin";

export interface GatewayClientConfig {
  baseUrl: string;
  masterKey: string;
}

export function readGatewayConfig(
  env: Record<string, string | undefined> = process.env,
): GatewayClientConfig | null {
  const baseUrl = (
    env.LITELLM_RS_BASE_URL ||
    env.XWORKMATE_LLM_GATEWAY_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const masterKey = (env.LITELLM_RS_MASTER_KEY || "").trim();
  if (!baseUrl || !masterKey) {
    return null;
  }
  return { baseUrl, masterKey };
}

export interface GatewayResponse<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function callGateway<T = unknown>(
  config: GatewayClientConfig,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  fetchImpl: typeof fetch = fetch,
): Promise<GatewayResponse<T>> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.masterKey}`,
    Accept: "application/json",
  };
  let payload: string | undefined;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  try {
    const res = await fetchImpl(`${config.baseUrl}${path}`, {
      method,
      headers,
      body: payload,
      cache: "no-store",
    });
    const parsed = (await res.json().catch(() => null)) as T | { error?: { message?: string; code?: string } } | null;
    if (!res.ok) {
      const errObj = parsed && typeof parsed === "object" ? (parsed as { error?: { message?: string; code?: string } }).error : undefined;
      return {
        ok: false,
        status: res.status,
        error: errObj?.code || errObj?.message || `gateway_http_${res.status}`,
      };
    }
    return {
      ok: true,
      status: res.status,
      data: parsed as T,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      error: "gateway_unreachable",
    };
  }
}

export function generateTenantKey(
  config: GatewayClientConfig,
  input: CreateVirtualKeyInput,
  fetchImpl: typeof fetch = fetch,
) {
  return callGateway(config, "POST", "/key/generate", input, fetchImpl);
}

export function updateTenantKey(
  config: GatewayClientConfig,
  input: UpdateVirtualKeyInput,
  fetchImpl: typeof fetch = fetch,
) {
  return callGateway(config, "POST", "/key/update", input, fetchImpl);
}

export function deleteTenantKeys(
  config: GatewayClientConfig,
  keys: string[],
  fetchImpl: typeof fetch = fetch,
) {
  return callGateway(config, "POST", "/key/delete", { keys }, fetchImpl);
}
