import { MajikMoney } from "@thezelijah/majik-money";
import { MAJIK_SUBSCRIPTION_LIMITS } from "../constants/subscription.js";
import type {
  SubscriptionAddOn,
  SubscriptionBillingInterval,
  SubscriptionPriceAdjustment,
  SubscriptionPriceComponent,
  SubscriptionPriceQuote,
  SubscriptionPriceQuoteInput,
  SubscriptionPriceQuoteLine,
  SubscriptionPricing,
  SubscriptionPricingExtension,
  SubscriptionPricingExtensionRegistry,
  SubscriptionPriceTier,
} from "../contracts/subscription-pricing.js";
import type { SubscriptionAttributeValue } from "../types/subscription-attributes.js";
import { cloneSubscriptionData } from "../utils/subscription-data.js";
import {
  failSubscriptionValidation as fail,
  assertSubscriptionRecord,
  assertSubscriptionKeys,
  assertSubscriptionString,
  assertSubscriptionQuantity,
  assertSubscriptionMoney,
  assertSubscriptionInterval,
} from "../utils/subscription-validation.js";
function object(
  value: unknown,
  field: string,
  allowedKeys?: readonly string[],
): Record<string, unknown> {
  return assertSubscriptionRecord(value, field, allowedKeys);
}
function string(value: unknown, field: string, max = 200): string {
  return assertSubscriptionString(value, field, max);
}
function quantity(value: unknown, field: string, zero = true): number {
  return assertSubscriptionQuantity(value, field, {
    allowZero: zero,
    minimum: zero ? 0 : 1,
  });
}
function money(value: unknown, currency: string, field: string): MajikMoney {
  return assertSubscriptionMoney(value, currency, field, "pricing");
}
function interval(value: unknown): SubscriptionBillingInterval {
  return assertSubscriptionInterval(value, "pricing.interval");
}
function assertJSON(value: unknown, path: string, depth = 0): void {
  if (depth > 16) fail(path, "exceeds extension configuration depth.");
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (Array.isArray(value)) {
    value.forEach((x, i) => assertJSON(x, path + "[" + i + "]", depth + 1));
    return;
  }
  if (value !== null && typeof value === "object") {
    Object.entries(value).forEach(([k, x]) =>
      assertJSON(x, path + "." + k, depth + 1),
    );
    return;
  }
  fail(path, "must contain JSON-compatible values.");
}
function component(
  value: unknown,
  path: string,
  currency: string,
): SubscriptionPriceComponent {
  const x = object(value, path);
  const kind = x.kind;
  const common = ["id", "name", "kind", "charge"];
  let allowed: readonly string[];
  switch (kind) {
    case "fixed":
      allowed = [...common, "amount"];
      break;
    case "unit":
      allowed = [...common, "unit", "unitPrice"];
      break;
    case "usage":
      allowed = [...common, "meterId", "unit", "unitPrice", "billingIncrement", "rounding"];
      break;
    case "tiered":
      allowed = [...common, "mode", "unit", "tiers"];
      break;
    case "extension":
      allowed = [...common, "extensionKey", "configuration"];
      break;
    default:
      fail(path + ".kind", "must be fixed, unit, usage, tiered or extension.");
  }
  assertSubscriptionKeys(x, allowed, path);
  const id = string(x.id, path + ".id", 128);
  const name = string(x.name, path + ".name");
  const charge = x.charge ?? "recurring";
  if (charge !== "recurring" && charge !== "one-time")
    fail(path + ".charge", "must be recurring or one-time.");
  switch (x.kind) {
    case "fixed":
      return {
        id,
        name,
        kind: "fixed",
        charge,
        amount: money(x.amount, currency, path + ".amount"),
      };
    case "unit":
      return {
        id,
        name,
        kind: "unit",
        charge,
        unit: string(x.unit, path + ".unit", 64),
        unitPrice: money(x.unitPrice, currency, path + ".unitPrice"),
      };
    case "usage": {
      const increment =
        x.billingIncrement === undefined
          ? undefined
          : quantity(x.billingIncrement, path + ".billingIncrement", false);
      if (
        x.rounding !== undefined &&
        !["ceil", "floor", "nearest"].includes(String(x.rounding))
      )
        fail(path + ".rounding", "is unsupported.");
      return {
        id,
        name,
        kind: "usage",
        charge,
        meterId: string(x.meterId, path + ".meterId", 128),
        unit: string(x.unit, path + ".unit", 64),
        unitPrice: money(x.unitPrice, currency, path + ".unitPrice"),
        ...(increment === undefined ? {} : { billingIncrement: increment }),
        ...(x.rounding === undefined
          ? {}
          : { rounding: x.rounding as "ceil" | "floor" | "nearest" }),
      };
    }
    case "tiered": {
      if (x.mode !== "volume" && x.mode !== "graduated")
        fail(path + ".mode", "must be volume or graduated.");
      const tierValues = x.tiers;
      if (
        !Array.isArray(tierValues) ||
        tierValues.length === 0 ||
        tierValues.length > MAJIK_SUBSCRIPTION_LIMITS.tiersPerComponent
      )
        fail(path + ".tiers", "must be a non-empty bounded array.");
      let previous = 0;
      const tiers: SubscriptionPriceTier[] = tierValues.map((raw, i) => {
        const t = object(raw, path + ".tiers[" + i + "]", ["upToQuantity", "unitPrice"]);
        const upTo =
          t.upToQuantity === null
            ? null
            : quantity(
                t.upToQuantity,
                path + ".tiers[" + i + "].upToQuantity",
                false,
              );
        if (upTo !== null && (!Number.isSafeInteger(upTo) || upTo <= previous))
          fail(
            path + ".tiers[" + i + "].upToQuantity",
            "must be strictly increasing.",
          );
        if (upTo === null && i !== tierValues.length - 1)
          fail(
            path + ".tiers[" + i + "]",
            "only the final tier may be unbounded.",
          );
        if (upTo !== null) previous = upTo;
        return {
          upToQuantity: upTo,
          unitPrice: money(
            t.unitPrice,
            currency,
            path + ".tiers[" + i + "].unitPrice",
          ),
        };
      });
      if (tiers[tiers.length - 1]?.upToQuantity !== null)
        fail(path + ".tiers", "must end with an unbounded tier.");
      return {
        id,
        name,
        kind: "tiered",
        charge,
        mode: x.mode,
        unit: string(x.unit, path + ".unit", 64),
        tiers,
      };
    }
    case "extension": {
      const configuration = cloneSubscriptionData(
        x.configuration,
        path + ".configuration",
      );
      assertJSON(configuration, path + ".configuration");
      return {
        id,
        name,
        kind: "extension",
        charge,
        extensionKey: string(x.extensionKey, path + ".extensionKey", 128),
        configuration: object(
          configuration,
          path + ".configuration",
        ) as Readonly<Record<string, SubscriptionAttributeValue>>,
      };
    }
    default:
      fail(path + ".kind", "must be fixed, unit, usage, tiered or extension.");
  }
}
function addon(
  value: unknown,
  index: number,
  currency: string,
): SubscriptionAddOn {
  const path = "pricing.addOns[" + index + "]";
  const x = object(value, path, ["id", "name", "description", "required", "defaultQuantity", "maximumQuantity", "components"]);
  if (
    !Array.isArray(x.components) ||
    !x.components.length ||
    x.components.length > MAJIK_SUBSCRIPTION_LIMITS.components
  )
    fail(
      path + ".components",
      "must contain a non-empty bounded component array.",
    );
  const required = x.required ?? false;
  if (typeof required !== "boolean")
    fail(path + ".required", "must be boolean.");
  const defaultQuantity =
    x.defaultQuantity === undefined
      ? undefined
      : quantity(x.defaultQuantity, path + ".defaultQuantity");
  const maximumQuantity =
    x.maximumQuantity === undefined
      ? undefined
      : quantity(x.maximumQuantity, path + ".maximumQuantity", false);
  if (
    (defaultQuantity !== undefined && !Number.isSafeInteger(defaultQuantity)) ||
    (maximumQuantity !== undefined && !Number.isSafeInteger(maximumQuantity))
  )
    fail(path, "default and maximum quantities must be integers.");
  if (
    defaultQuantity !== undefined &&
    maximumQuantity !== undefined &&
    defaultQuantity > maximumQuantity
  )
    fail(path, "default quantity exceeds maximum.");
  return {
    id: string(x.id, path + ".id", 128),
    name: string(x.name, path + ".name"),
    ...(x.description === undefined
      ? {}
      : { description: string(x.description, path + ".description") }),
    required,
    ...(defaultQuantity === undefined ? {} : { defaultQuantity }),
    ...(maximumQuantity === undefined ? {} : { maximumQuantity }),
    components: x.components.map((v, i) =>
      component(v, path + ".components[" + i + "]", currency),
    ),
  };
}
function adjustment(
  value: unknown,
  index: number,
  currency: string,
): SubscriptionPriceAdjustment {
  const path = "pricing.adjustments[" + index + "]";
  const x = object(value, path);
  const allowedKeys = x.kind === "fixed"
    ? ["id", "name", "kind", "direction", "amount", "scope"]
    : x.kind === "percentage"
      ? ["id", "name", "kind", "direction", "rate", "scope"]
      : ["id", "name", "kind", "direction", "scope"];
  assertSubscriptionKeys(x, allowedKeys, path);
  if (x.direction !== "discount" && x.direction !== "surcharge")
    fail(path + ".direction", "must be discount or surcharge.");
  const scope = x.scope === undefined ? "all" : x.scope;
  if (scope !== "all" && scope !== "recurring" && scope !== "one-time")
    fail(path + ".scope", "must be all, recurring or one-time.");
  const common = {
    id: string(x.id, path + ".id", 128),
    name: string(x.name, path + ".name"),
    direction: x.direction as "discount" | "surcharge",
    scope: scope as "all" | "recurring" | "one-time",
  };
  if (x.kind === "fixed")
    return {
      ...common,
      kind: "fixed",
      amount: money(x.amount, currency, path + ".amount"),
    };
  if (x.kind === "percentage") {
    const rate = quantity(x.rate, path + ".rate");
    if (rate > 1) fail(path + ".rate", "must be <= 1.");
    return { ...common, kind: "percentage", rate };
  }
  fail(path + ".kind", "must be fixed or percentage.");
}
/** Validate and detach a pricing definition. */
export function normalizeSubscriptionPricing(
  value: unknown,
): SubscriptionPricing {
  const x = object(
    cloneSubscriptionData(value, "pricing"),
    "pricing",
    ["currency", "interval", "components", "addOns", "adjustments"]
  );
  const currency = string(x.currency, "pricing.currency", 3);
  MajikMoney.zero(currency);
  const cadence = interval(x.interval);
  if (
    !Array.isArray(x.components) ||
    x.components.length > MAJIK_SUBSCRIPTION_LIMITS.components
  )
    fail("pricing.components", "must be a bounded array.");
  const components = x.components.map((v, i) =>
    component(v, "pricing.components[" + i + "]", currency),
  );
  const addOns =
    x.addOns === undefined
      ? undefined
      : (() => {
          if (
            !Array.isArray(x.addOns) ||
            x.addOns.length > MAJIK_SUBSCRIPTION_LIMITS.addOns
          )
            fail("pricing.addOns", "must be a bounded array.");
          return x.addOns.map((v, i) => addon(v, i, currency));
        })();
  const adjustments =
    x.adjustments === undefined
      ? undefined
      : (() => {
          if (
            !Array.isArray(x.adjustments) ||
            x.adjustments.length > MAJIK_SUBSCRIPTION_LIMITS.adjustments
          )
            fail("pricing.adjustments", "must be a bounded array.");
          return x.adjustments.map((v, i) => adjustment(v, i, currency));
        })();
  const ids = new Set<string>();
  const register = (id: string) => {
    if (ids.has(id))
      throw new RangeError("Duplicate pricing identifier " + id + ".");
    ids.add(id);
  };
  components.forEach((v) => register(v.id));
  addOns?.forEach((a) => {
    register(a.id);
    a.components.forEach((v) => register(v.id));
  });
  adjustments?.forEach((v) => register(v.id));
  const totalComponents =
    components.length +
    (addOns ?? []).reduce((total, entry) => total + entry.components.length, 0);
  if (totalComponents > MAJIK_SUBSCRIPTION_LIMITS.components)
    fail(
      "pricing",
      "exceeds the total component limit across base pricing and add-ons.",
    );
  return {
    currency,
    interval: cadence,
    components,
    ...(addOns === undefined ? {} : { addOns }),
    ...(adjustments === undefined ? {} : { adjustments }),
  };
}
function findExtension(
  registry: SubscriptionPricingExtensionRegistry | undefined,
  key: string,
): SubscriptionPricingExtension | undefined {
  if (registry === undefined) return undefined;
  if (registry instanceof Map) {
    const callback = Map.prototype.get.call(registry, key) as unknown;
    if (callback === undefined) return undefined;
    if (typeof callback !== "function")
      fail("pricing extension " + key, "must be a function.");
    return callback as SubscriptionPricingExtension;
  }
  if (registry === null || typeof registry !== "object")
    fail("pricing extension registry", "must be a Map or a plain object.");
  const prototype = Object.getPrototypeOf(registry);
  if (prototype !== Object.prototype && prototype !== null)
    fail("pricing extension registry", "must be a Map or a plain object.");
  const descriptor = Object.getOwnPropertyDescriptor(registry, key);
  if (!descriptor) return undefined;
  if (!("value" in descriptor))
    fail("pricing extension " + key, "must be an own data property.");
  if (typeof descriptor.value !== "function")
    fail("pricing extension " + key, "must be a function.");
  return descriptor.value as SubscriptionPricingExtension;
}
function freezeJSON<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const child of value) freezeJSON(child);
    return Object.freeze(value) as T;
  }
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value as Record<string, unknown>))
      freezeJSON(child);
    return Object.freeze(value) as T;
  }
  return value;
}
interface NormalizedQuoteInput {
  quantities: Readonly<Record<string, number>>;
  addOns: readonly {
    id: string;
    quantity: number;
    quantities?: Readonly<Record<string, number>>;
  }[];
  taxes: readonly { id: string; name: string; amount: MajikMoney }[];
}
function normalizeQuantityRecord(
  value: unknown,
  path: string,
  allowedIds: ReadonlySet<string>,
): Readonly<Record<string, number>> {
  const input = object(value, path);
  const keys = Reflect.ownKeys(input);
  if (keys.length > MAJIK_SUBSCRIPTION_LIMITS.components)
    fail(path, "exceeds the quantity-key limit.");
  const result: Record<string, number> = Object.create(null) as Record<
    string,
    number
  >;
  for (const key of keys) {
    if (typeof key !== "string") fail(path, "cannot contain symbol keys.");
    if (!allowedIds.has(key))
      fail(path + "." + key, "does not match a pricing component ID.");
    Object.defineProperty(result, key, {
      value: quantity(input[key], path + "." + key),
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }
  return Object.freeze(result);
}
function copyQuoteObject(
  value: unknown,
  path: string,
  allowedKeys: ReadonlySet<string>,
  optionalKeys: ReadonlySet<string> = new Set(),
): Record<string, unknown> {
  const source = object(value, path);
  const prototype = Object.getPrototypeOf(source);
  if (prototype !== Object.prototype && prototype !== null)
    fail(path, "must be a plain object.");
  const result: Record<string, unknown> = Object.create(null) as Record<
    string,
    unknown
  >;
  for (const key of Reflect.ownKeys(source)) {
    if (typeof key !== "string") fail(path, "cannot contain symbol keys.");
    if (!allowedKeys.has(key))
      fail(path + "." + key, "is not a supported property.");
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (!descriptor || !("value" in descriptor))
      fail(path + "." + key, "must be an own data property.");
    if (descriptor.value === undefined && optionalKeys.has(key)) continue;
    Object.defineProperty(result, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return result;
}
function normalizeQuoteInput(
  value: SubscriptionPriceQuoteInput,
  pricing: SubscriptionPricing,
): NormalizedQuoteInput {
  const allowedRoot = new Set(["quantities", "addOns", "taxes"]);
  const root = copyQuoteObject(value, "quote input", allowedRoot, allowedRoot);
  if (root.addOns !== undefined) {
    if (!Array.isArray(root.addOns))
      fail("quote input.addOns", "must be an array.");
    const source = root.addOns as unknown[];
    if (source.length > MAJIK_SUBSCRIPTION_LIMITS.addOns)
      fail("quote input.addOns", "exceeds the add-on selection limit.");
    if (Reflect.ownKeys(source).length !== source.length + 1)
      fail(
        "quote input.addOns",
        "must be a dense array without extra properties.",
      );
    const safeSelections: Record<string, unknown>[] = [];
    for (let index = 0; index < source.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(source, String(index));
      if (!descriptor || !("value" in descriptor))
        fail(
          "quote input.addOns[" + index + "]",
          "must be a dense array of data properties.",
        );
      safeSelections.push(
        copyQuoteObject(
          descriptor.value,
          "quote input.addOns[" + index + "]",
          new Set(["id", "quantity", "quantities"]),
          new Set(["quantities"]),
        ),
      );
    }
    root.addOns = safeSelections;
  }
  const input = object(
    cloneSubscriptionData(root, "quote input"),
    "quote input",
  );
  const componentIds = new Set<string>();
  const addOnComponentIds = new Map<string, Set<string>>();
  pricing.components.forEach((v) => componentIds.add(v.id));
  for (const extra of pricing.addOns ?? []) {
    const ids = new Set(extra.components.map((v) => v.id));
    addOnComponentIds.set(extra.id, ids);
    ids.forEach((id) => componentIds.add(id));
  }
  const quantities =
    input.quantities === undefined
      ? Object.freeze(Object.create(null) as Record<string, number>)
      : normalizeQuantityRecord(
          input.quantities,
          "quote input.quantities",
          componentIds,
        );
  const rawSelections = (input.addOns ?? []) as unknown[];
  const selections = rawSelections.map((raw, index) => {
    const path = "quote input.addOns[" + index + "]";
    const entry = object(raw, path);
    const id = string(entry.id, path + ".id", 128);
    const count = quantity(entry.quantity, path + ".quantity", false);
    if (!Number.isSafeInteger(count))
      fail(path + ".quantity", "must be a safe integer.");
    const ids = addOnComponentIds.get(id);
    if (!ids) fail(path + ".id", "does not identify a configured add-on.");
    const addonQuantities =
      entry.quantities === undefined
        ? undefined
        : normalizeQuantityRecord(entry.quantities, path + ".quantities", ids);
    return {
      id,
      quantity: count,
      ...(addonQuantities === undefined ? {} : { quantities: addonQuantities }),
    };
  });
  const seen = new Set<string>();
  for (const selection of selections) {
    if (seen.has(selection.id))
      fail("quote input.addOns", "cannot select an add-on more than once.");
    seen.add(selection.id);
    const definition = pricing.addOns?.find((v) => v.id === selection.id);
    if (
      definition?.maximumQuantity !== undefined &&
      selection.quantity > definition.maximumQuantity
    ) {
      fail(
        "quote input.addOns." + selection.id,
        "exceeds its maximum quantity.",
      );
    }
  }
  if (input.taxes !== undefined && !Array.isArray(input.taxes))
    fail("quote input.taxes", "must be an array.");
  const rawTaxes = (input.taxes ?? []) as unknown[];
  if (rawTaxes.length > MAJIK_SUBSCRIPTION_LIMITS.taxes)
    fail("quote input.taxes", "exceeds the tax-line limit.");
  const usedIds = new Set<string>(componentIds);
  pricing.addOns?.forEach((v) => usedIds.add(v.id));
  pricing.adjustments?.forEach((v) => usedIds.add(v.id));
  const taxes = rawTaxes.map((raw, index) => {
    const path = "quote input.taxes[" + index + "]";
    const tax = object(raw, path, ["id", "name", "amount"]);
    const id = string(tax.id, path + ".id", 128);
    const name = string(tax.name, path + ".name");
    if (usedIds.has(id))
      fail(path + ".id", "duplicates another quote line identifier.");
    usedIds.add(id);
    return {
      id,
      name,
      amount: money(tax.amount, pricing.currency, path + ".amount"),
    };
  });
  return { quantities, addOns: selections, taxes };
}
function quoteComponents(
  components: readonly SubscriptionPriceComponent[],
  quantities: Readonly<Record<string, number>>,
  multiplier: number,
  source: "component" | "add-on",
  currency: string,
  lines: SubscriptionPriceQuoteLine[],
  extensions?: SubscriptionPricingExtensionRegistry,
): { recurring: MajikMoney; oneTime: MajikMoney } {
  let recurring = MajikMoney.zero(currency);
  let oneTime = MajikMoney.zero(currency);
  for (const item of components) {
    let count = 1;
    let amount = MajikMoney.zero(currency);
    switch (item.kind) {
      case "fixed":
        count = multiplier;
        amount = item.amount.multiply(multiplier);
        break;
      case "unit":
        count =
          quantity(quantities[item.id] ?? 0, "quantities." + item.id) *
          multiplier;
        amount = item.unitPrice.multiply(count);
        break;
      case "usage": {
        const measured =
          quantity(quantities[item.id] ?? 0, "quantities." + item.id) *
          multiplier;
        const increment = item.billingIncrement ?? 1;
        const divided = measured / increment;
        const rounded =
          item.rounding === "floor"
            ? Math.floor(divided)
            : item.rounding === "nearest"
              ? Math.round(divided)
              : Math.ceil(divided);
        count = rounded * increment;
        amount = item.unitPrice.multiply(count);
        break;
      }
      case "tiered": {
        const measured =
          quantity(quantities[item.id] ?? 0, "quantities." + item.id) *
          multiplier;
        count = measured;
        if (measured > 0 && item.mode === "volume") {
          const tier = item.tiers.find(
            (v) => v.upToQuantity === null || measured <= v.upToQuantity,
          );
          if (tier) amount = tier.unitPrice.multiply(measured);
        } else if (measured > 0) {
          let lower = 0;
          for (const tier of item.tiers) {
            const upper = tier.upToQuantity ?? measured;
            const units = Math.max(0, Math.min(measured, upper) - lower);
            if (units > 0) amount = amount.add(tier.unitPrice.multiply(units));
            if (upper >= measured) break;
            lower = upper;
          }
        }
        break;
      }
      case "extension": {
        count = quantity(
          (quantities[item.id] ?? 1) * multiplier,
          "quantities." + item.id,
        );
        const calculate = findExtension(extensions, item.extensionKey);
        if (!calculate)
          throw new RangeError(
            "No pricing extension is registered for " + item.extensionKey + ".",
          );
        const configuration = freezeJSON(
          cloneSubscriptionData(
            item.configuration,
            "pricing extension configuration",
          ),
        );
        amount = money(
          calculate({
            componentId: item.id,
            quantity: count,
            currency,
            configuration,
          }),
          currency,
          "pricing extension " + item.extensionKey,
        );
        break;
      }
    }
    const charge = item.charge ?? "recurring";
    if (charge === "recurring") recurring = recurring.add(amount);
    else oneTime = oneTime.add(amount);
    lines.push({
      id: item.id,
      name: item.name,
      source,
      kind: item.kind,
      quantity: count,
      ...("unit" in item ? { unit: item.unit } : {}),
      amount,
      charge,
    });
  }
  return { recurring, oneTime };
}
/** Calculate a deterministic quote; executable custom pricing code is supplied separately. */
export function quoteSubscriptionPricing(
  value: SubscriptionPricing,
  input: SubscriptionPriceQuoteInput = {},
  extensions?: SubscriptionPricingExtensionRegistry,
): SubscriptionPriceQuote {
  const pricing = normalizeSubscriptionPricing(value);
  const normalizedInput = normalizeQuoteInput(input, pricing);
  const selections = new Map(
    normalizedInput.addOns.map((choice) => [choice.id, choice]),
  );
  const known = new Map((pricing.addOns ?? []).map((v) => [v.id, v]));
  for (const id of selections.keys())
    if (!known.has(id))
      throw new RangeError("Unknown subscription add-on " + id + ".");
  const lines: SubscriptionPriceQuoteLine[] = [];
  const base = quoteComponents(
    pricing.components,
    normalizedInput.quantities,
    1,
    "component",
    pricing.currency,
    lines,
    extensions,
  );
  let recurring = base.recurring;
  let oneTime = base.oneTime;
  for (const extra of pricing.addOns ?? []) {
    const selection = selections.get(extra.id);
    const count = selection?.quantity ?? extra.defaultQuantity ?? 0;
    if (extra.required && count === 0)
      throw new RangeError(
        "Required subscription add-on " + extra.id + " is not selected.",
      );
    if (extra.maximumQuantity !== undefined && count > extra.maximumQuantity)
      throw new RangeError(
        "Subscription add-on " + extra.id + " exceeds its quantity limit.",
      );
    if (count === 0) continue;
    const quantities: Record<string, number> = Object.assign(
      Object.create(null) as Record<string, number>,
      normalizedInput.quantities,
      selection?.quantities,
    );
    const result = quoteComponents(
      extra.components,
      quantities,
      count,
      "add-on",
      pricing.currency,
      lines,
      extensions,
    );
    recurring = recurring.add(result.recurring);
    oneTime = oneTime.add(result.oneTime);
  }
  const subtotal = recurring.add(oneTime);
  let recurringDiscounts = MajikMoney.zero(pricing.currency);
  let oneTimeDiscounts = MajikMoney.zero(pricing.currency);
  let recurringSurcharges = MajikMoney.zero(pricing.currency);
  let oneTimeSurcharges = MajikMoney.zero(pricing.currency);
  for (const adj of pricing.adjustments ?? []) {
    const scope = adj.scope ?? "all";
    const basis =
      scope === "recurring"
        ? recurring
        : scope === "one-time"
          ? oneTime
          : subtotal;
    const amount =
      adj.kind === "fixed" ? adj.amount! : basis.percentage(adj.rate!);
    let recurringAmount = MajikMoney.zero(pricing.currency);
    let oneTimeAmount = MajikMoney.zero(pricing.currency);
    if (scope === "recurring") recurringAmount = amount;
    else if (scope === "one-time") oneTimeAmount = amount;
    else if (subtotal.toMinorBigInt() === 0n) recurringAmount = amount;
    else {
      recurringAmount = amount.multiply(recurring.ratio(subtotal));
      oneTimeAmount = amount.subtract(recurringAmount);
    }
    if (adj.direction === "discount") {
      recurringDiscounts = recurringDiscounts.add(recurringAmount);
      oneTimeDiscounts = oneTimeDiscounts.add(oneTimeAmount);
    } else {
      recurringSurcharges = recurringSurcharges.add(recurringAmount);
      oneTimeSurcharges = oneTimeSurcharges.add(oneTimeAmount);
    }
    lines.push({
      id: adj.id,
      name: adj.name,
      source: "adjustment",
      kind: adj.kind,
      amount,
      charge: "adjustment",
      scope,
      recurringAmount,
      oneTimeAmount,
    });
  }
  if (
    recurringDiscounts.toMinorBigInt() > recurring.toMinorBigInt() ||
    oneTimeDiscounts.toMinorBigInt() > oneTime.toMinorBigInt()
  )
    throw new RangeError(
      "Subscription discounts cannot exceed their recurring or one-time quote subtotals.",
    );
  const discounts = recurringDiscounts.add(oneTimeDiscounts);
  const surcharges = recurringSurcharges.add(oneTimeSurcharges);
  const netRecurring = recurring
    .subtract(recurringDiscounts)
    .add(recurringSurcharges);
  const netOneTime = oneTime.subtract(oneTimeDiscounts).add(oneTimeSurcharges);
  let taxes = MajikMoney.zero(pricing.currency);
  for (const tax of normalizedInput.taxes) {
    taxes = taxes.add(tax.amount);
    lines.push({
      id: tax.id,
      name: tax.name,
      source: "tax",
      kind: "tax",
      amount: tax.amount,
      charge: "tax",
    });
  }
  return {
    currency: pricing.currency,
    interval: pricing.interval,
    lines,
    recurringTotal: recurring,
    oneTimeTotal: oneTime,
    discountTotal: discounts,
    surchargeTotal: surcharges,
    recurringDiscountTotal: recurringDiscounts,
    oneTimeDiscountTotal: oneTimeDiscounts,
    recurringSurchargeTotal: recurringSurcharges,
    oneTimeSurchargeTotal: oneTimeSurcharges,
    netRecurringTotal: netRecurring,
    netOneTimeTotal: netOneTime,
    taxTotal: taxes,
    total: netRecurring.add(netOneTime).add(taxes),
  };
}
/** Convert a recurring interval amount to a monthly equivalent using average-calendar conventions. */
export function toMonthlyRecurringRevenue(
  amount: MajikMoney,
  cadence: SubscriptionBillingInterval,
): MajikMoney {
  if (!(amount instanceof MajikMoney) || amount.toMinorBigInt() < 0n)
    throw new TypeError("MRR amount must be a non-negative MajikMoney value.");
  cadence = interval(cloneSubscriptionData(cadence, "MRR cadence"));
  const factor =
    cadence.unit === "month"
      ? 1 / cadence.count
      : cadence.unit === "year"
        ? 1 / (12 * cadence.count)
        : cadence.unit === "week"
          ? 52 / (12 * cadence.count)
          : 365 / (12 * cadence.count);
  return amount.multiply(factor);
}
