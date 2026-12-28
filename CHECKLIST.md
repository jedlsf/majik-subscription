# MajikSubscription Architecture Checklist

## Architecture and package

- [x] Direct MajikSKU inheritance.
- [x] Reusable plan catalogue separated from customer agreements.
- [x] Branded caller-supplied SubscriptionId.
- [x] Explicit ESM package entry points.
- [x] MajikMoney and MajikSKU dependencies aligned with Majik SDK conventions.
- [x] Draft/private factory defaults and lifecycle values.
- [x] Actual folder structure documented in MASTERPLAN.md.
- [x] Factory preserves caller-supplied subscription ID and custom-attribute generics.
- [x] Constructor normalizes one bounded input snapshot rather than re-reading the caller object.
- [x] Serialization, deserialization and JSON string parsing enforce graph and input-size bounds.
- [x] JSON serialization preserves literal __proto__ data keys without prototype mutation.

## Billing and pricing

- [x] Day/week/month/year cadence contracts.
- [x] Fixed recurring and one-time components.
- [x] Unit/seat/account pricing.
- [x] Usage pricing with optional increments and rounding.
- [x] Volume and graduated tiers.
- [x] Optional and required add-ons with quantity controls.
- [x] Fixed and percentage discounts/surcharges.
- [x] Explicit caller-supplied tax amounts.
- [x] Serializable extension descriptors with quote-time callbacks.
- [x] Quote input graphs are cloned without invoking accessors.
- [x] Explicitly undefined optional quote fields are treated as omitted, including optional add-on quantity maps.
- [x] Quantity keys must reference configured components and remain within bounds.
- [x] Add-on selections validate known IDs, unique selections, integer quantities and maximums.
- [x] Required add-ons can be selected at quote time without requiring default quantities.
- [x] Base and nested add-on components share one aggregate component limit.
- [x] Explicit tax lines validate IDs, uniqueness, quantity limits and currency.
- [x] Extension registries accept Maps or own-data-property records; callback configuration is immutable.
- [x] Fixed add-on line quantities reflect the selected add-on quantity.
- [x] Empty costing currency follows a later pricing currency assignment; configured cross-currency costs are rejected.

## Entitlements, costing and planning

- [x] Feature entitlement flags with explicit fail-closed evaluation for disabled or unconfigured features.
- [x] Included and maximum seat allowances with additional-seat and remaining-capacity evaluation.
- [x] Usage allowances with day/week/month/year periods, included quotas and optional hard total-period limits.
- [x] Usage evaluation reports accepted/discarded carryover, remaining included units, overage and hard-maximum excess.
- [x] Rollover consumes prior carryover first and carries only unused base included units; prior carryover never compounds.
- [x] Pure feature, seat and usage evaluators are available as public functions and MajikSubscription convenience methods.
- [x] Entitlement normalization validates aggregate definition bounds, identifiers, supported fields and quantity ranges.
- [x] Application-owned enforcement boundaries and integration examples documented.
- [ ] Resource-level costing categories, drivers, units and billing intervals.
- [ ] Fixed, per-subscriber, measured-unit and tiered cost rates.
- [ ] Direct resource attribution and auditable shared-pool allocation.
- [ ] Cost-of-service versus operating-expense classification.
- [ ] Monthly cost estimates consume explicit usage quantities.
- [ ] Opening/new/churned/average-active subscriber forecast semantics.
- [ ] Net recurring MRR/ARR after scoped adjustments.
- [ ] Gross, contribution and operating profitability measures.
- [ ] Logo churn, revenue churn, GRR, NRR and ARPU.
- [ ] Assumption-based LTV, CAC payback and break-even calculations.

## Subscription economics design

- [x] Detailed design, formulas, example resources and implementation acceptance criteria documented in [Subscription Economics](docs/SUBSCRIPTION_ECONOMICS.md).
- [ ] Implement the designed costing, forecast, quote and metrics contracts before the first 2.0 release.

## Validation and serialization

- [x] MajikMoney-aware bounded cloning.
- [x] Accessor, circular-graph and unsupported-prototype rejection.
- [x] Pricing and costing currency validation.
- [x] Duplicate pricing/entitlement identifier checks.
- [x] MajikSKU and subscription validation composition.
- [x] Candidate normalization and update rollback.
- [x] Versioned MajikSubscription JSON envelope.
- [x] Canonical MajikMoney DTO conversion and rehydration.
- [x] Runtime extension callbacks excluded from JSON.

## Tests and docs

- [x] Pricing tests for fixed, unit, usage rounding, volume, graduated tiers, add-ons, adjustments, taxes, extensions and currency behavior.
- [x] Pricing tests for hostile quote inputs, unknown quantity keys, duplicate IDs, bounds and discount overflow.
- [x] Domain tests for factory defaults, currency transitions, rollback, JSON round-trip and prototype-safe attributes.
- [x] Entitlement tests for feature decisions, fail-closed behavior, seat boundaries, usage overage, hard caps, rollover and hostile inputs.
- [x] Domain tests for plan-level entitlement evaluator methods.
- [x] Entitlements and usage policy integration guide.
- [x] Financial projection and Money serialization tests.
- [x] Domain inheritance, defaults and accessor-safety tests.
- [x] README and API reference.
- [x] Masterplan, checklist and roadmap.
- [x] Installation and migration guide.
- [x] Architecture and protocol docs.
- [x] Architecture decisions and implementation scope consolidated into MASTERPLAN.md and docs/ARCHITECTURE.md.
- [x] Pull request template.
- [ ] Run typecheck in a network-enabled checkout (not executed in this authoring environment).
- [ ] Run all Vitest tests in a network-enabled checkout (test cases authored; execution pending).
- [ ] Run production build in a network-enabled checkout (not executed in this authoring environment).
- [ ] Verify external consumer imports and declarations.
- [ ] Complete independent code review.

## Release readiness

- [ ] Resolve all typecheck and test failures.
- [ ] Verify package tarball contents and export targets.
- [ ] Review migration notes against real legacy usage.
- [ ] Review V1 serialization fixtures and malformed-input cases.
- [ ] Merge after review and verification.
- [ ] Publish 2.0.0 only after release approval.

> Verification status: this authoring environment could not install dependencies or run the repository. No typecheck, test or build result is claimed as passing.
