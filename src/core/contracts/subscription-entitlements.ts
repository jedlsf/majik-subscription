/** Feature or capability included in a subscription plan. */
export interface SubscriptionFeatureEntitlement { readonly id:string; readonly name:string; readonly enabled:boolean; readonly description?:string }
/** Usage allowance and limit for one metered resource. */
export interface SubscriptionUsageEntitlement { readonly meterId:string; readonly unit:string; readonly includedUnits:number; readonly maximumUnits?:number; readonly period:"day"|"week"|"month"|"year"; readonly rollover?:{readonly maximumCarryoverUnits:number} }
/** Seat allocation for team, workspace or organization plans. */
export interface SubscriptionSeatEntitlement { readonly included:number; readonly maximum?:number }
/** Descriptive feature flags and capacity limits granted by a plan. */
export interface SubscriptionEntitlements { readonly features:readonly SubscriptionFeatureEntitlement[]; readonly seats?:SubscriptionSeatEntitlement; readonly usage?:readonly SubscriptionUsageEntitlement[] }
