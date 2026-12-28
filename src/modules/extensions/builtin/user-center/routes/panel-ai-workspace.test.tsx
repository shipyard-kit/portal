import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_XWORKMATE_DSH_URL } from "@/components/ai-workspace/DshCloudWorkspaceShell";
import PanelAiWorkspaceRoute, {
  PANEL_AI_WORKSPACE_FLAG_KEY,
} from "./panel-ai-workspace";

describe("PanelAiWorkspaceRoute", () => {
  const replace = vi.fn();
  const ofrepUrl = `/ofrep/v1/evaluate/flags/${PANEL_AI_WORKSPACE_FLAG_KEY}`;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    replace.mockReset();
    vi.stubGlobal("location", { replace });
    vi.restoreAllMocks();
  });

  it("posts non-sensitive context with credentials and redirects when OFREP returns true", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        key: PANEL_AI_WORKSPACE_FLAG_KEY,
        value: true,
        variant: "on",
        reason: "TARGETING_MATCH",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<PanelAiWorkspaceRoute />);

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(DEFAULT_XWORKMATE_DSH_URL),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(ofrepUrl);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({
      Accept: "application/json",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(init.body))).toEqual({
      context: { platform: "web" },
    });
  });

  it("renders standalone launch link fallback when OFREP returns false", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          key: PANEL_AI_WORKSPACE_FLAG_KEY,
          value: false,
          variant: "off",
          reason: "DEFAULT",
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
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not redirect when OFREP returns reason ERROR", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          key: PANEL_AI_WORKSPACE_FLAG_KEY,
          value: true,
          reason: "ERROR",
        }),
      ),
    );

    render(<PanelAiWorkspaceRoute />);

    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not redirect when OFREP returns an errorCode", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          key: PANEL_AI_WORKSPACE_FLAG_KEY,
          value: true,
          reason: "DEFAULT",
          errorCode: "GENERAL",
        }),
      ),
    );

    render(<PanelAiWorkspaceRoute />);

    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not redirect when OFREP returns a mismatched key or non-boolean value", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          key: "other-flag",
          value: true,
          reason: "TARGETING_MATCH",
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          key: PANEL_AI_WORKSPACE_FLAG_KEY,
          value: "true",
          reason: "TARGETING_MATCH",
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = render(<PanelAiWorkspaceRoute />);
    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
    unmount();

    render(<PanelAiWorkspaceRoute />);
    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([404, 500])(
    "falls back safely on HTTP %i from OFREP",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(JSON.stringify({ errorCode: "GENERAL" }), { status }),
        ),
      );

      render(<PanelAiWorkspaceRoute />);

      await screen.findByTestId("panel-ai-workspace-fallback");
      expect(replace).not.toHaveBeenCalled();
    },
  );

  it("falls back safely when the OFREP request is rejected or aborted", async () => {
    const abortError = new DOMException("The operation was aborted.", "AbortError");
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network down"))
      .mockRejectedValueOnce(abortError);
    vi.stubGlobal("fetch", fetchMock);

    const { unmount } = render(<PanelAiWorkspaceRoute />);
    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
    unmount();

    render(<PanelAiWorkspaceRoute />);
    await screen.findByTestId("panel-ai-workspace-fallback");
    expect(replace).not.toHaveBeenCalled();
  });
});
