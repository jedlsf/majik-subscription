# MajikSubscription Developer Utilities

Import from `@thezelijah/majik-subscription/utils`. This is the supported public home for pure helpers that complement the `MajikSubscription` class.

## Build and parse

```ts
import {
  buildSubscriptionPayload,
  parseSubscriptionPayload,
  serializeSubscriptionPayload,
} from "@thezelijah/majik-subscription/utils";

const payload = buildSubscriptionPayload({
  id: "team-plan",
  name: "Team",
  category: "SaaS",
});
const plan = parseSubscriptionPayload(payload);
const json = serializeSubscriptionPayload(plan);
const restored = parseSubscriptionPayload(json);
```

- `buildSubscriptionPayload` accepts the factory input contract and returns a validated V1 JSON projection.
- `parseSubscriptionPayload` accepts JSON text or a typed payload projection and returns a live `MajikSubscription`.
- `serializeSubscriptionPayload` serializes a plan or valid payload as JSON text. MajikMoney values use their canonical JSON representation.

## Inspect and validate

`inspectSubscriptionPayload` never throws for invalid input. A valid result includes schema versions, plan identity and summary counts for pricing/entitlements. An invalid result contains the first actionable parser issue. `isSubscriptionPayload` is the corresponding boolean predicate.

These helpers still perform full strict V1 parsing; they are not shallow shape-only checks.

## Upgrade and migrate

`upgradeSubscriptionPayload` validates and returns the canonical V1 projection. It may apply current normalizations, but it does not guess or reinterpret an unknown historical schema.

For an old application-owned format, provide the precise migration:

```ts
import {
  buildSubscriptionPayload,
  migrateSubscriptionPayload,
} from "@thezelijah/majik-subscription/utils";

const migrated = migrateSubscriptionPayload(legacyValue, (legacy) => {
  const old = legacy as { planId: string; title: string };
  return buildSubscriptionPayload({
    id: old.planId,
    name: old.title,
    category: "SaaS",
  });
});
```

The migrator receives a bounded detached clone, so modifying it does not mutate caller-owned data. Its output must be a supported V1 payload and is parsed/validated before a canonical projection is returned. Keep application-specific assumptions and mappings in the migration function; MajikSubscription does not fabricate older schema semantics.

## Other pure helpers

The utility barrel also exports the plan factory, ID assertion/type guard, safe data clone/serialization/rehydration/merge helpers, and pure pricing, entitlement, costing, planning and finance normalizers/evaluators. See [API Reference](../API_REFERENCE.md) for the exported function list.
