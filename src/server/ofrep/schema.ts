import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

import type {
  BackendId,
  FlagExposure,
  FlagRuleSet,
  FlagSchemaEntry,
  FlagValue,
  FlagValueType,
  OfrepRulesFile,
  OfrepSchemaBundle,
  OfrepSchemaFile,
  RuleCondition,
  TargetingRule,
} from "./types";

const VALID_BACKENDS = new Set<BackendId>(["selfhosted", "cloudflare", "guance"]);
const VALID_TYPES = new Set<FlagValueType>(["boolean", "string", "number", "object"]);
const VALID_EXPOSURES = new Set<FlagExposure>(["public", "internal"]);
const ISO_8601_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

const DEFAULT_SCHEMA_DIR = path.join(
  process.cwd(),
  "src",
  "config",
  "feature-flags",
);

const bundleCache = new Map<string, OfrepSchemaBundle>();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function matchesFlagType(value: unknown, type: FlagValueType): value is FlagValue {
  switch (type) {
    case "boolean":
      return typeof value === "boolean";
    case "string":
      return typeof value === "string";
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "object":
      return isPlainObject(value);
  }
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_8601_RE.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function assertBackendId(value: unknown, label: string): BackendId {
  if (typeof value !== "string" || !VALID_BACKENDS.has(value as BackendId)) {
    throw new Error(`Invalid backend in ${label}: ${String(value)}`);
  }
  return value as BackendId;
}

function validateFlagEntry(raw: unknown, seenKeys: Set<string>): FlagSchemaEntry {
  if (!isPlainObject(raw)) {
    throw new Error("Flag entry must be an object");
  }
  const key = typeof raw.key === "string" ? raw.key.trim() : "";
  if (!key) {
    throw new Error("Flag entry missing non-empty key");
  }
  if (seenKeys.has(key)) {
    throw new Error(`Duplicate flag key: ${key}`);
  }
  seenKeys.add(key);

  if (typeof raw.type !== "string" || !VALID_TYPES.has(raw.type as FlagValueType)) {
    throw new Error(`Flag ${key} has invalid type: ${String(raw.type)}`);
  }
  const type = raw.type as FlagValueType;

  if (
    typeof raw.exposure !== "string" ||
    !VALID_EXPOSURES.has(raw.exposure as FlagExposure)
  ) {
    throw new Error(`Flag ${key} has invalid exposure: ${String(raw.exposure)}`);
  }
  const exposure = raw.exposure as FlagExposure;

  const owner = typeof raw.owner === "string" ? raw.owner.trim() : "";
  if (!owner) {
    throw new Error(`Flag ${key} missing required owner`);
  }

  if (!isValidIsoTimestamp(raw.expiresAt)) {
    throw new Error(`Flag ${key} has invalid ISO-8601 expiresAt: ${String(raw.expiresAt)}`);
  }

  if (!matchesFlagType(raw.defaultValue, type)) {
    throw new Error(`Flag ${key} defaultValue does not match declared type ${type}`);
  }

  if (!isPlainObject(raw.variants) || Object.keys(raw.variants).length === 0) {
    throw new Error(`Flag ${key} must declare non-empty variants map`);
  }
  const variants: Record<string, FlagValue> = {};
  for (const [variantName, variantValue] of Object.entries(raw.variants)) {
    if (!variantName.trim()) {
      throw new Error(`Flag ${key} has empty variant name`);
    }
    if (!matchesFlagType(variantValue, type)) {
      throw new Error(
        `Flag ${key} variant ${variantName} does not match declared type ${type}`,
      );
    }
    variants[variantName] = variantValue;
  }

  return {
    key,
    type,
    defaultValue: raw.defaultValue,
    exposure,
    owner,
    expiresAt: raw.expiresAt,
    description: typeof raw.description === "string" ? raw.description : undefined,
    variants,
  };
}

function validateCondition(raw: unknown, flagKey: string, ruleName: string): RuleCondition {
  if (!isPlainObject(raw)) {
    throw new Error(`Rule ${flagKey}.${ruleName} condition must be an object`);
  }
  const attribute = typeof raw.attribute === "string" ? raw.attribute.trim() : "";
  if (!attribute) {
    throw new Error(`Rule ${flagKey}.${ruleName} condition missing attribute`);
  }
  const operator = raw.operator;
  if (operator === "eq") {
    const val = raw.value;
    if (
      typeof val !== "string" &&
      typeof val !== "number" &&
      typeof val !== "boolean"
    ) {
      throw new Error(`Rule ${flagKey}.${ruleName} eq condition requires primitive value`);
    }
    return { attribute, operator: "eq", value: val };
  }
  if (operator === "in") {
    if (
      !Array.isArray(raw.values) ||
      raw.values.length === 0 ||
      raw.values.some(
        (entry) =>
          typeof entry !== "string" &&
          typeof entry !== "number" &&
          typeof entry !== "boolean",
      )
    ) {
      throw new Error(`Rule ${flagKey}.${ruleName} in condition requires non-empty primitive values`);
    }
    return {
      attribute,
      operator: "in",
      values: raw.values as (string | number | boolean)[],
    };
  }
  throw new Error(`Rule ${flagKey}.${ruleName} has unsupported operator: ${String(operator)}`);
}

function validateRuleSet(
  flagKey: string,
  raw: unknown,
  flag: FlagSchemaEntry,
): FlagRuleSet {
  if (!isPlainObject(raw)) {
    throw new Error(`Rule set for ${flagKey} must be an object`);
  }
  if (typeof raw.enabled !== "boolean") {
    throw new Error(`Rule set for ${flagKey} missing boolean enabled`);
  }
  const defaultVariant =
    typeof raw.defaultVariant === "string" ? raw.defaultVariant.trim() : "";
  if (!defaultVariant || !Object.hasOwn(flag.variants, defaultVariant)) {
    throw new Error(`Rule set for ${flagKey} has unknown defaultVariant: ${defaultVariant}`);
  }
  if (!Array.isArray(raw.rules)) {
    throw new Error(`Rule set for ${flagKey} rules must be an array`);
  }
  const rules: TargetingRule[] = raw.rules.map((entry) => {
    if (!isPlainObject(entry)) {
      throw new Error(`Rule entry for ${flagKey} must be an object`);
    }
    const name = typeof entry.name === "string" ? entry.name.trim() : "";
    if (!name) {
      throw new Error(`Rule entry for ${flagKey} missing name`);
    }
    const variant = typeof entry.variant === "string" ? entry.variant.trim() : "";
    if (!variant || !Object.hasOwn(flag.variants, variant)) {
      throw new Error(`Rule ${flagKey}.${name} has unknown variant: ${variant}`);
    }
    const rolloutPercent = entry.rolloutPercent;
    if (
      typeof rolloutPercent !== "number" ||
      !Number.isFinite(rolloutPercent) ||
      rolloutPercent < 0 ||
      rolloutPercent > 100
    ) {
      throw new Error(
        `Rule ${flagKey}.${name} rolloutPercent must be in [0, 100]`,
      );
    }
    if (!Array.isArray(entry.conditions)) {
      throw new Error(`Rule ${flagKey}.${name} conditions must be an array`);
    }
    const conditions = entry.conditions.map((cond) =>
      validateCondition(cond, flagKey, name),
    );
    return { name, conditions, variant, rolloutPercent };
  });

  return {
    enabled: raw.enabled,
    defaultVariant,
    rules,
  };
}

export function parseAndValidateOfrepBundle(
  schemaYaml: string,
  rulesYaml: string,
): OfrepSchemaBundle {
  const rawSchema = yaml.load(schemaYaml);
  const rawRules = yaml.load(rulesYaml);

  if (!isPlainObject(rawSchema)) {
    throw new Error("flags.schema.yaml must parse to an object");
  }
  if (rawSchema.schemaVersion !== 1) {
    throw new Error(`Unsupported schemaVersion: ${String(rawSchema.schemaVersion)}`);
  }
  const schemaRevision =
    typeof rawSchema.revision === "string" ? rawSchema.revision.trim() : "";
  if (!schemaRevision) {
    throw new Error("flags.schema.yaml missing revision");
  }

  if (!isPlainObject(rawSchema.routing)) {
    throw new Error("flags.schema.yaml missing routing object");
  }
  const defaultBackend = assertBackendId(
    rawSchema.routing.defaultBackend,
    "routing.defaultBackend",
  );
  const upstreamTimeoutMs = rawSchema.routing.upstreamTimeoutMs;
  if (
    typeof upstreamTimeoutMs !== "number" ||
    !Number.isFinite(upstreamTimeoutMs) ||
    upstreamTimeoutMs <= 0
  ) {
    throw new Error("routing.upstreamTimeoutMs must be a positive finite number");
  }
  const prefixOverrides: Record<string, BackendId> = {};
  if (rawSchema.routing.prefixOverrides !== undefined) {
    if (!isPlainObject(rawSchema.routing.prefixOverrides)) {
      throw new Error("routing.prefixOverrides must be an object");
    }
    for (const [prefix, backend] of Object.entries(rawSchema.routing.prefixOverrides)) {
      if (!prefix.trim()) {
        throw new Error("routing.prefixOverrides contains empty prefix");
      }
      prefixOverrides[prefix] = assertBackendId(
        backend,
        `routing.prefixOverrides.${prefix}`,
      );
    }
  }

  if (
    !Array.isArray(rawSchema.clientContextAllowlist) ||
    rawSchema.clientContextAllowlist.some(
      (item) => typeof item !== "string" || !item.trim(),
    )
  ) {
    throw new Error("clientContextAllowlist must be an array of non-empty strings");
  }

  if (!Array.isArray(rawSchema.flags) || rawSchema.flags.length === 0) {
    throw new Error("flags.schema.yaml must declare at least one flag");
  }

  const seenKeys = new Set<string>();
  const flags = rawSchema.flags.map((entry) => validateFlagEntry(entry, seenKeys));
  const flagsByKey = new Map<string, FlagSchemaEntry>(
    flags.map((entry) => [entry.key, entry]),
  );

  if (!isPlainObject(rawRules)) {
    throw new Error("flags.rules.yaml must parse to an object");
  }
  if (rawRules.schemaVersion !== 1) {
    throw new Error(`Unsupported rules schemaVersion: ${String(rawRules.schemaVersion)}`);
  }
  const rulesRevision =
    typeof rawRules.revision === "string" ? rawRules.revision.trim() : "";
  if (!rulesRevision) {
    throw new Error("flags.rules.yaml missing revision");
  }
  if (rulesRevision !== schemaRevision) {
    throw new Error(
      `Rules revision (${rulesRevision}) does not match schema revision (${schemaRevision})`,
    );
  }
  if (!isPlainObject(rawRules.rules)) {
    throw new Error("flags.rules.yaml missing rules map");
  }

  const validatedRules: Record<string, FlagRuleSet> = {};
  for (const [flagKey, rawRuleSet] of Object.entries(rawRules.rules)) {
    const flag = flagsByKey.get(flagKey);
    if (!flag) {
      throw new Error(`flags.rules.yaml references unknown flag: ${flagKey}`);
    }
    validatedRules[flagKey] = validateRuleSet(flagKey, rawRuleSet, flag);
  }

  const schema: OfrepSchemaFile = {
    schemaVersion: 1,
    revision: schemaRevision,
    routing: {
      defaultBackend,
      upstreamTimeoutMs,
      prefixOverrides,
    },
    clientContextAllowlist: [...rawSchema.clientContextAllowlist],
    flags,
  };

  const rules: OfrepRulesFile = {
    schemaVersion: 1,
    revision: rulesRevision,
    rules: validatedRules,
  };

  return {
    schema,
    rules,
    flagsByKey,
    publicFlags: flags.filter((entry) => entry.exposure === "public"),
  };
}

export function loadOfrepSchemaBundle(
  schemaDir: string = process.env.OFREP_SCHEMA_DIR?.trim() || DEFAULT_SCHEMA_DIR,
): OfrepSchemaBundle {
  const cached = bundleCache.get(schemaDir);
  if (cached) {
    return cached;
  }
  const schemaYaml = fs.readFileSync(
    path.join(schemaDir, "flags.schema.yaml"),
    "utf8",
  );
  const rulesYaml = fs.readFileSync(
    path.join(schemaDir, "flags.rules.yaml"),
    "utf8",
  );
  const bundle = parseAndValidateOfrepBundle(schemaYaml, rulesYaml);
  bundleCache.set(schemaDir, bundle);
  return bundle;
}

export function findPublicFlag(
  bundle: OfrepSchemaBundle,
  key: string,
): FlagSchemaEntry | undefined {
  const entry = bundle.flagsByKey.get(key);
  if (!entry || entry.exposure !== "public") {
    return undefined;
  }
  return entry;
}

export function resetOfrepSchemaCacheForTesting(): void {
  bundleCache.clear();
}
