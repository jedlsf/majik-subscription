import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "../../src/core/factory/create-majik-subscription.js";
import { MajikSubscription } from "../../src/core/majik-subscription.js";

const php=(value:number)=>MajikMoney.fromMajor(value,"PHP");

describe("subscription plan financial modelling", () => {
  it("derives MRR, ARR, one-time revenue, cost and profit from supplied assumptions", () => {
    const plan=createMajikSubscription({
      id:"professional",name:"Professional",category:"SaaS",
      pricing:{currency:"PHP",interval:{unit:"month",count:1},components:[
        {id:"base",name:"Base",kind:"fixed",amount:php(100)},
        {id:"setup",name:"Setup",kind:"fixed",amount:php(500),charge:"one-time"}
      ]},
      costing:{currency:"PHP",components:[
        {id:"hosting",name:"Hosting",kind:"fixed",unitCost:php(200)},
        {id:"support",name:"Support",kind:"per-subscriber",unitCost:php(20)}
      ]},
      planning:{forecasts:[{month:"2026-12",activeSubscribers:10,newSubscribers:2,churnedSubscribers:1}]}
    });
    const result=plan.getMonthlyProjection("2026-12");
    expect(result.mrr.toMajor()).toBe(1000);
    expect(result.arr.toMajor()).toBe(12000);
    expect(result.oneTimeRevenue.toMajor()).toBe(1000);
    expect(result.grossRevenue.toMajor()).toBe(2000);
    expect(result.projectedCost.toMajor()).toBe(400);
    expect(result.grossProfit.toMajor()).toBe(1600);
    expect(result.grossMargin).toBe(0.8);
  });
  it("round-trips Money values through the V1 JSON envelope", () => {
    const plan=createMajikSubscription({id:"starter",name:"Starter",category:"SaaS",pricing:{
      currency:"PHP",interval:{unit:"month",count:1},components:[{id:"base",name:"Base",kind:"fixed",amount:php(99)}]
    }});
    const restored=MajikSubscription.parseFromJSON(JSON.stringify(plan));
    const item=restored.metadata.pricing?.components[0];
    expect(item?.kind==="fixed"&&item.amount instanceof MajikMoney).toBe(true);
  });
});
