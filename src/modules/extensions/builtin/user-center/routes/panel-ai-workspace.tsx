"use client";

import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import {
  DEFAULT_XWORKMATE_DSH_URL,
  DshCloudWorkspaceShell,
} from "@/components/ai-workspace/DshCloudWorkspaceShell";

export const PANEL_AI_WORKSPACE_FLAG_KEY = "panel-ai-workspace-cloud-web";

type FlagsApiResponse = {
  ok?: boolean;
  flags?: Record<string, boolean>;
};

export default function PanelAiWorkspaceRoute() {
  const [status, setStatus] = useState<"loading" | "enabled" | "disabled">(
    "loading",
  );

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadFlag() {
      try {
        const response = await fetch(
          `/api/feature-flags?keys=${encodeURIComponent(PANEL_AI_WORKSPACE_FLAG_KEY)}`,
          {
            credentials: "include",
            cache: "no-store",
            headers: { Accept: "application/json" },
            signal: controller.signal,
          },
        );
        if (!active) return;

        if (!response.ok) {
          setStatus("disabled");
          return;
        }

        const payload = (await response
          .json()
          .catch(() => null)) as FlagsApiResponse | null;
        if (!active) return;

        setStatus(
          payload?.flags?.[PANEL_AI_WORKSPACE_FLAG_KEY] === true
            ? "enabled"
            : "disabled",
        );
      } catch {
        if (!active || controller.signal.aborted) return;
        setStatus("disabled");
      }
    }

    void loadFlag();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  if (status === "loading") {
    return (
      <div
        data-testid="panel-ai-workspace-loading"
        className="flex h-full min-h-96 items-center justify-center gap-2 text-sm text-slate-600 dark:text-text-muted"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>正在检查工作台灰度开关...</span>
      </div>
    );
  }

  if (status === "enabled") {
    return (
      <div
        data-testid="panel-ai-workspace-embedded"
        className="h-[calc(100dvh-7rem)] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-surface-border"
      >
        <DshCloudWorkspaceShell />
      </div>
    );
  }

  return (
    <section
      data-testid="panel-ai-workspace-fallback"
      className="mx-auto flex max-w-2xl flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-surface-border dark:bg-surface"
    >
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold text-slate-900 dark:text-text">
          AI Workspace（Cloud DSH）
        </h1>
        <p className="text-sm text-slate-600 dark:text-text-muted">
          当前租户尚未开启控制台内嵌灰度（GFeature: {PANEL_AI_WORKSPACE_FLAG_KEY}
          ）。您可以先通过独立窗口访问云端 DSH 工作台。
        </p>
      </div>
      <a
        href={DEFAULT_XWORKMATE_DSH_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="panel-ai-workspace-launch-link"
        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary/90"
      >
        <span>独立窗口打开 AI Workspace</span>
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  );
}
