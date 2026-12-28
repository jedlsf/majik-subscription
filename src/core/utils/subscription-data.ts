import { MajikMoney } from "@thezelijah/majik-money";
/** Clone bounded data without invoking accessors; immutable MajikMoney values remain typed. */
export function cloneSubscriptionData<T>(
  value: T,
  field = "subscription data",
): T {
  const seen = new WeakSet<object>();
  let nodes = 0;
  const visit = (input: unknown, path: string, depth: number): unknown => {
    if (++nodes > 50000 || depth > 32)
      throw new RangeError(path + " exceeds the data graph limit.");
    if (
      input === null ||
      typeof input === "string" ||
      typeof input === "boolean"
    )
      return input;
    if (typeof input === "number") {
      if (!Number.isFinite(input))
        throw new TypeError(path + " must contain finite numbers.");
      return input;
    }
    if (input instanceof MajikMoney) return input;
    if (typeof input !== "object" || input === undefined)
      throw new TypeError(path + " contains an unsupported value.");
    if (seen.has(input))
      throw new TypeError(path + " must not contain circular references.");
    seen.add(input);
    try {
      if (Array.isArray(input)) {
        if (
          input.length > 10000 ||
          Reflect.ownKeys(input).length !== input.length + 1
        )
          throw new RangeError(
            path + " must be a dense bounded array without extra properties.",
          );
        const result: unknown[] = [];
        for (let i = 0; i < input.length; i++) {
          const d = Object.getOwnPropertyDescriptor(input, String(i));
          if (!d || !d.enumerable || !("value" in d))
            throw new TypeError(
              path + "[" + i + "] must be an enumerable data property.",
            );
          result.push(visit(d.value, path + "[" + i + "]", depth + 1));
        }
        return result;
      }
      const prototype = Object.getPrototypeOf(input);
      if (prototype !== Object.prototype && prototype !== null)
        throw new TypeError(path + " must contain only plain objects.");
      const keys = Reflect.ownKeys(input);
      if (keys.length > 1000)
        throw new RangeError(path + " exceeds the property limit.");
      const result: Record<string, unknown> = Object.create(null) as Record<
        string,
        unknown
      >;
      for (const key of keys) {
        if (typeof key !== "string")
          throw new TypeError(path + " cannot contain symbol properties.");
        const d = Object.getOwnPropertyDescriptor(input, key);
        if (!d || !d.enumerable || !("value" in d))
          throw new TypeError(
            path + "." + key + " must be an enumerable data property.",
          );
        Object.defineProperty(result, key, {
          value: visit(d.value, path + "." + key, depth + 1),
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return result;
    } finally {
      seen.delete(input);
    }
  };
  return visit(value, field, 0) as T;
}
/** Convert nested MajikMoney instances to canonical Money JSON DTOs. */
export function serializeSubscriptionData<T>(value: T): T {
  const safe = cloneSubscriptionData(value, "subscription serialization");
  const seen = new WeakSet<object>();
  let nodes = 0;
  const visit = (input: unknown, path: string, depth = 0): unknown => {
    if (++nodes > 50000 || depth > 32)
      throw new RangeError(path + " exceeds the serialization graph limit.");
    if (input instanceof MajikMoney) return input.toJSON();
    if (Array.isArray(input)) {
      if (seen.has(input))
        throw new TypeError(path + " must not contain circular references.");
      seen.add(input);
      try {
        return input.map((v, i) => visit(v, path + "[" + i + "]", depth + 1));
      } finally {
        seen.delete(input);
      }
    }
    if (input !== null && typeof input === "object") {
      if (seen.has(input))
        throw new TypeError(path + " must not contain circular references.");
      seen.add(input);
      try {
        const result: Record<string, unknown> = {};
        for (const key of Reflect.ownKeys(input)) {
          if (typeof key !== "string")
            throw new TypeError(path + " cannot contain symbol properties.");
          const d = Object.getOwnPropertyDescriptor(input, key);
          if (!d || !d.enumerable || !("value" in d))
            throw new TypeError(
              path + "." + key + " must be an enumerable data property.",
            );
          Object.defineProperty(result, key, {
            value: visit(d.value, path + "." + key, depth + 1),
            enumerable: true,
            configurable: true,
            writable: true,
          });
        }
        return result;
      } finally {
        seen.delete(input);
      }
    }
    return input;
  };
  return visit(safe, "subscription data") as T;
}
/** Rehydrate the exact MajikMoney JSON marker into a MajikMoney instance. */
export function deserializeSubscriptionData<T>(value: T): T {
  const safe = cloneSubscriptionData(value, "subscription deserialization");
  let nodes = 0;
  const visit = (
    input: unknown,
    path = "subscription data",
    depth = 0,
  ): unknown => {
    if (++nodes > 50000 || depth > 32)
      throw new RangeError(path + " exceeds the deserialization graph limit.");
    if (Array.isArray(input))
      return input.map((v, i) => visit(v, path + "[" + i + "]", depth + 1));
    if (input !== null && typeof input === "object") {
      if (input instanceof MajikMoney) return input;
      const item = input as Record<string, unknown>;
      if (item.__type === "MajikMoney") {
        const keys = Reflect.ownKeys(item);
        if (
          keys.length !== 3 ||
          !keys.includes("__type") ||
          !keys.includes("amount") ||
          !keys.includes("currency") ||
          item.__type !== "MajikMoney" ||
          typeof item.amount !== "string" ||
          typeof item.currency !== "string"
        ) {
          throw new TypeError("Serialized MajikMoney value is malformed.");
        }
        const money = MajikMoney.parseFromJSON({
          __type: "MajikMoney",
          amount: item.amount,
          currency: item.currency,
        });
        const canonical = money.toJSON();
        if (
          canonical.__type !== item.__type ||
          canonical.amount !== item.amount ||
          canonical.currency !== item.currency
        ) {
          throw new TypeError(
            "Serialized MajikMoney value is not in canonical form.",
          );
        }
        return money;
      }
      const result: Record<string, unknown> = {};
      for (const key of Reflect.ownKeys(item)) {
        if (typeof key !== "string")
          throw new TypeError(path + " cannot contain symbol properties.");
        const d = Object.getOwnPropertyDescriptor(item, key);
        if (!d || !d.enumerable || !("value" in d))
          throw new TypeError(
            path + "." + key + " must be an enumerable data property.",
          );
        Object.defineProperty(result, key, {
          value: visit(d.value, path + "." + key, depth + 1),
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return result;
    }
    return input;
  };
  return visit(safe) as T;
}
/** Merge a plain patch over an existing value through the bounded clone boundary. */
export function mergeSubscriptionData<T extends object>(
  current: T,
  patch: unknown,
  field: string,
): T {
  const left = cloneSubscriptionData(current, field);
  const right = cloneSubscriptionData(patch, field);
  if (right === null || typeof right !== "object" || Array.isArray(right))
    throw new TypeError(field + " must be a plain object.");
  return { ...left, ...right } as T;
}
