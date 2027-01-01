export const AD_PROVIDERS = [
  "off",
  "house",
  "ethicalads",
  "carbon",
  "adsense",
] as const;

export type AdProvider = (typeof AD_PROVIDERS)[number];

export const AD_TIERS = ["guest", "free", "paid"] as const;

export type AdTier = (typeof AD_TIERS)[number];

export const ETHICAL_ADS_TYPES = ["image", "text"] as const;

export type EthicalAdsAdType = (typeof ETHICAL_ADS_TYPES)[number];

export type EthicalAdsConfig = {
  publisherId: string;
  adType: EthicalAdsAdType;
  keywords: string[];
};

export type CarbonAdsConfig = {
  serveId: string;
  placement: string;
};

export type AdsenseConfig = {
  clientId: string;
  slotId: string;
};

export type HouseAdCreative = {
  id: string;
  enabled: boolean;
  title: string;
  titleZh?: string;
  description: string;
  descriptionZh?: string;
  ctaText: string;
  ctaTextZh?: string;
  href: string;
  imageUrl: string;
  tags: string[];
};

export type AdFreeCtaConfig = {
  enabled: boolean;
  text: string;
  textZh: string;
  href: string;
};

export type AdsProviderConfig = {
  provider: AdProvider;
  killSwitch: boolean;
  holdoutPercent: number;
  ethicalAds: EthicalAdsConfig;
  carbonAds: CarbonAdsConfig;
  adsense: AdsenseConfig;
  houseAds: HouseAdCreative[];
  adFreeCta: AdFreeCtaConfig;
  version: number;
  updatedAt: string;
};

export type AdsConfigValidationResult =
  | { ok: true; value: AdsProviderConfig }
  | { ok: false; errors: string[] };

export type AdTierContentSection = "docs" | "blogs" | "ebooks";

export type AdTierReturnToValidationResult =
  | {
      ok: true;
      url: string;
      section: AdTierContentSection;
      relativePath: string;
    }
  | {
      ok: false;
      error: string;
    };

export const AD_TIER_ALLOWED_HOST = "xworktech.com";
export const AD_TIER_ALLOWED_ORIGIN = `https://${AD_TIER_ALLOWED_HOST}`;
export const AD_TIER_COOKIE_NAME = "xw_ad_tier";

export const DEFAULT_ADS_PROVIDER_CONFIG: AdsProviderConfig = {
  provider: "house",
  killSwitch: false,
  holdoutPercent: 10,
  ethicalAds: {
    publisherId: "",
    adType: "image",
    keywords: ["ai", "devops", "cloud", "linux", "selfhosted"],
  },
  carbonAds: {
    serveId: "",
    placement: "",
  },
  adsense: {
    clientId: "",
    slotId: "",
  },
  houseAds: [
    {
      id: "xworkmate-workspace",
      enabled: true,
      title: "XWorkmate",
      titleZh: "XWorkmate",
      description:
        "Cross-platform AI workspace for multi-agent workflows, DeepSeek & local/remote gateways.",
      descriptionZh:
        "跨平台 AI 工作空间，支持多 Agent 协作、DeepSeek 与本地/远程网关。",
      ctaText: "Free Trial",
      ctaTextZh: "免费体验",
      href: "https://xworktech.com/products/xworkmate",
      imageUrl: "/marketing/xworkmate/desktop-overview.webp",
      tags: [
        "ai",
        "ai-native",
        "agent",
        "deepseek",
        "dsh",
        "llm",
        "mcp",
        "workspace",
        "xworkmate",
      ],
    },
    {
      id: "xconnect-network",
      enabled: true,
      title: "XConnect",
      titleZh: "XConnect",
      description:
        "Open-source AI connectivity accelerator & self-hostable zero-trust overlay network.",
      descriptionZh:
        "开源 AI 连接加速与可自托管零信任组网，覆盖桌面与移动端。",
      ctaText: "Free Trial",
      ctaTextZh: "免费体验",
      href: "https://xworktech.com/products/xconnect",
      imageUrl: "/marketing/xconnect/homepage.png",
      tags: [
        "network",
        "devops",
        "remote",
        "vpn",
        "zero-trust",
        "xray",
        "fluxgate",
        "proxy",
        "selfhosted",
        "xconnect",
      ],
    },
    {
      id: "xwork-suite",
      enabled: true,
      title: "XWork Suite",
      titleZh: "XWork 产品套件",
      description:
        "Cloud-neutral AI workspace, GitOps delivery & enterprise infrastructure suite.",
      descriptionZh:
        "云中立 AI 工作空间、GitOps 交付与企业级基础设施套件。",
      ctaText: "Free Sign Up",
      ctaTextZh: "免费注册",
      href: "https://xworktech.com/products/open-platform",
      imageUrl: "/marketing/xworkmate-suite-hero.png",
      tags: [
        "enterprise",
        "data",
        "infrastructure",
        "gitops",
        "iac",
        "observability",
        "cloud",
        "postgres",
        "kubernetes",
        "security",
      ],
    },
  ],
  adFreeCta: {
    enabled: true,
    text: "Subscribe for ad-free reading →",
    textZh: "订阅会员，享无广告阅读 →",
    href: "https://console.svc.plus/panel/subscription?utm_source=xworktech_content&utm_medium=ad_free_cta",
  },
  version: 1,
  updatedAt: "",
};

export function createDefaultAdsProviderConfig(): AdsProviderConfig {
  return {
    ...DEFAULT_ADS_PROVIDER_CONFIG,
    ethicalAds: {
      ...DEFAULT_ADS_PROVIDER_CONFIG.ethicalAds,
      keywords: [...DEFAULT_ADS_PROVIDER_CONFIG.ethicalAds.keywords],
    },
    carbonAds: { ...DEFAULT_ADS_PROVIDER_CONFIG.carbonAds },
    adsense: { ...DEFAULT_ADS_PROVIDER_CONFIG.adsense },
    houseAds: DEFAULT_ADS_PROVIDER_CONFIG.houseAds.map((item) => ({
      ...item,
      tags: [...item.tags],
    })),
    adFreeCta: { ...DEFAULT_ADS_PROVIDER_CONFIG.adFreeCta },
  };
}

export function isAdProvider(value: unknown): value is AdProvider {
  return (
    typeof value === "string" &&
    (AD_PROVIDERS as readonly string[]).includes(value)
  );
}

export function isAdTier(value: unknown): value is AdTier {
  return (
    typeof value === "string" && (AD_TIERS as readonly string[]).includes(value)
  );
}

export function getEffectiveAdProvider(
  config: Pick<AdsProviderConfig, "provider" | "killSwitch">,
): AdProvider {
  if (config.killSwitch) {
    return "off";
  }
  return config.provider;
}

const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;

export function isSafeAdUrl(
  value: unknown,
  options: { allowEmpty?: boolean } = { allowEmpty: true },
): boolean {
  if (typeof value !== "string") {
    return false;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return Boolean(options.allowEmpty);
  }
  if (CONTROL_CHAR_RE.test(trimmed) || /\s/.test(trimmed)) {
    return false;
  }
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
      return false;
    }
    return true;
  }
  if (!trimmed.startsWith("https://")) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.length > 0 &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

function normalizeStringList(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      return null;
    }
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const CREATIVE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

export function validateAdsProviderConfig(
  input: unknown,
): AdsConfigValidationResult {
  const errors: string[] = [];

  if (!isPlainRecord(input)) {
    return {
      ok: false,
      errors: ["Configuration payload must be a JSON object."],
    };
  }

  const providerRaw = input.provider;
  const provider: AdProvider = isAdProvider(providerRaw) ? providerRaw : "off";
  if (!isAdProvider(providerRaw)) {
    errors.push(`provider must be one of: ${AD_PROVIDERS.join(", ")}.`);
  }

  const killSwitchRaw = input.killSwitch;
  if (typeof killSwitchRaw !== "boolean") {
    errors.push("killSwitch must be a boolean.");
  }
  const killSwitch = typeof killSwitchRaw === "boolean" ? killSwitchRaw : true;

  const holdoutRaw = input.holdoutPercent;
  if (
    typeof holdoutRaw !== "number" ||
    !Number.isInteger(holdoutRaw) ||
    holdoutRaw < 0 ||
    holdoutRaw > 100
  ) {
    errors.push("holdoutPercent must be an integer between 0 and 100.");
  }
  const holdoutPercent =
    typeof holdoutRaw === "number" && Number.isInteger(holdoutRaw)
      ? holdoutRaw
      : 10;

  // ethicalAds
  const ethicalRaw = input.ethicalAds;
  let ethicalAds: EthicalAdsConfig = {
    publisherId: "",
    adType: "image",
    keywords: [],
  };
  if (!isPlainRecord(ethicalRaw)) {
    errors.push("ethicalAds must be an object.");
  } else {
    const publisherId =
      typeof ethicalRaw.publisherId === "string"
        ? ethicalRaw.publisherId.trim()
        : null;
    if (publisherId === null) {
      errors.push("ethicalAds.publisherId must be a string.");
    }
    const adType = ethicalRaw.adType;
    if (
      typeof adType !== "string" ||
      !(ETHICAL_ADS_TYPES as readonly string[]).includes(adType)
    ) {
      errors.push('ethicalAds.adType must be "image" or "text".');
    }
    const keywords = normalizeStringList(ethicalRaw.keywords);
    if (keywords === null) {
      errors.push("ethicalAds.keywords must be an array of strings.");
    }
    ethicalAds = {
      publisherId: publisherId ?? "",
      adType: adType === "text" ? "text" : "image",
      keywords: keywords ?? [],
    };
  }

  // carbonAds
  const carbonRaw = input.carbonAds;
  let carbonAds: CarbonAdsConfig = { serveId: "", placement: "" };
  if (!isPlainRecord(carbonRaw)) {
    errors.push("carbonAds must be an object.");
  } else {
    const serveId =
      typeof carbonRaw.serveId === "string" ? carbonRaw.serveId.trim() : null;
    const placement =
      typeof carbonRaw.placement === "string"
        ? carbonRaw.placement.trim()
        : null;
    if (serveId === null) {
      errors.push("carbonAds.serveId must be a string.");
    }
    if (placement === null) {
      errors.push("carbonAds.placement must be a string.");
    }
    carbonAds = {
      serveId: serveId ?? "",
      placement: placement ?? "",
    };
  }

  // adsense
  const adsenseRaw = input.adsense;
  let adsense: AdsenseConfig = { clientId: "", slotId: "" };
  if (!isPlainRecord(adsenseRaw)) {
    errors.push("adsense must be an object.");
  } else {
    const clientId =
      typeof adsenseRaw.clientId === "string"
        ? adsenseRaw.clientId.trim()
        : null;
    const slotId =
      typeof adsenseRaw.slotId === "string" ? adsenseRaw.slotId.trim() : null;
    if (clientId === null) {
      errors.push("adsense.clientId must be a string.");
    }
    if (slotId === null) {
      errors.push("adsense.slotId must be a string.");
    }
    adsense = {
      clientId: clientId ?? "",
      slotId: slotId ?? "",
    };
  }

  // houseAds
  const houseAds: HouseAdCreative[] = [];
  if (!Array.isArray(input.houseAds)) {
    errors.push("houseAds must be an array.");
  } else {
    const seenIds = new Set<string>();
    input.houseAds.forEach((rawItem, index) => {
      const prefix = `houseAds[${index}]`;
      if (!isPlainRecord(rawItem)) {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      const id = typeof rawItem.id === "string" ? rawItem.id.trim() : "";
      if (!id || !CREATIVE_ID_RE.test(id)) {
        errors.push(
          `${prefix}.id must be a non-empty slug (letters, digits, '.', '_', '-').`,
        );
      } else if (seenIds.has(id)) {
        errors.push(`${prefix}.id "${id}" is duplicated.`);
      } else {
        seenIds.add(id);
      }

      if (typeof rawItem.enabled !== "boolean") {
        errors.push(`${prefix}.enabled must be a boolean.`);
      }
      const title =
        typeof rawItem.title === "string" ? rawItem.title.trim() : null;
      if (title === null || (rawItem.enabled === true && title.length === 0)) {
        errors.push(`${prefix}.title must be a non-empty string when enabled.`);
      }
      let titleZh: string | undefined;
      if (rawItem.titleZh !== undefined) {
        if (typeof rawItem.titleZh !== "string") {
          errors.push(`${prefix}.titleZh must be a string.`);
        } else {
          const trimmed = rawItem.titleZh.trim();
          if (trimmed) titleZh = trimmed;
        }
      }

      const description =
        typeof rawItem.description === "string"
          ? rawItem.description.trim()
          : null;
      if (description === null) {
        errors.push(`${prefix}.description must be a string.`);
      }
      let descriptionZh: string | undefined;
      if (rawItem.descriptionZh !== undefined) {
        if (typeof rawItem.descriptionZh !== "string") {
          errors.push(`${prefix}.descriptionZh must be a string.`);
        } else {
          const trimmed = rawItem.descriptionZh.trim();
          if (trimmed) descriptionZh = trimmed;
        }
      }

      const ctaText =
        typeof rawItem.ctaText === "string" ? rawItem.ctaText.trim() : null;
      if (ctaText === null) {
        errors.push(`${prefix}.ctaText must be a string.`);
      }
      let ctaTextZh: string | undefined;
      if (rawItem.ctaTextZh !== undefined) {
        if (typeof rawItem.ctaTextZh !== "string") {
          errors.push(`${prefix}.ctaTextZh must be a string.`);
        } else {
          const trimmed = rawItem.ctaTextZh.trim();
          if (trimmed) ctaTextZh = trimmed;
        }
      }

      const href =
        typeof rawItem.href === "string" ? rawItem.href.trim() : null;
      if (href === null || !isSafeAdUrl(href, { allowEmpty: true })) {
        errors.push(
          `${prefix}.href must be empty or start with "https://" or "/".`,
        );
      }

      const imageUrl =
        typeof rawItem.imageUrl === "string" ? rawItem.imageUrl.trim() : null;
      if (imageUrl === null || !isSafeAdUrl(imageUrl, { allowEmpty: true })) {
        errors.push(
          `${prefix}.imageUrl must be empty or start with "https://" or "/".`,
        );
      }

      const tags = normalizeStringList(rawItem.tags);
      if (tags === null) {
        errors.push(`${prefix}.tags must be an array of strings.`);
      }

      const creative: HouseAdCreative = {
        id,
        enabled: rawItem.enabled === true,
        title: title ?? "",
        description: description ?? "",
        ctaText: ctaText ?? "",
        href: href ?? "",
        imageUrl: imageUrl ?? "",
        tags: tags ?? [],
      };
      if (titleZh !== undefined) creative.titleZh = titleZh;
      if (descriptionZh !== undefined) creative.descriptionZh = descriptionZh;
      if (ctaTextZh !== undefined) creative.ctaTextZh = ctaTextZh;
      houseAds.push(creative);
    });
  }

  // adFreeCta
  const ctaRaw = input.adFreeCta;
  let adFreeCta: AdFreeCtaConfig = {
    enabled: false,
    text: "",
    textZh: "",
    href: "",
  };
  if (!isPlainRecord(ctaRaw)) {
    errors.push("adFreeCta must be an object.");
  } else {
    if (typeof ctaRaw.enabled !== "boolean") {
      errors.push("adFreeCta.enabled must be a boolean.");
    }
    const text = typeof ctaRaw.text === "string" ? ctaRaw.text.trim() : null;
    if (text === null) {
      errors.push("adFreeCta.text must be a string.");
    }
    const textZh =
      typeof ctaRaw.textZh === "string" ? ctaRaw.textZh.trim() : null;
    if (textZh === null) {
      errors.push("adFreeCta.textZh must be a string.");
    }
    const href = typeof ctaRaw.href === "string" ? ctaRaw.href.trim() : null;
    if (href === null || !isSafeAdUrl(href, { allowEmpty: true })) {
      errors.push(
        'adFreeCta.href must be empty or start with "https://" or "/".',
      );
    }
    adFreeCta = {
      enabled: ctaRaw.enabled === true,
      text: text ?? "",
      textZh: textZh ?? "",
      href: href ?? "",
    };
  }

  // Active provider credential requirements (enforced when killSwitch is false)
  if (!killSwitch) {
    if (provider === "ethicalads" && !ethicalAds.publisherId) {
      errors.push(
        "ethicalAds.publisherId is required when provider is ethicalads and killSwitch is off.",
      );
    }
    if (provider === "carbon") {
      if (!carbonAds.serveId) {
        errors.push(
          "carbonAds.serveId is required when provider is carbon and killSwitch is off.",
        );
      }
      if (!carbonAds.placement) {
        errors.push(
          "carbonAds.placement is required when provider is carbon and killSwitch is off.",
        );
      }
    }
    if (provider === "adsense") {
      if (!adsense.clientId) {
        errors.push(
          "adsense.clientId is required when provider is adsense and killSwitch is off.",
        );
      }
      if (!adsense.slotId) {
        errors.push(
          "adsense.slotId is required when provider is adsense and killSwitch is off.",
        );
      }
    }
  }

  const versionRaw = input.version;
  let version = 1;
  if (versionRaw !== undefined) {
    if (
      typeof versionRaw !== "number" ||
      !Number.isInteger(versionRaw) ||
      versionRaw < 0
    ) {
      errors.push("version must be a non-negative integer.");
    } else {
      version = versionRaw;
    }
  }

  const updatedAtRaw = input.updatedAt;
  let updatedAt = "";
  if (updatedAtRaw !== undefined) {
    if (typeof updatedAtRaw !== "string") {
      errors.push("updatedAt must be a string.");
    } else {
      updatedAt = updatedAtRaw.trim();
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      provider,
      killSwitch,
      holdoutPercent,
      ethicalAds,
      carbonAds,
      adsense,
      houseAds,
      adFreeCta,
      version,
      updatedAt,
    },
  };
}

const ADSENSE_PUB_RE = /^(?:ca-)?(pub-\d{8,20})$/i;

export function buildAdsenseAdsTxtLine(clientId: string): string {
  const trimmed = clientId.trim();
  if (!trimmed) {
    return "";
  }
  const match = trimmed.match(ADSENSE_PUB_RE);
  if (!match) {
    return "";
  }
  return `google.com, ${match[1].toLowerCase()}, DIRECT, f08c47fec0942fa0`;
}

export function validateAdTierReturnTo(
  raw: string | null | undefined,
): AdTierReturnToValidationResult {
  if (typeof raw !== "string") {
    return { ok: false, error: "missing_return_to" };
  }
  const trimmed = raw.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) {
    return { ok: false, error: "invalid_return_to" };
  }
  if (trimmed.includes("\\")) {
    return { ok: false, error: "invalid_return_to" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "invalid_return_to" };
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.hostname.toLowerCase() !== AD_TIER_ALLOWED_HOST ||
    parsed.port !== "" ||
    parsed.username !== "" ||
    parsed.password !== ""
  ) {
    return { ok: false, error: "disallowed_return_to_origin" };
  }

  const rawAfterHost = trimmed.slice(AD_TIER_ALLOWED_ORIGIN.length);
  const rawPath = rawAfterHost.split(/[?#]/)[0] ?? "";
  if (
    rawPath.includes("//") ||
    rawPath.split("/").some((segment) => segment === "..")
  ) {
    return { ok: false, error: "disallowed_return_to_path" };
  }

  let section: AdTierContentSection = "docs";
  let normalizedPathname = parsed.pathname || "/";
  if (parsed.pathname === "/blogs" || parsed.pathname.startsWith("/blogs/")) {
    section = "blogs";
    if (parsed.pathname === "/blogs") {
      normalizedPathname = "/blogs/";
    }
  } else if (
    parsed.pathname === "/ebooks" ||
    parsed.pathname.startsWith("/ebooks/")
  ) {
    section = "ebooks";
    if (parsed.pathname === "/ebooks") {
      normalizedPathname = "/ebooks/";
    }
  } else if (parsed.pathname === "/docs") {
    section = "docs";
    normalizedPathname = "/docs/";
  }

  const relativePath = `${normalizedPathname}${parsed.search}`;
  if (!relativePath.startsWith("/") || relativePath.startsWith("//")) {
    return { ok: false, error: "disallowed_return_to_path" };
  }

  return {
    ok: true,
    url: `${AD_TIER_ALLOWED_ORIGIN}${relativePath}`,
    section,
    relativePath,
  };
}

/**
 * Parses the first-party zero-PII `xw_ad_tier` cookie (`<tier>.<expSec>.<sig>`)
 * from a cookie string on `xworktech.com`. Returns `"free"` or `"paid"` only
 * when non-expired and well-formed; otherwise returns `"guest"`.
 */
export function readAdTierCookie(
  cookieHeader: string | null | undefined,
  nowSec: number = Math.floor(Date.now() / 1000),
): AdTier {
  if (typeof cookieHeader !== "string" || !cookieHeader) {
    return "guest";
  }
  const prefix = `${AD_TIER_COOKIE_NAME}=`;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(prefix)) continue;
    let rawVal = trimmed.slice(prefix.length);
    try {
      rawVal = decodeURIComponent(rawVal);
    } catch {
      return "guest";
    }
    const segments = rawVal.split(".");
    if (segments.length !== 3) return "guest";
    const [tierRaw, expRaw, sigRaw] = segments;
    if (tierRaw !== "free" && tierRaw !== "paid") return "guest";
    if (!/^\d+$/.test(expRaw) || !/^[0-9a-f]{64}$/i.test(sigRaw)) {
      return "guest";
    }
    const expSec = Number.parseInt(expRaw, 10);
    if (!Number.isSafeInteger(expSec) || expSec <= nowSec) {
      return "guest";
    }
    return tierRaw;
  }
  return "guest";
}

/**
 * Wraps outbound links targeting `https://xworktech.com/...` (root `/`,
 * `/docs/`, `/blogs/`, `/ebooks/`, `/products/*`, etc.) through
 * `/api/auth/ad-tier-handoff` when the user is already authenticated on
 * `console.svc.plus`, so their `xw_ad_tier` cookie syncs site-wide.
 */
export function buildContentAccountBridgeUrl(
  href: string,
  isAuthenticated: boolean,
): string {
  if (!isAuthenticated || typeof href !== "string") {
    return href;
  }
  const trimmed = href.trim();
  if (!trimmed) {
    return href;
  }
  const validation = validateAdTierReturnTo(trimmed);
  if (!validation.ok) {
    return href;
  }
  return `/api/auth/ad-tier-handoff?return_to=${encodeURIComponent(validation.url)}`;
}

export type AdsCopyDictionary = {
  tab: string;
  title: string;
  subtitle: string;
  loading: string;
  loadError: string;
  retry: string;
  dirtyNotice: string;
  save: string;
  saving: string;
  reset: string;
  savedPrefix: string;
  versionLabel: string;
  updatedAtLabel: string;
  neverUpdated: string;
  killSwitchTitle: string;
  killSwitchOnDesc: string;
  killSwitchOffDesc: string;
  killSwitchToggleOn: string;
  killSwitchToggleOff: string;
  effectiveStatusLabel: string;
  providerSectionTitle: string;
  providerSectionDesc: string;
  providers: Record<
    AdProvider,
    {
      name: string;
      badge: string;
      summary: string;
      note: string;
    }
  >;
  tierMatrixTitle: string;
  tierMatrixDesc: string;
  tierScopeBanner: string;
  tierColumns: {
    tier: string;
    audience: string;
    effectiveOutput: string;
    scriptsLoaded: string;
  };
  tiers: {
    guest: { label: string; audience: string };
    free: { label: string; audience: string };
    paid: { label: string; audience: string };
  };
  tierOutputs: {
    off: string;
    houseOnly: string;
    paidZeroAds: string;
    thirdPartyWithFallback: (providerLabel: string) => string;
  };
  scriptsLabels: {
    none: string;
    firstPartyOnly: string;
    thirdParty: (providerLabel: string) => string;
  };
  credentialsTitle: string;
  credentialsDesc: string;
  credentialsNotRequired: string;
  ethicalPublisherId: string;
  ethicalAdType: string;
  ethicalAdTypeImage: string;
  ethicalAdTypeText: string;
  ethicalKeywords: string;
  ethicalKeywordsHint: string;
  carbonServeId: string;
  carbonPlacement: string;
  carbonExclusiveWarning: string;
  adsenseClientId: string;
  adsenseSlotId: string;
  adsenseAutoAdsWarning: string;
  adsTxtPreviewLabel: string;
  adsTxtEmptyHint: string;
  copyAdsTxt: string;
  copiedAdsTxt: string;
  houseAdsTitle: string;
  houseAdsDesc: string;
  addCreative: string;
  removeCreative: string;
  creativeEnabled: string;
  creativeDisabled: string;
  creativeId: string;
  creativeTitle: string;
  creativeTitleZh: string;
  creativeDescription: string;
  creativeDescriptionZh: string;
  creativeCtaText: string;
  creativeCtaTextZh: string;
  creativeHref: string;
  creativeImageUrl: string;
  creativeTags: string;
  creativeTagsHint: string;
  presetXworkmateImage: string;
  presetXconnectImage: string;
  presetSuiteImage: string;
  adFreeCtaTitle: string;
  adFreeCtaEnabled: string;
  adFreeCtaTextEn: string;
  adFreeCtaTextZh: string;
  adFreeCtaHref: string;
  holdoutTitle: string;
  holdoutDesc: string;
  holdoutPercentLabel: string;
  holdoutSummary: (control: number, treatment: number) => string;
  holdoutPrivacyNote: string;
  previewTitle: string;
  previewDesc: string;
  previewCreativeSelect: string;
  previewEmpty: string;
  previewDisabledBanner: string;
  previewSponsoredBadge: string;
  previewSyncLink: string;
  previewSlotMeta: string;
  validationErrorTitle: string;
};

const ADS_COPY_ZH: AdsCopyDictionary = {
  tab: "广告服务商",
  title: "广告服务商管理",
  subtitle:
    "集中管理 xworktech.com 博客详情页与电子书章节页桌面端右侧栏的 Content-Led Growth 推广与广告策略、服务商凭据、自有产品卡片与灰度对照组。控制台、官网首页、文档站与移动端始终零广告。",
  loading: "正在加载广告配置...",
  loadError: "加载广告配置失败",
  retry: "重试",
  dirtyNotice: "存在未保存的更改",
  save: "保存配置",
  saving: "正在保存...",
  reset: "重置更改",
  savedPrefix: "配置已保存",
  versionLabel: "版本",
  updatedAtLabel: "更新时间",
  neverUpdated: "默认初始配置",
  killSwitchTitle: "全局紧急熔断开关（Kill Switch）",
  killSwitchOnDesc:
    "当前已开启熔断：全站不渲染任何广告位，也不加载任何第三方脚本。已填写的服务商凭据仍会安全保留。",
  killSwitchOffDesc:
    "当前已放行渲染：博客详情页与电子书章节页桌面端右侧栏将按下方服务商与三层会员策略执行（House Ads 模式下零第三方 SDK）。",
  killSwitchToggleOn: "立即开启熔断（全局停用）",
  killSwitchToggleOff: "解除熔断（恢复按服务商生效）",
  effectiveStatusLabel: "当前生效状态",
  providerSectionTitle: "当前激活服务商（五选一互斥）",
  providerSectionDesc:
    "默认启用 Phase 1 自有产品推广（House Ads，零第三方 JS）。同时只能激活一种服务商模式，第三方无填充或被拦截时自动回退至 House Ad。",
  providers: {
    off: {
      name: "关闭（OFF）",
      badge: "全局停用",
      summary: "完全关闭广告位与广告脚本，保持零外链、零额外请求。",
      note: "随时可一键切换回 Phase 1 House Ads 或其他服务商。",
    },
    house: {
      name: "自有产品推广（House Ads）",
      badge: "Phase 1 · 当前默认",
      summary:
        "按文章主题展示 XWorkmate / XConnect / XWork 套件卡片（免费体验 / 免费注册），零第三方 JS。",
      note: "支持 CLG 零 PII 转化归因（xw_src_path / xw_ad_card / xw_exp_group）。",
    },
    ethicalads: {
      name: "EthicalAds",
      badge: "Phase 2 推荐",
      summary: "开发者隐私友好网络：50k 月 PV 门槛，约 $2.50 CPM，无追踪 Cookie。",
      note: "注意：VPN 流量通常不计入有效计费展示；无填充时自动回退至 House Ad。",
    },
    carbon: {
      name: "Carbon Ads",
      badge: "Phase 2/3",
      summary: "极简开发者单卡广告：10k 月 PV 门槛，约 $1.50–2.30 CPM。",
      note: "排他条款：Carbon Ads 要求页面不得同时投放其他第三方广告网络。",
    },
    adsense: {
      name: "Google AdSense",
      badge: "兜底备选",
      summary: "通用展示广告网络：合规与同意弹窗成本较高，仅作最终备选。",
      note: "必须关闭 Auto Ads，仅允许手动固定尺寸展示单元（Manual Display Slot）。",
    },
  },
  tierMatrixTitle: "三层访客权益策略矩阵（实时生效口径）",
  tierMatrixDesc:
    "仅作用于 xworktech.com /blogs/[slug] 与 /ebooks/[book]/[chapter] 桌面端（>= 1200px）右侧栏。",
  tierScopeBanner:
    "零广告保护边界：官网首页（/）、控制台（/panel/*）、文档站（/docs/*）、列表/书架页及移动端（< 1200px）绝不注入任何广告。",
  tierColumns: {
    tier: "访客层级",
    audience: "识别口径",
    effectiveOutput: "右侧栏实际渲染",
    scriptsLoaded: "脚本加载策略",
  },
  tiers: {
    guest: {
      label: "Tier 0 · 未登录访客",
      audience: "无有效 xw_ad_tier Cookie 或状态为 guest",
    },
    free: {
      label: "Tier 1 · 已登录免费用户",
      audience: "已登录，无有效付费订阅（含试用 / 免费套餐）",
    },
    paid: {
      label: "Tier 2 · 有效付费会员",
      audience: "活跃 Stripe 付费订阅或 Apple 正式环境有效订阅",
    },
  },
  tierOutputs: {
    off: "隐藏（不渲染任何内容）",
    houseOnly: "仅展示自有 House Ad 卡片（含去广告订阅引导）",
    paidZeroAds: "完全无广告（组件不渲染，绝不仅靠 CSS 隐藏）",
    thirdPartyWithFallback: (providerLabel) =>
      `${providerLabel} 广告位（2.5s 无填充或被拦截时无缝回退至 House Ad）`,
  },
  scriptsLabels: {
    none: "零广告脚本",
    firstPartyOnly: "仅同源轻量脚本，严禁加载第三方广告 JS",
    thirdParty: (providerLabel) => `按需延迟加载 ${providerLabel} 客户端脚本`,
  },
  credentialsTitle: "服务商凭据与参数",
  credentialsDesc: "当全局熔断关闭且激活对应第三方服务商时，必填凭据校验将自动生效。",
  credentialsNotRequired:
    "当前所选模式无需配置第三方广告商凭据。你仍可在下方维护自有产品 House Ad 卡片与对照组比例。",
  ethicalPublisherId: "EthicalAds Publisher ID",
  ethicalAdType: "广告展示类型（Ad Type）",
  ethicalAdTypeImage: "图文卡片（image）",
  ethicalAdTypeText: "纯文本卡片（text）",
  ethicalKeywords: "主题关键词（逗号分隔）",
  ethicalKeywordsHint: "例如：ai, devops, cloud, linux, selfhosted",
  carbonServeId: "Carbon Serve ID",
  carbonPlacement: "Carbon Placement",
  carbonExclusiveWarning:
    "Carbon Ads 排他性提醒：启用 Carbon 时，请确保页面内没有其他第三方广告脚本共存。",
  adsenseClientId: "AdSense Client ID（ca-pub-...）",
  adsenseSlotId: "AdSense Slot ID（手动展示单元）",
  adsenseAutoAdsWarning:
    "重要约束：请在 Google AdSense 后台保持 Auto Ads 为关闭状态，避免破坏博客与电子书排版。",
  adsTxtPreviewLabel: "/ads.txt 预览行（供静态发布校对）",
  adsTxtEmptyHint: "输入有效的 ca-pub-XXXXXXXX 编号后自动生成标准 ads.txt 记录。",
  copyAdsTxt: "复制 ads.txt 行",
  copiedAdsTxt: "已复制",
  houseAdsTitle: "自有产品推广卡片（House Ads）与截图管理",
  houseAdsDesc:
    "默认按文章主题自动匹配 XWorkmate / XConnect / XWork 套件，引导免费体验与免费注册，并作为第三方无填充回退。",
  addCreative: "+ 新增推广卡片",
  removeCreative: "删除",
  creativeEnabled: "已启用",
  creativeDisabled: "已停用",
  creativeId: "卡片 ID（slug）",
  creativeTitle: "英文标题（Title）",
  creativeTitleZh: "中文标题（可选）",
  creativeDescription: "英文简介（Description）",
  creativeDescriptionZh: "中文简介（可选）",
  creativeCtaText: "英文按钮文案（CTA）",
  creativeCtaTextZh: "中文按钮文案（可选）",
  creativeHref: "跳转链接（https:// 或 / 开头）",
  creativeImageUrl: "截图路径或链接（https:// 或 / 开头）",
  creativeTags: "匹配文章标签（逗号分隔）",
  creativeTagsHint: "按文章 tags 与路径匹配优先展示，未命中时回退首张启用卡片。",
  presetXworkmateImage: "XWorkmate 截图",
  presetXconnectImage: "XConnect 截图",
  presetSuiteImage: "XWork 套件截图",
  adFreeCtaTitle: "无广告订阅引导链接（Ad-Free CTA）",
  adFreeCtaEnabled: "在 House Ad 卡片底部展示无广告订阅引导",
  adFreeCtaTextEn: "英文文案",
  adFreeCtaTextZh: "中文文案",
  adFreeCtaHref: "订阅页链接",
  holdoutTitle: "A/B 对照组与转化评估（Holdout Control Group）",
  holdoutDesc:
    "为 14–30 天转化率与阅读留存对比保留确定性空白对照组（control_no_ad），浏览器本地仅保存 0–99 匿名分桶整数。",
  holdoutPercentLabel: "空白对照组比例（0–100%）",
  holdoutSummary: (control, treatment) =>
    `当前分流：${control}% 匿名访客进入空白对照组（零广告），${treatment}% 进入实验展示组。`,
  holdoutPrivacyNote:
    "零 PII 隐私承诺：GA4 事件（ad_slot_evaluated / house_ad_impression / house_ad_click / ad_free_cta_click / sign_up）绝不上报邮箱、用户 ID 或 Cookie 原值。",
  previewTitle: "桌面端右侧栏实时预览（300px）",
  previewDesc:
    "模拟 xworktech.com 博客与电子书桌面端右侧栏卡片效果（预留 min-height 250px 防 CLS 抖动）。",
  previewCreativeSelect: "预览卡片",
  previewEmpty: "暂无已启用的 House Ad 卡片，请先启用或新增一张卡片。",
  previewDisabledBanner:
    "提示：当前全局生效状态为 OFF，线上页面将完全隐藏此广告位（下方仅展示设计预览）。",
  previewSponsoredBadge: "XWork 推荐",
  previewSyncLink: "已订阅？同步无广告状态",
  previewSlotMeta: "位置：桌面端右侧栏（>= 1200px）· 宽度 300px",
  validationErrorTitle: "请先修正以下配置校验错误：",
};

const ADS_COPY_EN: AdsCopyDictionary = {
  tab: "Ads",
  title: "Ads Provider Management",
  subtitle:
    "Manage the Content-Led Growth sidebar promotion and ad provider settings on xworktech.com blog articles and ebook chapters. Home, Console, Docs, and mobile remain 100% ad-free.",
  loading: "Loading ads configuration...",
  loadError: "Failed to load ads configuration",
  retry: "Retry",
  dirtyNotice: "Unsaved changes",
  save: "Save Configuration",
  saving: "Saving...",
  reset: "Reset Changes",
  savedPrefix: "Configuration saved",
  versionLabel: "Version",
  updatedAtLabel: "Updated",
  neverUpdated: "Default initial config",
  killSwitchTitle: "Global Kill-Switch",
  killSwitchOnDesc:
    "Kill-switch is ON: all ad slots are unmounted site-wide and zero third-party ad scripts load. Your saved provider credentials remain intact.",
  killSwitchOffDesc:
    "Kill-switch is OFF: eligible desktop blog & ebook sidebars follow the active provider and 3-tier member policy below (House Ads loads zero third-party SDKs).",
  killSwitchToggleOn: "Enable Kill-Switch (Disable All)",
  killSwitchToggleOff: "Disable Kill-Switch (Go Live)",
  effectiveStatusLabel: "Effective Status",
  providerSectionTitle: "Active Provider (Mutually Exclusive)",
  providerSectionDesc:
    "Phase 1 House Ads is enabled by default with zero third-party JS. Only one provider mode can be active at a time; third-party networks seamlessly fall back to House Ads on no-fill.",
  providers: {
    off: {
      name: "Off (Disabled)",
      badge: "Disabled",
      summary: "Render zero ad slots and load zero third-party scripts.",
      note: "Switch back to Phase 1 House Ads or another provider anytime.",
    },
    house: {
      name: "House Ads",
      badge: "Phase 1 · Default",
      summary:
        "Topic-matched XWorkmate / XConnect / XWork Suite cards (Free Trial / Free Sign Up) with zero 3rd-party JS.",
      note: "Includes zero-PII CLG attribution (xw_src_path / xw_ad_card / xw_exp_group).",
    },
    ethicalads: {
      name: "EthicalAds",
      badge: "Phase 2 Recommended",
      summary:
        "Privacy-friendly developer network: ~50k PV threshold, ~$2.50 CPM, zero tracking cookies.",
      note: "Note: VPN traffic is typically non-billable; auto-falls back to House Ads on no-fill.",
    },
    carbon: {
      name: "Carbon Ads",
      badge: "Phase 2/3",
      summary:
        "Minimal single-card developer network: ~10k PV threshold, $1.50–2.30 CPM.",
      note: "Exclusivity policy: Carbon Ads cannot coexist with other third-party ad networks.",
    },
    adsense: {
      name: "Google AdSense",
      badge: "Last Resort",
      summary:
        "General display network with higher consent overhead; fallback option only.",
      note: "Auto Ads MUST stay OFF; only a fixed manual display slot is permitted.",
    },
  },
  tierMatrixTitle: "3-Tier Visitor Policy Matrix (Live Summary)",
  tierMatrixDesc:
    "Applies exclusively to desktop (>= 1200px) right sidebar on xworktech.com /blogs/[slug] and /ebooks/[book]/[chapter].",
  tierScopeBanner:
    "Zero-Ad Boundary: Home (/), Console (/panel/*), Docs (/docs/*), list/index/shelf pages, and Mobile (< 1200px) NEVER inject ads.",
  tierColumns: {
    tier: "Visitor Tier",
    audience: "Detection Rule",
    effectiveOutput: "Sidebar Rendering",
    scriptsLoaded: "Script Policy",
  },
  tiers: {
    guest: {
      label: "Tier 0 · Guest",
      audience: "No valid xw_ad_tier cookie or tier=guest",
    },
    free: {
      label: "Tier 1 · Logged-in Free",
      audience: "Signed in without an active paid subscription (incl. trials)",
    },
    paid: {
      label: "Tier 2 · Paid Subscriber",
      audience: "Active Stripe paid subscription or Apple Production IAP",
    },
  },
  tierOutputs: {
    off: "Unmounted (renders nothing)",
    houseOnly: "House Ad card ONLY (with Ad-free subscription CTA)",
    paidZeroAds: "100% Ad-free (unmounted, never CSS-only hide)",
    thirdPartyWithFallback: (providerLabel) =>
      `${providerLabel} slot (falls back to House Ad if unfilled after 2.5s)`,
  },
  scriptsLabels: {
    none: "Zero ad scripts",
    firstPartyOnly: "First-party lightweight script only; ZERO 3rd-party ad JS",
    thirdParty: (providerLabel) =>
      `Deferred ${providerLabel} client script for eligible guests`,
  },
  credentialsTitle: "Provider Credentials & Parameters",
  credentialsDesc:
    "Required credentials are validated before saving whenever the kill-switch is OFF and a third-party provider is active.",
  credentialsNotRequired:
    "No third-party credentials are required for the selected mode. You can still manage House Ad creatives and holdout sampling below.",
  ethicalPublisherId: "EthicalAds Publisher ID",
  ethicalAdType: "Ad Display Type",
  ethicalAdTypeImage: "Image + Text (image)",
  ethicalAdTypeText: "Text Only (text)",
  ethicalKeywords: "Topic Keywords (comma-separated)",
  ethicalKeywordsHint: "e.g. ai, devops, cloud, linux, selfhosted",
  carbonServeId: "Carbon Serve ID",
  carbonPlacement: "Carbon Placement",
  carbonExclusiveWarning:
    "Carbon exclusivity reminder: ensure no competing third-party ad network scripts are enabled on the same page.",
  adsenseClientId: "AdSense Client ID (ca-pub-...)",
  adsenseSlotId: "AdSense Slot ID (manual display unit)",
  adsenseAutoAdsWarning:
    "Mandatory guard: keep Auto Ads turned OFF in Google AdSense so article layout and CLS remain protected.",
  adsTxtPreviewLabel: "/ads.txt Preview Line",
  adsTxtEmptyHint:
    "Enter a valid ca-pub-XXXXXXXX client ID to preview the standard ads.txt line.",
  copyAdsTxt: "Copy ads.txt line",
  copiedAdsTxt: "Copied",
  houseAdsTitle: "House Ad Creatives & Screenshot Manager",
  houseAdsDesc:
    "Topic-matched XWorkmate / XConnect / XWork Suite cards driving Free Trial & Free Sign Up, plus automatic fallback on 3rd-party no-fill.",
  addCreative: "+ Add Creative",
  removeCreative: "Remove",
  creativeEnabled: "Enabled",
  creativeDisabled: "Disabled",
  creativeId: "Creative ID (slug)",
  creativeTitle: "Title (EN)",
  creativeTitleZh: "Title (ZH, optional)",
  creativeDescription: "Description (EN)",
  creativeDescriptionZh: "Description (ZH, optional)",
  creativeCtaText: "CTA Label (EN)",
  creativeCtaTextZh: "CTA Label (ZH, optional)",
  creativeHref: "Destination URL (https:// or /)",
  creativeImageUrl: "Screenshot URL (https:// or /)",
  creativeTags: "Topic Tags (comma-separated)",
  creativeTagsHint:
    "Matched against article tags & path; falls back to the first enabled creative.",
  presetXworkmateImage: "XWorkmate screenshot",
  presetXconnectImage: "XConnect screenshot",
  presetSuiteImage: "XWork Suite screenshot",
  adFreeCtaTitle: "Ad-Free Subscription CTA",
  adFreeCtaEnabled: "Show Ad-free subscription CTA below House Ad card",
  adFreeCtaTextEn: "English Copy",
  adFreeCtaTextZh: "Chinese Copy",
  adFreeCtaHref: "Subscription URL",
  holdoutTitle: "Experiment & Holdout Control Group",
  holdoutDesc:
    "Reserve a deterministic control cohort (control_no_ad) for 14–30 day conversion comparison using an anonymous 0–99 local bucket.",
  holdoutPercentLabel: "Holdout Control Percentage (0–100%)",
  holdoutSummary: (control, treatment) =>
    `Current split: ${control}% control_no_ad (zero ads), ${treatment}% treatment.`,
  holdoutPrivacyNote:
    "Zero-PII GA4 telemetry: ad_slot_evaluated, house_ad_impression, house_ad_click, ad_free_cta_click, and sign_up never transmit email, user ID, or session cookies.",
  previewTitle: "Live Desktop Right-Sidebar Preview (300px)",
  previewDesc:
    "Realistic preview of the 300px desktop sidebar slot (reserved 250px min-height for zero CLS).",
  previewCreativeSelect: "Preview Creative",
  previewEmpty:
    "No enabled House Ad creative available. Enable or add a creative first.",
  previewDisabledBanner:
    "Note: effective status is currently OFF — the live site hides this slot completely (visual preview only).",
  previewSponsoredBadge: "Sponsored · XWork",
  previewSyncLink: "Paid member? Sync ad-free",
  previewSlotMeta: "Placement: Desktop right sidebar (>= 1200px) · 300px wide",
  validationErrorTitle: "Please fix the following validation errors:",
};

export function adsCopy(language: string): AdsCopyDictionary {
  return language === "zh" ? ADS_COPY_ZH : ADS_COPY_EN;
}
