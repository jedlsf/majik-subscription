# Release Notes

## 2.0.0 — Subscription plan architecture

This is a breaking rebuild of MajikSubscription as a MajikSKU-derived subscription-plan catalogue domain.

### Added

- Direct MajikSKU inheritance and branded caller-supplied plan IDs.
- ESM public entry points aligned with the Majik SDK family.
- Explicit billing intervals, trial and proration terms.
- Fixed, unit, usage, volume-tiered and graduated-tiered pricing.
- Optional/required add-ons and fixed/percentage adjustments.
- Serializable extension descriptors with quote-time runtime callbacks.
- Feature, seat and usage entitlements.
- Fixed, per-subscriber and per-unit costing.
- Monthly subscriber forecasts and derived MRR/ARR/finance estimates.
- Versioned JSON envelope with canonical MajikMoney values.
- API, installation, architecture, protocol and migration documentation.

### Breaking changes

- Legacy mutable MajikSubscription.initialize() is replaced by createMajikSubscription().
- Single-rate and billing-cycle structures are replaced by modular pricing and explicit intervals.
- COS arrays are replaced by normalized costing components.
- Capacity plans are replaced by subscriber forecasts and separate entitlements.
- Cached financial snapshots are replaced by derived calculations.
- Legacy 1.x JSON requires an explicit migration transform.
- The model represents a catalogue plan, not an individual customer's active agreement.

See [Migration Guide](MIGRATION_GUIDE.md).
