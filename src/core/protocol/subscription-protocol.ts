import { MAJIK_SUBSCRIPTION_LIMITS, MAJIK_SUBSCRIPTION_SCHEMA_VERSION } from "../constants/subscription.js";
import { assertSubscriptionId } from "../types/subscription-id.js";
import { cloneSubscriptionData, deserializeSubscriptionData } from "../utils/subscription-data.js";
import { assertExactRecordKeys } from "../utils/validation.js";

export function assertSubscriptionV1Envelope(value: unknown): asserts value is Record<string, unknown> {
  assertExactRecordKeys(value, "subscription JSON", [
    "baseSchemaVersion", "__type", "__object", "id", "slug", "name", "category",
    "type", "status", "timestamp", "last_update", "metadata", "settings", "schemaVersion",
  ]);
  const envelope = value as Record<string, unknown>;
  if (envelope.schemaVersion !== MAJIK_SUBSCRIPTION_SCHEMA_VERSION || envelope.baseSchemaVersion !== 1 ||
    envelope.__type !== "MajikSubscription" || envelope.__object !== "json") {
    throw new TypeError("Unsupported or malformed MajikSubscription JSON envelope.");
  }
  const metadataValue = envelope.metadata;
  const settingsValue = envelope.settings;
  assertExactRecordKeys(metadataValue, "subscription JSON.metadata", [
    "category", "type", "description", "attributes", "billing", "entitlements", "costing", "planning",
  ], ["sku", "photos", "pricing"]);
  assertExactRecordKeys(settingsValue, "subscription JSON.settings", ["status", "visibility"], ["system"]);
  const metadata = metadataValue as Record<string, unknown>;
  const settings = settingsValue as Record<string, unknown>;
  if (envelope.category !== metadata.category || envelope.type !== metadata.type || envelope.status !== settings.status) {
    throw new TypeError("Subscription JSON base projections must match metadata and settings.");
  }
}

/** Decode, rehydrate and validate a JSON string or typed V1 data projection. */
export function decodeSubscriptionEnvelope(input: unknown): Record<string, unknown> {
  if (typeof input === "string" && input.length > MAJIK_SUBSCRIPTION_LIMITS.maxJSONLength) {
    throw new RangeError("Subscription JSON exceeds the maximum supported length.");
  }
  const raw = typeof input === "string" ? JSON.parse(input) as unknown : cloneSubscriptionData(input, "subscription JSON");
  const value = deserializeSubscriptionData(raw);
  assertSubscriptionV1Envelope(value);
  assertSubscriptionId(value.id);
  return value;
}
