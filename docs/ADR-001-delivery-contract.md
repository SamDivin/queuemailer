# ADR 001 — Delivery Contract

**Status:** accepted in this implementation.

## Context

Worker delivery can be repeated after a crash or lost acknowledgement. A queue lease does not atomically commit an external side effect.

## Decision

Use transactional SQL outbox intent, at-least-once BullMQ execution, a stable receipt idempotency key at an explicitly idempotent provider boundary, and inspectable dead letters.

## Consequences

Without the provider contract, duplicates after ambiguous acceptance remain possible. The SQL-backed provider simulator demonstrates that contract; it is not an integrated SMTP provider.
