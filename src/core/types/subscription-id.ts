declare const subscriptionIdBrand: unique symbol;
/** Stable caller-generated identifier for a subscription catalogue plan. */
export type SubscriptionId = string & {
  readonly [subscriptionIdBrand]: "SubscriptionId";
};
/** Validate and brand a caller-supplied subscription plan identifier. */
export function assertSubscriptionId(value: unknown): SubscriptionId {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.trim() !== value ||
    value.length > 128
  )
    throw new TypeError(
      "SubscriptionId must be a non-empty trimmed string of at most 128 characters.",
    );
  return value as SubscriptionId;
}
