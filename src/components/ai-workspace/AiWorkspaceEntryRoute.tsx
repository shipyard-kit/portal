"use client";

import type { ReactNode } from "react";

import { DshCloudWorkspaceShell } from "@/components/ai-workspace/DshCloudWorkspaceShell";

/**
 * The signed-in workspace entry embeds the Cloud DSH kernel shell.
 * Unauthenticated visitors are redirected to login by middleware.
 */
export function AiWorkspaceEntryRoute(): ReactNode {
  return <DshCloudWorkspaceShell />;
}
