## Summary

Describe the domain change and why it is needed.

## Architecture

- [ ] Maintains direct MajikSKU inheritance.
- [ ] Separates reusable plan definitions from customer subscription agreements.
- [ ] Uses MajikMoney for every monetary value.
- [ ] Keeps payments, persistence and customer orchestration outside this package.
- [ ] Preserves the actual folder structure and public import boundaries.

## Scope

- [ ] Plan identity, metadata and lifecycle.
- [ ] Billing terms and cadence.
- [ ] Modular pricing, tiers and usage.
- [ ] Add-ons and adjustments.
- [ ] Entitlements.
- [ ] Costing and financial projections.
- [ ] Subscriber planning.
- [ ] Validation and serialization.
- [ ] Documentation and migration notes.

## Verification

- [ ] npm run typecheck
- [ ] npm test
- [ ] npm run build
- [ ] Package exports tested from an external consumer.
- [ ] Serialization and validation edge cases reviewed.

Include exact commands and results. Do not mark checks complete without executing them.

## Compatibility

Describe API, package, schema and serialization compatibility changes.

## Risks and follow-up

List deferred functionality, remaining limitations and future work that should be tracked separately.
