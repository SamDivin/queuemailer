# Runbook: queuemailer

## Local development

Node 22 recommended (minimum 20.19). `npm ci`, `npm run typecheck`, `npm run build`, `npm start`. Build writes `web-export/`; restart after rebuild so CSP hashes and exported HTML match. Service binds 0.0.0.0:4031 and `/apps/queuemailer/`. Browser resources/APIs are relative to the same service/subpath; no external fonts/CDNs are required.

## Data and authentication

Without DATABASE_URL, PGlite holds the preview data in memory. DATABASE_PATH may specify writable local storage. PostgreSQL mode uses an owner-backed demo schema bootstrap; a reviewed owner-migration/restricted-runtime split is a production prerequisite, not implemented here. This differs from TenantVault's actual restricted-login deployment boundary.

Seeded identities: sam and ines, password `demo-progress2023`. Set DEMO_PASSWORD before first identity seed; changing it does not rotate persisted password hashes. Scrypt-hashed passwords, opaque one-hour sessions, HttpOnly/SameSite cookies or explicit mobile bearer tokens. Mutation role, Origin and CSRF-header checks apply. In production the demo provider requires an explicit DEMO_AUTH_ENABLED=true opt-in; this does not make it a production identity provider.

The aggregate workbench keeps only two heavy databases alive. Eviction discards in-memory data/sessions. No durable-hosting claim is made for that preview.

## Verification

`npm test` runs the local suite. `ADMIN_DATABASE_URL=postgresql://admin:password@localhost:5432/postgres npm run test:postgres` creates/drops an isolated random database. The admin needs CREATE/DROP DATABASE only for provisioning. Never use production databases. SERIALIZABLE PostgreSQL callbacks retry serialization/deadlock failures; stale application revisions are still rejected.

Set REDIS_URL=redis://localhost:6379 and QUEUE_NAMESPACE=queuemailer-local for the actual BullMQ pipeline. The app hosts the API, 1-second outbox poller and worker (concurrency 3). Three attempts use exponential backoff, default base 1000ms; tests use 30ms. Stable job IDs combine outbox ID and retry generation. Different app datasets must use different namespaces. The default namespace hashes DATABASE_URL or DATABASE_PATH; never expose raw connection credentials in a key.

The no-Redis preview performs explicit dispatch with short local retries. It is labelled portable and does not impersonate BullMQ. A real PostgreSQL + BullMQ + Redis 8.0.2 run is separately executed with the same provider-failure scenarios.

The provider inbox is an SQL-backed idempotent contract simulator; only @example.test recipients are accepted. The operator can simulate outages/ack loss, dispatch and recover dead letters. A member can record/read only their own receipt; operator dispatch/retry is global administration. No external emails are sent. The preview HTML is authenticated, escaped by React, sandboxed and served with restrictive CSP.

Completed/failed Redis jobs are retained to preserve inspection/deduplication; an explicit production retention policy is needed to avoid unbounded growth. SQL remains the durable intent authority; Redis must be private with suitable persistence/availability. Provider idempotency retention, real adapters, delivery observability/metrics, alerting, bounded dispatch concurrency/locks across multiple dispatcher processes and kill-at-every-instruction fault testing are future deployment work. The current tests simulate ack loss and gracefully stop/recreate the pipeline before enqueue; they do not SIGKILL a worker mid-provider request.

The API bootstrap runs DDL under the demo DB connection. Migration serialization/restricted runtime, graceful network-outage startup limits and production IdP remain gates. Redis auto-dispatch errors are held in a bounded in-memory diagnostic list, not a durable monitoring platform.

## Deployment gates

Container manifests are supplied but containers have not been executed. Production identity, secrets/TLS, migration review, monitoring, resource limits, retention, backup/restore, load/security review and physical-device checks remain deployment-specific work. Node advisory snapshots are dependency checks, not security certification. No production users, uptake, uptime/SLA or external-provider certification is claimed.
