import type { MajikMoney } from "@thezelijah/majik-money";
import type { SubscriptionAddOnSelection } from "./subscription-pricing.js";
import type {
  SubscriptionCostEstimate,
  SubscriptionCostEstimateInput,
  SubscriptionSharedCostPoolInput,
} from "./subscription-costing.js";
import type { SubscriptionSubscriberMovement } from "./subscription-planning.js";

/** Explicit adjustments used for one monthly financial scenario. */
export interface SubscriptionMonthlyProjectionInput {
  readonly quantitiesPerSubscriber?: Readonly<Record<string, number>>;
  readonly addOnsPerSubscriber?: readonly SubscriptionAddOnSelection[];
  /** Named resource quantities; required for every configured measured cost line. */
  readonly costQuantities?: Readonly<Record<string, number>>;
  /** Period-specific shared pool data keyed by shared cost component ID. */
  readonly sharedPools?: Readonly<
    Record<string, SubscriptionSharedCostPoolInput>
  >;
  readonly additionalOneTimeRevenue?: MajikMoney;
  /** Additional recurring monthly operating expenses outside the resource model. */
  readonly operatingExpenses?: MajikMoney;
  readonly taxes?: MajikMoney;
}

/** Recurring profitability derived only from net recurring revenue and recurring cost assumptions. */
export interface SubscriptionProfitabilityInput {
  readonly netRecurringRevenue: MajikMoney;
  readonly costEstimate: SubscriptionCostEstimate;
  readonly additionalOperatingExpenses?: MajikMoney;
}

/** Derived recurring profitability; null ratios indicate a zero revenue denominator. */
export interface SubscriptionProfitability {
  readonly currency: string;
  readonly complete: boolean;
  readonly netRecurringRevenue: MajikMoney;
  readonly costOfService: MajikMoney;
  readonly variableCostOfService: MajikMoney;
  readonly operatingExpenses: MajikMoney;
  readonly grossProfit: MajikMoney | null;
  readonly grossMargin: number | null;
  readonly contributionProfit: MajikMoney | null;
  readonly contributionMargin: number | null;
  readonly operatingProfit: MajikMoney | null;
  readonly operatingMargin: number | null;
}

/** Explicit unit-economics assumptions for a break-even calculation. */
export interface SubscriptionBreakEvenInput {
  readonly fixedMonthlyCostOfService: MajikMoney;
  readonly monthlyRevenuePerSubscriber: MajikMoney;
  readonly variableMonthlyCostPerSubscriber: MajikMoney;
}

/** Aggregate MRR movements supplied by the consuming application for one period. */
export interface SubscriptionRevenueMovementsInput {
  readonly openingMRR: MajikMoney;
  readonly newMRR: MajikMoney;
  readonly expansionMRR: MajikMoney;
  readonly contractionMRR: MajikMoney;
  readonly churnedMRR: MajikMoney;
  readonly reactivationMRR: MajikMoney;
}

/** Revenue churn and retention derived from aggregate MRR movements. */
export interface SubscriptionRevenueRetentionMetrics
  extends SubscriptionRevenueMovementsInput {
  readonly currency: string;
  readonly closingMRR: MajikMoney;
  readonly grossRevenueChurnRate: number | null;
  readonly netRevenueChurnRate: number | null;
  readonly grossRevenueRetention: number | null;
  readonly netRevenueRetention: number | null;
}

/** Optional acquisition assumption; this is CAC per acquired subscriber, not a period total. */
export interface SubscriptionAcquisitionInput {
  readonly customerAcquisitionCostPerSubscriber: MajikMoney;
}

/** Inputs for the consolidated monthly metrics calculation. */
export interface SubscriptionMetricsInput extends SubscriptionMonthlyProjectionInput {
  readonly revenueMovements?: SubscriptionRevenueMovementsInput;
  readonly acquisition?: SubscriptionAcquisitionInput;
}

/** Explains why a requested metric could not be derived from supplied assumptions. */
export interface SubscriptionMetricUndefinedReason {
  readonly metric: string;
  readonly reason: string;
}

/** Consolidated plan-level subscriber, revenue, retention and unit-economics estimate. */
export interface SubscriptionMetrics {
  readonly kind: "estimate";
  readonly period: string;
  readonly subscriberMovement: SubscriptionSubscriberMovement;
  readonly monthlyProjection: SubscriptionMonthlyProjection;
  readonly revenueRetention: SubscriptionRevenueRetentionMetrics | null;
  readonly arpu: MajikMoney | null;
  readonly estimatedLTV: MajikMoney | null;
  readonly customerAcquisitionCostPerSubscriber: MajikMoney | null;
  readonly cacPaybackMonths: number | null;
  readonly ltvToCac: number | null;
  readonly undefinedMetrics: readonly SubscriptionMetricUndefinedReason[];
  readonly assumptions: {
    readonly ltvFormula: "ARPU × gross margin ÷ monthly logo churn rate";
    readonly subscriberBasis: "explicit-movement" | "average-only";
    readonly averageActiveSubscribersBasis:
      | "caller-supplied"
      | "opening-closing-average"
      | "legacy-activeSubscribers";
    readonly expectedChurnRate?: number;
  };
}

/** Derived monthly scenario; estimates are not actual accounting data. */
export interface SubscriptionMonthlyProjection {
  readonly kind: "estimate";
  readonly month: string;
  /** @deprecated Alias for averageActiveSubscribers. */
  readonly activeSubscribers: number;
  readonly startingSubscribers: number | null;
  readonly newSubscribers: number;
  readonly churnedSubscribers: number;
  readonly averageActiveSubscribers: number;
  readonly endingSubscribers: number | null;
  readonly subscriberBasis: "explicit-movement" | "average-only";
  readonly mrrPerSubscriber: MajikMoney;
  readonly mrr: MajikMoney;
  readonly arr: MajikMoney;
  readonly oneTimeRevenue: MajikMoney;
  readonly grossRevenue: MajikMoney;
  readonly projectedCost: MajikMoney;
  readonly costEstimate: SubscriptionCostEstimate;
  readonly costOfService: MajikMoney;
  readonly oneTimeCost: MajikMoney;
  readonly costPerSubscriber: MajikMoney | null;
  readonly grossProfit: MajikMoney | null;
  readonly grossMargin: number | null;
  readonly contributionProfit: MajikMoney | null;
  readonly contributionMargin: number | null;
  readonly operatingExpenses: MajikMoney;
  readonly operatingProfit: MajikMoney | null;
  readonly operatingMargin: number | null;
  readonly taxes: MajikMoney;
  readonly netProfit: MajikMoney | null;
}
