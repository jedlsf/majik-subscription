import { MajikMoney } from "@thezelijah/majik-money";
import type { SubscriptionCostEstimate, SubscriptionCostEstimateInput, SubscriptionCosting } from "../contracts/subscription-costing.js";
import { cloneSubscriptionData } from "../utils/subscription-data.js";
/** Validate a cost model and ensure all component values use its currency. */
export function normalizeSubscriptionCosting(value:unknown):SubscriptionCosting{
 const input=cloneSubscriptionData(value,"costing") as SubscriptionCosting;if(!input||typeof input.currency!=="string"||!Array.isArray(input.components))throw new TypeError("costing must contain a currency and components array.");MajikMoney.zero(input.currency);if(input.components.length>250)throw new RangeError("costing exceeds 250 components.");
 const ids=new Set<string>();const components=input.components.map((v,i)=>{if(!v.id||!v.name||ids.has(v.id))throw new TypeError("Cost component "+i+" requires a unique ID and name.");ids.add(v.id);if(!["fixed","per-subscriber","per-unit"].includes(v.kind))throw new TypeError("Cost component kind is unsupported.");if(!(v.unitCost instanceof MajikMoney)||v.unitCost.currency.code!==input.currency||v.unitCost.toMinorBigInt()<0n)throw new TypeError("Cost component unitCost must be non-negative MajikMoney in "+input.currency+".");const quantity=v.quantity??1;if(!Number.isFinite(quantity)||quantity<0||quantity>1_000_000_000)throw new TypeError("Cost component quantity is invalid.");return {...v,quantity};});
 return {currency:input.currency,components};
}
/** Compute fixed and variable costs from explicit subscriber and measured-unit inputs. */
export function estimateSubscriptionCosting(costing:SubscriptionCosting,input:SubscriptionCostEstimateInput={}):SubscriptionCostEstimate{
 const plan=normalizeSubscriptionCosting(costing);const subscribers=input.subscribers??1;if(!Number.isFinite(subscribers)||subscribers<0||subscribers>1_000_000_000)throw new TypeError("subscribers must be finite and non-negative.");let fixed=MajikMoney.zero(plan.currency);let variable=MajikMoney.zero(plan.currency);
 const lines=plan.components.map(v=>{const multiplier=v.kind==="fixed"?1:v.kind==="per-subscriber"?subscribers:input.quantities?.[v.id]??0;if(!Number.isFinite(multiplier)||multiplier<0||multiplier>1_000_000_000)throw new TypeError("Cost quantity for "+v.id+" is invalid.");const quantity=multiplier*(v.quantity??1);const amount=v.unitCost.multiply(quantity);if(v.kind==="fixed")fixed=fixed.add(amount);else variable=variable.add(amount);return {id:v.id,name:v.name,quantity,amount};});
 return {currency:plan.currency,lines,fixedTotal:fixed,variableTotal:variable,total:fixed.add(variable)};
}
/** Calculate gross margin as a decimal fraction (0.25 means 25 percent). */
export function calculateSubscriptionGrossMargin(revenue:MajikMoney,cost:MajikMoney):number{if(revenue.currency.code!==cost.currency.code)throw new TypeError("Revenue and cost currencies must match.");return revenue.toMinorBigInt()===0n?0:revenue.subtract(cost).ratio(revenue);}
