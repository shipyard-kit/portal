"use client";

import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { DEFAULT_XWORKMATE_DSH_URL } from "@/components/ai-workspace/DshCloudWorkspaceShell";

export const PANEL_AI_WORKSPACE_FLAG_KEY = "panel-ai-workspace-cloud-web";

type OfrepSingleEvaluationResponse = {
  key?: unknown;
  value?: unknown;
  reason?: unknown;
  errorCode?: unknown;
};

const OFREP_EVALUATE_TIMEOUT_MS = 5000;

export default function PanelAiWorkspaceRoute() {
  const [status, setStatus] = useState<"loading" | "disabled">("loading");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      OFREP_EVALUATE_TIMEOUT_MS,
    );

    async function loadFlag() {
      try {
        const response = await fetch(
          `/ofrep/v1/evaluate/flags/${encodeURIComponent(PANEL_AI_WORKSPACE_FLAG_KEY)}`,
          {
            method: "POST",
            credentials: "include",
            cache: "no-store",
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ context: { platform: "web" } }),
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
          .catch(() => null)) as OfrepSingleEvaluationResponse | null;
        if (!active) return;

        if (
          payload?.key === PANEL_AI_WORKSPACE_FLAG_KEY &&
          payload.value === true &&
          payload.reason !== "ERROR" &&
          !payload.errorCode
        ) {
          window.location.replace(DEFAULT_XWORKMATE_DSH_URL);
          return;
        }
        setStatus("disabled");
      } catch {
        if (!active) return;
        setStatus("disabled");
      } finally {
        clearTimeout(timeoutId);
      }
    }

    void loadFlag();

    return () => {
      active = false;
      clearTimeout(timeoutId);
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
          当前未自动跳转（GFeature: {PANEL_AI_WORKSPACE_FLAG_KEY}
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
