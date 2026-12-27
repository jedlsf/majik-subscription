import type { MajikMoney } from "@thezelijah/majik-money";
/** Fixed or quantity-based cost input for delivering a subscription. */
export interface SubscriptionCostComponent { readonly id:string; readonly name:string; readonly kind:"fixed"|"per-subscriber"|"per-unit"; readonly unitCost:MajikMoney; readonly unit?:string; readonly quantity?:number }
/** Cost model in a single currency. */
export interface SubscriptionCosting { readonly currency:string; readonly components:readonly SubscriptionCostComponent[] }
/** Explicit multipliers used for a detached cost estimate. */
export interface SubscriptionCostEstimateInput { readonly subscribers?:number; readonly quantities?:Readonly<Record<string,number>> }
/** Estimated cost line items and totals; not an accounting ledger record. */
export interface SubscriptionCostEstimate { readonly currency:string; readonly lines:readonly {readonly id:string;readonly name:string;readonly quantity:number;readonly amount:MajikMoney}[]; readonly fixedTotal:MajikMoney; readonly variableTotal:MajikMoney; readonly total:MajikMoney }
