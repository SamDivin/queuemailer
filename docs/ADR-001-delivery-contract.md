# ADR 001 — Delivery Contract

**Status:** accepted in this implementation.

## Context

Worker delivery can be repeated after a crash or lost acknowledgement. A queue lease does not atomically commit an external side effect.
