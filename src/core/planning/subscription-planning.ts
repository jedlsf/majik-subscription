import type {
  SubscriptionMonthlyForecast,
  SubscriptionPlanning,
  SubscriptionMonth,
  SubscriptionSubscriberMovement,
} from "../contracts/subscription-planning.js";
import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";
import { cloneSubscriptionData } from "../utils/subscription-data.js";

function month(value: unknown): SubscriptionMonth {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value))
    throw new TypeError("Forecast month must use YYYY-MM.");
  return value as SubscriptionMonth;
}

function subscriberCount(value: unknown, path: string): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAJIK_SUBSCRIPTION_LIMITS.maxQuantity
  ) {
    throw new TypeError(
      path + " must be a bounded non-negative safe integer subscriber count.",
    );
  }
  return value;
}

function averageCount(value: unknown, path: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAJIK_SUBSCRIPTION_LIMITS.maxQuantity
  ) {
    throw new TypeError(path + " must be a bounded non-negative number.");
  }
  return value;
}

function normalizeForecast(
  value: unknown,
  index: number,
): SubscriptionMonthlyForecast {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new TypeError("planning.forecasts[" + index + "] must be an object.");
  const entry = value as SubscriptionMonthlyForecast;
  const path = "planning.forecasts[" + index + "]";
  const period = month(entry.month);
  const starting =
    entry.startingSubscribers === undefined
      ? undefined
      : subscriberCount(entry.startingSubscribers, path + ".startingSubscribers");
  const acquired =
    entry.newSubscribers === undefined
      ? 0
      : subscriberCount(entry.newSubscribers, path + ".newSubscribers");
  const suppliedChurn =
    entry.churnedSubscribers === undefined
      ? undefined
      : subscriberCount(entry.churnedSubscribers, path + ".churnedSubscribers");
  const legacyAverage =
    entry.activeSubscribers === undefined
      ? undefined
      : averageCount(entry.activeSubscribers, path + ".activeSubscribers");
  const suppliedAverage =
    entry.averageActiveSubscribers === undefined
      ? undefined
      : averageCount(
          entry.averageActiveSubscribers,
          path + ".averageActiveSubscribers",
        );

  if (
    legacyAverage !== undefined &&
    suppliedAverage !== undefined &&
    legacyAverage !== suppliedAverage
  ) {
    throw new TypeError(
      path + ".activeSubscribers and averageActiveSubscribers must match when both are supplied.",
    );
  }
  if (starting === undefined && legacyAverage === undefined && suppliedAverage === undefined) {
    throw new TypeError(
      path + " must provide startingSubscribers or an average active subscriber count.",
    );
  }

  let expectedChurnRate: number | undefined;
  if (entry.expectedChurnRate !== undefined) {
    if (
      !Number.isFinite(entry.expectedChurnRate) ||
      entry.expectedChurnRate < 0 ||
      entry.expectedChurnRate > 1
    ) {
      throw new TypeError(
        path + ".expectedChurnRate must be between 0 and 1.",
      );
    }
    expectedChurnRate = entry.expectedChurnRate;
  }

  const churned =
    suppliedChurn ??
    (starting !== undefined && expectedChurnRate !== undefined
      ? Math.round(starting * expectedChurnRate)
      : 0);

  if (starting !== undefined) {
    if (churned > starting)
      throw new RangeError(path + ".churnedSubscribers cannot exceed startingSubscribers.");
    const ending = starting + acquired - churned;
    if (
      !Number.isSafeInteger(ending) ||
      ending < 0 ||
      ending > MAJIK_SUBSCRIPTION_LIMITS.maxQuantity
    ) {
      throw new RangeError(
        path + " produces an ending subscriber count outside the supported range.",
      );
    }
  }

  return {
    month: period,
    ...(starting === undefined ? {} : { startingSubscribers: starting }),
    newSubscribers: acquired,
    churnedSubscribers: churned,
    ...(legacyAverage === undefined ? {} : { activeSubscribers: legacyAverage }),
    ...(suppliedAverage === undefined
      ? {}
      : { averageActiveSubscribers: suppliedAverage }),
    ...(expectedChurnRate === undefined ? {} : { expectedChurnRate }),
  };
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
    input.forecasts.length > MAJIK_SUBSCRIPTION_LIMITS.forecasts
  ) {
    throw new TypeError("planning.forecasts must be a bounded array.");
  }
  const seen = new Set<string>();
  const forecasts = input.forecasts.map((entry, index) => {
    const normalized = normalizeForecast(entry, index);
    if (seen.has(normalized.month))
      throw new RangeError(
        "Duplicate subscriber forecast month " + normalized.month + ".",
      );
    seen.add(normalized.month);
    return normalized;
  });
  forecasts.sort((a, b) => a.month.localeCompare(b.month));
  return { forecasts };
}

/**
 * Derive the opening, acquired, churned, average and ending subscriber counts.
 * The default average assumes subscriber additions and losses occur evenly
 * through the period; callers may supply a more accurate average directly.
 */
export function calculateSubscriptionSubscriberMovement(
  forecast: SubscriptionMonthlyForecast,
): SubscriptionSubscriberMovement {
  const normalized = normalizeForecast(forecast, 0);
  const starting = normalized.startingSubscribers;
  const acquired = normalized.newSubscribers ?? 0;
  const churned = normalized.churnedSubscribers ?? 0;
  const ending =
    starting === undefined ? null : starting + acquired - churned;
  const average =
    normalized.averageActiveSubscribers ??
    normalized.activeSubscribers ??
    (starting === undefined ? 0 : ((starting + ending!) / 2));
  const averageBasis =
    normalized.averageActiveSubscribers !== undefined
      ? "caller-supplied"
      : normalized.activeSubscribers !== undefined
        ? "legacy-activeSubscribers"
        : "opening-closing-average";
  return {
    month: normalized.month,
    basis: starting === undefined ? "average-only" : "explicit-movement",
    startingSubscribers: starting ?? null,
    newSubscribers: acquired,
    churnedSubscribers: churned,
    averageActiveSubscribers: average,
    endingSubscribers: ending,
    logoChurnRate:
      starting === undefined || starting === 0 ? null : churned / starting,
    subscriberGrowthRate:
      starting === undefined || starting === 0
        ? null
        : ((ending! - starting) / starting),
    averageActiveSubscribersBasis: averageBasis,
    ...(normalized.expectedChurnRate === undefined
      ? {}
      : { expectedChurnRate: normalized.expectedChurnRate }),
  };
}

/** Insert or replace one forecast month and return a normalized planning object. */
export function setSubscriptionForecast(
  planning: SubscriptionPlanning,
  entry: SubscriptionMonthlyForecast,
): SubscriptionPlanning {
  return normalizeSubscriptionPlanning({
    forecasts: [
      ...planning.forecasts.filter((value) => value.month !== entry.month),
      entry,
    ],
  });
}
