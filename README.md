# MajikSubscription

[![npm](https://img.shields.io/npm/v/@thezelijah/majik-subscription)](https://www.npmjs.com/package/@thezelijah/majik-subscription)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)

**A subscription-plan domain SDK for modular recurring pricing, add-ons, entitlements, costing, subscriber planning and SaaS financial modelling.**

MajikSubscription models the commercial offer a business publishes and reuses in its catalogue. A plan can combine flat fees, seats, accounts, usage, volume or graduated tiers, optional add-ons, entitlements and cost assumptions.

It extends [MajikSKU](https://github.com/jedlsf/majik-sku) directly and uses [MajikMoney](https://github.com/jedlsf/majik-money) for every monetary value and calculation.

> **Domain boundary:** one MajikSubscription is a reusable plan definition, not an individual customer's active subscription agreement. Payment processing, billing schedules, customer records and persistence belong to the consuming application or separate domains.

## Install

```bash
npm install @thezelijah/majik-subscription @thezelijah/majik-money
```

MajikSKU is installed as a dependency.

## Quick start

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription, SubscriptionType } from "@thezelijah/majik-subscription";

const php = (amount: number) => MajikMoney.fromMajor(amount, "PHP");

const professional = createMajikSubscription({
  id: "saas-professional",
  name: "Professional",
  category: "SaaS",
  type: SubscriptionType.SAAS,
  billing: {
    interval: { unit: "month", count: 1 },
    trialDays: 14,
    proration: "daily",
    autoRenewByDefault: true
  },
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [
      { id: "platform", name: "Platform fee", kind: "fixed", amount: php(499) },
      {
        id: "seats",
        name: "Seats",
        kind: "tiered",
        mode: "volume",
        unit: "seat",
        tiers: [
          { upToQuantity: 5, unitPrice: php(99) },
          { upToQuantity: null, unitPrice: php(79) }
        ]
      },
      { id: "setup", name: "Initial setup", kind: "fixed", amount: php(1500), charge: "one-time" }
    ],
    addOns: [
      {
        id: "priority-support",
        name: "Priority support",
        components: [
          { id: "priority-support-monthly", name: "Priority support", kind: "fixed", amount: php(299) }
        ]
      }
    ]
  },
  entitlements: {
    features: [
      { id: "sso", name: "Single sign-on", enabled: true },
      { id: "audit-log", name: "Audit log", enabled: true }
    ],
    seats: { included: 5, maximum: 100 },
    usage: [
      { meterId: "storage", unit: "GB", includedUnits: 100, maximumUnits: 1000, period: "month", rollover: { maximumCarryoverUnits: 25 } }
    ]
  }
});

const quote = professional.getPriceQuote({
  quantities: { seats: 8 },
  addOns: [{ id: "priority-support", quantity: 1 }]
});

console.log("Recurring:", quote.recurringTotal.format());
console.log("One-time:", quote.oneTimeTotal.format());
console.log("Total:", quote.total.format());
console.log("MRR:", professional.getMRR({ quantities: { seats: 8 } }).format());
console.log("ARR:", professional.getARR({ quantities: { seats: 8 } }).format());
```

## Implemented phases 0–7 — Phase 7 verification pending

The implementation provides the MajikSKU-derived subscription-plan domain, modular pricing, entitlement policies, resource-level unit economics, subscriber retention metrics and strict V1 serialization/interoperability. Phase 7 adds a final adversarial hardening pass for bounded UTF-8/object-graph inputs, prototype-safe detached serialization, strict nested schemas and hostile caller-object tests. Its dedicated tests are authored, but typecheck, test, build, package and external-consumer execution remain pending until `npm run check` passes locally. This validation does not authenticate payload authors or provide anti-replay protection. Subscriber forecasts distinguish opening, acquired, churned, average-active and derived ending counts. Aggregate MRR movements produce revenue churn, GRR and NRR; consolidated metrics derive ARPU and assumption-based LTV, with optional CAC payback and LTV:CAC when acquisition inputs are supplied. See the [Entitlements Guide](docs/ENTITLEMENTS.md), [Costing Guide](docs/COSTING.md), [Subscription Economics](docs/SUBSCRIPTION_ECONOMICS.md), [Protocol V1](docs/PROTOCOL.md), [Agreement Snapshot Design](docs/AGREEMENTS_AND_SNAPSHOTS.md), [API Reference](API_REFERENCE.md) and [Roadmap](ROADMAP.md).

## Developer utilities

The package exposes a dedicated utility entry point for payload lifecycle work and pure domain helpers:

```ts
import {
  buildSubscriptionPayload,
  inspectSubscriptionPayload,
  parseSubscriptionPayload,
  serializeSubscriptionPayload,
  upgradeSubscriptionPayload
} from "@thezelijah/majik-subscription/utils";

const payload = buildSubscriptionPayload({
  id: "saas-starter",
  name: "Starter",
  category: "SaaS"
});

const inspection = inspectSubscriptionPayload(payload);
if (!inspection.valid) throw new Error(inspection.issues.join("; "));

const plan = parseSubscriptionPayload(payload);
const json = serializeSubscriptionPayload(plan);
const canonicalPayload = upgradeSubscriptionPayload(payload);
```

Payload migration is explicit and caller-owned. The SDK ships V1 only; it will not infer or invent a transformation for undocumented legacy envelopes. Supply migration functions when upgrading data from a different schema.

## Runtime capabilities

MajikSubscription follows its MajikProduct and MajikService peers by composing the MajikSKU runtime capability registry. Capabilities are registered by stable key and remain runtime-only:

```ts
const plan = createMajikSubscription({
  id: "enterprise",
  name: "Enterprise",
  category: "SaaS",
  capabilities: [
    { key: "billing.custom-invoice", config: { enabled: true } }
  ]
});

const capability = plan.capabilities.get("billing.custom-invoice");
```

Capabilities are not persisted in plan JSON. Recreate the runtime capability instances when constructing a plan in another process.

## Capabilities

| Domain | What it models |
| --- | --- |
| Plan catalogue | MajikSKU identity, metadata, lifecycle and visibility |
| Billing terms | Day/week/month/year interval, trial, cancellation notice, proration and renewal defaults |
| Pricing | Fixed, unit, usage, volume-tiered, graduated-tiered and extension components |
| Add-ons | Optional/required, default and maximum quantities; multiple component lines |
| Adjustments | Fixed and percentage discounts/surcharges scoped to recurring, one-time or all quote amounts; explicit tax amounts |
| Entitlements | Feature flags, seats, usage allowances, maximums and rollover |
| Costing | Resource categories, fixed/per-subscriber/measured/tiered rates, intervals, direct/shared allocation and cost classification |
| Planning | Explicit starting/new/churned/average-active subscriber movements, derived ending counts and monthly churn |
| Finance | Net MRR/ARR, profitability, logo/revenue churn, GRR/NRR, ARPU, estimated LTV, optional CAC efficiency and monthly projections |

#
## Entitlement decisions

```ts
const feature = professional.getFeatureAccess("sso");
if (!feature.allowed) throw new Error("This plan does not include SSO.");

const seats = professional.evaluateSeatAllocation(8);
if (!seats.allowed) throw new Error("The plan seat maximum would be exceeded.");
console.log("Additional seats:", seats.additionalSeats);

const storage = professional.evaluateUsageAllowance("storage", {
  consumedUnits: 80,
  carryoverUnits: 10
});
if (!storage.withinLimit) throw new Error("Storage hard maximum exceeded.");
if (storage.overageUnits > 0) {
  // Apply the consuming application overage-billing or handling policy.
}
// Persist storage.carryoverOutUnits for the next period in the application.
```

The included allowance is distinct from a hard maximum. Usage above the included allowance is reported as overage for the application to bill or handle; usage above a configured hard maximum is outside the plan limit. Rollover consumes prior-period carryover first, and only unused base included units can roll forward, so old carryover does not compound. Evaluation does not mutate counters or enforce concurrency. See [Entitlements and Usage Policies](docs/ENTITLEMENTS.md) for persistence and authorization integration guidance.

## Pricing behavior

A volume tier chooses one rate and applies it to all measured units. A graduated schedule applies each rate only to units in that tier's band. Tier upper bounds must be strictly ascending and the final tier must be unbounded.

Price components can be recurring or one-time. Add-ons contain one or more components. Percentage adjustments use fractional rates (0.1 means 10%). An adjustment can target recurring, one-time or all quote amounts; an all-scope adjustment is allocated pro rata across the pre-adjustment recurring and one-time subtotals. MRR uses the net recurring amount after recurring adjustments and before tax. Tax amounts are supplied explicitly; the SDK does not infer tax rates or tax jurisdiction.

### Custom price extensions

Plans store a serializable extension key and JSON configuration. The consuming application supplies executable callbacks at quote time:

```ts
import {
  quoteSubscriptionPricing,
  type SubscriptionPricingExtensionRegistry
} from "@thezelijah/majik-subscription";

const extensions: SubscriptionPricingExtensionRegistry = {
  compute: ({ quantity, configuration, currency }) =>
    MajikMoney.fromMajor(quantity * Number(configuration.factor) * 0.25, currency)
};

const customQuote = quoteSubscriptionPricing(
  professional.metadata.pricing!,
  { quantities: { custom: 100 } },
  extensions
);
```

Callbacks are never stored in the plan or serialized JSON.

## Financial modelling

Monthly recurring revenue is the net recurring quote subtotal after recurring-scoped adjustments and the recurring share of all-scoped adjustments, converted to a monthly equivalent before tax. ARR is MRR multiplied by twelve. One-time revenue, one-time adjustments and tax remain separate and do not inflate MRR or ARR. Use the full quote when the actual payable amount matters.

Provide subscriber forecasts and a costing model to derive monthly scenarios:

```ts
professional.setCosting({
  currency: "PHP",
  components: [
    {
      id: "hosting", name: "Hosting", kind: "fixed", category: "compute",
      treatment: "cost-of-service", attribution: "direct", charge: "recurring",
      interval: { unit: "month", count: 1 }, unitCost: php(1200)
    },
    {
      id: "support", name: "Support", kind: "per-subscriber", category: "support",
      treatment: "cost-of-service", charge: "recurring",
      interval: { unit: "month", count: 1 }, unitCost: php(35)
    },
    {
      id: "storage", name: "Object storage", kind: "measured-unit", category: "storage",
      treatment: "cost-of-service", charge: "recurring",
      interval: { unit: "month", count: 1 }, unitCost: php(12),
      unit: "GB-month", quantityKey: "storage-gb", quantityScope: "plan"
    }
  ]
});

professional.setPlanning({
  forecasts: [
    {
      month: "2027-01",
      startingSubscribers: 250,
      newSubscribers: 30,
      churnedSubscribers: 8
    }
  ]
});

const january = professional.getMonthlyProjection("2027-01", {
  costQuantities: { "storage-gb": 120 }
});
console.log(
  january.mrr.format(),
  january.costOfService.format(),
  january.grossMargin,
  january.endingSubscribers
);

const metrics = professional.getSubscriptionMetrics("2027-01", {
  revenueMovements: {
    openingMRR: php(20000),
    newMRR: php(2500),
    expansionMRR: php(500),
    contractionMRR: php(250),
    churnedMRR: php(1000),
    reactivationMRR: php(0)
  },
  acquisition: {
    customerAcquisitionCostPerSubscriber: php(900)
  }
});

console.log(
  metrics.revenueRetention?.netRevenueRetention,
  metrics.arpu?.format(),
  metrics.estimatedLTV?.format(),
  metrics.cacPaybackMonths,
  metrics.ltvToCac
);
```

Forecasts and financial outputs are estimates derived from caller-supplied assumptions. They are not accounting entries, actual receipts, tax computations or predictions.

## Architecture boundary

MajikSubscription does not provide customer accounts, individual subscription agreements, payment collection, retries, invoices, refunds, billing schedulers, persistence, transactions, authentication, authorization, usage-event ingestion, portfolio pool telemetry or tax determination. Measured quantities and period-specific shared-pool inputs must be supplied by the consuming application.

A future customer-specific agreement should reference the plan ID and preserve an agreed price/entitlement snapshot. Keep that model separate from this reusable catalogue plan.

## Package verification

Run `npm run verify:package` after installing dependencies. This builds the package, checks that every declared export target is included in the npm tarball, performs runtime imports from a separate consumer directory, and compiles an external TypeScript consumer against the generated declarations. `npm run check` includes this verification.

## Public imports

| Import | Purpose |
| --- | --- |
| @thezelijah/majik-subscription | Curated root API |
| @thezelijah/majik-subscription/majik-subscription | Focused MajikSubscription domain API |
| @thezelijah/majik-subscription/utils | Payload construction, parsing, inspection, migration, safe data helpers and pure domain functions |
| @thezelijah/majik-subscription/types | Public type facade |
| @thezelijah/majik-subscription/enums | Classification and lifecycle constants |

Do not import internal src/core or dist/core implementation paths.

## Documentation

- [Installation Guide](INSTALLATION_GUIDE.md)
- [API Reference](API_REFERENCE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Entitlements and Usage Policies](docs/ENTITLEMENTS.md)
- [Resource Costing and Unit Economics](docs/COSTING.md)
- [Subscription Economics Design](docs/SUBSCRIPTION_ECONOMICS.md) — resource-level costing, margins, churn and retention metric design
- [Protocol V1](docs/PROTOCOL.md)
- [Developer Utilities](docs/UTILITIES.md)
- [Future Customer Agreements and Immutable Plan Snapshots](docs/AGREEMENTS_AND_SNAPSHOTS.md)
- [Migration from 1.x](MIGRATION_GUIDE.md)
- [Masterplan](MASTERPLAN.md)
- [Checklist](CHECKLIST.md)
- [Roadmap](ROADMAP.md)
- [Contributing](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)
- [Release Notes](RELEASE_NOTES.md)

## Related projects

- [MajikSKU](https://github.com/jedlsf/majik-sku) — shared SKU catalogue foundation.
- [MajikProduct](https://github.com/jedlsf/majik-product) — product catalogue and commercial modelling.
- [MajikService](https://github.com/jedlsf/majik-service) — service delivery and service pricing.
- [MajikMoney](https://github.com/jedlsf/majik-money) — currency-aware monetary values and arithmetic.

## License

[Apache-2.0](LICENSE).

Created and maintained by [Zelijah](https://thezelijah.world).
