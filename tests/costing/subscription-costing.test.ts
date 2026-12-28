import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  calculateSubscriptionCostPerSubscriber,
  estimateSubscriptionCosting,
  normalizeSubscriptionCosting
} from "../../src/core/costing/subscription-costing.js";

const php = (amount: number) => MajikMoney.fromMajor(amount, "PHP");

describe("subscription resource costing", () => {
  it("normalizes resource categories, intervals, quantities and separate financial treatments", () => {
    const result = estimateSubscriptionCosting({
      currency: "PHP",
      components: [
        { id: "database", name: "Primary database", kind: "fixed", category: "database", treatment: "cost-of-service", attribution: "direct", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(1500) },
        { id: "support", name: "Support", kind: "per-subscriber", category: "support", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(20) },
        { id: "storage", name: "Object storage", kind: "measured-unit", category: "storage", treatment: "cost-of-service", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(12), unit: "GB-month", quantityKey: "storage-gb", quantityScope: "plan" },
        { id: "monitoring", name: "Monitoring", kind: "fixed", category: "monitoring", treatment: "operating-expense", charge: "recurring", interval: { unit: "month", count: 1 }, unitCost: php(300) },
        { id: "setup", name: "Provisioning", kind: "per-subscriber", category: "compute", treatment: "cost-of-service", charge: "one-time", unitCost: php(50) },
        { id: "security-pool", name: "Shared security pool", kind: "shared-pool", category: "waf", treatment: "cost-of-service", attribution: "shared", charge: "recurring", allocationBasis: "usage-share", behavior: "variable" }
      ]
    }, {
      subscribers: 3,
      newSubscribers: 2,
      quantities: { "storage-gb": 10 },
      sharedPools: {
        "security-pool": { amount: php(1000), interval: { unit: "month", count: 1 }, numerator: 1, denominator: 4 }
      }
    });

    expect(result.complete).toBe(true);
    expect(result.recurringTotal.toMajor()).toBe(2230);
    expect(result.oneTimeTotal.toMajor()).toBe(100);
    expect(result.directTotal.toMajor()).toBe(2080);
    expect(result.allocatedTotal.toMajor()).toBe(250);
    expect(result.costOfServiceTotal.toMajor()).toBe(2030);
    expect(result.operatingExpenseTotal.toMajor()).toBe(300);
    expect(result.total.toMajor()).toBe(2330);
    expect(result.lines.find(line => line.id === "security-pool")?.allocation?.share).toBe(0.25);
    expect(result.lines.find(line => line.id === "storage")?.unit).toBe("GB-month");
  });

  it("normalizes annual recurring rates to monthly equivalents", () => {
    const result = estimateSubscriptionCosting({
      currency: "PHP",
      components: [{
        id: "license", name: "Annual licence", kind: "fixed", category: "licence",
        charge: "recurring", interval: { unit: "year", count: 1 }, unitCost: php(1200)
      }]
    });
    expect(result.lines[0]?.amount?.toMajor()).toBe(1200);
    expect(result.lines[0]?.monthlyAmount?.toMajor()).toBe(100);
    expect(result.recurringTotal.toMajor()).toBe(100);
  });

  it("supports per-subscriber measured quantities and volume or graduated tiers", () => {
    const costing = {
      currency: "PHP",
      components: [
        { id: "storage", name: "Storage", kind: "measured-unit" as const, category: "storage", charge: "recurring" as const, interval: { unit: "month" as const, count: 1 }, unitCost: php(2), unit: "GB", quantityKey: "storage", quantityScope: "per-subscriber" as const },
        { id: "waf-volume", name: "WAF volume", kind: "tiered" as const, category: "waf", charge: "recurring" as const, interval: { unit: "month" as const, count: 1 }, mode: "volume" as const, unit: "million requests", quantityKey: "waf", quantityScope: "plan" as const, tiers: [{ upToQuantity: 10, unitCost: php(5) }, { upToQuantity: null, unitCost: php(4) }] },
        { id: "egress-graduated", name: "Egress", kind: "tiered" as const, category: "network", charge: "recurring" as const, interval: { unit: "month" as const, count: 1 }, mode: "graduated" as const, unit: "GB", quantityKey: "egress", quantityScope: "plan" as const, tiers: [{ upToQuantity: 10, unitCost: php(5) }, { upToQuantity: null, unitCost: php(4) }] }
      ]
    };
    const result = estimateSubscriptionCosting(costing, { subscribers: 3, quantities: { storage: 2, waf: 15, egress: 15 } });
    expect(result.lines[0]?.quantity).toBe(6);
    expect(result.lines[1]?.amount?.toMajor()).toBe(60);
    expect(result.lines[2]?.amount?.toMajor()).toBe(70);
    expect(result.total.toMajor()).toBe(142);
  });

  it("requires every measured quantity instead of silently treating missing usage as zero", () => {
    const costing = normalizeSubscriptionCosting({
      currency: "PHP",
      components: [{
        id: "storage", name: "Storage", kind: "measured-unit", category: "storage",
        interval: { unit: "month", count: 1 }, unitCost: php(1),
        unit: "GB", quantityKey: "storage-gb", quantityScope: "plan"
      }]
    });
    expect(() => estimateSubscriptionCosting(costing)).toThrow(/is required.*measured costs never default to zero/i);
    expect(() => estimateSubscriptionCosting(costing, { quantities: { typo: 2, "storage-gb": 2 } }))
      .toThrow(/does not match a configured measured cost quantity key/i);
  });

  it("reports a zero-denominator shared pool as an undefined allocation", () => {
    const result = estimateSubscriptionCosting({
      currency: "PHP",
      components: [{
        id: "pool", name: "Shared database", kind: "shared-pool", category: "database",
        attribution: "shared", allocationBasis: "subscriber-share", charge: "recurring"
      }]
    }, {
      sharedPools: {
        pool: { amount: php(1000), interval: { unit: "month", count: 1 }, numerator: 0, denominator: 0 }
      }
    });
    expect(result.complete).toBe(false);
    expect(result.unallocatedSharedLineIds).toEqual(["pool"]);
    expect(result.lines[0]?.amount).toBeNull();
    expect(result.total.toMajor()).toBe(0);
    expect(calculateSubscriptionCostPerSubscriber(result, 10)).toBeNull();
  });

  it("uses new subscribers for one-time per-subscriber resources", () => {
    const result = estimateSubscriptionCosting({
      currency: "PHP",
      components: [{ id: "setup", name: "Setup", kind: "per-subscriber", category: "compute", charge: "one-time", unitCost: php(75) }]
    }, { subscribers: 100, newSubscribers: 4 });
    expect(result.oneTimeTotal.toMajor()).toBe(300);
    expect(result.recurringTotal.toMajor()).toBe(0);
  });

  it("upgrades legacy per-unit components and rejects currency mismatches", () => {
    const normalized = normalizeSubscriptionCosting({
      currency: "PHP",
      components: [{ id: "api", name: "API", kind: "per-unit", unitCost: php(2), unit: "request" }]
    });
    expect(normalized.components[0]?.kind).toBe("measured-unit");
    expect(() => estimateSubscriptionCosting(normalized, { quantities: { api: 5 } })).not.toThrow();
    expect(() => normalizeSubscriptionCosting({
      currency: "PHP",
      components: [{ id: "bad", name: "Bad", kind: "fixed", unitCost: MajikMoney.fromMajor(1, "USD") }]
    })).toThrow(/costing currency/i);
  });

  it("omits explicitly undefined optional estimate inputs and rejects accessors without executing them", () => {
    const costing = {
      currency: "PHP",
      components: [{ id: "hosting", name: "Hosting", kind: "fixed" as const, unitCost: php(100) }]
    };
    const explicitUndefined = {
      subscribers: undefined,
      newSubscribers: undefined,
      quantities: undefined,
      sharedPools: undefined
    };
    expect(estimateSubscriptionCosting(costing, explicitUndefined).total.toMajor()).toBe(100);

    let calls = 0;
    const hostile: Record<string, unknown> = {};
    Object.defineProperty(hostile, "quantities", {
      enumerable: true,
      get() {
        calls += 1;
        return {};
      }
    });
    expect(() => estimateSubscriptionCosting(costing, hostile as never)).toThrow(/own data property/i);
    expect(calls).toBe(0);
  });
});
