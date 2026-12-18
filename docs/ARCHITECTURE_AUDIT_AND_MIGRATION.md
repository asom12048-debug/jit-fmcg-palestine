# Zawada architecture audit and incremental migration

Status: initial repository-level review, not a full security audit or a verified test run.
Baseline: `d509b0befb8619072a7a56964b1fb7be347af0a9`.

## Evidence reviewed

- `package.json`: Next.js 15, React 19, Prisma 7, PostgreSQL, Zod, Vitest, Playwright, verification scripts.
- `src/app`: UI route groups `(admin)`, `(auth)`, `(driver)`, `(retailer)`, plus `api` handlers.
- `src/lib`: many business functions, database helpers, API helpers, auth, pricing, accounting, inventory and delivery logic in one flat directory.
- `src/contracts/api.ts`: API schema/contract entry point.
- `src/lib/inventory-domain.ts`: pure inventory state transitions and invariant checks.
- `src/app/api/orders/route.ts`: request authentication, parsing, orchestration, pricing, database transaction, reward redemption, response serialization and GET queries all in one route module.
- `docs/SCOPE_AND_OWNERSHIP_INVENTORY.md`: explicit release NO-GO and unassigned deployment/security owners at the documented baseline; deployment readiness requires separate verification.

## Findings and risk priority

| Priority | Finding | Evidence | Suggested response |
| --- | --- | --- | --- |
| P1 | HTTP and business/application/database concerns are coupled in order creation | `src/app/api/orders/route.ts` | Extract an order application use case, a repository boundary and response mapper; keep route as HTTP adapter. |
| P1 | Release readiness is not established by repository documentation | `docs/SCOPE_AND_OWNERSHIP_INVENTORY.md` | Do not claim production-ready; verify staging controls and assign owners separately. |
| P1 | Order transaction contention and idempotency behavior need explicit concurrency tests | `src/app/api/orders/route.ts` | Test same-key replay/conflict, simultaneous order requests, spending/cooldown limits and reward redemption; evaluate bounded P2034 retries without changing business semantics. |
| P2 | Shared `src/lib` has mixed responsibilities and weak discoverability | `src/lib` listing | Incrementally relocate by feature and layer; avoid a big-bang rewrite. |
| P2 | Boundary enforcement is not evident from reviewed files | file structure and scripts | Add dependency rules and CI checks after mapping imports. |
| P2 | Data access is directly referenced from HTTP order handler | `src/app/api/orders/route.ts` | Isolate persistence operations behind application-level interfaces or repositories where justified. |
| P3 | Existing domain isolation is inconsistent | `src/lib/inventory-domain.ts` compared with order route | Reuse the inventory-domain approach for orders, accounting and delivery. |

These are architecture findings based on sampled files, not assertions that every endpoint has the same problems.

## Target architecture: modular monolith, feature-first

```text
src/
  app/                         # Next.js pages/layouts and thin HTTP route adapters only
  components/                  # shared UI primitives; feature UI may live in modules
  modules/
    orders/
      domain/                  # pure rules, value objects, domain errors
      application/             # use cases, transaction orchestration, ports
      infrastructure/          # Prisma repository adapters and persistence mapping
      presentation/            # request/response mapping and feature UI as needed
    inventory/
    accounting/
    delivery/
    catalog/
    identity/
  shared/
    kernel/                    # money, time abstractions, shared domain types
    infrastructure/            # Prisma client, logging, config
    http/                      # API response/error helpers
  contracts/                   # stable externally visible schemas
```

Dependency rule: `app` -> `application` -> `domain`; `infrastructure` implements ports defined by `application` or `domain`. Domain must not import Next.js, Prisma, React or HTTP objects. Cross-module calls go through explicit application APIs; no direct access to another module's persistence internals. Shared abstractions must remain small.

## First vertical slice: orders

1. Baseline and add integration tests for `GET /api/orders` and `POST /api/orders`: authentication/roles, response payload and statuses, idempotency replay/conflict, duplicate product, inactive store, daily limit, cooldown, spend cap, redemption, and concurrent requests.
2. Extract `orderSelect` and `serializeOrder` into an orders presentation/infra mapper with identical wire format.
3. Extract order pricing into a pure domain function with deterministic money rounding tests.
4. Extract `createOrder` application use case, passing authenticated actor and validated input, without Request/Response objects.
5. Move Prisma transaction and queries into an orders infrastructure adapter; preserve Serializable isolation, atomic redemption and existing idempotency behavior.
6. Make `route.ts` a thin adapter: authorize, parse, call use case, map response/errors.
7. Add import-boundary lint rules and CI verification after migration.

## Acceptance criteria

- Public URLs, authorization decisions, HTTP status codes, response shape, financial totals, and idempotency behavior unchanged.
- Domain layer has no imports from `next`, `react`, `@/lib/prisma`, or generated Prisma client.
- Route handlers do not contain direct Prisma queries or financial calculations.
- Integration and concurrency tests pass against PostgreSQL, plus typecheck, lint, unit tests, build and relevant Playwright tests.
- No migration to microservices or database schema change is required for this first slice.
- No release GO until staging/security/ownership evidence is independently verified.

## Next audit expansion

Inventory all route handlers and module imports; identify cyclic dependencies, oversized files, duplicate validation, inconsistent auth enforcement, transaction boundaries, N+1 queries, and missing coverage. Record concrete path/line evidence and test outcomes before changing additional modules.
