import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_XWORKMATE_DSH_URL } from "@/components/ai-workspace/DshCloudWorkspaceShell";
import PanelAiWorkspaceRoute, {
  PANEL_AI_WORKSPACE_FLAG_KEY,
} from "./panel-ai-workspace";

describe("PanelAiWorkspaceRoute", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders standalone launch link fallback when GFeature flag is off", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          flags: { [PANEL_AI_WORKSPACE_FLAG_KEY]: false },
        }),
      ),
    );

    render(<PanelAiWorkspaceRoute />);

    expect(
      await screen.findByTestId("panel-ai-workspace-fallback"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("panel-ai-workspace-launch-link"),
    ).toHaveAttribute("href", DEFAULT_XWORKMATE_DSH_URL);
    expect(
      screen.queryByTestId("panel-ai-workspace-embedded"),
    ).not.toBeInTheDocument();
  });

  it("renders embedded DshCloudWorkspaceShell when GFeature flag is on", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith("/api/feature-flags")) {
          return Response.json({
            ok: true,
            flags: { [PANEL_AI_WORKSPACE_FLAG_KEY]: true },
          });
        }
        return Response.json({ profile: {} });
      }),
    );

    render(<PanelAiWorkspaceRoute />);

    expect(
      await screen.findByTestId("panel-ai-workspace-embedded"),
    ).toBeInTheDocument();
    const iframe = await screen.findByTitle("XWorkmate Cloud Workspace (DSH)");
    expect(iframe).toHaveAttribute("src", DEFAULT_XWORKMATE_DSH_URL);
  });

  it("falls back safely when the feature-flags endpoint errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );

    render(<PanelAiWorkspaceRoute />);

    await waitFor(() =>
      expect(
        screen.getByTestId("panel-ai-workspace-fallback"),
      ).toBeInTheDocument(),
    );
  });
});
