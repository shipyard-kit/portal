import { describe, expect, it } from "vitest";
import {
  resolveOtelMetricsEndpoint,
  resolveOtelTracesEndpoint,
  resolveTracingProvider,
} from "@/server/observability";

describe("observability tracing provider selection", () => {
  it("prefers OTel when both OTLP endpoint and DD_AGENT_HOST are configured", () => {
    expect(
      resolveTracingProvider({
        NODE_ENV: "production",
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://otel:4317",
        DD_AGENT_HOST: "datakit-service.observability-sit.svc",
      }),
    ).toBe("otel");
  });

  it("keeps telemetry off when only a vendor agent is configured", () => {
    expect(
      resolveTracingProvider({
        NODE_ENV: "production",
        DD_AGENT_HOST: "datakit-service.observability-sit.svc",
      }),
    ).toBe("none");

    expect(
      resolveTracingProvider({
        NODE_ENV: "production",
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://otel:4317",
        OTEL_SDK_DISABLED: "true",
        DD_AGENT_HOST: "datakit-service.observability-sit.svc",
      }),
    ).toBe("none");
  });

  it("honors explicit TRACING_PROVIDER override and defaults to none when unconfigured", () => {
    expect(
      resolveTracingProvider({
        NODE_ENV: "production",
        TRACING_PROVIDER: "ddtrace",
        OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: "http://otel:4317",
        DD_AGENT_HOST: "datakit-service.observability-sit.svc",
      }),
    ).toBe("none");

    expect(
      resolveTracingProvider({
        NODE_ENV: "production",
        TRACING_PROVIDER: "none",
        DD_AGENT_HOST: "datakit-service.observability-sit.svc",
      }),
    ).toBe("none");

    expect(resolveTracingProvider({ NODE_ENV: "production" })).toBe("none");
  });

  it("resolves OTLP metrics & traces endpoints from explicit or base endpoint and respects OTEL_SDK_DISABLED", () => {
    expect(
      resolveOtelMetricsEndpoint({
        OTEL_EXPORTER_OTLP_METRICS_ENDPOINT:
          "http://observability-gfeature-collector.observability-prod.svc:4318/v1/metrics",
      }),
    ).toBe(
      "http://observability-gfeature-collector.observability-prod.svc:4318/v1/metrics",
    );

    expect(
      resolveOtelMetricsEndpoint({
        OTEL_EXPORTER_OTLP_ENDPOINT:
          "http://observability-otel-collector.observability-prod.svc:4318/",
      }),
    ).toBe(
      "http://observability-otel-collector.observability-prod.svc:4318/v1/metrics",
    );

    expect(
      resolveOtelMetricsEndpoint({
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel:4317",
        OTEL_EXPORTER_OTLP_PROTOCOL: "grpc",
      }),
    ).toBe("http://otel:4317");

    expect(
      resolveOtelMetricsEndpoint({
        OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: "http://otel:4318/v1/metrics",
        OTEL_SDK_DISABLED: "true",
      }),
    ).toBeUndefined();

    expect(
      resolveOtelTracesEndpoint({
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel:4318",
      }),
    ).toBe("http://otel:4318/v1/traces");

    expect(
      resolveTracingProvider({
        NODE_ENV: "production",
        OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: "http://otel:4318/v1/metrics",
      }),
    ).toBe("otel");
  });
});
