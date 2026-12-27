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
