import { describe, expect, it } from "vitest";
import {
  normalizeSubscriptionEntitlements,
  evaluateSubscriptionFeatureAccess,
  evaluateSubscriptionSeatAllocation,
  evaluateSubscriptionUsageAllowance
} from "../../src/core/entitlements/subscription-entitlements.js";
import type { SubscriptionEntitlements } from "../../src/core/contracts/subscription-entitlements.js";

describe("subscription entitlements", () => {
  it("normalizes feature, seat and usage entitlement definitions", () => {
    const result = normalizeSubscriptionEntitlements({
      features: [{ id: "sso", name: "Single sign-on", enabled: true }],
      seats: { included: 5, maximum: 100 },
      usage: [{
        meterId: "storage",
        unit: "GB",
        includedUnits: 100,
        maximumUnits: 500,
        period: "month",
        rollover: { maximumCarryoverUnits: 25 }
      }]
    });
    expect(result.features[0]?.enabled).toBe(true);
    expect(result.seats?.included).toBe(5);
    expect(result.usage?.[0]?.includedUnits).toBe(100);
    expect(result.usage?.[0]?.rollover?.maximumCarryoverUnits).toBe(25);
  });

  it("rejects duplicate feature identifiers and duplicate usage meters", () => {
    expect(() => normalizeSubscriptionEntitlements({
      features: [
        { id: "sso", name: "Single sign-on", enabled: true },
        { id: "sso", name: "SSO", enabled: false }
      ]
    })).toThrow(/duplicate/i);
    expect(() => normalizeSubscriptionEntitlements({
      features: [],
      usage: [
        { meterId: "storage", unit: "GB", includedUnits: 10, period: "month" },
        { meterId: "storage", unit: "GB", includedUnits: 20, period: "month" }
      ]
    })).toThrow(/duplicate/i);
  });

  it("rejects malformed bounds and unsupported fields", () => {
    expect(() => normalizeSubscriptionEntitlements({
      features: [],
      seats: { included: 10, maximum: 5 }
    })).toThrow(/greater than or equal/i);
    expect(() => normalizeSubscriptionEntitlements({
      features: [],
      usage: [{
        meterId: "api",
        unit: "request",
        includedUnits: 100,
        maximumUnits: 50,
        period: "day"
      }]
    })).toThrow(/greater than or equal/i);
    expect(() => normalizeSubscriptionEntitlements({
      features: [],
      usage: [{
        meterId: "api",
        unit: "request",
        includedUnits: 100,
        period: "day",
        rollover: { maximumCarryoverUnits: -1 }
      }]
    })).toThrow(/non-negative/i);
    expect(() => normalizeSubscriptionEntitlements({
      features: [],
      unsupported: true
    } as never)).toThrow(/not a supported property/i);
  });

  it("does not execute accessors while normalizing entitlement data", () => {
    let calls = 0;
    const feature = { id: "sso", name: "Single sign-on", enabled: true };
    Object.defineProperty(feature, "description", {
      enumerable: true,
      get() {
        calls += 1;
        return "Sensitive getter";
      }
    });
    expect(() => normalizeSubscriptionEntitlements({ features: [feature] })).toThrow(/data property/i);
    expect(calls).toBe(0);
  });

  it("evaluates enabled, disabled and unconfigured features with a fail-closed default", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [
        { id: "sso", name: "Single sign-on", enabled: true },
        { id: "audit-log", name: "Audit log", enabled: false }
      ]
    };
    expect(evaluateSubscriptionFeatureAccess(entitlements, "sso")).toMatchObject({
      configured: true, enabled: true, allowed: true, reason: "enabled"
    });
    expect(evaluateSubscriptionFeatureAccess(entitlements, "audit-log")).toMatchObject({
      configured: true, enabled: false, allowed: false, reason: "disabled"
    });
    expect(evaluateSubscriptionFeatureAccess(entitlements, "custom-domain")).toMatchObject({
      configured: false, enabled: false, allowed: false, reason: "not-configured"
    });
  });

  it("evaluates included seats, additional seats and hard maximums", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      seats: { included: 5, maximum: 8 }
    };
    expect(evaluateSubscriptionSeatAllocation(entitlements, 4)).toMatchObject({
      configured: true,
      includedSeatsUsed: 4,
      remainingIncludedSeats: 1,
      additionalSeats: 0,
      remainingMaximumSeats: 4,
      allowed: true
    });
    expect(evaluateSubscriptionSeatAllocation(entitlements, 7)).toMatchObject({
      includedSeatsUsed: 5,
      additionalSeats: 2,
      remainingIncludedSeats: 0,
      excessSeats: 0,
      allowed: true
    });
    expect(evaluateSubscriptionSeatAllocation(entitlements, 9)).toMatchObject({
      excessSeats: 1,
      remainingMaximumSeats: 0,
      allowed: false,
      reason: "maximum-exceeded"
    });
  });

  it("fails closed for an unconfigured seat policy and treats an omitted maximum as uncapped", () => {
    expect(evaluateSubscriptionSeatAllocation({ features: [] }, 1)).toMatchObject({
      configured: false, allowed: false, reason: "not-configured"
    });
    expect(evaluateSubscriptionSeatAllocation({
      features: [],
      seats: { included: 2 }
    }, 100)).toMatchObject({
      configured: true,
      additionalSeats: 98,
      allowed: true,
      reason: "within-maximum"
    });
  });

  it("evaluates usage against included units and an optional hard maximum", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      usage: [{
        meterId: "api",
        unit: "request",
        includedUnits: 100,
        maximumUnits: 120,
        period: "month"
      }]
    };
    expect(evaluateSubscriptionUsageAllowance(entitlements, "api", { consumedUnits: 75 }))
      .toMatchObject({
        allowedUnits: 100, remainingUnits: 25, overageUnits: 0, withinLimit: true, carryoverOutUnits: 0
      });
    expect(evaluateSubscriptionUsageAllowance(entitlements, "api", { consumedUnits: 110 }))
      .toMatchObject({
        allowedUnits: 100, remainingUnits: 0, overageUnits: 10, maximumExceededUnits: 0, withinLimit: true
      });
    expect(evaluateSubscriptionUsageAllowance(entitlements, "api", { consumedUnits: 125 }))
      .toMatchObject({
        allowedUnits: 100, remainingUnits: 0, overageUnits: 25, maximumExceededUnits: 5, withinLimit: false
      });
  });

  it("consumes prior carryover first and rolls only unused base allowance forward", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      usage: [{
        meterId: "storage",
        unit: "GB",
        includedUnits: 100,
        maximumUnits: 140,
        period: "month",
        rollover: { maximumCarryoverUnits: 20 }
      }]
    };
    const result = evaluateSubscriptionUsageAllowance(entitlements, "storage", {
      consumedUnits: 110,
      carryoverUnits: 20
    });
    expect(result).toMatchObject({
      requestedCarryoverUnits: 20,
      carryoverInUnits: 20,
      discardedCarryoverUnits: 0,
      allowedUnits: 120,
      remainingUnits: 10,
      overageUnits: 0,
      withinLimit: true,
      carryoverOutUnits: 10
    });
  });

  it("caps incoming and outgoing rollover by both rollover and total-period maxima", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      usage: [{
        meterId: "api",
        unit: "request",
        includedUnits: 100,
        maximumUnits: 110,
        period: "month",
        rollover: { maximumCarryoverUnits: 25 }
      }]
    };
    const result = evaluateSubscriptionUsageAllowance(entitlements, "api", {
      consumedUnits: 0,
      carryoverUnits: 50
    });
    expect(result).toMatchObject({
      carryoverInUnits: 10,
      discardedCarryoverUnits: 40,
      allowedUnits: 110,
      carryoverOutUnits: 10
    });
  });

  it("reports overage without a hard cap but does not treat it as a hard-limit failure", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      usage: [{ meterId: "api", unit: "request", includedUnits: 10, period: "day" }]
    };
    expect(evaluateSubscriptionUsageAllowance(entitlements, "api", { consumedUnits: 15 }))
      .toMatchObject({
        allowedUnits: 10,
        overageUnits: 5,
        maximumExceededUnits: 0,
        withinLimit: true
      });
  });

  it("enforces the aggregate entitlement definition limit", () => {
    const features = Array.from({ length: 501 }, (_, index) => ({
      id: "feature-" + index,
      name: "Feature " + index,
      enabled: true
    }));
    expect(() => normalizeSubscriptionEntitlements({ features })).toThrow(/aggregate entitlement limit/i);
  });

  it("rejects carryover without a rollover policy and unknown meters", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      usage: [{ meterId: "api", unit: "request", includedUnits: 100, period: "day" }]
    };
    expect(() => evaluateSubscriptionUsageAllowance(entitlements, "api", {
      consumedUnits: 1, carryoverUnits: 1
    })).toThrow(/no rollover policy/i);
    expect(() => evaluateSubscriptionUsageAllowance(entitlements, "storage", {
      consumedUnits: 1
    })).toThrow(/no usage entitlement/i);
  });

  it("rejects invalid quantities and malformed evaluation inputs", () => {
    const entitlements: SubscriptionEntitlements = {
      features: [],
      seats: { included: 2, maximum: 5 },
      usage: [{ meterId: "api", unit: "request", includedUnits: 100, period: "day" }]
    };
    expect(() => evaluateSubscriptionSeatAllocation(entitlements, -1)).toThrow(/non-negative/i);
    expect(() => evaluateSubscriptionSeatAllocation(entitlements, 1.5)).toThrow(/safe integer/i);
    expect(() => evaluateSubscriptionUsageAllowance(entitlements, "api", {
      consumedUnits: Number.NaN
    })).toThrow(/finite/i);
    expect(() => evaluateSubscriptionUsageAllowance(entitlements, "api", {
      consumedUnits: 1, unexpected: true
    } as never)).toThrow(/not a supported property/i);
  });
});
