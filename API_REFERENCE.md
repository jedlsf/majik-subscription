# API Reference

This document describes the supported API for `@thezelijah/majik-subscription` version 2.x. The published TypeScript declaration files include JSDoc comments for the exported classes, types, interfaces, constants and methods.

## Import paths

Use only the published package entry points:

| Import | Exports |
| --- | --- |
| `@thezelijah/majik-subscription` | Main class, factory, domain contracts, constants and calculation functions |
| `@thezelijah/majik-subscription/majik-subscription` | Focused subscription domain API |
| `@thezelijah/majik-subscription/types` | Public type contracts |
| `@thezelijah/majik-subscription/enums` | Subscription type, status and visibility constants |
| `@thezelijah/majik-subscription/utils` | Payload helpers, safe data utilities, validation helpers and pure domain functions |

Do not import from internal `src/core` or `dist/core` paths.

## Create a plan

Use `createMajikSubscription` for normal application code:

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "@thezelijah/majik-subscription";

const plan = createMajikSubscription({
  id: "starter",
  name: "Starter",
  category: "SaaS",
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [
      {
        id: "base",
        name: "Base plan",
        kind: "fixed",
        amount: MajikMoney.fromMajor(299, "PHP")
      }
    ]
  }
});
```

The caller supplies the plan ID, name and category. The factory defaults a plan to draft/private, chooses monthly billing unless another interval is supplied, and creates empty entitlement, costing and planning definitions when they are omitted.

The factory preserves literal ID, type and custom-attribute generics. `createSubscription` is an alias of `createMajikSubscription`.

The `MajikSubscription` constructor is also public for callers who need to supply the complete initialized metadata and settings objects directly.

## Class: MajikSubscription

`MajikSubscription<TType, TId, TAttributes, TCapability>` extends `MajikSKU` directly.

| Member | Parameters | Result and behavior |
| --- | --- | --- |
| `update(update)` | Partial plan update | Validates a complete candidate before committing it. Invalid updates roll back. |
| `validateSelf()` | None | Returns the combined MajikSKU and subscription validation result. |
| `setAttributes(attributes)` | Custom JSON-compatible attributes | Replaces application-defined attributes. |
| `setPricing(pricing)` | `SubscriptionPricing` | Replaces pricing. Its interval must match billing terms. An empty costing model adopts the pricing currency. |
| `setBilling(billing)` | `SubscriptionBillingTerms` | Replaces billing terms and synchronizes an existing pricing interval. |
| `setEntitlements(entitlements)` | `SubscriptionEntitlements` | Replaces feature, seat and usage policies. |
| `getFeatureAccess(featureId)` | Feature identifier | Evaluates the configured feature grant. Missing and disabled grants are denied. |
| `evaluateSeatAllocation(requestedSeats)` | Active seat count | Reports included seats, additional seats and hard-maximum eligibility. |
| `evaluateUsageAllowance(meterId, input)` | Meter ID and measured usage/carryover | Reports allowance, overage, hard-limit excess and next-period carryover. |
| `setCosting(costing)` | `SubscriptionCosting` | Replaces the resource cost model. |
| `setPlanning(planning)` | `SubscriptionPlanning` | Replaces monthly subscriber forecasts. |
| `getPriceQuote(input?, extensions?)` | Quote inputs and optional extension registry | Returns component lines, adjustments, tax and quote totals. Requires configured pricing. |
| `getMRR(input?, extensions?)` | Quote inputs and optional extension registry | Returns net recurring revenue normalized to one month, before tax. |
| `getARR(input?, extensions?)` | Quote inputs and optional extension registry | Returns twelve times net MRR, before tax. |
| `getCostEstimate(input?)` | Subscriber, measured quantity and shared-pool assumptions | Returns detailed cost lines and classified totals. |
| `getCostOfService(input?)` | Cost estimate inputs | Returns cost-of-service total, or `null` for an incomplete shared allocation. |
| `getCostPerSubscriber(input?)` | Cost estimate inputs including subscriber count | Returns recurring cost of service per subscriber, or `null` when it cannot be calculated. |
| `getMonthlyProjection(month, input?)` | `YYYY-MM` month and projection inputs | Returns an estimated monthly revenue, cost and profitability breakdown. |
| `getGrossProfit(month, input?)` / `getGrossMargin(month, input?)` | Month and projection inputs | Returns recurring gross profit or margin. |
| `getContributionProfit(month, input?)` / `getContributionMargin(month, input?)` | Month and projection inputs | Returns recurring contribution profit or margin after variable cost of service. |
| `getOperatingProfit(month, input?)` / `getOperatingMargin(month, input?)` | Month and projection inputs | Returns recurring operating profit or margin after operating expenses. |
| `getBreakEvenSubscribers(input)` | Explicit monthly break-even assumptions | Returns the required whole-subscriber count, or `null` when unit contribution is not positive. |
| `getSubscriberMovement(month)` | `YYYY-MM` month | Returns opening, new, churned, average-active and ending subscriber counts plus movement rates and basis. |
| `getLogoChurnRate(month)` | `YYYY-MM` month | Returns churned subscribers divided by starting subscribers, or `null` when the opening base is unavailable or zero. |
| `getRevenueRetention(input)` | Aggregate MRR movements | Returns closing MRR, gross/net revenue churn and GRR/NRR. |
| `getRevenueChurnRates(input)` | Aggregate MRR movements | Returns gross and net revenue churn rates. |
| `getGrossRevenueRetention(input)` / `getNetRevenueRetention(input)` | Aggregate MRR movements | Returns GRR or NRR. |
| `getARPU(month, input?)` | Month and metrics inputs | Returns net MRR per average active subscriber, or `null`. |
| `getEstimatedLTV(month, input?)` | Month and metrics inputs | Returns an assumption-based lifetime value estimate, or `null`. |
| `getCACPaybackMonths(month, input?)` | Month and metrics inputs | Returns estimated CAC payback months when required assumptions are supplied. |
| `getLTVToCAC(month, input?)` | Month and metrics inputs | Returns estimated LTV divided by per-subscriber CAC, or `null`. |
| `getSubscriptionMetrics(month, input?)` | Month and consolidated metrics inputs | Returns subscriber movement, projection, retention, ARPU, LTV/CAC metrics and undefined-metric reasons. |
| `toBaseJSON()` | None | Returns the shared MajikSKU base JSON projection. |
| `toJSON()` | None | Returns a detached MajikSubscription V1 envelope. |
| `MajikSubscription.parseFromJSON(input)` | JSON text or typed V1 object | Validates a plan envelope and restores canonical MajikMoney instances. JSON text is limited to 2 MiB UTF-8. |

The class methods revalidate subscription-owned state before trust-sensitive calculations and serialization. See [Security Policy](SECURITY.md) for the limits and residual threat-model boundaries.

## Enum-like constants

These are frozen constant objects with matching TypeScript string-literal union types. They are not native TypeScript `enum` declarations.

### SubscriptionType

- `SAAS`
- `DIGITAL`
- `MEMBERSHIP`
- `ACCESS`
- `RECURRING`
- `OTHER`

### SubscriptionStatus

- `DRAFT`
- `ACTIVE`
- `ARCHIVED`
- `DISCONTINUED`

### SubscriptionVisibility

- `PRIVATE`
- `PUBLIC`
- `UNLISTED`

The package also exports `MAJIK_SUBSCRIPTION_SCHEMA_VERSION` and `MAJIK_SUBSCRIPTION_LIMITS`. The schema version identifies the serialized data format and is independent of the npm package version.

## Public contract types

The main contracts are grouped by domain.

| Area | Main exported types |
| --- | --- |
| Plan and billing | `SubscriptionBillingTerms`, `SubscriptionMetadata`, `SubscriptionSettings`, `MajikSubscriptionInit`, `MajikSubscriptionUpdate`, `CreateMajikSubscriptionInput` |
| Pricing | `SubscriptionBillingInterval`, `SubscriptionChargeType`, `SubscriptionPriceComponent` and its component variants, `SubscriptionPriceTier`, `SubscriptionAddOn`, `SubscriptionPriceAdjustment`, `SubscriptionPricing`, `SubscriptionPriceQuoteInput`, `SubscriptionPriceQuoteLine`, `SubscriptionPriceQuote`, `SubscriptionPricingExtension`, `SubscriptionPricingExtensionRegistry` |
| Entitlements | `SubscriptionEntitlements`, `SubscriptionFeatureEntitlement`, `SubscriptionSeatEntitlement`, `SubscriptionUsageEntitlement`, `SubscriptionFeatureAccessEvaluation`, `SubscriptionSeatAllocationEvaluation`, `SubscriptionUsageEvaluationInput`, `SubscriptionUsageAllowanceEvaluation` |
| Costing | `SubscriptionCosting`, `SubscriptionCostComponent` and its cost variants, `NormalizedSubscriptionCosting`, `SubscriptionCostEstimateInput`, `SubscriptionSharedCostPoolInput`, `SubscriptionCostEstimateLine`, `SubscriptionCostEstimate`, `SubscriptionProfitability`, `SubscriptionBreakEvenInput` |
| Planning | `SubscriptionMonth`, `SubscriptionMonthlyForecast`, `SubscriptionPlanning`, `SubscriptionSubscriberMovement` |
| Finance | `SubscriptionMonthlyProjectionInput`, `SubscriptionMonthlyProjection`, `SubscriptionRevenueMovementsInput`, `SubscriptionRevenueRetentionMetrics`, `SubscriptionAcquisitionInput`, `SubscriptionMetricsInput`, `SubscriptionMetrics`, `SubscriptionMetricUndefinedReason` |
| Serialization and identity | `MajikSubscriptionJSON`, `MajikSubscriptionBaseJSON`, `SubscriptionId`, `SubscriptionAttributes`, `SubscriptionAttributeValue` |

Pricing and costing component contracts are discriminated by their `kind` property. Use the matching component shape rather than a generic object.

## Pure domain functions

The main package entry point exports the domain calculation functions:

### Pricing

```ts
normalizeSubscriptionPricing(value: unknown): SubscriptionPricing
quoteSubscriptionPricing(
  pricing: SubscriptionPricing,
  input?: SubscriptionPriceQuoteInput,
  extensions?: SubscriptionPricingExtensionRegistry
): SubscriptionPriceQuote
toMonthlyRecurringRevenue(
  amount: MajikMoney,
  interval: SubscriptionBillingInterval
): MajikMoney
```

### Entitlements

```ts
normalizeSubscriptionEntitlements(value: unknown): SubscriptionEntitlements
evaluateSubscriptionFeatureAccess(entitlements, featureId)
evaluateSubscriptionSeatAllocation(entitlements, requestedSeats)
evaluateSubscriptionUsageAllowance(entitlements, meterId, input)
```

### Costing

```ts
normalizeSubscriptionCosting(value: unknown): NormalizedSubscriptionCosting
estimateSubscriptionCosting(costing, input?): SubscriptionCostEstimate
calculateSubscriptionGrossMargin(revenue, cost): number | null
calculateSubscriptionCostPerSubscriber(estimate, subscribers): MajikMoney | null
```

### Planning

```ts
normalizeSubscriptionPlanning(value: unknown): SubscriptionPlanning
calculateSubscriptionSubscriberMovement(forecast): SubscriptionSubscriberMovement
setSubscriptionForecast(planning, forecast): SubscriptionPlanning
```

### Finance

```ts
getSubscriptionForecast(planning, month): SubscriptionMonthlyForecast
calculateSubscriptionMonthlyProjection(month, forecast, pricing, costing, input)
calculateSubscriptionProfitability(input): SubscriptionProfitability
calculateSubscriptionBreakEvenSubscribers(input): number | null
calculateSubscriptionRevenueRetention(input): SubscriptionRevenueRetentionMetrics
calculateSubscriptionMetrics(month, forecast, pricing, costing, input?)
```

These functions use caller-supplied data. They do not fetch telemetry, read subscriber records, persist results or perform billing.

## Utility entry point

Import from `@thezelijah/majik-subscription/utils` for data lifecycle and additional helper functions.

| Function or type | Purpose |
| --- | --- |
| `buildSubscriptionPayload(input)` | Build a normalized V1 JSON projection from factory input. |
| `parseSubscriptionPayload(input, migrations?)` | Validate and parse a V1 payload into a live plan. |
| `serializeSubscriptionPayload(planOrPayload)` | Return canonical JSON text. |
| `inspectSubscriptionPayload(input, migrations?)` | Return validity, useful plan details and issues without throwing. |
| `isSubscriptionPayload(input)` | Return a boolean after full payload validation. |
| `migrateSubscriptionPayload(input, migrations)` | Apply explicit caller-supplied version transformations. |
| `upgradeSubscriptionPayload(input, migrations?)` | Return a canonical current V1 projection. |
| `cloneSubscriptionData(value)` / `mergeSubscriptionData(current, patch)` | Create bounded detached data and merge plain data records. |
| `serializeSubscriptionData(value)` / `deserializeSubscriptionData(value)` | Project and restore canonical MajikMoney DTO values. |
| `isSubscriptionPlainRecord(value)` | Check whether a value is a plain record. |
| `readSubscriptionOwnDataProperty` / `requireSubscriptionOwnDataProperty` | Read an optional or required own data property without invoking an accessor. |
| `readSubscriptionOwnDataProperties` | Read a record through an explicit allowlist and required-field list. |
| `readBoundedSubscriptionArrayEntries` | Snapshot a bounded dense array of references. |
| `isSubscriptionId(value)` / `assertSubscriptionId(value)` | Check or validate a caller-supplied plan ID. |
| `isSubscriptionMonth(value)` / `assertSubscriptionMonth(value)` | Check or validate a canonical `YYYY-MM` month key. |
| `assertSubscriptionRecord`, `assertSubscriptionKeys`, `assertSubscriptionString`, `assertSubscriptionQuantity`, `assertSubscriptionMoney`, `assertSubscriptionInterval`, `failSubscriptionValidation` | Shared validation helpers. |
| `MAJIK_SUBSCRIPTION_DATA_LIMITS` | Resource limits used by the bounded data and payload utilities. |

The utilities entry point also exports `SubscriptionPayloadMigration`, `SubscriptionPayloadInspection`, `SubscriptionQuantityOptions` and `SubscriptionInterval`. The migration and inspection contracts describe explicit schema transforms and non-throwing payload inspection. The quantity and interval types describe shared validation options and a checked billing interval.

Payload migrations are explicit. This package ships V1 and does not guess how to transform undocumented legacy data. An application must provide each required migration step.

## Pricing behavior

- **Fixed:** one flat amount.
- **Unit:** a rate multiplied by a supplied quantity.
- **Usage:** a measured amount with optional billing increments and rounding.
- **Tiered:** volume pricing selects one rate for all units; graduated pricing applies a rate to each marginal band.
- **Extension:** the plan stores a stable extension key and JSON configuration. Your application supplies the executable callback at quote time.

An add-on groups one or more pricing components. Adjustments can be fixed or percentage discounts/surcharges scoped to recurring, one-time or all quote amounts. Percentage rates are fractions: `0.1` means 10%. All-scope adjustments are allocated across recurring and one-time subtotals. Taxes are explicit quote inputs and are never inferred.

MRR uses net recurring revenue after recurring-scoped adjustments and before tax. One-time charges and taxes are excluded.

## Runtime capabilities

The package re-exports the shared MajikSKU capability types and registry. Capabilities are registered by stable key at runtime and are not included in plan JSON. Recreate them when constructing a plan in another process.

## Further reading

- [Installation Guide](INSTALLATION_GUIDE.md)
- [Protocol V1](docs/PROTOCOL.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Entitlements](docs/ENTITLEMENTS.md)
- [Costing and Subscription Economics](docs/COSTING.md)
- [Developer Utilities](docs/UTILITIES.md)
- [Agreement Snapshots](docs/AGREEMENTS_AND_SNAPSHOTS.md)
- [Security Policy](SECURITY.md)
