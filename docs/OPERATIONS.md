# Runbook: queuemailer

## Local development

Node 22 recommended (minimum 20.19). `npm ci`, `npm run typecheck`, `npm run build`, `npm start`. Build writes `web-export/`; restart after rebuild so CSP hashes and exported HTML match. Service binds 0.0.0.0:4031 and `/apps/queuemailer/`. Browser resources/APIs are relative to the same service/subpath; no external fonts/CDNs are required.

## Data and authentication
