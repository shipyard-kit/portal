import { trace } from '@opentelemetry/api'
import { OTLPMetricExporter as OTLPGrpcMetricExporter } from '@opentelemetry/exporter-metrics-otlp-grpc'
import { OTLPMetricExporter as OTLPHttpMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto'
import { OTLPTraceExporter as OTLPGrpcTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc'
import { OTLPTraceExporter as OTLPHttpTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { metrics as sdkMetrics, NodeSDK } from '@opentelemetry/sdk-node'

;(globalThis as { __OTEL_TRACE_API__?: typeof trace }).__OTEL_TRACE_API__ = trace

export type TracingProvider = 'otel' | 'none'

let started = false
function firstNonEmpty(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim()
    if (trimmed) return trimmed
  }
  return 'unknown'
}

const DEFAULT_OTEL_METRICS_EXPORT_INTERVAL_MS = 15000

export function resolveOtelTracesEndpoint(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  if (env.OTEL_SDK_DISABLED?.trim().toLowerCase() === 'true') {
    return undefined
  }
  const explicit = env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim()
  if (explicit) {
    return explicit
  }
  const base = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim()
  if (!base) {
    return undefined
  }
  const useGrpc = env.OTEL_EXPORTER_OTLP_PROTOCOL?.trim().toLowerCase() === 'grpc'
  return useGrpc ? base : `${base.replace(/\/+$/, '')}/v1/traces`
}

export function resolveOtelMetricsEndpoint(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  if (env.OTEL_SDK_DISABLED?.trim().toLowerCase() === 'true') {
    return undefined
  }
  const explicit = env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT?.trim()
  if (explicit) {
    return explicit
  }
  const base = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim()
  if (!base) {
    return undefined
  }
  const useGrpc = env.OTEL_EXPORTER_OTLP_PROTOCOL?.trim().toLowerCase() === 'grpc'
  return useGrpc ? base : `${base.replace(/\/+$/, '')}/v1/metrics`
}

/**
 * Selects the active tracing backend with OTel-first mutual exclusion so HTTP
 * and Undici clients are never double-instrumented in the same Node process.
 */
export function resolveTracingProvider(env: NodeJS.ProcessEnv = process.env): TracingProvider {
  const explicit = env.TRACING_PROVIDER?.trim().toLowerCase()
  if (env.APM_COMPILED === 'false' || (explicit && explicit !== 'otel')) return 'none'
  return resolveOtelTracesEndpoint(env) || resolveOtelMetricsEndpoint(env) ? 'otel' : 'none'
}

export async function startTracing() {
  if (started) return

  const provider = resolveTracingProvider(process.env)
  if (provider === 'none') {
    console.warn('[tracing] Console tracing disabled: no active OTLP provider')
    return
  }

  const tracesEndpoint = resolveOtelTracesEndpoint(process.env)
  const metricsEndpoint = resolveOtelMetricsEndpoint(process.env)
  if (!tracesEndpoint && !metricsEndpoint) {
    console.warn('[otel] Console telemetry disabled: no OTLP traces or metrics endpoint configured')
    return
  }

  const serviceName = firstNonEmpty(process.env.OTEL_SERVICE_NAME, 'web-saas-console')
  const environment = firstNonEmpty(
    process.env.OTEL_ENVIRONMENT,
    process.env.RUNTIME_ENV,
    process.env.NEXT_PUBLIC_RUNTIME_ENVIRONMENT,
    process.env.ENVIRONMENT,
  )
  const instance = firstNonEmpty(
    process.env.OTEL_SERVICE_INSTANCE_ID,
    process.env.INSTANCE,
    process.env.HOSTNAME,
    serviceName,
  )
  const useGrpc = process.env.OTEL_EXPORTER_OTLP_PROTOCOL?.trim().toLowerCase() === 'grpc'

  const metricReader = metricsEndpoint
    ? new sdkMetrics.PeriodicExportingMetricReader({
        exporter: useGrpc
          ? new OTLPGrpcMetricExporter({ url: metricsEndpoint })
          : new OTLPHttpMetricExporter({ url: metricsEndpoint }),
        exportIntervalMillis: DEFAULT_OTEL_METRICS_EXPORT_INTERVAL_MS,
      })
    : undefined

  started = true
  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      'service.name': serviceName,
      'service.instance.id': instance,
      'deployment.environment.name': environment,
      'deployment.environment': environment,
      environment,
      instance,
    }),
    ...(tracesEndpoint
      ? {
          traceExporter: useGrpc
            ? new OTLPGrpcTraceExporter({ url: tracesEndpoint })
            : new OTLPHttpTraceExporter({ url: tracesEndpoint }),
        }
      : {}),
    ...(metricReader ? { metricReader } : {}),
    instrumentations: [
      new HttpInstrumentation(),
      new UndiciInstrumentation(),
    ],
  })

  console.info('[otel] Console telemetry SDK starting', {
    serviceName,
    instance,
    environment,
    protocol: useGrpc ? 'grpc' : 'http/protobuf',
    tracesEnabled: Boolean(tracesEndpoint),
    metricsEnabled: Boolean(metricsEndpoint),
    metricsIntervalMs: metricReader ? DEFAULT_OTEL_METRICS_EXPORT_INTERVAL_MS : 0,
    sampler: process.env.OTEL_TRACES_SAMPLER || 'default',
  })
  sdk.start()
}

export interface ConsoleTracingDebugStatus {
  service: string
  provider: TracingProvider
  enabled: boolean
  defaultEnabled: boolean
  agentAddr: string
  expiresAt?: string
  remainingSeconds: number
}

interface ConsoleTracingDebugState {
  enabled: boolean
  defaultEnabled: boolean
  provider: TracingProvider
  expiresAtMs: number | null
  timer: ReturnType<typeof setTimeout> | null
}

const DEFAULT_DEBUG_TTL_MS = 15 * 60 * 1000
const MAX_DEBUG_TTL_MS = 60 * 60 * 1000

function getDebugState(): ConsoleTracingDebugState {
  const g = globalThis as { __CONSOLE_TRACING_DEBUG__?: ConsoleTracingDebugState }
  if (!g.__CONSOLE_TRACING_DEBUG__) {
    const resolved = resolveTracingProvider(process.env)
    const defaultEnabled = resolved !== 'none'
    g.__CONSOLE_TRACING_DEBUG__ = {
      enabled: defaultEnabled,
      defaultEnabled,
      provider: resolved,
      expiresAtMs: null,
      timer: null,
    }
  }
  return g.__CONSOLE_TRACING_DEBUG__
}

export function parseTracingTTLMs(raw?: string | null): number {
  const trimmed = raw?.trim().toLowerCase()
  if (!trimmed) return DEFAULT_DEBUG_TTL_MS
  const match = trimmed.match(/^(\d+)(ms|s|m|h)$/)
  if (!match) {
    throw new Error('invalid_ttl_format')
  }
  const amount = Number.parseInt(match[1], 10)
  const unit = match[2]
  const multiplier =
    unit === 'ms' ? 1 : unit === 's' ? 1000 : unit === 'm' ? 60 * 1000 : 60 * 60 * 1000
  const total = amount * multiplier
  if (!Number.isFinite(total) || total <= 0) {
    return DEFAULT_DEBUG_TTL_MS
  }
  return Math.min(total, MAX_DEBUG_TTL_MS)
}

export function getConsoleTracingDebugStatus(): ConsoleTracingDebugStatus {
  const state = getDebugState()
  const now = Date.now()
  const hasActiveExpiry = state.expiresAtMs !== null && state.expiresAtMs > now
  return {
    service: firstNonEmpty(process.env.OTEL_SERVICE_NAME, 'web-saas-console'),
    provider: state.provider,
    enabled: state.enabled,
    defaultEnabled: state.defaultEnabled,
    agentAddr: state.provider === 'otel' ? 'OTLP' : '',
    ...(hasActiveExpiry && state.expiresAtMs !== null
      ? { expiresAt: new Date(state.expiresAtMs).toISOString() }
      : {}),
    remainingSeconds:
      hasActiveExpiry && state.expiresAtMs !== null
        ? Math.max(0, Math.floor((state.expiresAtMs - now) / 1000))
        : 0,
  }
}

export function setConsoleTracingDebugEnabled(
  enabled: boolean,
  ttlRaw?: string | null,
): ConsoleTracingDebugStatus {
  const state = getDebugState()
  if (state.timer) {
    clearTimeout(state.timer)
    state.timer = null
  }
  state.expiresAtMs = null

  if (!enabled || state.provider === 'none') {
    state.enabled = false
    return getConsoleTracingDebugStatus()
  }

  const ttlMs = parseTracingTTLMs(ttlRaw)
  state.enabled = true
  state.expiresAtMs = Date.now() + ttlMs
  state.timer = setTimeout(() => {
    state.enabled = state.defaultEnabled
    state.expiresAtMs = null
    state.timer = null
  }, ttlMs)
  if (typeof state.timer.unref === 'function') {
    state.timer.unref()
  }
  return getConsoleTracingDebugStatus()
}
