import type { CreateMajikSubscriptionInput } from "../contracts/subscription-domain.js";
import type { MajikSubscriptionJSON } from "../contracts/subscription-serialization.js";
import type { SubscriptionAttributes } from "../types/subscription-attributes.js";
import { createMajikSubscription } from "../factory/create-majik-subscription.js";
import { MajikSubscription } from "../majik-subscription.js";
import { cloneSubscriptionData } from "./subscription-data.js";

export interface SubscriptionPayloadInspection {
  readonly valid: boolean;
  readonly schemaVersion?: number;
  readonly baseSchemaVersion?: number;
  readonly id?: string;
  readonly name?: string;
  readonly category?: string;
  readonly type?: string;
  readonly status?: string;
  readonly pricingConfigured?: boolean;
  readonly featureCount?: number;
  readonly usageMeterCount?: number;
  readonly issues: readonly string[];
}
export type SubscriptionPayloadMigrator = (legacyPayload: unknown) => unknown;

/** Build a validated V1 payload from the convenient factory input contract. */
export function buildSubscriptionPayload<const TType extends string, const TId extends string, TAttributes extends SubscriptionAttributes = SubscriptionAttributes>(
  input: CreateMajikSubscriptionInput<TType, TId, TAttributes>,
): MajikSubscriptionJSON<TType, TId, TAttributes> {
  return createMajikSubscription(input).toJSON();
}
/** Parse and validate a V1 payload into a live MajikSubscription instance. */
export function parseSubscriptionPayload<TType extends string = string, TId extends string = string, TAttributes extends SubscriptionAttributes = SubscriptionAttributes>(
  input: unknown,
): MajikSubscription<TType, TId, TAttributes> {
  return MajikSubscription.parseFromJSON(input as string | MajikSubscriptionJSON<TType, TId, TAttributes>);
}
/** Serialize a validated plan or V1 payload as canonical JSON text. */
export function serializeSubscriptionPayload(input: unknown): string {
  const plan = input instanceof MajikSubscription ? input : parseSubscriptionPayload(input);
  const serialized = JSON.stringify(plan.toJSON());
  if (serialized === undefined) throw new TypeError("Subscription payload could not be serialized.");
  return serialized;
}
/** Inspect a payload without throwing; invalid payloads return actionable issues. */
export function inspectSubscriptionPayload(input: unknown): SubscriptionPayloadInspection {
  try {
    const plan = parseSubscriptionPayload(input);
    const payload = plan.toJSON();
    return Object.freeze({
      valid: true,
      schemaVersion: payload.schemaVersion,
      baseSchemaVersion: payload.baseSchemaVersion,
      id: plan.id,
      name: plan.name,
      category: plan.metadata.category,
      type: plan.metadata.type,
      status: plan.settings.status,
      pricingConfigured: plan.metadata.pricing !== undefined,
      featureCount: plan.metadata.entitlements.features.length,
      usageMeterCount: plan.metadata.entitlements.usage?.length ?? 0,
      issues: Object.freeze([]),
    });
  } catch (error) {
    return Object.freeze({ valid: false, issues: Object.freeze([
      error instanceof Error ? error.message : "Subscription payload is invalid.",
    ]) });
  }
}
/** Return whether an unknown value is a valid supported subscription payload. */
export function isSubscriptionPayload(input: unknown): boolean {
  return inspectSubscriptionPayload(input).valid;
}
/** Validate a supported payload and return its canonical current V1 projection. */
export function upgradeSubscriptionPayload(input: unknown): MajikSubscriptionJSON {
  return parseSubscriptionPayload(input).toJSON();
}
/** Apply a caller-owned pure migration to detached input, then validate its V1 output. */
export function migrateSubscriptionPayload(legacyPayload: unknown, migrator: SubscriptionPayloadMigrator): MajikSubscriptionJSON {
  if (typeof migrator !== "function") throw new TypeError("migrator must be a function.");
  const detached = cloneSubscriptionData(legacyPayload, "legacy subscription payload");
  return upgradeSubscriptionPayload(migrator(detached));
}
