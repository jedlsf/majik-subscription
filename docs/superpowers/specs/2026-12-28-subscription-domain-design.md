# MajikSubscription Domain Design

## Problem

The legacy package combines a simple recurring rate with mutable capacity and cached financial properties. It does not provide the modular pricing, entitlement, costing, subscriber planning and plan catalogue separation required for modern SaaS and subscription businesses.

## Selected design

MajikSubscription represents a reusable subscription plan and directly extends MajikSKU. Pricing, billing terms, entitlements, costing, forecasts and financial projections are separate contracts and modules.

The caller supplies plan IDs. MajikMoney is the sole money abstraction. Serialized plans are declarative; custom pricing callbacks are supplied at runtime.

## Alternatives

1. **Direct MajikSKU extension — selected.** Reuse common catalogue identity and lifecycle without importing unrelated delivery behavior.
2. Extend MajikService — rejected. A subscription plan is not a specialized booking/resource/service object, and the current MajikService intentionally prevents subclassing.
3. Independent root model — rejected. It duplicates MajikSKU identity, lifecycle, base validation and serialization.

## Domain scope

Included:
- Billing day/week/month/year interval, trial, cancellation notice, proration and renewal defaults.
- Fixed, unit, usage, volume-tiered, graduated-tiered and custom extension pricing.
- Optional/required add-ons, fixed/percentage adjustments and explicit tax lines.
- Feature, seat and usage entitlements.
- Fixed, per-subscriber and per-unit costing.
- Month-based active/new/churned subscriber forecasts.
- Derived MRR, ARR, gross revenue, cost, gross profit, margin and net profit estimates.
- MajikMoney-aware validation and versioned JSON.

Excluded:
- Customer agreements, payment collection, invoices, retry/dunning, billing scheduler, persistence, customer account orchestration, actual accounting and automatic forecast generation.

## Exact repository structure

The following tree is the actual target structure for the initial architectural PR. It is written with expanded paths so it can be checked against the repository tree.

\`\`\`text
majik-subscription/
├── .github/
│   └── PULL_REQUEST_TEMPLATE.md
├── .gitignore
├── docs/
│   ├── ARCHITECTURE.md
│   ├── PROTOCOL.md
│   └── superpowers/
│       ├── specs/
│       │   └── 2026-12-28-subscription-domain-design.md
│       └── plans/
│           └── 2026-12-28-subscription-domain.md
├── src/
│   ├── core/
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
│   │   │   └── subscription-data.ts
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
├── tests/
│   ├── domain/
│   │   └── majik-subscription.test.ts
│   ├── entitlements/
│   │   └── subscription-entitlements.test.ts
│   ├── finance/
│   │   └── subscription-finance.test.ts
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
\`\`\`

## Architecture constraints

- TypeScript ESM; strict typechecking; Vitest.
- MajikSKU and MajikMoney are explicit runtime foundations.
- No custom money class or alternate money library.
- No ID generation dependency; IDs are caller-provided.
- Public entry points are facades; internal paths remain private.
- Input graphs are bounded and cloned by own data descriptors; accessors and unsupported prototypes are rejected.
- Update operations normalize and validate the complete next state before commit.
- Pricing extension callbacks are runtime-only.
- JSON protocol V1 is independent of npm package version 2.0.0.
- Forecasts and profit projections are estimates only.

## Acceptance criteria

- A plan can be created without pricing and receives draft/private defaults.
- A plan with fixed/unit/usage/tiered/add-on charges produces a deterministic quote.
- Volume and graduated pricing produce distinguishable results.
- A wrong-currency Money input is rejected.
- Entitlement and cost models are normalized.
- Monthly forecasts derive MRR/ARR/profit estimates.
- MajikMoney values round-trip through the V1 JSON envelope.
- Invalid updates leave previous plan state and timestamps unchanged.
- The actual repository tree matches this spec and the masterplan.
