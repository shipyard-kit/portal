import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_XWORKMATE_DSH_URL } from "@/components/ai-workspace/DshCloudWorkspaceShell";
import PanelAiWorkspaceRoute, {
  PANEL_AI_WORKSPACE_FLAG_KEY,
} from "./panel-ai-workspace";

const enabledFlag = {
  key: PANEL_AI_WORKSPACE_FLAG_KEY,
  value: true,
  reason: "TARGETING_MATCH",
};

describe("PanelAiWorkspaceRoute", () => {
  const replace = vi.fn();

  beforeEach(() => {
    replace.mockReset();
    vi.stubGlobal("location", { replace });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the standalone launch link when the flag is off", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ ...enabledFlag, value: false, reason: "DEFAULT" }),
      ),
    );

    render(<PanelAiWorkspaceRoute />);

    expect(
      await screen.findByTestId("panel-ai-workspace-fallback"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("panel-ai-workspace-launch-link"),
    ).toHaveAttribute("href", DEFAULT_XWORKMATE_DSH_URL);
    expect(replace).not.toHaveBeenCalled();
  });

  it("requests the public OFREP flag and redirects on a valid enabled result", async () => {
    const fetchFlag = vi.fn(async () => Response.json(enabledFlag));
    vi.stubGlobal("fetch", fetchFlag);

    render(<PanelAiWorkspaceRoute />);

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(DEFAULT_XWORKMATE_DSH_URL),
    );
    expect(fetchFlag).toHaveBeenCalledExactlyOnceWith(
      `/ofrep/v1/evaluate/flags/${PANEL_AI_WORKSPACE_FLAG_KEY}`,
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
        body: JSON.stringify({ context: {} }),
      }),
    );
  });

  it.each([
    ["degraded result", { ...enabledFlag, reason: "ERROR" }],
    ["provider error", { ...enabledFlag, errorCode: "PROVIDER_NOT_READY" }],
    ["wrong flag key", { ...enabledFlag, key: "another-flag" }],
    ["wrong value type", { ...enabledFlag, value: "true" }],
    ["missing reason", { ...enabledFlag, reason: undefined }],
    ["disabled result", { ...enabledFlag, reason: "DISABLED" }],
  ])("falls back for a %s", async (_label, result) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(result)),
    );
    render(<PanelAiWorkspaceRoute />);
    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    [
      "fallback response",
      () =>
        Response.json(enabledFlag, {
          headers: { "X-OFREP-Cache": "FALLBACK" },
        }),
    ],
    ["HTTP error", () => new Response(null, { status: 503 })],
    ["invalid JSON", () => new Response("invalid")],
    [
      "network error",
      () => {
        throw new Error("network down");
      },
    ],
  ])("keeps the standalone link on %s", async (_label, fetchFlag) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => fetchFlag()),
    );
    render(<PanelAiWorkspaceRoute />);
    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
  });
});
