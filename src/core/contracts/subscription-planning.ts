/** Canonical YYYY-MM period key used for subscriber planning. */
export type SubscriptionMonth =
  `${number}${number}${number}${number}-${number}${number}`;
/** Caller-supplied monthly subscriber and churn assumptions. */
export interface SubscriptionMonthlyForecast {
  readonly month: SubscriptionMonth;
  readonly activeSubscribers: number;
  readonly newSubscribers?: number;
  readonly churnedSubscribers?: number;
  readonly expectedChurnRate?: number;
}
/** Chronologically normalized monthly forecast collection. */
export interface SubscriptionPlanning {
  readonly forecasts: readonly SubscriptionMonthlyForecast[];
}
