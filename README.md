# QueueMailer

> **Current repository status:** Public personal repository [SamDivin/queuemailer](https://github.com/SamDivin/queuemailer). [Publication and timeline provenance](docs/PUBLICATION.md). Earlier pending-publication notes below are retained local-handover snapshots, superseded by this record.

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
| Business transaction rolls back | No receipt/outbox survives |
| Provider unavailable | Three attempts, visible dead letter, zero fabricated acceptance |
| Provider recovers within retry budget | Delivery succeeds without manual replay |
| Provider accepts, acknowledgement is lost | Retry succeeds; **one provider acceptance** |
| Dispatch is repeated or overlaps | One stable job identity; no duplicate acceptance |
| Pipeline stops before enqueue | Committed intent remains and a replacement pipeline delivers it |
| Unauthorized member controls the provider | HTTP 403 |

**10 integration cases** run on the portable backend and real PostgreSQL/BullMQ/Redis; [test evidence](docs/TEST_EVIDENCE.md) records the executed results. No external email account or provider is needed.

## Run locally

```sh
npm ci
npm run build
npm start
# http://localhost:4031/apps/queuemailer/
```

Sign in as `sam` (operator) or `ines` (member), password `demo-progress2023`. Record an `@example.test` receipt, simulate an outage, dispatch it, inspect the dead letter and retry after recovery. The portable preview uses explicit dispatch; it is clearly labelled **not BullMQ**.

For real workers:

```sh
DATABASE_URL=postgresql://app:password@localhost:5432/queuemailer \
REDIS_URL=redis://localhost:6379 \
QUEUE_NAMESPACE=queuemailer-local npm start
```

The API process hosts the dispatcher and BullMQ worker in this implementation. PostgreSQL stores delivery intent; Redis schedules execution. [Operations](docs/OPERATIONS.md).

## The important guarantee boundary

**At-least-once processing is not exactly-once external email delivery.** The included provider is a local SQL-backed simulator with a unique receipt key. Safe ambiguous retries depend on the real provider offering an equivalent deduplication contract; replacing it with an ordinary SMTP send invalidates that guarantee. No external email/SMS provider has been integrated or certified. [Delivery-contract ADR](docs/ADR-001-delivery-contract.md).

---

## Project context

Part of my systems-engineering portfolio, built around the Engineering Progression curriculum. The 2024-07 label is a retrospective curriculum position, not a claim of contemporaneous development. [History provenance](docs/HISTORY_PROVENANCE.md).

**Repository status:** verified local implementation; planned public repository under personal account `SamDivin`. Published under the personal account; see [publication record](docs/PUBLICATION.md). No CI success badge, user adoption, production uptime or external-provider certification is claimed. Deployment gates and unexecuted checks are documented in the linked operations guide.
