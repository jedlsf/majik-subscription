import { MajikMoney } from "@thezelijah/majik-money";
import {
  MajikSubscription,
  calculateSubscriptionMetrics,
  calculateSubscriptionRevenueRetention,
  createMajikSubscription,
} from "@thezelijah/majik-subscription";
import {
  calculateSubscriptionSubscriberMovement,
  buildSubscriptionPayload,
  inspectSubscriptionPayload,
  parseSubscriptionPayload,
  serializeSubscriptionPayload,
  upgradeSubscriptionPayload
} from "@thezelijah/majik-subscription/utils";
import type {
  SubscriptionPayloadInspection,
  SubscriptionPayloadMigration
} from "@thezelijah/majik-subscription/utils";
import type { MajikSKUCapability } from "@thezelijah/majik-subscription";
import { SubscriptionType } from "@thezelijah/majik-subscription/enums";
import { MajikSubscription as DomainMajikSubscription } from "@thezelijah/majik-subscription/majik-subscription";
import type {
  MajikSubscriptionJSON,
  SubscriptionMetrics,
  SubscriptionMetricsInput,
  SubscriptionPlanning,
  SubscriptionRevenueRetentionMetrics,
  SubscriptionSubscriberMovement,
} from "@thezelijah/majik-subscription/types";

const php = MajikMoney.fromMajor(100, "PHP");
const planning: SubscriptionPlanning = {
  forecasts: [{
    month: "2027-01",
    startingSubscribers: 10,
    newSubscribers: 2,
    churnedSubscribers: 1,
  }],
};
const plan = createMajikSubscription({
  id: "external-consumer-plan",
  name: "External Consumer",
  category: "SaaS",
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [{ id: "base", name: "Base", kind: "fixed", amount: php }],
  },
  planning,
});
const domainConstructor: typeof MajikSubscription = DomainMajikSubscription;
const discriminator: string = SubscriptionType.SAAS;
const forecast = planning.forecasts[0]!;
const movement: SubscriptionSubscriberMovement =
  calculateSubscriptionSubscriberMovement(forecast);
const revenueMovements = {
  openingMRR: php,
  newMRR: php,
  expansionMRR: php,
  contractionMRR: MajikMoney.zero("PHP"),
  churnedMRR: MajikMoney.zero("PHP"),
  reactivationMRR: MajikMoney.zero("PHP"),
};
const retention: SubscriptionRevenueRetentionMetrics =
  calculateSubscriptionRevenueRetention(revenueMovements);
const metricsInput: SubscriptionMetricsInput = {
  revenueMovements,
  acquisition: { customerAcquisitionCostPerSubscriber: php },
};
const metrics: SubscriptionMetrics =
  calculateSubscriptionMetrics(
    "2027-01",
    forecast,
    plan.metadata.pricing,
    plan.metadata.costing,
    metricsInput,
  );
const planMetrics: SubscriptionMetrics =
  plan.getSubscriptionMetrics("2027-01", metricsInput);
const envelope: MajikSubscriptionJSON<string, string> = plan.toJSON();
const monthlyRevenue: MajikMoney = plan.getMRR();

type AuditCapability = MajikSKUCapability<{ readonly enabled: boolean }, "audit.export">;
const auditCapability: AuditCapability = {
  key: "audit.export",
  config: { enabled: true }
};
const capabilityPlan = createMajikSubscription({
  id: "external-capability-plan",
  name: "External Capability",
  category: "SaaS",
  capabilities: [auditCapability]
});
const capabilityLookup: AuditCapability | undefined =
  capabilityPlan.capabilities.get("audit.export");

const payload = buildSubscriptionPayload({
  id: "external-payload-plan",
  name: "External Payload",
  category: "SaaS",
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [{ id: "base", name: "Base", kind: "fixed", amount: php }]
  }
});
const payloadText: string = serializeSubscriptionPayload(payload);
const parsedPayload = parseSubscriptionPayload(payloadText);
const payloadInspection: SubscriptionPayloadInspection =
  inspectSubscriptionPayload(payload);
const payloadMigration: SubscriptionPayloadMigration = {
  fromVersion: 0,
  toVersion: 1,
  migrate: (value) => ({ ...value, schemaVersion: 1 })
};
const upgradedPayload = upgradeSubscriptionPayload(
  { ...payload, schemaVersion: 0 },
  [payloadMigration]
);

void [
  domainConstructor,
  discriminator,
  movement,
  retention,
  metrics,
  planMetrics,
  envelope,
  monthlyRevenue,
  capabilityLookup,
  payloadText,
  parsedPayload,
  payloadInspection,
  upgradedPayload
];
