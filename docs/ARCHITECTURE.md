# MajikSubscription Architecture

## Overview

MajikSubscription is a subscription-plan domain extension of MajikSKU. MajikSKU owns common catalogue identity and lifecycle. MajikMoney owns monetary representation and arithmetic.

\`\`\`text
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
\`\`\`

MajikSubscription extends MajikSKU directly, not MajikService. Subscription commercial terms and service-delivery policies are distinct.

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
| core/costing | Resource-level cost normalization, quantity drivers, shared-pool allocation and estimates |
| core/planning | Unambiguous opening/new/churned/average-active subscriber forecasts |
| core/finance | Net MRR/ARR, profitability, churn/retention, ARPU and monthly scenarios |
| core/validation | Subscription-specific validation composed with MajikSKU |
| core/serialization | Public facade for Money-aware serialization helpers |
| core/utils | Bounded clone, serialization and rehydration utilities |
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

Volume pricing chooses one unit rate for all measured units. Graduated pricing prices each tier's marginal band separately. Add-ons group components. Adjustments apply fixed/percentage discounts or surcharges. Taxes are explicit caller inputs.

The quote is detached line data with recurring, one-time, adjustment, tax and grand totals.

## Runtime extensions

The plan stores a stable extension key and JSON configuration, not executable code. The application supplies a callback registry when quoting. This preserves JSON portability and ensures untrusted serialized data cannot become executable code.

## Entitlements

Feature, seat and usage entitlements describe the commercial access a plan includes. Pure evaluators report whether a feature is granted, how requested seats compare with included and maximum capacity, and how current-period measured usage compares with included quota, rollover balance and optional hard cap. Missing feature grants and missing seat policies fail closed. An omitted seat maximum means no plan-level hard cap; seats above the included allocation are reported separately.

For usage, overage above the included allowance is distinct from excess above the optional hard maximum. The application may bill or otherwise handle overage up to the hard cap; consumption above the hard cap is outside the plan limit. Prior carryover is consumed first and expires at period end; only unused base included units may roll forward, bounded by the configured carryover cap and total-period maximum headroom. This prevents carryover from compounding across periods. The SDK does not resolve period boundaries, ingest events, persist counters, authorize subjects or reserve quota. The application owns authentication, authorization, event metering, usage reconciliation, persistence and concurrent quota enforcement. See [Entitlements and Usage Policies](ENTITLEMENTS.md) for examples.

## Costing and finance

Costing is designed to be resource-level and auditable: each component records category, financial treatment, direct/shared attribution, charge timing, rate, unit, quantity driver and interval. Cost drivers include fixed, per-subscriber, measured-unit and tiered rates. Shared infrastructure can be allocated by an explicit fixed share, subscriber share, usage share or revenue share. Monthly estimates must receive measured quantity inputs; a missing measurement must never silently appear as zero cost.

Cost-of-service (direct plus allocated delivery cost) is kept separate from operating expenses. Gross margin, contribution margin and operating margin use explicitly defined denominators. MRR/ARR use net recurring revenue after recurring adjustments and before tax; one-time revenue and taxes are separate.

Planning uses starting, new, churned and average-active subscriber counts. Aggregate caller-supplied revenue movements enable logo churn, revenue churn, GRR and NRR. ARPU and an assumption-based LTV estimate may be derived. All metrics remain scenario calculations from supplied values, not actual receipts, a customer ledger, cohort analytics or tax determinations. See [Subscription Economics](SUBSCRIPTION_ECONOMICS.md) for formulas and acceptance criteria.

## Mutation

Update methods clone and merge candidate data, normalize subscription-owned structures and validate before committing. Invalid updates restore previous data references and do not advance the update timestamp.

Direct edits to nested metadata can bypass automatic update semantics. Prefer public setters and update methods.

## Serialization

MajikSubscription owns schemaVersion; MajikSKU owns baseSchemaVersion. MajikMoney instances are converted to canonical Money JSON DTOs. Extension callbacks and derived projections are excluded. See [Protocol V1](PROTOCOL.md).
