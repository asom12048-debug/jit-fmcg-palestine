# Security implementation notes

## Shared contracts

Frontend and backend share strict Zod schemas from `src/contracts/api.ts`. Request objects reject unknown fields. API responses use a discriminated envelope with a UUID request ID.

## API client

Use `apiRequest` from `src/lib/api-client.ts` for browser calls. It enforces same-origin credentials, JSON content negotiation, a 15-second default timeout, schema validation, and typed errors.

## Authorization

Protected APIs return JSON 401/403 envelopes. Handlers must still call `requireRole` and constrain database queries by ownership. Middleware is defense in depth only.

## Browser protections

Global response headers include CSP, HSTS in production, frame blocking, MIME sniffing protection, a restrictive permissions policy, and origin isolation.

## Automated security

Gitleaks scans repository history. CodeQL analyzes JavaScript and TypeScript on push, pull requests, and a weekly schedule. Dependabot proposes npm and GitHub Actions updates weekly.

## Deployment boundary

Distributed rate limiting, MFA enforcement, centralized security logs, encrypted backups, restore drills, and edge/WAF policy require production infrastructure and cannot be guaranteed by application source alone.
