import { MAJIK_SUBSCRIPTION_SCHEMA_VERSION } from "../constants/subscription.js";
import { assertSubscriptionRecord, assertSubscriptionKeys } from "../utils/subscription-validation.js";

const SUBSCRIPTION_V1_ROOT_KEYS = [
  "baseSchemaVersion", "__type", "__object", "id", "slug", "name",
  "category", "type", "status", "timestamp", "last_update", "metadata", "settings", "schemaVersion"
] as const;
const SUBSCRIPTION_V1_METADATA_KEYS = [
  "category", "type", "description", "attributes", "billing",
  "entitlements", "costing", "planning", "sku", "photos", "pricing"
] as const;
const SUBSCRIPTION_V1_SETTINGS_KEYS = ["status", "visibility", "system"] as const;

/** Assert that a payload uses the complete, non-contradictory MajikSubscription V1 envelope. */
export function assertSubscriptionV1Envelope(
  value: unknown
): asserts value is Record<string, unknown> {
  const root = assertSubscriptionRecord(value, "subscription JSON");
  assertSubscriptionKeys(root, SUBSCRIPTION_V1_ROOT_KEYS, "subscription JSON");
  for (const key of SUBSCRIPTION_V1_ROOT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(root, key)) {
      throw new TypeError("subscription JSON." + key + " is required.");
    }
  }
  if (root.schemaVersion !== MAJIK_SUBSCRIPTION_SCHEMA_VERSION ||
    root.baseSchemaVersion !== 1 ||
    root.__type !== "MajikSubscription" ||
    root.__object !== "json") {
    throw new TypeError("Unsupported or malformed MajikSubscription JSON envelope.");
  }

  const metadata = assertSubscriptionRecord(root.metadata, "subscription JSON.metadata");
  assertSubscriptionKeys(metadata, SUBSCRIPTION_V1_METADATA_KEYS, "subscription JSON.metadata");
  for (const key of ["category", "type", "description", "attributes", "billing", "entitlements", "costing", "planning"]) {
    if (!Object.prototype.hasOwnProperty.call(metadata, key)) {
      throw new TypeError("subscription JSON.metadata." + key + " is required.");
    }
  }

  const settings = assertSubscriptionRecord(root.settings, "subscription JSON.settings");
  assertSubscriptionKeys(settings, SUBSCRIPTION_V1_SETTINGS_KEYS, "subscription JSON.settings");
  for (const key of ["status", "visibility"]) {
    if (!Object.prototype.hasOwnProperty.call(settings, key)) {
      throw new TypeError("subscription JSON.settings." + key + " is required.");
    }
  }

  if (root.category !== metadata.category || root.type !== metadata.type || root.status !== settings.status) {
    throw new TypeError("Subscription JSON base projections must match metadata and settings.");
  }
}

/** Return true when an object has the complete supported V1 envelope shape. */
export function isSubscriptionV1Envelope(value: unknown): value is Record<string, unknown> {
  try {
    assertSubscriptionV1Envelope(value);
    return true;
  } catch {
    return false;
  }
}
