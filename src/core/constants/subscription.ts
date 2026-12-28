/** Built-in subscription plan classifications. Custom string literals remain supported. */
export const SubscriptionType = Object.freeze({
  /** Hosted software sold on a recurring plan. */
  SAAS: "saas",
  /** Downloadable or otherwise digitally delivered products. */
  DIGITAL: "digital",
  /** Membership access with recurring or term-based benefits. */
  MEMBERSHIP: "membership",
  /** Access rights to a service, facility or gated resource. */
  ACCESS: "access",
  /** A recurring offer without a more specific built-in classification. */
  RECURRING: "recurring",
  /** A plan that does not fit the other built-in classifications. */
  OTHER: "other",
} as const);
/** String-literal union of the built-in subscription plan classifications. */
export type SubscriptionType =
  (typeof SubscriptionType)[keyof typeof SubscriptionType];
/** Lifecycle of a catalogue plan, separate from a customer's active agreement. */
export const SubscriptionStatus = Object.freeze({
  /** Not yet published for general selection. */
  DRAFT: "draft",
  /** Available for the catalogue workflow. */
  ACTIVE: "active",
  /** Retained for reference but no longer presented as a current offer. */
  ARCHIVED: "archived",
  /** Retired and not intended for new sales. */
  DISCONTINUED: "discontinued",
} as const);
/** String-literal union of the supported catalogue plan lifecycle states. */
export type SubscriptionStatus =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];
/** Catalogue visibility for a subscription plan. */
export const SubscriptionVisibility = Object.freeze({
  /** Visible only to the owning application or authorized operators. */
  PRIVATE: "private",
  /** Discoverable in a public catalogue. */
  PUBLIC: "public",
  /** Accessible by a known reference but not listed for discovery. */
  UNLISTED: "unlisted",
} as const);
/** String-literal union of supported catalogue visibility settings. */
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
