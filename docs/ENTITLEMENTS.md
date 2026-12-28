# Entitlements and Usage Policies

## Responsibility boundary

A `MajikSubscription` stores reusable plan-level grants and capacity policies. It is not a customer agreement and does not know which customer is currently subscribed to a plan.

The SDK provides bounded normalization and pure evaluators. The consuming application remains responsible for resolving the active agreement and its effective plan snapshot, authenticating the subject, authorizing the request, choosing the current period, recording measured usage and performing atomic/concurrent quota enforcement.

## Feature availability

Each feature has a stable `id`, display name and explicit `enabled` flag.

```ts
const decision = plan.getFeatureAccess("sso");
if (!decision.allowed) throw new Error("SSO is not included in this plan.");
```

An enabled feature is allowed. A disabled feature is denied. A feature absent from the plan is also denied (`reason: "not-configured"`). The fail-closed default prevents a typo or newly introduced capability from being treated as granted.

## Seat allocation

```ts
const seats = plan.evaluateSeatAllocation(currentActiveSeats + requestedSeats);

if (!seats.allowed) {
  throw new Error("Plan maximum exceeded by " + seats.excessSeats + " seats.");
}

const seatsIncludedInPrice = seats.includedSeatsUsed;
const additionalSeats = seats.additionalSeats;
```

`included` is the seat quantity covered by the plan price. `maximum`, when present, is the hard maximum active seat count. An omitted maximum means the plan does not impose a hard cap, so seats above the included quantity are reported as `additionalSeats` for the application to price or otherwise handle. An absent seat policy fails closed. Seat counts must be non-negative safe integers.

The evaluator does not know whether seats are pending invitations, suspended users or active users. The application must define which identities count and update counts atomically.

## Usage allowances

A usage policy identifies a meter, unit, included units, a period and optional constraints:

- `includedUnits`: base units granted for every period.
- `maximumUnits`: optional hard cap on total consumption during that period. It includes base and accepted carryover; it is not an extra allowance above them.
- `rollover.maximumCarryoverUnits`: maximum unused base units that can move into the next period.

```ts
const usage = plan.evaluateUsageAllowance("storage", {
  consumedUnits: periodUsage,
  carryoverUnits: savedCarryover
});

if (!usage.withinLimit) {
  throw new Error("The usage hard maximum has been exceeded.");
}

// Persist this result for the next period in the application's own transaction.
const nextCarryover = usage.carryoverOutUnits;
```

`consumedUnits` is the quantity measured in the current period; `carryoverUnits` is the separate balance from the prior period. `allowedUnits` is the included allowance after accepted carryover, and `remainingUnits` reports the unused portion of that included allowance. `overageUnits` measures consumption above included units. Overages may be billable or may be rejected by the application. `maximumExceededUnits` measures the portion above a configured hard maximum; `withinLimit` is false only when that hard maximum is exceeded. Without a hard maximum, overage is reported but is not hard-capped by the plan.

The evaluator expects the application to supply the already-aggregated current-period consumption and carryover balance from its own storage. It does not read a clock or reset usage counters.

### Rollover semantics

1. Incoming carryover is accepted only when rollover is configured.
2. Accepted carryover is capped by `maximumCarryoverUnits` and any headroom remaining under `maximumUnits`.
3. Prior carryover is consumed before the current period's base included units (oldest units expire first).
4. At period end, only unused base included units are eligible to roll forward.
5. Unused incoming carryover expires; it is not carried forward again. This prevents carryover from compounding over successive periods.
6. `discardedCarryoverUnits` reports incoming amounts above the rollover cap or hard-maximum headroom.
7. The hard maximum is a total period cap. Without a maximum, accepted carryover is added to the included allowance up to the rollover cap.

The result includes the effective included `allowedUnits`, `remainingUnits`, `overageUnits`, `maximumExceededUnits`, `withinLimit`, accepted/discarded carry-in and `carryoverOutUnits`. Overage is reported, not automatically charged.

## Pure functions

The equivalent standalone functions are useful when the application stores a plan contract separately from the class instance:

- `evaluateSubscriptionFeatureAccess(entitlements, featureId)`
- `evaluateSubscriptionSeatAllocation(entitlements, requestedSeats)`
- `evaluateSubscriptionUsageAllowance(entitlements, meterId, input)`
- `normalizeSubscriptionEntitlements(value)`

These functions do not mutate the input. They normalize and validate the entitlement definition before evaluating it.

## Application-owned enforcement example

The following framework-neutral example illustrates the intended order. The application's agreement lookup, identity, period key, meter aggregation and transaction are intentionally represented by application-owned functions.

```ts
async function authorizeStorageWrite(subjectId: string, requestedGb: number) {
  const agreement = await loadActiveAgreement(subjectId);
  if (!agreement || agreement.status !== "active") throw new Error("No active agreement.");

  const plan = loadPlanSnapshot(agreement.planSnapshot);
  const feature = plan.getFeatureAccess("storage");
  if (!feature.allowed) throw new Error("Storage is not included.");

  const periodKey = resolveCurrentUsagePeriod(agreement, "month");
  return usageRepository.withMeterLock(subjectId, "storage", periodKey, async (meter) => {
    const decision = plan.evaluateUsageAllowance("storage", {
      consumedUnits: meter.consumedUnits + requestedGb,
      carryoverUnits: meter.carryoverUnits
    });
    if (!decision.withinLimit) throw new Error("Usage hard maximum exceeded.");
    if (decision.overageUnits > 0) {
      await billUsageOverage(subjectId, "storage", decision.overageUnits);
    }

    await meter.save({
      consumedUnits: meter.consumedUnits + requestedGb,
      carryoverUnits: meter.carryoverUnits
    });
    return decision;
  });
}
```

This sample is illustrative: the repository transaction/lock must cover read, evaluation and write. A pure SDK result is not a reservation and cannot prevent two concurrent requests from both observing the same remaining quota. At a period transition, the application should atomically close the old period, persist `carryoverOutUnits`, and initialize the new period's usage record.

## Validation and bounds

Normalization rejects unsupported properties, accessors, non-plain data graphs, duplicate feature IDs, duplicate meter IDs, invalid periods, empty identifiers/units, negative or non-finite quantities, unsafe seat counts, maximums below included values, and definitions beyond the aggregate entitlement limit. Usage measurements and quota values are bounded by `MAJIK_SUBSCRIPTION_LIMITS.maxQuantity`.

The package intentionally does not introduce a usage-event schema, event deduplication, distributed locking, billing execution, authorization engine or persistence adapter.
