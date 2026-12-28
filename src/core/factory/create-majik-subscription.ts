import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import type {
  CreateMajikSubscriptionInput,
  MajikSubscriptionInit,
  SubscriptionBillingTerms,
  SubscriptionMetadata,
  SubscriptionSettings,
} from "../contracts/subscription-domain.js";
import type { SubscriptionAttributes } from "../types/subscription-attributes.js";
import {
  SubscriptionStatus,
  SubscriptionType,
  SubscriptionVisibility,
} from "../constants/subscription.js";
import { assertSubscriptionId } from "../types/subscription-id.js";
import {
  cloneSubscriptionData,
  readSubscriptionOwnDataProperties
} from "../utils/subscription-data.js";
import { normalizeSubscriptionPricing } from "../pricing/subscription-pricing.js";
import { normalizeSubscriptionEntitlements } from "../entitlements/subscription-entitlements.js";
import { normalizeSubscriptionCosting } from "../costing/subscription-costing.js";
import { normalizeSubscriptionPlanning } from "../planning/subscription-planning.js";
import { MajikSubscription } from "../majik-subscription.js";
/**
 * Create a reusable subscription catalogue plan with safe defaults.
 *
 * The caller supplies a stable ID, name and category. Omitted billing,
 * entitlements, costing and planning fields receive documented defaults.
 * Pricing is optional until the plan is ready to be quoted.
 *
 * @typeParam TType Plan classification string; defaults to a built-in type.
 * @typeParam TId Literal or branded caller-supplied plan ID.
 * @typeParam TAttributes Application-defined JSON-compatible attributes.
 * @typeParam TCapability Runtime-only MajikSKU capability type.
 * @param value Plan identity and optional commercial, catalogue and runtime settings.
 * @returns A validated MajikSubscription instance.
 * @throws {TypeError} When required fields or supplied plan data are invalid.
 * @throws {RangeError} When a plan-specific collection or input limit is exceeded.
 */
export function createMajikSubscription<
  const TType extends string =
    (typeof SubscriptionType)[keyof typeof SubscriptionType],
  const TId extends string = string,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability,
>(
  value: CreateMajikSubscriptionInput<TType, TId, TAttributes, TCapability>,
): MajikSubscription<TType, TId, TAttributes, TCapability> {
  const snapshot = readSubscriptionOwnDataProperties(
    value,
    "subscription factory input",
    [
      "id", "name", "category", "type", "description", "sku", "photos",
      "attributes", "billing", "pricing", "entitlements", "costing", "planning",
      "status", "visibility", "system", "slug", "timestamp", "last_update",
      "capabilities"
    ],
    ["id", "name", "category"]
  );
  const capabilities = snapshot.capabilities;
  delete snapshot.capabilities;
  const input = cloneSubscriptionData(snapshot, "subscription factory input") as unknown as
    CreateMajikSubscriptionInput<TType, TId, TAttributes, TCapability>;
  const id = input.id;
  assertSubscriptionId(id);
  if (
    typeof input.name !== "string" ||
    !input.name.trim() ||
    typeof input.category !== "string" ||
    !input.category.trim()
  )
    throw new TypeError("Subscription name and category are required.");
  const billingInput = input.billing === undefined
    ? undefined
    : readSubscriptionOwnDataProperties(
        input.billing,
        "subscription factory input.billing",
        ["interval", "trialDays", "cancellationNoticeDays", "proration", "autoRenewByDefault"],
      ) as unknown as NonNullable<typeof input.billing>;
  const cadence = billingInput?.interval ??
    input.pricing?.interval ?? { unit: "month" as const, count: 1 };
  const billing: SubscriptionBillingTerms = {
    interval: cadence,
    ...(billingInput?.trialDays === undefined
      ? {}
      : { trialDays: billingInput.trialDays }),
    ...(billingInput?.cancellationNoticeDays === undefined
      ? {}
      : { cancellationNoticeDays: billingInput.cancellationNoticeDays }),
    proration: billingInput?.proration ?? "none",
    autoRenewByDefault: billingInput?.autoRenewByDefault ?? true,
  };
  const pricing =
    input.pricing === undefined
      ? undefined
      : normalizeSubscriptionPricing(input.pricing);
  if (
    pricing &&
    (pricing.interval.unit !== cadence.unit ||
      pricing.interval.count !== cadence.count)
  )
    throw new TypeError("pricing.interval must match billing.interval.");
  const metadata: SubscriptionMetadata<TType, TAttributes> = {
    category: input.category,
    type: (input.type ?? SubscriptionType.SAAS) as TType,
    description: { text: input.description ?? input.name },
    ...(input.sku === undefined ? {} : { sku: input.sku }),
    ...(input.photos === undefined ? {} : { photos: input.photos }),
    attributes: input.attributes ?? ({} as TAttributes),
    billing,
    ...(pricing === undefined ? {} : { pricing }),
    entitlements:
      input.entitlements === undefined
        ? { features: [] }
        : normalizeSubscriptionEntitlements(input.entitlements),
    costing:
      input.costing === undefined
        ? { currency: pricing?.currency ?? "PHP", components: [] }
        : normalizeSubscriptionCosting(input.costing),
    planning:
      input.planning === undefined
        ? { forecasts: [] }
        : normalizeSubscriptionPlanning(input.planning),
  };
  const settings: SubscriptionSettings = {
    status: input.status ?? SubscriptionStatus.DRAFT,
    visibility: input.visibility ?? SubscriptionVisibility.PRIVATE,
    ...(input.system === undefined ? {} : { system: input.system }),
  };
  const init: MajikSubscriptionInit<TType, TId, TAttributes, TCapability> = {
    id,
    name: input.name,
    metadata,
    settings,
    ...(input.slug === undefined ? {} : { slug: input.slug }),
    ...(input.timestamp === undefined ? {} : { timestamp: input.timestamp }),
    ...(input.last_update === undefined
      ? {}
      : { last_update: input.last_update }),
    ...(capabilities === undefined
      ? {}
      : { capabilities: capabilities as readonly TCapability[] }),
  };
  return new MajikSubscription<TType, TId, TAttributes, TCapability>(init);
}
/**
 * Alias for `createMajikSubscription`.
 *
 * @see createMajikSubscription
 */
export const createSubscription = createMajikSubscription;
