# Runbook: queuemailer

## Local development

Node 22 recommended (minimum 20.19). `npm ci`, `npm run typecheck`, `npm run build`, `npm start`. Build writes `web-export/`; restart after rebuild so CSP hashes and exported HTML match. Service binds 0.0.0.0:4031 and `/apps/queuemailer/`. Browser resources/APIs are relative to the same service/subpath; no external fonts/CDNs are required.

## Data and authentication

Without DATABASE_URL, PGlite holds the preview data in memory. DATABASE_PATH may specify writable local storage. PostgreSQL mode uses an owner-backed demo schema bootstrap; a reviewed owner-migration/restricted-runtime split is a production prerequisite, not implemented here. This differs from TenantVault's actual restricted-login deployment boundary.

Seeded identities: sam and ines, password `demo-progress2023`. Set DEMO_PASSWORD before first identity seed; changing it does not rotate persisted password hashes. Scrypt-hashed passwords, opaque one-hour sessions, HttpOnly/SameSite cookies or explicit mobile bearer tokens. Mutation role, Origin and CSRF-header checks apply. In production the demo provider requires an explicit DEMO_AUTH_ENABLED=true opt-in; this does not make it a production identity provider.

The aggregate workbench keeps only two heavy databases alive. Eviction discards in-memory data/sessions. No durable-hosting claim is made for that preview.

## Verification
