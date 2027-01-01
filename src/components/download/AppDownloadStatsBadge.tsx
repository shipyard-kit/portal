"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";

type AppDownloadBreakdown = {
  cfDirect: number;
  cnDirect: number;
  githubReleases: number;
  appStore: number;
  testFlight?: number;
  googlePlay: number;
  msStore: number;
};

type AppDownloadStatsItem = {
  appId: string;
  total: number;
  direct: number;
  store: number;
  breakdown: AppDownloadBreakdown;
  since: string;
  updatedAt: string;
};

type AppStatsApiResponse = {
  available?: boolean;
  apps?: Record<string, AppDownloadStatsItem>;
};

let cachedPromise: Promise<Record<string, AppDownloadStatsItem> | null> | null = null;

function fetchAllAppStats(): Promise<Record<string, AppDownloadStatsItem> | null> {
  if (!cachedPromise) {
    cachedPromise = fetch("/docs/_api/app-stats", {
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? (res.json() as Promise<AppStatsApiResponse>) : null))
      .then((data) => {
        if (!data || data.available !== true || !data.apps) {
          return null;
        }
        return data.apps;
      })
      .catch(() => null);
  }
  return cachedPromise;
}

export function resetAppDownloadStatsCache() {
  cachedPromise = null;
}

export function normalizeDownloadAppId(raw: string): string {
  const s = (raw || "").trim().toLowerCase();
  if (s === "xconnect-app") return "xconnect";
  if (s === "xworkmate-app") return "xworkmate";
  return s;
}

function fmt(value: number | undefined, isChinese: boolean): string {
  const n = Number(value);
  const safe = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  return new Intl.NumberFormat(isChinese ? "zh-CN" : "en-US").format(safe);
}

export default function AppDownloadStatsBadge({
  appId,
  isChinese,
  className = "",
}: {
  appId: string;
  isChinese: boolean;
  className?: string;
}) {
  const canonicalId = normalizeDownloadAppId(appId);
  const [item, setItem] = useState<AppDownloadStatsItem | null>(null);

  useEffect(() => {
    let active = true;
    fetchAllAppStats().then((apps) => {
      if (!active || !apps) return;
      const found = apps[canonicalId];
      if (found) setItem(found);
    });
    return () => {
      active = false;
    };
  }, [canonicalId]);

  if (!item) return null;

  const bd = item.breakdown ?? {
    cfDirect: 0,
    cnDirect: 0,
    githubReleases: 0,
    appStore: 0,
    googlePlay: 0,
    msStore: 0,
  };

  const tooltip = isChinese
    ? `Cloudflare R2 ${fmt(bd.cfDirect, true)} · 阿里云 CDN ${fmt(bd.cnDirect, true)} · GitHub Releases ${fmt(bd.githubReleases, true)} · App Store ${fmt(bd.appStore, true)} · Google Play ${fmt(bd.googlePlay, true)} · Microsoft Store ${fmt(bd.msStore, true)}${item.updatedAt ? `（更新 ${item.updatedAt.slice(0, 10)}）` : ""}`
    : `Cloudflare R2 ${fmt(bd.cfDirect, false)} · Aliyun CDN ${fmt(bd.cnDirect, false)} · GitHub Releases ${fmt(bd.githubReleases, false)} · App Store ${fmt(bd.appStore, false)} · Google Play ${fmt(bd.googlePlay, false)} · Microsoft Store ${fmt(bd.msStore, false)}${item.updatedAt ? ` (Updated ${item.updatedAt.slice(0, 10)})` : ""}`;

  return (
    <span
      data-testid={`app-download-stats-${canonicalId}`}
      title={tooltip}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/70 px-2.5 py-0.5 text-xs font-medium tabular-nums text-text-subtle ${className}`.trim()}
    >
      <Download className="h-3 w-3 shrink-0 text-primary" aria-hidden />
      <span>
        {isChinese
          ? `累计下载量：${fmt(item.total, true)} · 商店 ${fmt(item.store, true)} · 直装 ${fmt(item.direct, true)}`
          : `Total downloads: ${fmt(item.total, false)} · Stores ${fmt(item.store, false)} · Direct ${fmt(item.direct, false)}`}
      </span>
    </span>
  );
}
