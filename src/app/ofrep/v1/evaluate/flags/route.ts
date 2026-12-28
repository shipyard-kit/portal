import type { NextRequest } from "next/server";

import { handleOfrepBulkEvaluate } from "@server/ofrep/handlers";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handleOfrepBulkEvaluate(request);
}
