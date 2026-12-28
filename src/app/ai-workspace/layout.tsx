"use client";

import { Suspense } from "react";

import { ConsoleWorkspaceTopBar } from "@/components/ai-workspace/shell/ConsoleWorkspaceTopBar";

/**
 * Every /ai-workspace route shares the console top bar and gives the full
 * remaining viewport height to the embedded Cloud DSH workspace.
 */
export default function AiWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50 dark:bg-surface">
        <ConsoleWorkspaceTopBar />
        <main className="min-h-0 flex-1">{children}</main>
      </div>
    </Suspense>
  );
}
