// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppDownloadStatsBadge, {
  normalizeDownloadAppId,
  resetAppDownloadStatsCache,
} from "./AppDownloadStatsBadge";

describe("AppDownloadStatsBadge", () => {
  afterEach(() => {
    resetAppDownloadStatsCache();
    vi.restoreAllMocks();
  });

  it("normalizes app ID aliases", () => {
    expect(normalizeDownloadAppId("xconnect-app")).toBe("xconnect");
    expect(normalizeDownloadAppId("xworkmate-app")).toBe("xworkmate");
    expect(normalizeDownloadAppId("xconnect-one")).toBe("xconnect-one");
  });

  it("renders cumulative download counts in zh and en", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          available: true,
          apps: {
            xconnect: {
              appId: "xconnect",
              total: 12480,
              direct: 4120,
              store: 8360,
              breakdown: {
                cfDirect: 2000,
                cnDirect: 1500,
                githubReleases: 620,
                appStore: 3200,
                googlePlay: 2980,
                msStore: 2180,
              },
              since: "2026-12-03",
              updatedAt: "2027-01-01T14:00:00Z",
            },
          },
        }),
      }),
    );

    const { rerender } = render(
      <AppDownloadStatsBadge appId="xconnect-app" isChinese />,
    );

    await waitFor(() => {
      expect(
        screen.getByTestId("app-download-stats-xconnect"),
      ).toHaveTextContent("累计下载量：12,480 · 商店 8,360 · 直装 4,120");
    });

    rerender(<AppDownloadStatsBadge appId="xconnect-app" isChinese={false} />);
    await waitFor(() => {
      expect(
        screen.getByTestId("app-download-stats-xconnect"),
      ).toHaveTextContent("Total downloads: 12,480 · Stores 8,360 · Direct 4,120");
    });
  });

  it("stays hidden when API is unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ available: false, apps: {} }),
      }),
    );

    const { container } = render(
      <AppDownloadStatsBadge appId="xworkmate" isChinese />,
    );

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
    expect(container.firstChild).toBeNull();
  });
});
