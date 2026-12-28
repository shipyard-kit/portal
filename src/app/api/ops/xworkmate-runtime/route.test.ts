import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const getAccountSessionMock = vi.fn();
const probeRuntimeMock = vi.fn();

vi.mock("@server/account/session", () => ({
  getAccountSession: (...args: unknown[]) => getAccountSessionMock(...args),
}));

vi.mock("@server/xworkmate/runtimeAdminClient", () => ({
  probeXWorkmateRuntime: (...args: unknown[]) => probeRuntimeMock(...args),
}));

import { GET } from "./route";

afterEach(() => {
  vi.clearAllMocks();
});

describe("/api/ops/xworkmate-runtime route", () => {
  it("rejects unauthenticated requests with 401 and private no-store", async () => {
    getAccountSessionMock.mockResolvedValue({ user: null, token: null });
    const res = await GET(new NextRequest("https://console.svc.plus/api/ops/xworkmate-runtime"));
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects regular users with 403", async () => {
    getAccountSessionMock.mockResolvedValue({
      user: { id: "u1", role: "user", email: "user@svc.plus", groups: [], permissions: [] },
      token: "tok",
    });
    const res = await GET(new NextRequest("https://console.svc.plus/api/ops/xworkmate-runtime"));
    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns runtime snapshot with private no-store for operator/admin", async () => {
    getAccountSessionMock.mockResolvedValue({
      user: { id: "a1", role: "admin", email: "admin@svc.plus", groups: ["admin"], permissions: ["*"] },
      token: "tok",
    });
    probeRuntimeMock.mockResolvedValue({
      ok: true,
      checkedAt: "2026-12-28T01:00:00.000Z",
      hostUrl: "https://xworkmate-remote-desktop.svc.plus",
      probes: [],
    });

    const res = await GET(new NextRequest("https://console.svc.plus/api/ops/xworkmate-runtime"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    const json = (await res.json()) as { ok: boolean; hostUrl: string };
    expect(json).toMatchObject({
      ok: true,
      hostUrl: "https://xworkmate-remote-desktop.svc.plus",
    });
  });
});
