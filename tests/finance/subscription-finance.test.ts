import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "../../src/core/factory/create-majik-subscription.js";
import { MajikSubscription } from "../../src/core/majik-subscription.js";
import { calculateSubscriptionBreakEvenSubscribers } from "../../src/core/finance/subscription-finance.js";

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
    expect(result.grossProfit?.toMajor()).toBe(600);
    expect(result.grossMargin).toBe(0.6);
    expect(result.netProfit?.toMajor()).toBe(1600);
  });
  it("round-trips Money values through the V1 JSON envelope", () => {
    const plan=createMajikSubscription({id:"starter",name:"Starter",category:"SaaS",pricing:{
      currency:"PHP",interval:{unit:"month",count:1},components:[{id:"base",name:"Base",kind:"fixed",amount:php(99)}]
    }});
    const restored=MajikSubscription.parseFromJSON(JSON.stringify(plan));
    const item=restored.metadata.pricing?.components[0];
    expect(item?.kind==="fixed"&&item.amount instanceof MajikMoney).toBe(true);
  });
  it("uses net recurring price adjustments and measured resource quantities in projections", () => {
    const plan = createMajikSubscription({
      id: "economics-plan", name: "Economics plan", category: "SaaS",
      pricing: {
        currency: "PHP", interval: { unit: "month", count: 1 },
        components: [
          { id: "monthly", name: "Monthly", kind: "fixed", amount: php(100) },
          { id: "setup", name: "Setup", kind: "fixed", amount: php(100), charge: "one-time" }
        ],
        adjustments: [
          { id: "monthly-discount", name: "Monthly discount", kind: "percentage", direction: "discount", rate: 0.1, scope: "recurring" },
          { id: "setup-discount", name: "Setup discount", kind: "fixed", direction: "discount", amount: php(10), scope: "one-time" }
        ]
      },
      costing: {
        currency: "PHP",
        components: [
          { id: "database", name: "Database", kind: "fixed", category: "database", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(100) },
          { id: "support", name: "Support", kind: "per-subscriber", category: "support", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(10) },
          { id: "storage", name: "Storage", kind: "measured-unit", category: "storage", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(1), unit: "GB-month", quantityKey: "storage-gb", quantityScope: "plan" },
          { id: "monitoring", name: "Monitoring", kind: "fixed", category: "monitoring", treatment: "operating-expense", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(20) },
          { id: "onboarding", name: "Onboarding", kind: "per-subscriber", category: "support", treatment: "cost-of-service", charge: "one-time", unitCost: php(10) }
        ]
      },
      planning: { forecasts: [{ month: "2027-01", activeSubscribers: 10, newSubscribers: 2, churnedSubscribers: 1 }] }
    });
    const result = plan.getMonthlyProjection("2027-01", { costQuantities: { "storage-gb": 50 } });
    expect(result.mrrPerSubscriber.toMajor()).toBe(90);
    expect(result.mrr.toMajor()).toBe(900);
    expect(result.oneTimeRevenue.toMajor()).toBe(180);
    expect(result.costEstimate.complete).toBe(true);
    expect(result.projectedCost.toMajor()).toBe(290);
    expect(result.costOfService.toMajor()).toBe(250);
    expect(result.oneTimeCost.toMajor()).toBe(20);
    expect(result.costPerSubscriber?.toMajor()).toBe(25);
    expect(result.grossProfit?.toMajor()).toBe(650);
    expect(result.grossMargin).toBeCloseTo(650 / 900);
    expect(result.contributionProfit?.toMajor()).toBe(750);
    expect(result.contributionMargin).toBeCloseTo(750 / 900);
    expect(result.operatingExpenses.toMajor()).toBe(20);
    expect(result.operatingProfit?.toMajor()).toBe(630);
    expect(result.operatingMargin).toBeCloseTo(630 / 900);
    expect(result.netProfit?.toMajor()).toBe(790);
  });

  it("requires measured resource usage in monthly projections", () => {
    const plan = createMajikSubscription({
      id: "measured-plan", name: "Measured", category: "SaaS",
      costing: { currency: "PHP", components: [
        { id: "storage", name: "Storage", kind: "measured-unit", category: "storage", interval: { unit: "month", count: 1 }, unitCost: php(2), unit: "GB", quantityKey: "storage", quantityScope: "plan" }
      ] },
      planning: { forecasts: [{ month: "2027-02", activeSubscribers: 1 }] }
    });
    expect(() => plan.getMonthlyProjection("2027-02")).toThrow(/measured costs never default to zero/i);
  });

  it("returns explicit incomplete profitability for an undefined shared allocation", () => {
    const plan = createMajikSubscription({
      id: "shared-plan", name: "Shared", category: "SaaS",
      pricing: { currency: "PHP", interval: { unit: "month", count: 1 }, components: [{ id: "base", name: "Base", kind: "fixed", amount: php(100) }] },
      costing: { currency: "PHP", components: [
        { id: "pool", name: "Shared pool", kind: "shared-pool", category: "database", attribution: "shared", allocationBasis: "subscriber-share", charge: "recurring" }
      ] },
      planning: { forecasts: [{ month: "2027-03", activeSubscribers: 1 }] }
    });
    const result = plan.getMonthlyProjection("2027-03", { sharedPools: {
      pool: { amount: php(1000), interval: { unit: "month", count: 1 }, numerator: 0, denominator: 0 }
    } });
    expect(result.costEstimate.complete).toBe(false);
    expect(result.grossProfit).toBeNull();
    expect(result.grossMargin).toBeNull();
    expect(result.netProfit).toBeNull();
    expect(plan.getCostOfService({
      sharedPools: {
        pool: { amount: php(1000), interval: { unit: "month", count: 1 }, numerator: 0, denominator: 0 }
      }
    })).toBeNull();
  });

  it("calculates break-even subscribers from explicit recurring unit assumptions", () => {
    expect(calculateSubscriptionBreakEvenSubscribers({
      fixedMonthlyCostOfService: php(1000),
      monthlyRevenuePerSubscriber: php(100),
      variableMonthlyCostPerSubscriber: php(25)
    })).toBe(14);
    expect(calculateSubscriptionBreakEvenSubscribers({
      fixedMonthlyCostOfService: php(1000),
      monthlyRevenuePerSubscriber: php(25),
      variableMonthlyCostPerSubscriber: php(25)
    })).toBeNull();
    expect(calculateSubscriptionBreakEvenSubscribers({
      fixedMonthlyCostOfService: php(0),
      monthlyRevenuePerSubscriber: php(100),
      variableMonthlyCostPerSubscriber: php(25)
    })).toBe(0);
  });

});
