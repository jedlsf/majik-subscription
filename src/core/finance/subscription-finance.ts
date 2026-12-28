import { MajikMoney } from "@thezelijah/majik-money";
import type {
  SubscriptionBreakEvenInput,
  SubscriptionMetrics,
  SubscriptionMetricsInput,
  SubscriptionMetricUndefinedReason,
  SubscriptionMonthlyProjection,
  SubscriptionMonthlyProjectionInput,
  SubscriptionProfitability,
  SubscriptionProfitabilityInput,
  SubscriptionRevenueMovementsInput,
  SubscriptionRevenueRetentionMetrics,
} from "../contracts/subscription-finance.js";
import type {
  SubscriptionMonthlyForecast,
  SubscriptionPlanning,
} from "../contracts/subscription-planning.js";
import { calculateSubscriptionSubscriberMovement } from "../planning/subscription-planning.js";
import type { SubscriptionCosting } from "../contracts/subscription-costing.js";
import type { SubscriptionPricing } from "../contracts/subscription-pricing.js";
import {
  calculateSubscriptionCostPerSubscriber,
  estimateSubscriptionCosting,
} from "../costing/subscription-costing.js";
import {
  quoteSubscriptionPricing,
  toMonthlyRecurringRevenue,
} from "../pricing/subscription-pricing.js";
import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";

/** Retrieve a forecast for a month or throw when no such month is configured. */
export function getSubscriptionForecast(
  planning: SubscriptionPlanning,
  period: string,
): SubscriptionMonthlyForecast {
  const value = planning.forecasts.find((entry) => entry.month === period);
  if (!value)
    throw new RangeError("No subscription forecast exists for " + period + ".");
  return value;
}

/** Derive gross, contribution and operating profitability from net recurring revenue and a detailed cost estimate. */
export function calculateSubscriptionProfitability(
  input: SubscriptionProfitabilityInput,
): SubscriptionProfitability {
  const revenue = input.netRecurringRevenue;
  if (!(revenue instanceof MajikMoney))
    throw new TypeError("netRecurringRevenue must be a MajikMoney value.");
  const estimate = input.costEstimate;
  if (!estimate || estimate.currency !== revenue.currency.code)
    throw new TypeError("Revenue and cost estimate currencies must match.");
  const extra =
    input.additionalOperatingExpenses ?? MajikMoney.zero(revenue.currency.code);
  if (
    !(extra instanceof MajikMoney) ||
    extra.currency.code !== revenue.currency.code ||
    extra.toMinorBigInt() < 0n
  ) {
    throw new TypeError(
      "additionalOperatingExpenses must be non-negative MajikMoney in the revenue currency.",
    );
  }
  const costOfService = estimate.recurringCostOfServiceTotal;
  const variableCostOfService = estimate.recurringVariableCostOfServiceTotal;
  const operatingExpenses = estimate.recurringOperatingExpenseTotal.add(extra);
  if (!estimate.complete) {
    return {
      currency: revenue.currency.code,
      complete: false,
      netRecurringRevenue: revenue,
      costOfService,
      variableCostOfService,
      operatingExpenses,
      grossProfit: null,
      grossMargin: null,
      contributionProfit: null,
      contributionMargin: null,
      operatingProfit: null,
      operatingMargin: null,
    };
  }
  const grossProfit = revenue.subtract(costOfService);
  const contributionProfit = revenue.subtract(variableCostOfService);
  const operatingProfit = grossProfit.subtract(operatingExpenses);
  const denominatorIsZero = revenue.toMinorBigInt() === 0n;
  return {
    currency: revenue.currency.code,
    complete: true,
    netRecurringRevenue: revenue,
    costOfService,
    variableCostOfService,
    operatingExpenses,
    grossProfit,
    grossMargin: denominatorIsZero ? null : grossProfit.ratio(revenue),
    contributionProfit,
    contributionMargin: denominatorIsZero
      ? null
      : contributionProfit.ratio(revenue),
    operatingProfit,
    operatingMargin: denominatorIsZero ? null : operatingProfit.ratio(revenue),
  };
}

/** Calculate the whole-subscriber count needed to cover fixed monthly delivery cost. */
export function calculateSubscriptionBreakEvenSubscribers(
  input: SubscriptionBreakEvenInput,
): number | null {
  const fixed = input.fixedMonthlyCostOfService;
  const revenue = input.monthlyRevenuePerSubscriber;
  const variable = input.variableMonthlyCostPerSubscriber;
  if (
    ![fixed, revenue, variable].every((value) => value instanceof MajikMoney)
  ) {
    throw new TypeError("Break-even inputs must be MajikMoney values.");
  }
  if (
    fixed.currency.code !== revenue.currency.code ||
    variable.currency.code !== revenue.currency.code
  ) {
    throw new TypeError("Break-even input currencies must match.");
  }
  if (
    fixed.toMinorBigInt() < 0n ||
    revenue.toMinorBigInt() < 0n ||
    variable.toMinorBigInt() < 0n
  ) {
    throw new TypeError("Break-even costs and revenue must not be negative.");
  }
  const contribution = revenue.subtract(variable);
  if (contribution.toMinorBigInt() <= 0n) return null;
  if (fixed.toMinorBigInt() === 0n) return 0;
  const required = Math.ceil(fixed.ratio(contribution));
  if (
    !Number.isSafeInteger(required) ||
    required > MAJIK_SUBSCRIPTION_LIMITS.maxQuantity
  ) {
    throw new RangeError(
      "Break-even subscriber count exceeds the supported quantity range.",
    );
  }
  return required;
}

/**
 * Calculate aggregate revenue churn and retention from caller-supplied MRR movements.
 * New MRR is included in closing MRR but excluded from GRR and NRR.
 */
export function calculateSubscriptionRevenueRetention(
  input: SubscriptionRevenueMovementsInput,
): SubscriptionRevenueRetentionMetrics {
  const values = [
    input.openingMRR,
    input.newMRR,
    input.expansionMRR,
    input.contractionMRR,
    input.churnedMRR,
    input.reactivationMRR,
  ];
  if (!values.every((value) => value instanceof MajikMoney)) {
    throw new TypeError("Every revenue movement must be a MajikMoney value.");
  }
  const currency = input.openingMRR.currency.code;
  if (values.some((value) => value.currency.code !== currency)) {
    throw new TypeError("All revenue movement currencies must match.");
  }
  if (values.some((value) => value.toMinorBigInt() < 0n)) {
    throw new TypeError("Revenue movements must be non-negative.");
  }

  const grossLoss = input.churnedMRR.add(input.contractionMRR);
  if (grossLoss.toMinorBigInt() > input.openingMRR.toMinorBigInt()) {
    throw new RangeError(
      "Churned and contracted MRR cannot exceed opening MRR.",
    );
  }
  const closingMRR = input.openingMRR
    .add(input.newMRR)
    .add(input.expansionMRR)
    .add(input.reactivationMRR)
    .subtract(input.contractionMRR)
    .subtract(input.churnedMRR);
  const hasOpeningMRR = input.openingMRR.toMinorBigInt() > 0n;
  const netLoss = grossLoss
    .subtract(input.expansionMRR)
    .subtract(input.reactivationMRR);
  const retainedBeforeExpansion = input.openingMRR.subtract(grossLoss);
  const retainedAfterExpansion = retainedBeforeExpansion
    .add(input.expansionMRR)
    .add(input.reactivationMRR);

  return {
    ...input,
    currency,
    closingMRR,
    grossRevenueChurnRate: hasOpeningMRR
      ? grossLoss.ratio(input.openingMRR)
      : null,
    netRevenueChurnRate: hasOpeningMRR
      ? netLoss.ratio(input.openingMRR)
      : null,
    grossRevenueRetention: hasOpeningMRR
      ? retainedBeforeExpansion.ratio(input.openingMRR)
      : null,
    netRevenueRetention: hasOpeningMRR
      ? retainedAfterExpansion.ratio(input.openingMRR)
      : null,
  };
}

/**
 * Consolidate subscriber movement, the monthly financial projection, aggregate
 * retention inputs and optional acquisition economics into one transparent result.
 */
export function calculateSubscriptionMetrics(
  period: string,
  forecast: SubscriptionMonthlyForecast,
  pricing: SubscriptionPricing | undefined,
  costing: SubscriptionCosting,
  input: SubscriptionMetricsInput = {},
): SubscriptionMetrics {
  const movement = calculateSubscriptionSubscriberMovement(forecast);
  const monthlyProjection = calculateSubscriptionMonthlyProjection(
    period,
    forecast,
    pricing,
    costing,
    input,
  );
  const currency = monthlyProjection.mrr.currency.code;
  const undefinedMetrics: SubscriptionMetricUndefinedReason[] = [];
  const revenueRetention = input.revenueMovements
    ? calculateSubscriptionRevenueRetention(input.revenueMovements)
    : null;
  if (revenueRetention && revenueRetention.currency !== currency) {
    throw new TypeError(
      "Revenue movement currency must match the subscription projection currency.",
    );
  }
  if (!revenueRetention) {
    for (const metric of [
      "grossRevenueChurnRate",
      "netRevenueChurnRate",
      "grossRevenueRetention",
      "netRevenueRetention",
    ]) {
      undefinedMetrics.push({
        metric,
        reason: "No aggregate revenue movements were supplied.",
      });
    }
  }

  const arpu =
    movement.averageActiveSubscribers > 0
      ? monthlyProjection.mrr.multiply(
          1 / movement.averageActiveSubscribers,
        )
      : null;
  if (arpu === null) {
    undefinedMetrics.push({
      metric: "arpu",
      reason: "Average active subscribers must be greater than zero.",
    });
  }

  if (movement.logoChurnRate === null) {
    undefinedMetrics.push({
      metric: "logoChurnRate",
      reason:
        movement.startingSubscribers === null
          ? "Starting subscribers were not supplied; the forecast uses an average-only legacy basis."
          : "Logo churn is undefined when starting subscribers are zero.",
    });
  }

  let estimatedLTV: MajikMoney | null = null;
  if (arpu === null) {
    undefinedMetrics.push({
      metric: "estimatedLTV",
      reason: "ARPU is unavailable.",
    });
  } else if (monthlyProjection.grossMargin === null) {
    undefinedMetrics.push({
      metric: "estimatedLTV",
      reason: "Gross margin is unavailable because revenue is zero or costing is incomplete.",
    });
  } else if (monthlyProjection.grossMargin <= 0) {
    undefinedMetrics.push({
      metric: "estimatedLTV",
      reason: "A positive gross margin is required for the simplified LTV estimate.",
    });
  } else if (movement.logoChurnRate === null) {
    undefinedMetrics.push({
      metric: "estimatedLTV",
      reason: "A defined logo churn rate requires explicit starting subscribers.",
    });
  } else if (movement.logoChurnRate <= 0) {
    undefinedMetrics.push({
      metric: "estimatedLTV",
      reason: "A positive monthly logo churn rate is required; zero churn implies an unbounded estimate.",
    });
  } else {
    estimatedLTV = arpu.multiply(
      monthlyProjection.grossMargin / movement.logoChurnRate,
    );
  }

  const acquisition = input.acquisition;
  const cac = acquisition?.customerAcquisitionCostPerSubscriber ?? null;
  if (
    cac !== null &&
    (!(cac instanceof MajikMoney) ||
      cac.currency.code !== currency ||
      cac.toMinorBigInt() < 0n)
  ) {
    throw new TypeError(
      "Customer acquisition cost must be non-negative MajikMoney in " +
        currency +
        ".",
    );
  }

  let cacPaybackMonths: number | null = null;
  if (cac === null) {
    undefinedMetrics.push({
      metric: "cacPaybackMonths",
      reason: "No per-subscriber customer acquisition cost was supplied.",
    });
  } else if (cac.toMinorBigInt() === 0n) {
    undefinedMetrics.push({
      metric: "cacPaybackMonths",
      reason: "Customer acquisition cost must be positive.",
    });
  } else if (
    monthlyProjection.grossProfit === null ||
    movement.averageActiveSubscribers <= 0
  ) {
    undefinedMetrics.push({
      metric: "cacPaybackMonths",
      reason: "Recurring gross profit per active subscriber is unavailable.",
    });
  } else {
    const grossProfitPerSubscriber = monthlyProjection.grossProfit.multiply(
      1 / movement.averageActiveSubscribers,
    );
    if (grossProfitPerSubscriber.toMinorBigInt() <= 0n) {
      undefinedMetrics.push({
        metric: "cacPaybackMonths",
        reason: "Recurring gross profit per active subscriber must be positive.",
      });
    } else {
      cacPaybackMonths = cac.ratio(grossProfitPerSubscriber);
    }
  }

  let ltvToCac: number | null = null;
  if (cac === null) {
    undefinedMetrics.push({
      metric: "ltvToCac",
      reason: "No per-subscriber customer acquisition cost was supplied.",
    });
  } else if (cac.toMinorBigInt() === 0n) {
    undefinedMetrics.push({
      metric: "ltvToCac",
      reason: "Customer acquisition cost must be positive.",
    });
  } else if (estimatedLTV === null) {
    undefinedMetrics.push({
      metric: "ltvToCac",
      reason: "Estimated LTV is unavailable.",
    });
  } else {
    ltvToCac = estimatedLTV.ratio(cac);
  }

  return {
    kind: "estimate",
    period,
    subscriberMovement: movement,
    monthlyProjection,
    revenueRetention,
    arpu,
    estimatedLTV,
    customerAcquisitionCostPerSubscriber: cac,
    cacPaybackMonths,
    ltvToCac,
    undefinedMetrics,
    assumptions: {
      ltvFormula: "ARPU × gross margin ÷ monthly logo churn rate",
      subscriberBasis: movement.basis,
      averageActiveSubscribersBasis:
        movement.averageActiveSubscribersBasis,
      ...(movement.expectedChurnRate === undefined
        ? {}
        : { expectedChurnRate: movement.expectedChurnRate }),
    },
  };
}

/** Derive one monthly revenue and profitability scenario from explicit assumptions. */
export function calculateSubscriptionMonthlyProjection(
  period: string,
  forecast: SubscriptionMonthlyForecast,
  pricing: SubscriptionPricing | undefined,
  costing: SubscriptionCosting,
  input: SubscriptionMonthlyProjectionInput = {},
): SubscriptionMonthlyProjection {
  const currency = pricing?.currency ?? costing.currency;
  if (costing.currency !== currency)
    throw new TypeError("Pricing and costing currencies must match.");
  const zero = MajikMoney.zero(currency);
  const quote = pricing
    ? quoteSubscriptionPricing(pricing, {
        quantities: input.quantitiesPerSubscriber,
        addOns: input.addOnsPerSubscriber,
      })
    : undefined;
  const movement = calculateSubscriptionSubscriberMovement(forecast);
  const active = movement.averageActiveSubscribers;
  const acquired = movement.newSubscribers;
  const churned = movement.churnedSubscribers;
  const mrrPerSubscriber = quote
    ? toMonthlyRecurringRevenue(quote.netRecurringTotal, quote.interval)
    : zero;
  const mrr = mrrPerSubscriber.multiply(active);
  const oneTimeRevenue = (quote?.netOneTimeTotal ?? zero)
    .multiply(acquired)
    .add(input.additionalOneTimeRevenue ?? zero);
  const grossRevenue = mrr.add(oneTimeRevenue);
  const costEstimate = estimateSubscriptionCosting(costing, {
    subscribers: active,
    newSubscribers: acquired,
    ...(input.costQuantities === undefined
      ? {}
      : { quantities: input.costQuantities }),
    ...(input.sharedPools === undefined
      ? {}
      : { sharedPools: input.sharedPools }),
  });
  const projectedCost = costEstimate.total;
  const profitability = calculateSubscriptionProfitability({
    netRecurringRevenue: mrr,
    costEstimate,
    additionalOperatingExpenses: input.operatingExpenses,
  });
  const costOfService = costEstimate.recurringCostOfServiceTotal;
  const oneTimeCost = costEstimate.oneTimeCostOfServiceTotal.add(
    costEstimate.oneTimeOperatingExpenseTotal,
  );
  const taxes = input.taxes ?? zero;
  if (
    input.additionalOneTimeRevenue !== undefined &&
    (!(input.additionalOneTimeRevenue instanceof MajikMoney) ||
      input.additionalOneTimeRevenue.currency.code !== currency ||
      input.additionalOneTimeRevenue.toMinorBigInt() < 0n)
  ) {
    throw new TypeError(
      "Additional one-time revenue must use " + currency + ".",
    );
  }
  if (
    !(taxes instanceof MajikMoney) ||
    taxes.currency.code !== currency ||
    taxes.toMinorBigInt() < 0n
  ) {
    throw new TypeError(
      "Projection taxes must be non-negative MajikMoney in " + currency + ".",
    );
  }
  const netProfit = profitability.complete
    ? profitability
        .operatingProfit!.add(oneTimeRevenue)
        .subtract(oneTimeCost)
        .subtract(taxes)
    : null;
  return {
    kind: "estimate",
    month: period,
    activeSubscribers: active,
    startingSubscribers: movement.startingSubscribers,
    newSubscribers: acquired,
    churnedSubscribers: churned,
    averageActiveSubscribers: active,
    endingSubscribers: movement.endingSubscribers,
    subscriberBasis: movement.basis,
    mrrPerSubscriber,
    mrr,
    arr: mrr.multiply(12),
    oneTimeRevenue,
    grossRevenue,
    projectedCost,
    costEstimate,
    costOfService,
    oneTimeCost,
    costPerSubscriber: calculateSubscriptionCostPerSubscriber(
      costEstimate,
      active,
    ),
    grossProfit: profitability.grossProfit,
    grossMargin: profitability.grossMargin,
    contributionProfit: profitability.contributionProfit,
    contributionMargin: profitability.contributionMargin,
    operatingExpenses: profitability.operatingExpenses,
    operatingProfit: profitability.operatingProfit,
    operatingMargin: profitability.operatingMargin,
    taxes,
    netProfit,
  };
}
