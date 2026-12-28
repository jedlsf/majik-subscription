# Repository Agent Instructions

These instructions apply to automated coding agents and contributors working in this repository.

## Project purpose

MajikSubscription is a TypeScript SDK for defining reusable subscription catalogue plans. It extends MajikSKU and uses MajikMoney for all monetary values and calculations.

A plan is not a customer's active subscription agreement. Keep customer-specific agreement state and accepted quote snapshots in a separate domain.

## Domain boundaries

Do not add the following responsibilities to MajikSubscription unless the project owner explicitly changes the scope:

- Payment collection, payment methods, retries, refunds or payment-provider integrations.
- Customer subscription agreement records, acceptance workflows or renewal scheduling.
- Invoices, accounting journals, tax determination or statutory reporting.
- Authentication, authorization or access-control enforcement.
- Persistence, database adapters, distributed locking or transactional concurrency.
- Usage-event ingestion, infrastructure telemetry collection or automatic resource discovery.
- Background jobs, hosted services or command-line executables.

The SDK may calculate quotes, entitlement decisions, resource cost estimates and financial scenarios from caller-supplied data. These results are not payment instructions, reservations, accounting entries or observed financial facts.

## Architecture rules

- Extend MajikSKU directly. Do not insert MajikService into the inheritance chain.
- Use MajikMoney for every monetary value. Do not introduce custom money types, raw numeric currency amounts or alternate money libraries.
- Keep pricing, costing, entitlements, planning and finance as declarative domain contracts with deterministic calculation helpers.
- Custom pricing callbacks are runtime inputs. Never serialize executable code.
- Preserve the explicit MajikSubscription V1 protocol and canonical MajikMoney DTO behavior.
- Treat incoming data as untrusted. Preserve descriptor-safe reads, bounded traversal, strict nested allowlists and defensive validation.
- Keep the published package entry points stable. Do not encourage imports from internal `src/core` or `dist/core` paths.
- Keep runtime capabilities separate from the persisted catalogue definition.

## Code and documentation quality

- Use strict TypeScript and preserve the current ESM package layout.
- Add or maintain meaningful JSDoc for every exported class, type alias, interface, enum-like constant, function, constructor and public method. Document parameters, return values and thrown errors when they are not obvious.
- Add Vitest coverage for new behavior, edge cases, malformed input and compatibility requirements.
- Update the API Reference and the relevant guide whenever a public contract or behavior changes.
- Keep README links accurate. Do not restore internal phase trackers, redundant planning documents or stale implementation status text to the public documentation.
- Use plain language in user-facing guides and include runnable, copy-ready examples.

## Verification

Run the relevant checks before proposing a change:

```bash
npm run typecheck
npm test
npm run build
npm run verify:package
```

The full verification sequence is:

```bash
npm run check
```

Report exactly which commands were run and whether they passed. Never claim that a check passed unless it was actually executed.

## Repository workflow

- Keep changes focused and reviewable.
- Do not add GitHub Actions, CI workflows, release automation or new services without explicit authorization.
- Do not change the package version or publish a release unless requested.
- Do not remove tests, protocol fixtures or package verification scripts as a shortcut.
- Before deleting a file, confirm that its useful content has been moved or is genuinely redundant.
- Keep development-only notes out of the published npm package.
