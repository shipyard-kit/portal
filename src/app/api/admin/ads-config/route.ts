export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";

import {
  handleAdminAdsConfigGet,
  handleAdminAdsConfigPut,
} from "@server/ads/adminConfigProxy";

export async function GET(request: NextRequest) {
  return handleAdminAdsConfigGet(request);
}

export async function PUT(request: NextRequest) {
  return handleAdminAdsConfigPut(request);
}
