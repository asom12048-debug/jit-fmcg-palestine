# PR #107 final engineering release gate

## Verified engineering evidence
- GitHub check runs on HEAD `6439bf3fdca590515e23cdba9cd2cf94b529a5f6`: 44 reported completed with success, including `verify`, `Unified idempotency full flow / PostgreSQL`, `NULL lot migration rehearsal / disposable PostgreSQL`, `Five repetitions`, CodeQL and Gitleaks.
- The NULL-lot rehearsal is on a **fresh disposable** PostgreSQL 16 database, not a sanitized production restore or production itself.
- The Orders unified reservation writer remains behind `ORDERS_UNIFIED_RESERVATION_ENABLED=true` and must not be enabled without a migration/cutover approval.

## Merge gate: no inferred approval
- [ ] Confirm the exact final HEAD SHA and rerun all required CI after any further changes or rebases.
- [ ] Resolve stacked PR dependencies (#97, #104, #105, #106) and rebase #107 on the approved base.
- [ ] Obtain independent code-owner and security review; review requests are not approvals.
- [ ] Verify FEFO, multiple lots/locations, blocked and expired lots, stock movement references, operation key collisions, and reserve/PICK/LOAD parity on representative fixtures.
- [ ] Obtain an approved migration/reconciliation strategy for persisted reservation identities and legacy fulfillments.
- [ ] Complete read-only NULL-lot preflight against the intended database, reconcile any duplicate groups and movement ledger, and record warehouse/data-owner signoff.
- [ ] Rehearse NULL-lot index creation and rollback on a sanitized production-like restored database. A fresh CI database is insufficient.

## Deployment gate (separate from merge)
- [ ] Approved, reviewed migration PR and database change window.
- [ ] Confirm single-writer routing and feature flag default-off behavior.
- [ ] Record baseline stock reconciliation and observable counters for reservation failures, retries, replay conflicts, and inventory drift.
- [ ] Define canary scope, on-call owner, stop criteria, and rollback procedure; rehearse rollback without dual writes.
- [ ] Verify post-canary stock, allocations, movements, and order state consistency before expanding rollout.

## Decision
**HOLD**: green CI is necessary but not sufficient. Do not merge, deploy schema proposals, auto-reconcile inventory, or enable production unified Orders until all applicable approvals and evidence are recorded.
