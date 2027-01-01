import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  host: "xworktech.com",
  consoleOrigin: "https://console.svc.plus" as string | undefined,
  user: null as Record<string, unknown> | null,
  logout: vi.fn(),
}));

vi.mock("@/lib/use-public-navigation", () => ({
  usePublicNavigation: () => ({
    host: mocks.host,
    consoleOrigin: mocks.consoleOrigin,
    home: "/",
  }),
}));

vi.mock("@/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));

vi.mock("@lib/userStore", () => ({
  useUserStore: (
    selector: (state: {
      user: typeof mocks.user;
      isLoading: boolean;
      logout: typeof mocks.logout;
    }) => unknown,
  ) => selector({ user: mocks.user, isLoading: false, logout: mocks.logout }),
}));

vi.mock("swr", () => ({
  default: () => ({ data: undefined }),
}));

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("@/components/LanguageToggle", () => ({
  default: () => <div data-testid="lang-toggle" />,
}));

vi.mock("@/components/marketing/MarketingBreadcrumbs", () => ({
  default: () => <div data-testid="breadcrumbs" />,
}));

import MarketingNav from "./MarketingNav";

describe("MarketingNav full-site xw_ad_tier bridge", () => {
  beforeEach(() => {
    mocks.host = "xworktech.com";
    mocks.consoleOrigin = "https://console.svc.plus";
    mocks.user = null;
    document.cookie = "xw_ad_tier=; Path=/; Max-Age=0";
  });

  afterEach(() => {
    document.cookie = "xw_ad_tier=; Path=/; Max-Age=0";
  });

  it("shows Pro · 无广告 pill and /docs/_api/ad-tier/clear logout link when xw_ad_tier=paid cookie is set", () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    document.cookie = `xw_ad_tier=paid.${exp}.${"b".repeat(64)}; Path=/`;

    render(<MarketingNav />);

    expect(screen.getByRole("link", { name: "Pro · 无广告" })).toHaveAttribute(
      "href",
      "https://console.svc.plus/panel",
    );
    expect(screen.getByRole("link", { name: "退出登录" })).toHaveAttribute(
      "href",
      "/docs/_api/ad-tier/clear?return_to=%2F",
    );
  });

  it("routes guest Sign-in link on xworktech.com through console ad-tier-handoff with prompt=login", () => {
    render(<MarketingNav />);

    const loginLink = screen.getByRole("link", { name: "登录" });
    expect(loginLink.getAttribute("href")).toBe(
      `https://console.svc.plus/api/auth/ad-tier-handoff?return_to=${encodeURIComponent("https://xworktech.com/")}&prompt=login`,
    );
  });
});
