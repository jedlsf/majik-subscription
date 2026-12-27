# MajikSubscription Domain Implementation Plan

**Goal:** Rebuild MajikSubscription as a modular subscription-plan catalogue SDK directly on MajikSKU.

**Architecture:** MajikSubscription owns plan metadata and directly extends MajikSKU. Focused modules own pricing, entitlements, costing, subscriber planning, finance and serialization. MajikMoney is the only monetary abstraction.

**Runtime:** TypeScript ESM, MajikSKU 0.1.x, MajikMoney 2.2.x, TypeScript 7.1.x, Vitest 5.x.

**Design spec:** ../specs/2026-12-28-subscription-domain-design.md

## Global constraints

- Never extend MajikService.
- Keep plan definitions separate from customer agreements.
- Keep all monetary data in MajikMoney.
- Never serialize executable extension callbacks.
- Never present financial projections as actual accounting.
- Validate complete candidate metadata before update commit.
- Public entry points must not expose internal source folders.

## Task 1 — Domain contracts and package foundation

Implement subscription constants, branded ID, metadata/settings/init/update contracts, pricing/entitlement/costing/planning/finance types, versioned JSON contract, ESM package exports and strict TypeScript/Vitest configuration.

Verification: targeted typecheck and contract tests.

## Task 2 — Money-aware data and pricing

Implement bounded cloning, Money DTO serialization/rehydration, fixed/unit/usage/tiered/extension pricing, add-ons and adjustments.

Tests:
- Base plus volume-tier quote.
- Graduated band quote.
- Recurring versus one-time amounts.
- Add-on quantity and required selection.
- Extension handler and wrong-currency result.

Verification: targeted pricing tests and full suite.

## Task 3 — Entitlements, costing and planning

Implement feature/seat/usage allowance normalization, fixed/per-subscriber/per-unit cost models and monthly subscriber forecasts.

Tests:
- Duplicate entitlement IDs.
- Invalid seat and usage limits.
- Cross-currency cost rejection.
- Duplicate forecast month and ordering.

Verification: targeted module tests.

## Task 4 — MajikSKU model, factory and finance

Implement the MajikSKU subclass, factory defaults, atomic updates, validation composition, quote/MRR/ARR, cost estimate and monthly projection methods.

Tests:
- Direct MajikSKU inheritance.
- Draft/private defaults.
- Billing/pricing interval consistency.
- Accessor rejection without getter invocation.
- Invalid update rollback.
- Projection arithmetic.

Verification: typecheck, full suite and production build.

## Task 5 — Protocol and public documentation

Implement V1 Money-aware JSON behavior and publish README, API, installation, migration, architecture, protocol, masterplan, checklist, roadmap and PR template. Ensure the documented folder tree matches committed repository paths.

Verification: manually check public links and compile examples in a local consumer.

## Task 6 — Final verification and review

Run npm run typecheck, npm test and npm run build.

Review:
- Public entry points and declaration output.
- Wrong currency, malformed tiers, duplicate IDs and oversized inputs.
- Failed update rollback and timestamp stability.
- Money serialization round-trip and unsupported schema versions.
- No accidental CI, payment, persistence or customer-agreement scope.

Record only checks actually executed. Complete independent code review before merge.
