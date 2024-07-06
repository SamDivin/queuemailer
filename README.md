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
