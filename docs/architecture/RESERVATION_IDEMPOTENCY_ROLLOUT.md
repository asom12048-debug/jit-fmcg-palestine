# Reservation idempotency hardening: staged rollout

The canonical SHA-256 fingerprint helper and regression tests are now available. This does **not** yet enforce persisted replay identity in the Prisma adapter.

## Required wiring before production
1. Store the canonical fingerprint in a durable, uniquely associated reservation identity record inside the same Serializable transaction as fulfillment and stock movements. Prefer a dedicated unique `(tenant, idempotencyKey)` record and an immutable fingerprint field, introduced in a separately reviewed migration. Never use prefix-only movement keys as the sole replay proof.
2. For a replay, load the persisted fingerprint and current order snapshot, compare both with the request identity, verify fulfillment and ledger reconciliation, then return `already_reserved` without writes. A changed actor, warehouse, key, order item, product or quantity must conflict.
3. Protect concurrent identical keys and cross-order key reuse with a database uniqueness constraint. Retry only serialization failures, not identity conflicts.
4. Test exact replay, altered payload, two concurrent identical requests, concurrent different payloads with one key, and failures between identity insert and stock movement; verify rollback and no duplicate ledger entries.
5. Keep the existing Orders route as the sole production writer until migration, CI and code-owner review are complete.
