import type { MajikMoney } from "@thezelijah/majik-money";
import type { SubscriptionAttributeValue } from "../types/subscription-attributes.js";
/** Calendar interval used by recurring subscription pricing. */
export interface SubscriptionBillingInterval {
  /** Unit used to measure the recurring interval. */
  readonly unit: "day" | "week" | "month" | "year";
  /** Positive number of units in the interval. */
  readonly count: number;
}
/** Whether a component is included in each recurring cycle or charged once. */
export type SubscriptionChargeType = "recurring" | "one-time";
/** Common stable identity and display fields for a price component. */
export interface SubscriptionPriceComponentBase {
  readonly id: string;
  readonly name: string;
  readonly charge?: "recurring" | "one-time";
}
/** Fixed flat amount, such as the base platform subscription fee. */
export interface SubscriptionFixedPriceComponent extends SubscriptionPriceComponentBase {
  readonly kind: "fixed";
  readonly amount: MajikMoney;
}
/** Price multiplied by seats, users, accounts, workspaces or other units. */
export interface SubscriptionUnitPriceComponent extends SubscriptionPriceComponentBase {
  readonly kind: "unit";
  readonly unit: string;
  readonly unitPrice: MajikMoney;
}
/** Metered usage price with an optional billing increment and rounding policy. */
export interface SubscriptionUsagePriceComponent extends SubscriptionPriceComponentBase {
  readonly kind: "usage";
  readonly meterId: string;
  readonly unit: string;
  readonly unitPrice: MajikMoney;
  readonly billingIncrement?: number;
  readonly rounding?: "ceil" | "floor" | "nearest";
}
/** One tier in a volume or graduated price schedule; null is unbounded. */
export interface SubscriptionPriceTier {
  readonly upToQuantity: number | null;
  readonly unitPrice: MajikMoney;
}
/** Quantity pricing using either one selected volume rate or graduated marginal bands. */
export interface SubscriptionTieredPriceComponent extends SubscriptionPriceComponentBase {
  readonly kind: "tiered";
  readonly mode: "volume" | "graduated";
  readonly unit: string;
  readonly tiers: readonly SubscriptionPriceTier[];
}
/** Serializable custom price rule descriptor. Runtime code is supplied separately at quote time. */
export interface SubscriptionExtensionPriceComponent extends SubscriptionPriceComponentBase {
  readonly kind: "extension";
  readonly extensionKey: string;
  readonly configuration: Readonly<Record<string, SubscriptionAttributeValue>>;
}
/** Supported built-in and extension pricing component variants. */
export type SubscriptionPriceComponent =
  | SubscriptionFixedPriceComponent
  | SubscriptionUnitPriceComponent
  | SubscriptionUsagePriceComponent
  | SubscriptionTieredPriceComponent
  | SubscriptionExtensionPriceComponent;
/** Optional or required commercial add-on containing one or more charge components. */
export interface SubscriptionAddOn {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly required?: boolean;
  readonly defaultQuantity?: number;
  readonly maximumQuantity?: number;
  readonly components: readonly SubscriptionPriceComponent[];
}
/** Fixed or percentage discount/surcharge applied to a selected quote charge class. */
export interface SubscriptionPriceAdjustment {
  readonly id: string;
  readonly name: string;
  readonly kind: "fixed" | "percentage";
  readonly direction: "discount" | "surcharge";
  readonly amount?: MajikMoney;
  readonly rate?: number;
  /** Defaults to all for compatibility. */ readonly scope?:
    | "recurring"
    | "one-time"
    | "all";
}
/** Complete pricing definition in one currency and one billing interval. */
export interface SubscriptionPricing {
  readonly currency: string;
  readonly interval: SubscriptionBillingInterval;
  readonly components: readonly SubscriptionPriceComponent[];
  readonly addOns?: readonly SubscriptionAddOn[];
  readonly adjustments?: readonly SubscriptionPriceAdjustment[];
}
/** Add-on selection and optional component-specific measured quantities. */
export interface SubscriptionAddOnSelection {
  readonly id: string;
  readonly quantity: number;
  readonly quantities?: Readonly<Record<string, number>>;
}
/** Explicit quantities and tax amounts used for a quote. */
export interface SubscriptionPriceQuoteInput {
  readonly quantities?: Readonly<Record<string, number>>;
  readonly addOns?: readonly SubscriptionAddOnSelection[];
  readonly taxes?: readonly {
    readonly id: string;
    readonly name: string;
    readonly amount: MajikMoney;
  }[];
}
/** Immutable context passed to a custom price callback. */
export interface SubscriptionPricingExtensionContext {
  readonly componentId: string;
  readonly quantity: number;
  readonly currency: string;
  readonly configuration: Readonly<Record<string, SubscriptionAttributeValue>>;
}
/** Callback that returns a non-negative amount in the supplied plan currency. */
export type SubscriptionPricingExtension = (
  context: SubscriptionPricingExtensionContext,
) => MajikMoney;
/** Runtime custom price callbacks keyed by extension identifier. */
export type SubscriptionPricingExtensionRegistry =
  | ReadonlyMap<string, SubscriptionPricingExtension>
  | Readonly<Record<string, SubscriptionPricingExtension>>;
/** One calculated component or adjustment line in a price quote. */
export interface SubscriptionPriceQuoteLine {
  readonly id: string;
  readonly name: string;
  readonly source: "component" | "add-on" | "adjustment" | "tax";
  readonly kind: string;
  readonly quantity?: number;
  readonly unit?: string;
  readonly amount: MajikMoney;
  readonly charge: SubscriptionChargeType | "adjustment" | "tax";
  readonly scope?: "recurring" | "one-time" | "all";
  /** Adjustment amount attributed to recurring revenue. */ readonly recurringAmount?: MajikMoney;
  /** Adjustment amount attributed to one-time revenue. */ readonly oneTimeAmount?: MajikMoney;
}
/** Reconciled gross/net recurring and one-time totals, adjustments, taxes and grand total. */
export interface SubscriptionPriceQuote {
  readonly currency: string;
  readonly interval: SubscriptionBillingInterval;
  readonly lines: readonly SubscriptionPriceQuoteLine[];
  /** Gross component subtotal before adjustments. */ readonly recurringTotal: MajikMoney;
  /** Gross one-time component subtotal before adjustments. */ readonly oneTimeTotal: MajikMoney;
  readonly discountTotal: MajikMoney;
  readonly surchargeTotal: MajikMoney;
  readonly recurringDiscountTotal: MajikMoney;
  readonly oneTimeDiscountTotal: MajikMoney;
  readonly recurringSurchargeTotal: MajikMoney;
  readonly oneTimeSurchargeTotal: MajikMoney;
  readonly netRecurringTotal: MajikMoney;
  readonly netOneTimeTotal: MajikMoney;
  readonly taxTotal: MajikMoney;
  readonly total: MajikMoney;
}
