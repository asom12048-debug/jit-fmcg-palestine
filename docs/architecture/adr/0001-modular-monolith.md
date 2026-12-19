# ADR 0001: Modular monolith with inward dependencies

Status: Proposed for incremental adoption

## Context
Zawada must support additional business domains without creating dependency cycles or weakening financial and inventory invariants. Orders already has a targeted architecture gate, but one gate does not establish compliance for the entire repository.

## Decision
Retain one deployable application. Organize business capabilities into bounded contexts with inward dependencies: domain is framework-independent; application defines ports; infrastructure implements them; presentation orchestrates entry points. Other modules interact only through explicit public contracts. Enforce this through automated graph checks and integration tests.

## Consequences
- New contexts can be developed and tested independently without immediate microservices complexity.
- Boundary changes require public contract review and compatibility tests.
- Existing code will be migrated incrementally; the target layout does not certify current compliance.
- CI must fail closed on unresolved imports, dependency cycles, forbidden transitive edges, and unscanned modules.

## Rejected alternatives
- Big-bang rewrite: high regression risk for financial and delivery workflows.
- Immediate microservices: adds operational and distributed-transaction complexity before boundaries are proven.
- Folder-only reorganization: gives no enforceable architecture guarantees.

## Acceptance criteria
A newly added sample domain can be generated, compiled, tested and included in boundary checks without modifying the internals of Orders. All required CI checks pass on the final commit.
