import { createHash } from "node:crypto";
import {
  SpanStatusCode,
  metrics,
  trace,
  type Counter,
  type Histogram,
  type MeterProvider,
} from "@opentelemetry/api";

import type { BackendId, EvaluationReason, OfrepErrorCode } from "./types";

const TRACER_NAME = "xworkmate.ofrep.gateway";
const METER_NAME = "xworkmate.ofrep.gateway";

interface OfrepMeterInstruments {
  readonly provider: MeterProvider;
  readonly evaluationsCounter: Counter;
  readonly fallbackCounter: Counter;
  readonly durationHistogram: Histogram;
}

let cachedInstruments: OfrepMeterInstruments | null = null;

function getInstruments(): OfrepMeterInstruments {
  const currentProvider = metrics.getMeterProvider();
  if (cachedInstruments && cachedInstruments.provider === currentProvider) {
    return cachedInstruments;
  }
  const meter = currentProvider.getMeter(METER_NAME);
  cachedInstruments = {
    provider: currentProvider,
    evaluationsCounter: meter.createCounter("ofrep_evaluations_total", {
      description:
        "Total OFREP v1 flag evaluations processed by the origin gateway.",
    }),
    fallbackCounter: meter.createCounter("ofrep_fallback_total", {
      description:
        "Total OFREP v1 evaluations that fell back to schema defaultValue.",
    }),
    durationHistogram: meter.createHistogram("ofrep_evaluation_duration_ms", {
      description: "OFREP v1 evaluation latency in milliseconds.",
      unit: "ms",
    }),
  };
  return cachedInstruments;
}

export type OfrepCacheStatus = "MISS" | "304" | "FALLBACK";

export interface OfrepEvaluationLogEvent {
  readonly flagKey: string;
  readonly variant: string;
  readonly reason: EvaluationReason;
  readonly provider: string;
  readonly cacheStatus: OfrepCacheStatus;
  readonly latencyMs: number;
  readonly targetingKey: string;
  readonly flagVersion?: string;
  readonly errorCode?: OfrepErrorCode;
  readonly errorType?: string;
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
 * Records a single OFREP evaluation via OpenTelemetry API primitives (metrics +
 * `gfeature.evaluate` child span) and emits a sanitized structured JSON log
 * line containing zero PII or secrets.
 */
export function recordOfrepEvaluation(event: OfrepEvaluationLogEvent): void {
  const latencyMs = Math.max(0, Math.round(event.latencyMs));
  const targetingKeyHash = hashTargetingKey(event.targetingKey);
  const flagVersion = event.flagVersion?.trim() || undefined;
  const isError =
    event.reason === "ERROR" ||
    Boolean(event.errorCode) ||
    Boolean(event.errorType);
  const errorType = isError
    ? event.errorType?.trim() || event.errorCode || "ERROR"
    : undefined;

  evaluationsTotal += 1;
  if (event.cacheStatus === "304") {
    cache304Total += 1;
  }

  const attributes: Record<string, string> = {
    "feature_flag.key": event.flagKey,
    "feature_flag.result.variant": event.variant,
    "feature_flag.result.reason": event.reason,
    "feature_flag.provider.name": event.provider,
    cache_status: event.cacheStatus,
    ...(flagVersion ? { "feature_flag.version": flagVersion } : {}),
    ...(errorType ? { "error.type": errorType } : {}),
  };

  const { evaluationsCounter, durationHistogram } = getInstruments();
  evaluationsCounter.add(1, attributes);
  durationHistogram.record(latencyMs, attributes);

  const now = Date.now();
  const childSpan = trace.getTracer(TRACER_NAME).startSpan("gfeature.evaluate", {
    startTime: Math.max(0, now - latencyMs),
    attributes: {
      "feature_flag.key": event.flagKey,
      "feature_flag.result.variant": event.variant,
      "feature_flag.result.reason": event.reason,
      "feature_flag.provider.name": event.provider,
      "gfeature.outcome": isError ? "error" : "success",
      ...(flagVersion ? { "feature_flag.version": flagVersion } : {}),
      ...(errorType ? { "error.type": errorType } : {}),
    },
  });
  if (isError) {
    childSpan.setStatus({
      code: SpanStatusCode.ERROR,
      message: errorType,
    });
  }
  childSpan.end(now);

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
  if (flagVersion) {
    payload["feature_flag.version"] = flagVersion;
  }
  if (event.errorCode) {
    payload.error_code = event.errorCode;
  }
  if (errorType) {
    payload["error.type"] = errorType;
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
  getInstruments().fallbackCounter.add(1, { backend, reason });

  const activeSpan = trace.getActiveSpan();
  if (activeSpan) {
    activeSpan.addEvent("ofrep.fallback", { backend, reason });
  }
}

export function getOfrepTracer() {
  return trace.getTracer(TRACER_NAME);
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
  cachedInstruments = null;
}
