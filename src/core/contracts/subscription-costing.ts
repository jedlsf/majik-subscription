import type { MajikMoney } from "@thezelijah/majik-money";
import type { SubscriptionBillingInterval } from "./subscription-pricing.js";

/** Financial treatment of a resource cost. Operating expenses are never included in cost of service. */
export type SubscriptionCostTreatment = "cost-of-service" | "operating-expense";
/** Whether a cost is recurring or incurred once. */
export type SubscriptionCostCharge = "recurring" | "one-time";
/** Fixed costs do not scale with subscribers; variable costs scale with a declared driver. */
export type SubscriptionCostBehavior = "fixed" | "variable";
/** Scope of a measured quantity supplied to a cost estimate. */
export type SubscriptionCostQuantityScope = "plan" | "per-subscriber";
/** Basis used to allocate a shared resource pool to this plan. */
export type SubscriptionCostAllocationBasis =
  | "fixed-share"
  | "subscriber-share"
  | "usage-share"
  | "revenue-share";

/** Shared identity and optional compatibility defaults for resource cost lines. */
export interface SubscriptionCostComponentBase {
  readonly id: string;
  readonly name: string;
  /** Standard resource category or an application-defined category label. */
  readonly category?: string;
  readonly treatment?: SubscriptionCostTreatment;
  readonly attribution?: "direct" | "shared";
  readonly charge?: SubscriptionCostCharge;
  /** Recurring rate interval. Legacy components default to one month. */
  readonly interval?: SubscriptionBillingInterval;
  readonly behavior?: SubscriptionCostBehavior;
}

/** Fixed direct resource reservation, licence or base platform charge. */
export interface SubscriptionFixedCostComponent extends SubscriptionCostComponentBase {
  readonly kind: "fixed";
  readonly unitCost: MajikMoney;
  readonly quantity?: number;
}
/** Per-subscriber direct cost, such as a seat licence or support allowance. */
export interface SubscriptionPerSubscriberCostComponent extends SubscriptionCostComponentBase {
  readonly kind: "per-subscriber";
  readonly unitCost: MajikMoney;
  /** Optional multiplicative factor applied to the subscriber count. */
  readonly quantity?: number;
}
/** Measured direct resource rate, such as storage GB-month or compute hours. */
export interface SubscriptionMeasuredUnitCostComponent extends SubscriptionCostComponentBase {
  readonly kind: "measured-unit";
  readonly unitCost: MajikMoney;
  readonly unit: string;
  readonly quantityKey: string;
  readonly quantityScope: SubscriptionCostQuantityScope;
  readonly quantity?: number;
}
/** Volume or graduated direct resource rates for measured quantities. */
export interface SubscriptionTieredCostComponent extends SubscriptionCostComponentBase {
  readonly kind: "tiered";
  readonly mode: "volume" | "graduated";
  readonly unit: string;
  readonly quantityKey: string;
  readonly quantityScope: SubscriptionCostQuantityScope;
  readonly quantity?: number;
  readonly tiers: readonly {
    readonly upToQuantity: number | null;
    readonly unitCost: MajikMoney;
  }[];
}
/** Shared resource pool whose source amount and allocation denominator are supplied per estimate. */
export interface SubscriptionSharedPoolCostComponent extends SubscriptionCostComponentBase {
  readonly kind: "shared-pool";
  readonly attribution: "shared";
  readonly allocationBasis: SubscriptionCostAllocationBasis;
  readonly unit?: string;
}
/**
 * @deprecated Use kind "measured-unit" with an explicit quantityKey and quantityScope.
 * Kept as an input compatibility shape; normalization converts it to the canonical measured-unit form.
 */
export interface SubscriptionLegacyPerUnitCostComponent extends SubscriptionCostComponentBase {
  readonly kind: "per-unit";
  readonly unitCost: MajikMoney;
  readonly unit?: string;
  readonly quantity?: number;
}

/** Supported cost component input shapes, including the deprecated per-unit compatibility form. */
export type SubscriptionCostComponent =
  | SubscriptionFixedCostComponent
  | SubscriptionPerSubscriberCostComponent
  | SubscriptionMeasuredUnitCostComponent
  | SubscriptionTieredCostComponent
  | SubscriptionSharedPoolCostComponent
  | SubscriptionLegacyPerUnitCostComponent;
/** Canonical component shape returned by the normalizer. */
export type NormalizedSubscriptionCostComponent = Exclude<
  SubscriptionCostComponent,
  SubscriptionLegacyPerUnitCostComponent
>;

/** Resource cost model in one currency. */
export interface SubscriptionCosting {
  readonly currency: string;
  readonly components: readonly SubscriptionCostComponent[];
}
/** Normalized form whose legacy per-unit entries have been upgraded. */
export interface NormalizedSubscriptionCosting {
  readonly currency: string;
  readonly components: readonly NormalizedSubscriptionCostComponent[];
}

/** One portfolio pool amount and the values used to reproduce its allocation ratio. */
export interface SubscriptionSharedCostPoolInput {
  readonly amount: MajikMoney;
  /** Required for recurring pools; omitted for one-time pools. */
  readonly interval?: SubscriptionBillingInterval;
  readonly numerator: number;
  readonly denominator: number;
}

/** Explicit assumptions used for a detached cost estimate. */
export interface SubscriptionCostEstimateInput {
  /** Recurring active/average-active subscriber basis. */
  readonly subscribers?: number;
  /** New subscribers used by one-time per-subscriber resource costs. */
  readonly newSubscribers?: number;
  /** Named resource quantities; every configured measured cost key must be supplied. */
  readonly quantities?: Readonly<Record<string, number>>;
  /** Period-specific shared pool values keyed by shared cost component ID. */
  readonly sharedPools?: Readonly<
    Record<string, SubscriptionSharedCostPoolInput>
  >;
}

/** Reproducible allocation details retained on an estimate line. */
export interface SubscriptionCostAllocation {
  readonly basis: SubscriptionCostAllocationBasis;
  readonly numerator: number;
  readonly denominator: number;
  readonly share: number | null;
  readonly poolAmount: MajikMoney;
  readonly poolInterval?: SubscriptionBillingInterval;
}

/** One tier band consumed by a tiered resource cost. */
export interface SubscriptionCostTierLine {
  readonly fromQuantity: number;
  readonly toQuantity: number | null;
  readonly quantity: number;
  readonly unitCost: MajikMoney;
  readonly amount: MajikMoney;
}

/** Auditable cost line; null amounts explicitly represent an undefined shared allocation. */
export interface SubscriptionCostEstimateLine {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly treatment: SubscriptionCostTreatment;
  readonly attribution: "direct" | "shared";
  readonly kind:
    | "fixed"
    | "per-subscriber"
    | "measured-unit"
    | "tiered"
    | "shared-pool";
  readonly charge: SubscriptionCostCharge;
  readonly behavior: SubscriptionCostBehavior;
  readonly quantity: number | null;
  readonly quantityKey?: string;
  readonly quantityScope?: SubscriptionCostQuantityScope;
  readonly unit?: string;
  readonly interval?: SubscriptionBillingInterval;
  readonly unitCost?: MajikMoney;
  readonly tierBreakdown?: readonly SubscriptionCostTierLine[];
  readonly allocation?: SubscriptionCostAllocation;
  /** Amount at the declared rate interval, or null when a shared allocation is undefined. */
  readonly amount: MajikMoney | null;
  /** Monthly equivalent for recurring costs; zero for one-time costs; null if allocation is undefined. */
  readonly monthlyAmount: MajikMoney | null;
}

/** Detailed totals from a cost estimate. Totals omit undefined allocations and are marked incomplete. */
export interface SubscriptionCostEstimate {
  readonly currency: string;
  readonly lines: readonly SubscriptionCostEstimateLine[];
  readonly complete: boolean;
  readonly unallocatedSharedLineIds: readonly string[];
  readonly directTotal: MajikMoney;
  readonly allocatedTotal: MajikMoney;
  readonly costOfServiceTotal: MajikMoney;
  readonly operatingExpenseTotal: MajikMoney;
  readonly fixedTotal: MajikMoney;
  readonly variableTotal: MajikMoney;
  readonly recurringTotal: MajikMoney;
  readonly oneTimeTotal: MajikMoney;
  readonly recurringCostOfServiceTotal: MajikMoney;
  readonly recurringOperatingExpenseTotal: MajikMoney;
  readonly recurringFixedCostOfServiceTotal: MajikMoney;
  readonly recurringVariableCostOfServiceTotal: MajikMoney;
  readonly oneTimeCostOfServiceTotal: MajikMoney;
  readonly oneTimeOperatingExpenseTotal: MajikMoney;
  readonly total: MajikMoney;
}
