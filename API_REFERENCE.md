# API Reference

Use public package entry points rather than importing internal core modules.

## Factory

```ts
createMajikSubscription(input: CreateMajikSubscriptionInput): MajikSubscription
createSubscription(input: CreateMajikSubscriptionInput): MajikSubscription
```

The caller supplies an ID, name and category. Optional inputs include billing, pricing, entitlements, costing, planning, classification and common SKU metadata. Defaults are draft/private, monthly billing, empty features, empty costing and no forecasts. Pricing may be omitted until a plan is ready to quote. Factory generics preserve the caller-supplied ID and custom-attribute types.

## MajikSubscription

MajikSubscription<TType, TId, TAttributes, TCapability> extends MajikSKU directly. The optional fourth generic constrains the runtime-only MajikSKU capability registry.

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
| setPlanning(planning) | Replace monthly subscriber forecasts using explicit movement or the deprecated average-only compatibility shape. |
| getSubscriberMovement(month) | Return opening, new, churned, average-active and derived ending subscriber counts, churn and growth rates, plus the calculation basis. |
| getLogoChurnRate(month) | Return churned subscribers divided by starting subscribers, or null when the opening base is unavailable/zero. |
| getRevenueRetention(input) | Calculate closing MRR, gross/net revenue churn and GRR/NRR from aggregate MRR movement inputs. |
| getRevenueChurnRates(input) | Return gross and net revenue churn rates. |
| getGrossRevenueRetention(input) / getNetRevenueRetention(input) | Return GRR or NRR from aggregate MRR movements. |
| getARPU(month, input?) | Return net monthly recurring revenue divided by average active subscribers. |
| getEstimatedLTV(month, input?) | Return the simplified LTV estimate when churn, ARPU and gross margin are meaningful. |
| getCACPaybackMonths(month, input?) / getLTVToCAC(month, input?) | Return optional acquisition efficiency metrics from explicitly supplied per-subscriber CAC. |
| getSubscriptionMetrics(month, input?) | Consolidate forecast movement, monthly finance, aggregate retention, ARPU, LTV, optional CAC metrics and undefined-metric reasons. |
| getPriceQuote(input?, extensions?) | Quote prices, add-ons, adjustments and explicit taxes. |
| getMRR(input?, extensions?) | Convert net recurring quote value after scoped adjustments to a monthly equivalent, before tax. |
| getARR(input?, extensions?) | Return net MRR multiplied by twelve. |
| getCostEstimate(input?) | Return detailed resource cost lines, monthly equivalents, allocation evidence and classified totals. Measured quantities and shared-pool inputs are mandatory when configured. |
| getCostOfService(input?) | Return cost-of-service totals from an explicit resource estimate, or null when shared allocations are incomplete. |
| getCostPerSubscriber(input?) | Return recurring cost of service per active subscriber, or null when no subscriber basis is supplied, the basis is zero or the estimate is incomplete. |
| getMonthlyProjection(month, input?) | Derive a monthly estimate using net recurring revenue, explicit resource quantities and shared pools. |
| getGrossProfit(month, input?) / getGrossMargin(month, input?) | Derive recurring gross profitability after cost of service. |
| getContributionProfit(month, input?) / getContributionMargin(month, input?) | Derive recurring contribution profitability after variable cost of service. |
| getOperatingProfit(month, input?) / getOperatingMargin(month, input?) | Derive recurring operating profitability after operating expenses. |
| getBreakEvenSubscribers(input) | Calculate the whole subscriber count needed to cover fixed monthly cost of service from explicit unit assumptions. |
| toBaseJSON() | Return the shared MajikSKU base projection. |
| toJSON() | Return the versioned MajikSubscription JSON envelope. |
| parseFromJSON(input) | Parse and validate a strict V1 plan envelope; string input is bounded to 5 MB. Unknown/missing fields, inconsistent base projections and non-canonical Money DTOs are rejected. |

MRR and ARR represent net recurring revenue after scoped discounts/surcharges and before tax. One-time charges, one-time adjustments and taxes are excluded from recurring revenue.

## Runtime capabilities

```ts
import type { MajikSKUCapability } from "@thezelijah/majik-subscription";
import { createMajikSubscription } from "@thezelijah/majik-subscription";

type AuditCapability = MajikSKUCapability<{ enabled: boolean }, "audit.export">;

const plan = createMajikSubscription<"saas", string, Record<string, never>, AuditCapability>({
  id: "enterprise",
  name: "Enterprise",
  category: "SaaS",
  capabilities: [{ key: "audit.export", config: { enabled: true } }]
});

plan.capabilities.get("audit.export");
```

The registry supports `register`, `get`, `has`, `unregister`, `list`, `clear` and `size`. Capabilities are process/runtime extensions and are excluded from `toJSON()`; applications must restore them when constructing a runtime plan after parsing.

## Developer utilities — `@thezelijah/majik-subscription/utils`

The `./utils` export resolves to `dist/core/utils/index.js` and its declaration file. It provides:

| Helper | Purpose |
| --- | --- |
| `buildSubscriptionPayload(input)` | Build a normalized typed V1 payload from the convenient factory input. |
| `parseSubscriptionPayload(input, migrations?)` | Parse a V1 payload into a validated MajikSubscription instance. |
| `serializeSubscriptionPayload(planOrPayload)` | Return canonical JSON text for a valid V1 plan. |
| `inspectSubscriptionPayload(input, migrations?)` | Return a non-throwing validity result with schema, identity and domain counts. |
| `isSubscriptionPayload(input)` | Return a boolean indicating whether an input parses as a valid V1 payload. |
| `migrateSubscriptionPayload(input, migrations)` | Apply an explicit, bounded sequence of caller-supplied schema transformations and validate the resulting V1 envelope. |
| `upgradeSubscriptionPayload(input, migrations?)` | Return the canonical V1 envelope after explicit migrations, if required. |
| `cloneSubscriptionData(value)` / `mergeSubscriptionData(current, patch)` | Safely detach and shallow-merge bounded data graphs without invoking accessors. |
| `serializeSubscriptionData(value)` / `deserializeSubscriptionData(value)` | Project and rehydrate canonical MajikMoney DTOs. |
| `assertSubscriptionString`, `assertSubscriptionQuantity`, `assertSubscriptionMoney`, `assertSubscriptionMonth`, `assertSubscriptionRecord` | Reusable validation primitives used by the domain modules. |

The migration chain must provide increasing `fromVersion`/`toVersion` pairs with one transform per source version. This release ships only schema V1, so no historical migration is assumed. Migration functions receive a detached payload and must return a detached object with `schemaVersion` set to the declared target version.

## Pricing functions

```ts
normalizeSubscriptionPricing(value: unknown): SubscriptionPricing
quoteSubscriptionPricing(
  pricing: SubscriptionPricing,
  input?: SubscriptionPriceQuoteInput,
  extensions?: SubscriptionPricingExtensionRegistry
): SubscriptionPriceQuote
toMonthlyRecurringRevenue(amount: MajikMoney, interval: SubscriptionBillingInterval): MajikMoney
```

Component kinds:
- **fixed:** a flat recurring or one-time amount.
- **unit:** amount multiplied by a supplied quantity.
- **usage:** measured quantity with optional increment and rounding.
- **tiered:** volume or graduated price schedule.
- **extension:** stored key and JSON configuration; callback supplied at quote time.

A volume tier applies one selected rate to every measured unit. A graduated schedule applies each tier rate only to its marginal band.

An add-on groups components and defines optional/required/default/maximum quantities. A required add-on must be selected at quote time; it does not need a default quantity. Quote selections must be positive safe integers within the configured maximum. An adjustment is a fixed or percentage discount/surcharge with optional scope: recurring, one-time or all (default all for compatibility). Percentage rates are fractions (0.1 means 10%) and apply to the selected pre-tax subtotal. An all-scope adjustment is allocated pro rata across the pre-adjustment recurring and one-time values, with the split retained on its quote line. The quote keeps gross recurringTotal/oneTimeTotal plus netRecurringTotal/netOneTimeTotal and per-scope adjustment totals. MRR uses netRecurringTotal; tax amounts are explicit inputs, never inferred.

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

The pure cost utilities are:

- normalizeSubscriptionCosting(value): NormalizedSubscriptionCosting
- estimateSubscriptionCosting(costing, input?): SubscriptionCostEstimate
- calculateSubscriptionGrossMargin(revenue, cost): number | null
- calculateSubscriptionCostPerSubscriber(estimate, subscribers): MajikMoney | null

See the [Resource Costing and Unit Economics Guide](docs/COSTING.md) for a worked model and projection example.

A cost component identifies a resource category (standard suggestions include database, compute, storage, WAF/security, network, backup, monitoring, maintenance, support and licensing; custom category strings are supported), treatment (cost-of-service or operating-expense), attribution (direct or shared), charge timing (recurring or one-time), behavior (fixed or variable) and, for recurring direct rates, a billing interval.

Supported drivers:
- **fixed** — one reservation/base amount, with optional multiplicative quantity.
- **per-subscriber** — unit cost multiplied by the recurring subscriber count or, for one-time charges, new subscribers.
- **measured-unit** — an explicit quantityKey, unit and quantity scope (plan or per-subscriber).
- **tiered** — a measured quantity priced by volume or graduated marginal bands.
- **shared-pool** — a caller-supplied pool amount and reproducible numerator/denominator allocation using fixed, subscriber, usage or revenue share.

Recurring rates normalize to a monthly equivalent using the same calendar-average convention as recurring pricing. One-time charges are kept separate from recurring monthly totals. Each line retains the original rate amount, monthly equivalent, units, interval, quantity scope, tier bands or allocation inputs. Totals distinguish direct and allocated, cost-of-service and operating expenses, fixed and variable, recurring and one-time.

SubscriptionCostEstimateInput accepts subscribers, newSubscribers, named quantities, and sharedPools keyed by component ID. Every configured measured/tiered quantityKey must be supplied; missing measurements are an error, never an assumed zero. Each configured shared pool also requires period-specific amount, numerator and denominator (and an interval for recurring pools). A zero denominator yields a null line amount, lists the line in unallocatedSharedLineIds and marks the estimate complete: false; derived profitability is then null rather than understated.

Legacy per-unit cost components remain accepted and are normalized to measured-unit with a component-ID quantity key. New definitions should use the explicit measured-unit shape.

## Profitability and break-even

The pure finance helpers are:

- calculateSubscriptionProfitability(input): SubscriptionProfitability
- calculateSubscriptionBreakEvenSubscribers(input): number | null

Profitability is calculated from net recurring revenue and recurring cost assumptions. Gross profit subtracts recurring cost of service; contribution profit subtracts recurring variable cost of service; operating profit subtracts cost of service and recurring operating expenses. Ratios are decimal fractions and are null when recurring revenue is zero or the estimate is incomplete. One-time revenue and cost remain separate. Break-even requires explicit fixed monthly cost of service, monthly revenue per subscriber and variable monthly cost per subscriber; it rounds up to a whole subscriber and returns null when unit contribution is non-positive.

## Planning and finance

normalizeSubscriptionPlanning(value) validates, bounds and sorts YYYY-MM forecasts. New entries use startingSubscribers, newSubscribers, churnedSubscribers and optionally averageActiveSubscribers. Ending subscribers are derived as starting + new - churned and negative balances are rejected. When no average is supplied, the SDK uses the arithmetic mean of opening and ending counts as a simple intra-period approximation. expectedChurnRate derives a rounded churn count only when an explicit opening balance is supplied and no churn count is provided.

The old activeSubscribers field remains accepted as a deprecated alias for averageActiveSubscribers. Such an average-only legacy forecast continues to drive projections, but cannot produce logo churn or ending-subscriber metrics because its opening balance is unknown.

calculateSubscriptionSubscriberMovement(forecast) returns the normalized movement basis, starting/new/churned/average/ending counts, logo churn and subscriber growth. Logo churn is churnedSubscribers / startingSubscribers; a zero or missing opening balance yields null.

calculateSubscriptionRevenueRetention(input) accepts openingMRR, newMRR, expansionMRR, contractionMRR, churnedMRR and reactivationMRR as non-negative MajikMoney values in one currency. It returns closingMRR, gross/net revenue churn and GRR/NRR. New MRR contributes to closing MRR but is excluded from GRR and NRR. Churned plus contracted MRR cannot exceed opening MRR. A zero opening MRR base yields null rates.

calculateSubscriptionMetrics(month, forecast, pricing, costing, input?) consolidates the subscriber movement and monthly projection with optional aggregate revenue movements and per-subscriber CAC. It derives ARPU from net MRR / average active subscribers and simplified LTV as ARPU × gross margin / monthly logo churn. CAC payback is CAC / monthly gross profit per active subscriber; LTV:CAC is estimated LTV / CAC. Non-positive or unavailable assumptions produce null metrics and an explanatory undefinedMetrics entry.

calculateSubscriptionMonthlyProjection(month, forecast, pricing, costing, input) derives net MRR/ARR, net one-time revenue, detailed resource cost lines, cost-of-service, operating expenses, gross/contribution/operating profit and margin, cost per subscriber and net profit. Cost and revenue projections use average active subscribers; acquisition-linked one-time charges use new subscribers. Explicit measured quantities and shared-pool inputs are passed through to the estimator; taxes and additional operating expenses are explicit inputs.

## Protocol and package interoperability

The serialized format is MajikSubscription schema V1 layered over MajikSKU base schema V1. The parser accepts JSON text, a plain V1 envelope object or a typed in-memory toJSON projection. It validates the complete envelope, rejects unknown fields and inconsistent root projections, and verifies that every serialized MajikMoney DTO round-trips to its canonical MajikMoney.toJSON() shape. Protocol fixtures are in tests/fixtures and are exercised by the protocol test suite.

Run `npm run verify:package` to build and verify npm tarball contents, declared export targets, runtime public imports and TypeScript declarations from an external consumer fixture. `npm run check` includes this command.

A plan JSON snapshot captures the catalogue definition only. It does not capture a customer's selected quote, acceptance or agreement lifecycle. See [Future Customer Agreements and Immutable Plan Snapshots](docs/AGREEMENTS_AND_SNAPSHOTS.md).

## Public contracts

Includes SubscriptionBillingTerms, SubscriptionBillingInterval, SubscriptionPricing, SubscriptionPriceComponent, SubscriptionPriceTier, SubscriptionAddOn, SubscriptionPriceAdjustment, SubscriptionPriceQuote, SubscriptionEntitlements, SubscriptionFeatureEntitlement, SubscriptionSeatEntitlement, SubscriptionUsageEntitlement, SubscriptionFeatureAccessEvaluation, SubscriptionSeatAllocationEvaluation, SubscriptionUsageEvaluationInput, SubscriptionUsageAllowanceEvaluation, SubscriptionCosting, SubscriptionCostComponent, SubscriptionCostTreatment, SubscriptionCostCharge, SubscriptionCostBehavior, SubscriptionCostAllocationBasis, SubscriptionCostQuantityScope, NormalizedSubscriptionCostComponent, NormalizedSubscriptionCosting, SubscriptionCostAllocation, SubscriptionCostTierLine, SubscriptionCostEstimateInput, SubscriptionCostEstimateLine, SubscriptionCostEstimate, SubscriptionSharedCostPoolInput, SubscriptionProfitabilityInput, SubscriptionProfitability, SubscriptionBreakEvenInput, SubscriptionRevenueMovementsInput, SubscriptionRevenueRetentionMetrics, SubscriptionAcquisitionInput, SubscriptionMetricsInput, SubscriptionMetricUndefinedReason, SubscriptionMetrics, SubscriptionPlanning, SubscriptionMonth, SubscriptionMonthlyForecast, SubscriptionSubscriberMovement, SubscriptionMonthlyProjection, SubscriptionMonthlyProjectionInput, MajikSubscriptionInit, MajikSubscriptionUpdate, CreateMajikSubscriptionInput, MajikSubscriptionJSON, SubscriptionId, SubscriptionAttributes, MajikSKUCapability, MajikSKUCapabilityForKey, SubscriptionInterval, SubscriptionQuantityOptions, SubscriptionPayloadMigration and SubscriptionPayloadInspection.

## Constants

- SubscriptionType: SAAS, DIGITAL, MEMBERSHIP, ACCESS, RECURRING, OTHER.
- SubscriptionStatus: DRAFT, ACTIVE, ARCHIVED, DISCONTINUED.
- SubscriptionVisibility: PRIVATE, PUBLIC, UNLISTED.
- MAJIK_SUBSCRIPTION_SCHEMA_VERSION: subscription wire-format version.
- MAJIK_SUBSCRIPTION_LIMITS: bounded collection and field limits, including runtime capability registration limits.


## Implemented phases 0–6

The Phase 0 domain foundation, Phase 1 modular pricing, Phase 2 entitlement evaluators, Phase 3 resource costing/unit economics, Phase 4 subscriber planning/retention APIs, Phase 5 protocol/interoperability hardening and Phase 6 core architecture/developer-experience refactor are implemented in source. Typecheck, tests, build, npm tarball/export verification, external consumer verification and independent review remain pending until executed; see [Checklist](CHECKLIST.md).
