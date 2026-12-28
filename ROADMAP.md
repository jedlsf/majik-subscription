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

## Phase 3 — Detailed costing and subscription unit economics — implementation complete; verification pending

- [x] Model database, compute, storage, WAF/security, network, backup, monitoring, maintenance, support, licensing and custom resource categories.
- [x] Support fixed, per-subscriber, measured-unit and volume/graduated tiered cost drivers with explicit units and billing intervals.
- [x] Define plan-total versus per-subscriber quantity scope without double counting.
- [x] Separate direct resource use from shared-pool allocation and retain the amount, basis, numerator, denominator and share for auditability.
- [x] Report zero-denominator shared allocations as incomplete rather than inventing a zero cost.
- [x] Separate cost of service from operating expenses; expose direct, allocated, fixed, variable, recurring and one-time totals.
- [x] Require every configured measured quantity in estimates and monthly projections; missing measurements fail rather than silently defaulting to zero.
- [x] Scope fixed/percentage discounts and surcharges to recurring, one-time or all quote amounts; allocate all-scope adjustments pro rata and preserve the split on the quote line.
- [x] Calculate net recurring MRR/ARR before taxes; keep net one-time revenue and taxes separate.
- [x] Calculate cost per subscriber, recurring gross profit/margin, contribution profit/margin and operating profit/margin.
- [x] Calculate break-even subscribers from explicit fixed and variable unit-economics assumptions, returning null for non-positive unit contribution.
- [x] Cover resource costing, tier boundaries, recurring interval normalization, allocation, required measurements, scoped adjustments and monthly profitability with tests.
- [x] Publish the costing guide and update the API reference, architecture, README, masterplan, checklist and roadmap.

Phase 3 implementation scope is complete. Typecheck, Vitest, production build, external-consumer declarations/imports and independent review remain pending and are tracked separately in CHECKLIST.md. No passing verification result is implied.

## Phase 4 — Subscriber planning, churn and retention metrics — implementation complete; verification pending

- [x] Replace ambiguous forecast use with explicit starting, new, churned and optional average-active subscriber counts.
- [x] Preserve the V1 activeSubscribers field as a deprecated average-only alias for legacy data.
- [x] Derive ending subscribers and reject negative or out-of-range subscriber balances.
- [x] Derive average active subscribers from the opening/closing arithmetic mean when no average is supplied.
- [x] Derive expected churn counts with documented nearest-integer rounding when starting subscribers and an expected churn rate are supplied without an observed count.
- [x] Calculate logo churn and subscriber growth with explicit denominator semantics.
- [x] Accept aggregate opening/new/expansion/contraction/churned/reactivation MRR movements using MajikMoney.
- [x] Calculate closing MRR, gross/net revenue churn, GRR and NRR; exclude new MRR from GRR/NRR and return null rates for zero opening MRR.
- [x] Calculate ARPU and simplified LTV from net MRR, recurring gross margin and monthly logo churn.
- [x] Add optional per-subscriber CAC payback and LTV:CAC metrics with non-positive/undefined guards.
- [x] Expose consolidated subscription metrics, focused convenience methods and pure public helpers.
- [x] Cover subscriber movement, backwards compatibility, retention formulas, invalid aggregates, ARPU, LTV and CAC metrics with tests.
- [x] Update API reference, architecture, protocol, economics design, README, masterplan, checklist and roadmap.

Phase 4 implementation scope is complete. Typecheck, Vitest, production build, external-consumer declarations/imports and independent review remain pending and are tracked separately in CHECKLIST.md. No passing verification result is implied.

## Phase 5 — Protocol and interoperability hardening — implementation complete; verification pending

- [x] Preserve the MajikSubscription V1 and MajikSKU base V1 envelope versions.
- [x] Require complete, exact V1 envelope fields and reject unknown/missing top-level, metadata and settings fields.
- [x] Reject inconsistent root category/type/status projections instead of ignoring contradictory values.
- [x] Preserve nested live MajikMoney instances when parsing an in-memory toJSON projection.
- [x] Verify canonical MajikMoney DTOs by rehydrating and comparing the exact canonical amount/currency/type projection.
- [x] Add fixed minimal and Money-bearing V1 compatibility fixtures.
- [x] Add malformed envelope, version, projection, Money DTO, JSON syntax and payload-size regression tests.
- [x] Add a repeatable external-consumer fixture for the root, domain, utils, types and enums package entry points.
- [x] Add an npm-pack/export/runtime/declaration verification script and include it in npm run check.
- [x] Document future customer-agreement references, immutable accepted plan snapshots and resolved quote preservation.
- [x] Update protocol, migration, API, architecture, README, masterplan, checklist and roadmap documentation.

Phase 5 implementation scope is complete. Typecheck, Vitest, production build, npm tarball/export verification, external runtime/declaration verification and independent review remain pending in CHECKLIST.md. Run npm run check in a dependency-installed checkout; no passing verification result is implied.

## Phase 6 — Core architecture and developer-experience refactor — implementation complete; verification pending

- [x] Align folder conventions with MajikProduct and MajikService without flattening the subscription domain modules.
- [x] Add MajikSKU runtime capabilities with typed constructor/factory inputs and a per-instance registry.
- [x] Exclude capability instances from catalogue metadata and the V1 protocol envelope.
- [x] Extract strict V1 envelope validation into a dedicated protocol module.
- [x] Consolidate bounded clone, Money serialization and Money deserialization into one shared data traversal.
- [x] Centralize shared record, string, quantity, Money and month validation primitives.
- [x] Add the `src/core/utils/index.ts` public utility barrel and point the `./utils` package export at `dist/core/utils/index.*`.
- [x] Add deterministic payload construction, parsing, serialization, inspection, caller-supplied migration and upgrade helpers.
- [x] Add focused utility/capability tests and extend the isolated package consumer fixture.
- [x] Update API, README, architecture, protocol, masterplan, checklist and roadmap documentation.

Phase 6 implementation is authored on the refactor branch. Typecheck, Vitest, production build, package export/consumer verification and independent review remain pending until executed locally; no passing result is implied.

## Phase 7 — Final adversarial security hardening — implementation authored; verification pending

- [x] Align direct object graph limits with the inherited MajikSKU security envelope.
- [x] Enforce UTF-8 byte budgets before JSON parsing and during direct object cloning.
- [x] Make detached records prototype-safe and shield serialized arrays from inherited `toJSON` hooks.
- [x] Enforce exact nested V1 field allowlists and discriminated pricing variant shapes.
- [x] Snapshot caller-owned finance/planning/cost inputs and revalidate mutable plan data before trust-sensitive operations.
- [x] Add adversarial regression cases for prototype hijacking, constructor/prototype payload gadgets, nested unknown fields, mutable object tampering and getter attacks.
- [ ] Run the new security tests and full `npm run check` locally.
- [ ] Review results and residual same-realm JavaScript/Proxy and authenticity limitations before release.

The implementation is under review on the security-hardening branch. Tests are authored but execution remains pending; this phase is not considered verified until the full local check passes.

## Phase 8 — Separate customer agreement domain (future design)

Potential future scope, intentionally excluded from this plan SDK:
- Customer-specific subscription agreement identity.
- Agreed plan and price snapshots.
- Start/end dates and billing periods.
- Renewal, pause, cancellation and proration events.
- Payment provider, invoice and retry integration.
- Idempotent webhook/event ingestion and persistence.

This work should be designed as a separate domain/package. It must not turn MajikSubscription into a customer database or payment processor.
