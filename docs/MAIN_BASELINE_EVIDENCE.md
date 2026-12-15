# Main baseline evidence after PR #55

## Release decision

**NO-GO remains in force.** This record does not authorize a production release. Production launch remains blocked until the mandatory gates in issue #23 are satisfied with reviewable evidence.

## Candidate revision

- Branch: `main`
- Commit: `cf94b5806883d4d0c770092483bc9ea348e2893d`
- Source change: merge of PR #55, `fix: establish ESLint baseline`

All evidence added to this record must refer to this exact commit or explicitly name a newer replacement commit.

## Dependency baseline

The manifest at the candidate revision records:

- `next@15.5.7`
- `next-auth@5.0.0-beta.30`
- `eslint@9.39.1`
- `eslint-config-next@15.5.7`
- `@eslint/eslintrc@3.3.1`

The Next.js security-upgrade work and the next-auth stability decision remain open release blockers under issues #23 and #28.

## Reproducible CI baseline

The repository workflow `.github/workflows/ci.yml` defines the following checks on pushes and pull requests:

1. Full-history Gitleaks scan.
2. Locked dependency installation with `npm ci`.
3. Prisma Client generation and fingerprint verification.
4. Coverage enforcement and unit/API coverage.
5. Database migrations and the historical Cashback backfill test.
6. TypeScript checking.
7. Production build.
8. Playwright desktop and mobile Chromium tests.
9. PostgreSQL-backed browser E2E tests.

PR #55 recorded successful checks for ESLint, verify, Gitleaks, CodeQL, PostgreSQL migration/regression checks, production-readiness gates, and visual regression before merge.

## Evidence still required on `main`

Do not mark issue #26 complete until all of the following are attached for commit `cf94b5806883d4d0c770092483bc9ea348e2893d`, or for a documented newer replacement commit:

- [ ] URL for the `build-and-api-tests` run on `main`.
- [ ] Result for locked dependency installation.
- [ ] Result for typecheck.
- [ ] Result for unit/API tests and coverage.
- [ ] Result for production build.
- [ ] Result for the full-history Gitleaks scan.
- [ ] Any failed, cancelled, or skipped steps explicitly recorded.
- [ ] Sanitized review confirming CI output does not expose secrets.
- [ ] Manifest and lockfile linked to the same commit.

## Scope and ownership inventory still required

Issue #27 remains open. The following must be documented without secret values or connection strings:

- Sensitive endpoints and authentication flows.
- Application roles and authorization boundaries.
- Financial events and state transitions.
- Deployment environments and system owners.
- PostgreSQL runtime and migration roles.
- Required secret names and the owner responsible for each environment.

## Evidence rules

- Never include passwords, tokens, cookies, private keys, or connection strings.
- Redact customer and personal data from logs and screenshots.
- Link every claim to a commit, pull request, CI run, provider setting, or sanitized test report.
- A successful repository check is not evidence that staging or production infrastructure is configured.
- Replacing the candidate commit requires updating this document and rerunning the applicable evidence collection.
