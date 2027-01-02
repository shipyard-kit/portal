import { afterEach, describe, expect, it, vi } from "vitest";

import { capabilities } from "@/config/capabilities.generated";
import {
  SURFACE_MANIFESTS,
  resolveSurfaceManifest,
} from "@/config/surface-manifests";
import {
  createExtensionRegistry,
  evaluateFeatureToggle,
  getExtensionRegistry,
  resetExtensionRegistryCache,
} from "@extensions/loader";
import {
  isSidebarItemActive,
  resolveSubNavActiveKey,
} from "@extensions/sidebar";
import type { DashboardExtension } from "@extensions/types";
import {
  SUBSCRIPTION_SECTION_EVENT,
  userCenterFeaturePlugins,
} from "@extensions/builtin/user-center";

const ENV_KEYS = [
  "NEXT_PUBLIC_RUNTIME_ENVIRONMENT",
  "RUNTIME_ENV",
  "NEXT_PUBLIC_FEATURE_AI_AGGREGATOR",
  "NEXT_PUBLIC_FEATURE_AGENT_MODULE",
  "NEXT_PUBLIC_FEATURE_API_MODULE",
  "NEXT_PUBLIC_FEATURE_SUBSCRIPTION_MODULE",
  "NEXT_PUBLIC_FEATURE_LDP_MODULE",
  "NEXT_PUBLIC_FEATURE_XCONNECT_ZERO_MODULE",
  "NEXT_PUBLIC_FEATURE_TEST_TOGGLE",
] as const;

const originalEnv: Record<string, string | undefined> = {};
for (const key of ENV_KEYS) {
  originalEnv[key] = process.env[key];
}

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = originalEnv[key];
    }
  }
  resetExtensionRegistryCache();
});

import type { User } from "@lib/userStore";

function makeUser(overrides: Partial<User> & Pick<User, "id" | "username" | "role">): User {
  return {
    uuid: `${overrides.id}-uuid`,
    proxyUuid: `${overrides.id}-proxy-uuid`,
    email: `${overrides.username}@example.com`,
    mfaEnabled: true,
    mfaPending: false,
    emailVerified: true,
    passwordSet: true,
    groups: [],
    permissions: [],
    isUser: overrides.role === "user",
    isOperator: overrides.role === "operator",
    isAdmin: overrides.role === "admin",
    isReadOnly: false,
    ...overrides,
  };
}

const ADMIN_USER = makeUser({
  id: "u-admin",
  username: "admin",
  role: "admin",
  permissions: ["*"],
});

const OPERATOR_USER = makeUser({
  id: "u-op",
  username: "operator",
  role: "operator",
});

const REGULAR_USER = makeUser({
  id: "u-reg",
  username: "alice",
  role: "user",
});

const GUEST_USER = null;

// Exact BEFORE baseline from whitepaper audit (#158 §4) for admin on console.svc.plus
const EXPECTED_ADMIN_SECTIONS_ZH = [
  {
    id: "workspace",
    label: "工作空间",
    collapsible: false,
    items: [
      { id: "dashboard", href: "/panel", label: "总览", activeMatch: "exact" },
      { id: "finops", href: "/panel/finops", label: "FinOps", activeMatch: "startsWith" },
      { id: "globalMesh", href: "/panel/cloud-hub", label: "Cloud hub 拓扑", activeMatch: "startsWith" },
      { id: "productsGlobalMesh", href: "/products/cloud-hub", label: "Cloud hub 产品页", activeMatch: "startsWith" },
      { id: "panel-ai-workspace", href: "/panel/ai-workspace", label: "AI Workspace", activeMatch: "startsWith" },
    ],
  },
  {
    id: "admin",
    label: "运营与管理",
    collapsible: false,
    items: [
      { id: "agents", href: "/panel/agent", label: "Agent 分组", activeMatch: "startsWith" },
      { id: "gateway", href: "/panel/gateway", label: "Gateway 分组", activeMatch: "startsWith" },
      { id: "ops", href: "/panel/ops", label: "运营工作台", activeMatch: "exact" },
      { id: "ops-accounts", href: "/panel/ops/accounts", label: "账号处置台", activeMatch: "startsWith" },
      { id: "ops-billing-plans", href: "/panel/ops/billing/plans", label: "套餐与订阅", activeMatch: "startsWith" },
      { id: "ops-billing-ledger", href: "/panel/ops/billing/ledger", label: "账单与对账", activeMatch: "startsWith" },
      { id: "ops-audit", href: "/panel/ops/audit", label: "审计与系统", activeMatch: "startsWith" },
      { id: "ops-system", href: "/panel/ops/system", label: "系统管理", activeMatch: "startsWith" },
      { id: "ops-ai-bot-policy", href: "/panel/ops/ai-bot-policy", label: "AI Bot 与 SEO/GEO 策略", activeMatch: "startsWith" },
      { id: "ops-traffic-dispatch", href: "/panel/ops/traffic-dispatch", label: "流量调度", activeMatch: "startsWith" },
      { id: "ops-tracing", href: "/panel/ops/tracing", label: "链路调试", activeMatch: "startsWith" },
      { id: "ops-ai-gateway", href: "/panel/ops/ai-gateway", label: "AI Gateway 管理", activeMatch: "startsWith" },
      { id: "ops-xworkmate-runtime", href: "/panel/ops/xworkmate-runtime", label: "XWorkmate 运行时", activeMatch: "startsWith" },
      { id: "ops-feature-flags", href: "/panel/ops/feature-flags", label: "特性开关治理", activeMatch: "startsWith" },
      { id: "ops-zitadel-console", href: "https://iam.svc.plus/ui/console", label: "zitadel 管理页面", activeMatch: "startsWith" },
      { id: "management", href: "/panel/management", label: "Management", activeMatch: "startsWith" },
    ],
  },
  {
    id: "productivity",
    label: "生产力工具",
    collapsible: false,
    items: [
      { id: "apis", href: "/panel/connector", label: "接口集成", activeMatch: "startsWith" },
      { id: "ai-aggregator", href: "/panel/ai-aggregator", label: "AI Aggregator", activeMatch: "startsWith" },
    ],
  },
  {
    id: "management",
    label: "账户与权限",
    collapsible: false,
    items: [
      { id: "subscription", href: "/panel/subscription", label: "订阅计划", activeMatch: "startsWith" },
      { id: "team", href: "/panel/team", label: "Team management", activeMatch: "startsWith" },
      { id: "ldp", href: "/panel/ldp", label: "身份平面", activeMatch: "startsWith" },
      { id: "xconnectZero", href: "/panel/xconnect-zero", label: "XConnect Zero", activeMatch: "startsWith" },
    ],
  },
  {
    id: "platform-operations",
    label: "平台运维",
    collapsible: false,
    items: [
      { id: "platformOperations", href: "/panel/operations", label: "操作中心", activeMatch: "exact" },
      { id: "platformOperationsReleases", href: "/panel/operations/releases", label: "发布记录", activeMatch: "startsWith" },
      { id: "platformOperationsEnvironments", href: "/panel/operations/environments", label: "环境", activeMatch: "startsWith" },
      { id: "platformOperationsAudit", href: "/panel/operations/audit", label: "审计", activeMatch: "startsWith" },
      { id: "platformOperationsVault", href: "/panel/operations/vault-access", label: "Vault 与访问", activeMatch: "startsWith" },
    ],
  },
  {
    id: "preferences",
    label: "偏好设置",
    collapsible: false,
    items: [
      { id: "appearance", href: "/panel/appearance", label: "个性化", activeMatch: "startsWith" },
      { id: "settings", href: "/panel/settings", label: "系统设置", activeMatch: "startsWith" },
    ],
  },
  {
    id: "infra",
    label: "用户高级配置选型",
    collapsible: true,
    items: [
      { id: "deployments", href: "/panel/deployments", label: "部署管理", activeMatch: "startsWith" },
      { id: "resources", href: "/panel/resources", label: "资源列表", activeMatch: "startsWith" },
      { id: "apiKeys", href: "/panel/api-keys", label: "接口密钥", activeMatch: "startsWith" },
      { id: "logs", href: "/panel/observability", label: "可观测性", activeMatch: "startsWith" },
    ],
  },
] as const;

const EXPECTED_ADMIN_SECTION_LABELS_EN: Record<string, string> = {
  workspace: "Workspace",
  admin: "Admin & Operations",
  productivity: "Productivity Tools",
  management: "Accounts & Access",
  "platform-operations": "Platform Operations",
  preferences: "Preferences",
  infra: "Advanced configuration",
};

const EXPECTED_ADMIN_ITEM_LABELS_EN: Record<string, string> = {
  dashboard: "Overview",
  finops: "FinOps",
  globalMesh: "Cloud hub",
  productsGlobalMesh: "Cloud hub Showcase",
  "panel-ai-workspace": "AI Workspace",
  agents: "Agent Groups",
  gateway: "Gateway Groups",
  ops: "Operations Workbench",
  "ops-accounts": "Account Triage",
  "ops-billing-plans": "Plans & Subscriptions",
  "ops-billing-ledger": "Billing & Ledger",
  "ops-audit": "Audit Logs",
  "ops-system": "System Management",
  "ops-ai-bot-policy": "AI Bot & SEO/GEO Policy",
  "ops-traffic-dispatch": "Traffic Dispatch",
  "ops-tracing": "Trace Debugging",
  "ops-ai-gateway": "AI Gateway Admin",
  "ops-xworkmate-runtime": "XWorkmate Runtime",
  "ops-feature-flags": "Feature Flags",
  "ops-zitadel-console": "zitadel 管理页面",
  management: "Management",
  apis: "APIs",
  "ai-aggregator": "AI Aggregator",
  subscription: "Subscription",
  team: "Team management",
  ldp: "LDP",
  xconnectZero: "XConnect Zero",
  platformOperations: "Operations",
  platformOperationsReleases: "Releases",
  platformOperationsEnvironments: "Environments",
  platformOperationsAudit: "Audit",
  platformOperationsVault: "Vault & Access",
  appearance: "Appearance",
  settings: "Settings",
  deployments: "Deployments",
  resources: "Resources",
  apiKeys: "API Keys",
  logs: "Observability",
};

describe("sidebar pluginization & kernel parity", () => {
  it("preserves the 4-module capability projection and decomposes user-center into 6 cohesive plugins", () => {
    const registry = getExtensionRegistry();

    expect(registry.extensions.map((ext) => ext.id)).toEqual([
      "builtin.user-center",
      "builtin.infra",
      "builtin.xconnect-zero",
      "builtin.platform-operations",
    ]);

    const expectedTotalRoutes = capabilities.builtinModuleIds.reduce(
      (sum, id) => sum + capabilities.builtinRouteContracts[id].length,
      0,
    );
    expect(registry.routes).toHaveLength(expectedTotalRoutes);
    expect(registry.routes).toHaveLength(37);

    expect(userCenterFeaturePlugins.map((p) => p.id)).toEqual([
      "user-center.workspace",
      "user-center.productivity",
      "user-center.subscription",
      "user-center.accounts",
      "user-center.preferences",
      "user-center.ops",
    ]);

    const seenIds = new Set<string>();
    const seenPaths = new Set<string>();
    for (const plugin of userCenterFeaturePlugins) {
      for (const route of plugin.routes) {
        const id = route.id ?? route.path;
        expect(seenIds.has(id)).toBe(false);
        expect(seenPaths.has(route.path)).toBe(false);
        seenIds.add(id);
        seenPaths.add(route.path);
      }
    }
    expect(seenIds.size).toBe(26);

    // Hidden accounts route remains registered and routable
    expect(registry.getRoute("/panel/account")?.sidebar?.hidden).toBe(true);
    // Gateway lives in declarative sidebarItems, keeping xconnect_zero 1-route contract intact
    expect(
      registry.extensions.find((ext) => ext.id === "builtin.xconnect-zero")
        ?.routes,
    ).toHaveLength(1);
    expect(registry.sidebarItems.map((item) => item.id)).toContain("gateway");
  });

  it("matches exact BEFORE baseline sections, order, routes, activeMatch, and zh/en labels for admin on console.svc.plus", () => {
    const registry = getExtensionRegistry();

    const zhSections = registry.resolveSidebar({
      user: ADMIN_USER,
      surfaceManifest: SURFACE_MANIFESTS.console,
      language: "zh",
    });

    expect(
      zhSections.map((section) => ({
        id: section.id,
        label: section.label,
        collapsible: section.collapsible,
        items: section.items.map((item) => ({
          id: item.id,
          href: item.href,
          label: item.label,
          activeMatch: item.activeMatch,
        })),
      })),
    ).toEqual(EXPECTED_ADMIN_SECTIONS_ZH);

    // Collapsible infra starts collapsed by default with exact ariaId
    const infra = zhSections.find((s) => s.id === "infra")!;
    expect(infra.defaultExpanded).toBe(false);
    expect(infra.ariaId).toBe("panel-advanced-configuration");

    // Verify exact English labels and identical ordering
    const enSections = registry.resolveSidebar({
      user: ADMIN_USER,
      surfaceManifest: SURFACE_MANIFESTS.console,
      language: "en",
    });

    expect(enSections.map((s) => s.id)).toEqual(
      EXPECTED_ADMIN_SECTIONS_ZH.map((s) => s.id),
    );
    for (const section of enSections) {
      expect(section.label).toBe(EXPECTED_ADMIN_SECTION_LABELS_EN[section.id]);
      for (const item of section.items) {
        expect(item.label).toBe(EXPECTED_ADMIN_ITEM_LABELS_EN[item.id!]);
      }
    }
  });

  it("preserves RBAC filtering and disabled states across operator, user, admin-group, and guest", () => {
    const registry = getExtensionRegistry();
    const manifest = SURFACE_MANIFESTS.console;

    // Operator: keeps admin/gateway/platform-operations, hides ops-tracing
    const opSections = registry.resolveSidebar({
      user: OPERATOR_USER,
      surfaceManifest: manifest,
      language: "zh",
    });
    const opAdminIds = opSections
      .find((s) => s.id === "admin")!
      .items.map((i) => i.id);
    expect(opAdminIds).toContain("agents");
    expect(opAdminIds).toContain("gateway");
    expect(opAdminIds).not.toContain("ops-tracing");
    expect(opSections.some((s) => s.id === "platform-operations")).toBe(true);

    // Regular user: hides admin/platform-operations/settings, keeps workspace/productivity/management/preferences/infra
    const userSections = registry.resolveSidebar({
      user: REGULAR_USER,
      surfaceManifest: manifest,
      language: "zh",
    });
    expect(userSections.map((s) => s.id)).toEqual([
      "workspace",
      "productivity",
      "management",
      "preferences",
      "infra",
    ]);
    const userMgmt = userSections.find((s) => s.id === "management")!.items;
    expect(userMgmt.map((i) => i.id)).toEqual([
      "subscription",
      "team",
      "ldp",
      "xconnectZero",
    ]);
    expect(userMgmt.find((i) => i.id === "subscription")?.disabled).toBe(false);
    expect(userMgmt.find((i) => i.id === "ldp")?.disabled).toBe(true);
    // xconnectZero allows role "user" per resolveAccess (OR semantics with permissions)
    expect(userMgmt.find((i) => i.id === "xconnectZero")?.disabled).toBe(false);

    // User with admin-equivalent group inherits admin visibility
    for (const group of ["Admin", "administrator", "root"]) {
      const grouped = registry.resolveSidebar({
        user: { ...REGULAR_USER, groups: [group] },
        surfaceManifest: manifest,
        language: "zh",
      });
      expect(grouped.some((s) => s.id === "admin")).toBe(true);
      expect(grouped.some((s) => s.id === "platform-operations")).toBe(true);
    }

    // Guest: role-gated sections hidden; login-gated items disabled; public showcase stays enabled
    const guestSections = registry.resolveSidebar({
      user: GUEST_USER,
      surfaceManifest: manifest,
      language: "zh",
    });
    expect(guestSections.map((s) => s.id)).toEqual([
      "workspace",
      "productivity",
      "management",
      "preferences",
      "infra",
    ]);
    const guestWorkspace = guestSections.find((s) => s.id === "workspace")!.items;
    expect(guestWorkspace.find((i) => i.id === "dashboard")?.disabled).toBe(true);
    expect(
      guestWorkspace.find((i) => i.id === "productsGlobalMesh")?.disabled,
    ).toBe(false);
  });

  it("gates sections and footer CTAs across all five surface-manifest hosts", () => {
    const registry = getExtensionRegistry();

    const xconnectAdmin = registry.resolveSidebar({
      user: ADMIN_USER,
      surfaceManifest: resolveSurfaceManifest("xconnect.svc.plus"),
      language: "zh",
    });
    expect(xconnectAdmin.flatMap((s) => s.items.map((i) => i.id))).toEqual([
      "dashboard",
      "subscription",
      "ldp",
      "appearance",
    ]);
    expect(
      registry.resolveFooterAction({
        user: ADMIN_USER,
        surfaceManifest: resolveSurfaceManifest("xconnect.svc.plus"),
        language: "zh",
      }),
    ).toMatchObject({
      id: "footer-subscription",
      href: "/panel/subscription",
      label: "订阅方案",
    });

    for (const host of [
      "console.svc.plus",
      "xworkmate.svc.plus",
      "xconnect-zero.svc.plus",
      "openplatform.svc.plus",
      "xworktech.com",
      "",
    ]) {
      const manifest = resolveSurfaceManifest(host);
      expect(
        registry.resolveFooterAction({
          user: ADMIN_USER,
          surfaceManifest: manifest,
          language: "zh",
        }),
      ).toMatchObject({
        id: "footer-account-triage",
        href: "/panel/ops/accounts",
        label: "账号处置台",
      });
      expect(
        registry.resolveFooterAction({
          user: OPERATOR_USER,
          surfaceManifest: manifest,
          language: "en",
        }),
      ).toMatchObject({
        id: "footer-account-triage",
        href: "/panel/ops/accounts",
        label: "Account Triage",
      });
      expect(
        registry.resolveFooterAction({
          user: REGULAR_USER,
          surfaceManifest: manifest,
          language: "zh",
        }),
      ).toMatchObject({
        id: "footer-subscription",
        href: "/panel/subscription",
        label: "订阅方案",
      });
      expect(
        registry.resolveFooterAction({
          user: GUEST_USER,
          surfaceManifest: manifest,
          language: "en",
        }),
      ).toMatchObject({
        id: "footer-subscription",
        href: "/panel/subscription",
        label: "Subscription",
      });
    }
  });

  it("preserves declarative subscription subNav contract and query/event resolution", () => {
    const registry = getExtensionRegistry();
    const sections = registry.resolveSidebar({
      user: REGULAR_USER,
      surfaceManifest: SURFACE_MANIFESTS.xconnect,
      language: "zh",
    });
    const subscription = sections
      .find((s) => s.id === "management")!
      .items.find((i) => i.id === "subscription")!;

    expect(SUBSCRIPTION_SECTION_EVENT).toBe(
      "xconnect:subscription-section-change",
    );
    expect(subscription.subNav?.queryParam).toBe("section");
    expect(subscription.subNav?.defaultKey).toBe("overview");
    expect(subscription.subNav?.syncEvent).toBe(SUBSCRIPTION_SECTION_EVENT);
    expect(subscription.subNav?.hideWhenCollapsed).toBe(true);
    expect(subscription.subNav?.items.map((i) => [i.key, i.href, i.label])).toEqual([
      ["overview", "/panel/subscription", "我的订阅"],
      ["plans", "/panel/subscription?section=plans", "选择套餐"],
      ["usage", "/panel/subscription?section=usage", "用量明细"],
      ["records", "/panel/subscription?section=records", "订阅记录"],
      ["manage", "/panel/subscription?section=manage", "退款与取消"],
    ]);

    expect(resolveSubNavActiveKey(subscription.subNav!, "")).toBe("overview");
    expect(resolveSubNavActiveKey(subscription.subNav!, "?section=usage")).toBe(
      "usage",
    );
    expect(resolveSubNavActiveKey(subscription.subNav!, "?view=records")).toBe(
      "records",
    );
    expect(
      resolveSubNavActiveKey(subscription.subNav!, "?section=unknown"),
    ).toBe("overview");
  });

  it("evaluates activeMatch strategies and generic featureToggle bindings", () => {
    expect(isSidebarItemActive("/panel", "/panel", "exact")).toBe(true);
    expect(isSidebarItemActive("/panel/finops", "/panel", "exact")).toBe(false);
    expect(
      isSidebarItemActive("/panel/operations", "/panel/operations", "exact"),
    ).toBe(true);
    expect(
      isSidebarItemActive(
        "/panel/operations/releases",
        "/panel/operations",
        "exact",
      ),
    ).toBe(false);
    expect(
      isSidebarItemActive("/panel/subscription", "/panel/subscription?section=plans", "startsWith"),
    ).toBe(true);

    // Generic toggle resolution respects env override > feature-toggles.json
    process.env.NEXT_PUBLIC_RUNTIME_ENVIRONMENT = "prod";
    delete process.env.NEXT_PUBLIC_FEATURE_TEST_TOGGLE;
    expect(
      evaluateFeatureToggle({
        category: "xconnect",
        feature: "ai_aggregator",
        envVar: "NEXT_PUBLIC_FEATURE_TEST_TOGGLE",
      }),
    ).toBe(false);

    process.env.NEXT_PUBLIC_FEATURE_TEST_TOGGLE = "true";
    expect(
      evaluateFeatureToggle({
        category: "xconnect",
        feature: "ai_aggregator",
        envVar: "NEXT_PUBLIC_FEATURE_TEST_TOGGLE",
      }),
    ).toBe(true);

    process.env.NEXT_PUBLIC_RUNTIME_ENVIRONMENT = "uat";
    process.env.NEXT_PUBLIC_FEATURE_TEST_TOGGLE = "off";
    expect(
      evaluateFeatureToggle({
        category: "xconnect",
        feature: "ai_aggregator",
        envVar: "NEXT_PUBLIC_FEATURE_TEST_TOGGLE",
      }),
    ).toBe(false);

    delete process.env.NEXT_PUBLIC_FEATURE_TEST_TOGGLE;
    expect(
      evaluateFeatureToggle({
        category: "xconnect",
        feature: "ai_aggregator",
        envVar: "NEXT_PUBLIC_FEATURE_TEST_TOGGLE",
      }),
    ).toBe(true);
  });

  it("supports adding and disabling third-party plugins cleanly without modifying kernel code", () => {
    const mockLoader = vi.fn(async () => ({ default: () => null }));
    const syntheticPlugins: DashboardExtension[] = [
      {
        id: "test.base",
        meta: { title: "Base", description: "Base", version: "1.0.0" },
        sidebarSections: [
          { id: "core", title: "Core", labels: { zh: "核心", en: "Core" }, order: 1 },
        ],
        routes: [
          {
            id: "alpha",
            path: "/panel/alpha",
            label: "Alpha",
            loader: mockLoader,
            sidebar: { section: "core", order: 10 },
          },
          {
            id: "gamma",
            path: "/panel/gamma",
            label: "Gamma",
            loader: mockLoader,
            sidebar: { section: "core", order: 20 },
          },
        ],
        sidebarFooterActions: [
          {
            id: "base-cta",
            href: "/panel/alpha",
            label: "Alpha CTA",
            priority: 10,
          },
        ],
      },
      {
        id: "test.addon",
        meta: { title: "Addon", description: "Addon", version: "1.0.0" },
        featureFlag: {
          id: "test.addon",
          title: "Addon",
          description: "Toggle addon",
          envVar: "NEXT_PUBLIC_FEATURE_TEST_TOGGLE",
          defaultEnabled: true,
        },
        routes: [],
        sidebarItems: [
          {
            id: "beta",
            href: "/panel/beta",
            label: "Beta",
            labels: { zh: "贝塔", en: "Beta" },
            section: "core",
            order: 99,
            insertAfter: "alpha",
          },
        ],
        sidebarFooterActions: [
          {
            id: "addon-cta",
            href: "/panel/beta",
            label: "Beta CTA",
            priority: 50,
          },
        ],
      },
    ];

    process.env.NEXT_PUBLIC_FEATURE_TEST_TOGGLE = "1";
    const enabledRegistry = createExtensionRegistry(syntheticPlugins);
    const enabledItems = enabledRegistry.resolveSidebar({
      user: REGULAR_USER,
      surfaceManifest: SURFACE_MANIFESTS.console,
      language: "zh",
    })[0].items;
    expect(enabledItems.map((i) => i.id)).toEqual(["alpha", "beta", "gamma"]);
    expect(enabledItems[1].disabled).toBe(false);
    expect(
      enabledRegistry.resolveFooterAction({
        user: REGULAR_USER,
        surfaceManifest: SURFACE_MANIFESTS.console,
        language: "zh",
      })?.id,
    ).toBe("addon-cta");

    process.env.NEXT_PUBLIC_FEATURE_TEST_TOGGLE = "0";
    const disabledRegistry = createExtensionRegistry(syntheticPlugins);
    const disabledItems = disabledRegistry.resolveSidebar({
      user: REGULAR_USER,
      surfaceManifest: SURFACE_MANIFESTS.console,
      language: "zh",
    })[0].items;
    expect(disabledItems.find((i) => i.id === "beta")?.disabled).toBe(true);
    expect(
      disabledRegistry.resolveFooterAction({
        user: REGULAR_USER,
        surfaceManifest: SURFACE_MANIFESTS.console,
        language: "zh",
      })?.id,
    ).toBe("base-cta");
  });
});
