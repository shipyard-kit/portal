import { describe, expect, it, vi } from "vitest";
import {
  extractFluxgateObservation,
  installFluxgateHeaderBypass,
} from "./fluxgateHeaderBypass";

describe("extractFluxgateObservation", () => {
  it("returns null when neither FluxGate header is present", () => {
    const res = new Response("ok", { status: 200 });
    expect(extractFluxgateObservation("https://accounts.svc.plus/api/ping", res)).toBeNull();
  });

  it("extracts headers and strips origin/query/hash from routePath", () => {
    const res = new Response("ok", {
      status: 200,
      headers: {
        "X-Fluxgate-Upstream": "cf_worker",
        "X-Fluxgate-Fallback": "go_origin:timeout",
      },
    });
    const obs = extractFluxgateObservation(
      "https://accounts.svc.plus/api/overlay/v1/nodes?token=secret-value#frag",
      res,
      () => "2026-12-28T01:00:00.000Z",
    );
    expect(obs).toEqual({
      routePath: "/api/overlay/v1/nodes",
      upstream: "cf_worker",
      fallback: "go_origin:timeout",
      status: 200,
      observedAt: "2026-12-28T01:00:00.000Z",
    });
  });

  it("defaults fallback to none when only upstream header is present", () => {
    const res = new Response("ok", {
      status: 200,
      headers: { "x-fluxgate-upstream": "go_origin" },
    });
    const obs = extractFluxgateObservation("/api/internal/public-overview?x=1", res, () => "t0");
    expect(obs).toEqual({
      routePath: "/api/internal/public-overview",
      upstream: "go_origin",
      fallback: "none",
      status: 200,
      observedAt: "t0",
    });
  });
});

describe("installFluxgateHeaderBypass", () => {
  it("records observations in bounded ring buffer, emits RUM actions, fails open, and uninstalls cleanly", async () => {
    const originalFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("plain")) {
        return new Response("plain", { status: 200 });
      }
      return new Response("body", {
        status: 200,
        headers: {
          "X-Fluxgate-Upstream": url.includes("u1") ? "cf_worker" : "go_origin",
          "X-Fluxgate-Fallback": url.includes("u2") ? "timeout" : "",
        },
      });
    }) as unknown as typeof fetch;

    const fakeWindow = { fetch: originalFetch } as unknown as Window;
    const setGlobalContextProperty = vi.fn(() => {
      throw new Error("rum context error");
    });
    const addAction = vi.fn();
    let seq = 0;

    const handle = installFluxgateHeaderBypass({
      targetWindow: fakeWindow,
      getRumClient: () => ({ setGlobalContextProperty, addAction }),
      maxEntries: 2,
      now: () => `t${++seq}`,
    });

    await fakeWindow.fetch("https://accounts.svc.plus/plain");
    const r1 = await fakeWindow.fetch("https://accounts.svc.plus/u1?secret=abc");
    await fakeWindow.fetch("https://accounts.svc.plus/u2");
    await fakeWindow.fetch("https://accounts.svc.plus/u3");

    expect(await r1.text()).toBe("body");
    expect(handle.getObservations()).toEqual([
      {
        routePath: "/u2",
        upstream: "go_origin",
        fallback: "timeout",
        status: 200,
        observedAt: "t2",
      },
      {
        routePath: "/u3",
        upstream: "go_origin",
        fallback: "none",
        status: 200,
        observedAt: "t3",
      },
    ]);
    expect(setGlobalContextProperty).toHaveBeenCalled();

    handle.uninstall();
    expect(fakeWindow.fetch).toBe(originalFetch);
  });
});
