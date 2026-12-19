# Domain generator (separate stacked PR)

Run `node scripts/generate-domain.mjs sample-domain` from the repository root. The command refuses invalid names and existing domains, and never modifies Orders. Run `node --test scripts/generate-domain.test.mjs` for its isolated fixture tests.

The scaffold creates a documented domain boundary, application/infrastructure/presentation guidance, and a minimal public type contract. It intentionally does **not** generate business behavior, Prisma models, migrations, routes, or empty TypeScript implementations. Add these only after bounded-context ownership and invariants are reviewed.

Before merging a new domain: document its owner, add use cases and ports, prove domain purity and contract compatibility, test transaction/idempotency/security requirements, and run the All-module Architecture Gate and full CI. A generated skeleton is not production-ready functionality.
