import { describe, expect, it } from "vitest";
import { MajikSKU } from "@thezelijah/majik-sku/majik-sku";
import { MajikMoney } from "@thezelijah/majik-money";
import { MajikSubscription } from "../../src/core/majik-subscription.js";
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
    expect(() =>
      plan.update({
        metadata: {
          billing: { interval: { unit: "year", count: 1 } }
        }
      } as never)
    ).toThrow(/match billing/i);
    expect(plan.metadata).toBe(before);
  });
  it("preserves caller-supplied identifiers and supplies complete plan defaults", () => {
    const plan = createMajikSubscription({ id: "my-stable-plan", name: "Plan", category: "SaaS" });
    const literalId: "my-stable-plan" = plan.id;
    expect(literalId).toBe("my-stable-plan");
    expect(plan.id).toBe("my-stable-plan");
    expect(plan.metadata.billing.interval).toEqual({ unit: "month", count: 1 });
    expect(plan.metadata.costing.currency).toBe("PHP");
  });

  it("synchronizes an empty costing currency when pricing is added later", () => {
    const plan = createMajikSubscription({ id: "usd-plan", name: "USD plan", category: "SaaS" });
    plan.setPricing({
      currency: "USD",
      interval: { unit: "month", count: 1 },
      components: [{ id: "base", name: "Base", kind: "fixed", amount: MajikMoney.fromMajor(10, "USD") }]
    });
    expect(plan.metadata.costing.currency).toBe("USD");
    expect(plan.getMRR().currency.code).toBe("USD");
  });

  it("rejects a pricing currency change when configured cost components use another currency", () => {
    const plan = createMajikSubscription({
      id: "currency-plan",
      name: "Currency plan",
      category: "SaaS",
      pricing: { currency: "PHP", interval: { unit: "month", count: 1 }, components: [] },
      costing: {
        currency: "PHP",
        components: [{ id: "hosting", name: "Hosting", kind: "fixed", unitCost: MajikMoney.fromMajor(5, "PHP") }]
      }
    });
    const previous = plan.metadata;
    expect(() => plan.setPricing({
      currency: "USD",
      interval: { unit: "month", count: 1 },
      components: [{ id: "base", name: "Base", kind: "fixed", amount: MajikMoney.fromMajor(10, "USD") }]
    })).toThrow(/currencies must match/i);
    expect(plan.metadata).toBe(previous);
  });

  it("round-trips a literal __proto__ attribute without prototype pollution", () => {
    const attributes = JSON.parse('{"__proto__":{"polluted":true},"label":"safe"}');
    const plan = createMajikSubscription({
      id: "proto-safe",
      name: "Prototype safe",
      category: "SaaS",
      attributes
    });
    const restored = MajikSubscription.parseFromJSON(JSON.stringify(plan));
    expect(Object.prototype.hasOwnProperty.call(restored.metadata.attributes, "__proto__")).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("exposes the entitlement policy evaluators from a plan instance", () => {
    const plan = createMajikSubscription({
      id: "entitlement-plan",
      name: "Entitlement plan",
      category: "SaaS",
      entitlements: {
        features: [{ id: "sso", name: "Single sign-on", enabled: true }],
        seats: { included: 5, maximum: 10 },
        usage: [{ meterId: "storage", unit: "GB", includedUnits: 100, period: "month" }]
      }
    });
    expect(plan.getFeatureAccess("sso").allowed).toBe(true);
    expect(plan.getFeatureAccess("unknown").allowed).toBe(false);
    expect(plan.evaluateSeatAllocation(8).additionalSeats).toBe(3);
    expect(plan.evaluateSeatAllocation(11).allowed).toBe(false);
    expect(plan.evaluateUsageAllowance("storage", { consumedUnits: 80 }).remainingUnits).toBe(20);
  });

  it("does not execute accessors on factory input", () => {
    let calls=0;const input={id:"unsafe",name:"Unsafe",category:"SaaS"};
    Object.defineProperty(input,"description",{enumerable:true,get(){calls+=1;return "unsafe";}});
    expect(()=>createMajikSubscription(input)).toThrow();
    expect(calls).toBe(0);
  });
  it("preserves custom type and attribute generics through JSON round-trips", () => {
    type CustomAttributes = { readonly tier: "enterprise" };
    const plan = createMajikSubscription<"custom-saas", "custom-plan", CustomAttributes>({
      id: "custom-plan",
      name: "Custom plan",
      category: "SaaS",
      type: "custom-saas",
      attributes: { tier: "enterprise" }
    });
    const restored = MajikSubscription.parseFromJSON<"custom-saas", "custom-plan", CustomAttributes>(JSON.stringify(plan));
    const restoredType: "custom-saas" = restored.type;
    const restoredTier: "enterprise" = restored.metadata.attributes.tier;
    expect(restoredType).toBe("custom-saas");
    expect(restoredTier).toBe("enterprise");
  });

  it("returns a detached JSON snapshot and preserves nested Money serialization", () => {
    const plan = createMajikSubscription({
      id: "snapshot-plan",
      name: "Snapshot plan",
      category: "SaaS",
      pricing: {
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [{
          id: "base",
          name: "Base",
          kind: "fixed",
          amount: MajikMoney.fromMajor(500, "PHP")
        }]
      }
    });
    const snapshot = plan.toJSON();
    expect(snapshot.metadata).not.toBe(plan.metadata);
    expect(snapshot.metadata.pricing).not.toBe(plan.metadata.pricing);
    const component = snapshot.metadata.pricing?.components[0];
    expect(component?.kind).toBe("fixed");
    if (component?.kind === "fixed") expect(component.amount).toBeInstanceOf(MajikMoney);
    expect(JSON.stringify(snapshot)).toContain('"__type":"MajikMoney"');
    expect(MajikSubscription.parseFromJSON(JSON.stringify(snapshot)).getPriceQuote().total.toMajor()).toBe(500);
  });

  it("calculates MRR and ARR after recurring adjustments and before tax", () => {
    const plan = createMajikSubscription({
      id: "net-mrr",
      name: "Net MRR",
      category: "SaaS",
      pricing: {
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [{
          id: "recurring",
          name: "Recurring",
          kind: "fixed",
          amount: MajikMoney.fromMajor(100, "PHP")
        }],
        adjustments: [{
          id: "promotion",
          name: "Promotion",
          kind: "fixed",
          direction: "discount",
          amount: MajikMoney.fromMajor(10, "PHP"),
          scope: "recurring"
        }]
      }
    });

    expect(plan.getMRR().toMajor()).toBe(90);
    expect(plan.getARR().toMajor()).toBe(1080);
  });

  it("exposes Phase 3 resource costing and unit-economics convenience methods", () => {
    const plan = createMajikSubscription({
      id: "unit-economics",
      name: "Unit economics",
      category: "SaaS",
      pricing: {
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [{ id: "base", name: "Base", kind: "fixed", amount: MajikMoney.fromMajor(100, "PHP") }]
      },
      costing: {
        currency: "PHP",
        components: [
          { id: "hosting", name: "Hosting", kind: "fixed", category: "compute", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: MajikMoney.fromMajor(100, "PHP") },
          { id: "support", name: "Support", kind: "per-subscriber", category: "support", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: MajikMoney.fromMajor(5, "PHP") },
          { id: "monitoring", name: "Monitoring", kind: "fixed", category: "monitoring", treatment: "operating-expense", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: MajikMoney.fromMajor(10, "PHP") }
        ]
      },
      planning: { forecasts: [{ month: "2027-04", activeSubscribers: 10 }] }
    });

    expect(plan.getCostOfService({ subscribers: 10 })?.toMajor()).toBe(150);
    expect(plan.getCostPerSubscriber({ subscribers: 10 })?.toMajor()).toBe(15);
    expect(plan.getCostPerSubscriber()).toBeNull();
    expect(plan.getGrossProfit("2027-04")?.toMajor()).toBe(850);
    expect(plan.getGrossMargin("2027-04")).toBe(0.85);
    expect(plan.getContributionProfit("2027-04")?.toMajor()).toBe(950);
    expect(plan.getContributionMargin("2027-04")).toBe(0.95);
    expect(plan.getOperatingProfit("2027-04")?.toMajor()).toBe(840);
    expect(plan.getOperatingMargin("2027-04")).toBe(0.84);
    expect(plan.getBreakEvenSubscribers({
      fixedMonthlyCostOfService: MajikMoney.fromMajor(100, "PHP"),
      monthlyRevenuePerSubscriber: MajikMoney.fromMajor(100, "PHP"),
      variableMonthlyCostPerSubscriber: MajikMoney.fromMajor(5, "PHP")
    })).toBe(2);
  });

});
