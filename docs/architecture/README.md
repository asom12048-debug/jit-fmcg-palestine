# Zawada modular architecture foundation

## Goal
Keep Zawada deployable as one application while allowing new bounded contexts to be introduced without coupling their internal models, persistence, or UI to existing contexts. This is a target architecture, not a claim that all modules have been migrated.

## Module structure
Each new module under `src/modules/<name>/` should own `domain/`, `application/`, `infrastructure/`, `presentation/`, `contracts/`, and a deliberately small `index.ts` public API. Do not create directories without a use case. Existing modules migrate incrementally, with behavior-preserving changes in separate PRs.

## Dependency direction
- `domain`: pure business rules and domain types. No Next.js, React, Prisma, database, network, or imports from other layers.
- `application`: use cases and ports; depends on its domain and stable shared primitives only. No infrastructure, presentation, or Prisma imports.
- `infrastructure`: implements application ports; may depend on domain/application and external adapters.
- `presentation`: maps HTTP/UI requests to use cases; must not own financial or inventory decisions.
- `contracts`: explicit versionable messages/DTOs exposed to other contexts; never export ORM entities.
- Cross-context imports: use only the other module's documented public API or contracts, never its internal directories. Avoid cycles between contexts.
- `shared`: only stable, business-neutral primitives. Never move domain-specific rules into shared merely to silence a boundary error.

## Financial invariants
- One owner for each financial decision and ledger mutation.
- Order creation, collection, cashback and stock transitions must preserve atomicity and idempotency.
- Use decimal-safe calculations; never replace financial Decimal operations with floating-point shortcuts.
- Serialization/deadlock retries restart the complete transaction, with bounded attempts and no external side effects inside retried work.
- Assert duplicate requests do not duplicate ledger entries; assert balances and rollback after failures.
- Test data must use disposable local databases or isolated schemas with fail-closed cleanup. Never run destructive fixture cleanup on production or shared environments.

## Architecture fitness gates
Every PR must run: clean dependency install, Prisma generation, lint, typecheck, architecture graph checks (direct/transitive/dynamic/circular), unit tests, PostgreSQL integration and concurrency tests, security scans, production build, and browser E2E shards. Do not bypass a failed gate. Any new module must be included in architecture scanning; no unexamined module is accepted.

## Definition of done for a new domain
1. Document bounded context, ownership of data, and public contracts.
2. Implement a domain use case without framework dependencies.
3. Supply ports and infrastructure adapters; compose them at the edge.
4. Add contract, domain, integration, and security tests including failure paths.
5. Add the module to architecture scanning and prove no forbidden edges or cycles.
6. Verify backward compatibility, migrations, idempotency and observability where applicable.
7. Obtain successful CI on the final commit before merging.

## Rollout
1. Stabilize the existing Orders architecture gate and failing integration tests in PR #105.
2. In a separate PR, generalize the graph scanner from Orders to every module and add positive/negative fixture tests for its rules.
3. In another PR, add a tested domain scaffolding command; do not generate empty modules by default.
4. Move Inventory, Delivery, Accounting and other contexts incrementally, one behavioral boundary at a time.
5. Maintain an ADR for exceptions and a migration compatibility plan for every persistence change.

## Non-goals
No forced microservice split, no broad database rewrite, no disabling security/financial checks, and no mass relocation of code solely for folder symmetry.
