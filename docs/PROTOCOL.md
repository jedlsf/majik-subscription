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

## Envelope validation

The V1 parser requires the complete MajikSKU base envelope plus schemaVersion. It rejects unknown or missing top-level fields, unknown subscription metadata/settings fields, unsupported schema markers and mismatches between the root category/type/status projections and metadata/settings. Optional SKU metadata remains limited to sku and photos; custom application data belongs in metadata.attributes.

The parser accepts either JSON text or a typed in-memory toJSON projection. Parsing a live projection preserves nested MajikMoney instances. Unsupported envelope properties are rejected rather than silently discarded.

## Input resource bounds and nested shape validation

Both JSON text and direct in-memory payloads pass bounded data processing. JSON text is limited to 2 MiB of UTF-8 before parsing. The descriptor-based graph traversal limits aggregate encoded JSON data to 2 MiB, depth to 32, visited nodes to 50,000, object properties to 512 per object and array entries to 512 per array. Explicit migration chains are limited to 32 steps. A Money DTO amount string is limited to 256 characters and its currency code must contain exactly three characters before MajikMoney rehydration.

The traversal requires own enumerable data properties for record fields, rejects accessors and symbol keys, and rejects sparse or decorated arrays. It rejects circular graphs, unsupported value types, non-finite numbers and unsupported object prototypes. Detached records use null prototypes; detached arrays and canonical Money DTOs are protected from inherited serialization hooks.

V1 nested structures are validated independently rather than relying only on the top-level envelope allowlist. Description, billing, interval, settings.system, pricing components, add-ons, tax lines, tiers, adjustments and forecast entries reject fields outside their supported shape. Financial helper inputs and cost estimate results are snapshotted before calculations.

These checks prevent unknown nested fields from being silently ignored. They do not turn a mutable in-memory plan into an immutable or authenticated object.

## Canonical pricing representation

Pricing components are normalized before they are stored on a plan or emitted in its JSON projection. An omitted component `charge` defaults to `"recurring"`, and the normalized V1 JSON explicitly includes that effective value. One-time components must declare `charge: "one-time"`. This ensures the serialized pricing definition captures the charge timing actually used by quote calculations.

## Money values

Every live MajikMoney instance is projected to the canonical MajikMoney JSON DTO: { __type: "MajikMoney", amount: string, currency: string }. The amount is the canonical integer minor-unit representation emitted by MajikMoney.toJSON(), and currency is the supported ISO 4217 code. Rehydration parses the DTO with MajikMoney and compares the result's toJSON projection with the input; non-canonical amount strings, numeric amounts, unsupported currencies and extra DTO properties are rejected. Parsing restores Money instances before plan validation.

Pricing components must use the plan currency. Costing currency must match pricing currency when both are used in a financial projection. Resource cost definitions may include categories, fixed/per-subscriber/measured/tiered/shared-pool drivers, charge timing, treatment, attribution and intervals. Period-specific resource quantities and shared-pool allocations are estimate inputs, not serialized plan metadata.

## Payload utility lifecycle

The `@thezelijah/majik-subscription/utils` entry point provides payload construction, parsing, canonical serialization, non-throwing inspection, boolean validation and upgrade helpers. These operate on the same V1 envelope enforced by `MajikSubscription.parseFromJSON`; they do not define a second wire format.

Only V1 is bundled. The migration helper accepts an explicit sequence of caller-supplied transforms with strictly increasing versions and requires each transform to declare its target `schemaVersion`. Missing transformations, ambiguous source versions, cycles, unsupported future versions and invalid resulting V1 envelopes are rejected. The SDK intentionally does not ship guessed migrations for undocumented pre-V1 data.

Runtime capabilities are excluded from the payload. Applications restore runtime capability instances after parsing or payload construction when needed.

## Extensions

Pricing extension key and JSON configuration may be serialized. Runtime callback functions and callback registries are never serialized.

## Derived values

Quote totals, cost estimates, MRR, ARR, profitability, subscriber movement, revenue churn/retention and consolidated subscription metrics are derived on demand and are not stored as cached plan metadata. Pricing adjustment scope is serialized as part of the plan definition; an omitted scope defaults to all quote amounts for compatibility. Legacy per-unit costing inputs are normalized to the measured-unit representation.

## Trust model

Schema validation confirms only that the input satisfies this format and domain checks. It does not prove origin, authorization, signature, freshness, replay resistance or tamper evidence. A plan remains mutable in memory; validation-backed quote and serialization operations re-check it, but the SDK does not provide an immutable audit trail. Applications that require authenticity or replay protection must add an appropriate signature/MAC, key management, authorization and freshness mechanism outside this protocol.

The bounded traversal is not a JavaScript sandbox. A hostile same-realm Proxy can execute traps when reflection inspects it; the SDK catches inspection failures and rejects the input but cannot prevent side effects inside a trap. It also cannot defend a compromised realm where built-in intrinsics, dependency prototypes or the package runtime have already been replaced.

## Parsing and compatibility

Use MajikSubscription.parseFromJSON(stringOrObject). Unknown schema versions, incomplete or contradictory envelopes, unknown envelope fields and malformed Money DTOs are rejected. The package contains protocol V1 compatibility fixtures and malformed-input tests. Legacy 1.x snapshots require an explicit migration transform.

A catalogue plan snapshot is not a customer agreement. A separate agreement domain must preserve accepted quote output, selected add-ons, accepted entitlements, acceptance evidence and an immutable plan snapshot. See [Future Customer Agreements and Immutable Plan Snapshots](AGREEMENTS_AND_SNAPSHOTS.md).
