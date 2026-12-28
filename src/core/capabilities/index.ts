/**
 * MajikSubscription composes the capability registry and contracts supplied
 * by MajikSKU. Plan entitlements remain serializable domain data; runtime
 * capabilities are not persisted in subscription metadata.
 */
export { MajikSKUCapabilityRegistry } from "@thezelijah/majik-sku/capabilities";
export type { MajikSKUCapability, MajikSKUCapabilityForKey } from "@thezelijah/majik-sku/capabilities";
