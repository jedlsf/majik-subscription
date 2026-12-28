# MajikSubscription Masterplan

## Vision and domain boundary

MajikSubscription is the reusable subscription-plan domain model in the Majik SDK family. It describes the commercial offer a business publishes and uses for catalogues, quoting, entitlements, subscriber growth assumptions, recurring-revenue analysis, cost modelling and SaaS financial scenarios.

One MajikSubscription instance represents one independently catalogueable plan. It is not one customer's individual subscription agreement. A separate agreement domain may reference a plan and capture a customer's accepted terms, price snapshot, dates, billing periods, renewal and cancellation lifecycle.

MajikSubscription extends MajikSKU directly. It does not extend MajikService. Recurring charges do not make a subscription a service-delivery object.

## Exact repository folder structure

This is the current target structure for the SDK after Phase 6. It uses expanded file paths rather than shorthand grouping so the documented layout can be compared directly with the repository tree.

```text
majik-subscription/
├── .github/
│   └── PULL_REQUEST_TEMPLATE.md
├── .gitignore
├── docs/
│   ├── AGREEMENTS_AND_SNAPSHOTS.md
│   ├── ARCHITECTURE.md
│   ├── COSTING.md
│   ├── ENTITLEMENTS.md
│   ├── PROTOCOL.md
│   ├── SUBSCRIPTION_ECONOMICS.md
│   └── UTILITIES.md
├── src/
│   ├── core/
│   │   ├── capabilities/
│   │   │   └── index.ts
│   │   ├── constants/
│   │   │   └── subscription.ts
│   │   ├── contracts/
│   │   │   ├── subscription-costing.ts
│   │   │   ├── subscription-domain.ts
│   │   │   ├── subscription-entitlements.ts
│   │   │   ├── subscription-finance.ts
│   │   │   ├── subscription-planning.ts
│   │   │   ├── subscription-pricing.ts
│   │   │   └── subscription-serialization.ts
│   │   ├── costing/
│   │   │   ├── index.ts
│   │   │   └── subscription-costing.ts
│   │   ├── entitlements/
│   │   │   ├── index.ts
│   │   │   └── subscription-entitlements.ts
│   │   ├── factory/
│   │   │   ├── index.ts
│   │   │   └── create-majik-subscription.ts
│   │   ├── finance/
│   │   │   ├── index.ts
│   │   │   └── subscription-finance.ts
│   │   ├── protocol/
│   │   │   ├── index.ts
│   │   │   └── subscription-protocol.ts
│   │   ├── planning/
│   │   │   ├── index.ts
│   │   │   └── subscription-planning.ts
│   │   ├── pricing/
│   │   │   ├── index.ts
│   │   │   └── subscription-pricing.ts
│   │   ├── serialization/
│   │   │   └── subscription-serialization.ts
│   │   ├── types/
│   │   │   ├── subscription-attributes.ts
│   │   │   └── subscription-id.ts
│   │   ├── utils/
│   │   │   ├── index.ts
│   │   │   ├── payload.ts
│   │   │   ├── subscription-data.ts
│   │   │   └── validation.ts
│   │   ├── validation/
│   │   │   ├── index.ts
│   │   │   └── subscription-validation.ts
│   │   ├── index.ts
│   │   └── majik-subscription.ts
│   ├── enums.ts
│   ├── index.ts
│   ├── majik-subscription.ts
│   ├── types.ts
│   └── utils.ts
├── scripts/
│   └── verify-package.mjs
├── tests/
│   ├── consumer/
│   │   └── public-api.consumer.mts
│   ├── fixtures/
│   │   ├── protocol-v1-minimal.json
│   │   └── protocol-v1-money.json
│   ├── protocol/
│   │   └── subscription-protocol.test.ts
│   ├── utils/
│   │   └── subscription-utils.test.ts
│   ├── costing/
│   │   └── subscription-costing.test.ts
│   ├── domain/
│   │   └── majik-subscription.test.ts
│   ├── entitlements/
│   │   └── subscription-entitlements.test.ts
│   ├── finance/
│   │   └── subscription-finance.test.ts
│   ├── planning/
│   │   └── subscription-planning.test.ts
│   └── pricing/
│       └── subscription-pricing.test.ts
├── API_REFERENCE.md
├── CHECKLIST.md
├── CONTRIBUTING.md
├── INSTALLATION_GUIDE.md
├── LICENSE
├── MIGRATION_GUIDE.md
├── MASTERPLAN.md
├── README.md
├── RELEASE_NOTES.md
├── ROADMAP.md
├── SECURITY.md
├── package-lock.json
├── package.json
├── tsconfig.build.json
├── tsconfig.json
└── vitest.config.ts
```

## Folder responsibilities

| Path | Responsibility |
| --- | --- |
| src/core/capabilities | MajikSKU capability registry and public capability contracts |
| src/core/constants | Lifecycle, classification, schema version and limits |
| src/core/contracts | Billing, pricing, entitlement, costing, planning, finance and serialization contracts |
| src/core/types | Branded plan ID and JSON-compatible custom attributes |
| src/core/factory | Factory defaults and constructor input normalization |
| src/core/pricing | Component normalization, tiering, add-ons and quote calculation |
| src/core/entitlements | Feature, seat and usage policy normalization and deterministic evaluation |
| src/core/costing | Resource category/rate normalization, recurring interval conversion, direct/shared allocation and auditable cost estimation |
| src/core/planning | Bounded subscriber movement normalization, legacy average-only compatibility and derived churn/growth metrics |
| src/core/finance | Net MRR/ARR, profitability, aggregate revenue churn/retention, ARPU, LTV and optional CAC efficiency |
| src/core/validation | Subscription validation composed with MajikSKU |
| src/core/protocol | Strict V1 envelope validation, Money-aware rehydration and payload decoding |
| src/core/serialization | Serialization contracts and protocol DTO types |
| src/core/utils | Shared validation primitives, bounded clone/serialization, payload build/parse/inspect/upgrade/migration and curated public barrel |
| src facades | Supported package imports; internal core paths remain private |
| scripts/verify-package.mjs | npm tarball, public export, runtime and external declaration verification |
| tests | Domain-focused Vitest specifications, fixed protocol fixtures and isolated public consumer type fixture |

## Goals

1. Support SaaS, memberships, digital services and recurring access offers.
2. Combine fixed, unit, seat, account, usage, volume and graduated pricing.
3. Support add-ons, custom pricing extensions and adjustments.
4. Represent plan entitlements independently from price.
5. Use MajikMoney for every monetary value and calculation.
6. Accept monthly subscriber forecasts and derive MRR, ARR, resource-level costs, margins, churn, retention, ARPU and profit projections.
7. Follow MajikProduct/MajikService organization, package export and validation conventions.
8. Keep serialized plan definitions declarative; callbacks are runtime-only.
9. Distinguish estimates from actual finance/accounting records.

## Non-goals

- Customer accounts or individual subscription agreements.
- Payment collection, retries, invoicing, refunds, dunning or webhook processing.
- Billing event scheduling.
- Persistence, concurrency control, distributed locks or transaction management.
- Authentication, authorization, access enforcement or usage-event ingestion.
- Tax determination, accounting policy or legal compliance decisions.
- Automatic demand prediction.

## Domain contracts

**Identity and lifecycle.** MajikSKU owns ID, name, slug, category, SKU code, descriptions, photos, timestamps, visibility, lifecycle and restriction semantics. SubscriptionId is branded and caller-generated.

**Billing terms.** The plan includes a day/week/month/year interval, optional trial, cancellation notice, proration policy and default auto-renew intent. These fields do not schedule invoices or authorize charges.

**Modular pricing.** One price plan has one currency and one interval. Components include fixed, unit, usage, volume-tiered, graduated-tiered and extension kinds. Components may be recurring or one-time. Add-ons group components and define selection quantities. Adjustments are fixed or percentage discounts/surcharges. Taxes are explicit quote inputs.

**Entitlements.** Entitlements describe feature flags, included/maximum seats, usage allowances, maxima and optional rollover. Pure evaluators return feature-access, seat-allocation and current-period usage decisions. Usage above the included allowance is reported separately from a configured hard maximum. Rollover is capped, consumed before the current-period base quota and never compounds prior carryover. The consuming application owns authorization, metering, period resolution, persistence and atomic enforcement; the SDK does not make stateful access decisions.

**Costing.** Resource costs are itemized by category, explicit unit, interval, driver, quantity scope, attribution, charge timing and financial treatment. Fixed, per-subscriber, measured-unit, tiered and shared-pool drivers are supported. Direct and allocated costs, cost of service, operating expenses, fixed/variable, recurring and one-time totals are returned separately. Estimates require measured quantities and period-specific shared-pool inputs; undefined allocations remain explicit. **Planning.** Forecasts now distinguish starting, new, churned, average-active and derived ending subscriber counts. The deprecated activeSubscribers field remains an average-only compatibility alias; it cannot fabricate an opening balance or logo churn.

**Finance.** MRR and ARR use net recurring revenue after scoped adjustments and before tax. Monthly projections expose recurring gross/contribution/operating profit and margin, cost per subscriber, break-even helpers and explicit one-time amounts. Aggregate inputs calculate logo churn, gross/net revenue churn, GRR, NRR and ARPU. Simplified LTV uses ARPU, gross margin and monthly logo churn; optional CAC payback and LTV:CAC require explicit per-subscriber acquisition cost. Outputs are estimates, not ledger entries.

## Phase 4 implementation boundary

Phase 4 adds explicit subscriber movement semantics and a consolidated subscriber-economics layer. Ending balances are derived from opening + new - churned; average active subscribers are caller-supplied or approximated by the opening/closing arithmetic mean. The V1 activeSubscribers field remains a deprecated average-only alias. Aggregate MRR movements produce closing MRR, gross/net revenue churn, GRR and NRR, with new MRR excluded from retention ratios. ARPU and simplified LTV are derived only from available recurring assumptions; CAC payback and LTV:CAC require explicit per-subscriber CAC. The SDK still does not ingest events, perform cohort analysis or predict demand. Implementation status is separate from typecheck, test, build and consumer verification in CHECKLIST.md.

## Phase 0 and Phase 1 completion boundary

Phase 0 establishes the MajikSKU-derived catalogue domain, caller-owned identity, ESM package boundaries, safe data handling, validation, serialization and public factory generics. Phase 1 establishes validated billing intervals and modular quotes for fixed, unit, usage, volume, graduated, add-on, adjustment, tax and runtime extension pricing. The implementation is complete; typecheck, test, build and external-consumer verification remain separately tracked in CHECKLIST.md and are not claimed as passed.

## Phase 2 implementation boundary

Phase 2 supplies validated entitlement definitions and deterministic, side-effect-free evaluators for feature availability, seat allocation and per-period usage allowances. It includes capped carryover calculations and integration guidance for application-owned enforcement. It does not add customer agreements, authorization, usage-event ingestion, persistence, clocks or concurrent quota reservation. Implementation completion is tracked separately from local typecheck, test, build and external-consumer verification in CHECKLIST.md.

## Phase 3 implementation boundary

Phase 3 implements the detailed resource-costing model, explicit measured quantity and shared-pool inputs, interval-normalized recurring cost estimates, one-time costs, scoped quote adjustments, net recurring revenue, classified cost totals, profitability and break-even helpers. It does not collect telemetry, persist portfolio pools, determine tax, or write accounting entries. Implementation completion is separate from typecheck, test, build, external-consumer and review verification in CHECKLIST.md.

## Subscription economics design

See [Subscription Economics](docs/SUBSCRIPTION_ECONOMICS.md) for the detailed cost dimensions, resource drivers, shared-cost allocation, quote-adjustment semantics, Phase 3 formulas and Phase 4 metrics design. Phase 3 and Phase 4 implementation scopes are complete; verification remains tracked in CHECKLIST.md.

## Approaches considered

- **Direct MajikSKU extension — selected.** Reuses common catalogue identity and lifecycle without importing unrelated service-delivery behavior.
- **Extend MajikService — rejected.** Couples a subscription plan to bookings, service availability, rental and capacity policies. A recurring price does not make a plan a service.
- **Independent root model — rejected.** Duplicates SKU identity, lifecycle, validation and base serialization.

## Implementation constraints

TypeScript ESM, strict compiler settings, Vitest, MajikSKU and MajikMoney. No ID generator dependency. Public imports are facades; internal core paths remain private. Public APIs carry useful JSDoc. Input cloning is bounded and rejects accessors, unsupported prototypes and circular graphs. Updates normalize and validate the entire candidate before commit. JSON schema version is independent of npm version. Runtime extension callbacks and derived projections are excluded from plan JSON.

## Protocol and compatibility

The npm package redesign is a breaking 2.0.0 release. The JSON envelope owns schemaVersion 1 independently from baseSchemaVersion 1 owned by MajikSKU. Legacy 1.x snapshots require an explicit migration transform.

## Initial PR deliverables

MajikSKU-derived plan class and factory; modular pricing, add-ons, entitlements, costing, planning and finance; Money-aware validation and V1 serialization; public ESM facades and package configuration; focused tests; README, masterplan, checklist, roadmap, API, installation and migration guides; architecture/protocol docs, design record, execution plan and PR template.


## Phase 6 — SDK simplification and developer utility surface

This phase aligns the internal structure with MajikProduct and MajikService without moving or deleting the established pricing, entitlement, costing, planning or finance contracts. Repeated record/string/quantity/Money/interval validation is shared in `src/core/utils/validation.ts`; the V1 wire envelope is isolated in `src/core/protocol`; and the MajikSKU capability registry is surfaced through `src/core/capabilities`.

The public `./utils` package export now resolves directly to `dist/core/utils/index`. It exposes pure domain functions, safe data transforms, the factory, and payload lifecycle helpers for building, parsing, serializing, inspecting, upgrading and explicitly migrating payloads. The migration helper deliberately requires an application-supplied transform; the SDK does not invent compatibility rules for unknown legacy schemas.

No business capability, pricing rule, calculation formula, persisted field or V1 schema marker is intentionally removed or changed by this refactor. Typecheck, tests, package verification and independent review remain separately tracked in CHECKLIST.md.
