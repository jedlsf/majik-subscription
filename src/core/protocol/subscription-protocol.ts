import { MAJIK_SUBSCRIPTION_SCHEMA_VERSION } from "../constants/subscription.js";
import { readSubscriptionOwnDataProperties } from "../utils/subscription-data.js";

const SUBSCRIPTION_V1_ROOT_KEYS = [
  "baseSchemaVersion",
  "__type",
  "__object",
  "id",
  "slug",
  "name",
  "category",
  "type",
  "status",
  "timestamp",
  "last_update",
  "metadata",
  "settings",
  "schemaVersion",
] as const;
const SUBSCRIPTION_V1_METADATA_KEYS = [
  "category",
  "type",
  "description",
  "attributes",
  "billing",
  "entitlements",
  "costing",
  "planning",
  "sku",
  "photos",
  "pricing",
] as const;
const SUBSCRIPTION_V1_SETTINGS_KEYS = [
  "status",
  "visibility",
  "system",
] as const;

/** Assert that a payload uses the complete, non-contradictory MajikSubscription V1 envelope. */
export function assertSubscriptionV1Envelope(
  value: unknown,
): asserts value is Record<string, unknown> {
  const root = readSubscriptionOwnDataProperties(
    value,
    "subscription JSON",
    SUBSCRIPTION_V1_ROOT_KEYS,
    SUBSCRIPTION_V1_ROOT_KEYS,
  );
  if (
    root.schemaVersion !== MAJIK_SUBSCRIPTION_SCHEMA_VERSION ||
    root.baseSchemaVersion !== 1 ||
    root.__type !== "MajikSubscription" ||
    root.__object !== "json"
  ) {
    throw new TypeError(
      "Unsupported or malformed MajikSubscription JSON envelope.",
    );
  }

  const metadata = readSubscriptionOwnDataProperties(
    root.metadata,
    "subscription JSON.metadata",
    SUBSCRIPTION_V1_METADATA_KEYS,
    [
      "category",
      "type",
      "description",
      "attributes",
      "billing",
      "entitlements",
      "costing",
      "planning",
    ],
  );

  readSubscriptionOwnDataProperties(
    metadata.description,
    "subscription JSON.metadata.description",
    ["text", "html", "seo"],
    ["text"],
  );

  readSubscriptionOwnDataProperties(
    metadata.billing,
    "subscription JSON.metadata.billing",
    ["interval", "trialDays", "cancellationNoticeDays", "proration", "autoRenewByDefault"],
    ["interval", "proration", "autoRenewByDefault"],
  );

  const settings = readSubscriptionOwnDataProperties(
    root.settings,
    "subscription JSON.settings",
    SUBSCRIPTION_V1_SETTINGS_KEYS,
    ["status", "visibility"],
  );

  if (settings.system !== undefined) {
    readSubscriptionOwnDataProperties(
      settings.system,
      "subscription JSON.settings.system",
      ["isRestricted", "restrictedUntil"],
      ["isRestricted"],
    );
  }

  if (
    root.category !== metadata.category ||
    root.type !== metadata.type ||
    root.status !== settings.status
  ) {
    throw new TypeError(
      "Subscription JSON base projections must match metadata and settings.",
    );
  }
}

/** Return true when an object has the complete supported V1 envelope shape. */
export function isSubscriptionV1Envelope(
  value: unknown,
): value is Record<string, unknown> {
  try {
    assertSubscriptionV1Envelope(value);
    return true;
  } catch {
    return false;
  }
}
