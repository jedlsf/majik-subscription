import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";
import type {
  SubscriptionEntitlements,
  SubscriptionFeatureAccessEvaluation,
  SubscriptionSeatAllocationEvaluation,
  SubscriptionUsageAllowanceEvaluation,
  SubscriptionUsageEntitlement,
  SubscriptionUsageEvaluationInput,
} from "../contracts/subscription-entitlements.js";
import { cloneSubscriptionData } from "../utils/subscription-data.js";
import {
  failSubscriptionValidation as fail,
  assertSubscriptionRecord,
  assertSubscriptionKeys,
  assertSubscriptionString,
  assertSubscriptionQuantity,
} from "../utils/subscription-validation.js";

type RecordValue = Record<string, unknown>;

function record(value: unknown, path: string): RecordValue {
  return assertSubscriptionRecord(value, path);
}

function assertKeys(
  value: RecordValue,
  allowed: readonly string[],
  path: string,
): void {
  assertSubscriptionKeys(value, allowed, path);
}

function boundedString(
  value: unknown,
  path: string,
  maximumLength: number,
): string {
  return assertSubscriptionString(value, path, maximumLength);
}

function boundedQuantity(
  value: unknown,
  path: string,
  integer = false,
): number {
  return assertSubscriptionQuantity(value, path, { allowZero: true, integer });
}

/** Validate and return a detached feature, seat and usage entitlement definition. */
export function normalizeSubscriptionEntitlements(
  value: unknown,
): SubscriptionEntitlements {
  const input = record(
    cloneSubscriptionData(value, "entitlements"),
    "entitlements",
  );
  assertKeys(input, ["features", "seats", "usage"], "entitlements");

  if (!Array.isArray(input.features)) {
    fail("entitlements.features", "must be an array.");
  }
  const rawFeatures: unknown[] = input.features;
  const rawUsage: unknown[] | undefined =
    input.usage === undefined
      ? undefined
      : Array.isArray(input.usage)
        ? input.usage
        : fail("entitlements.usage", "must be an array when provided.");

  if (
    rawFeatures.length + (rawUsage?.length ?? 0) >
    MAJIK_SUBSCRIPTION_LIMITS.entitlements
  ) {
    fail("entitlements", "exceeds the aggregate entitlement limit.");
  }

  const featureIds = new Set<string>();
  const features = rawFeatures.map((raw, index) => {
    const path = "entitlements.features[" + index + "]";
    const feature = record(raw, path);
    assertKeys(feature, ["id", "name", "enabled", "description"], path);
    const id = boundedString(
      feature.id,
      path + ".id",
      MAJIK_SUBSCRIPTION_LIMITS.idLength,
    );
    const name = boundedString(feature.name, path + ".name", 200);
    if (typeof feature.enabled !== "boolean") {
      fail(path + ".enabled", "must be a boolean.");
    }
    if (featureIds.has(id)) {
      throw new RangeError("Duplicate feature entitlement ID " + id + ".");
    }
    featureIds.add(id);
    const description =
      feature.description === undefined
        ? undefined
        : boundedString(feature.description, path + ".description", 2000);
    return {
      id,
      name,
      enabled: feature.enabled,
      ...(description === undefined ? {} : { description }),
    };
  });

  let seats: SubscriptionEntitlements["seats"];
  if (input.seats !== undefined) {
    const seatInput = record(input.seats, "entitlements.seats");
    assertKeys(seatInput, ["included", "maximum"], "entitlements.seats");
    const included = boundedQuantity(
      seatInput.included,
      "entitlements.seats.included",
      true,
    );
    const maximum =
      seatInput.maximum === undefined
        ? undefined
        : boundedQuantity(
            seatInput.maximum,
            "entitlements.seats.maximum",
            true,
          );
    if (maximum !== undefined && maximum < included) {
      fail(
        "entitlements.seats.maximum",
        "must be greater than or equal to included seats.",
      );
    }
    seats = { included, ...(maximum === undefined ? {} : { maximum }) };
  }

  const meterIds = new Set<string>();
  const usage: SubscriptionUsageEntitlement[] | undefined = rawUsage?.map(
    (raw, index) => {
      const path = "entitlements.usage[" + index + "]";
      const item = record(raw, path);
      assertKeys(
        item,
        [
          "meterId",
          "unit",
          "includedUnits",
          "maximumUnits",
          "period",
          "rollover",
        ],
        path,
      );
      const meterId = boundedString(
        item.meterId,
        path + ".meterId",
        MAJIK_SUBSCRIPTION_LIMITS.idLength,
      );
      const unit = boundedString(item.unit, path + ".unit", 64);
      if (!["day", "week", "month", "year"].includes(String(item.period))) {
        fail(path + ".period", "must be day, week, month or year.");
      }
      const includedUnits = boundedQuantity(
        item.includedUnits,
        path + ".includedUnits",
      );
      const maximumUnits =
        item.maximumUnits === undefined
          ? undefined
          : boundedQuantity(item.maximumUnits, path + ".maximumUnits");
      if (maximumUnits !== undefined && maximumUnits < includedUnits) {
        fail(
          path + ".maximumUnits",
          "must be greater than or equal to included units.",
        );
      }
      if (meterIds.has(meterId)) {
        throw new RangeError(
          "Duplicate usage entitlement meter ID " + meterId + ".",
        );
      }
      meterIds.add(meterId);

      let rollover: SubscriptionUsageEntitlement["rollover"];
      if (item.rollover !== undefined) {
        const rolloverInput = record(item.rollover, path + ".rollover");
        assertKeys(
          rolloverInput,
          ["maximumCarryoverUnits"],
          path + ".rollover",
        );
        rollover = {
          maximumCarryoverUnits: boundedQuantity(
            rolloverInput.maximumCarryoverUnits,
            path + ".rollover.maximumCarryoverUnits",
          ),
        };
      }

      return {
        meterId,
        unit,
        includedUnits,
        ...(maximumUnits === undefined ? {} : { maximumUnits }),
        period: item.period as SubscriptionUsageEntitlement["period"],
        ...(rollover === undefined ? {} : { rollover }),
      };
    },
  );

  return {
    features,
    ...(seats === undefined ? {} : { seats }),
    ...(usage === undefined ? {} : { usage }),
  };
}

/** Evaluate a feature grant; an absent feature key is denied by default. */
export function evaluateSubscriptionFeatureAccess(
  value: SubscriptionEntitlements,
  featureId: string,
): SubscriptionFeatureAccessEvaluation {
  const id = boundedString(
    featureId,
    "featureId",
    MAJIK_SUBSCRIPTION_LIMITS.idLength,
  );
  const entitlements = normalizeSubscriptionEntitlements(value);
  const feature = entitlements.features.find((item) => item.id === id);
  const enabled = feature?.enabled ?? false;
  const result: SubscriptionFeatureAccessEvaluation = {
    featureId: id,
    configured: feature !== undefined,
    enabled,
    allowed: enabled,
    reason:
      feature === undefined
        ? "not-configured"
        : enabled
          ? "enabled"
          : "disabled",
  };
  return Object.freeze(result);
}

/** Evaluate included seats and any hard maximum without mutating plan data. */
export function evaluateSubscriptionSeatAllocation(
  value: SubscriptionEntitlements,
  requestedSeats: number,
): SubscriptionSeatAllocationEvaluation {
  const requested = boundedQuantity(requestedSeats, "requestedSeats", true);
  const entitlements = normalizeSubscriptionEntitlements(value);
  const policy = entitlements.seats;
  if (policy === undefined) {
    const result: SubscriptionSeatAllocationEvaluation = {
      configured: false,
      requestedSeats: requested,
      includedSeats: 0,
      includedSeatsUsed: 0,
      additionalSeats: requested,
      remainingIncludedSeats: 0,
      excessSeats: requested,
      allowed: false,
      reason: "not-configured",
    };
    return Object.freeze(result);
  }

  const additionalSeats = Math.max(0, requested - policy.included);
  const excessSeats =
    policy.maximum === undefined ? 0 : Math.max(0, requested - policy.maximum);
  const result: SubscriptionSeatAllocationEvaluation = {
    configured: true,
    requestedSeats: requested,
    includedSeats: policy.included,
    includedSeatsUsed: Math.min(requested, policy.included),
    additionalSeats,
    remainingIncludedSeats: Math.max(0, policy.included - requested),
    ...(policy.maximum === undefined
      ? {}
      : {
          maximumSeats: policy.maximum,
          remainingMaximumSeats: Math.max(0, policy.maximum - requested),
        }),
    excessSeats,
    allowed: excessSeats === 0,
    reason: excessSeats > 0 ? "maximum-exceeded" : "within-maximum",
  };
  return Object.freeze(result);
}

/**
 * Evaluate current-period consumption. Prior carryover is consumed first and
 * expires at period end; only unused base included units can roll forward.
 */
export function evaluateSubscriptionUsageAllowance(
  value: SubscriptionEntitlements,
  meterId: string,
  input: SubscriptionUsageEvaluationInput,
): SubscriptionUsageAllowanceEvaluation {
  const id = boundedString(
    meterId,
    "meterId",
    MAJIK_SUBSCRIPTION_LIMITS.idLength,
  );
  const entitlements = normalizeSubscriptionEntitlements(value);
  const policy = entitlements.usage?.find((item) => item.meterId === id);
  if (policy === undefined) {
    throw new RangeError(
      "No usage entitlement is configured for meter " + id + ".",
    );
  }

  const snapshot = record(
    cloneSubscriptionData(input, "usage evaluation input"),
    "usage evaluation input",
  );
  assertKeys(
    snapshot,
    ["consumedUnits", "carryoverUnits"],
    "usage evaluation input",
  );
  const consumedUnits = boundedQuantity(
    snapshot.consumedUnits,
    "usage evaluation input.consumedUnits",
  );
  const requestedCarryoverUnits =
    snapshot.carryoverUnits === undefined
      ? 0
      : boundedQuantity(
          snapshot.carryoverUnits,
          "usage evaluation input.carryoverUnits",
        );

  if (requestedCarryoverUnits > 0 && policy.rollover === undefined) {
    fail(
      "usage evaluation input.carryoverUnits",
      "cannot be supplied when the meter has no rollover policy.",
    );
  }

  const rolloverCap = policy.rollover?.maximumCarryoverUnits ?? 0;
  const maximumRemainder =
    policy.maximumUnits === undefined
      ? Number.POSITIVE_INFINITY
      : Math.max(0, policy.maximumUnits - policy.includedUnits);
  const carryoverInUnits = Math.min(
    requestedCarryoverUnits,
    rolloverCap,
    maximumRemainder,
  );
  const discardedCarryoverUnits = requestedCarryoverUnits - carryoverInUnits;
  const allowedUnits = Math.min(
    policy.maximumUnits ?? Number.POSITIVE_INFINITY,
    policy.includedUnits + carryoverInUnits,
  );
  const remainingUnits = Math.max(0, allowedUnits - consumedUnits);
  const overageUnits = Math.max(0, consumedUnits - allowedUnits);
  const maximumExceededUnits =
    policy.maximumUnits === undefined
      ? 0
      : Math.max(0, consumedUnits - policy.maximumUnits);

  // Old carryover expires first; only the current period's unused base allowance rolls.
  const carryoverConsumed = Math.min(consumedUnits, carryoverInUnits);
  const includedConsumed = Math.min(
    policy.includedUnits,
    Math.max(0, consumedUnits - carryoverConsumed),
  );
  const unusedIncludedUnits = Math.max(
    0,
    policy.includedUnits - includedConsumed,
  );
  const carryoverOutUnits =
    policy.rollover === undefined
      ? 0
      : Math.min(unusedIncludedUnits, rolloverCap, maximumRemainder);

  const result: SubscriptionUsageAllowanceEvaluation = {
    meterId: id,
    unit: policy.unit,
    period: policy.period,
    includedUnits: policy.includedUnits,
    ...(policy.maximumUnits === undefined
      ? {}
      : { maximumUnits: policy.maximumUnits }),
    requestedCarryoverUnits,
    carryoverInUnits,
    discardedCarryoverUnits,
    allowedUnits,
    consumedUnits,
    remainingUnits,
    overageUnits,
    maximumExceededUnits,
    withinLimit: maximumExceededUnits === 0,
    carryoverOutUnits,
  };
  return Object.freeze(result);
}
