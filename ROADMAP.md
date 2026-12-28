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

## Phase 3 — Detailed costing and subscription unit economics

- Model resource-level database, compute, storage, WAF/security, network, backup, monitoring, maintenance, support, licensing and custom cost lines.
- Support fixed, per-subscriber, measured-unit and volume/graduated tiered cost drivers with explicit units and billing intervals.
- Separate direct resource use from shared-pool allocation with reproducible allocation bases.
- Separate cost of service from operating expenses; expose direct, allocated, fixed, variable, recurring and one-time totals.
- Pass measured resource quantities into monthly projections and prevent silent zero-usage costing.
- Apply recurring price adjustments to net MRR/ARR and profitability; keep one-time revenue and taxes separate.
- Calculate cost per subscriber, gross profit/margin, contribution margin, operating profit/margin and break-even subscribers.

## Phase 4 — Subscriber planning, churn and retention metrics

- Replace ambiguous active-subscriber forecasts with starting, new, churned and average-active counts.
- Derive logo churn and subscriber growth from explicit period inputs.
- Accept aggregate opening/new/expansion/contraction/churned/reactivation MRR movements.
- Calculate revenue churn, GRR, NRR, ARPU and an assumption-based LTV estimate.
- Add optional CAC payback and LTV:CAC helpers when callers supply acquisition assumptions.
- Expose one consolidated subscription metrics result plus thin convenience methods.
- Keep demand prediction, customer-level cohorts and event collection outside the core SDK.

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
