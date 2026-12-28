# MajikSubscription Roadmap

## Phase 0 — Domain boundary and package foundation — implementation complete; verification pending

- [x] Establish direct MajikSKU inheritance and caller-owned plan identity.
- [x] Separate reusable plan catalogue data from customer agreements.
- [x] Standardize ESM exports, strict TypeScript, Vitest and package metadata.
- [x] Publish architecture, masterplan, checklist and PR conventions.
- [x] Enforce bounded, accessor-safe cloning, serialization, parsing and transactional updates.
- [x] Preserve caller-supplied ID and custom-attribute generics through the public factory.

Implementation status is complete for this phase. Typecheck, test, build and external-consumer verification are tracked separately in CHECKLIST.md and must not be considered passed until executed.

## Phase 1 — Modular commercial pricing — implementation complete; verification pending

- [x] Define validated day/week/month/year billing intervals and terms.
- [x] Implement fixed, unit, metered usage, volume and graduated components.
- [x] Add optional/required add-on selection, defaults and quantity limits.
- [x] Add fixed/percentage discounts and surcharges plus explicit tax lines.
- [x] Support serializable extension descriptors with runtime-only quote callbacks.
- [x] Validate quote input graphs, component quantity keys, add-on selections, tax IDs and currency.
- [x] Bound aggregate base and add-on component counts.
- [x] Cover pricing arithmetic, usage rounding, tier boundaries, add-ons, adjustments, taxes, extensions and rejection cases.

Implementation status is complete for this phase. Typecheck, test, build and external-consumer verification are tracked separately in CHECKLIST.md and must not be considered passed until executed.

## Phase 2 — Entitlements and usage policies — implementation complete; verification pending

- [x] Model feature availability with enabled, disabled and unconfigured decisions; unconfigured features fail closed.
- [x] Evaluate included seats, additional seats and optional hard maximums; unconfigured seat policies fail closed.
- [x] Evaluate usage allowances by day/week/month/year policy, current-period consumption and optional hard maximums.
- [x] Calculate rollover input/output with a maximum carryover cap and total-period maximum headroom.
- [x] Distinguish included-allowance overage from hard-maximum excess so applications can bill or reject overage deliberately.
- [x] Consume prior carryover before base allowance and carry only unused base included units to avoid compounding.
- [x] Expose pure evaluators and MajikSubscription convenience methods.
- [x] Provide application-owned authorization, metering, persistence and atomic-enforcement examples.
- [x] Cover entitlement boundaries, malformed policies, duplicate identifiers, overages, rollover and accessor-safety in tests.

Implementation status is complete for this phase. Typecheck, test, build and external-consumer verification are tracked separately in CHECKLIST.md and must not be considered passed until executed.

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
