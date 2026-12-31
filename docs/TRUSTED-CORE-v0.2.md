# TELEPORA Trusted Core v0.2

This branch begins Stage 1 of the product plan: durable identity and the first database-backed social workflows.

## Included

- PostgreSQL migration for accounts, profiles, opaque sessions, follows, posts, comments, reactions, bookmarks, reports and audit events.
- Registration and login using Node.js scrypt password hashing (N=32768, r=8, p=1), salted per password.
- Opaque random session tokens; only SHA-256 token digests are stored in PostgreSQL.
- HttpOnly, SameSite=Lax session cookies; Secure is enabled in production.
- CSRF double-submit token bound to the session hash for authenticated mutations.
- Registration/login rate limits, JSON body limits, parameterized SQL and generic authentication errors.
- Authenticated post publishing, feed visibility filtering, public/private profile reads and follow/unfollow endpoints.
- Static frontend remains served by the same local server.

## Setup

1. Use Node.js 20+ and PostgreSQL 15+.
2. Copy .env.example to .env and set a strong DATABASE_URL.
3. Install dependencies with npm install.
4. Apply the migration: psql DATABASE_URL -v ON_ERROR_STOP=1 -f db/002_trusted_core.sql.
5. Start the app with npm start; open http://localhost:4173.
6. Check GET /healthz for database readiness.

## API

- POST /api/auth/register — JSON: email, username, password, optional displayName.
- POST /api/auth/login — JSON: email, password.
- GET /api/auth/me
- POST /api/auth/logout — requires X-CSRF-Token.
- GET /api/feed?limit=20
- POST /api/posts — JSON: body and visibility (public, followers or private); requires authentication and CSRF.
- GET /api/profiles/:username
- POST /api/users/:username/follow
- DELETE /api/users/:username/follow

The browser must send the telepora_csrf cookie value in X-CSRF-Token for protected mutations.

## Security boundary

This is an initial single-service foundation, not a production security certification. Before public launch: add email verification and recovery, MFA/passkeys, distributed rate limiting, proxy-aware trusted IP handling, session rotation/revocation UI, stronger CSRF/origin policy for deployed domains, privacy/access-control integration tests, dependency auditing, secrets management, backups/restore drills, monitoring and independent security review. Media upload, messaging, AI and creator payments are not included in this milestone.
