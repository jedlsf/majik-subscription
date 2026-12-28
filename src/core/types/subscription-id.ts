declare const subscriptionIdBrand: unique symbol;
/** Stable caller-generated identifier for a subscription catalogue plan. */
export type SubscriptionId = string & {
  readonly [subscriptionIdBrand]: "SubscriptionId";
};
/** Return whether a value is a valid caller-supplied subscription plan identifier. */
export function isSubscriptionId(value: unknown): value is SubscriptionId {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.trim() === value &&
    value.length <= 128
  );
}

/** Validate and brand a caller-supplied subscription plan identifier. */
export function assertSubscriptionId(value: unknown): SubscriptionId {
  if (!isSubscriptionId(value)) {
    throw new TypeError(
      "SubscriptionId must be a non-empty trimmed string of at most 128 characters.",
    );
  }
  return value;
}
