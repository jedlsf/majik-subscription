# Resource Costing and Subscription Unit Economics

MajikSubscription estimates the cost of delivering a reusable plan from explicit resource rates and period assumptions. It does not collect telemetry, query cloud providers, allocate portfolio invoices automatically, or write accounting records. The consuming application supplies measured quantities and shared-pool values.

All monetary values use MajikMoney. Every cost model and estimate uses one currency; conversion is never implicit.

## Resource cost model

Each resource line has a stable ID and name. The category is a free-form string so plans can use common categories such as database, compute, storage, WAF/security, network, backup, monitoring, maintenance, support, licensing, third-party services or an application-defined category.

The remaining dimensions determine how the amount participates in unit economics:

| Field | Meaning |
| --- | --- |
| treatment | cost-of-service or operating-expense |
| attribution | direct resource cost or shared-pool allocation |
| charge | recurring or one-time |
| interval | rate period: day, week, month or year |
| behavior | fixed or variable for fixed/variable totals |
| kind | fixed, per-subscriber, measured-unit, tiered or shared-pool |
| unit | human-readable rate unit such as GB-month, compute-hour or support-hour |
| quantityKey | caller-supplied measurement name for measured/tiered drivers |
| quantityScope | plan total or per-subscriber measurement |

Recurring direct cost components must declare an interval for new resource-level definitions. The normalizer retains the interval and calculates a monthly equivalent using the package calendar-average convention. One-time costs are never folded into recurring monthly totals. Older fixed/per-subscriber definitions remain valid with monthly defaults; legacy per-unit definitions are accepted and normalized to measured-unit using the component ID as the quantity key.

## Cost drivers

### Fixed

A fixed line models a resource reservation, minimum database instance, monitoring subscription or fixed monthly support retainer.

```ts
{
  id: "primary-database",
  name: "Primary database",
  kind: "fixed",
  category: "database",
  treatment: "cost-of-service",
  attribution: "direct",
  charge: "recurring",
  interval: { unit: "month", count: 1 },
  unitCost: php(1500)
}
```

### Per subscriber

Per-subscriber cost models scale using the subscriber input. Recurring lines use the active/average subscriber assumption. One-time lines use newSubscribers, which is suitable for onboarding or provisioning costs.

```ts
{
  id: "support-seat",
  name: "Support per subscriber",
  kind: "per-subscriber",
  category: "support",
  treatment: "cost-of-service",
  charge: "recurring",
  interval: { unit: "month", count: 1 },
  unitCost: php(35)
}
```

### Measured unit

Measured resources declare a unique quantityKey, a unit and whether the quantity already represents the plan total or must be multiplied by subscribers.

```ts
{
  id: "object-storage",
  name: "Object storage",
  kind: "measured-unit",
  category: "storage",
  treatment: "cost-of-service",
  charge: "recurring",
  interval: { unit: "month", count: 1 },
  unitCost: php(12),
  unit: "GB-month",
  quantityKey: "object-storage-gb",
  quantityScope: "plan"
}
```

For plan-total scope, an input of 80 GB is billed once as 80 GB. For per-subscriber scope, an input of 2 GB and 25 active subscribers is calculated as 50 GB. These two scopes prevent the common error of multiplying an already-aggregated plan quantity by subscriber count.

Every configured measured/tiered quantity key is mandatory for an estimate. Missing keys cause a validation error; they are not silently treated as zero. Extra unknown quantity keys are also rejected.

### Tiered resource rates

Tiered resource costs support volume and graduated schedules. Volume applies the selected tier rate to the entire measured quantity. Graduated costing applies each rate only to the units inside that marginal tier. The final tier must be unbounded.

```ts
{
  id: "waf-requests",
  name: "WAF requests",
  kind: "tiered",
  category: "waf",
  treatment: "cost-of-service",
  charge: "recurring",
  interval: { unit: "month", count: 1 },
  mode: "graduated",
  unit: "million requests",
  quantityKey: "waf-request-millions",
  quantityScope: "plan",
  tiers: [
    { upToQuantity: 10, unitCost: php(8) },
    { upToQuantity: 50, unitCost: php(6) },
    { upToQuantity: null, unitCost: php(4) }
  ]
}
```

## Direct and shared resources

Direct costs are computed from the plan's own rate and quantity. Shared costs allocate an explicitly supplied pool amount to this plan by a reproducible ratio. Four allocation bases are named: fixed-share, subscriber-share, usage-share and revenue-share. The consuming application selects the numerator and denominator that implement the chosen basis.

A shared component declares kind shared-pool, attribution shared and an allocationBasis. Its period-specific pool amount and ratio are supplied to the estimator:

```ts
const estimate = professional.getCostEstimate({
  subscribers: 250,
  newSubscribers: 30,
  sharedPools: {
    "shared-database": {
      amount: php(12000),
      interval: { unit: "month", count: 1 },
      numerator: 250,
      denominator: 1000
    }
  }
});
```

The line preserves the pool amount, interval, numerator, denominator, basis and calculated share. A zero denominator means the allocation cannot be computed: the line amount is null, the line ID appears in unallocatedSharedLineIds, and the estimate has complete false. Totals exclude that unknown amount but expose the incomplete state. Profitability derived from an incomplete estimate is null, preventing an understated margin from appearing valid.

Pool amounts, denominators and measured quantities are period-specific input data. The SDK does not fetch cloud bills, store pool snapshots or decide which allocation denominator is authoritative.

## Cost estimate shape and totals

estimateSubscriptionCosting(costing, input) returns detached cost lines with the source dimensions, original rate amount, monthly equivalent, calculated quantity, units, tier bands or allocation evidence. For a standalone estimate, subscribers defaults to 1 and newSubscribers defaults to 0. Monthly projections pass their forecast counts explicitly. getCostPerSubscriber returns null unless a subscriber basis is supplied.

Totals distinguish direct and allocated costs, cost-of-service and operating expenses, fixed and variable costs, recurring monthly-equivalent costs and one-time costs, recurring cost-of-service and recurring operating expenses, recurring fixed/variable cost of service, and one-time cost-of-service/operating-expense amounts.

The grand estimate total is recurring monthly-equivalent cost plus one-time cost. Individual recurring lines retain their original rate-period amount and monthlyAmount side by side. The estimate is a scenario calculation, not an accounting record.

## Quotes, MRR and one-time revenue

A price adjustment can target recurring, one-time or all quote amounts. The default scope is all for backward compatibility. An all-scope adjustment is allocated pro rata across gross recurring and one-time subtotals; the recurring and one-time portions are preserved on the adjustment quote line. A scoped discount cannot exceed its selected charge class.

MRR is calculated from net recurring quote value after recurring-scoped adjustments and the recurring share of all-scoped adjustments, converted to a monthly equivalent before taxes. ARR is twelve times net MRR. Net one-time revenue remains separate. Tax is an explicit quote input and is excluded from revenue/margin denominators.

## Monthly projection

The existing monthly planning contract supplies activeSubscribers, newSubscribers and churnedSubscribers. The Phase 4 forecast redesign is not part of this phase. For Phase 3, monthly projection accepts explicit resource quantities and shared-pool inputs and passes them through to the cost engine:

```ts
const january = professional.getMonthlyProjection("2027-01", {
  costQuantities: {
    "object-storage-gb": 80,
    "waf-request-millions": 15
  },
  sharedPools: {
    "shared-database": {
      amount: php(12000),
      interval: { unit: "month", count: 1 },
      numerator: 250,
      denominator: 1000
    }
  }
});

console.log(january.mrr.format());
console.log(january.costOfService.format());
console.log(january.grossMargin);
console.log(january.contributionMargin);
console.log(january.operatingMargin);
```

A projection with configured measured keys but no corresponding costQuantities fails. A configured shared pool without period input also fails. If a denominator is zero, estimate completeness and derived profit/margin values are marked incomplete/null.

## Unit-economics formulas

The monthly recurring calculations are:

```text
gross profit        = net MRR - recurring cost of service
contribution profit = net MRR - recurring variable cost of service
operating profit    = gross profit - recurring operating expenses
gross margin        = gross profit / net MRR
contribution margin = contribution profit / net MRR
operating margin    = operating profit / net MRR
cost per subscriber = recurring cost of service / active subscribers
ARR                 = net MRR x 12
```

A zero MRR denominator yields null margins, not NaN or an invented percentage. A zero active-subscriber denominator yields null cost per subscriber. Incomplete shared allocations also yield null profitability and cost-per-subscriber results.

Break-even uses explicit assumptions and does not infer them from the plan automatically:

```ts
const breakEven = professional.getBreakEvenSubscribers({
  fixedMonthlyCostOfService: php(12000),
  monthlyRevenuePerSubscriber: php(499),
  variableMonthlyCostPerSubscriber: php(85)
});
```

The helper calculates the whole-subscriber ceiling of fixed monthly cost divided by positive per-subscriber contribution (revenue minus variable delivery cost). It returns null when contribution is zero or negative and zero when fixed delivery cost is zero.

## Responsibility boundary

MajikSubscription performs deterministic calculations only. The consuming application supplies telemetry, agreed subscriber counts, current resource measurements, pool invoices, allocation numerators/denominators, quote input, tax amounts and business assumptions. Authentication, authorization, billing execution, cloud resource discovery, accounting, persistence, forecasting and actual financial reporting remain outside this package.
