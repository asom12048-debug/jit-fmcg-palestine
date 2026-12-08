# Dependency security policy

This policy defines the automated dependency gate for Issue #23.

## Required CI checks

1. Production dependencies must have no known high or critical vulnerabilities according to `npm audit`.
2. The complete dependency tree, including development dependencies, must have no known critical vulnerabilities according to `npm audit`.
3. The audit runs from `package-lock.json` after a clean `npm ci`.
4. Audit failures block merge. Exceptions must not be implemented with `continue-on-error`.

## Exception process

A temporary exception requires all of the following evidence:

- affected package and advisory identifiers;
- why a patched compatible version cannot yet be used;
- documented exposure and compensating controls;
- named owner;
- expiry date;
- tracking issue linked to Issue #23;
- approval from the security owner.

Expired exceptions block release.

## Remediation expectations

- Critical findings are release blockers.
- High findings in production dependencies are release blockers.
- Dependency upgrades must update `package-lock.json` and pass lint, typecheck, tests, production build, and the dependency audit.
- Major framework upgrades require targeted regression coverage for authentication, routing, middleware, API endpoints, Arabic layouts, and RTL behavior.

## Evidence

Each release candidate must retain links to the dependency-audit check, the commit SHA, the lockfile diff, and any approved unexpired exception.