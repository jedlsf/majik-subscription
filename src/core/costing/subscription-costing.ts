import { MajikMoney } from "@thezelijah/majik-money";
import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";
import { MAJIK_SUBSCRIPTION_DATA_LIMITS } from "../utils/subscription-data.js";
import type {
  SubscriptionCostAllocationBasis,
  SubscriptionCostBehavior,
  SubscriptionCostCharge,
  SubscriptionCostEstimate,
  SubscriptionCostEstimateInput,
  SubscriptionCostEstimateLine,
  SubscriptionCosting,
  NormalizedSubscriptionCosting,
  NormalizedSubscriptionCostComponent,
  SubscriptionCostTierLine,
  SubscriptionCostTreatment,
  SubscriptionSharedCostPoolInput,
} from "../contracts/subscription-costing.js";
import { toMonthlyRecurringRevenue } from "../pricing/subscription-pricing.js";
import {
  cloneSubscriptionData,
  readSubscriptionOwnDataProperties,
} from "../utils/subscription-data.js";
import {
  failSubscriptionValidation as fail,
  assertSubscriptionRecord,
  assertSubscriptionString,
  assertSubscriptionQuantity,
  assertSubscriptionMoney,
  assertSubscriptionInterval
} from "../utils/subscription-validation.js";

type DataRecord = Record<string, unknown>;
type MutableTotals = {
  direct: MajikMoney;
  allocated: MajikMoney;
  costOfService: MajikMoney;
  operatingExpense: MajikMoney;
  fixed: MajikMoney;
  variable: MajikMoney;
  recurring: MajikMoney;
  oneTime: MajikMoney;
  recurringCostOfService: MajikMoney;
  recurringOperatingExpense: MajikMoney;
  recurringFixedCostOfService: MajikMoney;
  recurringVariableCostOfService: MajikMoney;
  oneTimeCostOfService: MajikMoney;
  oneTimeOperatingExpense: MajikMoney;
};
const MONTH = Object.freeze({ unit: "month", count: 1 } as const);
const ALLOCATION_BASES = [
  "fixed-share",
  "subscriber-share",
  "usage-share",
  "revenue-share",
] as const;

function record(
  value: unknown,
  path: string,
  allowed?: readonly string[],
): DataRecord {
  return assertSubscriptionRecord(value, path, allowed);
}
function string(value: unknown, path: string, max = 128): string {
  return assertSubscriptionString(value, path, max);
}
function quantity(value: unknown, path: string, allowZero = true): number {
  return assertSubscriptionQuantity(value, path, { allowZero });
}
function interval(
  value: unknown,
  path: string,
): { unit: "day" | "week" | "month" | "year"; count: number } {
  return assertSubscriptionInterval(value, path);
}
function money(value: unknown, currency: string, path: string): MajikMoney {
  return assertSubscriptionMoney(value, currency, path, "costing");
}
function normalizedBase(
  item: DataRecord,
  path: string,
  kind: string,
  legacy: boolean,
) {
  const category =
    item.category === undefined
      ? "custom"
      : string(item.category, path + ".category", 64);
  const treatment =
    item.treatment === undefined ? "cost-of-service" : item.treatment;
  if (treatment !== "cost-of-service" && treatment !== "operating-expense")
    fail(path + ".treatment", "must be cost-of-service or operating-expense.");
  const charge = item.charge === undefined ? "recurring" : item.charge;
  if (charge !== "recurring" && charge !== "one-time")
    fail(path + ".charge", "must be recurring or one-time.");
  const attribution =
    item.attribution === undefined ? "direct" : item.attribution;
  if (attribution !== "direct" && attribution !== "shared")
    fail(path + ".attribution", "must be direct or shared.");
  const defaultBehavior =
    kind === "fixed"
      ? "fixed"
      : kind === "shared-pool"
        ? item.allocationBasis === "fixed-share"
          ? "fixed"
          : "variable"
        : "variable";
  const behavior =
    item.behavior === undefined ? defaultBehavior : item.behavior;
  if (behavior !== "fixed" && behavior !== "variable")
    fail(path + ".behavior", "must be fixed or variable.");
  if (kind === "fixed" && behavior !== "fixed")
    fail(path + ".behavior", "must be fixed for a fixed cost driver.");
  if (kind !== "fixed" && kind !== "shared-pool" && behavior !== "variable")
    fail(path + ".behavior", "must be variable for this cost driver.");
  let cadence: ReturnType<typeof interval> | undefined;
  if (charge === "recurring") {
    if (item.interval === undefined) {
      if (!legacy && kind !== "shared-pool")
        fail(path + ".interval", "is required for recurring resource costs.");
      cadence = { ...MONTH };
    } else cadence = interval(item.interval, path + ".interval");
  } else if (item.interval !== undefined)
    cadence = interval(item.interval, path + ".interval");
  return {
    category,
    treatment: treatment as SubscriptionCostTreatment,
    attribution: attribution as "direct" | "shared",
    charge: charge as SubscriptionCostCharge,
    behavior: behavior as SubscriptionCostBehavior,
    ...(cadence === undefined ? {} : { interval: cadence }),
  };
}
function component(
  value: unknown,
  index: number,
  currency: string,
): NormalizedSubscriptionCostComponent {
  const path = "costing.components[" + index + "]";
  const item = record(value, path);
  const id = string(item.id, path + ".id");
  const name = string(item.name, path + ".name", 200);
  const kind = item.kind;
  const isLegacy =
    item.category === undefined &&
    item.attribution === undefined &&
    (kind === "fixed" || kind === "per-subscriber" || kind === "per-unit");
  const baseKeys = [
    "id",
    "name",
    "category",
    "treatment",
    "attribution",
    "charge",
    "interval",
    "behavior",
  ];
  if (kind === "shared-pool") {
    record(item, path, [...baseKeys, "kind", "allocationBasis", "unit"]);
    if (item.attribution !== "shared")
      fail(path + ".attribution", "must be shared for a shared-pool cost.");
    if (
      !ALLOCATION_BASES.includes(
        item.allocationBasis as (typeof ALLOCATION_BASES)[number],
      )
    )
      fail(path + ".allocationBasis", "is unsupported.");
    const base = normalizedBase(item, path, "shared-pool", false);
    return {
      id,
      name,
      kind: "shared-pool",
      attribution: "shared",
      category: base.category,
      treatment: base.treatment,
      charge: base.charge,
      behavior: base.behavior,
      allocationBasis: item.allocationBasis as SubscriptionCostAllocationBasis,
      ...(item.unit === undefined
        ? {}
        : { unit: string(item.unit, path + ".unit", 64) }),
    };
  }
  if (item.attribution === "shared")
    fail(
      path + ".attribution",
      "must use kind shared-pool when attribution is shared.",
    );
  if (kind === "tiered") {
    record(item, path, [
      ...baseKeys,
      "kind",
      "mode",
      "unit",
      "quantityKey",
      "quantityScope",
      "quantity",
      "tiers",
    ]);
    if (item.mode !== "volume" && item.mode !== "graduated")
      fail(path + ".mode", "must be volume or graduated.");
    const unit = string(item.unit, path + ".unit", 64);
    const quantityKey = string(item.quantityKey, path + ".quantityKey");
    const quantityScope = item.quantityScope;
    if (quantityScope !== "plan" && quantityScope !== "per-subscriber")
      fail(path + ".quantityScope", "must be plan or per-subscriber.");
    const factor =
      item.quantity === undefined
        ? 1
        : quantity(item.quantity, path + ".quantity");
    const tierValues = item.tiers;
    if (
      !Array.isArray(tierValues) ||
      tierValues.length === 0 ||
      tierValues.length > MAJIK_SUBSCRIPTION_LIMITS.tiersPerComponent
    )
      fail(path + ".tiers", "must be a non-empty bounded array.");
    let previous = 0;
    const tiers = tierValues.map((entry, tierIndex) => {
      const tierPath = path + ".tiers[" + tierIndex + "]";
      const tier = record(entry, tierPath, ["upToQuantity", "unitCost"]);
      const upper =
        tier.upToQuantity === null
          ? null
          : quantity(tier.upToQuantity, tierPath + ".upToQuantity", false);
      if (upper !== null && (!Number.isSafeInteger(upper) || upper <= previous))
        fail(
          tierPath + ".upToQuantity",
          "must be a strictly increasing safe integer.",
        );
      if (upper === null && tierIndex !== tierValues.length - 1)
        fail(tierPath, "only the final tier may be unbounded.");
      if (upper !== null) previous = upper;
      return {
        upToQuantity: upper,
        unitCost: money(tier.unitCost, currency, tierPath + ".unitCost"),
      };
    });
    if (tiers[tiers.length - 1]?.upToQuantity !== null)
      fail(path + ".tiers", "must end with an unbounded tier.");
    const base = normalizedBase(item, path, "tiered", false);
    return {
      id,
      name,
      kind: "tiered",
      ...base,
      attribution: "direct",
      mode: item.mode,
      unit,
      quantityKey,
      quantityScope,
      quantity: factor,
      tiers,
    };
  }
  if (
    kind !== "fixed" &&
    kind !== "per-subscriber" &&
    kind !== "per-unit" &&
    kind !== "measured-unit"
  ) {
    fail(
      path + ".kind",
      "must be fixed, per-subscriber, measured-unit, tiered or shared-pool.",
    );
  }
  const normalizedKind = kind === "per-unit" ? "measured-unit" : kind;
  const allowed =
    normalizedKind === "fixed" || normalizedKind === "per-subscriber"
      ? [...baseKeys, "kind", "unitCost", "quantity"]
      : [
          ...baseKeys,
          "kind",
          "unitCost",
          "unit",
          "quantity",
          "quantityKey",
          "quantityScope",
        ];
  record(item, path, allowed);
  const unitCost = money(item.unitCost, currency, path + ".unitCost");
  const factor =
    item.quantity === undefined
      ? 1
      : quantity(item.quantity, path + ".quantity");
  const base = normalizedBase(item, path, normalizedKind, isLegacy);
  if (normalizedKind === "fixed")
    return {
      id,
      name,
      kind: "fixed",
      ...base,
      attribution: "direct",
      unitCost,
      quantity: factor,
    };
  if (normalizedKind === "per-subscriber")
    return {
      id,
      name,
      kind: "per-subscriber",
      ...base,
      attribution: "direct",
      unitCost,
      quantity: factor,
    };
  const unit =
    item.unit === undefined && kind === "per-unit"
      ? "unit"
      : string(item.unit, path + ".unit", 64);
  const quantityKey =
    kind === "per-unit" ? id : string(item.quantityKey, path + ".quantityKey");
  const quantityScope = kind === "per-unit" ? "plan" : item.quantityScope;
  if (quantityScope !== "plan" && quantityScope !== "per-subscriber")
    fail(path + ".quantityScope", "must be plan or per-subscriber.");
  const canonicalBase = normalizedBase(item, path, "measured-unit", isLegacy);
  return {
    id,
    name,
    kind: "measured-unit",
    ...canonicalBase,
    attribution: "direct",
    unitCost,
    unit,
    quantityKey,
    quantityScope,
    quantity: factor,
  };
}

/** Validate and detach a resource-level cost model; legacy per-unit entries are upgraded in memory. */
export function normalizeSubscriptionCosting(
  value: unknown,
): NormalizedSubscriptionCosting {
  const input = record(cloneSubscriptionData(value, "costing"), "costing", [
    "currency",
    "components",
  ]);
  const currency = string(input.currency, "costing.currency", 3);
  MajikMoney.zero(currency);
  if (
    !Array.isArray(input.components) ||
    input.components.length > MAJIK_SUBSCRIPTION_LIMITS.costs
  ) {
    throw new RangeError(
      "costing.components must be a bounded array of at most " +
        MAJIK_SUBSCRIPTION_LIMITS.costs +
        " entries.",
    );
  }
  const ids = new Set<string>();
  const components = input.components.map((entry, index) => {
    const normalized = component(entry, index, currency);
    if (ids.has(normalized.id))
      throw new RangeError(
        "Duplicate cost component ID " + normalized.id + ".",
      );
    ids.add(normalized.id);
    return normalized;
  });
  return { currency, components };
}
function estimateInputSnapshot(
  value: SubscriptionCostEstimateInput,
): DataRecord {
  const source = readSubscriptionOwnDataProperties(
    value,
    "cost estimate input",
    ["subscribers", "newSubscribers", "quantities", "sharedPools"],
  );
  const prototype = Object.getPrototypeOf(source);
  if (prototype !== Object.prototype && prototype !== null)
    fail("cost estimate input", "must be a plain object.");
  const snapshot: DataRecord = Object.create(null) as DataRecord;
  for (const key of Reflect.ownKeys(source)) {
    if (typeof key !== "string")
      fail("cost estimate input", "cannot contain symbol keys.");
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor))
      fail(
        "cost estimate input." + key,
        "must be an enumerable own data property.",
      );
    if (descriptor.value === undefined) continue;
    if (key === "sharedPools") {
      const pools = record(descriptor.value, "cost estimate input.sharedPools");
      let poolIds: PropertyKey[];
      try { poolIds = Reflect.ownKeys(pools); }
      catch { fail("cost estimate input.sharedPools", "contains unreadable properties."); }
      if (poolIds.length > MAJIK_SUBSCRIPTION_DATA_LIMITS.properties) {
        throw new RangeError("cost estimate input.sharedPools exceeds the object property limit.");
      }
      const safePools: DataRecord = Object.create(null) as DataRecord;
      for (const poolId of poolIds) {
        if (typeof poolId !== "string")
          fail(
            "cost estimate input.sharedPools",
            "cannot contain symbol keys.",
          );
        if (poolId.length === 0 || poolId.length > MAJIK_SUBSCRIPTION_LIMITS.idLength) {
          fail(
            "cost estimate input.sharedPools",
            "pool IDs must be non-empty and within " +
              MAJIK_SUBSCRIPTION_LIMITS.idLength + " characters.",
          );
        }
        const poolDescriptor = Object.getOwnPropertyDescriptor(pools, poolId);
        if (
          !poolDescriptor ||
          !poolDescriptor.enumerable ||
          !("value" in poolDescriptor)
        )
          fail(
            "cost estimate input.sharedPools." + poolId,
            "must be an enumerable own data property.",
          );
        const poolPath = "cost estimate input.sharedPools." + poolId;
        const pool = record(poolDescriptor.value, poolPath);
        let poolFields: PropertyKey[];
        try { poolFields = Reflect.ownKeys(pool); }
        catch { fail(poolPath, "contains unreadable properties."); }
        const allowedPoolFields = new Set(["amount", "interval", "numerator", "denominator"]);
        if (poolFields.length > allowedPoolFields.size) {
          fail(poolPath, "contains too many properties.");
        }
        const safePool: DataRecord = Object.create(null) as DataRecord;
        for (const field of poolFields) {
          if (typeof field !== "string" || !allowedPoolFields.has(field))
            fail(poolPath + "." + String(field), "is not a supported property.");
          const fieldDescriptor = Object.getOwnPropertyDescriptor(pool, field);
          if (
            !fieldDescriptor ||
            !fieldDescriptor.enumerable ||
            !("value" in fieldDescriptor)
          )
            fail(
              "cost estimate input.sharedPools." + poolId + "." + field,
              "must be an enumerable own data property.",
            );
          if (fieldDescriptor.value !== undefined)
            Object.defineProperty(safePool, field, {
              value: fieldDescriptor.value,
              enumerable: true,
            });
        }
        Object.defineProperty(safePools, poolId, {
          value: safePool,
          enumerable: true,
        });
      }
      Object.defineProperty(snapshot, key, {
        value: safePools,
        enumerable: true,
      });
    } else {
      Object.defineProperty(snapshot, key, {
        value: descriptor.value,
        enumerable: true,
      });
    }
  }
  return record(
    cloneSubscriptionData(snapshot, "cost estimate input"),
    "cost estimate input",
  );
}

function normalizeEstimateInput(
  value: SubscriptionCostEstimateInput,
  costing: NormalizedSubscriptionCosting,
) {
  const input = record(estimateInputSnapshot(value), "cost estimate input", [
    "subscribers",
    "newSubscribers",
    "quantities",
    "sharedPools",
  ]);
  const subscribers =
    input.subscribers === undefined
      ? 1
      : quantity(input.subscribers, "cost estimate input.subscribers");
  const newSubscribers =
    input.newSubscribers === undefined
      ? 0
      : quantity(input.newSubscribers, "cost estimate input.newSubscribers");
  const measuredKeys = new Set<string>();
  const sharedIds = new Set<string>();
  for (const item of costing.components) {
    if (item.kind === "measured-unit" || item.kind === "tiered")
      measuredKeys.add(item.quantityKey);
    if (item.kind === "shared-pool") sharedIds.add(item.id);
  }
  const quantities = record(
    input.quantities === undefined ? Object.create(null) : input.quantities,
    "cost estimate input.quantities",
  );
  const normalizedQuantities: Record<string, number> = Object.create(
    null,
  ) as Record<string, number>;
  for (const key of Object.keys(quantities)) {
    if (!measuredKeys.has(key))
      fail(
        "cost estimate input.quantities." + key,
        "does not match a configured measured cost quantity key.",
      );
    Object.defineProperty(normalizedQuantities, key, {
      value: quantity(quantities[key], "cost estimate input.quantities." + key),
      enumerable: true,
    });
  }
  for (const key of measuredKeys) {
    if (!Object.prototype.hasOwnProperty.call(normalizedQuantities, key)) {
      throw new TypeError(
        "cost estimate input.quantities." +
          key +
          " is required; measured costs never default to zero.",
      );
    }
  }
  const shared = record(
    input.sharedPools === undefined ? Object.create(null) : input.sharedPools,
    "cost estimate input.sharedPools",
  );
  for (const key of Object.keys(shared))
    if (!sharedIds.has(key))
      fail(
        "cost estimate input.sharedPools." + key,
        "does not identify a configured shared-pool component.",
      );
  const sharedPools: Record<
    string,
    {
      amount: MajikMoney;
      interval?: ReturnType<typeof interval>;
      numerator: number;
      denominator: number;
    }
  > = Object.create(null) as Record<
    string,
    {
      amount: MajikMoney;
      interval?: ReturnType<typeof interval>;
      numerator: number;
      denominator: number;
    }
  >;
  for (const componentId of sharedIds) {
    if (!Object.prototype.hasOwnProperty.call(shared, componentId))
      throw new TypeError(
        "cost estimate input.sharedPools." +
          componentId +
          " is required for the configured shared pool.",
      );
    const path = "cost estimate input.sharedPools." + componentId;
    const pool = record(shared[componentId], path, [
      "amount",
      "interval",
      "numerator",
      "denominator",
    ]);
    const amount = money(pool.amount, costing.currency, path + ".amount");
    const numerator = quantity(pool.numerator, path + ".numerator");
    const denominator = quantity(pool.denominator, path + ".denominator");
    if (numerator > denominator)
      fail(path + ".numerator", "must not exceed the allocation denominator.");
    const poolInterval =
      pool.interval === undefined
        ? undefined
        : interval(pool.interval, path + ".interval");
    const component = costing.components.find(
      (item) => item.id === componentId,
    )!;
    if (component.charge === "recurring" && poolInterval === undefined)
      fail(path + ".interval", "is required for a recurring shared pool.");
    sharedPools[componentId] = {
      amount,
      ...(poolInterval === undefined ? {} : { interval: poolInterval }),
      numerator,
      denominator,
    };
  }
  return {
    subscribers,
    newSubscribers,
    quantities: normalizedQuantities,
    sharedPools,
  };
}
function tierAmount(
  mode: "volume" | "graduated",
  tiers: readonly {
    readonly upToQuantity: number | null;
    readonly unitCost: MajikMoney;
  }[],
  totalQuantity: number,
): { amount: MajikMoney; breakdown: SubscriptionCostTierLine[] } {
  const currency = tiers[0]!.unitCost.currency.code;
  const zero = MajikMoney.zero(currency);
  if (totalQuantity === 0) return { amount: zero, breakdown: [] };
  if (mode === "volume") {
    const selected = tiers.find(
      (item) =>
        item.upToQuantity === null || totalQuantity <= item.upToQuantity,
    )!;
    return {
      amount: selected.unitCost.multiply(totalQuantity),
      breakdown: [
        {
          fromQuantity: 0,
          toQuantity: selected.upToQuantity,
          quantity: totalQuantity,
          unitCost: selected.unitCost,
          amount: selected.unitCost.multiply(totalQuantity),
        },
      ],
    };
  }
  let lower = 0;
  let amount = zero;
  const breakdown: SubscriptionCostTierLine[] = [];
  for (const tier of tiers) {
    const upper = tier.upToQuantity ?? totalQuantity;
    const units = Math.max(0, Math.min(totalQuantity, upper) - lower);
    if (units > 0) {
      const lineAmount = tier.unitCost.multiply(units);
      amount = amount.add(lineAmount);
      breakdown.push({
        fromQuantity: lower,
        toQuantity: tier.upToQuantity,
        quantity: units,
        unitCost: tier.unitCost,
        amount: lineAmount,
      });
    }
    if (upper >= totalQuantity) break;
    lower = upper;
  }
  return { amount, breakdown };
}
function zeroTotals(currency: string): MutableTotals {
  const zero = () => MajikMoney.zero(currency);
  return {
    direct: zero(),
    allocated: zero(),
    costOfService: zero(),
    operatingExpense: zero(),
    fixed: zero(),
    variable: zero(),
    recurring: zero(),
    oneTime: zero(),
    recurringCostOfService: zero(),
    recurringOperatingExpense: zero(),
    recurringFixedCostOfService: zero(),
    recurringVariableCostOfService: zero(),
    oneTimeCostOfService: zero(),
    oneTimeOperatingExpense: zero(),
  };
}
function addLine(
  totals: MutableTotals,
  line: SubscriptionCostEstimateLine,
  amount: MajikMoney,
  recurringAmount: MajikMoney,
) {
  if (line.attribution === "direct") totals.direct = totals.direct.add(amount);
  else totals.allocated = totals.allocated.add(amount);
  if (line.treatment === "cost-of-service")
    totals.costOfService = totals.costOfService.add(amount);
  else totals.operatingExpense = totals.operatingExpense.add(amount);
  if (line.behavior === "fixed") totals.fixed = totals.fixed.add(amount);
  else totals.variable = totals.variable.add(amount);
  if (line.charge === "recurring") {
    totals.recurring = totals.recurring.add(recurringAmount);
    if (line.treatment === "cost-of-service") {
      totals.recurringCostOfService =
        totals.recurringCostOfService.add(recurringAmount);
      if (line.behavior === "fixed")
        totals.recurringFixedCostOfService =
          totals.recurringFixedCostOfService.add(recurringAmount);
      else
        totals.recurringVariableCostOfService =
          totals.recurringVariableCostOfService.add(recurringAmount);
    } else
      totals.recurringOperatingExpense =
        totals.recurringOperatingExpense.add(recurringAmount);
  } else {
    totals.oneTime = totals.oneTime.add(amount);
    if (line.treatment === "cost-of-service")
      totals.oneTimeCostOfService = totals.oneTimeCostOfService.add(amount);
    else
      totals.oneTimeOperatingExpense =
        totals.oneTimeOperatingExpense.add(amount);
  }
}

/** Estimate direct and allocated resource costs from explicit subscriber, quantity and pool assumptions. */
export function estimateSubscriptionCosting(
  value: SubscriptionCosting,
  input: SubscriptionCostEstimateInput = {},
): SubscriptionCostEstimate {
  const plan = normalizeSubscriptionCosting(value);
  const assumptions = normalizeEstimateInput(input, plan);
  const totals = zeroTotals(plan.currency);
  const unallocated: string[] = [];
  const lines: SubscriptionCostEstimateLine[] = plan.components.map((item) => {
    const activeCount =
      item.charge === "one-time"
        ? assumptions.newSubscribers
        : assumptions.subscribers;
    if (item.kind === "shared-pool") {
      const pool = assumptions.sharedPools[item.id]!;
      const share =
        pool.denominator === 0 ? null : pool.numerator / pool.denominator;
      if (share === null) {
        unallocated.push(item.id);
        return {
          id: item.id,
          name: item.name,
          category: item.category ?? "custom",
          treatment: item.treatment ?? "cost-of-service",
          attribution: "shared",
          kind: "shared-pool",
          charge: item.charge ?? "recurring",
          behavior: item.behavior ?? "variable",
          quantity: null,
          ...(item.unit === undefined ? {} : { unit: item.unit }),
          allocation: {
            basis: item.allocationBasis,
            numerator: pool.numerator,
            denominator: pool.denominator,
            share: null,
            poolAmount: pool.amount,
            ...(pool.interval === undefined
              ? {}
              : { poolInterval: pool.interval }),
          },
          amount: null,
          monthlyAmount: null,
        };
      }
      const amount = pool.amount.multiply(share);
      const monthlyAmount =
        item.charge === "one-time"
          ? MajikMoney.zero(plan.currency)
          : toMonthlyRecurringRevenue(amount, pool.interval!);
      const line: SubscriptionCostEstimateLine = {
        id: item.id,
        name: item.name,
        category: item.category ?? "custom",
        treatment: item.treatment ?? "cost-of-service",
        attribution: "shared",
        kind: "shared-pool",
        charge: item.charge ?? "recurring",
        behavior: item.behavior ?? "variable",
        quantity: share,
        ...(item.unit === undefined ? {} : { unit: item.unit }),
        allocation: {
          basis: item.allocationBasis,
          numerator: pool.numerator,
          denominator: pool.denominator,
          share,
          poolAmount: pool.amount,
          ...(pool.interval === undefined
            ? {}
            : { poolInterval: pool.interval }),
        },
        amount,
        monthlyAmount,
      };
      addLine(
        totals,
        line,
        item.charge === "one-time" ? amount : monthlyAmount,
        monthlyAmount,
      );
      return line;
    }
    let multiplier = 1;
    let quantityValue = 1;
    let unit: string | undefined;
    let quantityKey: string | undefined;
    let quantityScope: "plan" | "per-subscriber" | undefined;
    let unitCost: MajikMoney | undefined;
    let tierBreakdown: SubscriptionCostTierLine[] | undefined;
    let rawAmount: MajikMoney;
    if (item.kind === "fixed") {
      multiplier = item.quantity ?? 1;
      quantityValue = multiplier;
      unitCost = item.unitCost;
      rawAmount = item.unitCost.multiply(multiplier);
    } else if (item.kind === "per-subscriber") {
      multiplier = activeCount * (item.quantity ?? 1);
      quantity(
        multiplier,
        "cost estimate " + item.id + " calculated subscriber quantity",
      );
      quantityValue = multiplier;
      unitCost = item.unitCost;
      rawAmount = item.unitCost.multiply(multiplier);
    } else {
      quantityKey = item.quantityKey;
      quantityScope = item.quantityScope;
      unit = item.unit;
      const measured = assumptions.quantities[item.quantityKey];
      multiplier =
        measured *
        (item.quantity ?? 1) *
        (item.quantityScope === "per-subscriber" ? activeCount : 1);
      quantity(
        multiplier,
        "cost estimate " + item.id + " calculated measured quantity",
      );
      quantityValue = multiplier;
      if (item.kind === "measured-unit") {
        unitCost = item.unitCost;
        rawAmount = item.unitCost.multiply(multiplier);
      } else {
        const calculated = tierAmount(item.mode, item.tiers, multiplier);
        rawAmount = calculated.amount;
        tierBreakdown = calculated.breakdown;
      }
    }
    const amount = rawAmount;
    const monthlyAmount =
      item.charge === "one-time"
        ? MajikMoney.zero(plan.currency)
        : toMonthlyRecurringRevenue(amount, item.interval ?? MONTH);
    const line: SubscriptionCostEstimateLine = {
      id: item.id,
      name: item.name,
      category: item.category ?? "custom",
      treatment: item.treatment ?? "cost-of-service",
      attribution: "direct",
      kind: item.kind,
      charge: item.charge ?? "recurring",
      behavior: item.behavior ?? (item.kind === "fixed" ? "fixed" : "variable"),
      quantity: quantityValue,
      ...(quantityKey === undefined ? {} : { quantityKey }),
      ...(quantityScope === undefined ? {} : { quantityScope }),
      ...(unit === undefined ? {} : { unit }),
      ...(item.interval === undefined ? {} : { interval: item.interval }),
      ...(unitCost === undefined ? {} : { unitCost }),
      ...(tierBreakdown === undefined ? {} : { tierBreakdown }),
      amount,
      monthlyAmount,
    };
    addLine(
      totals,
      line,
      item.charge === "one-time" ? amount : monthlyAmount,
      monthlyAmount,
    );
    return line;
  });
  const total = totals.recurring.add(totals.oneTime);
  return {
    currency: plan.currency,
    lines,
    complete: unallocated.length === 0,
    unallocatedSharedLineIds: unallocated,
    directTotal: totals.direct,
    allocatedTotal: totals.allocated,
    costOfServiceTotal: totals.costOfService,
    operatingExpenseTotal: totals.operatingExpense,
    fixedTotal: totals.fixed,
    variableTotal: totals.variable,
    recurringTotal: totals.recurring,
    oneTimeTotal: totals.oneTime,
    recurringCostOfServiceTotal: totals.recurringCostOfService,
    recurringOperatingExpenseTotal: totals.recurringOperatingExpense,
    recurringFixedCostOfServiceTotal: totals.recurringFixedCostOfService,
    recurringVariableCostOfServiceTotal: totals.recurringVariableCostOfService,
    oneTimeCostOfServiceTotal: totals.oneTimeCostOfService,
    oneTimeOperatingExpenseTotal: totals.oneTimeOperatingExpense,
    total,
  };
}

/** Calculate gross margin as a decimal fraction, or null when recurring revenue is zero. */
export function calculateSubscriptionGrossMargin(
  revenue: MajikMoney,
  cost: MajikMoney,
): number | null {
  if (!(revenue instanceof MajikMoney) || !(cost instanceof MajikMoney))
    throw new TypeError("Revenue and cost must be MajikMoney values.");
  if (revenue.currency.code !== cost.currency.code)
    throw new TypeError("Revenue and cost currencies must match.");
  return revenue.toMinorBigInt() === 0n
    ? null
    : revenue.subtract(cost).ratio(revenue);
}

/** Divide recurring cost of service by active subscribers; null marks zero or incomplete bases. */
export function calculateSubscriptionCostPerSubscriber(
  estimate: SubscriptionCostEstimate,
  subscribers: number,
): MajikMoney | null {
  if (
    !Number.isFinite(subscribers) ||
    subscribers < 0 ||
    subscribers > MAJIK_SUBSCRIPTION_LIMITS.maxQuantity
  ) {
    throw new TypeError("subscribers must be finite and non-negative.");
  }
  const snapshot = record(
    cloneSubscriptionData(estimate, "cost estimate"),
    "cost estimate",
    [
      "currency", "lines", "complete", "unallocatedSharedLineIds",
      "directTotal", "allocatedTotal", "costOfServiceTotal", "operatingExpenseTotal",
      "fixedTotal", "variableTotal", "recurringTotal", "oneTimeTotal",
      "recurringCostOfServiceTotal", "recurringOperatingExpenseTotal",
      "recurringFixedCostOfServiceTotal", "recurringVariableCostOfServiceTotal",
      "oneTimeCostOfServiceTotal", "oneTimeOperatingExpenseTotal", "total"
    ],
  );
  const total = snapshot.recurringCostOfServiceTotal;
  if (!(total instanceof MajikMoney) || total.toMinorBigInt() < 0n) {
    throw new TypeError("cost estimate recurring cost of service must be a non-negative MajikMoney value.");
  }
  if (typeof snapshot.currency !== "string" || snapshot.currency !== total.currency.code) {
    throw new TypeError("cost estimate currency must match its recurring cost total.");
  }
  if (typeof snapshot.complete !== "boolean") {
    throw new TypeError("cost estimate complete must be boolean.");
  }
  if (!snapshot.complete || subscribers === 0) return null;
  return total.multiply(1 / subscribers);
}
