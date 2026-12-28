# Security Policy

## Scope

MajikSubscription processes caller-supplied plan metadata, prices, costs, entitlements, forecasts and serialized JSON. It is an in-memory domain model; it does not provide authentication, authorization, persistence or payment execution.

Input limits and validation are defensive controls. A successfully parsed plan is not thereby authenticated or tamper-evident.

## Reporting

Use GitHub private vulnerability reporting for this repository when available. Do not publish exploit details in an ordinary issue before maintainers can investigate.

Include the affected package version, import path, minimal reproduction and expected/actual behavior. Do not include credentials, customer data or payment information.

## Security boundaries

- Plan IDs are identifiers, not secrets.
- Valid JSON does not prove who authored a plan or whether it is current.
- The application owns persistence, authorization, concurrency, customer agreements, payments and billing schedules.
- Never execute callbacks or load extensions from serialized subscription JSON.
- Extension callbacks are trusted application code supplied at quote time and must return MajikMoney in the plan currency.
- Financial projections do not replace accounting or tax controls.

## Defensive input and serialization controls

The current hardening pass applies the following limits to subscription-owned data:

| Boundary | Limit |
| --- | ---: |
| Serialized JSON input | 2 MiB UTF-8 |
| Aggregate cloned JSON data | 2 MiB UTF-8 |
| Object nesting depth | 32 |
| Aggregate visited nodes | 50,000 |
| Own properties per object | 512 |
| Entries per array | 512 |
| MajikMoney DTO amount text | 256 characters |
| MajikMoney currency code | 3 characters |
| Explicit migration steps | 32 |

The shared data traversal counts encoded JSON tokens (including keys and structural punctuation), not only the JavaScript string length. String input is checked for UTF-8 size before JSON parsing. The graph walker rejects accessors, symbol keys, sparse arrays, extra array properties, circular references, non-finite numbers, unsupported value types and non-plain object prototypes. Canonical MajikMoney DTOs are validated before rehydration.

Detached record snapshots use null prototypes. Detached arrays carry an own, non-enumerable `toJSON: undefined` property to prevent inherited `Array.prototype.toJSON` hooks from changing their serialized meaning. The final MajikSubscription JSON projection is rebuilt through this bounded traversal.

Known V1 nested structures are validated against allowlists, including description, billing, intervals, system settings, pricing variants, add-ons, tax lines, tiers, adjustments and forecast entries. Factory billing, direct constructor settings, financial calculation inputs and cost estimate result inputs are also snapshotted before use. Trust-sensitive plan operations revalidate mutable catalogue data; a plan that has been modified into an unsupported state is rejected rather than silently normalized at quote/serialization time.

## Threat model limitations

These controls are input validation and tamper detection within the current in-memory operation. They are not a sandbox and do not make arbitrary same-realm JavaScript safe:

- A hostile `Proxy` can execute its own traps when reflection inspects it. MajikSubscription catches inspection failures and rejects the input, but cannot prevent code deliberately executed by a proxy trap.
- The SDK cannot defend against arbitrary code that has already compromised the JavaScript realm, replaced built-in intrinsics, patched dependency prototypes, or modified package/runtime code.
- The catalogue object remains mutable by design. Validation detects invalid mutations at validation-backed operations; it is not an immutable object or an ongoing tamper-evident audit log.
- Parsing and validation do not authenticate the author, prove freshness, prevent replay, or prove that data has not been modified before it reaches the SDK. Use an application-owned signature/MAC, key management, authorization and freshness policy where authenticity is required.
- The package does not persist data, enforce authorization, own customer agreements, schedule payments or provide transactional concurrency controls.

Use ordinary data objects from a trusted boundary where possible. Do not treat successful parsing as proof of trust.

Money DTO fields are separately bounded before MajikMoney rehydration: the minor-unit amount text is limited to 256 characters and the currency code must contain exactly three characters. This prevents oversized decimal strings from reaching the arbitrary-precision parser.
