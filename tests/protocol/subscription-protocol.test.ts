import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "../../src/core/factory/create-majik-subscription.js";
import { MajikSubscription } from "../../src/core/majik-subscription.js";
import { assertSubscriptionV1Envelope } from "../../src/core/protocol/subscription-protocol.js";

const minimalFixture = JSON.parse(
  readFileSync(
    new URL("../fixtures/protocol-v1-minimal.json", import.meta.url),
    "utf8",
  ),
) as any;
const moneyFixture = JSON.parse(
  readFileSync(
    new URL("../fixtures/protocol-v1-money.json", import.meta.url),
    "utf8",
  ),
) as any;

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("MajikSubscription Protocol V1 fixtures", () => {
  it("keeps the minimal envelope stable at the JSON data-model level", () => {
    const plan = createMajikSubscription({
      id: "protocol-fixture",
      name: "Protocol Fixture",
      category: "SaaS",
      timestamp: "2026-01-01T00:00:00.000Z",
      last_update: "2026-01-01T00:00:00.000Z",
    });
    expect(JSON.parse(JSON.stringify(plan))).toEqual(minimalFixture);
    expect(plan.toJSON().schemaVersion).toBe(1);
    expect(plan.toJSON().baseSchemaVersion).toBe(1);

    const restored = MajikSubscription.parseFromJSON(minimalFixture);
    expect(JSON.parse(JSON.stringify(restored))).toEqual(minimalFixture);
  });

  it("preserves canonical MajikMoney DTOs and rehydrates MajikMoney", () => {
    const plan = createMajikSubscription({
      id: "protocol-money-fixture",
      name: "Protocol Money Fixture",
      category: "SaaS",
      timestamp: "2026-01-01T00:00:00.000Z",
      last_update: "2026-01-01T00:00:00.000Z",
      pricing: {
        currency: "PHP",
        interval: { unit: "month", count: 1 },
        components: [
          {
            id: "base",
            name: "Base",
            kind: "fixed",
            amount: MajikMoney.fromMinor(12500, "PHP"),
          },
        ],
      },
    });
    expect(plan.metadata.pricing?.components[0]?.charge).toBe("recurring");
    expect(JSON.parse(JSON.stringify(plan))).toEqual(moneyFixture);

    const restored = MajikSubscription.parseFromJSON(moneyFixture);
    const component = restored.metadata.pricing?.components[0];
    expect(component?.kind).toBe("fixed");
    if (component?.kind !== "fixed")
      throw new Error("Expected a fixed price component.");
    expect(component.amount).toBeInstanceOf(MajikMoney);
    expect(component.amount.toMinorString()).toBe("12500");
    expect(component.amount.currency.code).toBe("PHP");
    expect(JSON.parse(JSON.stringify(restored))).toEqual(moneyFixture);
  });

  it("accepts an in-memory toJSON projection without losing Money instances", () => {
    const source = MajikSubscription.parseFromJSON(moneyFixture);
    const restored = MajikSubscription.parseFromJSON(source.toJSON());
    const component = restored.metadata.pricing?.components[0];
    expect(component?.kind).toBe("fixed");
    if (component?.kind !== "fixed")
      throw new Error("Expected a fixed price component.");
    expect(component.amount).toBeInstanceOf(MajikMoney);
    expect(component.amount.toMinorString()).toBe("12500");
  });

  it("rejects unknown envelope, metadata and settings properties", () => {
    const extraRoot = copy(minimalFixture);
    extraRoot.unrecognized = true;
    expect(() => MajikSubscription.parseFromJSON(extraRoot)).toThrow(
      /unsupported property/i,
    );

    const extraMetadata = copy(minimalFixture);
    extraMetadata.metadata.unrecognized = true;
    expect(() => MajikSubscription.parseFromJSON(extraMetadata)).toThrow(
      /unsupported property/i,
    );

    const extraSettings = copy(minimalFixture);
    extraSettings.settings.unrecognized = true;
    expect(() => MajikSubscription.parseFromJSON(extraSettings)).toThrow(
      /unsupported property/i,
    );
  });

  it("rejects missing envelope fields and inconsistent base projections", () => {
    const missing = copy(minimalFixture);
    delete missing.last_update;
    expect(() => MajikSubscription.parseFromJSON(missing)).toThrow(
      /last_update is required/i,
    );

    const categoryMismatch = copy(minimalFixture);
    categoryMismatch.category = "Other";
    expect(() => MajikSubscription.parseFromJSON(categoryMismatch)).toThrow(
      /must match metadata and settings/i,
    );

    const typeMismatch = copy(minimalFixture);
    typeMismatch.type = "digital";
    expect(() => MajikSubscription.parseFromJSON(typeMismatch)).toThrow(
      /must match metadata and settings/i,
    );

    const statusMismatch = copy(minimalFixture);
    statusMismatch.status = "active";
    expect(() => MajikSubscription.parseFromJSON(statusMismatch)).toThrow(
      /must match metadata and settings/i,
    );
  });

  it("rejects unsupported schema versions and malformed envelope markers", () => {
    const wrongSchema = copy(minimalFixture);
    wrongSchema.schemaVersion = 2;
    expect(() => MajikSubscription.parseFromJSON(wrongSchema)).toThrow(
      /unsupported or malformed/i,
    );

    const wrongBase = copy(minimalFixture);
    wrongBase.baseSchemaVersion = 2;
    expect(() => MajikSubscription.parseFromJSON(wrongBase)).toThrow(
      /unsupported or malformed/i,
    );

    const wrongType = copy(minimalFixture);
    wrongType.__type = "MajikSKU";
    expect(() => MajikSubscription.parseFromJSON(wrongType)).toThrow(
      /unsupported or malformed/i,
    );

    const wrongObject = copy(minimalFixture);
    wrongObject.__object = "class";
    expect(() => MajikSubscription.parseFromJSON(wrongObject)).toThrow(
      /unsupported or malformed/i,
    );
  });

  it("rejects malformed and non-canonical MajikMoney DTOs", () => {
    const fractionalAmount = copy(moneyFixture);
    fractionalAmount.metadata.pricing.components[0].amount.amount = "12500.5";
    expect(() => MajikSubscription.parseFromJSON(fractionalAmount)).toThrow(
      /canonical form/i,
    );

    const nonCanonicalInteger = copy(moneyFixture);
    nonCanonicalInteger.metadata.pricing.components[0].amount.amount = "012500";
    expect(() => MajikSubscription.parseFromJSON(nonCanonicalInteger)).toThrow(
      /canonical form/i,
    );

    const numericAmount = copy(moneyFixture);
    numericAmount.metadata.pricing.components[0].amount.amount = 12500;
    expect(() => MajikSubscription.parseFromJSON(numericAmount)).toThrow(
      /money value is malformed/i,
    );

    const unknownCurrency = copy(moneyFixture);
    unknownCurrency.metadata.pricing.components[0].amount.currency = "ZZZ";
    expect(() => MajikSubscription.parseFromJSON(unknownCurrency)).toThrow(
      /unsupported currency/i,
    );

    const extraMoneyProperty = copy(moneyFixture);
    extraMoneyProperty.metadata.pricing.components[0].amount.scale = 2;
    expect(() => MajikSubscription.parseFromJSON(extraMoneyProperty)).toThrow(
      /money value is malformed/i,
    );
  });

  it("rejects accessor-backed envelope properties without executing them", () => {
    let calls = 0;
    const accessorPayload = copy(minimalFixture);
    Object.defineProperty(accessorPayload, "name", {
      enumerable: true,
      configurable: true,
      get() {
        calls += 1;
        return "unexpected";
      },
    });

    expect(() => assertSubscriptionV1Envelope(accessorPayload)).toThrow(
      /data property/i,
    );
    expect(calls).toBe(0);
  });

  it("rejects malformed JSON text and oversized payloads", () => {
    expect(() => MajikSubscription.parseFromJSON("{")).toThrow();
    expect(() =>
      MajikSubscription.parseFromJSON(" ".repeat(5_000_001)),
    ).toThrow(/maximum supported length/i);
  });
});
