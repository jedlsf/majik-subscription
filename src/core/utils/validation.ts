import { MajikMoney } from "@thezelijah/majik-money";
import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";

export function failValidation(path: string, message: string): never {
  throw new TypeError(path + " " + message);
}
export function assertRecord(value: unknown, path: string, message = "must be an object.", allowedKeys?: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) failValidation(path, message);
  const record = value as Record<string, unknown>;
  if (allowedKeys !== undefined) assertAllowedKeys(record, path, allowedKeys);
  return record;
}
export function assertAllowedKeys(value: Record<string, unknown>, path: string, allowed: readonly string[]): void {
  const allowedSet = new Set(allowed);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowedSet.has(key)) failValidation(path + "." + String(key), "is not a supported property.");
  }
}
export function assertExactRecordKeys(value: unknown, path: string, required: readonly string[], optional: readonly string[] = []): asserts value is Record<string, unknown> {
  const record = assertRecord(value, path);
  const allowed = new Set([...required, ...optional]);
  for (const key of Reflect.ownKeys(record)) {
    if (typeof key !== "string" || !allowed.has(key)) failValidation(path + " contains unsupported property " + String(key) + ".");
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(record, key)) failValidation(path + "." + key, "is required.");
  }
}
export function assertTrimmedString(value: unknown, path: string, maximumLength = 200, message = "must be a non-empty trimmed string."): string {
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value || value.length > maximumLength) failValidation(path, message);
  return value;
}
export interface BoundedQuantityOptions {
  readonly maximum: number;
  readonly minimum?: number;
  readonly requireSafeInteger?: boolean;
  readonly message: string;
}
export function assertBoundedQuantity(value: unknown, path: string, options: BoundedQuantityOptions): number {
  const minimum = options.minimum ?? 0;
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > options.maximum ||
    (options.requireSafeInteger === true && !Number.isSafeInteger(value))) failValidation(path, options.message);
  return value;
}
export function assertMoneyCurrency(value: unknown, currency: string, path: string, owner: "pricing" | "costing"): MajikMoney {
  if (!(value instanceof MajikMoney)) failValidation(path, "must be a MajikMoney value.");
  if (value.currency.code !== currency) failValidation(path, "must use " + owner + " currency " + currency + ".");
  if (value.toMinorBigInt() < 0n) failValidation(path, "must not be negative.");
  return value;
}
export type SubscriptionIntervalUnit = "day" | "week" | "month" | "year";
export interface BillingIntervalValidationOptions {
  readonly strictKeys?: boolean;
  readonly recordMessage?: string;
  readonly unitMessage?: string;
  readonly quantityMessage?: string;
}
export function normalizeSubscriptionBillingInterval(value: unknown, path: string, options: BillingIntervalValidationOptions = {}): { readonly unit: SubscriptionIntervalUnit; readonly count: number } {
  const item = assertRecord(value, path, options.recordMessage ?? "must be an object.");
  if (options.strictKeys) assertAllowedKeys(item, path, ["unit", "count"]);
  if (!["day", "week", "month", "year"].includes(String(item.unit))) failValidation(path + ".unit", options.unitMessage ?? "is unsupported.");
  const count = assertBoundedQuantity(item.count, path + ".count", {
    maximum: MAJIK_SUBSCRIPTION_LIMITS.maxQuantity,
    minimum: 1,
    message: options.quantityMessage ?? "must be a finite positive quantity.",
  });
  if (!Number.isSafeInteger(count) || count > 1200) failValidation(path + ".count", "must be a positive safe integer <= 1200.");
  return { unit: item.unit as SubscriptionIntervalUnit, count };
}
