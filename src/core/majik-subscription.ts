import { MajikMoney } from "@thezelijah/majik-money";
import { MajikSKU, MajikSKUValidationResult } from "@thezelijah/majik-sku/majik-sku";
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
import { cloneSubscriptionData, mergeSubscriptionData, serializeSubscriptionData, deserializeSubscriptionData } from "./utils/subscription-data.js";
import { normalizeSubscriptionPricing, quoteSubscriptionPricing, toMonthlyRecurringRevenue } from "./pricing/subscription-pricing.js";
import { normalizeSubscriptionEntitlements, evaluateSubscriptionFeatureAccess, evaluateSubscriptionSeatAllocation, evaluateSubscriptionUsageAllowance } from "./entitlements/subscription-entitlements.js";
import { normalizeSubscriptionCosting, estimateSubscriptionCosting, calculateSubscriptionCostPerSubscriber } from "./costing/subscription-costing.js";
import { normalizeSubscriptionPlanning, calculateSubscriptionSubscriberMovement } from "./planning/subscription-planning.js";
import { getSubscriptionForecast, calculateSubscriptionMonthlyProjection, calculateSubscriptionBreakEvenSubscribers, calculateSubscriptionRevenueRetention, calculateSubscriptionMetrics } from "./finance/subscription-finance.js";
import { validateSubscription } from "./validation/subscription-validation.js";

function ownData(record:object,key:string):unknown {
  let descriptor:PropertyDescriptor|undefined;
  try { descriptor=Object.getOwnPropertyDescriptor(record,key); }
  catch { throw new TypeError("init."+key+" cannot be inspected safely."); }
  if(!descriptor||!("value"in descriptor)) throw new TypeError("init."+key+" must be an own data property.");
  return descriptor.value;
}
function makeBaseInit<TType extends string,TId extends string,TAttributes extends SubscriptionAttributes>(
  init:MajikSubscriptionInit<TType,TId,TAttributes>
):MajikSKUInit<SubscriptionMetadata<TType,TAttributes>,SubscriptionSettings,TId> {
  const snapshot=init;
  const id=ownData(snapshot,"id") as TId;
  assertSubscriptionId(id);
  return {
    id,
    name:ownData(snapshot,"name") as string,
    metadata:serializeSubscriptionData(ownData(snapshot,"metadata")) as unknown as SubscriptionMetadata<TType,TAttributes>,
    settings:ownData(snapshot,"settings") as SubscriptionSettings,
    ...(Object.getOwnPropertyDescriptor(snapshot,"slug")===undefined?{}:{slug:ownData(snapshot,"slug") as string}),
    ...(Object.getOwnPropertyDescriptor(snapshot,"timestamp")===undefined?{}:{timestamp:ownData(snapshot,"timestamp") as string}),
    ...(Object.getOwnPropertyDescriptor(snapshot,"last_update")===undefined?{}:{last_update:ownData(snapshot,"last_update") as string})
  };
}
const SUBSCRIPTION_JSON_ENVELOPE_KEYS = [
  "baseSchemaVersion",
  "__type",
  "__object",
  "id",
  "slug",
  "name",
  "category",
  "type",
  "status",
  "timestamp",
  "last_update",
  "metadata",
  "settings",
  "schemaVersion",
] as const;

function assertExactRecordKeys(
  value: unknown,
  path: string,
  required: readonly string[],
  optional: readonly string[] = [],
): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(path + " must be an object.");
  }
  const allowed = new Set([...required, ...optional]);
  const keys = Reflect.ownKeys(value);
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      throw new TypeError(path + " contains unsupported property " + String(key) + ".");
    }
  }
  for (const key of required) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      throw new TypeError(path + "." + key + " is required.");
    }
  }
}

/** Reject unsupported or contradictory fields instead of silently dropping them. */
function assertSubscriptionV1Envelope(
  value: unknown,
): asserts value is Record<string, unknown> {
  assertExactRecordKeys(
    value,
    "subscription JSON",
    SUBSCRIPTION_JSON_ENVELOPE_KEYS,
  );
  if (
    value.schemaVersion !== MAJIK_SUBSCRIPTION_SCHEMA_VERSION ||
    value.baseSchemaVersion !== 1 ||
    value.__type !== "MajikSubscription" ||
    value.__object !== "json"
  ) {
    throw new TypeError("Unsupported or malformed MajikSubscription JSON envelope.");
  }

  const metadataRequired = [
    "category",
    "type",
    "description",
    "attributes",
    "billing",
    "entitlements",
    "costing",
    "planning",
  ] as const;
  const metadata = value.metadata;
  const settings = value.settings;
  assertExactRecordKeys(
    metadata,
    "subscription JSON.metadata",
    metadataRequired,
    ["sku", "photos", "pricing"],
  );
  assertExactRecordKeys(
    settings,
    "subscription JSON.settings",
    ["status", "visibility"],
    ["system"],
  );
  if (
    value.category !== metadata.category ||
    value.type !== metadata.type ||
    value.status !== settings.status
  ) {
    throw new TypeError(
      "Subscription JSON base projections must match metadata and settings.",
    );
  }
}

function normalizeMetadata<TType extends string,TAttributes extends SubscriptionAttributes>(value:SubscriptionMetadata<TType,TAttributes>):SubscriptionMetadata<TType,TAttributes> {
  const snapshot=cloneSubscriptionData(value,"subscription metadata");
  const pricing=snapshot.pricing===undefined?undefined:normalizeSubscriptionPricing(snapshot.pricing);
  if(pricing&&(pricing.interval.unit!==snapshot.billing.interval.unit||pricing.interval.count!==snapshot.billing.interval.count)) throw new TypeError("pricing.interval must match billing.interval.");
  return {
    ...snapshot,
    attributes:cloneSubscriptionData(snapshot.attributes,"metadata.attributes"),
    billing:cloneSubscriptionData(snapshot.billing,"metadata.billing"),
    ...(pricing===undefined?{}:{pricing}),
    entitlements:normalizeSubscriptionEntitlements(snapshot.entitlements),
    costing:normalizeSubscriptionCosting(snapshot.costing),
    planning:normalizeSubscriptionPlanning(snapshot.planning)
  };
}

/** A directly SKU-derived, independently catalogueable subscription plan. */
export class MajikSubscription<
  TType extends string=SubscriptionTypeValue,
  TId extends string=SubscriptionId,
  TAttributes extends SubscriptionAttributes=SubscriptionAttributes
> extends MajikSKU<SubscriptionMetadata<TType,TAttributes>,SubscriptionSettings,TId> {
  /** Runtime discriminator for the serialized and in-memory subscription plan. */
  override readonly __type="MajikSubscription" as const;

  /** Construct a validated plan from caller-supplied identity, metadata and settings. */
  constructor(init:MajikSubscriptionInit<TType,TId,TAttributes>) {
    const snapshot=cloneSubscriptionData(init,"subscription init") as MajikSubscriptionInit<TType,TId,TAttributes>;
    super(makeBaseInit(snapshot));
    this.metadata=normalizeMetadata(cloneSubscriptionData(ownData(snapshot,"metadata"),"init.metadata") as SubscriptionMetadata<TType,TAttributes>);
    this.settings=cloneSubscriptionData(ownData(snapshot,"settings"),"init.settings") as SubscriptionSettings;
    this.assertValid();
  }

  /** Merge, normalize and validate a complete candidate before committing changes. */
  override update(update:MajikSubscriptionUpdate<TType,TAttributes>):this {
    const patch=cloneSubscriptionData(update,"subscription update") as Record<string,unknown>;
    const allowed=new Set(["name","slug","metadata","settings"]);
    for(const key of Reflect.ownKeys(patch)) if(typeof key!=="string"||!allowed.has(key)) throw new TypeError("Unsupported subscription update field "+String(key)+".");
    if(Reflect.ownKeys(patch).length===0)return this;
    const nextName=Object.prototype.hasOwnProperty.call(patch,"name")?patch.name:this.name;
    if(typeof nextName!=="string"||!nextName.trim()||nextName.length>200)throw new TypeError("name must be a non-empty string within 200 characters.");
    const nextSlug=Object.prototype.hasOwnProperty.call(patch,"slug")?patch.slug:Object.prototype.hasOwnProperty.call(patch,"name")?nextName.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"-").replace(/^-|-$/g,""):this.slug;
    if(typeof nextSlug!=="string"||!nextSlug.trim()||nextSlug.length>200)throw new TypeError("slug must be a non-empty string within 200 characters.");
    const metadata=normalizeMetadata(Object.prototype.hasOwnProperty.call(patch,"metadata")?mergeSubscriptionData(this.metadata,patch.metadata,"metadata"):this.metadata);
    const settings=Object.prototype.hasOwnProperty.call(patch,"settings")?mergeSubscriptionData(this.settings,patch.settings,"settings"):this.settings;
    const previous={name:this.name,slug:this.slug,metadata:this.metadata,settings:this.settings};
    this.name=nextName.trim();this.slug=nextSlug.trim();this.metadata=metadata;this.settings=settings;
    try{this.assertValid();}catch(error){this.name=previous.name;this.slug=previous.slug;this.metadata=previous.metadata;this.settings=previous.settings;throw error;}
    this.updateTimestamp();return this;
  }

  /** Combine common MajikSKU validation with subscription-owned domain checks. */
  override validateSelf():MajikSKUValidationResult {
    const live=this.metadata;
    let base:MajikSKUValidationResult;
    try{this.metadata=serializeSubscriptionData(live) as unknown as SubscriptionMetadata<TType,TAttributes>;base=super.validateSelf();}
    catch{base=new MajikSKUValidationResult([{code:"majik-subscription.metadata.invalid",field:"metadata",message:"Metadata contains an unsafe or unsupported data graph."}]);}
    finally{this.metadata=live;}
    return MajikSKUValidationResult.combine(base,validateSubscription(live,this.settings));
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

  /** Calculate a fresh quote from explicit quantities and selected add-ons. */
  getPriceQuote(input:SubscriptionPriceQuoteInput={},extensions?:SubscriptionPricingExtensionRegistry):SubscriptionPriceQuote {
    this.assertValid();if(!this.metadata.pricing)throw new RangeError("This plan does not have configured pricing.");return quoteSubscriptionPricing(this.metadata.pricing,input,extensions);
  }

  /** Derive monthly recurring revenue for one plan configuration. */
  getMRR(input:SubscriptionPriceQuoteInput={},extensions?:SubscriptionPricingExtensionRegistry):MajikMoney {
    const quote=this.getPriceQuote(input,extensions);return toMonthlyRecurringRevenue(quote.recurringTotal,quote.interval);
  }

  /** Derive annual recurring revenue as twelve times the monthly recurring equivalent. */
  getARR(input:SubscriptionPriceQuoteInput={},extensions?:SubscriptionPricingExtensionRegistry):MajikMoney {
    return this.getMRR(input,extensions).multiply(12);
  }

  /** Calculate a detailed resource cost estimate from explicit subscriber, usage and shared-pool assumptions. */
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

  /** Derive one monthly financial estimate from a stored forecast and explicit adjustments. */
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

  /** Serialize a validated plan using the versioned subscription JSON envelope. */
  override toJSON():MajikSubscriptionJSON<TType,TId,TAttributes> {
    this.assertValid();const base=this.toBaseJSON();
    const metadata=cloneSubscriptionData(this.metadata,"subscription JSON metadata") as unknown as MajikSKUDeepReadonly<SubscriptionMetadata<TType,TAttributes>>;
    const settings=cloneSubscriptionData(this.settings,"subscription JSON settings");
    return Object.freeze({...base,schemaVersion:MAJIK_SUBSCRIPTION_SCHEMA_VERSION,__type:this.__type,metadata,settings});
  }

  /** Parse a version 1 envelope and restore MajikMoney instances before validation. */
  static parseFromJSON<TType extends string=SubscriptionTypeValue,TId extends string=SubscriptionId,TAttributes extends SubscriptionAttributes=SubscriptionAttributes>(input:string|MajikSubscriptionJSON<TType,TId,TAttributes>):MajikSubscription<TType,TId,TAttributes> {
    if(typeof input==="string"&&input.length>MAJIK_SUBSCRIPTION_LIMITS.maxJSONLength)throw new RangeError("Subscription JSON exceeds the maximum supported length.");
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
