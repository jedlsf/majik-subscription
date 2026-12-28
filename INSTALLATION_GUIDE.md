# Installation and Implementation Guide

This guide walks through installing MajikSubscription, creating a plan, getting a price quote and saving or loading the plan. You can use the examples in a TypeScript project or adapt them for JavaScript with ES module imports.

## 1. Install the packages

Run this command in your application folder:

```bash
npm install @thezelijah/majik-subscription @thezelijah/majik-money
```

MajikMoney is installed directly because your application will usually create or display money values. MajikSKU is installed automatically as a dependency of MajikSubscription.

The package uses JavaScript ES modules. Your project should support ES module `import` statements.

## 2. Create your first plan

Create a file such as `subscription-plan.ts` and paste this example:

```ts
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "@thezelijah/majik-subscription";

const monthly = { unit: "month" as const, count: 1 };

export const professionalPlan = createMajikSubscription({
  id: "professional",
  name: "Professional",
  category: "SaaS",
  billing: {
    interval: monthly,
    trialDays: 14,
    proration: "daily",
    autoRenewByDefault: true
  },
  pricing: {
    currency: "PHP",
    interval: monthly,
    components: [
      {
        id: "platform",
        name: "Platform access",
        kind: "fixed",
        amount: MajikMoney.fromMajor(499, "PHP")
      },
      {
        id: "seats",
        name: "Additional seats",
        kind: "unit",
        unit: "seat",
        unitPrice: MajikMoney.fromMajor(99, "PHP")
      }
    ],
    addOns: [
      {
        id: "priority-support",
        name: "Priority support",
        components: [
          {
            id: "priority-support-monthly",
            name: "Priority support",
            kind: "fixed",
            amount: MajikMoney.fromMajor(299, "PHP")
          }
        ]
      }
    ]
  },
  entitlements: {
    features: [
      { id: "sso", name: "Single sign-on", enabled: true },
      { id: "audit-log", name: "Audit log", enabled: true }
    ],
    seats: { included: 5, maximum: 100 }
  }
});
```

The `id` is the stable identifier your application assigns to this catalogue plan. The `name` is the readable plan name, and `category` helps your application group plans.

The `billing.interval` and `pricing.interval` values must match. A plan can have billing terms without pricing, but you need a pricing definition before asking it for a quote.

## 3. Calculate a quote

Add this code after the plan creation:

```ts
const quote = professionalPlan.getPriceQuote({
  quantities: {
    seats: 3
  },
  addOns: [
    { id: "priority-support", quantity: 1 }
  ]
});

console.log("Recurring charges:", quote.recurringTotal.format());
console.log("One-time charges:", quote.oneTimeTotal.format());
console.log("Final quote total:", quote.total.format());
```

In this example, the quote includes the platform charge, three additional seats and one priority-support add-on.

A quantity is supplied using the matching pricing component ID. An add-on is selected using its ID and the quantity requested.

A quote contains separate recurring and one-time amounts. Its `total` includes the quote's adjustments and any tax amounts explicitly supplied by your application.

## 4. Calculate MRR and ARR

Use the plan's convenience methods when you need recurring revenue figures:

```ts
const quoteInput = {
  quantities: { seats: 3 },
  addOns: [{ id: "priority-support", quantity: 1 }]
};

const mrr = professionalPlan.getMRR(quoteInput);
const arr = professionalPlan.getARR(quoteInput);

console.log("MRR:", mrr.format());
console.log("ARR:", arr.format());
```

MRR is the net recurring amount after recurring discounts and surcharges, converted to a monthly equivalent and before tax. ARR is twelve times MRR. One-time charges and tax do not increase MRR or ARR.

## 5. Check plan entitlements

Your application can ask the plan what it includes:

```ts
const featureAccess = professionalPlan.getFeatureAccess("sso");

if (!featureAccess.allowed) {
  throw new Error("Single sign-on is not included in this plan.");
}

const seatDecision = professionalPlan.evaluateSeatAllocation(8);

if (!seatDecision.allowed) {
  throw new Error("The plan's seat maximum has been exceeded.");
}

console.log("Included seats used:", seatDecision.includedSeatsUsed);
console.log("Additional seats:", seatDecision.additionalSeats);
```

These methods calculate a decision from the plan definition. They do not identify a customer, check whether that customer has an active agreement, or enforce access in your application. Your application must load the correct accepted plan snapshot and perform its own authorization.

For usage allowances and rollover, see the [Entitlements Guide](docs/ENTITLEMENTS.md).

## 6. Save and load a plan

A plan can be converted to a JSON string and restored later:

```ts
import { MajikSubscription } from "@thezelijah/majik-subscription";

const savedPlanJSON = JSON.stringify(professionalPlan.toJSON(), null, 2);

// Store savedPlanJSON in your own file, database or storage service.

const restoredPlan = MajikSubscription.parseFromJSON(savedPlanJSON);

console.log(restoredPlan.name);
console.log(restoredPlan.getMRR().format());
```

The JSON contains the reusable catalogue plan. It does not contain a customer's selected add-ons, accepted quote, agreement status or payment information. Store those customer-specific facts in your own agreement or subscription-management domain.

For payload inspection, canonical serialization and explicit migrations, see [Developer Utilities](docs/UTILITIES.md) and [Protocol V1](docs/PROTOCOL.md).

## 7. Add costs and monthly forecasts

You can optionally model the resources needed to deliver a plan:

```ts
professionalPlan.setCosting({
  currency: "PHP",
  components: [
    {
      id: "hosting",
      name: "Application hosting",
      kind: "fixed",
      category: "compute",
      treatment: "cost-of-service",
      attribution: "direct",
      charge: "recurring",
      interval: monthly,
      unitCost: MajikMoney.fromMajor(1200, "PHP")
    },
    {
      id: "support",
      name: "Subscriber support",
      kind: "per-subscriber",
      category: "support",
      treatment: "cost-of-service",
      charge: "recurring",
      interval: monthly,
      unitCost: MajikMoney.fromMajor(35, "PHP")
    }
  ]
});

professionalPlan.setPlanning({
  forecasts: [
    {
      month: "2027-01",
      startingSubscribers: 250,
      newSubscribers: 30,
      churnedSubscribers: 8
    }
  ]
});

const january = professionalPlan.getMonthlyProjection("2027-01");

console.log("MRR:", january.mrr.format());
console.log("Delivery cost:", january.costOfService.format());
console.log("Gross margin:", january.grossMargin);
```

A forecast is an assumption supplied by your application. It is not a prediction or a record of actual subscribers. Some cost types also need measured quantities or shared-pool values supplied for each estimate. See [Costing and Subscription Economics](docs/COSTING.md).

## 8. Use the public type and utility entry points

Import the types you need from the package:

```ts
import type {
  SubscriptionPricing,
  SubscriptionEntitlements,
  SubscriptionMonthlyForecast
} from "@thezelijah/majik-subscription/types";

import {
  inspectSubscriptionPayload,
  parseSubscriptionPayload
} from "@thezelijah/majik-subscription/utils";

const inspection = inspectSubscriptionPayload(savedPlanJSON);

if (!inspection.valid) {
  throw new Error(inspection.issues.join("; "));
}

const parsedPlan = parseSubscriptionPayload(savedPlanJSON);
console.log(parsedPlan.id);
```

The `types` entry point provides public contract types. The `utils` entry point provides payload and pure domain helpers. See the [API Reference](API_REFERENCE.md) for the full public surface.

## Common things to check

- **Currency:** All prices, costs, taxes and other money values used together must use the expected currency.
- **Billing interval:** Pricing and billing intervals must match.
- **Measured quantities:** A usage or measured-cost component needs its required quantity supplied when calculating a quote or estimate.
- **Custom pricing:** The plan stores an extension key and settings, not executable code. Supply the matching callback separately when quoting.
- **Usage enforcement:** The SDK calculates entitlement decisions. Your application stores counters, resolves billing periods and handles concurrent requests.
- **Customer agreements:** A plan is reusable catalogue data. Preserve the exact quote and accepted terms separately when a customer signs up.

## Build this repository from source

These commands are for contributors working with the MajikSubscription source code, not for installing the library in an application:

```bash
npm install
npm run typecheck
npm test
npm run build
npm run verify:package
```

Run `npm run check` to execute the complete project verification sequence.

## Does the package include a CLI?

No. The npm package does not currently publish a command-line executable. The [CLI README](CLI_README.md) shows how to create a small command-line validation script in your own project.
