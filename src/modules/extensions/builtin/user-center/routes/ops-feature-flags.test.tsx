import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import OpsFeatureFlagsRoute from "./ops-feature-flags";

const SAMPLE_PAYLOAD = {
  ok: true,
  activeBackend: "guance-gfeature",
  provider: {
    backend: "guance-gfeature",
    configured: false,
    mode: "local_snapshot",
    environment: "xworkmate_web_canary_cohort",
    workspaceId: "wksp_8270856bbed0450ca7aac1c6e9d9b1ca",
  },
  backends: [
    {
      backend: "guance-gfeature",
      label: "Guance GFeature",
      description: "OpenFeature SDK",
      configured: false,
      active: true,
      mode: "local_snapshot",
    },
    {
      backend: "flagd",
      label: "flagd",
      description: "CNCF flagd",
      configured: false,
      active: false,
    },
    {
      backend: "ofrep",
      label: "OFREP",
      description: "OFREP HTTP",
      configured: false,
      active: false,
    },
    {
      backend: "cloudflare-flagship",
      label: "Cloudflare Flagship",
      description: "Edge Flagship",
      configured: false,
      active: false,
    },
  ],
  vaultSummary: {
    endpoint: "https://cn6-openway.guance.com",
    workspaceId: "wksp_8270856bbed0450ca7aac1c6e9d9b1ca",
    paths: ["kv/prod/services/feature-flags/runtime/gfeature"],
    roles: ["prod-feature-flags-reader"],
    otelTemporality: "delta",
    otelApiVersion: "1.9.1",
  },
  hooksTelemetry: {
    hooksCount: 1,
    totalEvaluations: 4,
    errorCount: 0,
    lastEvaluationAt: null,
  },
  flags: [
    {
      key: "panel-ai-workspace-cloud-web",
      label: "控制台内嵌 AI Workspace",
      description: "Controls embedded DSH workspace.",
      valueType: "boolean",
      defaultValue: false,
      effectiveValue: false,
      source: "fallback",
      targetRoles: ["admin", "operator", "tenant"],
    },
  ],
};

describe("OpsFeatureFlagsRoute", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders active backend, 4 backend readiness cards, vault summary, and toggles override", async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        if (body.action === "set_override") {
          return Response.json({
            ok: true,
            flags: [
              {
                ...SAMPLE_PAYLOAD.flags[0],
                effectiveValue: true,
                source: "override",
              },
            ],
          });
        }
        return Response.json({ ok: true, flags: SAMPLE_PAYLOAD.flags });
      }
      return Response.json(SAMPLE_PAYLOAD);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<OpsFeatureFlagsRoute />);

    expect(
      await screen.findByTestId("active-backend-badge"),
    ).toHaveTextContent("FEATURE_FLAG_BACKEND: guance-gfeature");
    expect(screen.getByTestId("backend-card-guance-gfeature")).toBeInTheDocument();
    expect(screen.getByTestId("backend-card-flagd")).toBeInTheDocument();
    expect(screen.getByTestId("backend-card-ofrep")).toBeInTheDocument();
    expect(
      screen.getByTestId("backend-card-cloudflare-flagship"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("https://cn6-openway.guance.com"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("toggle-panel-ai-workspace-cloud-web"));
    await waitFor(() =>
      expect(
        screen.getByTestId("rollback-panel-ai-workspace-cloud-web"),
      ).toBeInTheDocument(),
    );
  });
});
