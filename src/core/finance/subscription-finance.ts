import { MajikMoney } from "@thezelijah/majik-money";
import type {
  SubscriptionBreakEvenInput,
  SubscriptionMonthlyProjection,
  SubscriptionMonthlyProjectionInput,
  SubscriptionProfitability,
  SubscriptionProfitabilityInput,
} from "../contracts/subscription-finance.js";
import type {
  SubscriptionMonthlyForecast,
  SubscriptionPlanning,
} from "../contracts/subscription-planning.js";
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
  const active = forecast.activeSubscribers;
  const acquired = forecast.newSubscribers ?? 0;
  const churned = forecast.churnedSubscribers ?? 0;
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
    newSubscribers: acquired,
    churnedSubscribers: churned,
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
