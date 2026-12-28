// @vitest-environment node

import path from "node:path";
import { metrics, SpanStatusCode, trace } from "@opentelemetry/api";
import { metrics as sdkMetrics, tracing as sdkTracing } from "@opentelemetry/sdk-node";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GuanceAdapter } from "./adapters/guance";
import { resetOfrepRateLimitForTesting } from "./context";
import { handleOfrepSingleEvaluate } from "./handlers";
import { createOfrepRouter } from "./router";
import { loadOfrepSchemaBundle, resetOfrepSchemaCacheForTesting } from "./schema";
import {
  recordOfrepEvaluation,
  resetOfrepTelemetryForTesting,
} from "./telemetry";

const SCHEMA_DIR = path.join(
  process.cwd(),
  "src",
  "config",
  "feature-flags",
);

class TestManualMetricReader extends sdkMetrics.MetricReader {
  protected async onForceFlush(): Promise<void> {}
  protected async onShutdown(): Promise<void> {}
}

describe("OFREP OTel metrics per-flag dimensions and feature_flag.evaluation span", () => {
  let meterProvider: InstanceType<typeof sdkMetrics.MeterProvider> | null = null;
  let tracerProvider: InstanceType<typeof sdkTracing.BasicTracerProvider> | null =
    null;

  afterEach(async () => {
    resetOfrepTelemetryForTesting();
    resetOfrepRateLimitForTesting();
    resetOfrepSchemaCacheForTesting();
    metrics.disable();
    trace.disable();
    if (meterProvider) {
      await meterProvider.shutdown();
      meterProvider = null;
    }
    if (tracerProvider) {
      await tracerProvider.shutdown();
      tracerProvider = null;
    }
    vi.restoreAllMocks();
  });

  it("exports ofrep_evaluations_total & ofrep_evaluation_duration_ms with per-flag attributes and emits feature_flag.evaluation span", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});

    const reader = new TestManualMetricReader();
    meterProvider = new sdkMetrics.MeterProvider({ readers: [reader] });
    metrics.setGlobalMeterProvider(meterProvider);

    const spanExporter = new sdkTracing.InMemorySpanExporter();
    tracerProvider = new sdkTracing.BasicTracerProvider({
      spanProcessors: [new sdkTracing.SimpleSpanProcessor(spanExporter)],
    });
    trace.setGlobalTracerProvider(tracerProvider);

    recordOfrepEvaluation({
      flagKey: "panel-ai-workspace-cloud-web",
      variant: "treatment",
      reason: "TARGETING_MATCH",
      provider: "guance",
      cacheStatus: "MISS",
      latencyMs: 42,
      targetingKey: "user-123",
      flagVersion: "R4",
    });

    recordOfrepEvaluation({
      flagKey: "panel-ai-workspace-cloud-web",
      variant: "false",
      reason: "ERROR",
      provider: "guance",
      cacheStatus: "FALLBACK",
      latencyMs: 451,
      targetingKey: "user-123",
      errorCode: "GENERAL",
      errorType: "UPSTREAM_TIMEOUT",
    });

    const { resourceMetrics } = await reader.collect();
    const scopeMetrics = resourceMetrics.scopeMetrics.find(
      (s) => s.scope.name === "xworkmate.ofrep.gateway",
    );
    expect(scopeMetrics).toBeDefined();

    const evalCounter = scopeMetrics!.metrics.find(
      (m) => m.descriptor.name === "ofrep_evaluations_total",
    );
    expect(evalCounter).toBeDefined();
    expect(evalCounter!.dataPoints).toHaveLength(2);
    expect(evalCounter!.dataPoints[0]).toMatchObject({
      value: 1,
      attributes: {
        "feature_flag.key": "panel-ai-workspace-cloud-web",
        "feature_flag.result.variant": "treatment",
        "feature_flag.result.reason": "TARGETING_MATCH",
        "feature_flag.provider.name": "guance",
        cache_status: "MISS",
        "feature_flag.version": "R4",
      },
    });
    expect(evalCounter!.dataPoints[1]).toMatchObject({
      value: 1,
      attributes: {
        "feature_flag.key": "panel-ai-workspace-cloud-web",
        "feature_flag.result.variant": "false",
        "feature_flag.result.reason": "ERROR",
        "feature_flag.provider.name": "guance",
        cache_status: "FALLBACK",
        "error.type": "UPSTREAM_TIMEOUT",
      },
    });

    const durationHist = scopeMetrics!.metrics.find(
      (m) => m.descriptor.name === "ofrep_evaluation_duration_ms",
    );
    expect(durationHist).toBeDefined();
    expect(durationHist!.descriptor.unit).toBe("ms");
    expect(durationHist!.dataPoints).toHaveLength(2);
    expect(durationHist!.dataPoints[0]).toMatchObject({
      attributes: {
        "feature_flag.key": "panel-ai-workspace-cloud-web",
        "feature_flag.result.variant": "treatment",
        "feature_flag.result.reason": "TARGETING_MATCH",
        "feature_flag.provider.name": "guance",
        cache_status: "MISS",
        "feature_flag.version": "R4",
      },
    });
    expect(durationHist!.dataPoints[1]).toMatchObject({
      attributes: {
        "feature_flag.key": "panel-ai-workspace-cloud-web",
        "feature_flag.result.variant": "false",
        "feature_flag.result.reason": "ERROR",
        "feature_flag.provider.name": "guance",
        cache_status: "FALLBACK",
        "error.type": "UPSTREAM_TIMEOUT",
      },
    });

    const spans = spanExporter.getFinishedSpans();
    expect(spans).toHaveLength(2);
    expect(spans[0].attributes).not.toHaveProperty("gfeature.outcome");
    expect(spans[0].name).toBe("feature_flag.evaluation");
    expect(spans[0].attributes).toMatchObject({
      "feature_flag.key": "panel-ai-workspace-cloud-web",
      "feature_flag.result.variant": "treatment",
      "feature_flag.result.reason": "TARGETING_MATCH",
      "feature_flag.provider.name": "guance",
      "feature_flag.version": "R4",
    });
    expect(spans[1].name).toBe("feature_flag.evaluation");
    expect(spans[1].status.code).toBe(SpanStatusCode.ERROR);
    expect(spans[1].attributes).toMatchObject({
      "feature_flag.key": "panel-ai-workspace-cloud-web",
      "feature_flag.result.variant": "false",
      "feature_flag.result.reason": "ERROR",
      "feature_flag.provider.name": "guance",
      "error.type": "UPSTREAM_TIMEOUT",
    });
  });

  it("extracts gfeature.flag_version from GuanceAdapter metadata in handleOfrepSingleEvaluate", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});

    const reader = new TestManualMetricReader();
    meterProvider = new sdkMetrics.MeterProvider({ readers: [reader] });
    metrics.setGlobalMeterProvider(meterProvider);

    const spanExporter = new sdkTracing.InMemorySpanExporter();
    tracerProvider = new sdkTracing.BasicTracerProvider({
      spanProcessors: [new sdkTracing.SimpleSpanProcessor(spanExporter)],
    });
    trace.setGlobalTracerProvider(tracerProvider);

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          key: "panel-ai-workspace-cloud-web",
          value: true,
          variant: "treatment",
          reason: "SPLIT",
          metadata: {
            "gfeature.flag_version": "R4",
            "gfeature.source": "snapshot",
          },
        }),
        { status: 200 },
      ),
    );
    const guance = new GuanceAdapter({
      endpoint: "https://cn6-openway.guance.com",
      clientToken: "tok_test_hidden",
      environment: "prod",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    const bundle = loadOfrepSchemaBundle(SCHEMA_DIR);
    const router = createOfrepRouter({
      bundle,
      env: { FLAG_BACKEND: "guance" },
      adapters: { guance },
    });

    const req = new NextRequest(
      "https://console.svc.plus/ofrep/v1/evaluate/flags/panel-ai-workspace-cloud-web",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context: { platform: "web" } }),
      },
    );
    const res = await handleOfrepSingleEvaluate(
      req,
      "panel-ai-workspace-cloud-web",
      {
        bundle,
        router,
        sessionResolver: vi.fn().mockResolvedValue({ user: null }),
      },
    );
    expect(res.status).toBe(200);

    const { resourceMetrics } = await reader.collect();
    const scopeMetrics = resourceMetrics.scopeMetrics.find(
      (s) => s.scope.name === "xworkmate.ofrep.gateway",
    );
    const durationHist = scopeMetrics!.metrics.find(
      (m) => m.descriptor.name === "ofrep_evaluation_duration_ms",
    );
    expect(durationHist!.dataPoints[0].attributes).toMatchObject({
      "feature_flag.key": "panel-ai-workspace-cloud-web",
      "feature_flag.result.variant": "treatment",
      "feature_flag.result.reason": "SPLIT",
      "feature_flag.provider.name": "guance",
      "feature_flag.version": "R4",
      cache_status: "MISS",
    });

    const spans = spanExporter.getFinishedSpans();
    expect(spans).toHaveLength(1);
    expect(spans[0].attributes).not.toHaveProperty("gfeature.outcome");
    expect(spans[0].name).toBe("feature_flag.evaluation");
    expect(spans[0].attributes).toMatchObject({
      "feature_flag.key": "panel-ai-workspace-cloud-web",
      "feature_flag.version": "R4",
    });
  });
});
