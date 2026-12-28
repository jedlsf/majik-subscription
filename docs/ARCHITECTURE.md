# MajikSubscription Architecture

## Overview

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

MajikSubscription extends MajikSKU directly, not MajikService. Subscription commercial terms and service-delivery policies are distinct.

## Domain identity

One class instance is one independently catalogueable plan. Its ID is caller-supplied and validated. Common name, slug, category, description, photos, timestamps, visibility, restriction and lifecycle semantics remain owned by MajikSKU.

The object is not a per-customer agreement. A separate agreement domain should reference its plan ID and capture immutable accepted terms.

## Module responsibilities

| Module | Responsibility |
| --- | --- |
| core/majik-subscription.ts | MajikSKU subclass, update/validation, domain methods, JSON projection and parsing |
| core/capabilities | MajikSKU capability registry and public capability contracts |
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
| core/protocol | Strict V1 envelope validation and Money-aware payload decoding |
| core/serialization | Serialization contracts and DTO definitions |
| core/utils | Shared validation primitives, bounded clone/serialization, payload lifecycle helpers and public utility barrel |
| src facade files | Supported package subpaths |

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

## Entitlements

Feature, seat and usage entitlements describe the commercial access a plan includes. Pure evaluators report whether a feature is granted, how requested seats compare with included and maximum capacity, and how current-period measured usage compares with included quota, rollover balance and optional hard cap. Missing feature grants and missing seat policies fail closed. An omitted seat maximum means no plan-level hard cap; seats above the included allocation are reported separately.

For usage, overage above the included allowance is distinct from excess above the optional hard maximum. The application may bill or otherwise handle overage up to the hard cap; consumption above the hard cap is outside the plan limit. Prior carryover is consumed first and expires at period end; only unused base included units may roll forward, bounded by the configured carryover cap and total-period maximum headroom. This prevents carryover from compounding across periods. The SDK does not resolve period boundaries, ingest events, persist counters, authorize subjects or reserve quota. The application owns authentication, authorization, event metering, usage reconciliation, persistence and concurrent quota enforcement. See [Entitlements and Usage Policies](ENTITLEMENTS.md) for examples.

## Costing and finance

Costing is resource-level and auditable: each component records category, financial treatment, direct/shared attribution, charge timing, rate, unit, quantity driver/scope and recurring interval. Cost drivers include fixed, per-subscriber, measured-unit, volume-tiered and graduated-tiered rates. Shared pools allocate caller-supplied amounts by fixed, subscriber, usage or revenue share; the estimate retains numerator, denominator, share, pool amount and period. Missing measured quantities fail validation. A zero allocation denominator yields an explicit null line and an incomplete estimate.

Cost-of-service (direct plus allocated delivery cost) is kept separate from operating expenses. Estimates expose direct, allocated, fixed, variable, recurring and one-time totals. Recurring cost lines normalize to monthly equivalents; one-time charges remain separate. Gross, contribution and operating profitability use net recurring revenue after scoped adjustments and before tax. Cost per subscriber and break-even helpers are explicit calculations from supplied assumptions. One-time revenue and costs stay distinct from recurring unit economics.

Planning distinguishes starting, new, churned, average-active and derived ending subscriber counts. The deprecated activeSubscribers field remains an average-only alias for compatibility and cannot produce logo churn without an opening balance. When no period average is provided, an opening/closing arithmetic mean is used as an explicit estimate. Finance derives logo churn, aggregate gross/net revenue churn, GRR, NRR, ARPU and simplified LTV; CAC payback and LTV:CAC are available only when a per-subscriber acquisition cost is supplied. The consolidated metrics result records its calculation basis and reasons for undefined values.

These are deterministic estimates over caller-supplied forecast and aggregate inputs. The SDK does not collect telemetry, determine taxes, persist costs, attribute customer cohorts or create accounting entries. See [Costing](COSTING.md) and [Subscription Economics](SUBSCRIPTION_ECONOMICS.md) for formulas and acceptance criteria.

## Mutation

Update methods clone and merge candidate data, normalize subscription-owned structures and validate before committing. Invalid updates restore previous data references and do not advance the update timestamp.

Direct edits to nested metadata can bypass automatic update semantics. Prefer public setters and update methods.

## Capabilities and protocol

MajikSubscription exposes the MajikSKU capability registry and capability types through `core/capabilities`, following MajikProduct and MajikService. Serializable plan entitlements remain separate from runtime capability registrations. Strict V1 envelope validation and Money rehydration live in `core/protocol`; the domain class delegates parsing to that protocol boundary. The curated `core/utils` barrel contains pure domain helpers and developer-facing payload operations.

## Serialization

MajikSubscription owns schemaVersion; MajikSKU owns baseSchemaVersion. MajikMoney instances are converted to canonical Money JSON DTOs and rehydrated only when the DTO round-trips to MajikMoney's canonical output. The V1 parser rejects unsupported/missing envelope fields and mismatched base projections; protocol fixtures protect the serialized shape. Extension callbacks and derived projections are excluded. A plan snapshot is still not a customer agreement; see [Protocol V1](PROTOCOL.md) and [Future Customer Agreements and Immutable Plan Snapshots](AGREEMENTS_AND_SNAPSHOTS.md).
