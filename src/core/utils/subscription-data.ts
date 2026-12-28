import { MajikMoney } from "@thezelijah/majik-money";
import {
  MAJIK_SKU_SECURITY_LIMITS,
  utf8ByteLength,
} from "@thezelijah/majik-sku";

/** Shared resource limits for cloning, parsing and serializing subscription-owned data. */
export const MAJIK_SUBSCRIPTION_DATA_LIMITS = Object.freeze({
  /** Maximum number of visited values in one data graph. */
  nodes: 50_000,
  /** Maximum nested object/array depth. */
  depth: 32,
  /** Maximum own properties accepted on any record. */
  properties: MAJIK_SKU_SECURITY_LIMITS.objectProperties,
  /** Maximum elements accepted in any array. */
  arrayEntries: MAJIK_SKU_SECURITY_LIMITS.objectProperties,
  /** Aggregate encoded JSON byte budget shared with MajikSKU. */
  aggregatePayloadBytes: MAJIK_SKU_SECURITY_LIMITS.aggregatePayloadBytes,
  /** Maximum character count for a serialized MajikMoney minor-unit amount. */
  moneyAmountCharacters: 256,
  /** Required ISO currency-code character count before Money parsing. */
  currencyCodeCharacters: 3,
  /** Maximum explicit migration functions accepted in one chain. */
  migrations: 32,
} as const);

type DataMode = "clone" | "serialize" | "deserialize";
type MoneyDTO = {
  readonly __type: "MajikMoney";
  readonly amount: string;
  readonly currency: string;
};

function fail(path: string, message: string): never {
  throw new TypeError(path + " " + message);
}

/**
 * Check whether a value is a plain object record with the standard or null prototype.
 *
 * @param value Unknown caller-supplied value.
 * @returns True only for a non-null, non-array plain record that can be inspected safely.
 */
export function isSubscriptionPlainRecord(
  value: unknown,
): value is Record<string, unknown> {
  try {
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  } catch {
    return false;
  }
}

function ownDescriptor(
  value: object,
  key: PropertyKey,
  path: string,
  requireEnumerable = true,
): PropertyDescriptor {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (
      descriptor === undefined ||
      (requireEnumerable && !descriptor.enumerable) ||
      !("value" in descriptor)
    ) {
      fail(path, "must be an enumerable own data property.");
    }
    return descriptor;
  } catch (error) {
    if (error instanceof TypeError) throw error;
    fail(path, "cannot be inspected safely.");
  }
}

function readMoneyDTO(value: unknown, path: string): MoneyDTO {
  if (!isSubscriptionPlainRecord(value))
    fail(path, "must be a MajikMoney DTO object.");
  let keys: PropertyKey[];
  try { keys = Reflect.ownKeys(value); }
  catch { fail(path, "contains unreadable properties."); }
  if (keys.length !== 3 || !["__type", "amount", "currency"].every((key) => keys.includes(key))) {
    fail(path, "Money value is malformed: expected exactly __type, amount and currency.");
  }
  const type = ownDescriptor(value, "__type", path + ".__type").value;
  const amount = ownDescriptor(value, "amount", path + ".amount").value;
  const currency = ownDescriptor(value, "currency", path + ".currency").value;
  if (
    type !== "MajikMoney" ||
    typeof amount !== "string" ||
    typeof currency !== "string"
  ) {
    fail(path, "Money value is malformed (invalid MajikMoney DTO).");
  }
  if (amount.length > MAJIK_SUBSCRIPTION_DATA_LIMITS.moneyAmountCharacters) {
    throw new RangeError(
      path + ".amount exceeds the maximum of " +
      MAJIK_SUBSCRIPTION_DATA_LIMITS.moneyAmountCharacters +
      " characters for a MajikMoney DTO.",
    );
  }
  if (currency.length !== MAJIK_SUBSCRIPTION_DATA_LIMITS.currencyCodeCharacters) {
    fail(path + ".currency", "must be a three-character ISO currency code.");
  }
  let restored: MajikMoney;
  try {
    restored = MajikMoney.parseFromJSON({
      __type: "MajikMoney",
      amount,
      currency,
    });
  } catch (error) {
    if (error instanceof Error && /unsupported currency/i.test(error.message)) {
      fail(path, "contains a MajikMoney DTO with an unsupported currency.");
    }
    fail(path, "contains an invalid or unsupported MajikMoney value.");
  }
  const canonical = restored.toJSON();
  if (
    canonical.amount !== amount ||
    canonical.currency !== currency ||
    canonical.__type !== type
  ) {
    fail(path, "is not in canonical form as a MajikMoney DTO.");
  }
  return Object.assign(
    Object.create(null) as Record<string, unknown>,
    { __type: "MajikMoney", amount, currency },
  ) as MoneyDTO;
}

function moneyDTO(value: MajikMoney, path: string): MoneyDTO {
  let dto: unknown;
  try {
    dto = MajikMoney.prototype.toJSON.call(value);
  } catch {
    fail(path, "could not be serialized as MajikMoney.");
  }
  return readMoneyDTO(dto, path);
}

function transformSubscriptionData<T>(value: T, mode: DataMode, field: string): T {
  const ancestors = new WeakSet<object>();
  let nodes = 0;
  let aggregateBytes = 0;

  const addBytes = (count: number, path: string): void => {
    aggregateBytes += count;
    if (aggregateBytes > MAJIK_SUBSCRIPTION_DATA_LIMITS.aggregatePayloadBytes) {
      throw new RangeError(
        path + " exceeds the maximum aggregate data size of " +
        MAJIK_SUBSCRIPTION_DATA_LIMITS.aggregatePayloadBytes + " UTF-8 JSON bytes."
      );
    }
  };

  const addStringToken = (input: string, path: string): void => {
    const token = JSON.stringify(input);
    if (typeof token !== "string") fail(path, "could not be encoded as JSON.");
    addBytes(utf8ByteLength(token), path);
  };

  const addMoneyToken = (dto: MoneyDTO, path: string): void => {
    const type = JSON.stringify(dto.__type);
    const amount = JSON.stringify(dto.amount);
    const currency = JSON.stringify(dto.currency);
    addBytes(
      utf8ByteLength('{"__type":' + type + ',"amount":' + amount + ',"currency":' + currency + '}'),
      path
    );
  };

  const visit = (input: unknown, path: string, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAJIK_SUBSCRIPTION_DATA_LIMITS.nodes || depth > MAJIK_SUBSCRIPTION_DATA_LIMITS.depth) {
      throw new RangeError(path + " exceeds the subscription data graph limit.");
    }
    if (input === null) {
      addBytes(4, path);
      return null;
    }
    if (typeof input === "string") {
      addStringToken(input, path);
      return input;
    }
    if (typeof input === "boolean") {
      addBytes(input ? 4 : 5, path);
      return input;
    }
    if (typeof input === "number") {
      if (!Number.isFinite(input)) fail(path, "must contain only finite numbers.");
      const token = JSON.stringify(input);
      if (typeof token !== "string") fail(path, "could not be encoded as JSON.");
      addBytes(utf8ByteLength(token), path);
      return input;
    }
    if (input === undefined || typeof input !== "object") {
      fail(path, "contains an unsupported value.");
    }

    let isMoney = false;
    try { isMoney = input instanceof MajikMoney; }
    catch { fail(path, "cannot be inspected safely."); }
    if (isMoney) {
      const dto = moneyDTO(input as MajikMoney, path);
      addMoneyToken(dto, path);
      return mode === "serialize" ? dto : input;
    }

    if (mode === "deserialize" && isSubscriptionPlainRecord(input)) {
      let marker: PropertyDescriptor | undefined;
      try { marker = Object.getOwnPropertyDescriptor(input, "__type"); }
      catch { fail(path + ".__type", "cannot be inspected safely."); }
      if (marker !== undefined && "value" in marker && marker.value === "MajikMoney") {
        const dto = readMoneyDTO(input, path);
        addMoneyToken(dto, path);
        return MajikMoney.parseFromJSON({
          __type: dto.__type,
          amount: dto.amount,
          currency: dto.currency,
        });
      }
    }

    if (ancestors.has(input)) fail(path, "must not contain circular references.");
    ancestors.add(input);
    try {
      let isArray = false;
      try { isArray = Array.isArray(input); }
      catch { fail(path, "cannot be inspected safely."); }

      if (isArray) {
        const array = input as unknown[];
        const lengthDescriptor = ownDescriptor(array, "length", path + ".length", false);
        const length: unknown = lengthDescriptor.value;
        if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0 ||
          length > MAJIK_SUBSCRIPTION_DATA_LIMITS.arrayEntries) {
          throw new RangeError(path + " exceeds the supported array length.");
        }
        let keys: PropertyKey[];
        try { keys = Reflect.ownKeys(array); }
        catch { fail(path, "contains unreadable properties."); }

        const hasSafeToJSON = keys.includes("toJSON");
        if (hasSafeToJSON) {
          const descriptor = ownDescriptor(array, "toJSON", path + ".toJSON", false);
          if (descriptor.enumerable || descriptor.value !== undefined) {
            fail(path + ".toJSON", "is not a supported array property.");
          }
        }
        if (keys.length !== length + 1 + (hasSafeToJSON ? 1 : 0)) {
          fail(path, "must be a dense array without additional properties.");
        }

        addBytes(2, path);
        const output: unknown[] = [];
        Object.defineProperty(output, "toJSON", {
          value: undefined,
          enumerable: false,
          configurable: false,
          writable: false
        });
        for (let index = 0; index < length; index += 1) {
          if (index > 0) addBytes(1, path);
          const descriptor = ownDescriptor(array, String(index), path + "[" + index + "]");
          output[index] = visit(descriptor.value, path + "[" + index + "]", depth + 1);
        }
        for (const key of keys) {
          if (key === "length" || key === "toJSON") continue;
          if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length) {
            fail(path, "contains an unsupported array property.");
          }
        }
        return output;
      }

      if (!isSubscriptionPlainRecord(input)) {
        fail(path, "must contain only plain objects, arrays, primitives or MajikMoney values.");
      }
      let keys: PropertyKey[];
      try { keys = Reflect.ownKeys(input); }
      catch { fail(path, "contains unreadable properties."); }
      if (keys.length > MAJIK_SUBSCRIPTION_DATA_LIMITS.properties) {
        throw new RangeError(path + " exceeds the object property limit.");
      }

      addBytes(2, path);
      const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
      let included = 0;
      for (const key of keys) {
        if (typeof key !== "string") fail(path, "cannot contain symbol properties.");
        const descriptor = ownDescriptor(input, key, path + "." + key);
        if (included > 0) addBytes(1, path);
        addStringToken(key, path + " property name");
        addBytes(1, path + "." + key);
        Object.defineProperty(output, key, {
          value: visit(descriptor.value, path + "." + key, depth + 1),
          enumerable: true,
          configurable: true,
          writable: true
        });
        included += 1;
      }
      return output;
    } finally {
      ancestors.delete(input);
    }
  };

  return visit(value, field, 0) as T;
}

/** Clone bounded data through own data descriptors while preserving immutable MajikMoney values. */
export function cloneSubscriptionData<T>(
  value: T,
  field = "subscription data",
): T {
  return transformSubscriptionData(value, "clone", field);
}

/** Project nested MajikMoney values to the canonical JSON DTO without invoking instance overrides. */
export function serializeSubscriptionData<T>(value: T): T {
  return transformSubscriptionData(
    value,
    "serialize",
    "subscription serialization",
  );
}

/** Restore exact canonical MajikMoney DTOs while cloning the surrounding bounded data graph. */
export function deserializeSubscriptionData<T>(value: T): T {
  return transformSubscriptionData(
    value,
    "deserialize",
    "subscription deserialization",
  );
}

/** Shallow-merge two plain data records after independently validating and detaching both inputs. */
export function mergeSubscriptionData<T extends object>(
  current: T,
  patch: unknown,
  field = "subscription data",
): T {
  const left = cloneSubscriptionData(current, field);
  const right = cloneSubscriptionData(patch, field);
  if (!isSubscriptionPlainRecord(left) || !isSubscriptionPlainRecord(right)) {
    throw new TypeError(field + " must be a plain object.");
  }
  const output = Object.assign(Object.create(null) as Record<string, unknown>, left, right);
  return output as T;
}

/** Read one own enumerable data property without invoking an accessor. */
export function readSubscriptionOwnDataProperty(
  record: object,
  key: string,
  field = key,
): { readonly present: boolean; readonly value: unknown } {
  let descriptor: PropertyDescriptor | undefined;
  try {
    descriptor = Object.getOwnPropertyDescriptor(record, key);
  } catch {
    throw new TypeError(field + " cannot be inspected safely.");
  }
  if (descriptor === undefined) return { present: false, value: undefined };
  if (!descriptor.enumerable || !("value" in descriptor)) {
    throw new TypeError(field + " must be an enumerable own data property.");
  }
  return { present: true, value: descriptor.value };
}

/** Read a required own enumerable data property without invoking an accessor. */
export function requireSubscriptionOwnDataProperty(
  record: object,
  key: string,
  field = key,
): unknown {
  const property = readSubscriptionOwnDataProperty(record, key, field);
  if (!property.present) throw new TypeError(field + " is required.");
  return property.value;
}

/** Snapshot an object using an explicit field allowlist and own data descriptors only. */
export function readSubscriptionOwnDataProperties(
  value: unknown,
  field: string,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[] = [],
): Record<string, unknown> {
  if (!isSubscriptionPlainRecord(value))
    throw new TypeError(field + " must be a plain object.");
  let keys: PropertyKey[];
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    throw new TypeError(field + " contains unreadable properties.");
  }
  if (keys.length > MAJIK_SUBSCRIPTION_DATA_LIMITS.properties) {
    throw new RangeError(
      field + " exceeds the object property limit of " +
      MAJIK_SUBSCRIPTION_DATA_LIMITS.properties + ".",
    );
  }
  const allowed = new Set(allowedKeys);
  for (const key of keys) {
    if (typeof key !== "string" || !allowed.has(key)) {
      throw new TypeError(
        field + " contains an unsupported property " + String(key) + ".",
      );
    }
  }
  if (keys.length > allowedKeys.length)
    throw new TypeError(field + " contains too many properties.");
  const output: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    const descriptor = ownDescriptor(value, key, field + "." + String(key));
    Object.defineProperty(output, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  for (const key of requiredKeys) {
    if (!Object.prototype.hasOwnProperty.call(output, key)) {
      throw new TypeError(field + "." + key + " is required.");
    }
  }
  return output;
}

/** Snapshot a bounded dense array of references without cloning capability instances. */
export function readBoundedSubscriptionArrayEntries(
  value: unknown,
  maximum: number,
  field: string,
): unknown[] {
  let array = false;
  try {
    array = Array.isArray(value);
  } catch {
    throw new TypeError(field + " cannot be inspected safely.");
  }
  if (!array) throw new TypeError(field + " must be an array.");
  const source = value as object;
  let lengthDescriptor: PropertyDescriptor | undefined;
  try {
    lengthDescriptor = Object.getOwnPropertyDescriptor(source, "length");
  } catch {
    throw new TypeError(field + " contains unreadable properties.");
  }
  const length: unknown = lengthDescriptor?.value;
  if (
    typeof length !== "number" ||
    !Number.isSafeInteger(length) ||
    length < 0
  ) {
    throw new TypeError(field + " must have a valid own array length.");
  }
  if (length > maximum)
    throw new RangeError(
      field + " exceeds the maximum of " + maximum + " entries.",
    );
  let keys: PropertyKey[];
  try { keys = Reflect.ownKeys(source); }
  catch { throw new TypeError(field + " contains unreadable properties."); }
  const hasSafeToJSON = keys.includes("toJSON");
  if (hasSafeToJSON) {
    const descriptor = ownDescriptor(source, "toJSON", field + ".toJSON", false);
    if (descriptor.enumerable || descriptor.value !== undefined) {
      throw new TypeError(field + ".toJSON is not a supported array property.");
    }
  }
  if (keys.length !== length + 1 + (hasSafeToJSON ? 1 : 0))
    throw new TypeError(
      field + " must be dense and contain no extra properties.",
    );
  const output: unknown[] = [];
  Object.defineProperty(output, "toJSON", {
    value: undefined,
    enumerable: false,
    configurable: false,
    writable: false,
  });
  for (let index = 0; index < length; index += 1) {
    output[index] = ownDescriptor(source, String(index), field + "[" + index + "]").value;
  }
  for (const key of keys) {
    if (key === "length" || key === "toJSON") continue;
    if (
      typeof key !== "string" ||
      !/^(0|[1-9][0-9]*)$/.test(key) ||
      Number(key) >= length
    ) {
      throw new TypeError(field + " contains an unsupported array property.");
    }
  }
  return output;
}
