# Architecture: durable intent, duplicate-safe acceptance

A receipt command is authenticated and strictly validated. A transaction locks the authenticated actor for actor/key serialization, checks the payload digest, inserts the receipt and outbox, and commits the replay response. A rollback removes all three.

The dispatcher reads nonterminal intents and enqueues a stable outbox/generation job. This is an at-least-once bridge, not an atomic Redis/PostgreSQL transaction. Repeated adds share a job ID. Workers call the provider with receipt identity; the simulator uses a SQL UNIQUE key independent of BullMQ job leases. If acceptance succeeds but acknowledgement is lost, the retry observes that same provider acceptance rather than adding a second one.

Exhaustion marks DEAD; periodic dispatch reconciliation also notices a retained failed Redis job. An operator increments the generation to retry a dead letter. Receipt/provider identity does not change. DELIVERED is terminal under ordinary worker updates. A replacement pipeline recovers committed-before-enqueue intent.

The provider's contract is essential: normal SMTP without provider deduplication cannot make ambiguous retries duplicate-safe. SQL simulator acceptance is not proof of real inbox delivery. [Delivery ADR](ADR-001-delivery-contract.md) · [Runbook](OPERATIONS.md).
