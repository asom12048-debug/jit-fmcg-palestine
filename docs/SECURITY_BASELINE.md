# Security baseline

This application targets OWASP ASVS 5.0 Level 2 for application and API controls.

## Enforced in code

- Strict shared Zod contracts for API envelopes and order input.
- Central same-origin API client with timeout, response validation, request IDs, and typed errors.
- JSON 401/403 responses for protected API routes instead of browser redirects.
- Role checks in middleware and handler-level authorization for sensitive operations.
- Security headers, CSP, HSTS in production, frame blocking, MIME sniffing protection, and restrictive permissions policy.
- Gitleaks, CodeQL, dependency updates, TypeScript, unit/API tests, production build, and desktop/mobile Playwright checks.

## Required deployment controls

- Store production secrets only in the deployment secret manager.
- Use a least-privilege PostgreSQL role and require TLS.
- Place distributed rate limiting at the edge or shared data store for authentication and mutations.
- Enable branch protection requiring Gitleaks, CodeQL, and verify checks.
- Enable encrypted backups and complete a documented restore drill.
- Centralize structured security logs and alert on authentication, authorization, payment, stock, and administrative anomalies.
- Require MFA for administrative and accounting roles.

## Authorization rule

Every protected handler must verify authentication, role, resource ownership, permitted state transition, and writable fields. Middleware is defense in depth and is not the sole authorization boundary.
