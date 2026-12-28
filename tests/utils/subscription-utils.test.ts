import { describe, expect, it } from "vitest";
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "../../src/core/factory/create-majik-subscription.js";
import {
  buildSubscriptionPayload,
  cloneSubscriptionData,
  deserializeSubscriptionData,
  inspectSubscriptionPayload,
  isSubscriptionPayload,
  mergeSubscriptionData,
  migrateSubscriptionPayload,
  parseSubscriptionPayload,
  serializeSubscriptionData,
  serializeSubscriptionPayload,
  upgradeSubscriptionPayload
} from "../../src/core/utils/index.js";
import type { SubscriptionPayloadMigration } from "../../src/core/utils/index.js";

function createPayload() {
  return buildSubscriptionPayload({
    id: "utils-monthly",
    name: "Utilities Monthly",
    category: "SaaS",
    pricing: {
      currency: "PHP",
      interval: { unit: "month", count: 1 },
      components: [{
        id: "base",
        name: "Base",
        kind: "fixed",
        amount: MajikMoney.fromMajor(250, "PHP")
      }]
    }
  });
}

describe("MajikSubscription developer utilities", () => {
  it("clones data safely while preserving immutable MajikMoney values", () => {
    const amount = MajikMoney.fromMajor(125, "PHP");
    const original = { amount, nested: { label: "safe" } };
    const cloned = cloneSubscriptionData(original);

    expect(cloned).not.toBe(original);
    expect(cloned.nested).not.toBe(original.nested);
    expect(cloned.amount).toBe(amount);
  });

  it("projects and rehydrates canonical MajikMoney DTOs", () => {
    const amount = MajikMoney.fromMajor(125, "PHP");
    const projected = serializeSubscriptionData({ amount }) as unknown as {
      amount: { __type: string; amount: string; currency: string };
    };

    expect(projected.amount).toEqual({
      __type: "MajikMoney",
      amount: "12500",
      currency: "PHP"
    });

    const restored = deserializeSubscriptionData(projected) as unknown as {
      amount: MajikMoney;
    };
    expect(restored.amount).toBeInstanceOf(MajikMoney);
    expect(restored.amount.toMajor()).toBe(125);
  });

  it("merges own data records without mutating either source", () => {
    const current = { billing: { interval: "month" }, enabled: true };
    const merged = mergeSubscriptionData(current, { enabled: false, label: "pro" }, "settings");

    expect(merged).toEqual({
      billing: { interval: "month" },
      enabled: false,
      label: "pro"
    });
    expect(current.enabled).toBe(true);
  });

  it("builds, parses and serializes a canonical V1 payload", () => {
    const payload = createPayload();
    const plan = parseSubscriptionPayload(payload);
    const serialized = serializeSubscriptionPayload(plan);
    const restored = parseSubscriptionPayload(serialized);

    expect(plan.getMRR().toMajor()).toBe(250);
    expect(restored.getMRR().toMajor()).toBe(250);
    expect(JSON.parse(serialized).schemaVersion).toBe(1);
    expect(isSubscriptionPayload(payload)).toBe(true);
  });

  it("inspects valid and invalid payloads without throwing", () => {
    const valid = inspectSubscriptionPayload(createPayload());
    const invalid = inspectSubscriptionPayload({ schemaVersion: 999 });

    expect(valid.valid).toBe(true);
    expect(valid.hasPricing).toBe(true);
    expect(valid.pricingComponentCount).toBe(1);
    expect(valid.id).toBe("utils-monthly");
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.length).toBeGreaterThan(0);
  });

  it("applies an explicit migration chain and upgrades to the current envelope", () => {
    const payload = createPayload();
    const legacy = { ...payload, schemaVersion: 0 };
    const migrations: readonly SubscriptionPayloadMigration[] = [{
      fromVersion: 0,
      toVersion: 1,
      migrate: (value) => ({ ...value, schemaVersion: 1 })
    }];

    const migrated = migrateSubscriptionPayload(legacy, migrations);
    const upgraded = upgradeSubscriptionPayload(legacy, migrations);

    expect(migrated.schemaVersion).toBe(1);
    expect(upgraded.schemaVersion).toBe(1);
    expect(parseSubscriptionPayload(upgraded).getMRR().toMajor()).toBe(250);
  });

  it("does not guess missing migrations or accept invalid schema versions", () => {
    const payload = createPayload();
    expect(() => migrateSubscriptionPayload({ ...payload, schemaVersion: 0 })).toThrow(/No subscription migration/);
    expect(() => migrateSubscriptionPayload({ ...payload, schemaVersion: 2 })).toThrow(/newer than this SDK supports/);
    expect(() => migrateSubscriptionPayload({ ...payload, schemaVersion: -1 })).toThrow(/safe integer/);
  });

  it("supports runtime-only capabilities without serializing them", () => {
    const plan = createMajikSubscription({
      id: "capability-plan",
      name: "Capability plan",
      category: "SaaS",
      capabilities: [{
        key: "subscriptions.audit",
        config: { enabled: true }
      }]
    });

    expect(plan.capabilities.size).toBe(1);
    expect(plan.capabilities.get("subscriptions.audit")?.config).toEqual({ enabled: true });
    expect(plan.toJSON()).not.toHaveProperty("capabilities");

    const restored = parseSubscriptionPayload(plan.toJSON());
    expect(restored.capabilities.size).toBe(0);
  });

  it("rejects accessor properties in utility snapshots without executing them", () => {
    let calls = 0;
    const input = { id: "safe" };
    Object.defineProperty(input, "name", {
      enumerable: true,
      get() {
        calls += 1;
        return "unsafe";
      }
    });

    expect(() => cloneSubscriptionData(input)).toThrow();
    expect(calls).toBe(0);
  });
});
