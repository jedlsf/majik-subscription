import type { MajikSKUBaseJSON } from "@thezelijah/majik-sku/majik-sku";
import type { SubscriptionMetadata, SubscriptionSettings } from "./subscription-domain.js";
import type { SubscriptionId } from "../types/subscription-id.js";
import type { SubscriptionType } from "../constants/subscription.js";
/** Versioned MajikSubscription V1 wire envelope. Money values are canonical DTOs. */
export interface MajikSubscriptionJSON<TType extends string=SubscriptionType,TId extends string=SubscriptionId> {
  readonly schemaVersion:1; readonly baseSchemaVersion:1; readonly __type:"MajikSubscription"; readonly __object:"json";
  readonly id:TId; readonly slug:string; readonly name:string; readonly category:string; readonly type:TType; readonly status:SubscriptionSettings["status"];
  readonly timestamp:string; readonly last_update:string; readonly metadata:SubscriptionMetadata<TType>|Readonly<Record<string,unknown>>; readonly settings:SubscriptionSettings;
}
/** The shared MajikSKU base JSON contract used by subscription consumers. */
export type MajikSubscriptionBaseJSON<TType extends string,TId extends string> = MajikSKUBaseJSON<SubscriptionMetadata<TType>,SubscriptionSettings,TId>;
