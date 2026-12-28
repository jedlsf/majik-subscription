# Contributing

Thank you for helping improve MajikSubscription. Contributions should keep the package predictable, secure and focused on reusable subscription catalogue plans.

## Before you begin

Read:

- [Architecture](docs/ARCHITECTURE.md) for the package structure and domain boundaries.
- [Protocol V1](docs/PROTOCOL.md) before changing serialized data.
- [Security Policy](SECURITY.md) before changing input handling or serialization.
- [API Reference](API_REFERENCE.md) before changing public exports or method behavior.

For substantial changes, open an issue or discussion first so the intended API and compatibility impact can be agreed.

## Set up the project

Use a supported Node.js LTS installation with npm. Clone the repository, open its folder and install dependencies:

```bash
git clone https://github.com/jedlsf/majik-subscription.git
cd majik-subscription
npm install
```

## Make and verify changes

Run the type checker and tests while developing:

```bash
npm run typecheck
npm test
```

Build the package and verify its published files and public imports:

```bash
npm run build
npm run verify:package
```

Before submitting a pull request, run:

```bash
npm run check
```

The check script runs type checking, the Vitest suite and package verification. Include the actual commands and results in your pull request. Do not report a successful check that you did not run.

## Project design rules

- Extend MajikSKU directly; do not extend MajikService.
- Use MajikMoney for all monetary values and calculations.
- Keep catalogue plan definitions separate from customer-specific agreements.
- Keep payment execution, billing collection, invoices, tax determination, persistence, telemetry and authorization outside this package.
- Keep custom pricing callbacks outside serialized plan data.
- Preserve strict validation, bounded input handling and canonical protocol behavior.
- Do not expose internal implementation paths as public package imports.
- Avoid unrelated dependencies and unnecessary abstraction.

## Tests and documentation

Add focused Vitest tests for behavior changes. Consider normal values, invalid inputs, quantity boundaries, wrong currencies, duplicate identifiers, tier boundaries, optional add-ons, missing extension handlers, malformed JSON and rollback behavior where relevant.

Public API changes must include JSDoc and corresponding updates to [API Reference](API_REFERENCE.md). Update the appropriate guide when behavior or integration requirements change. Examples in documentation should match the current public exports and should be suitable for copying into a consumer project.

## Pull requests

Use the [pull request template](.github/PULL_REQUEST_TEMPLATE.md). A useful pull request should explain:

1. What changed and why.
2. Any public API, protocol or compatibility impact.
3. Which tests and verification commands were run.
4. Which documentation was updated.

Keep pull requests focused. Do not add CI workflows, change package versions or publish releases without explicit agreement.

## Security reports

Please do not post unpatched vulnerability details in a public issue. Follow the instructions in [Security Policy](SECURITY.md).
