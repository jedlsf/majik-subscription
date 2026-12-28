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
| core/entitlements | Feature, seat and usage allowance validation |
| core/costing | Cost normalization and estimates |
| core/planning | Monthly subscriber forecast normalization |
| core/finance | Derived monthly financial scenarios |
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

Feature, seat and usage entitlements describe the commercial access a plan includes. The application owns authentication, authorization, event metering, usage reconciliation and concurrent quota enforcement.

## Costing and finance

Costing supports fixed, per-subscriber and per-unit inputs. Monthly planning is supplied by the caller. It does not forecast demand. MRR/ARR and financial projection values are derived from plans and assumptions; they are not actual receipts, ledger entries or tax determinations.

## Mutation

Update methods clone and merge candidate data, normalize subscription-owned structures and validate before committing. Invalid updates restore previous data references and do not advance the update timestamp.

Direct edits to nested metadata can bypass automatic update semantics. Prefer public setters and update methods.

## Serialization

MajikSubscription owns schemaVersion; MajikSKU owns baseSchemaVersion. MajikMoney instances are converted to canonical Money JSON DTOs. Extension callbacks and derived projections are excluded. See [Protocol V1](PROTOCOL.md).
