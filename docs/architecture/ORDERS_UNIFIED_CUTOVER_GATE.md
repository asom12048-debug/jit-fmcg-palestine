# Orders unified reservation route cutover

The unified Orders route adapter is available behind `ORDERS_UNIFIED_RESERVATION_ENABLED=true`. It uses the persisted identity adapter and one Serializable transaction. It does not silently retry using the legacy writer after a unified-path failure. Default remains legacy.

Before enabling the flag in any deployed environment: apply the reviewed ReservationIdempotency migration; reconcile legacy fulfillments; pass the dedicated PostgreSQL full-flow CI gate, concurrent full-flow replay tests, and end-to-end PICK/LOAD parity; approve code-owner/security review; establish a single-writer rollback plan. Never enable on production simply because the module exists.
