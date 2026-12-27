import type { MajikMoney } from "@thezelijah/majik-money";
import type { SubscriptionAddOnSelection } from "./subscription-pricing.js";
/** Explicit adjustments used by one monthly financial scenario. */
export interface SubscriptionMonthlyProjectionInput { readonly quantitiesPerSubscriber?:Readonly<Record<string,number>>; readonly addOnsPerSubscriber?:readonly SubscriptionAddOnSelection[]; readonly additionalOneTimeRevenue?:MajikMoney; readonly operatingExpenses?:MajikMoney; readonly taxes?:MajikMoney }
/** Derived monthly scenario; estimates are not actual accounting data. */
export interface SubscriptionMonthlyProjection { readonly kind:"estimate"; readonly month:string; readonly activeSubscribers:number; readonly newSubscribers:number; readonly churnedSubscribers:number; readonly mrrPerSubscriber:MajikMoney; readonly mrr:MajikMoney; readonly arr:MajikMoney; readonly oneTimeRevenue:MajikMoney; readonly grossRevenue:MajikMoney; readonly projectedCost:MajikMoney; readonly grossProfit:MajikMoney; readonly grossMargin:number; readonly operatingExpenses:MajikMoney; readonly taxes:MajikMoney; readonly netProfit:MajikMoney }
