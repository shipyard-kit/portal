// @vitest-environment node

import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { POST } from "./route";

describe("POST /api/integrations/probe", () => {
  it("rejects the decommissioned openclaw probe target", async () => {
    const response = await POST(
      new NextRequest("https://console.svc.plus/api/integrations/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "openclaw",
          gatewayUrl: "ws://127.0.0.1:18789",
        }),
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Unsupported probe target.",
    });
  });

  it("validates vault probe target configuration", async () => {
    const response = await POST(
      new NextRequest("https://console.svc.plus/api/integrations/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "vault", vaultUrl: "" }),
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Vault URL is not configured.",
    });
  });
});
