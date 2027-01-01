import "server-only";

import { NextRequest, NextResponse } from "next/server";

import { validateAdsProviderConfig } from "@/lib/ads-config";
import { resolveForwardedHost } from "@server/account/requestHost";
import {
  getAccountSession,
  userHasPermission,
  userHasRole,
  userHasRoleOrPermission,
} from "@server/account/session";
import type { AccountUserRole } from "@server/account/session";
import { getAccountServiceApiBaseUrl } from "@server/serviceConfig";

const READ_ROLES: AccountUserRole[] = ["admin", "operator"];
const WRITE_ROLES: AccountUserRole[] = ["admin"];
const READ_PERMISSIONS = ["admin.settings.read"];
const WRITE_PERMISSIONS = ["admin.settings.write"];

type ErrorPayload = {
  error: string;
  details?: string[];
};

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

async function proxyAccountAdsRequest(
  request: NextRequest,
  method: "GET" | "PUT",
  token: string,
  body?: string,
) {
  const requestHost = resolveForwardedHost(request);
  const accountApiBase = getAccountServiceApiBaseUrl(requestHost);
  const endpoint = `${accountApiBase}/admin/ads-config`;

  const headers = new Headers({
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  });
  if (method === "PUT") {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return NextResponse.json<ErrorPayload>(
      { error: "account_service_unreachable" },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }

  const payload = await response.json().catch(() => null);
  if (payload === null) {
    return NextResponse.json<ErrorPayload>(
      { error: "invalid_response" },
      { status: 502, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(payload, {
    status: response.status,
    headers: NO_STORE_HEADERS,
  });
}

export async function handleAdminAdsConfigGet(request: NextRequest) {
  const session = await getAccountSession(request);
  const user = session.user;

  if (!user || !session.token) {
    return NextResponse.json<ErrorPayload>(
      { error: "unauthenticated" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (!(await userHasRoleOrPermission(user, READ_ROLES, READ_PERMISSIONS))) {
    return NextResponse.json<ErrorPayload>(
      { error: "forbidden" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  return proxyAccountAdsRequest(request, "GET", session.token);
}

export async function handleAdminAdsConfigPut(request: NextRequest) {
  const session = await getAccountSession(request);
  const user = session.user;

  if (!user || !session.token) {
    return NextResponse.json<ErrorPayload>(
      { error: "unauthenticated" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (
    !(
      (await userHasRole(user, WRITE_ROLES)) ||
      (await userHasPermission(user, WRITE_PERMISSIONS))
    )
  ) {
    return NextResponse.json<ErrorPayload>(
      { error: "forbidden" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json<ErrorPayload>(
      { error: "invalid_json" },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const validation = validateAdsProviderConfig(rawBody);
  if (!validation.ok) {
    return NextResponse.json<ErrorPayload>(
      { error: "invalid_ads_config", details: validation.errors },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  return proxyAccountAdsRequest(
    request,
    "PUT",
    session.token,
    JSON.stringify(validation.value),
  );
}
