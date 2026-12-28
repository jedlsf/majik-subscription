/** JSON-compatible custom attribute values allowed on subscription plans. */
export type SubscriptionAttributeValue =
  | string
  | number
  | boolean
  | null
  | readonly SubscriptionAttributeValue[]
  | { readonly [key: string]: SubscriptionAttributeValue };
/** JSON-compatible, application-defined plan attributes. */
export type SubscriptionAttributes = Readonly<
  Record<string, SubscriptionAttributeValue>
>;
