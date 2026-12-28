import { describe, expect, it } from "vitest";
import {
  DSH_BUILTIN_PLUGIN_MATRIX,
  evaluateRuntimeCompliance,
  filterPluginMatrix,
  summarizePluginMatrix,
} from "./xworkmate-runtime-admin";

describe("xworkmate-runtime-admin pure helpers", () => {
  it("matches distro.manifest.json counts and strictly excludes Claude from cloud-web", () => {
    const summary = summarizePluginMatrix(DSH_BUILTIN_PLUGIN_MATRIX);
    expect(summary).toEqual({
      total: 34,
      cloudWebCount: 26,
      desktopCount: 24,
      desktopOnlyCount: 8,
      mountedCount: 16,
      pendingMountCount: 10,
      cloudExtensionCount: 5,
      connectorCount: 5,
    });

    const claudeEntry = DSH_BUILTIN_PLUGIN_MATRIX.find(
      (e) => e.name === "@deepseek-ai/dsh-subagent-claude-code",
    );
    expect(claudeEntry).toBeDefined();
    expect(claudeEntry?.editions).toEqual(["desktop"]);
  });

  it("filters plugin matrix by edition and search query", () => {
    const desktopOnly = filterPluginMatrix(DSH_BUILTIN_PLUGIN_MATRIX, "desktop-only", "");
    expect(desktopOnly).toHaveLength(8);
    expect(desktopOnly.some((e) => e.name === "dsh-chat-import")).toBe(true);

    const cloudExt = filterPluginMatrix(DSH_BUILTIN_PLUGIN_MATRIX, "cloud-extension", "allowNonAdminStdio");
    expect(cloudExt.map((e) => e.name)).toEqual(["dsh-mcp-manager"]);
  });

  it("detects token leaks and unhealthy probes in compliance evaluation", () => {
    const clean = evaluateRuntimeCompliance([
      {
        id: "fluxgate-health",
        label: "Fluxgate",
        url: "https://xworkmate-remote-desktop.svc.plus/healthz",
        ok: true,
        statusCode: 200,
        latencyMs: 12,
        detail: "ok",
      },
      {
        id: "ai-desktop-auth",
        label: "AI Desktop",
        url: "https://xworkmate-remote-desktop.svc.plus/api/v1/auth/status",
        ok: true,
        statusCode: 200,
        latencyMs: 25,
        detail: "accounts_enabled=true",
        tokenLeakFree: true,
      },
    ]);
    expect(clean.noClaudeEnforced).toBe(true);
    expect(clean.zeroLocalDiskPolicy).toBe(true);
    expect(clean.nonAdminStdioBlocked).toBe(true);
    expect(clean.desktopTokenLeakFree).toBe(true);
    expect(clean.allEdgeProbesHealthy).toBe(true);

    const leaked = evaluateRuntimeCompliance([
      {
        id: "ai-desktop-auth",
        label: "AI Desktop",
        url: "https://xworkmate-remote-desktop.svc.plus/api/v1/auth/status",
        ok: false,
        statusCode: 200,
        latencyMs: 25,
        detail: "token_leak_detected",
        tokenLeakFree: false,
      },
    ]);
    expect(leaked.desktopTokenLeakFree).toBe(false);
    expect(leaked.allEdgeProbesHealthy).toBe(false);
  });
});
