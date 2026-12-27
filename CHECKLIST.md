# MajikSubscription Architecture Checklist

## Architecture and package

- [x] Direct MajikSKU inheritance.
- [x] Reusable plan catalogue separated from customer agreements.
- [x] Branded caller-supplied SubscriptionId.
- [x] Explicit ESM package entry points.
- [x] MajikMoney and MajikSKU dependencies aligned with Majik SDK conventions.
- [x] Draft/private factory defaults and lifecycle values.
- [x] Actual folder structure documented in MASTERPLAN.md.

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

## Entitlements, costing and planning

- [x] Feature entitlement flags.
- [x] Included and maximum seat allowances.
- [x] Usage allowances, limits and rollover.
- [x] Fixed, per-subscriber and per-unit costing.
- [x] Monthly active/new/churned subscriber forecasts.
- [x] Derived MRR and ARR.
- [x] Derived monthly revenue, cost, profit and margin estimates.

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

- [x] Pricing tests for flat, volume, graduated, add-on, extension and currency behavior.
- [x] Entitlement tests.
- [x] Financial projection and Money serialization tests.
- [x] Domain inheritance, defaults and accessor-safety tests.
- [x] README and API reference.
- [x] Masterplan, checklist and roadmap.
- [x] Installation and migration guide.
- [x] Architecture and protocol docs.
- [x] Architecture decisions and implementation scope consolidated into MASTERPLAN.md and docs/ARCHITECTURE.md.
- [x] Pull request template.
- [ ] Run typecheck in a network-enabled checkout.
- [ ] Run all Vitest tests in a network-enabled checkout.
- [ ] Run production build in a network-enabled checkout.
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
