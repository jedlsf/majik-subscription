import { MajikMoney } from "@thezelijah/majik-money";
import { MajikSKU, MajikSKUValidationResult } from "@thezelijah/majik-sku/majik-sku";
import { utf8ByteLength } from "@thezelijah/majik-sku";
import { MajikSKUCapabilityRegistry } from "@thezelijah/majik-sku/capabilities";
import type { MajikSKUCapability } from "@thezelijah/majik-sku/capabilities";
import type { MajikSKUInit, MajikSKUBaseJSON, MajikSKUDeepReadonly } from "@thezelijah/majik-sku/majik-sku";
import type { MajikSubscriptionInit, MajikSubscriptionUpdate, SubscriptionMetadata, SubscriptionSettings, SubscriptionBillingTerms } from "./contracts/subscription-domain.js";
import type { SubscriptionAttributes } from "./types/subscription-attributes.js";
import type { SubscriptionId } from "./types/subscription-id.js";
import type { SubscriptionType as SubscriptionTypeValue } from "./constants/subscription.js";
import type { SubscriptionPricing, SubscriptionPriceQuote, SubscriptionPriceQuoteInput, SubscriptionPricingExtensionRegistry } from "./contracts/subscription-pricing.js";
import type { SubscriptionCosting, SubscriptionCostEstimate, SubscriptionCostEstimateInput } from "./contracts/subscription-costing.js";
import type { SubscriptionEntitlements, SubscriptionFeatureAccessEvaluation, SubscriptionSeatAllocationEvaluation, SubscriptionUsageAllowanceEvaluation, SubscriptionUsageEvaluationInput } from "./contracts/subscription-entitlements.js";
import type { SubscriptionPlanning } from "./contracts/subscription-planning.js";
import type { SubscriptionMonthlyProjection, SubscriptionMonthlyProjectionInput, SubscriptionBreakEvenInput, SubscriptionMetrics, SubscriptionMetricsInput, SubscriptionRevenueMovementsInput, SubscriptionRevenueRetentionMetrics } from "./contracts/subscription-finance.js";
import type { MajikSubscriptionJSON } from "./contracts/subscription-serialization.js";
import { MAJIK_SUBSCRIPTION_SCHEMA_VERSION, MAJIK_SUBSCRIPTION_LIMITS } from "./constants/subscription.js";
import { assertSubscriptionId } from "./types/subscription-id.js";
import { assertSubscriptionInterval } from "./utils/subscription-validation.js";
import {
  cloneSubscriptionData,
  mergeSubscriptionData,
  serializeSubscriptionData,
  deserializeSubscriptionData,
  readSubscriptionOwnDataProperties,
  readBoundedSubscriptionArrayEntries,
  requireSubscriptionOwnDataProperty
} from "./utils/subscription-data.js";
import { assertSubscriptionV1Envelope } from "./protocol/subscription-protocol.js";
import { normalizeSubscriptionPricing, quoteSubscriptionPricing, toMonthlyRecurringRevenue } from "./pricing/subscription-pricing.js";
import { normalizeSubscriptionEntitlements, evaluateSubscriptionFeatureAccess, evaluateSubscriptionSeatAllocation, evaluateSubscriptionUsageAllowance } from "./entitlements/subscription-entitlements.js";
import { normalizeSubscriptionCosting, estimateSubscriptionCosting, calculateSubscriptionCostPerSubscriber } from "./costing/subscription-costing.js";
import { normalizeSubscriptionPlanning, calculateSubscriptionSubscriberMovement } from "./planning/subscription-planning.js";
import { getSubscriptionForecast, calculateSubscriptionMonthlyProjection, calculateSubscriptionBreakEvenSubscribers, calculateSubscriptionRevenueRetention, calculateSubscriptionMetrics } from "./finance/subscription-finance.js";
import { validateSubscription } from "./validation/subscription-validation.js";

function makeBaseInit<TType extends string,TId extends string,TAttributes extends SubscriptionAttributes,TCapability extends MajikSKUCapability>(
  init:MajikSubscriptionInit<TType,TId,TAttributes,TCapability>
):MajikSKUInit<SubscriptionMetadata<TType,TAttributes>,SubscriptionSettings,TId> {
  const snapshot=init;
  const id=requireSubscriptionOwnDataProperty(snapshot,"id") as TId;
  assertSubscriptionId(id);
  return {
    id,
    name:requireSubscriptionOwnDataProperty(snapshot,"name") as string,
    metadata:serializeSubscriptionData(requireSubscriptionOwnDataProperty(snapshot,"metadata")) as unknown as SubscriptionMetadata<TType,TAttributes>,
    settings:requireSubscriptionOwnDataProperty(snapshot,"settings") as SubscriptionSettings,
    ...(Object.getOwnPropertyDescriptor(snapshot,"slug")===undefined?{}:{slug:requireSubscriptionOwnDataProperty(snapshot,"slug") as string}),
    ...(Object.getOwnPropertyDescriptor(snapshot,"timestamp")===undefined?{}:{timestamp:requireSubscriptionOwnDataProperty(snapshot,"timestamp") as string}),
    ...(Object.getOwnPropertyDescriptor(snapshot,"last_update")===undefined?{}:{last_update:requireSubscriptionOwnDataProperty(snapshot,"last_update") as string})
  };
}
function normalizeMetadata<TType extends string,TAttributes extends SubscriptionAttributes>(value:SubscriptionMetadata<TType,TAttributes>):SubscriptionMetadata<TType,TAttributes> {
  const snapshot = cloneSubscriptionData(value, "subscription metadata");
  const metadata = readSubscriptionOwnDataProperties(
    snapshot,
    "subscription metadata",
    ["category", "type", "description", "attributes", "billing", "entitlements", "costing", "planning", "sku", "photos", "pricing"],
    ["category", "type", "description", "attributes", "billing", "entitlements", "costing", "planning"],
  );
  const description = readSubscriptionOwnDataProperties(
    metadata.description,
    "subscription metadata.description",
    ["text", "html", "seo"],
    ["text"],
  );
  const billing = readSubscriptionOwnDataProperties(
    metadata.billing,
    "subscription metadata.billing",
    ["interval", "trialDays", "cancellationNoticeDays", "proration", "autoRenewByDefault"],
    ["interval", "proration", "autoRenewByDefault"],
  );
  const cadence = assertSubscriptionInterval(billing.interval, "billing.interval");
  const pricing = metadata.pricing === undefined ? undefined : normalizeSubscriptionPricing(metadata.pricing);
  if (pricing && (pricing.interval.unit !== cadence.unit || pricing.interval.count !== cadence.count)) {
    throw new TypeError("pricing.interval must match billing.interval.");
  }
  const normalizedBilling = Object.assign(
    Object.create(null) as Record<string, unknown>,
    billing,
    { interval: cadence },
  );
  return {
    ...(metadata as unknown as SubscriptionMetadata<TType,TAttributes>),
    description: description as unknown as SubscriptionMetadata<TType,TAttributes>["description"],
    attributes: cloneSubscriptionData(metadata.attributes, "metadata.attributes") as TAttributes,
    billing: normalizedBilling as unknown as SubscriptionMetadata<TType,TAttributes>["billing"],
    ...(pricing === undefined ? {} : { pricing }),
    entitlements: normalizeSubscriptionEntitlements(metadata.entitlements),
    costing: normalizeSubscriptionCosting(metadata.costing),
    planning: normalizeSubscriptionPlanning(metadata.planning),
  };
}

/**
 * A directly SKU-derived, independently catalogueable subscription plan.
 *
 * A plan contains reusable commercial terms. It does not represent a customer's
 * accepted agreement, payment state or individual subscription lifecycle.
 *
 * @typeParam TType Custom plan classification string.
 * @typeParam TId Caller-supplied branded plan identifier.
 * @typeParam TAttributes Application-defined JSON-compatible attributes.
 * @typeParam TCapability Runtime-only MajikSKU capability type.
 */
export class MajikSubscription<
  TType extends string=SubscriptionTypeValue,
  TId extends string=SubscriptionId,
  TAttributes extends SubscriptionAttributes=SubscriptionAttributes,
  TCapability extends MajikSKUCapability=MajikSKUCapability
> extends MajikSKU<SubscriptionMetadata<TType,TAttributes>,SubscriptionSettings,TId> {
  /** Runtime discriminator for the serialized and in-memory subscription plan. */
  override readonly __type="MajikSubscription" as const;

  /** Runtime-only capabilities; excluded from catalogue JSON and metadata. */
  declare readonly capabilities: MajikSKUCapabilityRegistry<TCapability>;

  /**
   * Construct a validated subscription catalogue plan.
   *
   * Prefer `createMajikSubscription` when you want the factory defaults.
   * Direct construction requires complete metadata and settings contracts.
   *
   * @param init Complete identity, metadata and settings, plus optional runtime capabilities.
   * @throws {TypeError} When required fields, descriptors or nested data are invalid.
   * @throws {RangeError} When a configured domain or resource limit is exceeded.
   */
  constructor(init:MajikSubscriptionInit<TType,TId,TAttributes,TCapability>) {
    const initSnapshot = readSubscriptionOwnDataProperties(
      init,
      "subscription init",
      ["id", "name", "metadata", "settings", "slug", "timestamp", "last_update", "capabilities"],
      ["id", "name", "metadata", "settings"]
    );
    const capabilityValues = initSnapshot.capabilities;
    delete initSnapshot.capabilities;
    const settings = readSubscriptionOwnDataProperties(
      initSnapshot.settings,
      "init.settings",
      ["status", "visibility", "system"],
      ["status", "visibility"],
    );
    if (settings.system !== undefined) {
      settings.system = readSubscriptionOwnDataProperties(
        settings.system,
        "init.settings.system",
        ["isRestricted", "restrictedUntil"],
        ["isRestricted"],
      );
    }
    initSnapshot.settings = settings;
    const capabilities = capabilityValues === undefined
      ? []
      : readBoundedSubscriptionArrayEntries(
          capabilityValues,
          MAJIK_SUBSCRIPTION_LIMITS.capabilities,
          "init.capabilities"
        );
    const snapshot = cloneSubscriptionData(initSnapshot, "subscription init") as unknown as MajikSubscriptionInit<TType,TId,TAttributes,TCapability>;
    super(makeBaseInit(snapshot));
    this.metadata=normalizeMetadata(cloneSubscriptionData(requireSubscriptionOwnDataProperty(snapshot,"metadata","init.metadata"),"init.metadata") as SubscriptionMetadata<TType,TAttributes>);
    this.settings=cloneSubscriptionData(requireSubscriptionOwnDataProperty(snapshot,"settings","init.settings"),"init.settings") as SubscriptionSettings;

    const registry = new MajikSKUCapabilityRegistry<TCapability>();
    Object.defineProperty(this, "capabilities", {
      value: registry,
      enumerable: true,
      configurable: false,
      writable: false
    });
    for (const capability of capabilities) registry.register(capability as TCapability);
    this.assertValid();
  }

  /**
   * Merge, normalize and validate a complete candidate before committing changes.
   *
   * The update is atomic from the instance's perspective: invalid candidates
   * leave the previous name, metadata, settings and timestamp unchanged.
   *
   * @param update Supported partial name, slug, metadata or settings changes.
   * @returns This instance for method chaining.
   * @throws {TypeError} When the patch contains unsafe or unsupported data.
   */
  override update(update:MajikSubscriptionUpdate<TType,TAttributes>):this {
    const patch=cloneSubscriptionData(update,"subscription update") as Record<string,unknown>;
    const allowed=new Set(["name","slug","metadata","settings"]);
    for(const key of Reflect.ownKeys(patch)) if(typeof key!=="string"||!allowed.has(key)) throw new TypeError("Unsupported subscription update field "+String(key)+".");
    if(Reflect.ownKeys(patch).length===0)return this;
    const nextName=Object.prototype.hasOwnProperty.call(patch,"name")?patch.name:this.name;
    if(typeof nextName!=="string"||!nextName.trim()||nextName.length>200)throw new TypeError("name must be a non-empty string within 200 characters.");
    const nextSlug=Object.prototype.hasOwnProperty.call(patch,"slug")?patch.slug:Object.prototype.hasOwnProperty.call(patch,"name")?nextName.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"-").replace(/^-|-$/g,""):this.slug;
    if(typeof nextSlug!=="string"||!nextSlug.trim()||nextSlug.length>200)throw new TypeError("slug must be a non-empty string within 200 characters.");
    const hasMetadataPatch = Object.prototype.hasOwnProperty.call(patch, "metadata");
    let metadataCandidate = hasMetadataPatch
      ? mergeSubscriptionData(this.metadata, patch.metadata, "metadata")
      : this.metadata;
    if (
      hasMetadataPatch &&
      patch.metadata !== null &&
      typeof patch.metadata === "object" &&
      !Array.isArray(patch.metadata) &&
      Object.prototype.hasOwnProperty.call(patch.metadata, "billing")
    ) {
      const metadataPatch = patch.metadata as Record<string, unknown>;
      const billingPatch = readSubscriptionOwnDataProperties(
        metadataPatch.billing,
        "subscription update metadata.billing",
        ["interval", "trialDays", "cancellationNoticeDays", "proration", "autoRenewByDefault"],
      );
      const mergedBilling = mergeSubscriptionData(
        this.metadata.billing,
        billingPatch,
        "metadata.billing",
      );
      metadataCandidate = mergeSubscriptionData(
        metadataCandidate,
        { billing: mergedBilling },
        "metadata",
      );
    }
    const metadata=normalizeMetadata(metadataCandidate);
    const settings=Object.prototype.hasOwnProperty.call(patch,"settings")?mergeSubscriptionData(this.settings,patch.settings,"settings"):this.settings;
    const previous={name:this.name,slug:this.slug,metadata:this.metadata,settings:this.settings};
    this.name=nextName.trim();this.slug=nextSlug.trim();this.metadata=metadata;this.settings=settings;
    try{this.assertValid();}catch(error){this.name=previous.name;this.slug=previous.slug;this.metadata=previous.metadata;this.settings=previous.settings;throw error;}
    this.updateTimestamp();return this;
  }

  /** Combine common MajikSKU validation with subscription-owned domain checks. */
  override validateSelf():MajikSKUValidationResult {
    const invalid = () => new MajikSKUValidationResult([{
      code: "majik-subscription.metadata.invalid",
      field: "metadata",
      message: "Subscription identity, metadata or settings contain an unsafe or unsupported data graph.",
    }]);
    let liveMetadata: unknown;
    let liveSettings: unknown;
    let metadataWritable = false;
    let settingsWritable = false;

    try {
      for (const key of ["id", "name", "slug", "timestamp", "last_update", "__type"]) {
        requireSubscriptionOwnDataProperty(this, key, "subscription " + key);
      }
      const metadataDescriptor = Object.getOwnPropertyDescriptor(this, "metadata");
      const settingsDescriptor = Object.getOwnPropertyDescriptor(this, "settings");
      if (
        metadataDescriptor === undefined ||
        !metadataDescriptor.enumerable ||
        !("value" in metadataDescriptor) ||
        metadataDescriptor.writable !== true ||
        settingsDescriptor === undefined ||
        !settingsDescriptor.enumerable ||
        !("value" in settingsDescriptor) ||
        settingsDescriptor.writable !== true
      ) {
        return invalid();
      }
      liveMetadata = metadataDescriptor.value;
      liveSettings = settingsDescriptor.value;
    } catch {
      return invalid();
    }

    let safeMetadata: SubscriptionMetadata<TType,TAttributes> | undefined;
    let safeSettings: SubscriptionSettings | undefined;
    let base: MajikSKUValidationResult;
    try {
      safeMetadata = cloneSubscriptionData(
        liveMetadata,
        "subscription validation metadata",
      ) as SubscriptionMetadata<TType,TAttributes>;
      safeSettings = cloneSubscriptionData(
        liveSettings,
        "subscription validation settings",
      ) as SubscriptionSettings;
      this.metadata = serializeSubscriptionData(
        safeMetadata,
      ) as unknown as SubscriptionMetadata<TType,TAttributes>;
      this.settings = safeSettings;
      base = super.validateSelf();
    } catch {
      base = invalid();
    } finally {
      this.metadata = liveMetadata as SubscriptionMetadata<TType,TAttributes>;
      this.settings = liveSettings as SubscriptionSettings;
    }

    if (safeMetadata === undefined || safeSettings === undefined) {
      return base;
    }
    return MajikSKUValidationResult.combine(
      base,
      validateSubscription(safeMetadata, safeSettings),
    );
  }

  /** Replace custom JSON-compatible attributes through the validated update boundary. */
  setAttributes(attributes:TAttributes):this {
    return this.update({metadata:{attributes:cloneSubscriptionData(attributes,"attributes")} as Partial<SubscriptionMetadata<TType,TAttributes>>});
  }

  /** Replace the plan's normalized modular price definition. */
  setPricing(pricing:SubscriptionPricing):this {
    const normalized=normalizeSubscriptionPricing(pricing);
    if(normalized.interval.unit!==this.metadata.billing.interval.unit||normalized.interval.count!==this.metadata.billing.interval.count)throw new TypeError("pricing.interval must match billing.interval.");
    const costing=this.metadata.costing.components.length===0?{...this.metadata.costing,currency:normalized.currency}:this.metadata.costing;
    if(costing.currency!==normalized.currency)throw new TypeError("Pricing and costing currencies must match when costing components are configured.");
    return this.update({metadata:{pricing:normalized,costing} as Partial<SubscriptionMetadata<TType,TAttributes>>});
  }

  /** Replace billing terms and synchronize the configured pricing interval. */
  setBilling(billing:SubscriptionBillingTerms):this {
    const pricing=this.metadata.pricing===undefined?undefined:normalizeSubscriptionPricing({...this.metadata.pricing,interval:billing.interval});
    return this.update({metadata:{billing,...(pricing===undefined?{}:{pricing})} as Partial<SubscriptionMetadata<TType,TAttributes>>});
  }

  /** Replace feature, seat and usage entitlements. */
  setEntitlements(entitlements:SubscriptionEntitlements):this {
    return this.update({metadata:{entitlements:normalizeSubscriptionEntitlements(entitlements)} as Partial<SubscriptionMetadata<TType,TAttributes>>});
  }

  /** Evaluate one feature key; an absent or disabled grant is denied. */
  getFeatureAccess(featureId: string): SubscriptionFeatureAccessEvaluation {
    this.assertValid();
    return evaluateSubscriptionFeatureAccess(this.metadata.entitlements, featureId);
  }

  /** Evaluate the requested active seat count against included and maximum seats. */
  evaluateSeatAllocation(requestedSeats: number): SubscriptionSeatAllocationEvaluation {
    this.assertValid();
    return evaluateSubscriptionSeatAllocation(this.metadata.entitlements, requestedSeats);
  }

  /** Evaluate one meter's current-period usage and rollover balance. */
  evaluateUsageAllowance(
    meterId: string,
    input: SubscriptionUsageEvaluationInput
  ): SubscriptionUsageAllowanceEvaluation {
    this.assertValid();
    return evaluateSubscriptionUsageAllowance(this.metadata.entitlements, meterId, input);
  }

  /** Replace the fixed, per-subscriber and per-unit cost model. */
  setCosting(costing:SubscriptionCosting):this {
    return this.update({metadata:{costing:normalizeSubscriptionCosting(costing)} as Partial<SubscriptionMetadata<TType,TAttributes>>});
  }

  /** Replace and normalize monthly subscriber forecasts. */
  setPlanning(planning:SubscriptionPlanning):this {
    return this.update({metadata:{planning:normalizeSubscriptionPlanning(planning)} as Partial<SubscriptionMetadata<TType,TAttributes>>});
  }

  /**
   * Calculate a fresh quote from explicit quantities and selected add-ons.
   *
   * @param input Component quantities, add-on selections and explicit tax lines.
   * @param extensions Optional runtime callbacks for custom pricing components.
   * @returns A line-by-line quote with recurring, one-time, adjustment, tax and total values.
   * @throws {RangeError} When pricing is missing or a requested component cannot be quoted.
   * @throws {TypeError} When an input, currency or extension result is invalid.
   */
  getPriceQuote(input:SubscriptionPriceQuoteInput={},extensions?:SubscriptionPricingExtensionRegistry):SubscriptionPriceQuote {
    this.assertValid();if(!this.metadata.pricing)throw new RangeError("This plan does not have configured pricing.");return quoteSubscriptionPricing(this.metadata.pricing,input,extensions);
  }

  /**
   * Calculate net monthly recurring revenue for a plan configuration.
   *
   * Recurring discounts and surcharges are applied before the amount is
   * normalized to a monthly equivalent. One-time charges and taxes are excluded.
   *
   * @param input Quantities, add-on selections and explicit tax lines for the quote.
   * @param extensions Optional runtime callbacks for custom pricing components.
   * @returns Net recurring revenue normalized to one month, before tax.
   * @throws {RangeError} If pricing is not configured or a requested component cannot be quoted.
   * @throws {TypeError} If quote inputs, extension results or plan data are invalid.
   */
  getMRR(input:SubscriptionPriceQuoteInput={},extensions?:SubscriptionPricingExtensionRegistry):MajikMoney {
    const quote=this.getPriceQuote(input,extensions);return toMonthlyRecurringRevenue(quote.netRecurringTotal,quote.interval);
  }

  /**
   * Calculate annual recurring revenue as twelve times net monthly recurring revenue.
   *
   * @param input Quantities, add-on selections and explicit tax lines for the quote.
   * @param extensions Optional runtime callbacks for custom pricing components.
   * @returns Net recurring revenue normalized to twelve months, before tax.
   */
  getARR(input:SubscriptionPriceQuoteInput={},extensions?:SubscriptionPricingExtensionRegistry):MajikMoney {
    return this.getMRR(input,extensions).multiply(12);
  }

  /**
   * Calculate a detailed resource cost estimate from explicit assumptions.
   *
   * Supply subscriber counts, every configured measured quantity and every
   * configured shared-pool allocation needed by the cost model.
   *
   * @param input Subscriber counts, measured quantities and period-specific shared-pool values.
   * @returns Auditable cost lines and totals split by treatment, attribution and charge timing.
   * @throws {TypeError} When a required quantity, pool or money value is invalid or missing.
   */
  getCostEstimate(input:SubscriptionCostEstimateInput={}):SubscriptionCostEstimate {
    this.assertValid();return estimateSubscriptionCosting(this.metadata.costing,input);
  }

  /** Return cost-of-service across recurring monthly equivalents and one-time cost lines, or null for an incomplete allocation. */
  getCostOfService(input:SubscriptionCostEstimateInput={}):MajikMoney|null {
    const estimate=this.getCostEstimate(input);
    return estimate.complete?estimate.costOfServiceTotal:null;
  }

  /** Return recurring cost of service per active subscriber, or null for a zero/incomplete basis. */
  getCostPerSubscriber(input:SubscriptionCostEstimateInput={}):MajikMoney|null {
    const estimate=this.getCostEstimate(input);
    return calculateSubscriptionCostPerSubscriber(estimate,input.subscribers??0);
  }

  /**
   * Derive one monthly financial estimate from a stored forecast and explicit adjustments.
   *
   * @param period Canonical `YYYY-MM` forecast month.
   * @param input Optional quote quantities, add-ons, measured costs, shared pools, expenses and taxes.
   * @returns A scenario estimate with revenue, cost, subscriber and profitability details.
   * @throws {RangeError} When no forecast exists for the requested month.
   * @throws {TypeError} When required pricing or cost assumptions are invalid or missing.
   */
  getMonthlyProjection(period:string,input:SubscriptionMonthlyProjectionInput={}):SubscriptionMonthlyProjection {
    this.assertValid();return calculateSubscriptionMonthlyProjection(period,getSubscriptionForecast(this.metadata.planning,period),this.metadata.pricing,this.metadata.costing,input);
  }

  /** Return recurring gross profit for a stored forecast month. */
  getGrossProfit(period:string,input:SubscriptionMonthlyProjectionInput={}):MajikMoney|null {
    return this.getMonthlyProjection(period,input).grossProfit;
  }

  /** Return recurring gross margin; null marks zero revenue or incomplete shared allocations. */
  getGrossMargin(period:string,input:SubscriptionMonthlyProjectionInput={}):number|null {
    return this.getMonthlyProjection(period,input).grossMargin;
  }

  /** Return recurring contribution profit after variable cost-of-service. */
  getContributionProfit(period:string,input:SubscriptionMonthlyProjectionInput={}):MajikMoney|null {
    return this.getMonthlyProjection(period,input).contributionProfit;
  }

  /** Return recurring contribution margin; null marks zero revenue or incomplete allocations. */
  getContributionMargin(period:string,input:SubscriptionMonthlyProjectionInput={}):number|null {
    return this.getMonthlyProjection(period,input).contributionMargin;
  }

  /** Return recurring operating profit after cost-of-service and operating expenses. */
  getOperatingProfit(period:string,input:SubscriptionMonthlyProjectionInput={}):MajikMoney|null {
    return this.getMonthlyProjection(period,input).operatingProfit;
  }

  /** Return recurring operating margin; null marks zero revenue or incomplete allocations. */
  getOperatingMargin(period:string,input:SubscriptionMonthlyProjectionInput={}):number|null {
    return this.getMonthlyProjection(period,input).operatingMargin;
  }

  /** Calculate break-even active subscribers from explicit monthly unit-economics assumptions. */
  getBreakEvenSubscribers(input:SubscriptionBreakEvenInput):number|null {
    this.assertValid();return calculateSubscriptionBreakEvenSubscribers(input);
  }

  /** Return explicit opening, acquired, churned, average and ending counts for a forecast month. */
  getSubscriberMovement(period: string) {
    this.assertValid();
    return calculateSubscriptionSubscriberMovement(
      getSubscriptionForecast(this.metadata.planning, period),
    );
  }

  /** Return logo churn as churned subscribers divided by starting subscribers; null for an undefined base. */
  getLogoChurnRate(period: string): number | null {
    return this.getSubscriberMovement(period).logoChurnRate;
  }

  /** Calculate aggregate gross/net revenue churn and retention from caller-supplied MRR movements. */
  getRevenueRetention(
    input: SubscriptionRevenueMovementsInput,
  ): SubscriptionRevenueRetentionMetrics {
    this.assertValid();
    return calculateSubscriptionRevenueRetention(input);
  }

  /** Return gross and net revenue churn rates from aggregate MRR movements. */
  getRevenueChurnRates(
    input: SubscriptionRevenueMovementsInput,
  ): {
    readonly grossRevenueChurnRate: number | null;
    readonly netRevenueChurnRate: number | null;
  } {
    const metrics = this.getRevenueRetention(input);
    return {
      grossRevenueChurnRate: metrics.grossRevenueChurnRate,
      netRevenueChurnRate: metrics.netRevenueChurnRate,
    };
  }

  /** Return gross revenue retention from aggregate MRR movements. */
  getGrossRevenueRetention(
    input: SubscriptionRevenueMovementsInput,
  ): number | null {
    return this.getRevenueRetention(input).grossRevenueRetention;
  }

  /** Return net revenue retention from aggregate MRR movements. */
  getNetRevenueRetention(
    input: SubscriptionRevenueMovementsInput,
  ): number | null {
    return this.getRevenueRetention(input).netRevenueRetention;
  }

  /** Return net monthly recurring revenue per average active subscriber. */
  getARPU(
    period: string,
    input: SubscriptionMetricsInput = {},
  ): MajikMoney | null {
    return this.getSubscriptionMetrics(period, input).arpu;
  }

  /** Return the simplified steady-state LTV estimate, or null when assumptions are insufficient. */
  getEstimatedLTV(
    period: string,
    input: SubscriptionMetricsInput = {},
  ): MajikMoney | null {
    return this.getSubscriptionMetrics(period, input).estimatedLTV;
  }

  /** Return CAC payback in months when CAC and positive recurring gross profit per subscriber are supplied. */
  getCACPaybackMonths(
    period: string,
    input: SubscriptionMetricsInput = {},
  ): number | null {
    return this.getSubscriptionMetrics(period, input).cacPaybackMonths;
  }

  /** Return estimated LTV divided by positive per-subscriber CAC. */
  getLTVToCAC(
    period: string,
    input: SubscriptionMetricsInput = {},
  ): number | null {
    return this.getSubscriptionMetrics(period, input).ltvToCac;
  }

  /** Consolidate forecast, finance, retention and optional acquisition metrics for one period. */
  getSubscriptionMetrics(
    period: string,
    input: SubscriptionMetricsInput = {},
  ): SubscriptionMetrics {
    this.assertValid();
    const forecast = getSubscriptionForecast(this.metadata.planning, period);
    return calculateSubscriptionMetrics(
      period,
      forecast,
      this.metadata.pricing,
      this.metadata.costing,
      input,
    );
  }

  /** Return the shared MajikSKU JSON projection with subscription-typed metadata. */
  override toBaseJSON():MajikSKUBaseJSON<SubscriptionMetadata<TType,TAttributes>,SubscriptionSettings,TId> {
    return super.toBaseJSON();
  }

  /**
   * Serialize a validated plan using the versioned subscription JSON envelope.
   *
   * The returned value is detached from the live plan. Nested MajikMoney
   * instances retain their normal canonical `toJSON` behavior.
   *
   * @returns A detached MajikSubscription V1 envelope.
   * @throws {TypeError} When mutable plan data no longer satisfies the domain contract.
   */
  override toJSON():MajikSubscriptionJSON<TType,TId,TAttributes> {
    this.assertValid();
    const base=this.toBaseJSON();
    const envelope = Object.assign(
      Object.create(null) as Record<string, unknown>,
      base,
      {
        schemaVersion:MAJIK_SUBSCRIPTION_SCHEMA_VERSION,
        __type:this.__type,
        metadata:this.metadata,
        settings:this.settings
      }
    );
    const detached = cloneSubscriptionData(envelope, "subscription JSON");
    return Object.freeze(detached) as unknown as MajikSubscriptionJSON<TType,TId,TAttributes>;
  }

  /**
   * Parse a V1 envelope and restore MajikMoney instances before validation.
   *
   * JSON text is limited to 2 MiB of UTF-8. Unknown or contradictory envelope
   * fields and non-canonical Money DTOs are rejected.
   *
   * @typeParam TType Plan classification string.
   * @typeParam TId Branded plan identifier.
   * @typeParam TAttributes Application-defined attribute contract.
   * @param input JSON text or a typed MajikSubscription V1 projection.
   * @returns A validated live plan instance.
   * @throws {SyntaxError} When the supplied JSON text cannot be parsed.
   * @throws {RangeError} When the UTF-8 payload limit is exceeded.
   * @throws {TypeError} When the envelope or plan data is invalid.
   */
  static parseFromJSON<TType extends string=SubscriptionTypeValue,TId extends string=SubscriptionId,TAttributes extends SubscriptionAttributes=SubscriptionAttributes>(input:string|MajikSubscriptionJSON<TType,TId,TAttributes>):MajikSubscription<TType,TId,TAttributes> {
    if(typeof input==="string"&&(input.length>MAJIK_SUBSCRIPTION_LIMITS.maxJSONLength||utf8ByteLength(input)>MAJIK_SUBSCRIPTION_LIMITS.maxJSONLength))throw new RangeError("Subscription JSON exceeds the maximum supported length (UTF-8 byte limit).");
    const raw=typeof input==="string"?JSON.parse(input) as unknown:cloneSubscriptionData(input,"subscription JSON");
    const value=deserializeSubscriptionData(raw);
    assertSubscriptionV1Envelope(value);
    const id=value.id as TId;
    assertSubscriptionId(id);
    return new MajikSubscription<TType,TId,TAttributes>({
      id,
      name:value.name as string,
      slug:value.slug as string,
      timestamp:value.timestamp as string,
      last_update:value.last_update as string,
      metadata:value.metadata as unknown as SubscriptionMetadata<TType,TAttributes>,
      settings:value.settings as SubscriptionSettings,
    });
  }
}
