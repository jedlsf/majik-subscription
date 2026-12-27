# MajikSubscription JSON Protocol V1

## Envelope

A serialized plan carries:
- schemaVersion: MajikSubscription protocol version (1).
- baseSchemaVersion: MajikSKU base envelope version (1).
- __type: MajikSubscription.
- __object: json.
- Common catalogue identity: ID, slug, name, category, type, status and timestamps.
- Subscription metadata and settings.

The npm package major version and wire schema version are independent.

## Money values

Every live MajikMoney instance is projected to the canonical MajikMoney JSON DTO. Parsing rehydrates Money values using MajikMoney before plan validation.

Pricing components must use the plan currency. Costing currency must match pricing currency when both are used in a financial projection.

## Extensions

Pricing extension key and JSON configuration may be serialized. Runtime callback functions and callback registries are never serialized.

## Derived values

Quote totals, cost estimates, MRR, ARR and monthly finance projections are derived on demand and are not stored as cached plan metadata.

## Trust model

Schema validation confirms only that the input satisfies this format and domain checks. It does not prove origin, authorization, signature, freshness or tamper evidence. Applications that require authenticity must add an appropriate integrity/signature mechanism outside this protocol.

## Parsing and compatibility

Use MajikSubscription.parseFromJSON(stringOrObject). Unknown schema versions and malformed envelopes are rejected. Legacy 1.x snapshots require an explicit migration transform.
