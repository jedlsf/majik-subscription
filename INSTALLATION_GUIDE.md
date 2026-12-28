# Installation Guide

## Requirements

- Node.js supported by the TypeScript and Vitest package versions.
- npm and a TypeScript-aware ESM environment.

## Install

\`\`\`bash
npm install @thezelijah/majik-subscription @thezelijah/majik-money
\`\`\`

## Create a plan

\`\`\`ts
import { MajikMoney } from "@thezelijah/majik-money";
import { createMajikSubscription } from "@thezelijah/majik-subscription";

const plan = createMajikSubscription({
  id: "starter",
  name: "Starter",
  category: "SaaS",
  pricing: {
    currency: "PHP",
    interval: { unit: "month", count: 1 },
    components: [
      { id: "base", name: "Base", kind: "fixed", amount: MajikMoney.fromMajor(99, "PHP") }
    ]
  }
});
\`\`\`

## Quote

\`\`\`ts
const quote = plan.getPriceQuote();
console.log(quote.recurringTotal.format());
\`\`\`

Unit and usage components require quantities keyed by component ID. Add-ons are selected by ID and quantity.

## Financial estimates

Add monthly forecasts with canonical YYYY-MM month keys and a costing model in the same currency as pricing. Call plan.getMonthlyProjection(month) to derive the scenario.

## Build from source

\`\`\`bash
npm install
npm run check

# Or verify only the built npm package and external public API:
npm run verify:package
\`\`\`

The package does not currently ship a CLI executable.
