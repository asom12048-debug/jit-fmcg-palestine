# NULL-lot production preflight: evidence and sign-off

## Scope
The `scripts/null-lot-preflight.mjs` tool executes a single `REPEATABLE READ READ ONLY` PostgreSQL snapshot and checks duplicate NULL-lot balance and allocation identities and related stock movement groups. It never updates data or creates indexes. Use a database account granted SELECT only, with a short-lived credential. Do not place the connection URL in command arguments or CI logs.

## Evidence to capture
- Database environment identifier (non-secret), PostgreSQL major version and audit timestamp.
- JSON summary: `balanceDuplicateGroups`, `allocationDuplicateGroups`, `affectedMovementGroups`, `preflightPassed`.
- For nonzero duplicate groups, retrieve detailed identifiers **only** in an access-controlled workspace with `NULL_LOT_AUDIT_INCLUDE_IDENTIFIERS=true`. Do not post that output in public PR comments or shared CI logs.
- Owner-reviewed reconciliation of stock balances, versions, signed movements, reserved/picked quantities and fulfillment history. Zero duplicate groups alone is not proof of reconciliation.
- Sanitized production-like restored database rehearsal, concurrency evidence, index validity, locking/rollback review, and code-owner/database-owner approvals.

## Release decision
A passing fresh CI rehearsal proves only that the proposed indexes and concurrent uniqueness regression work on disposable fixtures. A passing read-only preflight proves only that the queried snapshot had no duplicate NULL-lot identities and used PostgreSQL >=15. Neither automatically approves a production migration. Keep PR #107 Draft until separate migration and deployment approvals, dependency order and canary/rollback plan are complete.

## Failure behavior
The preflight exits nonzero if duplicate groups exist or PostgreSQL is below 15. Connection/query errors also fail the audit. Never merge or delete duplicate records automatically; escalate for manual data-owner reconciliation.
