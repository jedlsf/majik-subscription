# Subscription Economics: Detailed Costing and Metrics Design

**Status:** design specification for the next implementation phase. The API names and type shapes below are targets, not claims about the currently implemented package.

## 1. Purpose and domain boundary

MajikSubscription must let a business model the real cost of delivering a catalogue plan, compare that cost with its configured price, and understand how subscriber growth and churn affect recurring revenue and margin.

A plan should describe the resources it consumes, including database compute and storage, application hosting, WAF/security, bandwidth, CDN, backups, monitoring, maintenance, support time, licences and external services. Costs must remain traceable to individual assumptions instead of being hidden in one aggregate amount.

MajikSubscription remains a **plan catalogue and unit-economics SDK**. It calculates deterministic quotes, cost estimates, profitability and scenario metrics from caller-supplied inputs. It does not become a customer-agreement store, usage-event collector, accounting ledger, payment processor or autonomous forecasting service.

## 2. Design principles

1. **Every cost is explainable.** Preserve the component, resource category, rate, unit, quantity, period, allocation basis and calculated amount in the result.
2. **Money stays type-safe.** All monetary inputs, intermediate values and outputs use MajikMoney; never introduce a custom money class or numeric currency amounts.
3. **Units and periods are explicit.** PHP per GB-month must not be confused with PHP per GB, PHP per hour or a one-time charge.
4. **Direct and shared costs are distinguishable.** A plan can own a resource directly or receive a transparent allocation of a shared infrastructure pool.
5. **Cost-of-service and operating expense are separate.** Gross margin must not silently include unrelated sales, marketing or general administration costs.
6. **Revenue used for margin is net recurring revenue.** Recurring discounts and surcharges affect MRR and profitability; taxes and one-time charges do not inflate MRR.
7. **Forecast assumptions are not observed facts.** Every projection identifies its basis and remains an estimate.
8. **No hidden telemetry.** Resource quantities and aggregate commercial movements are supplied by the caller; the SDK does not infer actual usage or customer events.

## 3. Resource-level costing model

### 3.1 Cost component dimensions

Each cost component should carry these dimensions:

| Dimension | Purpose | Examples |
| --- | --- | --- |
| Identity | Stable line ID and readable name | database-primary, Primary database |
| Category | Resource/service classification | database, compute, WAF, storage, network, backup, monitoring, maintenance, support, licence, third-party |
| Treatment | Financial classification | cost-of-service or operating-expense |
| Attribution | Plan consumption or pool allocation | direct or shared |
| Charge timing | Recurring or one-time | monthly support or setup fee |
| Driver | How the amount is computed | fixed, per subscriber, measured unit, tiered usage |
| Rate and unit | Price for the driver | PHP 12 per GB-month, PHP 450 per support-hour |
| Quantity source | Named measurement supplied by caller | database-storage-gb, waf-million-requests |
| Billing period | Period represented by the rate | hour, day, week, month, year |
| Allocation basis | How a shared resource is attributed | fixed share, subscriber share, usage share, revenue share |

Categories should provide useful defaults and autocomplete while allowing custom labels for provider-specific resources. A database, WAF, backup service and support team should be individually inspectable cost lines.

### 3.2 Cost drivers and rate shapes

The design should support at least:

- **Fixed:** a resource reservation, base database instance, minimum WAF fee or monthly monitoring subscription.
- **Per subscriber:** a per-active-subscriber licence, support allowance or provisioned resource.
- **Measured unit:** storage GB-month, compute hours, requests, API calls, bandwidth GB, backup GB, support hours, maintenance hours or another caller-defined meter.
- **Tiered measured unit:** volume or graduated cost bands for cloud-provider pricing, licences or third-party usage.

For measured costs, each component declares a stable quantity key, a human-readable unit and whether the supplied quantity is already the plan total or is a per-subscriber amount. This prevents multiplying a plan total by subscriber count twice.

Recurring rates declare their billing interval and normalize to a monthly equivalent for monthly forecasts. One-time costs remain separate from recurring unit economics. A per-subscriber one-time setup cost can use the new-subscriber count; recurring support or storage can use average active subscribers or an explicit monthly quantity.

Tiered cost calculation distinguishes **volume** rates (one selected rate applies to all units) from **graduated** rates (each rate applies only to its band), matching the pricing engine's distinction.

### 3.3 Direct and shared infrastructure

Direct resources are measured against the plan's own quantities. Shared resources must support explicit allocation from a common pool, for example:

- A fixed percentage of a shared database cluster's monthly bill.
- This plan's active subscribers divided by the portfolio's active subscribers.
- This plan's WAF requests divided by total portfolio WAF requests.
- This plan's revenue divided by the revenue used as the allocation base.

A shared-pool input should include the original pool amount and period, allocation method, numerator, denominator and resulting share. The output retains those details so a reviewer can reproduce the result. Ratios must be finite and within valid bounds; denominator zero must be an explicit undefined-allocation case, not an invented zero-cost result.

Shared pool totals and portfolio denominators may change every period, so period-specific values belong to the estimate input. The plan may store the intended allocation policy, but not pretend that a stale pool total is current usage.

### 3.4 Illustrative cost model

The following illustrates the intended expressiveness; it is not the final TypeScript contract:

| Resource | Driver | Rate example | Quantity supplied |
| --- | --- | --- | --- |
| Primary database | Fixed recurring | PHP 1,500 / month | 1 instance |
| Database storage | Measured unit | PHP 12 / GB-month | database-storage-gb |
| WAF requests | Tiered measured unit | Provider rate per million requests | waf-requests-millions |
| Object storage | Measured unit | Provider rate / GB-month | object-storage-gb |
| Bandwidth | Measured unit | Provider rate / GB transferred | egress-gb |
| Backups | Measured unit | Provider rate / GB-month | backup-storage-gb |
| Monitoring | Fixed recurring | Provider rate / month | 1 subscription |
| Maintenance | Measured labour | PHP rate / engineer-hour | maintenance-hours |
| Support | Measured labour | PHP rate / support-hour | support-hours |
| Shared security platform | Shared pool | Actual monthly pool bill | Traffic or subscriber share |

Users must be able to add custom resource categories and arbitrary quantity keys without waiting for an SDK release.

### 3.5 Estimate output and auditability

A cost estimate should return each component's:

- component ID, name, category, treatment and attribution;
- rate and rate unit, charge interval and charge timing;
- quantity key, quantity scope and supplied quantity;
- tier selected or bands consumed, when relevant;
- shared pool and allocation basis, when relevant;
- original amount and normalized monthly amount.

Totals should be separately available for direct cost, allocated cost, cost of service, operating expenses, fixed cost, variable cost, recurring cost and one-time cost. The grand total is useful, but must never replace the breakdown.

The estimator accepts a period, subscriber assumptions, named measured quantities and shared-pool inputs. Monthly projections must pass those cost quantities through to the estimator; silently defaulting every measured cost to zero is not acceptable.

## 4. Revenue and margin semantics

### 4.1 Net recurring revenue

The current quote model separates recurring and one-time subtotals from aggregate discounts and surcharges. That is insufficient for accurate MRR when a discount applies to a mixed recurring/one-time quote.

The quote design should add an explicit adjustment scope (recurring, one-time or all) and return gross and net totals for each charge class. An all-scope fixed adjustment must be allocated deterministically between recurring and one-time revenue, such as pro rata to their pre-adjustment subtotals; that allocation must appear in the quote lines.

- **MRR:** net recurring subtotal after recurring discounts and surcharges, before tax, normalized to one month.
- **ARR:** MRR multiplied by twelve.
- **One-time revenue:** net one-time charges, reported separately and excluded from MRR/ARR.
- **Indirect taxes:** shown separately and excluded from revenue and margin denominators.

This makes margins reflect the price actually quoted after applicable recurring adjustments, rather than the undiscounted list subtotal.

### 4.2 Cost and profitability measures

| Measure | Formula | Includes |
| --- | --- | --- |
| Cost of service | Direct + allocated costs classified as cost-of-service | Resources required to deliver the plan |
| Gross profit | Net recurring revenue - cost of service | All delivery cost, fixed and variable |
| Gross margin | Gross profit / net recurring revenue | Excludes operating expenses and tax |
| Contribution profit | Net recurring revenue - variable cost of service | Variable delivery costs only |
| Contribution margin | Contribution profit / net recurring revenue | Excludes fixed delivery cost, OpEx and tax |
| Operating profit | Gross profit - operating expenses | Delivery costs plus explicitly supplied OpEx |
| Operating margin | Operating profit / net recurring revenue | Excludes indirect taxes such as VAT |

Operating expenses must not be folded into cost of service merely to produce one margin figure. Outputs expose both the ratio (decimal fraction, e.g. 0.25) and underlying money values. When the revenue denominator is zero, return an explicitly undefined/null ratio rather than NaN or an invented percentage.

One-time revenue and one-time delivery costs are available in a separate first-period/acquisition view; they must not silently distort recurring gross margin.

## 5. Subscription planning and churn

### 5.1 Unambiguous subscriber forecasts

Phase 4 implements explicit movement fields while preserving the V1 activeSubscribers field as a deprecated compatibility alias for averageActiveSubscribers. New forecasts should use:

- startingSubscribers: active subscribers at the start of the period.
- newSubscribers: subscribers acquired during the period.
- churnedSubscribers: subscribers lost during the period, supplied directly or derived from expectedChurnRate only when startingSubscribers is present and no observed churn count is supplied. The derived count uses Math.round(startingSubscribers × expectedChurnRate).
- averageActiveSubscribers: optional caller-supplied average for usage/cost calculations; otherwise derive the arithmetic mean of opening and ending counts as a simple even-movement approximation.
- endingSubscribers: derived as starting + new - churned; reject a negative result.

The effective logo churn rate is churned subscribers / starting subscribers. Expected churn is an assumption; an explicitly supplied churn count takes precedence and remains the observed/forecast count used in the rate. A zero or missing starting balance produces a null logo-churn rate. The calculation result labels explicit-movement versus average-only basis and explains how its average-active value was obtained. The deprecated activeSubscribers property remains accepted as an average-only alias so existing V1 projections continue to work; it cannot produce an ending balance or logo-churn rate without startingSubscribers.

### 5.2 Aggregate revenue movements

For retention metrics, accept caller-supplied aggregate MRR movement inputs for a period:

- opening MRR;
- new MRR;
- expansion MRR;
- contraction MRR;
- churned MRR;
- reactivation MRR.

All six movement amounts are required non-negative MajikMoney values in one currency. The SDK calculates closing MRR as opening + new + expansion + reactivation - contraction - churn. Churned plus contracted MRR may not exceed opening MRR. A zero opening base yields null churn/retention rates; the new-MRR movement is included in closing MRR but deliberately excluded from GRR and NRR.

- **Gross revenue churn rate:** (churned MRR + contraction MRR) / opening MRR.
- **Net revenue churn rate:** (churned MRR + contraction MRR - expansion MRR - reactivation MRR) / opening MRR. It may be negative when expansion exceeds losses.
- **Gross revenue retention (GRR):** (opening MRR - churned MRR - contraction MRR) / opening MRR.
- **Net revenue retention (NRR):** (opening MRR - churned MRR - contraction MRR + expansion MRR + reactivation MRR) / opening MRR. New MRR is excluded from GRR and NRR.

A zero opening base yields a null/undefined rate. These are aggregate calculations only; the SDK does not store per-customer cohorts or determine why a customer churned.

## 6. High-level subscription API

Keep the existing quick methods and make them delegate to one deterministic calculation layer:

| Method | Purpose |
| --- | --- |
| getPriceQuote(input?) | Full line-item quote with recurring/one-time adjustment breakdown |
| getMRR(input?) / getARR(input?) | Net recurring monthly and annual value |
| getCostEstimate(input) | Detailed resource-level cost breakdown |
| getCostOfService(input) | Delivery cost total |
| getCostPerSubscriber(input) | Cost of service divided by average active subscribers |
| getGrossProfit(input) / getGrossMargin(input) | Recurring gross profitability |
| getContributionMargin(input) | Recurring margin after variable delivery costs |
| getOperatingProfit(input) / getOperatingMargin(input) | Gross profitability after supplied OpEx |
| getBreakEvenSubscribers(input) | Subscriber count needed to cover fixed delivery costs |
| getMonthlyProjection(month, input) | MRR, ARR, revenue, cost breakdown and margin scenario |
| getSubscriberMovement(period) / getLogoChurnRate(period) | Opening/new/churned/average/ending counts and logo churn |
| getRevenueRetention(input) / getRevenueChurnRates(input) | Closing MRR, gross/net revenue churn and GRR/NRR |
| getGrossRevenueRetention(input) / getNetRevenueRetention(input) | GRR and NRR |
| getARPU(period, input) | Net MRR divided by average active subscribers |
| getEstimatedLTV(period, input) | Simplified LTV estimate under explicit churn and margin assumptions |
| getCACPaybackMonths(period, input) / getLTVToCAC(period, input) | Optional acquisition-efficiency metrics from per-subscriber CAC |
| getSubscriptionMetrics(period, input) | One structured result containing movement, projection, retention, ARPU, LTV, CAC metrics and undefined reasons |

Individual convenience methods are thin wrappers over quote, costing, planning and finance functions. Do not create independent implementations of the same formula.

When the caller supplies acquisition assumptions, optional metrics may include:

- **CAC payback months:** acquisition cost per acquired subscriber / monthly gross profit per subscriber.
- **LTV:CAC:** estimated lifetime value / customer acquisition cost.

CAC is supplied as customerAcquisitionCostPerSubscriber in the plan currency; it is not inferred from aggregate revenue or price. CAC payback divides per-subscriber CAC by monthly gross profit per average active subscriber. LTV:CAC divides estimated LTV by CAC. Both return null when their required inputs are absent or denominators are non-positive, and the consolidated result includes an undefinedMetrics reason for each unavailable value.

### 6.1 LTV and break-even assumptions

A simple plan-level LTV estimate may use:

LTV = ARPU x gross margin / monthly logo churn rate

This is a steady-state approximation, not cohort analysis. Require positive ARPU, a defined positive churn rate and a meaningful gross-margin input; otherwise return null with an explanatory status. Expose the assumptions used.

Break-even subscribers are fixed monthly cost of service divided by positive per-subscriber contribution after variable cost. Round up to the next whole subscriber. Return null when per-subscriber contribution is zero or negative.

## 7. Proposed high-level result shape

A consolidated metrics result should include:

- period and basis (forecast or caller-supplied aggregate);
- opening, new, churned, average-active and ending subscriber counts;
- gross and net recurring revenue, MRR, ARR and one-time revenue;
- resource cost lines and direct/shared/service/operating totals;
- cost per subscriber, gross/contribution/operating profit and margins;
- logo churn, revenue churn, GRR, NRR, ARPU and optional LTV/CAC outputs;
- assumptions, undefined-metric reasons and calculation notes.

This result is computed on demand and is not persisted as authoritative financial state.

## 8. Serialization and compatibility

The costing model and caller-defined quantity keys are declarative JSON data; runtime callbacks remain outside serialization. Monetary rates and shared pool values are serialized using canonical MajikMoney DTOs and rehydrated before validation. Add bounds for component counts, tier counts, string lengths, quantity magnitude and allocation denominators.

Resolve the ambiguous forecast shape and pricing-adjustment semantics before publishing the V1 wire protocol. Once V1 is published, evolve those contracts through an explicit schema version/migration rather than silently changing them.

## 9. Phase 3 and Phase 4 acceptance criteria

### Phase 3 — implemented

- [x] A plan can itemize database, WAF, compute, storage, bandwidth, backup, monitoring, maintenance, support, licensing and custom resource costs.
- [x] Fixed, per-subscriber, measured-unit and volume/graduated tiered costs calculate deterministically.
- [x] Costs can be recurring or one-time and normalize correctly from their declared intervals.
- [x] Per-plan total quantities and per-subscriber quantities are not confused or double-counted.
- [x] Direct resources and shared pools produce transparent allocation lines with reproducible bases.
- [x] Cost-of-service and operating-expense values remain separate in every projection.
- [x] Monthly projection passes explicit measured resource usage and shared-pool inputs into the cost engine.
- [x] Recurring discounts/surcharges affect net MRR and gross margin; taxes and one-time revenue do not inflate MRR.
- [x] Zero allocation denominators and non-positive break-even contribution return explicit incomplete/null results.
- [x] All monetary calculations use MajikMoney and reject cross-currency inputs.
- [x] Tests cover measured quantities, recurring intervals, one-time lines, mixed recurring/one-time adjustments, shared-pool allocation, tier boundaries and currency mismatch.

### Phase 4 — implemented

- [x] Forecasts distinguish starting, new, churned, average-active and derived ending subscriber counts; the legacy activeSubscribers alias remains compatible.
- [x] Logo churn and subscriber growth use explicit opening-balance denominators and return null for undefined bases.
- [x] Aggregate MRR movements calculate closing MRR, gross/net revenue churn, GRR and NRR using MajikMoney and the formulas above.
- [x] ARPU and simplified LTV use net recurring MRR, recurring gross margin and monthly logo churn.
- [x] Optional CAC payback and LTV:CAC require an explicit per-subscriber acquisition cost.
- [x] A consolidated subscription metrics result includes calculation basis and undefined-metric explanations.
- [x] Tests cover movement normalization, legacy compatibility, churn, retention and aggregate metrics.

## 10. Scope that remains outside MajikSubscription

Do not add customer identity, individual subscription agreements, invoice/payment execution, retry/dunning, billing scheduling, tax determination, event ingestion, persistence, cohort attribution or a revenue-recognition ledger. Callers may supply actual aggregate values for calculation, but authoritative records and data collection belong in separate domains.
