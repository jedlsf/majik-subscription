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
import { cloneSubscriptionData, readSubscriptionOwnDataProperties } from "../utils/subscription-data.js";
import { assertSubscriptionMonth } from "../utils/subscription-validation.js";
import { normalizeSubscriptionPlanning } from "../planning/subscription-planning.js";
import { normalizeSubscriptionPricing } from "../pricing/subscription-pricing.js";
import { normalizeSubscriptionCosting } from "../costing/subscription-costing.js";

function requireFinancialMoney(value: unknown, field: string): MajikMoney {
  const snapshot = cloneSubscriptionData(value, field);
  if (!(snapshot instanceof MajikMoney)) {
    throw new TypeError(field + " must be a MajikMoney value.");
  }
  return snapshot;
}

function snapshotFinancialInput(
  value: unknown,
  field: string,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[] = [],
  cloneValues = false,
): Record<string, unknown> {
  const snapshot = readSubscriptionOwnDataProperties(
    value,
    field,
    allowedKeys,
    requiredKeys,
  );
  if (!cloneValues) return snapshot;
  return readSubscriptionOwnDataProperties(
    cloneSubscriptionData(snapshot, field),
    field,
    allowedKeys,
    requiredKeys,
  );
}

/** Retrieve a forecast for a month or throw when no such month is configured. */
export function getSubscriptionForecast(
  planning: SubscriptionPlanning,
  period: string,
): SubscriptionMonthlyForecast {
  const month = assertSubscriptionMonth(period, "Forecast month");
  const normalized = normalizeSubscriptionPlanning(planning);
  const value = normalized.forecasts.find((entry) => entry.month === month);
  if (!value)
    throw new RangeError("No subscription forecast exists for " + period + ".");
  return value;
}

/** Derive gross, contribution and operating profitability from net recurring revenue and a detailed cost estimate. */
export function calculateSubscriptionProfitability(
  input: SubscriptionProfitabilityInput,
): SubscriptionProfitability {
  const snapshot = snapshotFinancialInput(
    input,
    "profitability input",
    ["netRecurringRevenue", "costEstimate", "additionalOperatingExpenses"],
    ["netRecurringRevenue", "costEstimate"],
  );
  const revenue = requireFinancialMoney(snapshot.netRecurringRevenue, "netRecurringRevenue");
  const estimate = snapshotFinancialInput(
    snapshot.costEstimate,
    "profitability input.costEstimate",
    [
      "currency", "lines", "complete", "unallocatedSharedLineIds",
      "directTotal", "allocatedTotal", "costOfServiceTotal", "operatingExpenseTotal",
      "fixedTotal", "variableTotal", "recurringTotal", "oneTimeTotal",
      "recurringCostOfServiceTotal", "recurringOperatingExpenseTotal",
      "recurringFixedCostOfServiceTotal", "recurringVariableCostOfServiceTotal",
      "oneTimeCostOfServiceTotal", "oneTimeOperatingExpenseTotal", "total"
    ],
    [
      "currency", "complete", "recurringCostOfServiceTotal",
      "recurringVariableCostOfServiceTotal", "recurringOperatingExpenseTotal"
    ],
    true,
  );
  if (typeof estimate.currency !== "string" || estimate.currency !== revenue.currency.code || typeof estimate.complete !== "boolean")
    throw new TypeError("Revenue and cost estimate currencies must match.");
  const costOfService = requireFinancialMoney(estimate.recurringCostOfServiceTotal, "costEstimate.recurringCostOfServiceTotal");
  const variableCostOfService = requireFinancialMoney(estimate.recurringVariableCostOfServiceTotal, "costEstimate.recurringVariableCostOfServiceTotal");
  const recurringOperatingExpense = requireFinancialMoney(estimate.recurringOperatingExpenseTotal, "costEstimate.recurringOperatingExpenseTotal");
  if ([costOfService, variableCostOfService, recurringOperatingExpense].some(
    (value) => value.currency.code !== revenue.currency.code || value.toMinorBigInt() < 0n
  )) {
    throw new TypeError("Cost estimate totals must be non-negative MajikMoney in the revenue currency.");
  }
  const extra = snapshot.additionalOperatingExpenses === undefined
    ? MajikMoney.zero(revenue.currency.code)
    : requireFinancialMoney(snapshot.additionalOperatingExpenses, "additionalOperatingExpenses");
  if (
    extra.currency.code !== revenue.currency.code ||
    extra.toMinorBigInt() < 0n
  ) {
    throw new TypeError(
      "additionalOperatingExpenses must be non-negative MajikMoney in the revenue currency.",
    );
  }
  const operatingExpenses = recurringOperatingExpense.add(extra);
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
    contributionMargin: denominatorIsZero ? null : contributionProfit.ratio(revenue),
    operatingProfit,
    operatingMargin: denominatorIsZero ? null : operatingProfit.ratio(revenue),
  };
}

/** Calculate the whole-subscriber count needed to cover fixed monthly delivery cost. */
export function calculateSubscriptionBreakEvenSubscribers(
  input: SubscriptionBreakEvenInput,
): number | null {
  const snapshot = snapshotFinancialInput(
    input,
    "break-even input",
    ["fixedMonthlyCostOfService", "monthlyRevenuePerSubscriber", "variableMonthlyCostPerSubscriber"],
    ["fixedMonthlyCostOfService", "monthlyRevenuePerSubscriber", "variableMonthlyCostPerSubscriber"],
  );
  const fixed = requireFinancialMoney(snapshot.fixedMonthlyCostOfService, "fixedMonthlyCostOfService");
  const revenue = requireFinancialMoney(snapshot.monthlyRevenuePerSubscriber, "monthlyRevenuePerSubscriber");
  const variable = requireFinancialMoney(snapshot.variableMonthlyCostPerSubscriber, "variableMonthlyCostPerSubscriber");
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
  if (!Number.isSafeInteger(required) || required > MAJIK_SUBSCRIPTION_LIMITS.maxQuantity) {
    throw new RangeError("Break-even subscriber count exceeds the supported quantity range.");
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
  const snapshot = snapshotFinancialInput(
    input,
    "revenue movements",
    ["openingMRR", "newMRR", "expansionMRR", "contractionMRR", "churnedMRR", "reactivationMRR"],
    ["openingMRR", "newMRR", "expansionMRR", "contractionMRR", "churnedMRR", "reactivationMRR"],
  );
  const openingMRR = requireFinancialMoney(snapshot.openingMRR, "openingMRR");
  const newMRR = requireFinancialMoney(snapshot.newMRR, "newMRR");
  const expansionMRR = requireFinancialMoney(snapshot.expansionMRR, "expansionMRR");
  const contractionMRR = requireFinancialMoney(snapshot.contractionMRR, "contractionMRR");
  const churnedMRR = requireFinancialMoney(snapshot.churnedMRR, "churnedMRR");
  const reactivationMRR = requireFinancialMoney(snapshot.reactivationMRR, "reactivationMRR");
  const values = [openingMRR, newMRR, expansionMRR, contractionMRR, churnedMRR, reactivationMRR];
  const currency = openingMRR.currency.code;
  if (values.some((value) => value.currency.code !== currency)) {
    throw new TypeError("All revenue movement currencies must match.");
  }
  if (values.some((value) => value.toMinorBigInt() < 0n)) {
    throw new TypeError("Revenue movements must be non-negative.");
  }

  const grossLoss = churnedMRR.add(contractionMRR);
  if (grossLoss.toMinorBigInt() > openingMRR.toMinorBigInt()) {
    throw new RangeError("Churned and contracted MRR cannot exceed opening MRR.");
  }
  const closingMRR = openingMRR
    .add(newMRR)
    .add(expansionMRR)
    .add(reactivationMRR)
    .subtract(contractionMRR)
    .subtract(churnedMRR);
  const hasOpeningMRR = openingMRR.toMinorBigInt() > 0n;
  const netLoss = grossLoss.subtract(expansionMRR).subtract(reactivationMRR);
  const retainedBeforeExpansion = openingMRR.subtract(grossLoss);
  const retainedAfterExpansion = retainedBeforeExpansion.add(expansionMRR).add(reactivationMRR);

  return {
    openingMRR, newMRR, expansionMRR, contractionMRR, churnedMRR, reactivationMRR,
    currency,
    closingMRR,
    grossRevenueChurnRate: hasOpeningMRR ? grossLoss.ratio(openingMRR) : null,
    netRevenueChurnRate: hasOpeningMRR ? netLoss.ratio(openingMRR) : null,
    grossRevenueRetention: hasOpeningMRR ? retainedBeforeExpansion.ratio(openingMRR) : null,
    netRevenueRetention: hasOpeningMRR ? retainedAfterExpansion.ratio(openingMRR) : null,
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
  const snapshot = snapshotFinancialInput(
    input,
    "subscription metrics input",
    [
      "quantitiesPerSubscriber", "addOnsPerSubscriber", "costQuantities", "sharedPools",
      "additionalOneTimeRevenue", "operatingExpenses", "taxes", "revenueMovements", "acquisition"
    ],
  );
  const monthlyInput = Object.create(null) as Record<string, unknown>;
  for (const key of [
    "quantitiesPerSubscriber", "addOnsPerSubscriber", "costQuantities", "sharedPools",
    "additionalOneTimeRevenue", "operatingExpenses", "taxes"
  ]) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) monthlyInput[key] = snapshot[key];
  }
  const month = assertSubscriptionMonth(period, "Projection month");
  const movement = calculateSubscriptionSubscriberMovement(forecast);
  const monthlyProjection = calculateSubscriptionMonthlyProjection(
    month,
    forecast,
    pricing,
    costing,
    monthlyInput as SubscriptionMonthlyProjectionInput,
  );
  const currency = monthlyProjection.mrr.currency.code;
  const undefinedMetrics: SubscriptionMetricUndefinedReason[] = [];
  const revenueRetention = snapshot.revenueMovements !== undefined
    ? calculateSubscriptionRevenueRetention(snapshot.revenueMovements as SubscriptionRevenueMovementsInput)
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

  const acquisition = snapshot.acquisition === undefined
    ? undefined
    : snapshotFinancialInput(
        snapshot.acquisition,
        "subscription metrics input.acquisition",
        ["customerAcquisitionCostPerSubscriber"],
        ["customerAcquisitionCostPerSubscriber"],
      );
  const cacValue = acquisition?.customerAcquisitionCostPerSubscriber ?? null;
  const cac = cacValue === null ? null : requireFinancialMoney(cacValue, "customerAcquisitionCostPerSubscriber");
  if (
    cac !== null &&
    (cac.currency.code !== currency || cac.toMinorBigInt() < 0n)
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
    period: month,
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
  const snapshot = snapshotFinancialInput(
    input,
    "monthly projection input",
    [
      "quantitiesPerSubscriber", "addOnsPerSubscriber", "costQuantities", "sharedPools",
      "additionalOneTimeRevenue", "operatingExpenses", "taxes"
    ],
  );
  const month = assertSubscriptionMonth(period, "Projection month");
  const normalizedPricing = pricing === undefined ? undefined : normalizeSubscriptionPricing(pricing);
  const normalizedCosting = normalizeSubscriptionCosting(costing);
  const currency = normalizedPricing?.currency ?? normalizedCosting.currency;
  if (normalizedCosting.currency !== currency)
    throw new TypeError("Pricing and costing currencies must match.");
  const zero = MajikMoney.zero(currency);
  const quote = normalizedPricing
    ? quoteSubscriptionPricing(normalizedPricing, {
        quantities: snapshot.quantitiesPerSubscriber as Readonly<Record<string, number>> | undefined,
        addOns: snapshot.addOnsPerSubscriber as SubscriptionMonthlyProjectionInput["addOnsPerSubscriber"],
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
  const additionalOneTimeRevenue = snapshot.additionalOneTimeRevenue === undefined
    ? zero
    : requireFinancialMoney(snapshot.additionalOneTimeRevenue, "additionalOneTimeRevenue");
  if (
    additionalOneTimeRevenue.currency.code !== currency ||
    additionalOneTimeRevenue.toMinorBigInt() < 0n
  ) {
    throw new TypeError("Additional one-time revenue must be non-negative MajikMoney in " + currency + ".");
  }
  const oneTimeRevenue = (quote?.netOneTimeTotal ?? zero)
    .multiply(acquired)
    .add(additionalOneTimeRevenue);
  const grossRevenue = mrr.add(oneTimeRevenue);
  const costEstimate = estimateSubscriptionCosting(normalizedCosting, {
    subscribers: active,
    newSubscribers: acquired,
    ...(snapshot.costQuantities === undefined
      ? {}
      : { quantities: snapshot.costQuantities as Readonly<Record<string, number>> }),
    ...(snapshot.sharedPools === undefined
      ? {}
      : { sharedPools: snapshot.sharedPools as SubscriptionMonthlyProjectionInput["sharedPools"] }),
  });
  const projectedCost = costEstimate.total;
  const profitability = calculateSubscriptionProfitability({
    netRecurringRevenue: mrr,
    costEstimate,
    ...(snapshot.operatingExpenses === undefined
      ? {}
      : { additionalOperatingExpenses: requireFinancialMoney(snapshot.operatingExpenses, "operatingExpenses") }),
  });
  const costOfService = costEstimate.recurringCostOfServiceTotal;
  const oneTimeCost = costEstimate.oneTimeCostOfServiceTotal.add(
    costEstimate.oneTimeOperatingExpenseTotal,
  );
  const taxes = snapshot.taxes === undefined ? zero : requireFinancialMoney(snapshot.taxes, "taxes");
  if (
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
    month,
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
