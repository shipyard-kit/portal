import { createHash } from "node:crypto";
import { metrics, trace } from "@opentelemetry/api";

import type { BackendId, EvaluationReason, OfrepErrorCode } from "./types";

const TRACER_NAME = "xworkmate.ofrep.gateway";
const METER_NAME = "xworkmate.ofrep.gateway";

const tracer = trace.getTracer(TRACER_NAME);
const meter = metrics.getMeter(METER_NAME);

const evaluationsCounter = meter.createCounter("ofrep_evaluations_total", {
  description: "Total OFREP v1 flag evaluations processed by the origin gateway.",
});
const fallbackCounter = meter.createCounter("ofrep_fallback_total", {
  description: "Total OFREP v1 evaluations that fell back to schema defaultValue.",
});
const durationHistogram = meter.createHistogram("ofrep_evaluation_duration_ms", {
  description: "OFREP v1 evaluation latency in milliseconds.",
  unit: "ms",
});

export type OfrepCacheStatus = "MISS" | "304" | "FALLBACK";

export interface OfrepEvaluationLogEvent {
  readonly flagKey: string;
  readonly variant: string;
  readonly reason: EvaluationReason;
  readonly provider: string;
  readonly cacheStatus: OfrepCacheStatus;
  readonly latencyMs: number;
  readonly targetingKey: string;
  readonly errorCode?: OfrepErrorCode;
}

export interface OfrepTelemetrySnapshot {
  readonly evaluationsTotal: number;
  readonly fallbackTotal: number;
  readonly cache304Total: number;
  readonly fallbacksByReason: Readonly<Record<string, number>>;
}

let evaluationsTotal = 0;
let fallbackTotal = 0;
let cache304Total = 0;
const fallbacksByReason = new Map<string, number>();

export function hashTargetingKey(targetingKey: string): string {
  return createHash("sha256")
    .update(targetingKey, "utf8")
    .digest("hex")
    .slice(0, 16);
}

/**
 * Records a single OFREP evaluation via OpenTelemetry API primitives and emits
 * a sanitized structured JSON log line containing zero PII or secrets.
 */
export function recordOfrepEvaluation(event: OfrepEvaluationLogEvent): void {
  const latencyMs = Math.max(0, Math.round(event.latencyMs));
  const targetingKeyHash = hashTargetingKey(event.targetingKey);

  evaluationsTotal += 1;
  if (event.cacheStatus === "304") {
    cache304Total += 1;
  }

  const attributes = {
    "feature_flag.key": event.flagKey,
    "feature_flag.result.variant": event.variant,
    "feature_flag.result.reason": event.reason,
    "feature_flag.provider.name": event.provider,
    cache_status: event.cacheStatus,
  };

  evaluationsCounter.add(1, attributes);
  durationHistogram.record(latencyMs, {
    "feature_flag.provider.name": event.provider,
    cache_status: event.cacheStatus,
  });

  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    activeSpan.addEvent("feature_flag.evaluation", {
      ...attributes,
      latency_ms: latencyMs,
      targetingKey_hash: targetingKeyHash,
      ...(event.errorCode ? { "feature_flag.error_code": event.errorCode } : {}),
    });
  }

  const payload: Record<string, string | number> = {
    event: "ofrep.evaluation",
    "feature_flag.key": event.flagKey,
    "feature_flag.result.variant": event.variant,
    "feature_flag.result.reason": event.reason,
    "feature_flag.provider.name": event.provider,
    cache_status: event.cacheStatus,
    latency_ms: latencyMs,
    targetingKey_hash: targetingKeyHash,
  };
  if (event.errorCode) {
    payload.error_code = event.errorCode;
  }
  console.info(JSON.stringify(payload));
}

export function recordOfrepFallback(
  backend: BackendId,
  reason: "UPSTREAM_TIMEOUT" | "UPSTREAM_ERROR",
): void {
  fallbackTotal += 1;
  const key = `${backend}:${reason}`;
  fallbacksByReason.set(key, (fallbacksByReason.get(key) ?? 0) + 1);
  fallbackCounter.add(1, { backend, reason });

  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    activeSpan.addEvent("ofrep.fallback", { backend, reason });
  }
}

export function getOfrepTracer() {
  return tracer;
}

export function getOfrepTelemetrySnapshot(): OfrepTelemetrySnapshot {
  const byReason: Record<string, number> = {};
  for (const [key, count] of fallbacksByReason.entries()) {
    byReason[key] = count;
  }
  return {
    evaluationsTotal,
    fallbackTotal,
    cache304Total,
    fallbacksByReason: byReason,
  };
}

export function resetOfrepTelemetryForTesting(): void {
  evaluationsTotal = 0;
  fallbackTotal = 0;
  cache304Total = 0;
  fallbacksByReason.clear();
}
