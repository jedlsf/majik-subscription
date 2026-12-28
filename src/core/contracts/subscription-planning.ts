/** Canonical YYYY-MM period key used for subscriber planning. */
export type SubscriptionMonth =
  `${number}${number}${number}${number}-${number}${number}`;

/**
 * Caller-supplied subscriber movement and average-balance assumptions for one month.
 *
 * New forecasts should provide startingSubscribers, newSubscribers and
 * churnedSubscribers. averageActiveSubscribers may be supplied when a better
 * intra-period average is known; otherwise it is derived from opening and
 * ending balances. The legacy activeSubscribers field remains accepted as an
 * average-balance alias for V1 compatibility.
 */
export interface SubscriptionMonthlyForecast {
  readonly month: SubscriptionMonth;
  /** @deprecated Use averageActiveSubscribers or explicit subscriber movements. */
  readonly activeSubscribers?: number;
  /** Active subscriber count at the beginning of the period. */
  readonly startingSubscribers?: number;
  /** Subscribers acquired during the period. Defaults to zero. */
  readonly newSubscribers?: number;
  /** Subscribers lost during the period. Defaults to zero unless derived from expectedChurnRate. */
  readonly churnedSubscribers?: number;
  /** Caller-supplied average active subscriber count for the period. */
  readonly averageActiveSubscribers?: number;
  /** Expected logo churn assumption, applied to startingSubscribers when no churn count is supplied. */
  readonly expectedChurnRate?: number;
}

/** Basis and derived subscriber movement for one forecast period. */
export interface SubscriptionSubscriberMovement {
  readonly month: SubscriptionMonth;
  readonly basis: "explicit-movement" | "average-only";
  readonly startingSubscribers: number | null;
  readonly newSubscribers: number;
  readonly churnedSubscribers: number;
  readonly averageActiveSubscribers: number;
  readonly endingSubscribers: number | null;
  readonly logoChurnRate: number | null;
  readonly subscriberGrowthRate: number | null;
  readonly averageActiveSubscribersBasis:
    | "caller-supplied"
    | "opening-closing-average"
    | "legacy-activeSubscribers";
  readonly expectedChurnRate?: number;
}

/** Chronologically normalized monthly subscriber forecast collection. */
export interface SubscriptionPlanning {
  readonly forecasts: readonly SubscriptionMonthlyForecast[];
}
