export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import {
  filterAllowedModels,
  validateCreateVirtualKeyPayload,
  validateUpdateVirtualKeyPayload,
} from "@extensions/builtin/user-center/lib/ai-gateway-admin";
import { evaluateAccountAdminAccess } from "@server/account/adminAccess";
import { getAccountSession } from "@server/account/session";
import {
  callGateway,
  deleteTenantKeys,
  generateTenantKey,
  readGatewayConfig,
  updateTenantKey,
} from "@server/ai-gateway/adminClient";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

function extractModelIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return filterAllowedModels(raw.map((item) => String(item ?? "")));
  }
  if (raw && typeof raw === "object" && "data" in raw) {
    const data = (raw as { data?: unknown }).data;
    if (Array.isArray(data)) {
      return filterAllowedModels(
        data
          .map((item) =>
            item && typeof item === "object" && "id" in item
              ? String((item as { id?: unknown }).id ?? "")
              : typeof item === "string"
                ? item
                : "",
          )
          .filter(Boolean),
      );
    }
  }
  return [];
}

export async function GET(request: NextRequest) {
  const session = await getAccountSession(request);
  if (!session.user || !session.token) {
    return privateJson({ error: "unauthenticated" }, 401);
  }
  const access = await evaluateAccountAdminAccess(session.user, {
    roles: ["admin", "operator"],
  });
  if (!access.allowed) {
    return privateJson({ error: access.reason ?? "forbidden" }, 403);
  }

  const config = readGatewayConfig();
  if (!config) {
    return privateJson(
      { ok: false, configured: false, error: "gateway_not_configured" },
      503,
    );
  }

  const url = new URL(request.url);
  const op = url.searchParams.get("op") || "overview";
  const tenantId = url.searchParams.get("tenant_id")?.trim() || "";

  if (op === "user_info") {
    const query = tenantId
      ? `?tenant_id=${encodeURIComponent(tenantId)}`
      : "?tenant_id=demo-shared";
    const resp = await callGateway(config, "GET", `/user/info${query}`);
    return privateJson(
      resp.ok ? { ok: true, data: resp.data } : { ok: false, error: resp.error },
      resp.status,
    );
  }

  if (op === "spend_logs") {
    const limitRaw = Number(url.searchParams.get("limit") || "50");
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), 200) : 50;
    const params = new URLSearchParams({ limit: String(limit) });
    if (tenantId) params.set("tenant_id", tenantId);
    const resp = await callGateway(config, "GET", `/spend/logs?${params.toString()}`);
    return privateJson(
      resp.ok ? { ok: true, data: resp.data } : { ok: false, error: resp.error },
      resp.status,
    );
  }

  if (op === "models") {
    const resp = await callGateway(config, "GET", "/v1/models");
    return privateJson(
      resp.ok
        ? { ok: true, data: extractModelIds(resp.data) }
        : { ok: false, error: resp.error },
      resp.status,
    );
  }

  const [health, demoInfo, logs, modelsResp] = await Promise.all([
    callGateway(config, "GET", "/health"),
    callGateway(config, "GET", `/user/info?tenant_id=${encodeURIComponent(tenantId || "demo-shared")}`),
    callGateway(config, "GET", `/spend/logs?limit=25${tenantId ? `&tenant_id=${encodeURIComponent(tenantId)}` : ""}`),
    callGateway(config, "GET", "/v1/models"),
  ]);

  return privateJson(
    {
      ok: true,
      configured: true,
      noClaudePolicy: true,
      health: health.ok ? health.data : null,
      healthError: health.ok ? null : health.error,
      models: modelsResp.ok ? extractModelIds(modelsResp.data) : [],
      tenantInfo: demoInfo.ok ? demoInfo.data : null,
      spendLogs: logs.ok && Array.isArray(logs.data) ? logs.data : [],
    },
    200,
  );
}

export async function POST(request: NextRequest) {
  const session = await getAccountSession(request);
  if (!session.user || !session.token) {
    return privateJson({ error: "unauthenticated" }, 401);
  }
  const access = await evaluateAccountAdminAccess(session.user, {
    roles: ["admin"],
  });
  if (!access.allowed) {
    return privateJson({ error: access.reason ?? "forbidden" }, 403);
  }

  const config = readGatewayConfig();
  if (!config) {
    return privateJson(
      { ok: false, configured: false, error: "gateway_not_configured" },
      503,
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") {
    return privateJson({ ok: false, error: "invalid_action" }, 400);
  }

  if (body.action === "generate_key") {
    const validated = validateCreateVirtualKeyPayload(body);
    if (!validated.ok || !validated.data) {
      return privateJson({ ok: false, error: validated.error ?? "invalid_body" }, 400);
    }
    const resp = await generateTenantKey(config, validated.data);
    return privateJson(
      resp.ok ? { ok: true, data: resp.data } : { ok: false, error: resp.error },
      resp.status,
    );
  }

  if (body.action === "update_key") {
    const validated = validateUpdateVirtualKeyPayload(body);
    if (!validated.ok || !validated.data) {
      return privateJson({ ok: false, error: validated.error ?? "invalid_body" }, 400);
    }
    const resp = await updateTenantKey(config, validated.data);
    return privateJson(
      resp.ok ? { ok: true, data: resp.data } : { ok: false, error: resp.error },
      resp.status,
    );
  }

  if (body.action === "delete_key") {
    const keys = Array.isArray(body.keys)
      ? body.keys.map((k) => String(k ?? "").trim()).filter(Boolean)
      : [];
    if (keys.length === 0) {
      return privateJson({ ok: false, error: "keys_required" }, 400);
    }
    const resp = await deleteTenantKeys(config, keys);
    return privateJson(
      resp.ok ? { ok: true, data: resp.data } : { ok: false, error: resp.error },
      resp.status,
    );
  }

  return privateJson({ ok: false, error: "unknown_action" }, 400);
}
