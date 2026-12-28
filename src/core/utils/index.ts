/**
 * Curated public utility subpath for MajikSubscription.
 * Includes pure domain evaluators, safe data transforms and payload lifecycle helpers.
 */
export { assertSubscriptionId, isSubscriptionId } from "../types/subscription-id.js";
export type { SubscriptionId } from "../types/subscription-id.js";
export { normalizeSubscriptionPricing, quoteSubscriptionPricing, toMonthlyRecurringRevenue } from "../pricing/subscription-pricing.js";
export { normalizeSubscriptionEntitlements, evaluateSubscriptionFeatureAccess, evaluateSubscriptionSeatAllocation, evaluateSubscriptionUsageAllowance } from "../entitlements/subscription-entitlements.js";
export { normalizeSubscriptionCosting, estimateSubscriptionCosting, calculateSubscriptionGrossMargin, calculateSubscriptionCostPerSubscriber } from "../costing/subscription-costing.js";
export { normalizeSubscriptionPlanning, calculateSubscriptionSubscriberMovement, setSubscriptionForecast } from "../planning/subscription-planning.js";
export { getSubscriptionForecast, calculateSubscriptionRevenueRetention, calculateSubscriptionMetrics, calculateSubscriptionMonthlyProjection, calculateSubscriptionProfitability, calculateSubscriptionBreakEvenSubscribers } from "../finance/subscription-finance.js";
export { createMajikSubscription, createSubscription } from "../factory/create-majik-subscription.js";
export { cloneSubscriptionData, serializeSubscriptionData, deserializeSubscriptionData, mergeSubscriptionData } from "./subscription-data.js";
export {
  buildSubscriptionPayload, parseSubscriptionPayload, serializeSubscriptionPayload,
  inspectSubscriptionPayload, isSubscriptionPayload, upgradeSubscriptionPayload, migrateSubscriptionPayload,
} from "./payload.js";
export type { SubscriptionPayloadInspection, SubscriptionPayloadMigrator } from "./payload.js";
