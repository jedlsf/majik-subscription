import { MajikMoney } from "@thezelijah/majik-money";
import {
  MajikSubscription,
  calculateSubscriptionMetrics,
  calculateSubscriptionRevenueRetention,
  createMajikSubscription,
} from "@thezelijah/majik-subscription";
import { calculateSubscriptionSubscriberMovement } from "@thezelijah/majik-subscription/utils";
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

void [
  domainConstructor,
  discriminator,
  movement,
  retention,
  metrics,
  planMetrics,
  envelope,
  monthlyRevenue,
];
