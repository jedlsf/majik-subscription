# Future Customer Agreements and Immutable Plan Snapshots

## Purpose and boundary

MajikSubscription is the mutable catalogue definition of a reusable subscription offer. It is not a customer agreement and does not own the customer's accepted terms, payment state, invoices, renewals or cancellation history.

A future customer-agreement package should reference a MajikSubscription plan while preserving the exact commercial terms that were accepted. A reference to the current plan ID alone is insufficient for historical reconstruction because the catalogue plan may be updated, archived or removed after acceptance.

This document defines an interoperability boundary only. It does not add customer-agreement runtime types or persistence to MajikSubscription.

## Reference versus snapshot

An agreement should retain both:

- **Plan reference:** the stable caller-supplied plan ID and the version/provenance information needed to identify the source definition.
- **Accepted snapshot:** an immutable, detached record of the terms and resolved quote that the customer accepted.

Suggested reference fields for a separate agreement domain:

| Field | Purpose |
| --- | --- |
| planId | Stable ID of the catalogue plan used at acceptance. |
| planSchemaVersion | MajikSubscription JSON schema version of the referenced plan. |
| baseSchemaVersion | MajikSKU base envelope version. |
| packageVersion | Package release that produced/validated the snapshot. |
| capturedAt | UTC timestamp when the agreement snapshot was created. |
| snapshotDigest | Optional digest of canonical serialized snapshot bytes. |
| snapshot | Detached V1 MajikSubscription plan definition or a domain-owned projection of the agreed terms. |

The exact agreement schema, identity, lifecycle and signature policy belong to the future agreement package.

## What an accepted snapshot should preserve

A customer agreement should capture the commercial data that determines the accepted bargain, not merely a pointer to a mutable catalogue object.

At minimum, the snapshot should preserve:

1. **Plan identity and provenance:** source plan ID, source schema versions, source package version, and capture timestamp.
2. **Billing terms:** cadence, trial terms, renewal intent and applicable cancellation notice terms.
3. **Resolved price terms:** currency, recurring and one-time components, selected add-ons and quantities, discounts/surcharges, explicit tax lines and the quote result.
4. **Entitlements:** the feature, seat and usage policy definitions accepted by the customer.
5. **Custom contractual attributes:** the application-owned attributes that are relevant to the offer or agreed terms.
6. **Integrity metadata:** optional canonical digest, signature and signer/acceptance evidence owned by the agreement or signing domain.

Keep the resolved quote lines and totals in the agreement snapshot. Do not rely on re-running a catalogue extension callback years later: callbacks are runtime-only and their implementation may change. The agreement should preserve the quote output that was accepted.

Resource costing and internal profitability assumptions are generally catalogue/operator data, not customer-facing contractual terms. Include them in an agreement snapshot only when a separate business requirement explicitly makes them part of the agreed record.

## Immutability and later plan changes

After acceptance, an agreement snapshot should be immutable. Plan edits should affect future quotations and agreements, not silently rewrite a customer's existing accepted terms.

When a business changes its offer, the consuming application can:

- update the catalogue plan for future sales;
- create a new plan ID when it represents a materially distinct offer; or
- keep the same plan ID while recording a new snapshot for each later agreement.

The agreement must keep the snapshot captured at acceptance. A digest can detect accidental snapshot changes, but it does not establish authenticity by itself. Use a suitable signature/trust mechanism when authenticity or non-repudiation is required.

## How the current V1 envelope fits

The MajikSubscription.toJSON() method produces a detached projection of the current catalogue plan using the MajikSubscription V1 envelope and MajikSKU base envelope. Nested MajikMoney values serialize to the canonical Money DTO and are rehydrated when parsed.

That projection is a suitable source for a point-in-time plan-definition snapshot, but it is not a complete customer agreement. In particular, it does not record:

- which customer accepted the offer;
- which add-on selections or quote-time quantities were accepted;
- the resolved quote output and payable amount;
- the acceptance event, actor, timestamp or signature;
- subsequent agreement lifecycle events.

A separate agreement domain must add and preserve those facts.

## Explicit exclusions from MajikSubscription

Do not add customer IDs, agreement IDs, accepted-price records, contract status, invoices, payment methods, billing schedules, proration execution, renewal workers, webhook ingestion or agreement persistence to the reusable plan class. Those concerns require their own domain model and lifecycle.

See Protocol V1 for the plan serialization contract and Architecture for the package boundary.
