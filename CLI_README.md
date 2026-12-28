# CLI README

## Does MajikSubscription include a command-line tool?

No. The `@thezelijah/majik-subscription` package currently provides a JavaScript/TypeScript library. It does not publish a command-line executable or define a `bin` entry in `package.json`.

This file documents how to make a small command-line script in your own application. The script below is yours to maintain; it is not an installed MajikSubscription command.

## Create a local plan validator

Install the library:

```bash
npm install @thezelijah/majik-subscription @thezelijah/majik-money
```

Create a file named `validate-plan.mjs`:

```js
import { readFile } from "node:fs/promises";
import { parseSubscriptionPayload } from "@thezelijah/majik-subscription/utils";

async function main() {
  const filePath = process.argv[2];

  if (!filePath) {
    throw new Error("Usage: node validate-plan.mjs <plan.json>");
  }

  const json = await readFile(filePath, "utf8");
  const plan = parseSubscriptionPayload(json);

  console.log("Subscription plan is valid.");
  console.log("ID:", plan.id);
  console.log("Name:", plan.name);
  console.log("Category:", plan.category);
  console.log("Status:", plan.status);
}

main().catch((error) => {
  console.error("Could not validate subscription plan:");
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
```

Run it with a JSON plan file:

```bash
node validate-plan.mjs ./plan.json
```

The script reads the file, validates the supported MajikSubscription V1 payload and prints a few plan details. It exits with a non-zero status when the file cannot be read or the payload is invalid.

## Use it in a larger command-line application

For scripts that need more than validation, the `@thezelijah/majik-subscription/utils` entry point also provides:

- `buildSubscriptionPayload` to create a normalized plan payload from factory input.
- `inspectSubscriptionPayload` to get a validity result without handling a thrown parse error.
- `serializeSubscriptionPayload` to produce canonical JSON text.
- `migrateSubscriptionPayload` and `upgradeSubscriptionPayload` for explicit, caller-supplied schema transformations.

See the [API Reference](API_REFERENCE.md) and [Developer Utilities Guide](docs/UTILITIES.md).

## Important

Validation checks the schema and plan rules. It does not authenticate who created a plan, establish that it is current, authorize a user, or prevent replay. Add your application's own signature verification, access control and freshness checks where required. See [Security Policy](SECURITY.md).
