# Migration Guide: 1.x to 2.0

MajikSubscription 2.0 is a breaking redesign. The 1.x model combined plan identity, a single rate, monthly capacity data and cached financial properties. The 2.0 model separates billing terms, modular pricing, entitlements, costing, subscriber forecasts and derived projections.

## Package changes

- Package major version moves to 2.0.0.
- License is standardized to Apache-2.0.
- MajikSKU and MajikMoney are the shared foundations.
- ESM package exports are explicit.

## Construction

Legacy:

\`\`\`ts
MajikSubscription.initialize(name, type, rate, category, description, sku)
\`\`\`

New:

\`\`\`ts
createMajikSubscription({
  id: "professional",
  name: "Professional",
  category: "SaaS",
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [
      { id: "base", name: "Platform", kind: "fixed", amount: MajikMoney.fromMajor(499, "PHP") }
    ]
  }
});
\`\`\`

IDs are caller-supplied, validated and branded. The SDK does not generate identifiers.

## Rates and billing cycles

The old SubscriptionRate combined amount, unit and billing-cycle enum. In 2.0:
- Put the cadence in billing.interval.
- Put recurring or one-time charges into pricing.components.
- Use unit or tiered for seat/user/account pricing.
- Use usage for metered pricing.
- Use addOns for optional or required extras.

The pricing interval must match the billing interval.

## Cost of Subscription

Legacy addCOS, pushCOS, updateCOS, removeCOS and cached subtotal fields are replaced by costing.components. Use setCosting and getCostEstimate.

## Capacity and subscriber forecasts

Move forecast data into planning.forecasts with canonical YYYY-MM month keys and explicit startingSubscribers, newSubscribers, churnedSubscribers and optional averageActiveSubscribers. Ending subscribers are derived. The legacy activeSubscribers property remains a deprecated average-only alias for existing V1 records and cannot establish an opening balance or logo-churn rate. Hard seat or usage limits belong under entitlements instead of forecasts.

## Financial snapshots and methods

Cached finance snapshots are no longer authoritative. Derived methods include:
- getMRR(input?)
- getARR(input?)
- getCostEstimate(input?)
- getMonthlyProjection(month, input?)

These produce estimates, not ledger entries. Tax and expense assumptions must be supplied explicitly.

## Serialization

2.0 owns a versioned MajikSubscription V1 JSON envelope and rehydrates canonical MajikMoney DTO values. The V1 parser rejects missing, unknown or contradictory envelope fields and non-canonical Money DTOs. Protocol fixtures protect the serialized data shape. Legacy 1.x snapshots are not accepted implicitly. Write an explicit migration transform and preserve original records until verified.

The V1 plan projection remains a catalogue snapshot, not a customer agreement. A future agreement domain must preserve the accepted quote result, selected add-ons, accepted entitlements, plan provenance and acceptance evidence separately. See [Future Customer Agreements and Immutable Plan Snapshots](docs/AGREEMENTS_AND_SNAPSHOTS.md).

## Customer agreements

The 2.0 MajikSubscription class is a reusable plan definition. Do not use it as a customer-specific active subscription record. A future agreement model should reference the plan ID and capture the customer's agreed price and entitlement snapshot separately.
