# MajikSubscription Roadmap

## Phase 0 — Domain boundary and package foundation

- Establish direct MajikSKU inheritance and caller-owned plan identity.
- Separate reusable plan catalogue data from customer agreements.
- Standardize ESM exports, strict TypeScript, Vitest and package metadata.
- Publish architecture, masterplan, checklist, roadmap and PR conventions.

## Phase 1 — Modular commercial pricing

- Define billing interval and terms.
- Implement fixed, unit, usage, volume and graduated components.
- Add add-on selection and quantity limits.
- Add fixed/percentage adjustments and explicit tax lines.
- Support serializable extension descriptors with runtime quote callbacks.
- Expand tests for edge cases and arithmetic.

## Phase 2 — Entitlements and usage policies

- Model feature availability.
- Add seat caps and included allocations.
- Add usage quota periods, limits and rollover.
- Provide integration examples for application-owned enforcement.

## Phase 3 — Costing and subscription economics

- Model fixed, per-subscriber and per-unit costs.
- Derive MRR and ARR from recurring quotes.
- Calculate monthly revenue, cost, gross profit and margin.
- Add more scenario inputs for expenses and one-time fees.

## Phase 4 — Subscriber planning and forecasting integration

- Normalize monthly active/new/churned subscriber forecasts.
- Support explicit churn assumptions.
- Add scenario comparison helpers if demand materializes.
- Keep forecasting algorithms outside the core SDK.

## Phase 5 — Protocol and interoperability hardening

- Maintain the versioned V1 JSON envelope.
- Verify canonical MajikMoney DTO behavior.
- Add malformed-input and protocol compatibility fixtures.
- Verify package exports and declarations in external consumers.
- Document future agreement references and plan snapshots.

## Phase 6 — Separate customer agreement domain (future design)

Potential future scope, intentionally excluded from this plan SDK:
- Customer-specific subscription agreement identity.
- Agreed plan and price snapshots.
- Start/end dates and billing periods.
- Renewal, pause, cancellation and proration events.
- Payment provider, invoice and retry integration.
- Idempotent webhook/event ingestion and persistence.

This work should be designed as a separate domain/package. It must not turn MajikSubscription into a customer database or payment processor.
