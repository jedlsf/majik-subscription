/** Curated public facade for pure subscription helpers. */
export { assertSubscriptionId } from "./core/types/subscription-id.js";
export { normalizeSubscriptionPricing, quoteSubscriptionPricing, toMonthlyRecurringRevenue } from "./core/pricing/subscription-pricing.js";
export { normalizeSubscriptionPlanning, calculateSubscriptionSubscriberMovement, setSubscriptionForecast } from "./core/planning/subscription-planning.js";
export { normalizeSubscriptionCosting, estimateSubscriptionCosting, calculateSubscriptionGrossMargin, calculateSubscriptionCostPerSubscriber } from "./core/costing/subscription-costing.js";
export {
  calculateSubscriptionRevenueRetention,
  calculateSubscriptionMetrics,
  calculateSubscriptionMonthlyProjection,
  calculateSubscriptionProfitability,
  calculateSubscriptionBreakEvenSubscribers,
} from "./core/finance/subscription-finance.js";

export {
  normalizeSubscriptionEntitlements,
  evaluateSubscriptionFeatureAccess,
  evaluateSubscriptionSeatAllocation,
  evaluateSubscriptionUsageAllowance
} from "./core/entitlements/subscription-entitlements.js";
