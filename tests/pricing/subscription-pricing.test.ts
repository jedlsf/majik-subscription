import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { quoteSubscriptionPricing } from "../../src/core/pricing/subscription-pricing.js";
import type { SubscriptionPricing } from "../../src/core/contracts/subscription-pricing.js";

const php = (value: number) => MajikMoney.fromMajor(value, "PHP");
const usd = (value: number) => MajikMoney.fromMajor(value, "USD");

describe("subscription pricing", () => {
  it("combines a base fee, volume seat tier and selected add-on", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        { id: "base", name: "Platform", kind: "fixed", amount: php(499) },
        {
          id: "seats",
          name: "Seats",
          kind: "tiered",
          mode: "volume",
          unit: "seat",
          tiers: [
            { upToQuantity: 5, unitPrice: php(99) },
            { upToQuantity: null, unitPrice: php(89) }
          ]
        }
      ],
      addOns: [{
        id: "storage",
        name: "Storage",
        components: [{ id: "storage-monthly", name: "Storage", kind: "fixed", amount: php(199) }]
      }]
    };

    const quote = quoteSubscriptionPricing(pricing, {
      quantities: { seats: 7 },
      addOns: [{ id: "storage", quantity: 1 }]
    });
    expect(quote.recurringTotal.toMajor()).toBe(1321);
    expect(quote.oneTimeTotal.toMajor()).toBe(0);
    expect(quote.total.toMajor()).toBe(1321);
  });

  it("prices graduated tiers progressively and separates one-time fees", () => {
    const quote = quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        {
          id: "api",
          name: "API usage",
          kind: "tiered",
          mode: "graduated",
          unit: "1k",
          tiers: [
            { upToQuantity: 10, unitPrice: php(10) },
            { upToQuantity: 20, unitPrice: php(8) },
            { upToQuantity: null, unitPrice: php(5) }
          ]
        },
        { id: "setup", name: "Setup", kind: "fixed", amount: php(500), charge: "one-time" }
      ]
    }, { quantities: { api: 25 } });

    expect(quote.recurringTotal.toMajor()).toBe(205);
    expect(quote.oneTimeTotal.toMajor()).toBe(500);
    expect(quote.total.toMajor()).toBe(705);
  });

  it("applies usage billing increments and rounding policies", () => {
    const quote = quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        { id: "ceil", name: "Rounded up", kind: "usage", meterId: "ceil", unit: "request", unitPrice: php(2), billingIncrement: 10 },
        { id: "floor", name: "Rounded down", kind: "usage", meterId: "floor", unit: "request", unitPrice: php(2), billingIncrement: 10, rounding: "floor" },
        { id: "nearest", name: "Nearest", kind: "usage", meterId: "nearest", unit: "request", unitPrice: php(2), billingIncrement: 10, rounding: "nearest" }
      ]
    }, { quantities: { ceil: 11, floor: 11, nearest: 16 } });

    expect(quote.lines.map((line) => line.quantity)).toEqual([20, 10, 20]);
    expect(quote.recurringTotal.toMajor()).toBe(100);
  });

  it("applies fixed and percentage adjustments before explicit taxes", () => {
    const quote = quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        { id: "monthly", name: "Monthly", kind: "fixed", amount: php(100) },
        { id: "setup", name: "Setup", kind: "fixed", amount: php(50), charge: "one-time" }
      ],
      adjustments: [
        { id: "promo", name: "Promotion", kind: "percentage", direction: "discount", rate: 0.1 },
        { id: "surcharge", name: "Service surcharge", kind: "fixed", direction: "surcharge", amount: php(5) }
      ]
    }, { taxes: [{ id: "vat", name: "VAT", amount: php(2) }] });

    expect(quote.recurringTotal.toMajor()).toBe(100);
    expect(quote.oneTimeTotal.toMajor()).toBe(50);
    expect(quote.discountTotal.toMajor()).toBe(15);
    expect(quote.surchargeTotal.toMajor()).toBe(5);
    expect(quote.taxTotal.toMajor()).toBe(2);
    expect(quote.total.toMajor()).toBe(142);
  });

  it("requires required add-ons at quote time without requiring a default quantity", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [],
      addOns: [{
        id: "support",
        name: "Support",
        required: true,
        components: [{ id: "support-monthly", name: "Support", kind: "fixed", amount: php(30) }]
      }]
    };

    expect(() => quoteSubscriptionPricing(pricing)).toThrow(/required subscription add-on/i);
    expect(quoteSubscriptionPricing(pricing, { addOns: [{ id: "support", quantity: 1 }] }).total.toMajor()).toBe(30);
  });

  it("enforces add-on maximum quantities and reports fixed line quantities", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [],
      addOns: [{
        id: "seat-pack",
        name: "Seat pack",
        maximumQuantity: 2,
        components: [{ id: "seat-pack-monthly", name: "Seat pack", kind: "fixed", amount: php(50) }]
      }]
    };
    expect(() => quoteSubscriptionPricing(pricing, { addOns: [{ id: "seat-pack", quantity: 3 }] })).toThrow(/maximum quantity/i);
    const quote = quoteSubscriptionPricing(pricing, { addOns: [{ id: "seat-pack", quantity: 2 }] });
    expect(quote.total.toMajor()).toBe(100);
    expect(quote.lines[0]?.quantity).toBe(2);
  });

  it("uses serializable extension configuration with runtime callbacks", () => {
    const quote = quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{
        id: "custom",
        name: "Compute",
        kind: "extension",
        extensionKey: "compute",
        configuration: { factor: 2, rules: { minimum: 3 } }
      }]
    }, { quantities: { custom: 3 } }, {
      compute: ({ quantity, configuration }) => {
        expect(Object.isFrozen(configuration)).toBe(true);
        expect(Object.isFrozen(configuration.rules)).toBe(true);
        return php(quantity * Number(configuration.factor) * 10);
      }
    });
    expect(quote.recurringTotal.toMajor()).toBe(60);
  });

  it("accepts a Map extension registry", () => {
    const registry = new Map([["compute", ({ quantity }: { quantity: number }) => php(quantity * 5)]]);
    const quote = quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{ id: "custom", name: "Compute", kind: "extension", extensionKey: "compute", configuration: {} }]
    }, { quantities: { custom: 2 } }, registry);
    expect(quote.total.toMajor()).toBe(10);
  });

  it("rejects extension callbacks that return another currency", () => {
    expect(() => quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{ id: "custom", name: "Compute", kind: "extension", extensionKey: "compute", configuration: {} }]
    }, {}, { compute: () => usd(5) })).toThrow(/pricing currency/i);
  });

  it("treats explicitly undefined optional quote fields as omitted", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{ id: "base", name: "Base", kind: "fixed", amount: php(100) }],
      addOns: [{
        id: "extra",
        name: "Extra",
        components: [{ id: "extra-base", name: "Extra", kind: "fixed", amount: php(25) }]
      }]
    };
    const quote = quoteSubscriptionPricing(pricing, {
      quantities: undefined,
      addOns: [{ id: "extra", quantity: 1, quantities: undefined }],
      taxes: undefined
    } as never);
    expect(quote.total.toMajor()).toBe(125);
  });

  it("does not execute accessors on quote input", () => {
    let calls = 0;
    const input = { quantities: {} };
    Object.defineProperty(input, "taxes", {
      enumerable: true,
      get() {
        calls += 1;
        return [];
      }
    });
    expect(() => quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: []
    }, input as never)).toThrow(/data property/i);
    expect(calls).toBe(0);
  });

  it("rejects unknown quantities, duplicate add-on selections and duplicate tax identifiers", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{ id: "base", name: "Base", kind: "fixed", amount: php(100) }],
      addOns: [{
        id: "extra",
        name: "Extra",
        components: [{ id: "extra-fixed", name: "Extra", kind: "fixed", amount: php(10) }]
      }]
    };
    expect(() => quoteSubscriptionPricing(pricing, { quantities: { typo: 1 } })).toThrow(/component ID/i);
    expect(() => quoteSubscriptionPricing(pricing, {
      addOns: [{ id: "extra", quantity: 1 }, { id: "extra", quantity: 1 }]
    })).toThrow(/more than once/i);
    expect(() => quoteSubscriptionPricing(pricing, {
      taxes: [{ id: "base", name: "VAT", amount: php(5) }]
    })).toThrow(/duplicates another quote line/i);
  });

  it("rejects discounts greater than the pre-tax subtotal", () => {
    expect(() => quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{ id: "base", name: "Base", kind: "fixed", amount: php(10) }],
      adjustments: [{ id: "discount", name: "Discount", kind: "fixed", direction: "discount", amount: php(11) }]
    })).toThrow(/cannot exceed/i);
  });

  it("enforces the aggregate component limit across add-ons", () => {
    const addOns = Array.from({ length: 100 }, (_, index) => ({
      id: "addon-" + index,
      name: "Addon " + index,
      components: [
        { id: "item-a-" + index, name: "Item A", kind: "fixed" as const, amount: php(1) },
        { id: "item-b-" + index, name: "Item B", kind: "fixed" as const, amount: php(1) },
        { id: "item-c-" + index, name: "Item C", kind: "fixed" as const, amount: php(1) }
      ]
    }));
    expect(() => quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [],
      addOns
    })).toThrow(/total component limit/i);
  });

  it("rejects a price in the wrong currency", () => {
    expect(() => quoteSubscriptionPricing({
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{ id: "base", name: "Base", kind: "fixed", amount: usd(100) }]
    })).toThrow(/currency/i);
  });
  it("scopes adjustments to recurring or one-time revenue and allocates all-scope adjustments pro rata", () => {
    const quote = quoteSubscriptionPricing({
      currency: "PHP", interval: { unit: "month", count: 1 },
      components: [
        { id: "monthly", name: "Monthly", kind: "fixed", amount: php(100) },
        { id: "setup", name: "Setup", kind: "fixed", amount: php(500), charge: "one-time" }
      ],
      adjustments: [
        { id: "recurring-promo", name: "Recurring promo", kind: "percentage", direction: "discount", rate: 0.1, scope: "recurring" },
        { id: "setup-promo", name: "Setup promo", kind: "fixed", direction: "discount", amount: php(20), scope: "one-time" },
        { id: "all-scope", name: "All-scope discount", kind: "fixed", direction: "discount", amount: php(60), scope: "all" },
        { id: "setup-fee", name: "Setup surcharge", kind: "fixed", direction: "surcharge", amount: php(10), scope: "one-time" }
      ]
    });
    const allocated = quote.lines.find(line => line.id === "all-scope");
    expect(allocated?.recurringAmount?.toMajor()).toBe(10);
    expect(allocated?.oneTimeAmount?.toMajor()).toBe(50);
    expect(quote.recurringTotal.toMajor()).toBe(100);
    expect(quote.oneTimeTotal.toMajor()).toBe(500);
    expect(quote.netRecurringTotal.toMajor()).toBe(80);
    expect(quote.netOneTimeTotal.toMajor()).toBe(440);
    expect(quote.total.toMajor()).toBe(520);
  });

  it("rejects a scoped discount that exceeds its selected charge class", () => {
    expect(() => quoteSubscriptionPricing({
      currency: "PHP", interval: { unit: "month", count: 1 },
      components: [{ id: "monthly", name: "Monthly", kind: "fixed", amount: php(10) }],
      adjustments: [{ id: "setup-discount", name: "Setup discount", kind: "fixed", direction: "discount", amount: php(11), scope: "one-time" }]
    })).toThrow(/cannot exceed their recurring or one-time/i);
  });

});
