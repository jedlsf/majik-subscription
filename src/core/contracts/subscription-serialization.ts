import type { MajikSKUBaseJSON } from "@thezelijah/majik-sku/majik-sku";
import type {
  SubscriptionMetadata,
  SubscriptionSettings,
} from "./subscription-domain.js";
import type { SubscriptionId } from "../types/subscription-id.js";
import type { SubscriptionType } from "../constants/subscription.js";
import type { SubscriptionAttributes } from "../types/subscription-attributes.js";
/**
 * Versioned MajikSubscription V1 envelope.
 *
 * The typed projection retains live MajikMoney instances. Their own toJSON()
 * methods emit canonical Money DTOs when the envelope is stringified.
 */
export interface MajikSubscriptionJSON<
  TType extends string = SubscriptionType,
  TId extends string = SubscriptionId,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
> extends MajikSKUBaseJSON<
  SubscriptionMetadata<TType, TAttributes>,
  SubscriptionSettings,
  TId
> {
  readonly schemaVersion: 1;
  readonly __type: "MajikSubscription";
}
/** The shared MajikSKU base JSON contract used by subscription consumers. */
export type MajikSubscriptionBaseJSON<
  TType extends string,
  TId extends string,
  TAttributes extends SubscriptionAttributes = SubscriptionAttributes,
> = MajikSKUBaseJSON<
  SubscriptionMetadata<TType, TAttributes>,
  SubscriptionSettings,
  TId
>;
