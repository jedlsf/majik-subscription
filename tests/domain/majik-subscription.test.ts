import { describe, expect, it } from "vitest";
import { MajikSKU } from "@thezelijah/majik-sku/majik-sku";
import { createMajikSubscription } from "../../src/core/factory/create-majik-subscription.js";
import { SubscriptionStatus, SubscriptionVisibility } from "../../src/core/constants/subscription.js";

describe("MajikSubscription", () => {
  it("extends MajikSKU and defaults to a private draft plan", () => {
    const plan=createMajikSubscription({id:"starter",name:"Starter",category:"SaaS"});
    expect(plan).toBeInstanceOf(MajikSKU);
    expect(plan.status).toBe(SubscriptionStatus.DRAFT);
    expect(plan.visibility).toBe(SubscriptionVisibility.PRIVATE);
    expect(plan.id).toBe("starter");
  });
  it("rejects a conflicting billing interval update and rolls back", () => {
    const plan=createMajikSubscription({id:"monthly",name:"Monthly",category:"SaaS",pricing:{currency:"PHP",interval:{unit:"month",count:1},components:[]}});
    const before=plan.metadata;
    expect(()=>plan.update({metadata:{billing:{interval:{unit:"year",count:1}}} as never)).toThrow(/match billing/i);
    expect(plan.metadata).toBe(before);
  });
  it("does not execute accessors on factory input", () => {
    let calls=0;const input={id:"unsafe",name:"Unsafe",category:"SaaS"};
    Object.defineProperty(input,"description",{enumerable:true,get(){calls+=1;return "unsafe";}});
    expect(()=>createMajikSubscription(input)).toThrow();
    expect(calls).toBe(0);
  });
});
