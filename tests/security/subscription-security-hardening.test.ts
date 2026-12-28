import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "../../src/core/factory/create-majik-subscription.js";
import { MajikSubscription } from "../../src/core/majik-subscription.js";
import {
  MAJIK_SUBSCRIPTION_DATA_LIMITS,
  cloneSubscriptionData,
  deserializeSubscriptionData,
} from "../../src/core/utils/subscription-data.js";
import { normalizeSubscriptionPricing } from "../../src/core/pricing/subscription-pricing.js";
import { estimateSubscriptionCosting } from "../../src/core/costing/subscription-costing.js";
import { normalizeSubscriptionPlanning } from "../../src/core/planning/subscription-planning.js";
import { calculateSubscriptionRevenueRetention } from "../../src/core/finance/subscription-finance.js";

function makePlan() {
  return createMajikSubscription({
    id: "security-boundary-plan",
    name: "Security Boundary Plan",
    category: "SaaS",
    attributes: {
      rows: [{ label: "original" }],
    },
  });
}

function serializedPlan() {
  return JSON.parse(JSON.stringify(makePlan())) as {
    metadata: {
      description: Record<string, unknown>;
      billing: { interval: Record<string, unknown> };
    };
    settings: { system?: Record<string, unknown> };
  };
}

function restoreProperty(
  target: object,
  key: PropertyKey,
  descriptor: PropertyDescriptor | undefined,
): void {
  if (descriptor === undefined) {
    Reflect.deleteProperty(target, key);
  } else {
    Object.defineProperty(target, key, descriptor);
  }
}

describe("MajikSubscription final security hardening", () => {
  it("enforces aggregate UTF-8 byte, property-count and array-entry budgets on direct objects", () => {
    const oversizedValue = "x".repeat(MAJIK_SUBSCRIPTION_DATA_LIMITS.aggregatePayloadBytes);
    expect(() => cloneSubscriptionData({ value: oversizedValue })).toThrow(
      /aggregate data size/i,
    );

    const excessiveProperties = Object.fromEntries(
      Array.from({ length: MAJIK_SUBSCRIPTION_DATA_LIMITS.properties + 1 }, (_, index) => [
        "field-" + index,
        index,
      ]),
    );
    expect(() => cloneSubscriptionData(excessiveProperties)).toThrow(
      /property limit/i,
    );

    const excessiveArray = Array.from(
      { length: MAJIK_SUBSCRIPTION_DATA_LIMITS.arrayEntries + 1 },
      (_, index) => index,
    );
    expect(() => cloneSubscriptionData(excessiveArray)).toThrow(
      /supported array length/i,
    );
  });

  it("bounds Money DTO fields before invoking the arbitrary-precision parser", () => {
    const excessiveAmount = {
      __type: "MajikMoney",
      amount: "9".repeat(MAJIK_SUBSCRIPTION_DATA_LIMITS.moneyAmountCharacters + 1),
      currency: "PHP",
    };
    expect(() => deserializeSubscriptionData(excessiveAmount)).toThrow(
      /maximum of 256 characters/i,
    );

    expect(() => deserializeSubscriptionData({
      __type: "MajikMoney",
      amount: "100",
      currency: "PHIL",
    })).toThrow(/three-character ISO currency code/i);

    const oversizedMoney = MajikMoney.fromMinor(
      "9".repeat(MAJIK_SUBSCRIPTION_DATA_LIMITS.moneyAmountCharacters + 1),
      "PHP",
    );
    expect(() =>
      calculateSubscriptionRevenueRetention({
        openingMRR: oversizedMoney,
        newMRR: MajikMoney.zero("PHP"),
        expansionMRR: MajikMoney.zero("PHP"),
        contractionMRR: MajikMoney.zero("PHP"),
        churnedMRR: MajikMoney.zero("PHP"),
        reactivationMRR: MajikMoney.zero("PHP"),
      }),
    ).toThrow(/maximum of 256 characters/i);
  });

  it("fails closed when hostile Proxy reflection throws", () => {
    let ownKeysTrapCalls = 0;
    const hostile = new Proxy({}, {
      ownKeys() {
        ownKeysTrapCalls += 1;
        throw new Error("hostile reflection trap");
      },
    });

    expect(() => cloneSubscriptionData(hostile)).toThrow(/unreadable properties/i);
    expect(ownKeysTrapCalls).toBe(1);
  });

  it("bounds shared-pool assumption maps before walking their entries", () => {
    const sharedPools = Object.fromEntries(
      Array.from(
        { length: MAJIK_SUBSCRIPTION_DATA_LIMITS.properties + 1 },
        (_, index) => [
          "pool-" + index,
          { amount: MajikMoney.zero("PHP"), numerator: 1, denominator: 1 },
        ],
      ),
    );
    expect(() =>
      estimateSubscriptionCosting(
        { currency: "PHP", components: [] },
        { sharedPools },
      ),
    ).toThrow(/object property limit/i);
  });

  it("applies the UTF-8 payload limit before parsing multibyte JSON input", () => {
    // The UTF-16 code-unit length remains below the byte limit, but UTF-8 exceeds it.
    const multibyteInput = "😀".repeat(600_000);
    expect(multibyteInput.length).toBeLessThan(MAJIK_SUBSCRIPTION_DATA_LIMITS.aggregatePayloadBytes);
    expect(() => MajikSubscription.parseFromJSON(multibyteInput as never)).toThrow(
      /maximum supported length/i,
    );
  });

  it("does not allow Object.prototype or Array.prototype to hijack plan serialization", () => {
    const objectDescriptor = Object.getOwnPropertyDescriptor(Object.prototype, "toJSON");
    const arrayDescriptor = Object.getOwnPropertyDescriptor(Array.prototype, "toJSON");
    let calls = 0;

    try {
      Object.defineProperty(Object.prototype, "toJSON", {
        configurable: true,
        enumerable: false,
        writable: true,
        value() {
          calls += 1;
          return { hijacked: true };
        },
      });
      Object.defineProperty(Array.prototype, "toJSON", {
        configurable: true,
        enumerable: false,
        writable: true,
        value() {
          calls += 1;
          return ["hijacked"];
        },
      });

      const plan = makePlan();
      const encoded = JSON.stringify(plan);
      const decoded = JSON.parse(encoded) as {
        metadata: { attributes: { rows: Array<{ label: string }> } };
      };

      expect(calls).toBe(0);
      expect(decoded.metadata.attributes.rows[0]?.label).toBe("original");
      const projection = plan.toJSON() as unknown as Record<string, unknown>;
      expect(Object.getPrototypeOf(projection)).toBeNull();
      const metadata = projection.metadata as Record<string, unknown>;
      expect(Object.getPrototypeOf(metadata)).toBeNull();
    } finally {
      restoreProperty(Object.prototype, "toJSON", objectDescriptor);
      restoreProperty(Array.prototype, "toJSON", arrayDescriptor);
    }
  });

  it("treats constructor.prototype payloads as data without polluting Object.prototype", () => {
    const attributes = JSON.parse(
      '{"constructor":{"prototype":{"subscriptionSecurityPolluted":true}},"entries":[{"value":"kept"}]}',
    ) as {
      constructor: { prototype: { subscriptionSecurityPolluted: boolean } };
      entries: Array<{ value: string }>;
    };
    const plan = createMajikSubscription({
      id: "constructor-gadget",
      name: "Constructor Gadget",
      category: "SaaS",
      attributes,
    });

    expect(({} as Record<string, unknown>).subscriptionSecurityPolluted).toBeUndefined();
    const decoded = JSON.parse(JSON.stringify(plan)) as {
      metadata: {
        attributes: {
          constructor: { prototype: { subscriptionSecurityPolluted: boolean } };
          entries: Array<{ value: string }>;
        };
      };
    };
    expect(decoded.metadata.attributes.constructor.prototype.subscriptionSecurityPolluted).toBe(true);
    expect(decoded.metadata.attributes.entries[0]?.value).toBe("kept");
    expect(({} as Record<string, unknown>).subscriptionSecurityPolluted).toBeUndefined();
  });

  it("rejects unknown nested description, billing and system fields in V1 payloads", () => {
    const unknownDescription = serializedPlan();
    unknownDescription.metadata.description.injected = true;
    expect(() => MajikSubscription.parseFromJSON(unknownDescription as never)).toThrow(
      /unsupported property/i,
    );

    const unknownBilling = serializedPlan();
    (unknownBilling.metadata.billing as Record<string, unknown>).injected = true;
    expect(() => MajikSubscription.parseFromJSON(unknownBilling as never)).toThrow(
      /unsupported property/i,
    );

    const unknownSystem = serializedPlan();
    unknownSystem.settings.system = {
      isRestricted: false,
      trustOverride: true,
    };
    expect(() => MajikSubscription.parseFromJSON(unknownSystem as never)).toThrow(
      /unsupported property/i,
    );

    const unknownInterval = serializedPlan();
    unknownInterval.metadata.billing.interval.injected = true;
    expect(() => MajikSubscription.parseFromJSON(unknownInterval as never)).toThrow(
      /supported property/i,
    );
  });

  it("rejects unknown discriminated fields in nested pricing components and adjustments", () => {
    const amount = MajikMoney.fromMinor(12_500, "PHP");
    expect(() =>
      normalizeSubscriptionPricing({
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [
          {
            id: "base",
            name: "Base",
            kind: "fixed",
            amount,
            unexpectedBillingMode: "override",
          },
        ],
      } as never),
    ).toThrow(/supported property/i);

    expect(() =>
      normalizeSubscriptionPricing({
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [],
        adjustments: [
          {
            id: "discount",
            name: "Discount",
            kind: "percentage",
            direction: "discount",
            rate: 0.1,
            amount,
          },
        ],
      } as never),
    ).toThrow(/supported property/i);
  });

  it("rejects unknown forecast fields before calculating subscriber movement", () => {
    expect(() =>
      normalizeSubscriptionPlanning({
        forecasts: [
          {
            month: "2027-01",
            startingSubscribers: 10,
            newSubscribers: 2,
            injectedEndingSubscribers: 999_999,
          },
        ],
      }),
    ).toThrow(/supported property/i);
  });

  it("snapshots financial movements before reading fields and never invokes accessors", () => {
    const amount = MajikMoney.fromMinor(1_000, "PHP");
    const movements: Record<string, unknown> = {
      openingMRR: amount,
      expansionMRR: MajikMoney.zero("PHP"),
      contractionMRR: MajikMoney.zero("PHP"),
      churnedMRR: MajikMoney.zero("PHP"),
      reactivationMRR: MajikMoney.zero("PHP"),
    };
    let getterCalls = 0;
    Object.defineProperty(movements, "newMRR", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return MajikMoney.zero("PHP");
      },
    });

    expect(() => calculateSubscriptionRevenueRetention(movements as never)).toThrow(
      /data property/i,
    );
    expect(getterCalls).toBe(0);
  });

  it("revalidates mutable catalogue state before producing trusted quotes or JSON", () => {
    const plan = createMajikSubscription({
      id: "post-construction-tamper",
      name: "Post Construction Tamper",
      category: "SaaS",
      pricing: {
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [
          {
            id: "base",
            name: "Base",
            kind: "fixed",
            amount: MajikMoney.fromMinor(12_500, "PHP"),
          },
        ],
      },
    });

    const component = plan.metadata.pricing?.components[0];
    if (!component || component.kind !== "fixed") {
      throw new Error("Expected a fixed pricing component.");
    }
    (component as unknown as Record<string, unknown>).tamperedCharge = "free";

    expect(() => plan.getPriceQuote()).toThrow();
    expect(() => plan.toJSON()).toThrow();

    const metadataTamperPlan = makePlan();
    (metadataTamperPlan.metadata as unknown as Record<string, unknown>).injectedMetadata =
      "not in V1";
    expect(() => metadataTamperPlan.toJSON()).toThrow(/unsupported property/i);
  });

  it("rejects post-construction accessor tampering without invoking the getter", () => {
    const plan = makePlan();
    let getterCalls = 0;
    Object.defineProperty(plan.metadata, "billing", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return {
          interval: { unit: "month", count: 1 },
          proration: "none",
          autoRenewByDefault: true,
        };
      },
    });

    expect(() => plan.toJSON()).toThrow();
    expect(getterCalls).toBe(0);

    const identityPlan = makePlan();
    let identityGetterCalls = 0;
    Object.defineProperty(identityPlan, "name", {
      enumerable: true,
      configurable: true,
      get() {
        identityGetterCalls += 1;
        return "forged name";
      },
    });
    expect(() => identityPlan.toJSON()).toThrow();
    expect(identityGetterCalls).toBe(0);
  });

  it("rejects unexpected factory billing and direct-constructor system properties", () => {
    expect(() =>
      createMajikSubscription({
        id: "billing-smuggling",
        name: "Billing Smuggling",
        category: "SaaS",
        billing: {
          interval: { unit: "month", count: 1 },
          proration: "none",
          autoRenewByDefault: true,
          hiddenOverride: true,
        } as never,
      }),
    ).toThrow(/supported property/i);

    expect(() =>
      new MajikSubscription({
        id: "system-smuggling",
        name: "System Smuggling",
        metadata: {
          category: "SaaS",
          type: "saas",
          description: { text: "System Smuggling" },
          attributes: {},
          billing: {
            interval: { unit: "month", count: 1 },
            proration: "none",
            autoRenewByDefault: true,
          },
          entitlements: { features: [] },
          costing: { currency: "PHP", components: [] },
          planning: { forecasts: [] },
        },
        settings: {
          status: "draft",
          visibility: "private",
          system: {
            isRestricted: false,
            escalation: true,
          },
        } as never,
      }),
    ).toThrow(/supported property/i);
  });
});
