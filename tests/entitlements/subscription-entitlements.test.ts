import { describe, expect, it } from "vitest";
import { normalizeSubscriptionEntitlements } from "../../src/core/entitlements/subscription-entitlements.js";

describe("subscription entitlements", () => {
  it("validates feature, seat and usage entitlements", () => {
    const result=normalizeSubscriptionEntitlements({
      features:[{id:"sso",name:"Single sign-on",enabled:true}],
      seats:{included:5,maximum:100},
      usage:[{meterId:"storage",unit:"GB",includedUnits:100,maximumUnits:500,period:"month"}]
    });
    expect(result.features[0]?.enabled).toBe(true);
    expect(result.seats?.included).toBe(5);
    expect(result.usage?.[0]?.includedUnits).toBe(100);
  });
  it("rejects duplicate feature identifiers", () => {
    expect(()=>normalizeSubscriptionEntitlements({features:[
      {id:"sso",name:"Single sign-on",enabled:true},{id:"sso",name:"SSO",enabled:false}
    ]})).toThrow(/duplicate/i);
  });
});
