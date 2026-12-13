# Security policy

## Supported versions

Only the current `main` branch and the latest production deployment receive security fixes.

## Reporting a vulnerability

Do not open a public issue containing exploit details, credentials, personal data, or production URLs. Use GitHub private vulnerability reporting for this repository. Include the affected route or component, reproduction steps, impact, and a minimal proof of concept.

## Deployment requirements

- Store `AUTH_SECRET`, `DATABASE_URL`, and deployment credentials only in the deployment platform's encrypted secret store.
- Rotate credentials immediately after suspected exposure and invalidate active sessions when authentication secrets change.
- Run `npm ci`, `npm audit --omit=dev --audit-level=high`, the test suite, CodeQL, and secret scanning before deployment.
- Keep production dependencies and the lockfile synchronized and reviewed.
- Enforce HTTPS at the edge and restrict database network access to the application runtime and migration jobs.

## Rate limiting

The middleware provides a conservative per-instance safety net for authentication and mutating API requests. Production deployments with multiple instances must also enforce distributed rate limits at the CDN, WAF, reverse proxy, or a shared data store.
