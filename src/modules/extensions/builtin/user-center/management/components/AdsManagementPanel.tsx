"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  Plus,
  Power,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  AD_PROVIDERS,
  adsCopy,
  buildAdsenseAdsTxtLine,
  createDefaultAdsProviderConfig,
  getEffectiveAdProvider,
  isSafeAdUrl,
  validateAdsProviderConfig,
  type AdProvider,
  type AdsProviderConfig,
  type HouseAdCreative,
} from "@/lib/ads-config";
import { useLanguage } from "@i18n/LanguageProvider";

const ENDPOINT = "/api/auth/admin/ads-config";

const panelClass =
  "rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] p-4 sm:p-5";
const inputClass =
  "w-full rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-heading)]";
const buttonPrimaryClass =
  "inline-flex items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-hover)] disabled:opacity-50 dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]";
const buttonSecondaryClass =
  "inline-flex items-center gap-1.5 rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-sm font-medium text-[var(--color-heading)] transition hover:bg-[var(--color-surface-hover)] disabled:opacity-50";

type ApiErrorPayload = {
  error?: string;
  message?: string;
  details?: string[];
};

async function adsConfigFetcher(url: string): Promise<AdsProviderConfig> {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload;
    throw new Error(
      payload.message ?? payload.error ?? `Request failed (${response.status})`,
    );
  }
  const raw = (await response.json()) as Partial<AdsProviderConfig>;
  const defaults = createDefaultAdsProviderConfig();
  return {
    ...defaults,
    ...raw,
    ethicalAds: {
      ...defaults.ethicalAds,
      ...(raw.ethicalAds ?? {}),
      keywords: Array.isArray(raw.ethicalAds?.keywords)
        ? raw.ethicalAds.keywords
        : defaults.ethicalAds.keywords,
    },
    carbonAds: {
      ...defaults.carbonAds,
      ...(raw.carbonAds ?? {}),
    },
    adsense: {
      ...defaults.adsense,
      ...(raw.adsense ?? {}),
    },
    houseAds: Array.isArray(raw.houseAds) ? raw.houseAds : defaults.houseAds,
    adFreeCta: {
      ...defaults.adFreeCta,
      ...(raw.adFreeCta ?? {}),
    },
  };
}

function parseCommaList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatUpdatedAt(iso: string, fallback: string): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function createBlankCreative(existingCount: number): HouseAdCreative {
  return {
    id: `house-ad-${existingCount + 1}`,
    enabled: true,
    title: "",
    titleZh: "",
    description: "",
    descriptionZh: "",
    ctaText: "Free Trial",
    ctaTextZh: "免费体验",
    href: "https://xworktech.com/products/xworkmate",
    imageUrl: "/marketing/xworkmate/desktop-overview.webp",
    tags: [],
  };
}

export default function AdsManagementPanel() {
  const { language } = useLanguage();
  const isZh = language === "zh";
  const t = adsCopy(language);

  const { data, error, isLoading, mutate } = useSWR<AdsProviderConfig>(
    ENDPOINT,
    adsConfigFetcher,
    { revalidateOnFocus: false },
  );

  const [draft, setDraft] = useState<AdsProviderConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveErrors, setSaveErrors] = useState<string[]>([]);
  const [copiedAdsTxt, setCopiedAdsTxt] = useState(false);
  const [previewCreativeId, setPreviewCreativeId] = useState<string>("");
  const [previewDismissed, setPreviewDismissed] = useState(false);

  const config = draft ?? data ?? null;
  const isDirty = draft !== null;

  const effectiveProvider: AdProvider = config
    ? getEffectiveAdProvider(config)
    : "off";

  const enabledCreatives = useMemo(
    () => (config?.houseAds ?? []).filter((item) => item.enabled),
    [config?.houseAds],
  );

  const selectedPreviewCreative = useMemo(() => {
    if (enabledCreatives.length === 0) return null;
    if (previewCreativeId) {
      const matched = enabledCreatives.find(
        (item) => item.id === previewCreativeId,
      );
      if (matched) return matched;
    }
    return enabledCreatives[0];
  }, [enabledCreatives, previewCreativeId]);

  function updateDraft(updater: (current: AdsProviderConfig) => AdsProviderConfig) {
    if (!config) return;
    setDraft(updater(config));
    setSaveMessage("");
    setSaveErrors([]);
  }

  function updateCreative(
    index: number,
    patch: Partial<HouseAdCreative>,
  ) {
    updateDraft((current) => ({
      ...current,
      houseAds: current.houseAds.map((item, idx) =>
        idx === index ? { ...item, ...patch } : item,
      ),
    }));
  }

  function handleAddCreative() {
    updateDraft((current) => ({
      ...current,
      houseAds: [
        ...current.houseAds,
        createBlankCreative(current.houseAds.length),
      ],
    }));
  }

  function handleRemoveCreative(index: number) {
    updateDraft((current) => ({
      ...current,
      houseAds: current.houseAds.filter((_, idx) => idx !== index),
    }));
  }

  async function handleSave() {
    if (!config) return;
    const validation = validateAdsProviderConfig(config);
    if (!validation.ok) {
      setSaveErrors(validation.errors);
      setSaveMessage("");
      return;
    }

    setBusy(true);
    setSaveErrors([]);
    setSaveMessage("");

    try {
      const response = await fetch(ENDPOINT, {
        method: "PUT",
        credentials: "include",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(validation.value),
      });

      const payload = (await response.json().catch(() => null)) as
        | (AdsProviderConfig & ApiErrorPayload)
        | null;

      if (!response.ok || !payload) {
        const details = Array.isArray(payload?.details) ? payload.details : [];
        const fallbackMsg =
          payload?.message ??
          payload?.error ??
          `Request failed (${response.status})`;
        setSaveErrors(details.length > 0 ? details : [fallbackMsg]);
        return;
      }

      await mutate(payload, false);
      setDraft(null);
      setSaveMessage(
        `${t.savedPrefix} · ${t.versionLabel} v${payload.version} · ${formatUpdatedAt(payload.updatedAt, t.neverUpdated)}`,
      );
    } catch (err) {
      setSaveErrors([
        err instanceof Error ? err.message : t.loadError,
      ]);
    } finally {
      setBusy(false);
    }
  }

  function handleReset() {
    setDraft(null);
    setSaveErrors([]);
    setSaveMessage("");
  }

  async function handleCopyAdsTxt(line: string) {
    if (!line || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(line);
      setCopiedAdsTxt(true);
      setTimeout(() => setCopiedAdsTxt(false), 1800);
    } catch {
      // Ignore clipboard write errors in restricted contexts.
    }
  }

  if (isLoading) {
    return (
      <p role="status" className="text-sm text-[var(--color-text-muted)]">
        {t.loading}
      </p>
    );
  }

  if (error || !config) {
    return (
      <div
        role="alert"
        className="space-y-3 rounded-md border border-[color:var(--color-danger)]/40 p-4 text-sm"
      >
        <p className="font-medium text-[var(--color-danger)]">
          {error?.message ?? t.loadError}
        </p>
        <button
          type="button"
          className={buttonSecondaryClass}
          onClick={() => void mutate()}
        >
          {t.retry}
        </button>
      </div>
    );
  }

  const adsTxtLine = buildAdsenseAdsTxtLine(config.adsense.clientId);
  const providerDisplayName = t.providers[effectiveProvider].name;

  const guestOutput =
    effectiveProvider === "off"
      ? t.tierOutputs.off
      : effectiveProvider === "house"
        ? t.tierOutputs.houseOnly
        : t.tierOutputs.thirdPartyWithFallback(providerDisplayName);
  const guestScripts =
    effectiveProvider === "off"
      ? t.scriptsLabels.none
      : effectiveProvider === "house"
        ? t.scriptsLabels.firstPartyOnly
        : t.scriptsLabels.thirdParty(providerDisplayName);

  const freeOutput =
    effectiveProvider === "off" ? t.tierOutputs.off : t.tierOutputs.houseOnly;
  const freeScripts =
    effectiveProvider === "off"
      ? t.scriptsLabels.none
      : t.scriptsLabels.firstPartyOnly;

  const treatmentPercent = Math.max(0, 100 - config.holdoutPercent);

  return (
    <div className="space-y-6">
      {/* Header & Version Metadata */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl space-y-1">
          <h2 className="text-lg font-semibold text-[var(--color-heading)]">
            {t.title}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span className="rounded-md border border-[color:var(--color-surface-border)] px-2.5 py-1">
            {t.versionLabel}: v{config.version}
          </span>
          <span className="rounded-md border border-[color:var(--color-surface-border)] px-2.5 py-1">
            {t.updatedAtLabel}:{" "}
            {formatUpdatedAt(config.updatedAt, t.neverUpdated)}
          </span>
        </div>
      </div>

      {/* 1. Global Kill-Switch Banner */}
      <section
        className={`rounded-lg border p-4 sm:p-5 ${
          config.killSwitch
            ? "border-amber-500/40 bg-amber-500/10"
            : "border-emerald-500/40 bg-emerald-500/10"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Power className="h-4 w-4 text-[var(--color-heading)]" />
              <h3 className="text-base font-semibold text-[var(--color-heading)]">
                {t.killSwitchTitle}
              </h3>
              <span className="rounded-full border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-heading)]">
                {t.effectiveStatusLabel}: {effectiveProvider.toUpperCase()}
              </span>
            </div>
            <p className="text-sm text-[var(--color-text-muted)]">
              {config.killSwitch ? t.killSwitchOnDesc : t.killSwitchOffDesc}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              updateDraft((current) => ({
                ...current,
                killSwitch: !current.killSwitch,
              }))
            }
            className={
              config.killSwitch ? buttonPrimaryClass : buttonSecondaryClass
            }
          >
            <Power className="h-4 w-4" />
            {config.killSwitch ? t.killSwitchToggleOff : t.killSwitchToggleOn}
          </button>
        </div>
      </section>

      {/* 2. Active Provider Selector (Exclusive 5-card grid) */}
      <section className={panelClass}>
        <div className="mb-4 space-y-1">
          <h3 className="text-base font-semibold text-[var(--color-heading)]">
            {t.providerSectionTitle}
          </h3>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t.providerSectionDesc}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {AD_PROVIDERS.map((providerId) => {
            const meta = t.providers[providerId];
            const selected = config.provider === providerId;
            return (
              <button
                key={providerId}
                type="button"
                disabled={busy}
                aria-pressed={selected}
                onClick={() =>
                  updateDraft((current) => ({
                    ...current,
                    provider: providerId,
                  }))
                }
                className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition ${
                  selected
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5 ring-1 ring-[var(--color-primary)]"
                    : "border-[color:var(--color-surface-border)] hover:bg-[var(--color-surface-hover)]"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--color-heading)]">
                      {meta.name}
                    </span>
                    <span className="shrink-0 rounded-full border border-[color:var(--color-surface-border)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                      {meta.badge}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {meta.summary}
                  </p>
                </div>
                <p className="mt-3 border-t border-[color:var(--color-surface-border)] pt-2 text-xs text-[var(--color-text-muted)]">
                  {meta.note}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. 3-Tier Policy Matrix */}
      <section className={panelClass}>
        <div className="mb-3 space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" />
            <h3 className="text-base font-semibold text-[var(--color-heading)]">
              {t.tierMatrixTitle}
            </h3>
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t.tierMatrixDesc}
          </p>
        </div>
        <div className="mb-3 rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-hover)]/40 px-3 py-2 text-xs font-medium text-[var(--color-heading)]">
          {t.tierScopeBanner}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[color:var(--color-surface-border)] text-xs text-[var(--color-text-muted)]">
                <th className="py-2 pr-3 font-medium">{t.tierColumns.tier}</th>
                <th className="py-2 pr-3 font-medium">
                  {t.tierColumns.audience}
                </th>
                <th className="py-2 pr-3 font-medium">
                  {t.tierColumns.effectiveOutput}
                </th>
                <th className="py-2 font-medium">
                  {t.tierColumns.scriptsLoaded}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[color:var(--color-surface-border)] text-xs">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--color-heading)]">
                  {t.tiers.guest.label}
                </td>
                <td className="py-2.5 pr-3 text-[var(--color-text-muted)]">
                  {t.tiers.guest.audience}
                </td>
                <td className="py-2.5 pr-3 text-[var(--color-heading)]">
                  {guestOutput}
                </td>
                <td className="py-2.5 text-[var(--color-text-muted)]">
                  {guestScripts}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--color-heading)]">
                  {t.tiers.free.label}
                </td>
                <td className="py-2.5 pr-3 text-[var(--color-text-muted)]">
                  {t.tiers.free.audience}
                </td>
                <td className="py-2.5 pr-3 text-[var(--color-heading)]">
                  {freeOutput}
                </td>
                <td className="py-2.5 text-[var(--color-text-muted)]">
                  {freeScripts}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--color-heading)]">
                  {t.tiers.paid.label}
                </td>
                <td className="py-2.5 pr-3 text-[var(--color-text-muted)]">
                  {t.tiers.paid.audience}
                </td>
                <td className="py-2.5 pr-3 font-medium text-emerald-600 dark:text-emerald-400">
                  {t.tierOutputs.paidZeroAds}
                </td>
                <td className="py-2.5 text-[var(--color-text-muted)]">
                  {t.scriptsLabels.none}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Provider Credentials Form */}
      <section className={panelClass}>
        <div className="mb-4 space-y-1">
          <h3 className="text-base font-semibold text-[var(--color-heading)]">
            {t.credentialsTitle}
          </h3>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t.credentialsDesc}
          </p>
        </div>

        {config.provider === "off" || config.provider === "house" ? (
          <p className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2.5 text-sm text-[var(--color-text-muted)]">
            {t.credentialsNotRequired}
          </p>
        ) : null}

        {config.provider === "ethicalads" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-[var(--color-heading)]">
                {t.ethicalPublisherId}
              </span>
              <input
                type="text"
                className={inputClass}
                value={config.ethicalAds.publisherId}
                disabled={busy}
                placeholder="xworktech"
                onChange={(e) =>
                  updateDraft((current) => ({
                    ...current,
                    ethicalAds: {
                      ...current.ethicalAds,
                      publisherId: e.target.value,
                    },
                  }))
                }
              />
            </label>

            <label className="block space-y-1 text-sm">
              <span className="font-medium text-[var(--color-heading)]">
                {t.ethicalAdType}
              </span>
              <select
                className={inputClass}
                value={config.ethicalAds.adType}
                disabled={busy}
                onChange={(e) =>
                  updateDraft((current) => ({
                    ...current,
                    ethicalAds: {
                      ...current.ethicalAds,
                      adType: e.target.value === "text" ? "text" : "image",
                    },
                  }))
                }
              >
                <option value="image">{t.ethicalAdTypeImage}</option>
                <option value="text">{t.ethicalAdTypeText}</option>
              </select>
            </label>

            <label className="block space-y-1 text-sm md:col-span-2">
              <span className="font-medium text-[var(--color-heading)]">
                {t.ethicalKeywords}
              </span>
              <input
                type="text"
                className={inputClass}
                value={config.ethicalAds.keywords.join(", ")}
                disabled={busy}
                placeholder={t.ethicalKeywordsHint}
                onChange={(e) =>
                  updateDraft((current) => ({
                    ...current,
                    ethicalAds: {
                      ...current.ethicalAds,
                      keywords: parseCommaList(e.target.value),
                    },
                  }))
                }
              />
            </label>
          </div>
        ) : null}

        {config.provider === "carbon" ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-[var(--color-heading)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t.carbonExclusiveWarning}</span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.carbonServeId}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.carbonAds.serveId}
                  disabled={busy}
                  placeholder="CE7I..."
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      carbonAds: {
                        ...current.carbonAds,
                        serveId: e.target.value,
                      },
                    }))
                  }
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.carbonPlacement}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.carbonAds.placement}
                  disabled={busy}
                  placeholder="xworktechcom"
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      carbonAds: {
                        ...current.carbonAds,
                        placement: e.target.value,
                      },
                    }))
                  }
                />
              </label>
            </div>
          </div>
        ) : null}

        {config.provider === "adsense" ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-[var(--color-heading)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t.adsenseAutoAdsWarning}</span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.adsenseClientId}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.adsense.clientId}
                  disabled={busy}
                  placeholder="ca-pub-0000000000000000"
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      adsense: {
                        ...current.adsense,
                        clientId: e.target.value,
                      },
                    }))
                  }
                />
              </label>

              <label className="block space-y-1 text-sm">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.adsenseSlotId}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.adsense.slotId}
                  disabled={busy}
                  placeholder="1234567890"
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      adsense: {
                        ...current.adsense,
                        slotId: e.target.value,
                      },
                    }))
                  }
                />
              </label>
            </div>

            <div className="rounded-md border border-[color:var(--color-surface-border)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--color-heading)]">
                  {t.adsTxtPreviewLabel}
                </span>
                {adsTxtLine ? (
                  <button
                    type="button"
                    className={buttonSecondaryClass}
                    onClick={() => void handleCopyAdsTxt(adsTxtLine)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedAdsTxt ? t.copiedAdsTxt : t.copyAdsTxt}
                  </button>
                ) : null}
              </div>
              {adsTxtLine ? (
                <pre className="mt-2 overflow-x-auto rounded bg-[var(--color-surface-hover)]/60 p-2 font-mono text-xs text-[var(--color-heading)]">
                  {adsTxtLine}
                </pre>
              ) : (
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  {t.adsTxtEmptyHint}
                </p>
              )}
            </div>
          </div>
        ) : null}
      </section>

      {/* 5. House Ad Creatives & Screenshot Manager + 7. Live Sidebar Preview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className={`${panelClass} space-y-4 xl:col-span-2`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-[var(--color-heading)]">
                {t.houseAdsTitle}
              </h3>
              <p className="text-sm text-[var(--color-text-muted)]">
                {t.houseAdsDesc}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              className={buttonSecondaryClass}
              onClick={handleAddCreative}
            >
              <Plus className="h-4 w-4" />
              {t.addCreative}
            </button>
          </div>

          <div className="space-y-4">
            {config.houseAds.map((creative, index) => {
              const safeImage =
                creative.imageUrl &&
                isSafeAdUrl(creative.imageUrl, { allowEmpty: false });
              return (
                <div
                  key={`${creative.id || "card"}-${index}`}
                  className="space-y-3 rounded-lg border border-[color:var(--color-surface-border)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--color-heading)]">
                      <input
                        type="checkbox"
                        checked={creative.enabled}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { enabled: e.target.checked })
                        }
                      />
                      <span>
                        {creative.enabled
                          ? t.creativeEnabled
                          : t.creativeDisabled}
                      </span>
                      <span className="font-mono text-xs text-[var(--color-text-muted)]">
                        #{index + 1}
                      </span>
                    </label>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveCreative(index)}
                      className="inline-flex items-center gap-1 rounded-md border border-[color:var(--color-surface-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-surface-hover)] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t.removeCreative}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeId}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.id}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { id: e.target.value })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeHref}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.href}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { href: e.target.value })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeTitle}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.title}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { title: e.target.value })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeTitleZh}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.titleZh ?? ""}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { titleZh: e.target.value })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeDescription}
                      </span>
                      <textarea
                        rows={2}
                        className={inputClass}
                        value={creative.description}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { description: e.target.value })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeDescriptionZh}
                      </span>
                      <textarea
                        rows={2}
                        className={inputClass}
                        value={creative.descriptionZh ?? ""}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, {
                            descriptionZh: e.target.value,
                          })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeCtaText}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.ctaText}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { ctaText: e.target.value })
                        }
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeCtaTextZh}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.ctaTextZh ?? ""}
                        disabled={busy}
                        onChange={(e) =>
                          updateCreative(index, { ctaTextZh: e.target.value })
                        }
                      />
                    </label>

                    <div className="space-y-2 md:col-span-2">
                      <label className="block space-y-1 text-xs">
                        <span className="font-medium text-[var(--color-heading)]">
                          {t.creativeImageUrl}
                        </span>
                        <input
                          type="text"
                          className={inputClass}
                          value={creative.imageUrl}
                          disabled={busy}
                          onChange={(e) =>
                            updateCreative(index, { imageUrl: e.target.value })
                          }
                        />
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded border border-[color:var(--color-surface-border)] px-2 py-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
                          onClick={() =>
                            updateCreative(index, {
                              imageUrl:
                                "/marketing/xworkmate/desktop-overview.webp",
                            })
                          }
                        >
                          {t.presetXworkmateImage}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded border border-[color:var(--color-surface-border)] px-2 py-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
                          onClick={() =>
                            updateCreative(index, {
                              imageUrl: "/marketing/xconnect/homepage.png",
                            })
                          }
                        >
                          {t.presetXconnectImage}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded border border-[color:var(--color-surface-border)] px-2 py-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
                          onClick={() =>
                            updateCreative(index, {
                              imageUrl: "/marketing/xworkmate-suite-hero.png",
                            })
                          }
                        >
                          {t.presetSuiteImage}
                        </button>
                      </div>
                      {safeImage ? (
                        <div className="overflow-hidden rounded-md border border-[color:var(--color-surface-border)] bg-[var(--color-surface-hover)]/40">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={creative.imageUrl}
                            alt={creative.title || creative.id}
                            className="h-28 w-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      ) : null}
                    </div>

                    <label className="block space-y-1 text-xs md:col-span-2">
                      <span className="font-medium text-[var(--color-heading)]">
                        {t.creativeTags}
                      </span>
                      <input
                        type="text"
                        className={inputClass}
                        value={creative.tags.join(", ")}
                        disabled={busy}
                        placeholder={t.creativeTagsHint}
                        onChange={(e) =>
                          updateCreative(index, {
                            tags: parseCommaList(e.target.value),
                          })
                        }
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ad-Free Subscription CTA Editor */}
          <div className="space-y-3 border-t border-[color:var(--color-surface-border)] pt-4">
            <h4 className="text-sm font-semibold text-[var(--color-heading)]">
              {t.adFreeCtaTitle}
            </h4>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-heading)]">
              <input
                type="checkbox"
                checked={config.adFreeCta.enabled}
                disabled={busy}
                onChange={(e) =>
                  updateDraft((current) => ({
                    ...current,
                    adFreeCta: {
                      ...current.adFreeCta,
                      enabled: e.target.checked,
                    },
                  }))
                }
              />
              <span>{t.adFreeCtaEnabled}</span>
            </label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.adFreeCtaTextEn}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.adFreeCta.text}
                  disabled={busy}
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      adFreeCta: {
                        ...current.adFreeCta,
                        text: e.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.adFreeCtaTextZh}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.adFreeCta.textZh}
                  disabled={busy}
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      adFreeCta: {
                        ...current.adFreeCta,
                        textZh: e.target.value,
                      },
                    }))
                  }
                />
              </label>
              <label className="block space-y-1 text-xs md:col-span-2">
                <span className="font-medium text-[var(--color-heading)]">
                  {t.adFreeCtaHref}
                </span>
                <input
                  type="text"
                  className={inputClass}
                  value={config.adFreeCta.href}
                  disabled={busy}
                  onChange={(e) =>
                    updateDraft((current) => ({
                      ...current,
                      adFreeCta: {
                        ...current.adFreeCta,
                        href: e.target.value,
                      },
                    }))
                  }
                />
              </label>
            </div>
          </div>
        </section>

        {/* 7. Live Desktop Right-Sidebar Preview (300px) */}
        <aside className={`${panelClass} space-y-4`}>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[var(--color-primary)]" />
              <h3 className="text-base font-semibold text-[var(--color-heading)]">
                {t.previewTitle}
              </h3>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t.previewDesc}
            </p>
          </div>

          {effectiveProvider === "off" ? (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-[var(--color-heading)]">
              {t.previewDisabledBanner}
            </div>
          ) : null}

          {enabledCreatives.length > 0 ? (
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--color-heading)]">
                {t.previewCreativeSelect}
              </span>
              <select
                className={inputClass}
                value={selectedPreviewCreative?.id ?? ""}
                onChange={(e) => setPreviewCreativeId(e.target.value)}
              >
                {enabledCreatives.map((item) => (
                  <option key={item.id} value={item.id}>
                    {isZh ? item.titleZh || item.title || item.id : item.title || item.id}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {selectedPreviewCreative ? (
            previewDismissed ? (
              <div className="mx-auto w-full max-w-[300px] space-y-2 rounded-xl border border-dashed border-[color:var(--color-surface-border)] p-4 text-center text-xs text-[var(--color-text-muted)]">
                <p>
                  {isZh
                    ? "已关闭预览（线上将立即卸载卡片并静默 24 小时，零残留空白）。"
                    : "Dismissed in preview (unmounts immediately on live site with 24h cooldown & zero blank space)."}
                </p>
                <button
                  type="button"
                  className={buttonSecondaryClass}
                  onClick={() => setPreviewDismissed(false)}
                >
                  {isZh ? "恢复预览" : "Restore Preview"}
                </button>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[300px] min-h-[250px] overflow-hidden rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] shadow-sm">
                <div className="flex items-center justify-between border-b border-[color:var(--color-surface-border)] px-3 py-2 text-xs text-[var(--color-text-muted)]">
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--color-heading)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                    {t.previewSponsoredBadge}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono uppercase">{effectiveProvider}</span>
                    <button
                      type="button"
                      data-xw-ad-dismiss
                      aria-label={isZh ? "关闭" : "Dismiss"}
                      title={isZh ? "关闭（24小时内不再显示）" : "Dismiss for 24 hours"}
                      onClick={() => setPreviewDismissed(true)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--color-text-muted)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-heading)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

              {selectedPreviewCreative.imageUrl &&
              isSafeAdUrl(selectedPreviewCreative.imageUrl, {
                allowEmpty: false,
              }) ? (
                <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--color-surface-hover)]/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedPreviewCreative.imageUrl}
                    alt={selectedPreviewCreative.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              ) : null}

              <div className="space-y-2.5 p-3.5">
                <h4 className="text-sm font-semibold text-[var(--color-heading)]">
                  {isZh
                    ? selectedPreviewCreative.titleZh ||
                      selectedPreviewCreative.title
                    : selectedPreviewCreative.title}
                </h4>
                <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                  {isZh
                    ? selectedPreviewCreative.descriptionZh ||
                      selectedPreviewCreative.description
                    : selectedPreviewCreative.description}
                </p>
                <div className="pt-1">
                  <span className="inline-flex w-full items-center justify-center rounded-md bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white">
                    {isZh
                      ? selectedPreviewCreative.ctaTextZh ||
                        selectedPreviewCreative.ctaText
                      : selectedPreviewCreative.ctaText}
                  </span>
                </div>

                {config.adFreeCta.enabled ? (
                  <div className="border-t border-[color:var(--color-surface-border)] pt-2 text-center text-xs text-[var(--color-primary)]">
                    {isZh
                      ? config.adFreeCta.textZh || config.adFreeCta.text
                      : config.adFreeCta.text}
                  </div>
                ) : null}

                <p className="text-center text-xs text-[var(--color-text-muted)] underline">
                  {t.previewSyncLink}
                </p>
              </div>
            </div>
            )
          ) : (
            <p className="rounded-md border border-[color:var(--color-surface-border)] p-4 text-xs text-[var(--color-text-muted)]">
              {t.previewEmpty}
            </p>
          )}

          <p className="text-center text-xs text-[var(--color-text-muted)]">
            {t.previewSlotMeta}
          </p>
        </aside>
      </div>

      {/* 6. Experiment & Holdout Control Group */}
      <section className={panelClass}>
        <div className="mb-3 space-y-1">
          <h3 className="text-base font-semibold text-[var(--color-heading)]">
            {t.holdoutTitle}
          </h3>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t.holdoutDesc}
          </p>
        </div>

        <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-2">
          <label className="block space-y-2 text-sm">
            <span className="font-medium text-[var(--color-heading)]">
              {t.holdoutPercentLabel}
            </span>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={config.holdoutPercent}
                disabled={busy}
                className="flex-1"
                onChange={(e) =>
                  updateDraft((current) => ({
                    ...current,
                    holdoutPercent: Number.parseInt(e.target.value, 10) || 0,
                  }))
                }
              />
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={config.holdoutPercent}
                disabled={busy}
                className={`${inputClass} w-24`}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  updateDraft((current) => ({
                    ...current,
                    holdoutPercent: Number.isNaN(parsed)
                      ? 0
                      : Math.min(100, Math.max(0, parsed)),
                  }));
                }}
              />
            </div>
          </label>

          <div className="space-y-1.5 rounded-md border border-[color:var(--color-surface-border)] p-3 text-xs">
            <p className="font-medium text-[var(--color-heading)]">
              {t.holdoutSummary(config.holdoutPercent, treatmentPercent)}
            </p>
            <p className="text-[var(--color-text-muted)]">
              {t.holdoutPrivacyNote}
            </p>
          </div>
        </div>
      </section>

      {/* 8. Validation Errors, Status Toast & Save / Reset Bar */}
      {saveErrors.length > 0 ? (
        <div
          role="alert"
          className="space-y-1.5 rounded-md border border-[color:var(--color-danger)]/40 bg-[var(--color-danger)]/5 p-3.5 text-sm text-[var(--color-danger)]"
        >
          <p className="font-semibold">{t.validationErrorTitle}</p>
          <ul className="list-disc space-y-0.5 pl-5 text-xs">
            {saveErrors.map((errMsg, idx) => (
              <li key={idx}>{errMsg}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {saveMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--color-surface-border)] pt-4">
        <div className="text-xs text-[var(--color-text-muted)]">
          {isDirty ? (
            <span className="font-medium text-amber-600 dark:text-amber-400">
              {t.dirtyNotice}
            </span>
          ) : (
            <span>
              {t.versionLabel} v{config.version}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || !isDirty}
            className={buttonSecondaryClass}
            onClick={handleReset}
          >
            <RotateCcw className="h-4 w-4" />
            {t.reset}
          </button>
          <button
            type="button"
            disabled={busy}
            className={buttonPrimaryClass}
            onClick={() => void handleSave()}
          >
            <Save className="h-4 w-4" />
            {busy ? t.saving : t.save}
          </button>
        </div>
      </div>
    </div>
  );
}
