import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDefaultAdsProviderConfig } from "@/lib/ads-config";
import AdsManagementPanel from "./AdsManagementPanel";

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "en" }),
}));

describe("AdsManagementPanel", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  it("loads config, supports dismissible sidebar preview, and saves updated config via PUT", async () => {
    const initial = createDefaultAdsProviderConfig();
    const saved = {
      ...initial,
      killSwitch: true,
      version: 2,
      updatedAt: "2027-01-01T09:00:00Z",
    };

    fetchMock.mockImplementation(async (input: RequestInfo, init?: RequestInit) => {
      if (init?.method === "PUT") {
        return Response.json(saved);
      }
      return Response.json(initial);
    });

    render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <AdsManagementPanel />
      </SWRConfig>,
    );

    expect(await screen.findByText("Ads Provider Management")).toBeInTheDocument();
    expect(screen.getByText(/Effective Status: HOUSE/i)).toBeInTheDocument();

    // Preview dismiss button unmounts preview card and can restore
    const dismissBtn = screen.getByRole("button", { name: "Dismiss" });
    fireEvent.click(dismissBtn);
    expect(
      screen.getByText(/Dismissed in preview/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Restore Preview" }));
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();

    // Toggle kill-switch and save
    fireEvent.click(
      screen.getByRole("button", { name: /Enable Kill-Switch/i }),
    );
    expect(screen.getByText(/Effective Status: OFF/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Save Configuration" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        /Configuration saved.*v2/i,
      );
    });

    const putCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "PUT",
    );
    expect(putCall).toBeDefined();
    expect(putCall?.[0]).toBe("/api/auth/admin/ads-config");
    expect(JSON.parse(String(putCall?.[1]?.body))).toMatchObject({
      provider: "house",
      killSwitch: true,
    });
  });
});
