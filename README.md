# QueueMailer

**Commit the receipt. Deliver the promise. Recover without duplicating the side effect.**

NestJS · BullMQ · Redis · React Email  
Designed and engineered by **Kwitonda Sam Divin** · Kigali, Rwanda

[Architecture](docs/ARCHITECTURE.md) · [Verification](docs/TEST_EVIDENCE.md) · [Operations](docs/OPERATIONS.md)

![QueueMailer: actual interactive application screenshot](docs/media/workspace.webp)

## Why I built it

A receipt should not disappear because an email provider was unavailable when the transaction completed. Conversely, a worker retry must not send a second receipt just because the provider accepted the first one but its acknowledgement was lost.

I built QueueMailer around those two failure windows: a **transactional outbox** makes delivery intent durable, and a **stable provider-side idempotency key** makes ambiguous retries safe under an explicit provider contract.

## Engineering highlights

- **Atomic business intent.** Receipt, outbox row and command replay record commit together; rolled-back transactions produce no deliverable notification.
- **Actual BullMQ workers.** Redis-backed jobs use stable generation IDs, three attempts and exponential backoff. Completed/failed jobs remain inspectable.
- **Visible failure handling.** Exhausted deliveries become dead letters; operator recovery starts a new generation without changing the receipt identity.
- **Ambiguous-outcome simulation.** The local provider can accept a receipt and lose the acknowledgement. Retries reuse the same unique receipt key.
- **React Email templates.** Escaped user content, dark-mode CSS, a sandboxed authenticated HTML preview and local-only delivery evidence.

```mermaid
flowchart LR
  A[Authenticated receipt command] --> B[PostgreSQL transaction]
  B --> C[Receipt]
  B --> D[Durable outbox]
  D --> E[BullMQ / Redis]
  E --> F[Worker + exponential retry]
  F --> G[Idempotent provider contract]
  F --> H[Inspectable dead letter]
  H --> E
```

## Failure cases I verify

| Scenario | Required result |
|---|---|
