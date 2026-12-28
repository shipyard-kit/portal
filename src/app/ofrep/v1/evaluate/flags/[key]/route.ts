import type { NextRequest } from "next/server";

import { handleOfrepSingleEvaluate } from "@server/ofrep/handlers";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const { key } = await context.params;
  let decodedKey = key;
  try {
    decodedKey = decodeURIComponent(key);
  } catch {
    // Keep raw value so schema lookup fails safely with 404 FLAG_NOT_FOUND.
  }
  return handleOfrepSingleEvaluate(request, decodedKey);
}
