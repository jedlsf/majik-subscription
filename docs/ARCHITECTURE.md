# MajikSubscription Architecture

## Overview

This document describes the current package architecture and implemented public domain boundaries.

MajikSubscription is a subscription-plan domain extension of MajikSKU. MajikSKU owns common catalogue identity and lifecycle. MajikMoney owns monetary representation and arithmetic.

```text
Application
  |
  +-- MajikSubscription
  |     +-- Shared MajikSKU identity and lifecycle
  |     +-- Billing terms and interval
  |     +-- Modular pricing and quote engine
  |     +-- Add-ons and adjustments
  |     +-- Feature, seat and usage entitlements
  |     +-- Cost model
  |     +-- Subscriber forecasts and planning
  |     +-- Derived MRR / ARR and monthly estimates
  |     +-- Versioned JSON serialization
  |
  +-- MajikSKU
  +-- MajikMoney
```

MajikSubscription extends MajikSKU directly, not MajikService. Subscription commercial terms and service-delivery policies are distinct. The module layout follows the MajikProduct and MajikService pattern: domain concerns have focused folders, capabilities and protocol are first-class modules, and shared developer utilities have one curated barrel.

## Domain identity

One class instance is one independently catalogueable plan. Its ID is caller-supplied and validated. Common name, slug, category, description, photos, timestamps, visibility, restriction and lifecycle semantics remain owned by MajikSKU.

The object is not a per-customer agreement. A separate agreement domain should reference its plan ID and capture immutable accepted terms.

## Module responsibilities

| Module | Responsibility |
| --- | --- |
| core/majik-subscription.ts | MajikSKU subclass, update/validation, domain methods, JSON projection and parsing |
| core/factory | Factory defaults and initialization |
| core/contracts | Billing, pricing, add-on, entitlement, costing, planning, finance and protocol types |
| core/constants | Classification, lifecycle, schema version and bounds |
| core/types | Branded ID and JSON-compatible custom attributes |
| core/pricing | Pricing normalization and quote calculation |
| core/entitlements | Feature, seat and usage policy normalization and deterministic evaluation |
| core/costing | Resource category/rate normalization, quantity validation, interval conversion, direct/shared allocation and auditable estimates |
| core/planning | Bounded subscriber-movement normalization, legacy average-only compatibility and derived movement/churn metrics |
| core/finance | Net MRR/ARR, profitability, aggregate revenue churn/retention, ARPU, assumption-based LTV and optional CAC efficiency |
| core/validation | Subscription-specific validation composed with MajikSKU |
| core/serialization | Public facade for Money-aware serialization helpers |
| core/protocol | Strict V1 envelope validation and protocol-shape inspection |
| core/capabilities | Runtime-only registry composition using the shared MajikSKU capability contract |
| core/utils | Shared safe-data traversal, input readers, validation primitives, payload construction/parsing, inspection and caller-supplied migration helpers |
| src facade files | Supported package subpaths; `@thezelijah/majik-subscription/utils` resolves to `core/utils/index.ts` |

## MajikSKU and MajikMoney

MajikSKU's common constructor validates a JSON-safe metadata graph. MajikSubscription keeps live MajikMoney instances in its domain metadata, so the constructor passes a Money-to-DTO projection to the base class and restores typed Money values after construction. Its validation path temporarily supplies a serializable projection for the base validation, restores the live graph, then composes subscription-specific validation.

MajikMoney is the only money representation used by price components, costs, quotes and projections. A pricing or costing plan has one currency; currency conversion is never implicit.

## Pricing

A plan declares one currency and a recurring interval. Components can be recurring or one-time:
- Fixed amount.
- Unit/seat/account amount.
- Metered usage with optional increments and rounding.
- Volume tiering.
- Graduated tiering.
- Serializable extension descriptor with runtime quote callback.

Volume pricing chooses one unit rate for all measured units. Graduated pricing prices each tier's marginal band separately. Add-ons group components. Adjustments apply fixed/percentage discounts or surcharges scoped to recurring, one-time or all amounts; all-scope adjustments are pro-rated across the original quote subtotals and the split is retained. Taxes are explicit caller inputs. MRR uses the net recurring subtotal after recurring adjustments and before tax.

The quote is detached line data with gross and net recurring/one-time subtotals, per-scope discounts/surcharges, tax and grand totals.

## Runtime extensions

The plan stores a stable extension key and JSON configuration, not executable code. The application supplies a callback registry when quoting. This preserves JSON portability and ensures untrusted serialized data cannot become executable code.

MajikSubscription also composes the MajikSKU capability contract through a runtime-only `MajikSKUCapabilityRegistry`. Capabilities are supplied during construction, validated and registered by stable key, and available through the instance registry. Capability instances and their executable behavior are deliberately excluded from metadata and the V1 JSON envelope; consumers restore them explicitly when constructing a runtime plan.

## Shared core utilities and payload lifecycle

`core/utils/subscription-data.ts` owns one bounded, descriptor-based data traversal with clone, Money projection and Money rehydration modes. Shared own-property readers, bounded-array readers and validation primitives are reused by pricing, costing, entitlements, planning, factories and the domain constructor. This avoids maintaining slightly different security and validation implementations in each module.

`core/utils/index.ts` is the curated `@thezelijah/majik-subscription/utils` public entry point. It exposes safe cloning/merging, common assertions, factory construction, pure domain calculators and payload lifecycle helpers:

- `buildSubscriptionPayload` creates a normalized V1 plan payload from factory input.
- `parseSubscriptionPayload` validates a V1 payload into a MajikSubscription instance.
- `serializeSubscriptionPayload` emits canonical JSON text.
- `inspectSubscriptionPayload` returns a non-throwing validity and summary result.
- `migrateSubscriptionPayload` applies a caller-supplied, bounded, ordered migration chain.
- `upgradeSubscriptionPayload` returns a canonical current-version envelope.
- `isSubscriptionPayload` performs a boolean validity check.

Only V1 is bundled. Earlier-format transformations must be explicitly supplied by the application; this SDK does not guess undocumented legacy formats. Utilities are deterministic and do not perform network, persistence, payment, metering or authorization operations.

## Entitlements

Feature, seat and usage entitlements describe the commercial access a plan includes. Pure evaluators report whether a feature is granted, how requested seats compare with included and maximum capacity, and how current-period measured usage compares with included quota, rollover balance and optional hard cap. Missing feature grants and missing seat policies fail closed. An omitted seat maximum means no plan-level hard cap; seats above the included allocation are reported separately.

For usage, overage above the included allowance is distinct from excess above the optional hard maximum. The application may bill or otherwise handle overage up to the hard cap; consumption above the hard cap is outside the plan limit. Prior carryover is consumed first and expires at period end; only unused base included units may roll forward, bounded by the configured carryover cap and total-period maximum headroom. This prevents carryover from compounding across periods. The SDK does not resolve period boundaries, ingest events, persist counters, authorize subjects or reserve quota. The application owns authentication, authorization, event metering, usage reconciliation, persistence and concurrent quota enforcement. See [Entitlements and Usage Policies](ENTITLEMENTS.md) for examples.

## Costing and finance

Costing is resource-level and auditable: each component records category, financial treatment, direct/shared attribution, charge timing, rate, unit, quantity driver/scope and recurring interval. Cost drivers include fixed, per-subscriber, measured-unit, volume-tiered and graduated-tiered rates. Shared pools allocate caller-supplied amounts by fixed, subscriber, usage or revenue share; the estimate retains numerator, denominator, share, pool amount and period. Missing measured quantities fail validation. A zero allocation denominator yields an explicit null line and an incomplete estimate.

Cost-of-service (direct plus allocated delivery cost) is kept separate from operating expenses. Estimates expose direct, allocated, fixed, variable, recurring and one-time totals. Recurring cost lines normalize to monthly equivalents; one-time charges remain separate. Gross, contribution and operating profitability use net recurring revenue after scoped adjustments and before tax. Cost per subscriber and break-even helpers are explicit calculations from supplied assumptions. One-time revenue and costs stay distinct from recurring unit economics.

Planning distinguishes starting, new, churned, average-active and derived ending subscriber counts. The deprecated activeSubscribers field remains an average-only alias for compatibility and cannot produce logo churn without an opening balance. When no period average is provided, an opening/closing arithmetic mean is used as an explicit estimate. Finance derives logo churn, aggregate gross/net revenue churn, GRR, NRR, ARPU and simplified LTV; CAC payback and LTV:CAC are available only when a per-subscriber acquisition cost is supplied. The consolidated metrics result records its calculation basis and reasons for undefined values.

These are deterministic estimates over caller-supplied forecast and aggregate inputs. The SDK does not collect telemetry, determine taxes, persist costs, attribute customer cohorts or create accounting entries. See [Costing and Subscription Economics](COSTING.md) for resource-cost definitions and financial formulas.

## Mutation

Update methods clone and merge candidate data, normalize subscription-owned structures and validate before committing. Invalid updates restore previous data references and do not advance the update timestamp.

Direct edits to nested metadata can bypass automatic update semantics. Prefer public setters and update methods.

## Serialization

MajikSubscription owns schemaVersion; MajikSKU owns baseSchemaVersion. MajikMoney instances are converted to canonical Money JSON DTOs and rehydrated only when the DTO round-trips to MajikMoney's canonical output. The V1 parser rejects unsupported/missing envelope fields and mismatched base projections; protocol fixtures protect the serialized shape. Extension callbacks and derived projections are excluded. A plan snapshot is still not a customer agreement; see [Protocol V1](PROTOCOL.md) and [Future Customer Agreements and Immutable Plan Snapshots](AGREEMENTS_AND_SNAPSHOTS.md).
