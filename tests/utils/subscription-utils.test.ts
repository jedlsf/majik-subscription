import { describe, expect, it } from "vitest";
import {
  buildSubscriptionPayload,
  inspectSubscriptionPayload,
  isSubscriptionPayload,
  migrateSubscriptionPayload,
  parseSubscriptionPayload,
  serializeSubscriptionPayload,
  upgradeSubscriptionPayload,
} from "../../src/core/utils/index.js";

describe("MajikSubscription developer utilities", () => {
  it("builds, parses and serializes canonical V1 payloads", () => {
    const payload = buildSubscriptionPayload({
      id: "utility-plan",
      name: "Utility Plan",
      category: "SaaS",
    });
    expect(payload.__type).toBe("MajikSubscription");
    expect(payload.schemaVersion).toBe(1);

    const plan = parseSubscriptionPayload(payload);
    expect(plan.id).toBe("utility-plan");
    expect(parseSubscriptionPayload(serializeSubscriptionPayload(plan)).name).toBe("Utility Plan");
  });

  it("inspects valid and malformed payloads without throwing", () => {
    const payload = buildSubscriptionPayload({
      id: "inspect-plan",
      name: "Inspect Plan",
      category: "SaaS",
    });
    expect(inspectSubscriptionPayload(payload)).toMatchObject({
      valid: true,
      id: "inspect-plan",
      schemaVersion: 1,
      baseSchemaVersion: 1,
      pricingConfigured: false,
      featureCount: 0,
      usageMeterCount: 0,
      issues: [],
    });
    expect(isSubscriptionPayload(payload)).toBe(true);

    const invalid = { ...payload, schemaVersion: 99 };
    expect(inspectSubscriptionPayload(invalid).valid).toBe(false);
    expect(isSubscriptionPayload(invalid)).toBe(false);
  });

  it("upgrades supported V1 inputs to the canonical current projection", () => {
    const payload = buildSubscriptionPayload({
      id: "upgrade-plan",
      name: "Upgrade Plan",
      category: "SaaS",
    });
    expect(upgradeSubscriptionPayload(payload)).toEqual(payload);
  });

  it("migrates detached legacy data through a caller-supplied transform", () => {
    const legacy = { oldId: "migrated-plan", oldName: "Migrated Plan" };
    let received: unknown;
    const migrated = migrateSubscriptionPayload(legacy, (snapshot) => {
      received = snapshot;
      const value = snapshot as typeof legacy;
      return buildSubscriptionPayload({
        id: value.oldId,
        name: value.oldName,
        category: "SaaS",
      });
    });
    expect(received).not.toBe(legacy);
    expect(migrated.id).toBe("migrated-plan");
    expect(migrated.name).toBe("Migrated Plan");
    expect(() => migrateSubscriptionPayload(legacy, null as never)).toThrow(/migrator must be a function/i);
  });
});
