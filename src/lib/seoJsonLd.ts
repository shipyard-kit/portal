import {
  BRAND_ORIGIN,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
  type SiteHostProfile,
} from "@/lib/seoHostPolicy";
import { COMPANY_GITHUB_ORGANIZATIONS, PRODUCT_SOURCES } from "@/lib/company";
import { DEFAULT_CATALOG_PLANS, planDescription, planFamily } from "@/modules/billing/catalog";
import xconnectContent from "@/data/content/xconnect.json";
import xconnectZeroContent from "@/data/content/xconnect-zero.json";
import xworkmateLanding from "@/data/content/xworkmate-landing.json";
import openPlatformContent from "@/data/content/open-platform.json";
import { dshPluginsLanding } from "@/lib/dshPluginsLanding";

export const DEFAULT_SITE_DESCRIPTION =
  "XWork Technologies LLC 提供三个开源产品与一套平台解决方案：XWorkmate（基于 DeepSeek Harness 的 AI 工作空间）、XConnect（跨端 AI 连接与诊断）、XConnect Zero（可自建零信任内网互联）及 Open Platform（开源基础设施与多云治理）。";

function buildOrganizationJsonLd(origin: string, includeId = true) {
  return {
    "@type": "Organization",
    ...(includeId ? { "@id": `${origin}#organization` } : {}),
    name: "XWork Technologies LLC",
    url: origin,
    logo: `${origin}/icons/xwork-logo-512.png`,
    description: DEFAULT_SITE_DESCRIPTION,
    sameAs: [
      ...COMPANY_GITHUB_ORGANIZATIONS.map(({ href }) => href),
      "https://x.com/manbuzhe2026",
      "https://www.linkedin.com/in/haitaopan/",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      email: "support@xworktech.com",
      contactType: "customer support",
    },
  };
}

export function buildJsonLdGraph(profile: SiteHostProfile, siteUrl: string) {
  switch (profile) {
    case "brand":
      return [
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "WebSite",
          "@id": `${BRAND_ORIGIN}#website`,
          name: "XWork Technologies",
          url: BRAND_ORIGIN,
          description: DEFAULT_SITE_DESCRIPTION,
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        {
          "@type": "ItemList",
          "@id": `${BRAND_ORIGIN}#catalog`,
          name: "XWork Technologies Products & Open Platform",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              item: {
                "@type": "SoftwareApplication",
                name: "XWorkmate",
                url: `${BRAND_ORIGIN}/products/xworkmate/`,
                applicationCategory: "BusinessApplication",
                operatingSystem: "macOS, Windows, Linux, iOS, Android, Web",
                offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                description:
                  "Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.",
              },
            },
            {
              "@type": "ListItem",
              position: 2,
              item: {
                "@type": "SoftwareApplication",
                name: "XConnect",
                url: `${BRAND_ORIGIN}/products/xconnect/`,
                applicationCategory: "NetworkingApplication",
                operatingSystem: "macOS, Windows, Linux, iOS, Android",
                offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                description:
                  "Open-source cross-platform AI connectivity and real-time link diagnostics client.",
              },
            },
            {
              "@type": "ListItem",
              position: 3,
              item: {
                "@type": "SoftwareApplication",
                name: "XConnect Zero",
                url: `${BRAND_ORIGIN}/products/xconnect-zero/`,
                applicationCategory: "SecurityApplication",
                operatingSystem: "Linux, macOS, Docker, Windows",
                offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
                description:
                  "Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.",
              },
            },
            {
              "@type": "ListItem",
              position: 4,
              item: {
                "@type": "SoftwareSourceCode",
                name: "Open Platform",
                url: `${BRAND_ORIGIN}/products/open-platform/`,
                codeRepository:
                  "https://github.com/shipyard-platform/orchestrator",
                description:
                  "Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.",
              },
            },
          ],
        },
      ];

    case "svc-plus":
      return [
        {
          "@type": "WebSite",
          "@id": `${SVC_PLUS_ORIGIN}#website`,
          name: "SVC Plus",
          url: SVC_PLUS_ORIGIN,
          description: DEFAULT_SITE_DESCRIPTION,
          publisher: {
            "@type": "Organization",
            "@id": `${BRAND_ORIGIN}#organization`,
            name: "XWork Technologies LLC",
            url: BRAND_ORIGIN,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
      ];

    case "xconnect":
      return [
        {
          "@type": "WebSite",
          "@id": `${XCONNECT_ORIGIN}#website`,
          name: "XConnect",
          url: XCONNECT_ORIGIN,
          description: DEFAULT_SITE_DESCRIPTION,
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareApplication",
          name: "XConnect",
          url: XCONNECT_ORIGIN,
          applicationCategory: "NetworkingApplication",
          operatingSystem: "macOS, Windows, Linux, iOS, Android",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Open-source cross-platform AI connectivity client with real-time diagnostics and repair guidance.",
        },
      ];

    case "xworkmate":
      return [
        {
          "@type": "WebSite",
          "@id": `${XWORKMATE_ORIGIN}#website`,
          name: "XWorkmate",
          url: XWORKMATE_ORIGIN,
          description:
            "Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.",
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareApplication",
          name: "XWorkmate",
          url: XWORKMATE_ORIGIN,
          applicationCategory: "BusinessApplication",
          operatingSystem: "macOS, Windows, Linux, iOS, Android, Web",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.",
        },
      ];

    case "xconnect-zero":
      return [
        {
          "@type": "WebSite",
          "@id": `${XCONNECT_ZERO_ORIGIN}#website`,
          name: "XConnect Zero",
          url: XCONNECT_ZERO_ORIGIN,
          description:
            "Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.",
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareApplication",
          name: "XConnect Zero",
          url: XCONNECT_ZERO_ORIGIN,
          applicationCategory: "SecurityApplication",
          operatingSystem: "Linux, macOS, Docker, Windows",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.",
        },
      ];

    case "open-platform":
      return [
        {
          "@type": "WebSite",
          "@id": `${OPEN_PLATFORM_ORIGIN}#website`,
          name: "Open Platform",
          url: OPEN_PLATFORM_ORIGIN,
          description:
            "Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.",
          publisher: {
            "@id": `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          "@type": "SoftwareSourceCode",
          name: "Open Platform",
          url: OPEN_PLATFORM_ORIGIN,
          codeRepository:
            "https://github.com/shipyard-platform/orchestrator",
          description:
            "Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.",
        },
      ];

    case "console":
    case "internal":
      return [
        buildOrganizationJsonLd(siteUrl, false),
        {
          "@type": "SoftwareApplication",
          name: "XWorkmate",
          applicationCategory: "BusinessApplication",
          operatingSystem: "macOS, Windows, Linux, Android, Web",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description:
            "Unified AI workspace connecting models, autonomous agents, tools, and enterprise data.",
        },
        {
          "@type": "WebSite",
          name: "XWork Technologies",
          url: siteUrl,
          description: DEFAULT_SITE_DESCRIPTION,
        },
      ];
  }
}

export type CoreProductSchemaSlug =
  | "xworkmate"
  | "xconnect"
  | "xconnect-zero"
  | "ai-workspace"
  | "open-platform";

type ProductSchemaConfig = {
  name: string;
  applicationCategory: string;
  operatingSystem: string;
  description: string;
  softwareHelpUrl: (origin: string) => string;
  license?: string;
  offers: (origin: string) => Array<Record<string, unknown>>;
  faqs: Array<{ question: string; answer: string }>;
};

function buildBreadcrumbList(
  origin: string,
  items: Array<{ name: string; path: string }>,
) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? `${origin}/` : `${origin}${item.path}`,
    })),
  };
}

function buildFaqPage(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answer,
      },
    })),
  };
}

const CORE_PRODUCT_SCHEMAS: Record<CoreProductSchemaSlug, ProductSchemaConfig> = {
  xworkmate: {
    name: "XWorkmate",
    applicationCategory: "BusinessApplication",
    operatingSystem: "macOS, Windows, Linux, Android, iOS, Web",
    description: xworkmateLanding.zh.intro,
    softwareHelpUrl: (origin) => `${origin}/docs/`,
    offers: (origin) => [
      {
        "@type": "Offer",
        name: "开源自建与免费入门访问",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: `${origin}/download/`,
      },
      {
        "@type": "Offer",
        name: "托管与商业订阅方案",
        url: `${origin}/prices/`,
        availability: "https://schema.org/InStock",
      },
    ],
    faqs: [
      {
        question: "XWorkmate 支持哪些平台？",
        answer:
          "XWorkmate 客户端发布支持 macOS、Windows、Linux、Android，并可配合 Web 与移动端协同使用；具体安装包与版本以公开下载中心及 GitHub Releases 为准。",
      },
      {
        question: "XWorkmate 是开源软件吗？可以自主部署吗？",
        answer:
          "是的。XWorkmate App 与 XWorkmate Bridge 运行时均在 GitHub 开源，支持本地部署与连接自有模型、工具及数据，同时提供托管入口。",
      },
      {
        question: "使用 XWorkmate 如何计费？",
        answer:
          "公开产品信息、文档与源码无需登录即可访问，支持免费起步；托管订阅与按需商业方案的配额和价格请以公开定价页为准，上游模型与自建基础设施成本由用户自行承担。",
      },
    ],
  },
  xconnect: {
    name: "XConnect",
    applicationCategory: "NetworkingApplication",
    operatingSystem: "iOS, Android, macOS, Windows, Linux",
    description: xconnectContent.zh.sharing.description,
    softwareHelpUrl: (origin) => `${origin}/docs/`,
    offers: (origin) => [
      {
        "@type": "Offer",
        name: "自建配置免费使用",
        price: "0",
        priceCurrency: "CNY",
        availability: "https://schema.org/InStock",
        url: `${origin}/download/`,
      },
      {
        "@type": "Offer",
        name: "托管订阅方案（Plus / Pro / Custom）",
        url: `${origin}/prices/`,
        availability: "https://schema.org/InStock",
      },
    ],
    faqs: [
      {
        question: "XConnect 支持哪些操作系统？",
        answer:
          "XConnect 支持 iOS、Android、macOS、Windows 和 Linux 五大平台（不支持华为纯血鸿蒙系统），并提供实时链路诊断与修复引导。",
      },
      {
        question: "XConnect 自建配置与托管订阅有什么区别？",
        answer:
          "使用自有节点配置可免费使用开源客户端；若选择托管服务，可在定价页订阅 Plus、Pro 或 Custom 方案，iOS 用户亦可在应用内通过 Apple 订阅托管服务。",
      },
      {
        question: "新用户有体验流量吗？",
        answer:
          "新注册账号可获得一次性 5 GB 公共节点体验流量（覆盖 Media-Pool 与 Pro-EC2-Pool，不含私有独享节点）；用尽或到期后进入暂停流量模式，控制台登录不受影响。",
      },
    ],
  },
  "xconnect-zero": {
    name: "XConnect Zero",
    applicationCategory: "SecurityApplication",
    operatingSystem: "Linux, macOS, Windows, Docker",
    description: xconnectZeroContent.zh.hero.subtitle,
    softwareHelpUrl: (origin) => `${origin}/docs/`,
    license: "https://www.apache.org/licenses/LICENSE-2.0",
    offers: (origin) => [
      {
        "@type": "Offer",
        name: "Apache-2.0 开源私有化自建",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: `${origin}/products/xconnect-zero/`,
      },
    ],
    faqs: [
      {
        question: "XConnect Zero 采用什么开源协议和底层架构？",
        answer:
          "XConnect Zero 采用 Apache-2.0 开源协议，由单二进制终端 XConnect-One、Linux 中继 XConnect-Gateway 与控制面组成，基于 VLESS/XHTTP TLS（443）承载加密 WireGuard 隧道。",
      },
      {
        question: "XConnect Zero 支持哪些运行环境？",
        answer:
          "支持 Linux、macOS、Windows 与 Docker，可用于打通开发机、无 systemd 容器与私有集群。",
      },
      {
        question: "是否支持完全私有化部署？",
        answer:
          "支持。XConnect Zero 面向私有化自建零信任内网互联设计，用户可在自有基础设施中部署控制面与中继节点。",
      },
    ],
  },
  "ai-workspace": {
    name: "AI Workspace",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, macOS, Windows, Linux, iOS, Android",
    description: dshPluginsLanding.zh.seo.description,
    softwareHelpUrl: (origin) => `${origin}/docs/`,
    offers: (origin) => [
      {
        "@type": "Offer",
        name: "浏览器直接体验与开源生态",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: `${origin}/products/ai-workspace/`,
      },
      {
        "@type": "Offer",
        name: "商业订阅与定制方案",
        url: `${origin}/prices/`,
        availability: "https://schema.org/InStock",
      },
    ],
    faqs: [
      {
        question: "AI Workspace 需要安装客户端吗？",
        answer:
          "无需安装即可在浏览器中直接发起对话、任务、工具调用与交付，同时支持与 XWorkmate 桌面端及移动端协同使用。",
      },
      {
        question: "AI Workspace 与 XWorkmate 是什么关系？",
        answer:
          "AI Workspace 提供零安装的浏览器在线协同入口，XWorkmate 提供本地桌面/移动客户端与 Bridge 运行时，两者共用统一的多模型与 Agent 协作工作流。",
      },
      {
        question: "如何查看 AI Workspace 的文档与定价？",
        answer:
          "公开产品文档位于 /docs/，订阅、按量及定制方案的配额与结算规则可在 /prices/ 查看。",
      },
    ],
  },
  "open-platform": {
    name: "Open Platform",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Linux, Kubernetes, Multi-Cloud",
    description: openPlatformContent.zh.hero.subtitle,
    softwareHelpUrl: (origin) => `${origin}/docs/`,
    offers: (origin) => [
      {
        "@type": "Offer",
        name: "开源云中立平台架构与蓝图",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: `${origin}/products/open-platform/`,
      },
      {
        "@type": "Offer",
        name: "企业定制与开源咨询服务",
        url: `${origin}/prices/`,
        availability: "https://schema.org/InStock",
      },
    ],
    faqs: [
      {
        question: "Open Platform 解决什么问题？",
        answer:
          "Open Platform 面向自主部署与多云平台建设，整合 IaC、GitOps、安全、身份认证与可观测性，帮助团队从架构选型到交付治理全程保留对代码、数据与部署的控制权。",
      },
      {
        question: "Open Platform 是否绑定特定云厂商？",
        answer:
          "不绑定。Open Platform 采用云中立开放基础设施路线，适用于自建机房、单一云与多云混合部署场景。",
      },
      {
        question: "如何获取源码与架构白皮书？",
        answer:
          "相关仓库全部公开托管在 GitHub（shipyard-kit / shipyard-platform），完整架构文档与白皮书可在 /docs/ 免费查阅。",
      },
    ],
  },
};

export function buildProductPageJsonLd(
  slug: CoreProductSchemaSlug,
  origin: string = BRAND_ORIGIN,
): Record<string, unknown> {
  const normalizedOrigin = origin.replace(/\/$/, "");
  const config = CORE_PRODUCT_SCHEMAS[slug];
  const canonicalUrl = `${normalizedOrigin}/products/${slug}/`;
  const sources = PRODUCT_SOURCES[slug];

  const appNode: Record<string, unknown> = {
    "@type": "SoftwareApplication",
    "@id": `${canonicalUrl}#software`,
    name: config.name,
    applicationCategory: config.applicationCategory,
    operatingSystem: config.operatingSystem,
    description: config.description,
    url: canonicalUrl,
    publisher: {
      "@id": `${normalizedOrigin}#organization`,
      "@type": "Organization",
      name: "XWork Technologies LLC",
      url: `${normalizedOrigin}/`,
    },
    softwareHelp: {
      "@type": "CreativeWork",
      url: config.softwareHelpUrl(normalizedOrigin),
    },
    offers: config.offers(normalizedOrigin),
  };

  if (config.license) {
    appNode.license = config.license;
  }
  if (sources?.repositories?.[0]?.href) {
    appNode.codeRepository = sources.repositories[0].href;
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      appNode,
      buildBreadcrumbList(normalizedOrigin, [
        { name: "首页", path: "/" },
        { name: "产品", path: "/products/" },
        { name: config.name, path: `/products/${slug}/` },
      ]),
      buildFaqPage(config.faqs),
    ],
  };
}

export function buildPricesPageJsonLd(
  origin: string = BRAND_ORIGIN,
): Record<string, unknown> {
  const normalizedOrigin = origin.replace(/\/$/, "");
  const canonicalUrl = `${normalizedOrigin}/prices/`;

  const catalogOffers: Array<Record<string, unknown>> = [
    {
      "@type": "Offer",
      name: "新用户一次性 5 GB 公共节点体验",
      description:
        "新注册账号即获一次性 5 GB 体验流量，支持全部公共节点（Media-Pool + Pro-EC2-Pool，不含私有独享节点）。",
      price: "0",
      priceCurrency: "CNY",
      availability: "https://schema.org/InStock",
      url: canonicalUrl,
    },
    ...DEFAULT_CATALOG_PLANS.map((plan) => {
      const priceValue = ((plan.priceAmount ?? 0) / 100).toFixed(2).replace(/\.00$/, "");
      const family = planFamily(plan) ?? "custom";
      const offer: Record<string, unknown> = {
        "@type": "Offer",
        name: plan.displayName || plan.planId,
        category: family,
        description: planDescription(plan, "zh"),
        price: priceValue,
        priceCurrency: plan.priceCurrency || "CNY",
        availability: "https://schema.org/InStock",
        url: canonicalUrl,
      };
      if (plan.priceUnit === "month" || plan.priceUnit === "year") {
        offer.priceSpecification = {
          "@type": "UnitPriceSpecification",
          price: priceValue,
          priceCurrency: plan.priceCurrency || "CNY",
          unitCode: plan.priceUnit === "year" ? "ANN" : "MON",
        };
      }
      return offer;
    }),
  ];

  const pricingFaqs = [
    {
      question: "Plus、Pro 与定制（Custom）三个系列有什么区别？",
      answer:
        "Plus 系列提供月付共享 Media-Pool VPS 流量（20 GB / 30 GB）；Pro 系列提供每月 30 GB 高速流量池与 50 GB VPS 流量池（支持月付和年付）；Custom 系列提供独享 IP 独享节点以及按次开源解决方案/AI 工具咨询服务。",
    },
    {
      question: "新用户 5 GB 免费体验流量如何发放和使用？",
      answer:
        "新注册账号限享一次 5 GB 公共节点体验流量，支持 Media-Pool 与 Pro-EC2-Pool 公共资源池（不含私有独享节点）。体验流量用尽或订阅到期后进入暂停流量模式，控制台仍可正常登录，订阅任意付费方案后立即恢复。",
    },
    {
      question: "支持哪些支付方式与欠费宽限期政策？",
      answer:
        "所有在线订阅与付费均由 Stripe 安全处理；订阅欠费默认享有 3 天宽限期，到期或流量用尽后自动暂停节点流量。",
    },
    {
      question: "托管服务支持哪些操作系统？",
      answer:
        "支持 macOS、Windows、Linux、iOS 与 Android 平台，暂不支持华为纯血鸿蒙系统。",
    },
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OfferCatalog",
        "@id": `${canonicalUrl}#offer-catalog`,
        name: "XWork Technologies 定价方案（Plus / Pro / Custom）",
        url: canonicalUrl,
        provider: {
          "@id": `${normalizedOrigin}#organization`,
          "@type": "Organization",
          name: "XWork Technologies LLC",
          url: `${normalizedOrigin}/`,
        },
        itemListElement: catalogOffers,
      },
      buildBreadcrumbList(normalizedOrigin, [
        { name: "首页", path: "/" },
        { name: "定价方案", path: "/prices/" },
      ]),
      buildFaqPage(pricingFaqs),
    ],
  };
}
