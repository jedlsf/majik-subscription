import type { SubscriptionEntitlements } from "../contracts/subscription-entitlements.js";
import { cloneSubscriptionData } from "../utils/subscription-data.js";
/** Validate and return a detached feature, seat and usage entitlement definition. */
export function normalizeSubscriptionEntitlements(value:unknown):SubscriptionEntitlements{
 const input=cloneSubscriptionData(value,"entitlements") as SubscriptionEntitlements;if(!input||!Array.isArray(input.features)||input.features.length>500)throw new TypeError("entitlements.features must be a bounded array.");
 const ids=new Set<string>();const features=input.features.map((v,i)=>{if(!v.id||!v.name||typeof v.enabled!=="boolean")throw new TypeError("entitlements.features["+i+"] is invalid.");if(ids.has(v.id))throw new RangeError("Duplicate feature entitlement ID "+v.id+".");ids.add(v.id);return {...v};});
 let seats=input.seats;if(seats!==undefined){if(!Number.isSafeInteger(seats.included)||seats.included<0||(seats.maximum!==undefined&&(!Number.isSafeInteger(seats.maximum)||seats.maximum<seats.included)))throw new TypeError("Seat entitlements are invalid.");seats={...seats};}
 const usage=input.usage?.map((v,i)=>{if(!v.meterId||!v.unit||!["day","week","month","year"].includes(v.period))throw new TypeError("entitlements.usage["+i+"] is invalid.");if(!Number.isFinite(v.includedUnits)||v.includedUnits<0||(v.maximumUnits!==undefined&&(!Number.isFinite(v.maximumUnits)||v.maximumUnits<v.includedUnits)))throw new TypeError("Usage entitlement limits are invalid.");if(v.rollover&&(!Number.isFinite(v.rollover.maximumCarryoverUnits)||v.rollover.maximumCarryoverUnits<0))throw new TypeError("Usage entitlement rollover is invalid.");return {...v};});
 if(usage&&new Set(usage.map(v=>v.meterId)).size!==usage.length)throw new RangeError("Usage entitlement meter IDs must be unique.");
 return {features,...(seats===undefined?{}:{seats}),...(usage===undefined?{}:{usage})};
}
