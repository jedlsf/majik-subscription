import { MajikMoney } from "@thezelijah/majik-money";
import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";
import { isSubscriptionPlainRecord } from "./subscription-data.js";

/** Optional rules for validating a finite, non-negative or positive quantity. */
export interface SubscriptionQuantityOptions {
  /** Whether zero is accepted. Defaults to true. */
  readonly allowZero?: boolean;
  /** Require a safe integer rather than any finite decimal quantity. */
  readonly integer?: boolean;
  /** Upper bound; defaults to MAJIK_SUBSCRIPTION_LIMITS.maxQuantity. */
  readonly maximum?: number;
  /** Lower bound; defaults to zero or Number.MIN_VALUE based on allowZero. */
  readonly minimum?: number;
}

/** Assert that a value is a non-array object record. */
export function assertSubscriptionRecord(
  value: unknown,
  path: string,
  allowedKeys?: readonly string[],
): Record<string, unknown> {
  if (!isSubscriptionPlainRecord(value)) {
    throw new TypeError(path + " must be an object.");
  }
  if (allowedKeys !== undefined)
    assertSubscriptionKeys(value, allowedKeys, path);
  return value as Record<string, unknown>;
}

/** Reject unknown and symbol properties in a subscription-owned object. */
export function assertSubscriptionKeys(
  value: object,
  allowedKeys: readonly string[],
  path: string,
): void {
  const allowed = new Set(allowedKeys);
  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    throw new TypeError(path + " contains unreadable properties.");
  }
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      throw new TypeError(
        path + "." + String(key) + " is not a supported property.",
      );
    }
  }
}

/** Validate a non-empty, trimmed, bounded subscription string. */
export function assertSubscriptionString(
  value: unknown,
  path: string,
  maximumLength = 200,
): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.trim() !== value ||
    value.length > maximumLength
  ) {
    throw new TypeError(
      path +
        " must be a non-empty trimmed string within " +
        maximumLength +
        " characters.",
    );
  }
  return value;
}

/** Validate a bounded finite subscription quantity with optional integer semantics. */
export function assertSubscriptionQuantity(
  value: unknown,
  path: string,
  options: SubscriptionQuantityOptions = {},
): number {
  const allowZero = options.allowZero ?? true;
  const maximum = options.maximum ?? MAJIK_SUBSCRIPTION_LIMITS.maxQuantity;
  const minimum = options.minimum ?? (allowZero ? 0 : Number.MIN_VALUE);
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum ||
    (options.integer === true && !Number.isSafeInteger(value))
  ) {
    throw new TypeError(
      path +
        " must be a " +
        (allowZero ? "non-negative" : "positive") +
        (options.integer ? " safe integer" : " finite quantity") +
        " within the configured limit.",
    );
  }
  return value;
}

/** Validate a non-negative MajikMoney amount in the declared currency. */
export function assertSubscriptionMoney(
  value: unknown,
  currency: string,
  path: string,
  currencyContext = "subscription",
): MajikMoney {
  if (!(value instanceof MajikMoney))
    throw new TypeError(path + " must be a MajikMoney value.");
  if (value.currency.code !== currency) {
    throw new TypeError(
      path + " must use " + currencyContext + " currency " + currency + ".",
    );
  }
  if (value.toMinorBigInt() < 0n)
    throw new TypeError(path + " must not be negative.");
  return value;
}

/** Return whether a string uses the canonical YYYY-MM subscription month format. */
export function isSubscriptionMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Assert and narrow a canonical YYYY-MM subscription month. */
export function assertSubscriptionMonth(
  value: unknown,
  field = "Subscription month",
): string {
  if (!isSubscriptionMonth(value))
    throw new TypeError(field + " must use YYYY-MM.");
  return value;
}

/** Validated calendar interval used by billing, pricing and resource costing. */
export interface SubscriptionInterval {
  /** Unit used to measure the interval. */
  readonly unit: "day" | "week" | "month" | "year";
  /** Positive number of units in this interval. */
  readonly count: number;
}

/** Validate a shared day/week/month/year interval contract. */
export function assertSubscriptionInterval(
  value: unknown,
  path: string,
): SubscriptionInterval {
  const item = assertSubscriptionRecord(value, path, ["unit", "count"]);
  if (!["day", "week", "month", "year"].includes(String(item.unit))) {
    throw new TypeError(path + ".unit must be day, week, month or year.");
  }
  const count = assertSubscriptionQuantity(item.count, path + ".count", {
    allowZero: false,
    integer: true,
    minimum: 1,
    maximum: 1200,
  });
  return {
    unit: item.unit as SubscriptionInterval["unit"],
    count,
  };
}

/** Throw a consistently formatted domain validation error from any core module. */
export function failSubscriptionValidation(
  path: string,
  message: string,
): never {
  throw new TypeError(path + " " + message);
}
