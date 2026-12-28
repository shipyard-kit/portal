export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { evaluateAccountAdminAccess } from "@server/account/adminAccess";
import { getAccountSession } from "@server/account/session";
import { probeXWorkmateRuntime } from "@server/xworkmate/runtimeAdminClient";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE_HEADERS });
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

  const snapshot = await probeXWorkmateRuntime();
  return privateJson(snapshot, 200);
}
