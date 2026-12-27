# Contributing

## Development

\`\`\`bash
npm install
npm run typecheck
npm test
npm run build
\`\`\`

## Design rules

- Extend MajikSKU directly; do not extend MajikService.
- Keep plan definitions separate from customer-specific agreements.
- Use MajikMoney for every monetary value.
- Keep pricing components declarative and bounded.
- Supply extension callbacks at quote time; never serialize executable code.
- Treat subscriber forecasts and financial projections as assumptions and estimates.
- Clone own data properties and validate the complete candidate before committing an update.
- Preserve supported package entry points; do not expose core implementation paths.
- Add useful JSDoc to public classes, interfaces, types, constants, functions and methods.

## Tests

Write focused Vitest tests for new behavior. Cover normal cases, boundaries, wrong currencies, duplicate IDs, invalid tier boundaries, invalid add-on quantities, missing/incorrect extension handlers, malformed serialization and update rollback.

## Pull requests

Use .github/PULL_REQUEST_TEMPLATE.md. Include actual verification commands and output. Never state checks pass unless they have been executed.
