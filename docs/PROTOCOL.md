# MajikSubscription JSON Protocol V1

## Envelope

A serialized plan carries:
- schemaVersion: MajikSubscription protocol version (1).
- baseSchemaVersion: MajikSKU base envelope version (1).
- __type: MajikSubscription.
- __object: json.
- Common catalogue identity: ID, slug, name, category, type, status and timestamps.
- Subscription metadata and settings, including pricing, entitlements, resource cost definitions and subscriber planning inputs. New V1 forecast entries may carry startingSubscribers, newSubscribers, churnedSubscribers and averageActiveSubscribers; endingSubscribers is derived during calculation. expectedChurnRate is an explicit assumption and may derive a rounded churn count when an opening count is present and no churn count is provided.

The deprecated activeSubscribers forecast property remains accepted as an average-active alias for existing V1 data. It preserves monthly projection behavior, but does not supply an opening balance and therefore cannot independently produce ending subscribers or logo churn. The protocol envelope remains V1; these forecast fields are additive.

The npm package major version and wire schema version are independent.

## Money values

Every live MajikMoney instance is projected to the canonical MajikMoney JSON DTO. Parsing rehydrates Money values using MajikMoney before plan validation.

Pricing components must use the plan currency. Costing currency must match pricing currency when both are used in a financial projection. Resource cost definitions may include categories, fixed/per-subscriber/measured/tiered/shared-pool drivers, charge timing, treatment, attribution and intervals. Period-specific resource quantities and shared-pool allocations are estimate inputs, not serialized plan metadata.

## Extensions

Pricing extension key and JSON configuration may be serialized. Runtime callback functions and callback registries are never serialized.

## Derived values

Quote totals, cost estimates, MRR, ARR, profitability, subscriber movement, revenue churn/retention and consolidated subscription metrics are derived on demand and are not stored as cached plan metadata. Pricing adjustment scope is serialized as part of the plan definition; an omitted scope defaults to all quote amounts for compatibility. Legacy per-unit costing inputs are normalized to the measured-unit representation.

## Trust model

Schema validation confirms only that the input satisfies this format and domain checks. It does not prove origin, authorization, signature, freshness or tamper evidence. Applications that require authenticity must add an appropriate integrity/signature mechanism outside this protocol.

## Parsing and compatibility

Use MajikSubscription.parseFromJSON(stringOrObject). Unknown schema versions and malformed envelopes are rejected. Legacy 1.x snapshots require an explicit migration transform.
