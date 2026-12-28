"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  installFluxgateHeaderBypass,
  type FluxgateHeaderObservation,
} from "@/lib/fluxgateHeaderBypass";
import {
  evaluateGuanceFeatureFlag,
  toSanitizedBypassSnapshot,
  type GuanceBypassConfig,
  type GuanceBypassRuntimeSnapshot,
  type GFeatureEvalResult,
} from "@/lib/guanceBypass";

declare global {
  interface Window {
    __SHIPYARD_GUANCE_BYPASS__?: {
      status: GuanceBypassRuntimeSnapshot;
      evaluateFlag: <T extends boolean | string | number>(
        key: string,
        defaultValue: T,
        context?: Record<string, unknown>,
      ) => Promise<GFeatureEvalResult<T>>;
      getFluxgateObservations: () => readonly FluxgateHeaderObservation[];
    };
  }
}

/**
 * 观测云（Guance）旁路验证组件。
 * - 默认关闭：config.enabled === false 时渲染 null，不加载任何脚本，不发任何请求；
 * - 按路由隔离，确保 /email* 路径零追踪；
 * - 在 window.__SHIPYARD_GUANCE_BYPASS__ 暴露脱敏状态、fail-open 评估入口与可选 FluxGate 响应头观测缓存。
 */
export function GuanceBypass({ config }: { config: GuanceBypassConfig }) {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname?.startsWith("/email") || !config.enabled || typeof window === "undefined") {
      return;
    }
    const fluxgateHandle = config.fluxgateHeaderBypass
      ? installFluxgateHeaderBypass({
          targetWindow: window,
        })
      : null;

    window.__SHIPYARD_GUANCE_BYPASS__ = {
      status: toSanitizedBypassSnapshot(config),
      evaluateFlag: (key, defaultValue, context) =>
        evaluateGuanceFeatureFlag(config, key, defaultValue, context),
      getFluxgateObservations: () => fluxgateHandle?.getObservations() ?? [],
    };
    return () => {
      fluxgateHandle?.uninstall();
      delete window.__SHIPYARD_GUANCE_BYPASS__;
    };
  }, [config, pathname]);
  return null;
}
