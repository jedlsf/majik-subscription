import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import type { CreateMajikSubscriptionInput } from "../contracts/subscription-domain.js";
import type { MajikSubscriptionJSON } from "../contracts/subscription-serialization.js";
import type { SubscriptionAttributes } from "../types/subscription-attributes.js";
import type { SubscriptionId } from "../types/subscription-id.js";
import type { SubscriptionType } from "../constants/subscription.js";
import {
  MAJIK_SUBSCRIPTION_LIMITS,
  MAJIK_SUBSCRIPTION_SCHEMA_VERSION,
} from "../constants/subscription.js";
import { utf8ByteLength } from "@thezelijah/majik-sku";
import { createMajikSubscription } from "../factory/create-majik-subscription.js";
import { MajikSubscription } from "../majik-subscription.js";
import { assertSubscriptionV1Envelope } from "../protocol/subscription-protocol.js";
import {
  MAJIK_SUBSCRIPTION_DATA_LIMITS,
  cloneSubscriptionData,
  readSubscriptionOwnDataProperty,
  readSubscriptionOwnDataProperties,
  readBoundedSubscriptionArrayEntries,
  isSubscriptionPlainRecord,
} from "./subscription-data.js";

/** One caller-defined transformation from an older payload schema to a newer schema. */
export interface SubscriptionPayloadMigration {
  /** Schema version that this migration accepts. */
  readonly fromVersion: number;
  /** Higher schema version that the migration produces. */
  readonly toVersion: number;
  /** Return a detached payload with schemaVersion set to toVersion. */
  /** Transform a detached input and return a plain payload declaring toVersion. */
  readonly migrate: (payload: Readonly<Record<string, unknown>>) => unknown;
}

/** Non-throwing summary of whether a payload satisfies the supported subscription protocol. */
export interface SubscriptionPayloadInspection {
  /** Whether the payload passed the complete parse and domain validation. */
  readonly valid: boolean;
  /** Schema version found in the supplied payload, when readable. */
  readonly schemaVersion?: number;
  /** MajikSKU base schema version found in the payload, when readable. */
  readonly baseSchemaVersion?: number;
  /** Validated plan identifier, available only when parsing succeeds. */
  readonly id?: string;
  /** Validated display name, available only when parsing succeeds. */
  readonly name?: string;
  /** Validated catalogue category. */
  readonly category?: string;
  /** Validated plan classification. */
  readonly type?: string;
  /** Validated catalogue lifecycle state. */
  readonly status?: string;
  /** Whether the plan contains a pricing definition. */
  readonly hasPricing?: boolean;
  /** Number of base pricing components in the definition. */
  readonly pricingComponentCount?: number;
  /** Number of configured pricing add-ons. */
  readonly addOnCount?: number;
  /** Number of feature entitlements. */
  readonly featureCount?: number;
  /** Number of monthly subscriber forecast entries. */
  readonly forecastCount?: number;
  /** Validation or parsing issues; empty when valid is true. */
  readonly issues: readonly string[];
}

function parsePayloadInput(input: unknown): unknown {
  if (typeof input !== "string")
    return input;
  if (
    input.length > MAJIK_SUBSCRIPTION_LIMITS.maxJSONLength ||
    utf8ByteLength(input) > MAJIK_SUBSCRIPTION_LIMITS.maxJSONLength
  ) {
    throw new RangeError(
      "Subscription JSON exceeds the maximum supported length (UTF-8 byte limit).",
    );
  }
  try {
    return JSON.parse(input) as unknown;
  } catch {
    throw new SyntaxError("Subscription payload is not valid JSON.");
  }
}

/** Create a typed V1 JSON payload from the convenient factory input. */
export function buildSubscriptionPayload<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability,
>(
  input: CreateMajikSubscriptionInput<TType, TId, TAttributes, TCapability>,
): MajikSubscriptionJSON<TType, TId, TAttributes> {
  return createMajikSubscription<TType, TId, TAttributes, TCapability>(
    input,
  ).toJSON();
}

/**
 * Apply caller-supplied, deterministic schema migrations until V1 is reached.
 * MajikSubscription currently ships only V1; no legacy migration is guessed.
 */
export function migrateSubscriptionPayload(
  input: unknown,
  migrations: readonly SubscriptionPayloadMigration[] = [],
): Record<string, unknown> {
  const initial = parsePayloadInput(input);
  if (!isSubscriptionPlainRecord(initial)) {
    throw new TypeError("Subscription payload must be a plain object.");
  }
  let current: Record<string, unknown> = cloneSubscriptionData(initial, "subscription payload");

  const versionValue = readSubscriptionOwnDataProperty(
    current,
    "schemaVersion",
    "subscription payload.schemaVersion",
  );
  if (
    !versionValue.present ||
    typeof versionValue.value !== "number" ||
    !Number.isSafeInteger(versionValue.value) ||
    versionValue.value < 0
  ) {
    throw new TypeError(
      "Subscription payload.schemaVersion must be a safe integer.",
    );
  }
  let version = versionValue.value;

  const entries = readBoundedSubscriptionArrayEntries(
    migrations,
    MAJIK_SUBSCRIPTION_DATA_LIMITS.migrations,
    "subscription migrations",
  );
  const byVersion = new Map<number, SubscriptionPayloadMigration>();
  let previousFromVersion = -1;
  for (let index = 0; index < entries.length; index += 1) {
    const data = readSubscriptionOwnDataProperties(
      entries[index],
      "subscription migrations[" + index + "]",
      ["fromVersion", "toVersion", "migrate"],
      ["fromVersion", "toVersion", "migrate"],
    );
    const fromVersion = data.fromVersion;
    const toVersion = data.toVersion;
    const migrate = data.migrate;
    if (
      typeof fromVersion !== "number" ||
      !Number.isSafeInteger(fromVersion) ||
      fromVersion < 0 ||
      typeof toVersion !== "number" ||
      !Number.isSafeInteger(toVersion) ||
      toVersion <= fromVersion ||
      typeof migrate !== "function"
    ) {
      throw new TypeError(
        "Each subscription migration requires valid increasing versions and a migrate function.",
      );
    }
    if (fromVersion <= previousFromVersion) {
      throw new TypeError(
        "Subscription migrations must be ordered by strictly increasing source version.",
      );
    }
    previousFromVersion = fromVersion;
    byVersion.set(fromVersion, {
      fromVersion,
      toVersion,
      migrate: migrate as SubscriptionPayloadMigration["migrate"],
    });
  }

  const visited = new Set<number>();
  while (version !== MAJIK_SUBSCRIPTION_SCHEMA_VERSION) {
    if (version > MAJIK_SUBSCRIPTION_SCHEMA_VERSION) {
      throw new RangeError(
        "Subscription payload schema V" +
          version +
          " is newer than this SDK supports.",
      );
    }
    if (visited.has(version))
      throw new TypeError(
        "Subscription migration chain contains a version cycle.",
      );
    visited.add(version);
    const migration = byVersion.get(version);
    if (migration === undefined) {
      throw new RangeError(
        "No subscription migration is registered from schema V" + version + ".",
      );
    }
    const migrated = migration.migrate(
      cloneSubscriptionData(current, "subscription migration input"),
    );
    if (!isSubscriptionPlainRecord(migrated)) {
      throw new TypeError(
        "Subscription migration from V" +
          version +
          " must return a plain payload object.",
      );
    }
    const migratedVersion = readSubscriptionOwnDataProperty(
      migrated,
      "schemaVersion",
      "subscription migration output.schemaVersion",
    );
    if (
      !migratedVersion.present ||
      migratedVersion.value !== migration.toVersion
    ) {
      throw new TypeError(
        "Subscription migration must set schemaVersion to V" +
          migration.toVersion +
          ".",
      );
    }
    current = cloneSubscriptionData(migrated, "subscription migration output");
    version = migration.toVersion;
  }

  assertSubscriptionV1Envelope(current);
  return current;
}

/** Parse and validate a V1 payload, optionally applying an explicit migration chain first. */
export function parseSubscriptionPayload<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
>(
  input: unknown,
  migrations: readonly SubscriptionPayloadMigration[] = [],
): MajikSubscription<TType, TId, TAttributes> {
  const migrationEntries = readBoundedSubscriptionArrayEntries(
    migrations,
    MAJIK_SUBSCRIPTION_DATA_LIMITS.migrations,
    "subscription migrations",
  );
  const migrated =
    migrationEntries.length > 0
      ? migrateSubscriptionPayload(
          input,
          migrationEntries as readonly SubscriptionPayloadMigration[],
        )
      : input;
  return MajikSubscription.parseFromJSON<TType, TId, TAttributes>(
    migrated as string | MajikSubscriptionJSON<TType, TId, TAttributes>,
  );
}

/** Serialize a validated plan or V1 payload to canonical JSON text. */
export function serializeSubscriptionPayload<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
>(
  input:
    | MajikSubscription<TType, TId, TAttributes>
    | MajikSubscriptionJSON<TType, TId, TAttributes>,
): string {
  const plan =
    input instanceof MajikSubscription
      ? input
      : MajikSubscription.parseFromJSON<TType, TId, TAttributes>(input);
  return JSON.stringify(plan.toJSON());
}

/** Return true only when the complete V1 payload parses into a valid subscription plan. */
export function isSubscriptionPayload(value: unknown): boolean {
  try {
    MajikSubscription.parseFromJSON(value as string | MajikSubscriptionJSON);
    return true;
  } catch {
    return false;
  }
}

/** Inspect protocol and high-level plan content without mutating the source payload. */
export function inspectSubscriptionPayload(
  input: unknown,
  migrations: readonly SubscriptionPayloadMigration[] = [],
): SubscriptionPayloadInspection {
  let schemaVersion: number | undefined;
  let baseSchemaVersion: number | undefined;
  try {
    const raw = parsePayloadInput(input);
    if (isSubscriptionPlainRecord(raw)) {
      const version = readSubscriptionOwnDataProperty(raw, "schemaVersion");
      const baseVersion = readSubscriptionOwnDataProperty(
        raw,
        "baseSchemaVersion",
      );
      if (typeof version.value === "number") schemaVersion = version.value;
      if (typeof baseVersion.value === "number")
        baseSchemaVersion = baseVersion.value;
    }
    const plan = parseSubscriptionPayload(raw, migrations);
    const pricing = plan.metadata.pricing;
    return Object.freeze({
      valid: true,
      schemaVersion: MAJIK_SUBSCRIPTION_SCHEMA_VERSION,
      baseSchemaVersion: baseSchemaVersion ?? 1,
      id: plan.id,
      name: plan.name,
      category: plan.category,
      type: plan.type,
      status: plan.status,
      hasPricing: pricing !== undefined,
      pricingComponentCount: pricing?.components.length ?? 0,
      addOnCount: pricing?.addOns?.length ?? 0,
      featureCount: plan.metadata.entitlements.features.length,
      forecastCount: plan.metadata.planning.forecasts.length,
      issues: Object.freeze([]),
    });
  } catch (error) {
    return Object.freeze({
      valid: false,
      ...(schemaVersion === undefined ? {} : { schemaVersion }),
      ...(baseSchemaVersion === undefined ? {} : { baseSchemaVersion }),
      issues: Object.freeze([
        error instanceof Error
          ? error.message
          : "Subscription payload is invalid.",
      ]),
    });
  }
}

/**
 * Upgrade a supported payload to the SDK's current canonical envelope.
 * Because V1 is the first supported wire version, earlier schemas require an explicit migration.
 */
export function upgradeSubscriptionPayload<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
>(
  input: unknown,
  migrations: readonly SubscriptionPayloadMigration[] = [],
): MajikSubscriptionJSON<TType, TId, TAttributes> {
  return parseSubscriptionPayload<TType, TId, TAttributes>(
    input,
    migrations,
  ).toJSON();
}
