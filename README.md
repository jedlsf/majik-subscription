# MajikSubscription

[![Developed by Zelijah](https://img.shields.io/badge/Developed%20by-Zelijah-red?logo=github&logoColor=white&style=for-the-badge)](https://thezelijah.world) ![GitHub Sponsors](https://img.shields.io/github/sponsors/jedlsf?style=for-the-badge&label=Sponsors&link=https%3A%2F%2Fgithub.com%2Fsponsors%2Fjedlsf)

![npm](https://img.shields.io/npm/v/@thezelijah/majik-subscription) ![npm downloads](https://img.shields.io/npm/dm/@thezelijah/majik-subscription) [![Socket Badge](https://badge.socket.dev/npm/package/@thezelijah/majik-subscription)](https://badge.socket.dev/npm/package/@thezelijah/majik-subscription) [![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0) ![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)

**A TypeScript SDK for defining, pricing and modelling reusable subscription plans.**

MajikSubscription helps an application describe what a subscription plan offers and how much it costs. A plan can include recurring or one-time charges, seats, measured usage, pricing tiers, optional add-ons, feature access, resource costs and subscriber forecasts.

It extends [MajikSKU](https://github.com/jedlsf/majik-sku) and uses [MajikMoney](https://github.com/jedlsf/majik-money) for monetary values and calculations.

> **Important boundary:** A MajikSubscription is a reusable catalogue plan. It is not an individual customer's active subscription agreement. This package does not collect payments, create invoices, store customer agreements, schedule renewals, enforce access, or persist usage.

## Install

```bash
npm install @thezelijah/majik-subscription @thezelijah/majik-money
```

MajikSKU is installed as a package dependency. Install MajikMoney directly when your application creates or handles monetary values.

## Quick start

Create a plan, add a price and calculate a quote:

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "@thezelijah/majik-subscription";

const monthly = { unit: "month" as const, count: 1 };

const plan = createMajikSubscription({
  id: "professional",
  name: "Professional",
  category: "SaaS",
  billing: {
    interval: monthly,
    proration: "daily",
    autoRenewByDefault: true
  },
  pricing: {
    currency: "PHP",
    interval: monthly,
    components: [
      {
        id: "platform",
        name: "Platform fee",
        kind: "fixed",
        amount: MajikMoney.fromMajor(499, "PHP")
      },
      {
        id: "seats",
        name: "Additional seats",
        kind: "unit",
        unit: "seat",
        unitPrice: MajikMoney.fromMajor(99, "PHP")
      }
    ]
  },
  entitlements: {
    features: [
      { id: "sso", name: "Single sign-on", enabled: true }
    ],
    seats: { included: 5, maximum: 100 }
  }
});

const quote = plan.getPriceQuote({
  quantities: { seats: 3 }
});

console.log("Quote total:", quote.total.format());
console.log("Monthly recurring revenue:", plan.getMRR({ quantities: { seats: 3 } }).format());
console.log("Annual recurring revenue:", plan.getARR({ quantities: { seats: 3 } }).format());
```

All money values use MajikMoney. The plan's pricing currency and every monetary input must match.

## What it provides

| Area | What you can do |
| --- | --- |
| Plan catalogue | Define reusable plans with identity, metadata, lifecycle and visibility |
| Billing | Set a billing interval, trial length, cancellation notice, proration and renewal defaults |
| Pricing | Combine fixed, per-unit, usage, tiered and custom extension components |
| Add-ons | Offer optional or required extras with quantity limits |
| Discounts and surcharges | Apply fixed or percentage adjustments to recurring, one-time or all quote amounts |
| Entitlements | Describe feature grants, included seats, hard seat limits and usage allowances |
| Costing | Model direct and shared resource costs using explicit quantities |
| Subscriber planning | Record monthly subscriber movements and derive average and ending counts |
| Financial estimates | Calculate MRR, ARR, profitability, retention, ARPU and assumption-based LTV/CAC metrics |
| Data protocol | Validate and serialize a versioned V1 plan definition |

## Useful guides

- [Installation Guide](INSTALLATION_GUIDE.md) — setup and complete copy-ready examples.
- [API Reference](API_REFERENCE.md) — public imports, classes, methods and helper functions.
- [CLI README](CLI_README.md) — explains CLI support and shows how to create a small validation script.
- [Migration Guide](MIGRATION_GUIDE.md) — move an existing 1.x plan definition to 2.x.
- [Architecture](docs/ARCHITECTURE.md) — how the domain is structured and where its boundaries are.
- [Pricing and Protocol V1](docs/PROTOCOL.md) — serialized plan structure, Money values and validation rules.
- [Entitlements](docs/ENTITLEMENTS.md) — feature, seat and usage decisions.
- [Costing and Subscription Economics](docs/COSTING.md) — resource costs, forecasts and financial formulas.
- [Developer Utilities](docs/UTILITIES.md) — payload building, parsing, inspection and migrations.
- [Agreement Snapshots](docs/AGREEMENTS_AND_SNAPSHOTS.md) — how another domain can preserve accepted customer terms.
- [Contributing](CONTRIBUTING.md) — development and pull request guidance.
- [Security Policy](SECURITY.md) — security boundaries and vulnerability reporting.

## Public package entry points

| Import | Purpose |
| --- | --- |
| `@thezelijah/majik-subscription` | Main plan class, factory and public domain API |
| `@thezelijah/majik-subscription/majik-subscription` | Focused plan-domain API |
| `@thezelijah/majik-subscription/types` | Public type contracts |
| `@thezelijah/majik-subscription/enums` | Plan classification, status and visibility constants |
| `@thezelijah/majik-subscription/utils` | Payload lifecycle, validation and pure domain utilities |

Use these package imports instead of importing internal `src/core` or `dist/core` paths.

## Related projects

- [MajikSKU](https://github.com/jedlsf/majik-sku) — strongly typed foundation for building your own product, service, subscription, and catalog models.
- [MajikKey](https://github.com/Majikah/majik-key) — cryptographic identity and key management.


---

## License

[Apache-2.0](LICENSE) — free for personal and commercial use.

---

## Author and maintenance

Created and maintained independently by **Zelijah**.

- **GitHub**: [github.com/jedlsf](https://github.com/jedlsf)
  
- **Project repository**: [github.com/jedlsf/majik-subscription](https://github.com/jedlsf/majik-subscription)
  
- **Personal website**: [thezelijah.world](https://www.thezelijah.world)

## Support

- For usage questions and ordinary bug reports, use [GitHub Issues](https://github.com/jedlsf/majik-subscription/issues).
- For security-sensitive reports, follow the [Security Policy](./SECURITY.md).
