import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import type {
  MajikSKUBaseMetadata,
  MajikSKUInit,
  MajikSKUSettings,
  MajikSKUUpdate,
  MajikSKUSystemSettings,
} from "@thezelijah/majik-sku/majik-sku";
import type {
  SubscriptionPricing,
  SubscriptionBillingInterval,
} from "./subscription-pricing.js";
import type { SubscriptionEntitlements } from "./subscription-entitlements.js";
import type { SubscriptionCosting } from "./subscription-costing.js";
import type { SubscriptionPlanning } from "./subscription-planning.js";
import type { SubscriptionAttributes } from "../types/subscription-attributes.js";
import type { SubscriptionId } from "../types/subscription-id.js";
import type {
  SubscriptionStatus,
  SubscriptionType,
  SubscriptionVisibility,
} from "../constants/subscription.js";
/** Billing defaults and cadence for a reusable subscription catalogue plan. */
export interface SubscriptionBillingTerms {
  readonly interval: SubscriptionBillingInterval;
  readonly trialDays?: number;
  readonly cancellationNoticeDays?: number;
  readonly proration: "none" | "daily";
  readonly autoRenewByDefault: boolean;
}
/** Subscription-owned data layered on the shared MajikSKU metadata envelope. */
export interface SubscriptionMetadata<
  TType extends string = SubscriptionType,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
> extends MajikSKUBaseMetadata<TType> {
  readonly attributes: TAttributes;
  readonly billing: SubscriptionBillingTerms;
  readonly pricing?: SubscriptionPricing;
  readonly entitlements: SubscriptionEntitlements;
  readonly costing: SubscriptionCosting;
  readonly planning: SubscriptionPlanning;
}
/** Subscription lifecycle and catalogue visibility settings. */
export type SubscriptionSettings = MajikSKUSettings<
  SubscriptionStatus,
  SubscriptionVisibility
>;
/** Complete input contract used by the MajikSubscription constructor. */
export interface MajikSubscriptionInit<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability,
> extends MajikSKUInit<
  SubscriptionMetadata<TType, TAttributes>,
  SubscriptionSettings,
  TId
> {
  /** Runtime-only extension capabilities; never included in subscription JSON. */
  readonly capabilities?: readonly TCapability[];
}
/** Partial update contract preserving the shared MajikSKU update convention. */
export interface MajikSubscriptionUpdate<
  TType extends string = SubscriptionType,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
> extends MajikSKUUpdate<
  SubscriptionMetadata<TType, TAttributes>,
  SubscriptionSettings
> {}
/** Convenient factory input with safe catalogue defaults. */
export interface CreateMajikSubscriptionInput<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
  TCapability extends MajikSKUCapability = MajikSKUCapability,
> {
  readonly id: TId;
  readonly name: string;
  readonly category: string;
  readonly type?: TType;
  readonly description?: string;
  readonly sku?: string;
  readonly photos?: readonly string[];
  readonly attributes?: TAttributes;
  readonly billing?: Partial<SubscriptionBillingTerms> & {
    readonly interval?: SubscriptionBillingInterval;
  };
  readonly pricing?: SubscriptionPricing;
  readonly entitlements?: SubscriptionEntitlements;
  readonly costing?: SubscriptionCosting;
  readonly planning?: SubscriptionPlanning;
  readonly status?: SubscriptionStatus;
  readonly visibility?: SubscriptionVisibility;
  readonly system?: MajikSKUSystemSettings;
  readonly slug?: string;
  readonly timestamp?: string;
  readonly last_update?: string;
  /** Runtime-only extension capabilities; excluded from the persisted plan definition. */
  readonly capabilities?: readonly TCapability[];
}
