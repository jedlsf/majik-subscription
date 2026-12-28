/** Built-in subscription plan classifications. Custom string literals remain supported. */
export const SubscriptionType = Object.freeze({
  SAAS: "saas",
  DIGITAL: "digital",
  MEMBERSHIP: "membership",
  ACCESS: "access",
  RECURRING: "recurring",
  OTHER: "other",
} as const);
export type SubscriptionType =
  (typeof SubscriptionType)[keyof typeof SubscriptionType];
/** Lifecycle of a catalogue plan, separate from a customer's active agreement. */
export const SubscriptionStatus = Object.freeze({
  DRAFT: "draft",
  ACTIVE: "active",
  ARCHIVED: "archived",
  DISCONTINUED: "discontinued",
} as const);
export type SubscriptionStatus =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];
/** Catalogue visibility for a subscription plan. */
export const SubscriptionVisibility = Object.freeze({
  PRIVATE: "private",
  PUBLIC: "public",
  UNLISTED: "unlisted",
} as const);
export type SubscriptionVisibility =
  (typeof SubscriptionVisibility)[keyof typeof SubscriptionVisibility];
/** MajikSubscription wire-format version, independent of the npm package version. */
export const MAJIK_SUBSCRIPTION_SCHEMA_VERSION = 1 as const;
/** Bounded collection and field limits applied by the subscription domain. */
export const MAJIK_SUBSCRIPTION_LIMITS = Object.freeze({
  components: 250,
  addOns: 100,
  tiersPerComponent: 250,
  adjustments: 100,
  taxes: 100,
  entitlements: 500,
  forecasts: 512,
  costs: 250,
  capabilities: 100,
  idLength: 128,
  maxQuantity: 1_000_000_000,
  maxJSONLength: 2 * 1024 * 1024,
} as const);
