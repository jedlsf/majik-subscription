# API Reference

Use public package entry points rather than importing internal core modules.

## Factory

\`\`\`ts
createMajikSubscription(input: CreateMajikSubscriptionInput): MajikSubscription
createSubscription(input: CreateMajikSubscriptionInput): MajikSubscription
\`\`\`

The caller supplies an ID, name and category. Optional inputs include billing, pricing, entitlements, costing, planning, classification and common SKU metadata. Defaults are draft/private, monthly billing, empty features, empty costing and no forecasts. Pricing may be omitted until a plan is ready to quote.

## MajikSubscription

MajikSubscription<TType, TId, TAttributes> extends MajikSKU directly.

| Member | Description |
| --- | --- |
| setAttributes(attributes) | Replace application-defined JSON attributes. |
| setPricing(pricing) | Replace normalized pricing; interval must match billing terms. |
| setBilling(billing) | Replace billing terms and synchronize an existing pricing interval. |
| setEntitlements(entitlements) | Replace feature, seat and usage entitlements. |
| setCosting(costing) | Replace the delivery cost model. |
| setPlanning(planning) | Replace monthly subscriber forecasts. |
| getPriceQuote(input?, extensions?) | Quote prices, add-ons, adjustments and explicit taxes. |
| getMRR(input?, extensions?) | Convert recurring quote value to a monthly equivalent. |
| getARR(input?, extensions?) | Return MRR multiplied by twelve. |
| getCostEstimate(input?) | Estimate fixed and variable delivery costs. |
| getMonthlyProjection(month, input?) | Derive one monthly finance scenario. |
| toBaseJSON() | Return the shared MajikSKU base projection. |
| toJSON() | Return the versioned MajikSubscription JSON envelope. |
| parseFromJSON(input) | Parse and validate a V1 plan envelope. |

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

An add-on groups components and defines optional/required/default/maximum quantities. An adjustment is a fixed or percentage discount/surcharge. Tax amounts are explicit inputs, never inferred.

Custom callbacks must return a non-negative MajikMoney in the plan currency. Callbacks are not serialized with plan data.

## Entitlements

normalizeSubscriptionEntitlements(value) validates feature flags, seat allowances and usage entitlements. The application owns authorization and enforcement.

## Costing

normalizeSubscriptionCosting(value) validates a single-currency cost model.

estimateSubscriptionCosting(costing, input) returns fixed and variable cost totals from subscriber and usage multipliers.

calculateSubscriptionGrossMargin(revenue, cost) returns a decimal fraction: 0.25 means 25%.

## Planning and finance

normalizeSubscriptionPlanning(value) validates and sorts YYYY-MM forecast entries.

setSubscriptionForecast(planning, entry) inserts or replaces a month.

calculateSubscriptionMonthlyProjection(month, forecast, pricing, costing, input) derives MRR, ARR, one-time revenue, cost, gross profit, gross margin and net profit. Taxes and operating expenses are explicit inputs.

## Public contracts

Includes SubscriptionBillingTerms, SubscriptionBillingInterval, SubscriptionPricing, SubscriptionPriceComponent, SubscriptionPriceTier, SubscriptionAddOn, SubscriptionPriceAdjustment, SubscriptionPriceQuote, SubscriptionEntitlements, SubscriptionFeatureEntitlement, SubscriptionSeatEntitlement, SubscriptionUsageEntitlement, SubscriptionCosting, SubscriptionCostEstimate, SubscriptionPlanning, SubscriptionMonthlyForecast, SubscriptionMonthlyProjection, MajikSubscriptionInit, MajikSubscriptionUpdate, CreateMajikSubscriptionInput, MajikSubscriptionJSON, SubscriptionId and SubscriptionAttributes.

## Constants

- SubscriptionType: SAAS, DIGITAL, MEMBERSHIP, ACCESS, RECURRING, OTHER.
- SubscriptionStatus: DRAFT, ACTIVE, ARCHIVED, DISCONTINUED.
- SubscriptionVisibility: PRIVATE, PUBLIC, UNLISTED.
- MAJIK_SUBSCRIPTION_SCHEMA_VERSION: subscription wire-format version.
- MAJIK_SUBSCRIPTION_LIMITS: bounded collection and field limits.
