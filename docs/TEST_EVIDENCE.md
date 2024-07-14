# Verification record

10 pipeline cases × 2 backends = 20 integration executions.

## Executed locally

- Standalone `npm ci`, TypeScript checks and **Next.js 16.5.0** production exports passed for all three Q3 apps. This final check used each repository's own installed/locked dependencies, not only ancestor node_modules.
- [Browser verification](evidence/browser-verification.json): **18/18 checks**, zero page exceptions and zero CSP errors. The aggregate includes all three projects; it is not 18 cases for this one repository.
- 360px checks assert no document overflow/clipped headings in each application, not merely screenshot generation.
- PostgreSQL 17.12 + actual Redis 8.0.2/BullMQ were executed for QueueMailer; LoanSchedule API cases use PostgreSQL separately from pure engine cases. SQL simulator provider only; no real email integration.
- Quarter total: **30 backend-specific executions + 8 pure engine cases = 38 scoped automated executions**. Actual runner output additionally contains the 8 pure cases repeated under the PostgreSQL command (46 executions if counting that rerun).
- Root + all 33 mounted applications: **34/34 HTTP checks**; **4/4 LRU/socket regressions**.
- Root and each application Node advisory snapshot: zero known findings when checked. This excludes an isolated, discarded historical Lighthouse tool dependency tree, not app runtime dependencies. Neither an advisory nor pattern scan is a security certification.
- GitHub Actions workflows are supplied, **not executed on a remote repository**. No fake green CI badge is used.

## Fault and financial evidence

[Local tests/builds](evidence/local-tests-builds.log) · [Actual PostgreSQL/Redis tests](evidence/postgres-redis-tests.log). Queue tests cover rollback, outage exhaustion/recovery, transient recovery, lost acknowledgement, repeated dispatch, pipeline recreation before enqueue, authorization and HTML escaping. They do not forcibly SIGKILL a worker mid-request. Loan engine tests include 500 deterministic schedules plus exact known totals, rounding ties, due-date clamps, partial/early repayment and allocation conservation.

## Not exercised

Containers, physical devices, production identities, real providers, independent load/security/compliance review. The deployment and financial/provider assumptions are listed in [operations](OPERATIONS.md).
