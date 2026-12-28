# API Reference

Use public package entry points rather than importing internal core modules.

## Factory

\`\`\`ts
createMajikSubscription(input: CreateMajikSubscriptionInput): MajikSubscription
createSubscription(input: CreateMajikSubscriptionInput): MajikSubscription
\`\`\`

The caller supplies an ID, name and category. Optional inputs include billing, pricing, entitlements, costing, planning, classification and common SKU metadata. Defaults are draft/private, monthly billing, empty features, empty costing and no forecasts. Pricing may be omitted until a plan is ready to quote. Factory generics preserve the caller-supplied ID and custom-attribute types.

## MajikSubscription

MajikSubscription<TType, TId, TAttributes> extends MajikSKU directly.

| Member | Description |
| --- | --- |
| setAttributes(attributes) | Replace application-defined JSON attributes. |
| setPricing(pricing) | Replace normalized pricing; interval must match billing terms. An empty costing model adopts the new pricing currency; configured cost lines prevent cross-currency updates. |
| setBilling(billing) | Replace billing terms and synchronize an existing pricing interval. |
| setEntitlements(entitlements) | Replace feature, seat and usage entitlements. |
| getFeatureAccess(featureId) | Evaluate one feature grant; disabled or unconfigured features are denied. |
| evaluateSeatAllocation(requestedSeats) | Calculate included seats, additional seats, remaining capacity and hard-maximum eligibility. |
| evaluateUsageAllowance(meterId, input) | Calculate included quota, accepted carryover, overage, hard-maximum excess and next-period carryover. |
| setCosting(costing) | Replace the delivery cost model. |
| setPlanning(planning) | Replace monthly subscriber forecasts. |
| getPriceQuote(input?, extensions?) | Quote prices, add-ons, adjustments and explicit taxes. |
| getMRR(input?, extensions?) | Convert recurring quote value to a monthly equivalent. |
| getARR(input?, extensions?) | Return MRR multiplied by twelve. |
| getCostEstimate(input?) | Estimate fixed and variable delivery costs. |
| getMonthlyProjection(month, input?) | Derive one monthly finance scenario. |
| toBaseJSON() | Return the shared MajikSKU base projection. |
| toJSON() | Return the versioned MajikSubscription JSON envelope. |
| parseFromJSON(input) | Parse and validate a V1 plan envelope; string input is bounded to 5 MB. |

MRR and ARR represent recurring list-price equivalents. They exclude one-time charges, discounts, surcharges and taxes.

## Pricing functions

\`\`\`ts
normalizeSubscriptionPricing(value: unknown): SubscriptionPricing
quoteSubscriptionPricing(
  pricing: SubscriptionPricing,
  input?: SubscriptionPriceQuoteInput,
  extensions?: SubscriptionPricingExtensionRegistry
): SubscriptionPriceQuote
toMonthlyRecurringRevenue(amount: MajikMoney, interval: SubscriptionBillingInterval): MajikMoney
\`\`\`

Component kinds:
- **fixed:** a flat recurring or one-time amount.
- **unit:** amount multiplied by a supplied quantity.
- **usage:** measured quantity with optional increment and rounding.
- **tiered:** volume or graduated price schedule.
- **extension:** stored key and JSON configuration; callback supplied at quote time.

A volume tier applies one selected rate to every measured unit. A graduated schedule applies each tier rate only to its marginal band.

An add-on groups components and defines optional/required/default/maximum quantities. A required add-on must be selected at quote time; it does not need a default quantity. Quote selections must be positive safe integers within the configured maximum. An adjustment is a fixed or percentage discount/surcharge. Percentage rates are fractions (0.1 means 10%) and apply to the pre-tax quote subtotal. Tax amounts are explicit inputs, never inferred.

Custom callbacks must return a non-negative MajikMoney in the plan currency. A runtime extension registry may be a Map or a plain own-data-property record. Extension configuration is deeply frozen for the duration of the callback. Callbacks are not serialized with plan data.

Quote inputs are cloned through the bounded data boundary; accessors, unsupported prototypes, unknown component quantity keys, duplicate add-on selections, duplicate quote-line IDs and wrong-currency tax amounts are rejected. Base and nested add-on components share one aggregate limit.

## Entitlements

`normalizeSubscriptionEntitlements(value)` validates and detaches feature grants, seat allocations and usage policies. The pure evaluators are `evaluateSubscriptionFeatureAccess(entitlements, featureId)`, `evaluateSubscriptionSeatAllocation(entitlements, requestedSeats)` and `evaluateSubscriptionUsageAllowance(entitlements, meterId, input)`. Equivalent convenience methods are available on `MajikSubscription`.

Feature decisions deny disabled or unconfigured features. Seat decisions report included seats separately from additional seats; an omitted maximum means there is no plan-level hard cap, while an absent seat policy fails closed. For usage, `maximumUnits` is a hard total-period cap; it is distinct from the included allowance. Consumption above included units is reported as overage, while `withinLimit` only becomes false when total consumption exceeds the hard maximum. Rollover is accepted only when configured, capped by both `maximumCarryoverUnits` and any remaining hard-maximum headroom, consumed before the current period base allowance, and limited to unused base included units when calculating the next carryover. Previous carryover expires instead of compounding. See [Entitlements and Usage Policies](docs/ENTITLEMENTS.md) for worked examples.

The standalone signatures are:

```ts
normalizeSubscriptionEntitlements(value: unknown): SubscriptionEntitlements
evaluateSubscriptionFeatureAccess(entitlements: SubscriptionEntitlements, featureId: string): SubscriptionFeatureAccessEvaluation
evaluateSubscriptionSeatAllocation(entitlements: SubscriptionEntitlements, requestedSeats: number): SubscriptionSeatAllocationEvaluation
evaluateSubscriptionUsageAllowance(entitlements: SubscriptionEntitlements, meterId: string, input: SubscriptionUsageEvaluationInput): SubscriptionUsageAllowanceEvaluation
```

The evaluators do not read clocks, persist usage, authorize a user or reserve quota. The consuming application owns the agreement state, period boundaries, authentication, authorization, metering, persistence and atomic/concurrent enforcement.

## Costing

normalizeSubscriptionCosting(value) validates a single-currency cost model.

estimateSubscriptionCosting(costing, input) returns fixed and variable cost totals from subscriber and usage multipliers.

calculateSubscriptionGrossMargin(revenue, cost) returns a decimal fraction: 0.25 means 25%.

## Planning and finance

normalizeSubscriptionPlanning(value) validates and sorts YYYY-MM forecast entries.

setSubscriptionForecast(planning, entry) inserts or replaces a month.

calculateSubscriptionMonthlyProjection(month, forecast, pricing, costing, input) derives MRR, ARR, one-time revenue, cost, gross profit, gross margin and net profit. Taxes and operating expenses are explicit inputs.

## Public contracts

Includes SubscriptionBillingTerms, SubscriptionBillingInterval, SubscriptionPricing, SubscriptionPriceComponent, SubscriptionPriceTier, SubscriptionAddOn, SubscriptionPriceAdjustment, SubscriptionPriceQuote, SubscriptionEntitlements, SubscriptionFeatureEntitlement, SubscriptionSeatEntitlement, SubscriptionUsageEntitlement, SubscriptionFeatureAccessEvaluation, SubscriptionSeatAllocationEvaluation, SubscriptionUsageEvaluationInput, SubscriptionUsageAllowanceEvaluation, SubscriptionCosting, SubscriptionCostEstimate, SubscriptionPlanning, SubscriptionMonthlyForecast, SubscriptionMonthlyProjection, MajikSubscriptionInit, MajikSubscriptionUpdate, CreateMajikSubscriptionInput, MajikSubscriptionJSON, SubscriptionId and SubscriptionAttributes.

## Constants

- SubscriptionType: SAAS, DIGITAL, MEMBERSHIP, ACCESS, RECURRING, OTHER.
- SubscriptionStatus: DRAFT, ACTIVE, ARCHIVED, DISCONTINUED.
- SubscriptionVisibility: PRIVATE, PUBLIC, UNLISTED.
- MAJIK_SUBSCRIPTION_SCHEMA_VERSION: subscription wire-format version.
- MAJIK_SUBSCRIPTION_LIMITS: bounded collection and field limits.


## Implemented Phase 0 and Phase 1 behavior

The Phase 0 domain/package foundation and Phase 1 modular pricing implementation are present in the current source. The verification commands remain pending until executed in a network-enabled checkout; see [Checklist](CHECKLIST.md).

## Next economics API expansion — design target

The current 2.0 implementation has basic fixed/per-subscriber/per-unit costing and monthly projections. The next design refinement is specified in [Subscription Economics](docs/SUBSCRIPTION_ECONOMICS.md); these capabilities are **not yet implemented**.

The target API retains `getMRR`, `getARR`, `getCostEstimate` and `getMonthlyProjection`, and adds resource-level cost breakdowns, direct/shared cost attribution, cost-of-service versus operating-expense totals, gross/contribution/operating profitability, cost per subscriber, break-even subscribers, logo/revenue churn, GRR, NRR, ARPU and an assumption-based LTV estimate. A consolidated `getSubscriptionMetrics(input)` should expose the values and assumptions in one result.

Before implementation, quote results must separate net recurring and net one-time amounts after scoped discounts/surcharges; MRR/ARR and margins must use net recurring revenue before tax. Forecasts must distinguish opening, new, churned, average-active and derived ending subscribers. The design document defines formulas, null/zero-denominator behavior and acceptance tests.
