import { createCloudflareFlagshipAdapterFromEnv } from "./adapters/cloudflare";
import { createGuanceAdapterFromEnv } from "./adapters/guance";
import { SelfHostedAdapter } from "./adapters/self-hosted";
import { recordOfrepFallback } from "./telemetry";
import type {
  BackendId,
  FlagBackendAdapter,
  FlagEvaluationResult,
  FlagSchemaEntry,
  OfrepSchemaBundle,
  TrustedEvaluationContext,
} from "./types";

const VALID_BACKENDS = new Set<BackendId>(["selfhosted", "cloudflare", "guance"]);

function parseBackendEnv(raw: string | undefined): BackendId | undefined {
  const normalized = raw?.trim().toLowerCase();
  if (!normalized) return undefined;
  return VALID_BACKENDS.has(normalized as BackendId)
    ? (normalized as BackendId)
    : undefined;
}

export interface OfrepRouterOptions {
  readonly bundle: OfrepSchemaBundle;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly adapters?: Partial<Record<BackendId, FlagBackendAdapter>>;
}

export interface RoutedEvaluationOutcome {
  readonly result: FlagEvaluationResult;
  readonly provider: BackendId;
  readonly degraded: boolean;
  readonly errorType?: string;
}

export interface RoutedBulkEvaluationOutcome {
  readonly flags: readonly FlagEvaluationResult[];
  readonly degraded: boolean;
  readonly providersByKey: ReadonlyMap<string, BackendId>;
  readonly errorTypesByKey: ReadonlyMap<string, string>;
}

function isAbortOrTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "AbortError" || error.name === "TimeoutError";
}

async function runWithTimeout<T>(
  timeoutMs: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("ofrep_upstream_timeout");
      err.name = "TimeoutError";
      controller.abort(err);
      reject(err);
    }, timeoutMs);
  });

  try {
    return await Promise.race([operation(controller.signal), timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export class OfrepStaticRouter {
  private readonly bundle: OfrepSchemaBundle;
  private readonly env: Readonly<Record<string, string | undefined>>;
  private readonly adapters: Record<BackendId, FlagBackendAdapter>;
  private readonly explicitBackend?: BackendId;
  private readonly usePrefixOverrides: boolean;
  private readonly timeoutMs: number;

  constructor(options: OfrepRouterOptions) {
    this.bundle = options.bundle;
    this.env = options.env ?? process.env;
    this.explicitBackend = parseBackendEnv(this.env.FLAG_BACKEND);
    const optInPrefixes =
      this.env.OFREP_USE_PREFIX_OVERRIDES?.trim().toLowerCase() === "true";
    // Prefix overrides apply only when FLAG_BACKEND is unset or explicitly opted in.
    this.usePrefixOverrides = !this.explicitBackend || optInPrefixes;

    const envTimeout = Number(this.env.FLAG_UPSTREAM_TIMEOUT_MS);
    this.timeoutMs =
      Number.isFinite(envTimeout) && envTimeout > 0
        ? envTimeout
        : this.bundle.schema.routing.upstreamTimeoutMs;

    this.adapters = {
      selfhosted:
        options.adapters?.selfhosted ??
        new SelfHostedAdapter({
          bundle: this.bundle,
          flagdOfrepUrl: this.env.FLAGD_OFREP_URL,
        }),
      guance:
        options.adapters?.guance ?? createGuanceAdapterFromEnv(this.env),
      cloudflare:
        options.adapters?.cloudflare ??
        createCloudflareFlagshipAdapterFromEnv(this.env),
    };
  }

  resolveBackendForKey(key: string): BackendId {
    if (this.usePrefixOverrides) {
      const entries = Object.entries(
        this.bundle.schema.routing.prefixOverrides,
      ).sort((a, b) => b[0].length - a[0].length);
      for (const [prefix, backend] of entries) {
        if (key.startsWith(prefix)) {
          return backend;
        }
      }
    }
    return this.explicitBackend ?? this.bundle.schema.routing.defaultBackend;
  }

  private buildFallbackResult(flag: FlagSchemaEntry): FlagEvaluationResult {
    return {
      key: flag.key,
      value: flag.defaultValue,
      reason: "ERROR",
      errorCode: "GENERAL",
      metadata: { flagSetRevision: this.bundle.schema.revision },
    };
  }

  async evaluateFlag(
    flag: FlagSchemaEntry,
    trustedContext: TrustedEvaluationContext,
  ): Promise<RoutedEvaluationOutcome> {
    const backendId = this.resolveBackendForKey(flag.key);
    const adapter = this.adapters[backendId];

    try {
      const result = await runWithTimeout(this.timeoutMs, (signal) =>
        adapter.evaluateFlag(flag.key, flag.defaultValue, trustedContext, signal),
      );
      return {
        result,
        provider: backendId,
        degraded: result.reason === "ERROR" && result.errorCode === "GENERAL",
        ...(result.reason === "ERROR" || result.errorCode
          ? { errorType: result.errorCode ?? "ERROR" }
          : {}),
      };
    } catch (error) {
      const fallbackReason = isAbortOrTimeoutError(error)
        ? "UPSTREAM_TIMEOUT"
        : "UPSTREAM_ERROR";
      recordOfrepFallback(backendId, fallbackReason);
      return {
        result: this.buildFallbackResult(flag),
        provider: backendId,
        degraded: true,
        errorType: fallbackReason,
      };
    }
  }

  async evaluateAllPublicFlags(
    trustedContext: TrustedEvaluationContext,
  ): Promise<RoutedBulkEvaluationOutcome> {
    const publicFlags = this.bundle.publicFlags;
    const groups = new Map<BackendId, FlagSchemaEntry[]>();
    const providersByKey = new Map<string, BackendId>();

    for (const flag of publicFlags) {
      const backendId = this.resolveBackendForKey(flag.key);
      providersByKey.set(flag.key, backendId);
      const list = groups.get(backendId);
      if (list) {
        list.push(flag);
      } else {
        groups.set(backendId, [flag]);
      }
    }

    const resultsByKey = new Map<string, FlagEvaluationResult>();
    const errorTypesByKey = new Map<string, string>();
    let degraded = false;

    await Promise.all(
      [...groups.entries()].map(async ([backendId, flags]) => {
        const adapter = this.adapters[backendId];
        const schemas = flags.map((entry) => ({
          key: entry.key,
          type: entry.type,
          defaultValue: entry.defaultValue,
        }));

        try {
          const bulk = await runWithTimeout(this.timeoutMs, (signal) =>
            adapter.evaluateAllPublicFlags(schemas, trustedContext, signal),
          );
          const returned = new Map(bulk.flags.map((item) => [item.key, item]));
          for (const flag of flags) {
            const hit = returned.get(flag.key);
            const resolved = hit ?? {
              key: flag.key,
              value: flag.defaultValue,
              reason: "DEFAULT" as const,
              metadata: { flagSetRevision: this.bundle.schema.revision },
            };
            resultsByKey.set(flag.key, resolved);
            if (resolved.reason === "ERROR" || resolved.errorCode) {
              errorTypesByKey.set(flag.key, resolved.errorCode ?? "ERROR");
            }
          }
        } catch (error) {
          degraded = true;
          const fallbackReason = isAbortOrTimeoutError(error)
            ? "UPSTREAM_TIMEOUT"
            : "UPSTREAM_ERROR";
          recordOfrepFallback(backendId, fallbackReason);
          for (const flag of flags) {
            resultsByKey.set(flag.key, this.buildFallbackResult(flag));
            errorTypesByKey.set(flag.key, fallbackReason);
          }
        }
      }),
    );

    const ordered = publicFlags.map(
      (flag) => resultsByKey.get(flag.key) ?? this.buildFallbackResult(flag),
    );
    return {
      flags: ordered,
      degraded,
      providersByKey,
      errorTypesByKey,
    };
  }
}

export function createOfrepRouter(options: OfrepRouterOptions): OfrepStaticRouter {
  return new OfrepStaticRouter(options);
}
