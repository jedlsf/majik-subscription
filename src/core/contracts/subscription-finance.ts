import type { MajikMoney } from "@thezelijah/majik-money";
import type { SubscriptionAddOnSelection } from "./subscription-pricing.js";
import type {
  SubscriptionCostEstimate,
  SubscriptionCostEstimateInput,
  SubscriptionSharedCostPoolInput,
} from "./subscription-costing.js";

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

/** Derived monthly scenario; estimates are not actual accounting data. */
export interface SubscriptionMonthlyProjection {
  readonly kind: "estimate";
  readonly month: string;
  readonly activeSubscribers: number;
  readonly newSubscribers: number;
  readonly churnedSubscribers: number;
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
