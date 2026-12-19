# Inventory bounded context: foundation

## Status
Domain rules, public contracts and an application transaction port only. No database adapter, migrations, API routes or Orders integration are included. Do not treat this as a live stock ledger.

## Ownership proposal
Inventory will own on-hand quantities, reserved quantities and reservation lifecycle per stock item and warehouse. Orders requests reservations through versioned contracts, and must not directly mutate Inventory's persistence tables. Final ownership and existing warehouse schema compatibility require review before integration.

## Invariants
- Quantities are non-negative safe integers in the smallest stock unit.
- `0 <= reserved <= onHand`; `available = onHand - reserved`.
- Reserving cannot exceed available stock; releasing/committing cannot exceed reserved stock.
- Reservation and stock updates must be atomic, with unique reservation and idempotency keys.
- Concurrent reservations must serialize or retry the complete transaction with bounded attempts.
- A retry must not duplicate stock movements or publish side effects from within a retried transaction.

## Integration gates before production
1. Inventory repository adapter with row locking or equivalent concurrency guarantees, plus unique constraints.
2. Map existing stock and warehouse schemas without destructive migrations; backfill and rollback plan.
3. PostgreSQL concurrency, duplicate-request, rollback and oversell tests.
4. Release/commit lifecycle use cases with durable state transitions and audit trail.
5. Contract compatibility and authorization tests, observability, and reconciliation against existing Orders flows.
6. Green CI on final commit and dependency PRs merged in order.

No direct changes to existing Orders, accounting, cashback, or warehouse records are made in this PR.
