export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import {
  FEATURE_FLAG_VAULT_SUMMARY,
  isValidHyphenatedFlagKey,
  validateSetOverrideInput,
} from "@extensions/builtin/user-center/lib/feature-flags-admin";
import { evaluateAccountAdminAccess } from "@server/account/adminAccess";
import { getAccountSession } from "@server/account/session";
import {
  getBackendReadinessList,
  getHooksTelemetry,
  listFlags,
  loadGFeatureConfigFromEnv,
  refreshFlags,
  rollbackOverride,
  setOverride,
} from "@server/featureFlags/provider";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
}

async function authorizeAdminOrOperator(request: NextRequest) {
  const session = await getAccountSession(request);
  if (!session.user || !session.token) {
    return {
      ok: false as const,
      response: privateJson({ ok: false, error: "unauthenticated" }, 401),
    };
  }
  const access = await evaluateAccountAdminAccess(session.user, {
    roles: ["admin", "operator"],
  });
  if (!access.allowed) {
    return {
      ok: false as const,
      response: privateJson(
        { ok: false, error: access.reason ?? "forbidden" },
        403,
      ),
    };
  }
  return { ok: true as const, user: session.user };
}

export async function GET(request: NextRequest) {
  const auth = await authorizeAdminOrOperator(request);
  if (!auth.ok) {
    return auth.response;
  }

  const config = loadGFeatureConfigFromEnv();
  const actor = auth.user as { id?: string; role?: string };
  const flags = await listFlags({
    targetingKey: actor.id || "admin-console",
    role: actor.role || "admin",
    edition: "cloud-web",
  });

  return privateJson({
    ok: true,
    activeBackend: config.backend,
    provider: {
      backend: config.backend,
      configured: config.configured,
      mode: config.mode,
      environment: config.environment ?? null,
      workspaceId: config.workspaceId ?? FEATURE_FLAG_VAULT_SUMMARY.workspaceId,
    },
    backends: getBackendReadinessList(),
    vaultSummary: FEATURE_FLAG_VAULT_SUMMARY,
    hooksTelemetry: getHooksTelemetry(),
    flags,
  });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeAdminOrOperator(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body || typeof body.action !== "string") {
    return privateJson({ ok: false, error: "invalid_action" }, 400);
  }

  const actor = auth.user as { id?: string; role?: string };
  const actorId = actor.id || actor.role || "admin";

  if (body.action === "set_override") {
    const validated = validateSetOverrideInput(body);
    if (!validated.ok) {
      return privateJson({ ok: false, error: validated.error }, 400);
    }
    const override = setOverride(validated.data.key, validated.data.value, {
      reason: validated.data.reason,
      updatedBy: actorId,
    });
    const flags = await listFlags({
      targetingKey: actorId,
      role: actor.role || "admin",
      edition: "cloud-web",
    });
    return privateJson({
      ok: true,
      action: "set_override",
      key: validated.data.key,
      override,
      flags,
    });
  }

  if (body.action === "rollback") {
    let key: string | undefined;
    if (body.key !== undefined && body.key !== null && body.key !== "") {
      if (typeof body.key !== "string" || !isValidHyphenatedFlagKey(body.key.trim())) {
        return privateJson({ ok: false, error: "invalid_flag_key" }, 400);
      }
      key = body.key.trim();
    }
    const result = rollbackOverride(key);
    const flags = await listFlags({
      targetingKey: actorId,
      role: actor.role || "admin",
      edition: "cloud-web",
    });
    return privateJson({
      ok: true,
      action: "rollback",
      cleared: result.cleared,
      flags,
    });
  }

  if (body.action === "sync") {
    const syncResult = await refreshFlags();
    const flags = await listFlags({
      targetingKey: actorId,
      role: actor.role || "admin",
      edition: "cloud-web",
    });
    return privateJson({
      ok: true,
      action: "sync",
      sync: syncResult,
      flags,
    });
  }

  return privateJson({ ok: false, error: "unknown_action" }, 400);
}
