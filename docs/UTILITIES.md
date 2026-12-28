# MajikSubscription Developer Utilities

Import from `@thezelijah/majik-subscription/utils`. This is the supported public entry point for payload lifecycle operations and pure domain helpers.

## Build, parse and serialize

```ts
import {
  buildSubscriptionPayload,
  parseSubscriptionPayload,
  serializeSubscriptionPayload,
  inspectSubscriptionPayload
} from "@thezelijah/majik-subscription/utils";

const payload = buildSubscriptionPayload({
  id: "team-plan",
  name: "Team",
  category: "SaaS"
});

const inspection = inspectSubscriptionPayload(payload);
if (!inspection.valid) {
  throw new Error(inspection.issues.join("; "));
}

const plan = parseSubscriptionPayload(payload);
const json = serializeSubscriptionPayload(plan);
const restored = parseSubscriptionPayload(json);
```

- `buildSubscriptionPayload` accepts the factory input contract and returns a typed V1 JSON projection.
- `parseSubscriptionPayload` validates a supported payload and returns a live `MajikSubscription`.
- `serializeSubscriptionPayload` returns canonical JSON text from a plan or V1 payload.
- `inspectSubscriptionPayload` never throws for invalid input. It returns a validity flag, available schema/identity information, useful counts and actionable issues.
- `isSubscriptionPayload` performs the corresponding full parse-and-validate boolean check.

## Migrate and upgrade

This package currently supports protocol V1. It does not guess transformations for undocumented historical schemas. Supply an explicit ordered migration chain when handling an application-owned earlier format:

```ts
import {
  buildSubscriptionPayload,
  migrateSubscriptionPayload,
  parseSubscriptionPayload
} from "@thezelijah/majik-subscription/utils";
import type {
  SubscriptionPayloadMigration
} from "@thezelijah/majik-subscription/utils";

const legacyValue = {
  schemaVersion: 0,
  planId: "team-plan",
  title: "Team"
};

const migrations: readonly SubscriptionPayloadMigration[] = [{
  fromVersion: 0,
  toVersion: 1,
  migrate: (legacy) => buildSubscriptionPayload({
    id: String(legacy.planId),
    name: String(legacy.title),
    category: "SaaS"
  })
}];

const migrated = migrateSubscriptionPayload(legacyValue, migrations);
const plan = parseSubscriptionPayload(migrated);
```

Each migration declares a strictly increasing `fromVersion` and `toVersion`. The helper bounds and snapshots the migration list, gives each migration a detached input, checks that the output declares its target version, and validates the final V1 envelope. Missing migrations, ambiguous source versions, malformed migration definitions, unsupported future versions and invalid output are rejected.

`upgradeSubscriptionPayload` validates and returns the canonical V1 projection. When an older schema needs transformation, pass the corresponding migration chain. Keep application-specific assumptions and mappings inside those migration functions.

## Safe data and pure domain helpers

The same barrel exports:

- `cloneSubscriptionData`, `mergeSubscriptionData`, `serializeSubscriptionData` and `deserializeSubscriptionData` for bounded, accessor-safe data snapshots and canonical MajikMoney DTO projection/rehydration.
- Shared record, key, string, quantity, Money, interval and month assertions.
- `isSubscriptionId` and `assertSubscriptionId`.
- The subscription factory and pure pricing, entitlement, costing, planning and finance helpers.

These helpers do not perform persistence, network calls, payment execution, billing collection, authorization or telemetry ingestion. See [API Reference](../API_REFERENCE.md) for the exported function list.
