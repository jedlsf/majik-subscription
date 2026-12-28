# Costing and Subscription Economics

MajikSubscription can estimate the cost of delivering a plan and compare those costs with the plan's recurring revenue. It can also calculate subscriber movement, revenue retention and basic unit-economics measures.

Every result is calculated from values supplied by your application. The SDK does not collect actual usage, read cloud invoices, discover resources or predict customer behavior.

## What the costing model does

A cost definition describes one resource or expense. A cost estimate calculates an amount for those definitions using the quantities and shared-pool values supplied for that estimate.

A useful cost line records:

- Its stable ID and readable name.
- Its category, such as compute, database, storage, security, network, backup, monitoring, support, maintenance or licensing.
- Whether it is a cost of service or an operating expense.
- Whether it belongs directly to the plan or is allocated from a shared resource.
- Whether it is recurring or one-time.
- The rate, unit and quantity rule used to calculate the line.

All money values use MajikMoney and must use the model's declared currency. Currency conversion is never automatic.

## Cost types

MajikSubscription supports these cost drivers:

| Type | How it is calculated | Example |
| --- | --- | --- |
| `fixed` | A set amount, optionally multiplied by a fixed quantity | Monthly database reservation |
| `per-subscriber` | Rate multiplied by the active or new subscriber count | Support or licence cost per subscriber |
| `measured-unit` | Rate multiplied by an explicitly supplied quantity | Storage per GB-month or requests per million |
| `tiered` | A measured quantity priced by volume or graduated bands | Provider pricing that changes by usage level |
| `shared-pool` | A caller-supplied shared bill multiplied by an explicit allocation share | A database cluster used by several plans |

A recurring cost declares its interval, such as month or year. The estimate converts recurring rates to monthly equivalents. One-time charges remain separate from recurring totals.

A measured-unit or tiered cost uses a `quantityKey`. Supply a value for every configured key when requesting an estimate. A missing measurement is an error; it is never assumed to be zero.

## Define costs

The following example adds one fixed monthly hosting line and one per-subscriber monthly support line:

```ts
import { MajikMoney } from "@thezelijah/majik-money";

const monthly = { unit: "month" as const, count: 1 };

plan.setCosting({
  currency: "PHP",
  components: [
    {
      id: "hosting",
      name: "Application hosting",
      kind: "fixed",
      category: "compute",
      treatment: "cost-of-service",
      attribution: "direct",
      charge: "recurring",
      interval: monthly,
      unitCost: MajikMoney.fromMajor(1200, "PHP")
    },
    {
      id: "support",
      name: "Subscriber support",
      kind: "per-subscriber",
      category: "support",
      treatment: "cost-of-service",
      attribution: "direct",
      charge: "recurring",
      interval: monthly,
      unitCost: MajikMoney.fromMajor(35, "PHP")
    }
  ]
});
```

Use `treatment: "cost-of-service"` for the resources required to deliver the product or service. Use `treatment: "operating-expense"` for costs such as sales or general administration that are not part of direct delivery.

Direct costs belong to the plan. Shared costs are allocated from a common pool using an explicit allocation basis.

## Estimate resource costs

Pass the subscriber count when the model has per-subscriber costs:

```ts
const estimate = plan.getCostEstimate({
  subscribers: 250
});

console.log("Total cost:", estimate.total.format());
console.log("Cost of service:", estimate.costOfServiceTotal.format());
console.log("Operating expenses:", estimate.operatingExpenseTotal.format());
```

For measured resources, supply each configured quantity by its key:

```ts
const estimate = plan.getCostEstimate({
  subscribers: 250,
  quantities: {
    "storage-gb-month": 800,
    "api-million-requests": 12
  }
});
```

The keys must match the cost components' `quantityKey` properties. Quantities can represent a whole-plan amount or a per-subscriber amount, as declared by `quantityScope`.

### Shared resource pools

A shared pool lets an application allocate part of a common bill to a plan. The application supplies the bill amount and the allocation numerator and denominator for the period:

```ts
const estimate = plan.getCostEstimate({
  subscribers: 250,
  sharedPools: {
    "shared-database": {
      amount: MajikMoney.fromMajor(12000, "PHP"),
      interval: { unit: "month", count: 1 },
      numerator: 250,
      denominator: 1000
    }
  }
});
```

This example assigns one quarter of a shared monthly database cost to the plan. The estimate retains the amount, interval, numerator, denominator and calculated share so the result can be reviewed.

Each configured shared pool requires a matching input. A zero denominator produces an unallocated line, marks the estimate incomplete and makes dependent profitability results unavailable. The SDK does not guess an allocation.

## Understand the estimate

Cost estimates retain the individual lines and separate totals for:

- Direct costs and allocated shared costs.
- Cost of service and operating expenses.
- Fixed costs and variable costs.
- Recurring costs and one-time costs.

One-time costs are included in the overall estimate but are not included in recurring monthly profitability.

## Subscriber planning

Planning stores monthly subscriber assumptions using the canonical `YYYY-MM` month format.

New forecasts should use these fields:

| Field | Meaning |
| --- | --- |
| `startingSubscribers` | Active subscribers at the start of the month |
| `newSubscribers` | Subscribers acquired during the month |
| `churnedSubscribers` | Subscribers lost during the month |
| `averageActiveSubscribers` | Optional average active count for the month |
| `expectedChurnRate` | Optional churn assumption used only when an opening count is supplied and churned count is omitted |

Ending subscribers are calculated as:

```text
ending subscribers = starting subscribers + new subscribers - churned subscribers
```

When `averageActiveSubscribers` is not supplied, the SDK uses the arithmetic mean of the opening and ending counts. This is a simple estimate, not a measured daily average.

The older `activeSubscribers` field remains accepted as a deprecated average-only compatibility field. It can continue to support historical projections, but it does not identify an opening balance and cannot by itself produce ending subscriber counts or logo churn.

Example:

```ts
plan.setPlanning({
  forecasts: [
    {
      month: "2027-01",
      startingSubscribers: 250,
      newSubscribers: 30,
      churnedSubscribers: 8
    },
    {
      month: "2027-02",
      startingSubscribers: 272,
      newSubscribers: 40,
      churnedSubscribers: 10,
      averageActiveSubscribers: 290
    }
  ]
});

const movement = plan.getSubscriberMovement("2027-01");
console.log("Ending subscribers:", movement.endingSubscribers);
console.log("Logo churn:", movement.logoChurnRate);
```

A forecast does not update itself. Your application owns the subscriber records and decides which counts to provide.

## Monthly financial projections

A monthly projection combines the plan's price, subscriber forecast and cost model:

```ts
const january = plan.getMonthlyProjection("2027-01", {
  quantitiesPerSubscriber: {
    seats: 2
  },
  costQuantities: {
    "storage-gb-month": 800
  },
  operatingExpenses: MajikMoney.fromMajor(500, "PHP")
});

console.log("MRR:", january.mrr.format());
console.log("ARR:", january.arr.format());
console.log("Cost of service:", january.costOfService.format());
console.log("Gross profit:", january.grossProfit?.format());
console.log("Gross margin:", january.grossMargin);
console.log("Operating profit:", january.operatingProfit?.format());
```

Supply each required measured cost quantity and each configured shared pool. The projection returns an estimate and records whether cost allocation was complete.

## Revenue and profitability

The SDK uses net recurring revenue after recurring discounts and surcharges, before tax.

| Measure | Calculation |
| --- | --- |
| MRR | Net recurring quote amount converted to a monthly equivalent |
| ARR | MRR multiplied by twelve |
| Gross profit | Net MRR minus recurring cost of service |
| Gross margin | Gross profit divided by net MRR |
| Contribution profit | Net MRR minus recurring variable cost of service |
| Contribution margin | Contribution profit divided by net MRR |
| Operating profit | Gross profit minus recurring operating expenses |
| Operating margin | Operating profit divided by net MRR |
| Cost per subscriber | Recurring cost of service divided by the supplied subscriber count |

One-time revenue, one-time costs and taxes remain separate from these recurring measures. Tax amounts are supplied explicitly; the SDK does not calculate tax rates or determine tax jurisdiction.

A zero revenue denominator or an incomplete shared allocation produces a `null` margin rather than a fabricated percentage or `NaN`.

### Break-even subscribers

Break-even uses explicit monthly assumptions:

```ts
const breakEven = plan.getBreakEvenSubscribers({
  fixedMonthlyCostOfService: MajikMoney.fromMajor(12000, "PHP"),
  monthlyRevenuePerSubscriber: MajikMoney.fromMajor(499, "PHP"),
  variableMonthlyCostPerSubscriber: MajikMoney.fromMajor(85, "PHP")
});

console.log("Subscribers required to break even:", breakEven);
```

The calculation divides fixed monthly cost by positive per-subscriber contribution and rounds up to a whole subscriber. It returns `null` when revenue per subscriber does not exceed variable cost per subscriber.

## Churn and revenue retention

### Subscriber churn

Logo churn is calculated from the explicit opening balance:

```text
logo churn rate = churned subscribers / starting subscribers
```

The rate is `null` when the starting count is missing or zero. The SDK reports the calculation basis so applications can distinguish explicit subscriber movements from an average-only legacy forecast.

### Aggregate revenue movements

Your application can also supply aggregate monthly recurring revenue movements:

```ts
const retention = plan.getRevenueRetention({
  openingMRR: MajikMoney.fromMajor(20000, "PHP"),
  newMRR: MajikMoney.fromMajor(2500, "PHP"),
  expansionMRR: MajikMoney.fromMajor(500, "PHP"),
  contractionMRR: MajikMoney.fromMajor(250, "PHP"),
  churnedMRR: MajikMoney.fromMajor(1000, "PHP"),
  reactivationMRR: MajikMoney.zero("PHP")
});

console.log("Closing MRR:", retention.closingMRR.format());
console.log("GRR:", retention.grossRevenueRetention);
console.log("NRR:", retention.netRevenueRetention);
```

All movement amounts must be non-negative MajikMoney values in the same currency. Closing MRR is:

```text
closing MRR = opening MRR
            + new MRR
            + expansion MRR
            + reactivation MRR
            - contraction MRR
            - churned MRR
```

New MRR contributes to closing MRR but is excluded from GRR and NRR.

```text
gross revenue churn rate = (churned MRR + contraction MRR) / opening MRR

net revenue churn rate = (churned MRR + contraction MRR
                          - expansion MRR - reactivation MRR) / opening MRR

GRR = (opening MRR - churned MRR - contraction MRR) / opening MRR

NRR = (opening MRR - churned MRR - contraction MRR
       + expansion MRR + reactivation MRR) / opening MRR
```

A zero opening MRR produces `null` rates. These are aggregate calculations, not customer cohort tracking.

## ARPU, LTV and acquisition efficiency

The consolidated metrics helper can derive additional indicators from supplied assumptions:

- **ARPU:** net MRR divided by average active subscribers.
- **Estimated LTV:** ARPU multiplied by gross margin and divided by monthly logo churn rate.
- **CAC payback:** per-subscriber acquisition cost divided by monthly gross profit per average active subscriber.
- **LTV:CAC:** estimated LTV divided by per-subscriber acquisition cost.

These figures are simple models, not customer-cohort predictions. The application supplies acquisition cost and subscriber/revenue assumptions. Missing, zero or non-positive assumptions can make a metric undefined; the result reports `null` and includes an explanatory `undefinedMetrics` entry.

## Responsibility boundary

MajikSubscription calculates deterministic quotes and estimates. Your application remains responsible for:

- Reading actual subscriber counts and usage measurements.
- Reading resource bills and determining shared allocation inputs.
- Defining the reporting period and the source of each assumption.
- Persisting plans, customer agreements, forecasts and measured usage.
- Enforcing concurrency and quota reservations.
- Authentication, authorization, payment collection, invoicing and tax compliance.
- Accounting records and actual financial reporting.

See [Architecture](ARCHITECTURE.md), [Entitlements](ENTITLEMENTS.md) and [Agreement Snapshots](AGREEMENTS_AND_SNAPSHOTS.md) for the related domain boundaries.
