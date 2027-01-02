import type { ImgHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PanelSidebarContent } from "./PanelSidebarContent";
import { resetExtensionRegistryCache } from "@extensions/loader";

const state = vi.hoisted(() => ({
  language: "zh",
  pathname: "/panel/operations/releases",
  host: "console.svc.plus",
  user: null as null | {
    role: string;
    groups: string[];
    permissions: string[];
  },
}));
vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} alt={props.alt ?? ""} />
  ),
}));
vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: state.language }),
}));
vi.mock("@/lib/use-public-navigation", () => ({
  usePublicNavigation: () => ({
    host: state.host,
    consoleOrigin: undefined,
    home: "/",
  }),
}));
vi.mock("@lib/userStore", () => ({
  useUserStore: (selector: (value: unknown) => unknown) =>
    selector({ user: state.user }),
}));

afterEach(() => {
  cleanup();
  state.user = null;
  state.language = "zh";
  state.pathname = "/panel/operations/releases";
  state.host = "console.svc.plus";
});

describe("Operations sidebar", () => {
  it.each(["admin", "operator"])(
    "shows an explicit Operations group to %s",
    (role) => {
      state.user = { role, groups: [], permissions: [] };
      render(<PanelSidebarContent />);
      expect(screen.getByText("平台运维")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "操作中心" })).toHaveAttribute(
        "href",
        "/panel/operations",
      );
      expect(screen.getByRole("link", { name: "发布记录" })).toHaveAttribute(
        "href",
        "/panel/operations/releases",
      );
      expect(screen.getByRole("link", { name: "操作中心" })).not.toHaveClass(
        "xds-is-active",
      );
      expect(screen.getByRole("link", { name: "发布记录" })).toHaveClass(
        "xds-is-active",
      );
    },
  );
  it("keeps Operations hidden from ordinary accounts and guests", () => {
    state.user = { role: "user", groups: [], permissions: [] };
    const view = render(<PanelSidebarContent />);
    expect(screen.queryByText("平台运维")).not.toBeInTheDocument();
    state.user = null;
    view.rerender(<PanelSidebarContent />);
    expect(
      screen.queryByRole("link", { name: "操作中心" }),
    ).not.toBeInTheDocument();
  });
  it("uses canonical English navigation copy", () => {
    state.user = { role: "operator", groups: [], permissions: [] };
    state.language = "en";
    render(<PanelSidebarContent />);
    expect(screen.getByText("Platform Operations")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Operations" })).toHaveAttribute(
      "href",
      "/panel/operations",
    );
  });
  it.each(["Admin", "administrator", "root"])(
    "recognizes administrator group %s even with user base role",
    (group) => {
      state.user = { role: "user", groups: [group], permissions: [] };
      render(<PanelSidebarContent />);
      expect(
        screen.getByRole("link", { name: "操作中心" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "发布记录" }),
      ).toBeInTheDocument();
    },
  );
  it.each(["admin", "operator"])(
    "shows /panel/gateway under admin section to %s and highlights active route",
    (role) => {
      state.user = { role, groups: [], permissions: [] };
      state.pathname = "/panel/gateway";
      render(<PanelSidebarContent />);
      const adminGroup = screen.getByText("运营与管理").parentElement!;
      const gatewayLink = within(adminGroup).getByRole("link", {
        name: "Gateway 分组",
      });
      expect(gatewayLink).toHaveAttribute("href", "/panel/gateway");
      expect(gatewayLink).toHaveClass("xds-is-active");
      if (role === "admin" || role === "operator") {
        const agentLink = within(adminGroup).getByRole("link", {
          name: "Agent 分组",
        });
        expect(agentLink).toHaveAttribute("href", "/panel/agent");
        expect(agentLink).not.toHaveClass("xds-is-active");
      }
    },
  );
  it("shows all ops sub-items and Agent Groups to admin including tracing", () => {
    state.user = { role: "admin", groups: [], permissions: [] };
    state.pathname = "/panel/ops/accounts";
    render(<PanelSidebarContent />);
    const adminGroup = screen.getByText("运营与管理").parentElement!;
    for (const [label, href] of [
      ["Agent 分组", "/panel/agent"],
      ["运营工作台", "/panel/ops"],
      ["账号处置台", "/panel/ops/accounts"],
      ["套餐与订阅", "/panel/ops/billing/plans"],
      ["账单与对账", "/panel/ops/billing/ledger"],
      ["审计与系统", "/panel/ops/audit"],
      ["系统管理", "/panel/ops/system"],
      ["AI Bot 与 SEO/GEO 策略", "/panel/ops/ai-bot-policy"],
      ["流量调度", "/panel/ops/traffic-dispatch"],
      ["链路调试", "/panel/ops/tracing"],
    ] as const) {
      expect(
        within(adminGroup).getByRole("link", { name: label }),
      ).toHaveAttribute("href", href);
    }
    expect(
      within(adminGroup).getByRole("link", { name: "运营工作台" }),
    ).not.toHaveClass("xds-is-active");
    expect(
      within(adminGroup).getByRole("link", { name: "账号处置台" }),
    ).toHaveClass("xds-is-active");
  });
  it("shows ops sub-items and Agent Groups to operator while hiding tracing", () => {
    state.user = { role: "operator", groups: [], permissions: [] };
    state.pathname = "/panel/ops/accounts";
    render(<PanelSidebarContent />);
    const adminGroup = screen.getByText("运营与管理").parentElement!;
    for (const [label, href] of [
      ["Agent 分组", "/panel/agent"],
      ["运营工作台", "/panel/ops"],
      ["账号处置台", "/panel/ops/accounts"],
      ["套餐与订阅", "/panel/ops/billing/plans"],
      ["账单与对账", "/panel/ops/billing/ledger"],
      ["审计与系统", "/panel/ops/audit"],
      ["系统管理", "/panel/ops/system"],
      ["AI Bot 与 SEO/GEO 策略", "/panel/ops/ai-bot-policy"],
      ["流量调度", "/panel/ops/traffic-dispatch"],
    ] as const) {
      expect(
        within(adminGroup).getByRole("link", { name: label }),
      ).toHaveAttribute("href", href);
    }
    expect(
      within(adminGroup).queryByRole("link", { name: "链路调试" }),
    ).not.toBeInTheDocument();
  });
  it("links footer CTA to Account Triage for admin/operator and Subscription for user/guest", () => {
    state.user = { role: "admin", groups: [], permissions: [] };
    const view = render(<PanelSidebarContent />);
    const footer = () =>
      document.querySelector(".xds-sidebar-foot") as HTMLElement;
    expect(
      within(footer()).getByRole("link", { name: "账号处置台" }),
    ).toHaveAttribute("href", "/panel/ops/accounts");

    state.user = { role: "operator", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(
      within(footer()).getByRole("link", { name: "账号处置台" }),
    ).toHaveAttribute("href", "/panel/ops/accounts");

    state.user = { role: "user", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(
      within(footer()).getByRole("link", { name: "订阅方案" }),
    ).toHaveAttribute("href", "/panel/subscription");

    state.user = null;
    view.rerender(<PanelSidebarContent />);
    expect(
      within(footer()).getByRole("link", { name: "订阅方案" }),
    ).toHaveAttribute("href", "/panel/subscription");
  });
  it("shows ops sub-items in English for admin", () => {
    state.user = { role: "admin", groups: [], permissions: [] };
    state.language = "en";
    state.pathname = "/panel/ops";
    render(<PanelSidebarContent />);
    const adminGroup = screen.getByText("Admin & Operations").parentElement!;
    expect(
      within(adminGroup).getByRole("link", { name: "Operations Workbench" }),
    ).toHaveClass("xds-is-active");
    expect(
      within(adminGroup).getByRole("link", { name: "Account Triage" }),
    ).toHaveAttribute("href", "/panel/ops/accounts");
    expect(
      within(adminGroup).getByRole("link", { name: "Trace Debugging" }),
    ).toHaveAttribute("href", "/panel/ops/tracing");
    const footer = document.querySelector(".xds-sidebar-foot") as HTMLElement;
    expect(
      within(footer).getByRole("link", { name: "Account Triage" }),
    ).toHaveAttribute("href", "/panel/ops/accounts");
  });
  it("shows Gateway Groups in English under Admin & Operations and hides it from user/guest", () => {
    state.user = { role: "operator", groups: [], permissions: [] };
    state.language = "en";
    const view = render(<PanelSidebarContent />);
    const adminGroup = screen.getByText("Admin & Operations").parentElement!;
    expect(
      within(adminGroup).getByRole("link", { name: "Gateway Groups" }),
    ).toHaveAttribute("href", "/panel/gateway");

    state.user = { role: "user", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(
      screen.queryByRole("link", { name: "Gateway Groups" }),
    ).not.toBeInTheDocument();

    state.user = null;
    view.rerender(<PanelSidebarContent />);
    expect(
      screen.queryByRole("link", { name: "Gateway Groups" }),
    ).not.toBeInTheDocument();
  });
});

describe("Host-aware sidebar branding and filtering", () => {
  it("shows XConnect brand and only XConnect-essential items on xconnect.svc.plus", () => {
    state.host = "xconnect.svc.plus";
    state.pathname = "/panel";
    state.user = { role: "user", groups: [], permissions: [] };

    render(<PanelSidebarContent />);

    expect(screen.getByText("XConnect")).toBeInTheDocument();
    expect(screen.queryByText("XWorkmate")).not.toBeInTheDocument();
    expect(screen.getByText("用户中心")).toBeInTheDocument();
    expect(document.querySelector("img")).toHaveAttribute(
      "src",
      "/marketing/xconnect/brand-mark.png",
    );

    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "总览" })).toHaveAttribute(
      "href",
      "/panel",
    );
    expect(
      within(nav).getByRole("link", { name: "订阅计划" }),
    ).toHaveAttribute("href", "/panel/subscription");
    expect(within(nav).getByText("身份平面")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "个性化" })).toHaveAttribute(
      "href",
      "/panel/appearance",
    );

    for (const hiddenLabel of [
      "FinOps",
      "Cloud hub 拓扑",
      "Cloud hub 产品页",
      "接口集成",
      "AI Aggregator",
      "Team management",
      "XConnect Zero",
      "用户高级配置选型",
    ]) {
      expect(within(nav).queryByText(hiddenLabel)).not.toBeInTheDocument();
    }
  });

  it("hides admin, gateway, and platform-operations items on xconnect.svc.plus even for admins", () => {
    state.host = "XCONNECT.SVC.PLUS:443";
    state.pathname = "/panel";
    state.user = { role: "admin", groups: [], permissions: ["*"] };

    render(<PanelSidebarContent />);

    const nav = screen.getByRole("navigation");
    expect(screen.getByText("XConnect")).toBeInTheDocument();
    expect(within(nav).queryByText("Agent 分组")).not.toBeInTheDocument();
    expect(within(nav).queryByText("Gateway 分组")).not.toBeInTheDocument();
    expect(within(nav).queryByText("运营工作台")).not.toBeInTheDocument();
    expect(within(nav).queryByText("账号处置台")).not.toBeInTheDocument();
    expect(within(nav).queryByText("链路调试")).not.toBeInTheDocument();
    expect(within(nav).queryByText("平台运维")).not.toBeInTheDocument();
    expect(within(nav).queryByText("用户高级配置选型")).not.toBeInTheDocument();
    const footer = document.querySelector(".xds-sidebar-foot") as HTMLElement;
    expect(
      within(footer).getByRole("link", { name: "订阅方案" }),
    ).toHaveAttribute("href", "/panel/subscription");
  });

  it("uses English labels on xconnect.svc.plus without unrelated items", () => {
    state.host = "xconnect.svc.plus";
    state.language = "en";
    state.pathname = "/panel";
    state.user = { role: "user", groups: [], permissions: [] };

    render(<PanelSidebarContent />);

    expect(screen.getByText("XConnect")).toBeInTheDocument();
    expect(screen.queryByText("XWorkmate")).not.toBeInTheDocument();

    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Overview" })).toBeInTheDocument();
    expect(
      within(nav).getByRole("link", { name: "Subscription" }),
    ).toBeInTheDocument();
    expect(within(nav).getByText("LDP")).toBeInTheDocument();
    expect(
      within(nav).getByRole("link", { name: "Appearance" }),
    ).toBeInTheDocument();
    expect(within(nav).queryByText("XConnect Zero")).not.toBeInTheDocument();
    expect(
      within(nav).queryByText("Advanced configuration"),
    ).not.toBeInTheDocument();
    expect(within(nav).queryByText("FinOps")).not.toBeInTheDocument();
    expect(within(nav).queryByText("Team management")).not.toBeInTheDocument();
  });

  it.each(["console.svc.plus", "xworkmate.svc.plus"])(
    "preserves XWorkmate branding and full sidebar items on %s",
    (host) => {
      state.host = host;
      state.pathname = "/panel";
      state.user = { role: "user", groups: [], permissions: [] };

      render(<PanelSidebarContent />);

      expect(screen.getByText("XWorkmate")).toBeInTheDocument();
      expect(screen.queryByText("XConnect")).not.toBeInTheDocument();

      const nav = screen.getByRole("navigation");
      expect(within(nav).getByText("FinOps")).toBeInTheDocument();
      expect(within(nav).getByText("Cloud hub 拓扑")).toBeInTheDocument();
      expect(within(nav).getByText("Cloud hub 产品页")).toBeInTheDocument();
      expect(within(nav).getByText("接口集成")).toBeInTheDocument();
      expect(within(nav).getByText("Team management")).toBeInTheDocument();
      expect(within(nav).getByText("XConnect Zero")).toBeInTheDocument();
      expect(within(nav).getByText("用户高级配置选型")).toBeInTheDocument();
    },
  );

  it("shows direct subscription section links in sidebar and highlights only active section", () => {
    state.host = "xconnect.svc.plus";
    state.pathname = "/panel/subscription";
    state.language = "zh";
    state.user = { role: "user", groups: [], permissions: [] };
    window.history.replaceState({}, "", "/panel/subscription?section=plans");

    render(<PanelSidebarContent />);

    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "我的订阅" })).toHaveAttribute(
      "href",
      "/panel/subscription",
    );
    expect(within(nav).getByRole("link", { name: "选择套餐" })).toHaveAttribute(
      "href",
      "/panel/subscription?section=plans",
    );
    expect(within(nav).getByRole("link", { name: "用量明细" })).toHaveAttribute(
      "href",
      "/panel/subscription?section=usage",
    );
    expect(within(nav).getByRole("link", { name: "订阅记录" })).toHaveAttribute(
      "href",
      "/panel/subscription?section=records",
    );
    expect(within(nav).getByRole("link", { name: "退款与取消" })).toHaveAttribute(
      "href",
      "/panel/subscription?section=manage",
    );
    expect(within(nav).getByRole("link", { name: "选择套餐" })).toHaveClass(
      "xds-is-active",
    );
    expect(within(nav).getByRole("link", { name: "我的订阅" })).not.toHaveClass(
      "xds-is-active",
    );
    window.history.replaceState({}, "", "/");
  });

  it("renders exact section order for admin on console.svc.plus and expands collapsible infra section", () => {
    state.host = "console.svc.plus";
    state.pathname = "/panel";
    state.language = "zh";
    state.user = { role: "admin", groups: [], permissions: ["*"] };

    render(<PanelSidebarContent />);

    const nav = screen.getByRole("navigation");
    const sectionLabels = Array.from(nav.querySelectorAll(".xds-nav-label")).map(
      (el) => el.textContent,
    );
    expect(sectionLabels).toEqual([
      "工作空间",
      "运营与管理",
      "生产力工具",
      "账户与权限",
      "平台运维",
      "偏好设置",
    ]);

    const toggle = within(nav).getByRole("button", { name: "用户高级配置选型" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(within(nav).queryByRole("link", { name: "部署管理" })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(nav).getByRole("link", { name: "部署管理" })).toHaveAttribute(
      "href",
      "/panel/deployments",
    );
    expect(within(nav).getByRole("link", { name: "资源列表" })).toHaveAttribute(
      "href",
      "/panel/resources",
    );
    expect(within(nav).getByRole("link", { name: "接口密钥" })).toHaveAttribute(
      "href",
      "/panel/api-keys",
    );
    expect(within(nav).getByRole("link", { name: "可观测性" })).toHaveAttribute(
      "href",
      "/panel/observability",
    );

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(within(nav).queryByRole("link", { name: "部署管理" })).not.toBeInTheDocument();
  });

  it("renders external zitadel 管理页面 link for admin/operator and hides it from regular users", () => {
    state.host = "console.svc.plus";
    state.pathname = "/panel";
    state.language = "zh";
    state.user = { role: "admin", groups: [], permissions: ["*"] };

    const view = render(<PanelSidebarContent />);
    const adminLink = screen.getByRole("link", { name: "zitadel 管理页面" });
    expect(adminLink).toHaveAttribute("href", "https://iam.svc.plus/ui/console");
    expect(adminLink).toHaveAttribute("target", "_blank");
    expect(adminLink).toHaveAttribute("rel", "noopener noreferrer");

    state.user = { role: "operator", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(screen.getByRole("link", { name: "zitadel 管理页面" })).toHaveAttribute(
      "href",
      "https://iam.svc.plus/ui/console",
    );

    state.user = { role: "user", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(screen.queryByRole("link", { name: "zitadel 管理页面" })).not.toBeInTheDocument();
  });

  it("applies exact activeMatch for dashboard and hides subscription sub-tree when collapsed", () => {
    state.host = "console.svc.plus";
    state.pathname = "/panel/finops";
    state.user = { role: "user", groups: [], permissions: [] };

    const view = render(<PanelSidebarContent />);
    expect(screen.getByRole("link", { name: "总览" })).not.toHaveClass(
      "xds-is-active",
    );
    expect(screen.getByRole("link", { name: "FinOps" })).toHaveClass(
      "xds-is-active",
    );
    expect(screen.getByRole("link", { name: "选择套餐" })).toBeInTheDocument();

    view.rerender(<PanelSidebarContent collapsed />);
    expect(screen.queryByRole("link", { name: "选择套餐" })).not.toBeInTheDocument();
  });

  it("supports ?view=records alias and xconnect:subscription-section-change sync event", () => {
    state.host = "xconnect.svc.plus";
    state.pathname = "/panel/subscription";
    state.user = { role: "user", groups: [], permissions: [] };
    window.history.replaceState({}, "", "/panel/subscription?view=records");

    render(<PanelSidebarContent />);
    expect(screen.getByRole("link", { name: "订阅记录" })).toHaveClass(
      "xds-is-active",
    );

    window.history.replaceState({}, "", "/panel/subscription?section=manage");
    act(() => {
      window.dispatchEvent(new Event("xconnect:subscription-section-change"));
    });
    expect(screen.getByRole("link", { name: "退款与取消" })).toHaveClass(
      "xds-is-active",
    );
    expect(screen.getByRole("link", { name: "订阅记录" })).not.toHaveClass(
      "xds-is-active",
    );
    window.history.replaceState({}, "", "/");
  });

  it("renders disabled vs enabled states for ldp, xconnectZero, and guest public links", () => {
    state.host = "console.svc.plus";
    state.pathname = "/panel";
    state.user = { role: "user", groups: [], permissions: [] };
    const view = render(<PanelSidebarContent />);

    expect(screen.getByText("身份平面").closest("[aria-disabled='true']")).not.toBeNull();
    // xconnectZero grants access to role "user" (OR semantics with permissions)
    expect(screen.getByRole("link", { name: "XConnect Zero" })).toHaveAttribute(
      "href",
      "/panel/xconnect-zero",
    );

    state.user = null;
    view.rerender(<PanelSidebarContent />);
    expect(screen.getByRole("link", { name: "Cloud hub 产品页" })).toHaveAttribute(
      "href",
      "/products/cloud-hub",
    );
    expect(screen.getByText("总览").closest("[aria-disabled='true']")).not.toBeNull();
    expect(screen.queryByRole("link", { name: "XConnect Zero" })).not.toBeInTheDocument();

    process.env.NEXT_PUBLIC_FEATURE_LDP_MODULE = "1";
    resetExtensionRegistryCache();
    state.user = { role: "user", groups: [], permissions: [] };
    view.rerender(<PanelSidebarContent />);
    expect(screen.getByRole("link", { name: "身份平面" })).toHaveAttribute(
      "href",
      "/panel/ldp",
    );
    delete process.env.NEXT_PUBLIC_FEATURE_LDP_MODULE;
    resetExtensionRegistryCache();
  });

  it.each([
    { host: "xconnect-zero.svc.plus", brand: "XConnect Zero" },
    { host: "openplatform.svc.plus", brand: "Open Platform" },
  ])("renders $brand branding and unrestricted nav on $host", ({ host, brand }) => {
    state.host = host;
    state.pathname = "/panel";
    state.user = { role: "admin", groups: [], permissions: ["*"] };

    render(<PanelSidebarContent />);
    const brandHeader = document.querySelector(".xds-sidebar-brand") as HTMLElement;
    expect(within(brandHeader).getByText(brand)).toBeInTheDocument();
    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("link", { name: "Gateway 分组" })).toHaveAttribute(
      "href",
      "/panel/gateway",
    );
    const footer = document.querySelector(".xds-sidebar-foot") as HTMLElement;
    expect(within(footer).getByRole("link", { name: "账号处置台" })).toHaveAttribute(
      "href",
      "/panel/ops/accounts",
    );
  });
});
