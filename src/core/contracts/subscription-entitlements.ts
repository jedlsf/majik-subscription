/** Feature or capability included in a subscription plan. */
export interface SubscriptionFeatureEntitlement {
  /** Stable key used by the consuming application to check a capability. */
  readonly id: string;
  /** Human-readable feature name. */
  readonly name: string;
  /** Whether the plan grants this feature. */
  readonly enabled: boolean;
  /** Optional customer-facing explanation. */
  readonly description?: string;
}

/** Usage allowance and hard limit for one metered resource in a billing period. */
export interface SubscriptionUsageEntitlement {
  /** Stable application meter key. */
  readonly meterId: string;
  /** Unit represented by the meter, such as request, GB or minute. */
  readonly unit: string;
  /** Base units included in each period before any rollover is applied. */
  readonly includedUnits: number;
  /** Optional hard cap on total units consumed in one period. */
  readonly maximumUnits?: number;
  /** Period in which included units and the hard cap are measured. */
  readonly period: "day" | "week" | "month" | "year";
  /** Optional carryover policy for unused base included units. */
  readonly rollover?: {
    /** Maximum unused base units that may be carried into the next period. */
    readonly maximumCarryoverUnits: number;
  };
}

/** Included and optional maximum seat allocation for a team/workspace plan. */
export interface SubscriptionSeatEntitlement {
  /** Seats included in the advertised plan price. */
  readonly included: number;
  /** Optional hard maximum active seat count; omitted means no plan-level cap. */
  readonly maximum?: number;
}

/** Feature flags and capacity limits granted by a reusable subscription plan. */
export interface SubscriptionEntitlements {
  readonly features: readonly SubscriptionFeatureEntitlement[];
  readonly seats?: SubscriptionSeatEntitlement;
  readonly usage?: readonly SubscriptionUsageEntitlement[];
}

/** Result of evaluating one feature key against a plan's feature grants. */
export interface SubscriptionFeatureAccessEvaluation {
  readonly featureId: string;
  readonly configured: boolean;
  readonly enabled: boolean;
  /** Missing feature entries are denied so unknown capabilities fail closed. */
  readonly allowed: boolean;
  readonly reason: "enabled" | "disabled" | "not-configured";
}

/** Result of evaluating a requested active seat count against plan capacity. */
export interface SubscriptionSeatAllocationEvaluation {
  readonly configured: boolean;
  readonly requestedSeats: number;
  readonly includedSeats: number;
  readonly includedSeatsUsed: number;
  /** Seats above the included allocation, which may be separately billable. */
  readonly additionalSeats: number;
  readonly remainingIncludedSeats: number;
  readonly maximumSeats?: number;
  readonly remainingMaximumSeats?: number;
  readonly excessSeats: number;
  /** Unconfigured seat policies fail closed; no maximum means no plan-level cap. */
  readonly allowed: boolean;
  readonly reason: "within-maximum" | "maximum-exceeded" | "not-configured";
}

/** Measured usage and optional prior-period carryover supplied by the application. */
export interface SubscriptionUsageEvaluationInput {
  /** Total units already consumed in the current period, excluding carryover. */
  readonly consumedUnits: number;
  /** Carryover balance persisted by the application from the prior period. */
  readonly carryoverUnits?: number;
}

/** Result of evaluating one meter's consumption against its current period allowance. */
export interface SubscriptionUsageAllowanceEvaluation {
  readonly meterId: string;
  readonly unit: string;
  readonly period: SubscriptionUsageEntitlement["period"];
  readonly includedUnits: number;
  readonly maximumUnits?: number;
  readonly requestedCarryoverUnits: number;
  /** Carryover accepted after both the rollover and total-maximum caps. */
  readonly carryoverInUnits: number;
  readonly discardedCarryoverUnits: number;
  /** Included quota for this period after accepted carryover. */
  readonly allowedUnits: number;
  readonly consumedUnits: number;
  /** Unused included quota; does not include the hard-maximum headroom. */
  readonly remainingUnits: number;
  /** Consumption above the included quota; the application chooses whether to bill or reject it. */
  readonly overageUnits: number;
  /** Consumption above maximumUnits, or zero when no hard maximum is configured. */
  readonly maximumExceededUnits: number;
  /** Whether total consumption remains within the optional hard maximum. */
  readonly withinLimit: boolean;
  readonly carryoverOutUnits: number;
}
