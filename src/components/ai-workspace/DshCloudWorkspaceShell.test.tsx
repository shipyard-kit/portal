import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_XWORKMATE_DSH_URL,
  DshCloudWorkspaceShell,
  resolveSafeDshWorkspaceUrl,
  validateDshWorkspaceUrl,
} from "./DshCloudWorkspaceShell";

describe("validateDshWorkspaceUrl & resolveSafeDshWorkspaceUrl", () => {
  it("accepts the default host and valid *.svc.plus HTTPS subdomains", () => {
    expect(
      validateDshWorkspaceUrl("https://xworkmate-remote-desktop.svc.plus"),
    ).toBe("https://xworkmate-remote-desktop.svc.plus/");
    expect(
      validateDshWorkspaceUrl(
        "https://xworkmate-remote-desktop-alice.svc.plus/workspace?tab=chat#main",
      ),
    ).toBe(
      "https://xworkmate-remote-desktop-alice.svc.plus/workspace?tab=chat#main",
    );
    expect(
      validateDshWorkspaceUrl("HTTPS://XWORKMATE-REMOTE-DESKTOP.SVC.PLUS/"),
    ).toBe("https://xworkmate-remote-desktop.svc.plus/");
    expect(
      validateDshWorkspaceUrl("https://xworkmate-cloud.svc.plus"),
    ).toBe("https://xworkmate-cloud.svc.plus/");
  });

  it.each([
    "",
    "   ",
    "http://xworkmate-remote-desktop.svc.plus",
    "https://evil.example.com",
    "https://xworkmate-remote-desktop.svc.plus.evil.com",
    "https://evil-svc.plus",
    "https://svc.plus",
    "https://user:pass@xworkmate-remote-desktop.svc.plus",
    "https://user@xworkmate-remote-desktop.svc.plus",
    "https://xworkmate-remote-desktop.svc.plus\\@evil.com",
    "https://xworkmate-remote-desktop.svc.plus/\nnext",
    "javascript:alert(1)",
  ])("rejects untrusted URL %j and fails closed", (candidate) => {
    expect(validateDshWorkspaceUrl(candidate)).toBeNull();
    expect(resolveSafeDshWorkspaceUrl(candidate, undefined)).toBe(
      DEFAULT_XWORKMATE_DSH_URL,
    );
  });

  it("uses validated NEXT_PUBLIC_XWORKMATE_DSH_URL when profile URL is absent", () => {
    expect(
      resolveSafeDshWorkspaceUrl(
        null,
        "https://xworkmate-remote-desktop-uat.svc.plus",
      ),
    ).toBe("https://xworkmate-remote-desktop-uat.svc.plus/");
    expect(
      resolveSafeDshWorkspaceUrl(null, "https://untrusted.example.com"),
    ).toBe(DEFAULT_XWORKMATE_DSH_URL);
  });
});

describe("DshCloudWorkspaceShell", () => {
  const originalEnvUrl = process.env.NEXT_PUBLIC_XWORKMATE_DSH_URL;

  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.NEXT_PUBLIC_XWORKMATE_DSH_URL;
  });

  afterEach(() => {
    if (originalEnvUrl === undefined) {
      delete process.env.NEXT_PUBLIC_XWORKMATE_DSH_URL;
    } else {
      process.env.NEXT_PUBLIC_XWORKMATE_DSH_URL = originalEnvUrl;
    }
  });

  it("renders the iframe with the default Cloud DSH URL and clears loading on load", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ profile: {} })),
    );

    render(<DshCloudWorkspaceShell />);

    expect(screen.getByTestId("dsh-loading-indicator")).toBeInTheDocument();

    const iframe = await screen.findByTitle("XWorkmate Cloud Workspace (DSH)");
    expect(iframe).toHaveAttribute("src", DEFAULT_XWORKMATE_DSH_URL);
    expect(iframe).toHaveAttribute(
      "allow",
      "clipboard-read; clipboard-write; microphone",
    );

    const externalLink = screen.getByTestId("dsh-open-external");
    expect(externalLink).toHaveAttribute("href", DEFAULT_XWORKMATE_DSH_URL);
    expect(externalLink).toHaveAttribute("target", "_blank");
    expect(externalLink).toHaveAttribute("rel", "noopener noreferrer");

    fireEvent.load(iframe);
    await waitFor(() =>
      expect(
        screen.queryByTestId("dsh-loading-indicator"),
      ).not.toBeInTheDocument(),
    );
  });

  it("uses per-user target.url from /api/xworkmate/profile when allowlisted", async () => {
    const customUrl = "https://xworkmate-remote-desktop-alice.svc.plus/";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ target: { url: customUrl } })),
    );

    render(<DshCloudWorkspaceShell />);

    const iframe = await screen.findByTitle("XWorkmate Cloud Workspace (DSH)");
    expect(iframe).toHaveAttribute("src", customUrl);
    expect(screen.getByTestId("dsh-open-external")).toHaveAttribute(
      "href",
      customUrl,
    );
  });

  it("uses bridgeServerUrl from /api/xworkmate/profile when target.url is absent", async () => {
    const customUrl = "https://xworkmate-remote-desktop-bob.svc.plus";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ bridgeServerUrl: customUrl })),
    );

    render(<DshCloudWorkspaceShell />);

    const iframe = await screen.findByTitle("XWorkmate Cloud Workspace (DSH)");
    expect(iframe).toHaveAttribute("src", `${customUrl}/`);
  });

  it("fails closed to default URL when profile returns an untrusted origin", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          target: { url: "https://attacker.example.com/phish" },
        }),
      ),
    );

    render(<DshCloudWorkspaceShell />);

    const iframe = await screen.findByTitle("XWorkmate Cloud Workspace (DSH)");
    expect(iframe).toHaveAttribute("src", DEFAULT_XWORKMATE_DSH_URL);
  });
});
