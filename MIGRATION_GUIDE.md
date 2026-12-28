# Migration Guide: MajikSubscription 1.x to 2.x

MajikSubscription 2.0 is a breaking redesign. Version 1.x combined plan identity, a single rate, monthly capacity data and cached financial properties. Version 2.x models a reusable catalogue plan with separate billing terms, modular pricing, entitlements, resource costing, subscriber forecasts and on-demand financial calculations.

This guide explains the main changes. Your application owns the mapping of its existing records; the SDK cannot infer the meaning of every custom 1.x field.

## 1. Update the package

Install the 2.x package and MajikMoney:

```bash
npm install @thezelijah/majik-subscription @thezelijah/majik-money
```

The package is an ES module. Use the documented package imports rather than internal source paths.

## 2. Construct plans with the factory

The old constructor-style initialization:

```ts
MajikSubscription.initialize(name, type, rate, category, description, sku)
```

is replaced by a structured factory input:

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
        name: "Platform",
        kind: "fixed",
        amount: MajikMoney.fromMajor(499, "PHP")
      }
    ]
  }
});
```

The caller supplies the ID. It is validated and branded as a `SubscriptionId`; the SDK does not generate plan identifiers.

When omitted, the factory uses draft/private catalogue defaults, monthly billing, empty feature entitlements, an empty costing model and no forecasts. Pricing can be added later with `setPricing`.

## 3. Replace the single rate with modular pricing

In 1.x, a rate and billing cycle were commonly represented together. In 2.x:

- Put the cadence in `billing.interval`.
- Put charge lines in `pricing.components`.
- Use `fixed` for a flat amount.
- Use `unit` for seats, accounts or another supplied quantity.
- Use `usage` for metered quantity.
- Use `tiered` for volume or graduated rates.
- Use `addOns` for optional or required extra components.
- Use `adjustments` for fixed or percentage discounts and surcharges.

Pricing and billing intervals must match. Recurring and one-time components are kept separate in the quote. Taxes are explicit quote inputs; the SDK does not infer them.

## 4. Use MajikMoney for every amount

Version 2.x uses MajikMoney instead of raw numeric currency values:

```ts
const monthlyFee = MajikMoney.fromMajor(499, "PHP");
```

All monetary inputs used together must use the relevant plan currency. The SDK does not perform currency conversion.

## 5. Move access rules into entitlements

Plan feature grants, seats and usage allowances now belong in `entitlements`.

- `features` describes named feature grants.
- `seats.included` describes the seats included in the plan price.
- `seats.maximum`, when present, is the hard plan-level seat limit.
- `usage` describes meter IDs, units, included amounts, optional hard limits and rollover.

Use `getFeatureAccess`, `evaluateSeatAllocation` and `evaluateUsageAllowance` to evaluate these rules. The application still owns customer authorization, usage records and concurrent enforcement.

See [Entitlements and Usage Policies](docs/ENTITLEMENTS.md).

## 6. Replace cost snapshots with resource cost components

Legacy cost methods and cached cost subtotals are replaced by `costing.components`.

Use `setCosting` to replace the resource cost model and `getCostEstimate` to calculate detailed costs from explicit assumptions. The current model supports fixed, per-subscriber, measured-unit, tiered and shared-pool cost drivers.

Measured quantities and shared-pool allocations must be supplied to the estimate when configured. Missing quantities are not treated as zero.

See [Costing and Subscription Economics](docs/COSTING.md).

## 7. Move capacity forecasts into subscriber planning

Use `planning.forecasts` with canonical `YYYY-MM` month keys.

New forecasts should use:

- `startingSubscribers`
- `newSubscribers`
- `churnedSubscribers`
- optional `averageActiveSubscribers`
- optional `expectedChurnRate`

Ending subscribers are derived as opening + new - churned. If the average is omitted, the SDK uses the arithmetic mean of opening and ending counts as a simple estimate.

The old `activeSubscribers` value remains accepted as a deprecated average-only compatibility field for V1 records. It cannot establish an opening balance and therefore cannot independently produce ending-subscriber or logo-churn metrics.

## 8. Calculate financial values when needed

Cached financial properties are no longer authoritative. Version 2.x calculates values from current plan definitions and caller-supplied assumptions.

Common methods include:

- `getPriceQuote(input?)`
- `getMRR(input?)` and `getARR(input?)`
- `getCostEstimate(input?)`
- `getMonthlyProjection(month, input?)`
- `getSubscriberMovement(month)`
- `getRevenueRetention(input)`
- `getSubscriptionMetrics(month, input?)`

MRR is net recurring revenue after recurring adjustments and before tax. One-time revenue, one-time costs and taxes remain separate. Projections and unit-economics metrics are estimates, not accounting entries or actual receipts.

See [API Reference](API_REFERENCE.md) and [Costing and Subscription Economics](docs/COSTING.md).

## 9. Migrate stored JSON explicitly

MajikSubscription 2.x defines a strict V1 plan envelope layered over the MajikSKU base envelope. It does not implicitly accept arbitrary 1.x snapshots.

Before converting existing records:

1. Keep a backup of the original data.
2. Identify what each legacy field means in your application.
3. Write an explicit transformation into the new factory input.
4. Validate the resulting plan with `parseSubscriptionPayload` or `MajikSubscription.parseFromJSON`.
5. Compare key price and entitlement outcomes before replacing the original record.

The utility entry point supports caller-supplied migration functions. The SDK intentionally does not invent mappings for undocumented legacy data. See [Protocol V1](docs/PROTOCOL.md) and [Developer Utilities](docs/UTILITIES.md).

## 10. Keep customer agreements separate

A MajikSubscription instance describes a reusable catalogue offer. It is not a customer-specific active subscription record.

When a customer accepts an offer, a separate agreement domain should preserve the plan reference, the accepted price quote, selected add-ons, accepted entitlements and acceptance evidence. Do not rely on a mutable catalogue plan ID alone to reconstruct historical terms.

See [Future Customer Agreements and Immutable Plan Snapshots](docs/AGREEMENTS_AND_SNAPSHOTS.md).

## Related documentation

- [Installation Guide](INSTALLATION_GUIDE.md)
- [API Reference](API_REFERENCE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security Policy](SECURITY.md)
