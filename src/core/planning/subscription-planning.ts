import type {
  SubscriptionMonthlyForecast,
  SubscriptionPlanning,
  SubscriptionMonth,
} from "../contracts/subscription-planning.js";
import { cloneSubscriptionData } from "../utils/subscription-data.js";
function month(value: unknown): SubscriptionMonth {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value))
    throw new TypeError("Forecast month must use YYYY-MM.");
  return value as SubscriptionMonth;
}
/** Validate, deduplicate and sort a monthly subscriber forecast. */
export function normalizeSubscriptionPlanning(
  value: unknown,
): SubscriptionPlanning {
  const input = cloneSubscriptionData(
    value,
    "planning",
  ) as SubscriptionPlanning;
  if (
    !input ||
    !Array.isArray(input.forecasts) ||
    input.forecasts.length > 1200
  )
    throw new TypeError("planning.forecasts must be a bounded array.");
  const seen = new Set<string>();
  const forecasts = input.forecasts.map((v, i) => {
    const period = month(v.month);
    if (seen.has(period))
      throw new RangeError(
        "Duplicate subscriber forecast month " + period + ".",
      );
    seen.add(period);
    const active = v.activeSubscribers;
    const acquired = v.newSubscribers ?? 0;
    const churned = v.churnedSubscribers ?? 0;
    if (
      ![active, acquired, churned].every(
        (x) => Number.isFinite(x) && x >= 0 && x <= 1_000_000_000,
      )
    )
      throw new TypeError(
        "Forecast subscriber counts must be finite non-negative numbers (entry " +
          i +
          ").",
      );
    if (
      v.expectedChurnRate !== undefined &&
      (!Number.isFinite(v.expectedChurnRate) ||
        v.expectedChurnRate < 0 ||
        v.expectedChurnRate > 1)
    )
      throw new TypeError("expectedChurnRate must be between 0 and 1.");
    return {
      month: period,
      activeSubscribers: active,
      newSubscribers: acquired,
      churnedSubscribers: churned,
      ...(v.expectedChurnRate === undefined
        ? {}
        : { expectedChurnRate: v.expectedChurnRate }),
    };
  });
  forecasts.sort((a, b) => a.month.localeCompare(b.month));
  return { forecasts };
}
/** Insert or replace one forecast month and return a normalized planning object. */
export function setSubscriptionForecast(
  planning: SubscriptionPlanning,
  entry: SubscriptionMonthlyForecast,
): SubscriptionPlanning {
  return normalizeSubscriptionPlanning({
    forecasts: [
      ...planning.forecasts.filter((v) => v.month !== entry.month),
      entry,
    ],
  });
}
