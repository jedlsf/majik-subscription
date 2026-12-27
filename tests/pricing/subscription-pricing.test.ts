import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import {
  quoteSubscriptionPricing,
  type SubscriptionPricing
} from "../src/core/pricing/subscription-pricing.js";

const money = (amount: number) => MajikMoney.fromMajor(amount, "PHP");

describe("quoteSubscriptionPricing", () => {
  it("quotes flat, volume-tiered seat and selected add-on charges", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        { id: "base", name: "Platform", kind: "fixed", amount: money(499), charge: "recurring" },
        {
          id: "seats",
          name: "Seats",
          kind: "tiered",
          mode: "volume",
          unit: "seat",
          tiers: [
            { upToQuantity: 5, unitPrice: money(99) },
            { upToQuantity: null, unitPrice: money(89) }
          ],
          charge: "recurring"
        }
      ],
      addOns: [
        {
          id: "storage",
          name: "Extra storage",
          components: [
            { id: "storage-monthly", name: "Storage", kind: "fixed", amount: money(199), charge: "recurring" }
          ]
        }
      ]
    };

    const quote = quoteSubscriptionPricing(pricing, {
      quantities: { seats: 7 },
      addOns: [{ id: "storage", quantity: 1 }]
    });

    expect(quote.recurringTotal.toMajor()).toBe(1321);
    expect(quote.oneTimeTotal.toMajor()).toBe(0);
    expect(quote.total.toMajor()).toBe(1321);
    expect(quote.lines.map((line) => line.id)).toEqual(["base", "seats", "storage-monthly"]);
  });

  it("prices graduated tiers progressively and separates one-time charges", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        {
          id: "api",
          name: "API calls",
          kind: "tiered",
          mode: "graduated",
          unit: "1,000 calls",
          tiers: [
            { upToQuantity: 10, unitPrice: money(10) },
            { upToQuantity: 20, unitPrice: money(8) },
            { upToQuantity: null, unitPrice: money(5) }
          ],
          charge: "recurring"
        },
        { id: "setup", name: "Setup", kind: "fixed", amount: money(500), charge: "one-time" }
      ]
    };

    const quote = quoteSubscriptionPricing(pricing, { quantities: { api: 25 } });

    expect(quote.recurringTotal.toMajor()).toBe(160);
    expect(quote.oneTimeTotal.toMajor()).toBe(500);
    expect(quote.total.toMajor()).toBe(660);
  });

  it("rejects a quote input that uses a different currency", () => {
    const pricing: SubscriptionPricing = {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [
        { id: "base", name: "Platform", kind: "fixed", amount: money(100), charge: "recurring" }
      ]
    };

    expect(() => quoteSubscriptionPricing(pricing, {
      taxes: [{ id: "vat", name: "VAT", amount: MajikMoney.fromMajor(12, "USD") }]
    })).toThrow(/currency/i);
  });
});
