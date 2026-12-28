import { MajikSKUValidationResult } from "@thezelijah/majik-sku/majik-sku";
import type {
  SubscriptionMetadata,
  SubscriptionSettings,
} from "../contracts/subscription-domain.js";
import type { SubscriptionAttributes } from "../types/subscription-attributes.js";
import { normalizeSubscriptionPricing } from "../pricing/subscription-pricing.js";
import { normalizeSubscriptionEntitlements } from "../entitlements/subscription-entitlements.js";
import { normalizeSubscriptionCosting } from "../costing/subscription-costing.js";
import { normalizeSubscriptionPlanning } from "../planning/subscription-planning.js";
/** Validate subscription-owned metadata and settings without mutating the plan. */
export function validateSubscription<
  TType extends string,
  TAttributes extends SubscriptionAttributes,
>(
  metadata: SubscriptionMetadata<TType, TAttributes>,
  settings: SubscriptionSettings,
): MajikSKUValidationResult {
  const issues: { code: string; field: string; message: string }[] = [];
  const add = (field: string, error: unknown) =>
    issues.push({
      code: "majik-subscription." + field + ".invalid",
      field,
      message: error instanceof Error ? error.message : "is invalid.",
    });
  try {
    const cadence = metadata.billing.interval;
    if (
      !cadence ||
      !["day", "week", "month", "year"].includes(cadence.unit) ||
      !Number.isSafeInteger(cadence.count) ||
      cadence.count <= 0 ||
      cadence.count > 1200
    )
      throw new TypeError("Billing interval must be supported and positive.");
    if (
      metadata.billing.trialDays !== undefined &&
      (!Number.isSafeInteger(metadata.billing.trialDays) ||
        metadata.billing.trialDays < 0 ||
        metadata.billing.trialDays > 3650)
    )
      throw new TypeError("trialDays must be between 0 and 3650.");
    if (
      metadata.billing.cancellationNoticeDays !== undefined &&
      (!Number.isSafeInteger(metadata.billing.cancellationNoticeDays) ||
        metadata.billing.cancellationNoticeDays < 0 ||
        metadata.billing.cancellationNoticeDays > 3650)
    )
      throw new TypeError("cancellationNoticeDays must be between 0 and 3650.");
    if (
      !["none", "daily"].includes(metadata.billing.proration) ||
      typeof metadata.billing.autoRenewByDefault !== "boolean"
    )
      throw new TypeError("Billing settings are invalid.");
  } catch (e) {
    add("billing", e);
  }
  try {
    if (metadata.pricing) {
      const p = normalizeSubscriptionPricing(metadata.pricing);
      if (
        p.interval.unit !== metadata.billing.interval.unit ||
        p.interval.count !== metadata.billing.interval.count
      )
        throw new TypeError("pricing.interval must match billing.interval.");
      if (p.currency !== metadata.costing.currency)
        throw new TypeError("Pricing and costing currencies must match.");
    }
  } catch (e) {
    add("pricing", e);
  }
  try {
    normalizeSubscriptionEntitlements(metadata.entitlements);
  } catch (e) {
    add("entitlements", e);
  }
  try {
    normalizeSubscriptionCosting(metadata.costing);
  } catch (e) {
    add("costing", e);
  }
  try {
    normalizeSubscriptionPlanning(metadata.planning);
  } catch (e) {
    add("planning", e);
  }
  try {
    if (
      !settings ||
      !["draft", "active", "archived", "discontinued"].includes(
        settings.status,
      ) ||
      !["private", "public", "unlisted"].includes(settings.visibility)
    )
      throw new TypeError("Lifecycle status or visibility is unsupported.");
  } catch (e) {
    add("settings", e);
  }
  return new MajikSKUValidationResult(issues);
}
