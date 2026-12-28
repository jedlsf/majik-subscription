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

## Core architecture and developer experience

- [x] Align the domain structure with MajikProduct and MajikService peer conventions.
- [x] Add a first-class `src/core/capabilities` barrel over the MajikSKU runtime capability registry.
- [x] Add an optional, typed fourth capability generic to the plan, constructor and factory contracts.
- [x] Keep capability instances runtime-only and exclude them from plan metadata and V1 JSON.
- [x] Add a first-class `src/core/protocol` module for strict V1 envelope validation.
- [x] Consolidate clone, Money projection and Money rehydration into one bounded descriptor-based traversal.
- [x] Centralize repeated object, string, quantity, Money and month assertions under `src/core/utils`.
- [x] Add `src/core/utils/index.ts` as the curated developer utility barrel.
- [x] Export `./utils` from `dist/core/utils/index.js` and matching declarations.
- [x] Preserve `src/utils.ts` as a compatibility forwarding facade.
- [x] Add payload builders, parsers, serializers, inspectors, validators, explicit migration and upgrade helpers.
- [x] Keep migration transforms caller-supplied; do not invent unsupported legacy protocol conversions.
- [x] Add focused utility, capability and external consumer tests.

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
- [x] Resource-level cost categories for database, compute, storage, WAF/security, network, backup, monitoring, maintenance, support, licensing and custom resources.
- [x] Fixed, per-subscriber, measured-unit and volume/graduated tiered cost rates.
- [x] Explicit rate units, recurring billing intervals and one-time charges.
- [x] Plan-total and per-subscriber measured quantity scopes without double counting.
- [x] Direct resource attribution and auditable shared-pool allocation with explicit numerator, denominator and amount.
- [x] Explicit incomplete state for zero-denominator shared allocations.
- [x] Cost-of-service versus operating-expense classification.
- [x] Direct, allocated, fixed, variable, recurring and one-time cost totals.
- [x] Monthly cost estimates consume explicit resource quantities; missing measurements are rejected rather than treated as zero.
- [x] Recurring/one-time/all adjustment scopes with auditable pro-rata allocation for all-scope adjustments.
- [x] Net recurring MRR/ARR after recurring adjustments and before tax; one-time revenue and taxes remain separate.
- [x] Recurring gross, contribution and operating profitability measures.
- [x] Cost per subscriber and explicit-assumption break-even subscriber calculation.
- [x] Explicit starting/new/churned/average-active forecast semantics and derived ending subscriber counts.
- [x] Deprecated activeSubscribers compatibility as average-only input without fabricated opening/ending balances.
- [x] Bounded integer subscriber movement validation, expected-churn rounding and negative-ending rejection.
- [x] Logo churn and subscriber growth with null handling for missing/zero opening balances.
- [x] Aggregate MajikMoney MRR movements, closing MRR, gross/net revenue churn, GRR and NRR.
- [x] Revenue retention excludes new MRR; zero opening MRR yields null rates and reductions cannot exceed opening MRR.
- [x] ARPU and simplified LTV from net MRR, recurring gross margin and positive monthly logo churn.
- [x] Optional per-subscriber CAC payback and LTV:CAC with currency, positivity and missing-input guards.
- [x] Consolidated subscription metrics result with calculation basis and undefined-metric reasons.
- [x] Plan convenience methods and standalone public planning/finance helpers.

## Subscription economics design

- [x] Detailed design, formulas, example resources and implementation acceptance criteria documented in [Subscription Economics](docs/SUBSCRIPTION_ECONOMICS.md).
- [x] Implement Phase 3 resource costing, quote adjustment scopes and recurring unit-economics contracts.
- [x] Implement Phase 4 subscriber forecast refinement, churn/retention and aggregate metrics.
- [x] Implement Phase 5 strict V1 protocol validation, Money DTO canonicality, compatibility fixtures, package consumer verification harness and agreement snapshot boundary documentation.

## Validation and serialization

- [x] MajikMoney-aware bounded cloning.
- [x] Accessor, circular-graph and unsupported-prototype rejection.
- [x] Pricing and costing currency validation.
- [x] Duplicate pricing/entitlement identifier checks.
- [x] MajikSKU and subscription validation composition.
- [x] Candidate normalization and update rollback.
- [x] Versioned MajikSubscription V1 JSON envelope and MajikSKU base V1 envelope remain versioned independently.
- [x] Strict V1 envelope key validation rejects missing, unknown and contradictory root projections.
- [x] MajikSubscription metadata/settings envelope fields are explicitly bounded to the supported V1 contract.
- [x] Canonical MajikMoney DTO conversion, round-trip canonicality checks and rehydration.
- [x] Parsing a typed in-memory toJSON projection preserves live MajikMoney instances.
- [x] Runtime extension callbacks excluded from JSON.

## Final security hardening — Phase 7

- [x] Align subscription-owned property, array and forecast limits with the shared MajikSKU data envelope.
- [x] Enforce the 2 MiB UTF-8 limit before parsing JSON text and across direct object-graph cloning.
- [x] Count aggregate encoded graph bytes, visited nodes and nesting depth during descriptor-safe traversal.
- [x] Use null-prototype detached records and serialization-shielded arrays/DTOs.
- [x] Reject unknown nested description, billing, interval, system, pricing-variant and forecast fields.
- [x] Snapshot financial, planning and cost-estimate inputs before calculation.
- [x] Revalidate detached metadata/settings and preflight plan instance descriptors before inherited SKU validation.
- [x] Add dedicated adversarial tests for prototype serialization hijacking, constructor/prototype payloads, nested schema smuggling, direct-object limits, financial accessors and post-construction tampering.
- [ ] Run the dedicated security suite and the complete Vitest suite in the dependency-installed checkout.
- [ ] Run typecheck, production build, npm package verification and external consumer verification after security changes.
- [ ] Review the documented same-realm Proxy, authenticity, replay and mutable-catalogue limitations.

## Tests and docs

- [x] Pricing tests for fixed, unit, usage rounding, volume, graduated tiers, add-ons, adjustments, taxes, extensions and currency behavior.
- [x] Pricing tests for hostile quote inputs, unknown quantity keys, duplicate IDs, bounds and discount overflow.
- [x] Domain tests for factory defaults, currency transitions, rollback, JSON round-trip and prototype-safe attributes.
- [x] Entitlement tests for feature decisions, fail-closed behavior, seat boundaries, usage overage, hard caps, rollover and hostile inputs.
- [x] Domain tests for plan-level entitlement evaluator methods.
- [x] Entitlements and usage policy integration guide.
- [x] Resource costing tests for direct/shared allocation, intervals, units, tiered drivers, one-time charges, missing measurements and currency.
- [x] Financial projection tests for net recurring adjustments, cost classification, incomplete allocations, profitability and break-even.
- [x] Financial projection and Money serialization tests.
- [x] Protocol V1 fixtures for minimal and nested-MajikMoney plan envelopes.
- [x] Malformed protocol tests for schema markers, missing/unknown keys, inconsistent projections, non-canonical Money DTOs, unsupported currency, invalid JSON and payload-size limits.
- [x] External consumer TypeScript fixture covering root, domain, utils, types and enums entry points.
- [x] Repeatable npm pack manifest, export-target, runtime-import and external declaration verifier.
- [x] Subscriber planning tests for movement arithmetic, average basis, expected-churn rounding, legacy compatibility, bounds and period replacement.
- [x] Aggregate revenue churn/retention tests for closing MRR, new-MRR exclusion, zero bases, currency mismatch and invalid reductions.
- [x] Consolidated metrics tests for ARPU, LTV, CAC payback, LTV:CAC and undefined metric reasons.
- [x] Domain inheritance, defaults and accessor-safety tests.
- [x] Shared utility tests for safe clone/merge, canonical Money projection/rehydration and payload lifecycle helpers.
- [x] Runtime capability registry tests proving capability instances remain excluded from serialized plan data.
- [x] README and API reference.
- [x] Masterplan, checklist and roadmap.
- [x] Installation and migration guide.
- [x] Architecture and protocol docs.
- [x] Future customer-agreement and immutable plan snapshot design documented.
- [x] Architecture decisions and implementation scope consolidated into MASTERPLAN.md and docs/ARCHITECTURE.md.
- [x] Pull request template.
- [ ] Run typecheck in a network-enabled checkout (not executed in this authoring environment).
- [ ] Run all Vitest tests in a network-enabled checkout (test cases authored; execution pending).
- [ ] Run production build in a network-enabled checkout (not executed in this authoring environment).
- [ ] Execute the external package consumer verifier after installing dependencies (harness authored; execution pending).
- [ ] Complete independent code review.

## Release readiness

- [ ] Resolve all typecheck and test failures.
- [ ] Execute npm pack contents/export target verification through npm run verify:package.
- [ ] Review migration notes against real legacy usage.
- [ ] Execute and review V1 serialization fixtures and malformed-input cases.
- [ ] Merge after review and verification.
- [ ] Publish 2.0.0 only after release approval.

> Verification status: this authoring environment could not install dependencies or run the repository. No typecheck, test or build result is claimed as passing.
