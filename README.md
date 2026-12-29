# TELEPORA

**Beyond Social. Beyond Connection.**

TELEPORA is a modular social technology ecosystem for people, creators, communities, developers and user-authorized AI experiences.

## Current engineering status

This branch introduces the **Trusted Core v0.2** backend foundation. It is not yet a production launch and the existing browser interface still uses local demo interactions.

Implemented in this branch:
- PostgreSQL schema for users, profiles, sessions, follows, posts, comments, reactions, bookmarks, reports and audit events.
- Account registration and login with salted scrypt password hashes.
- Opaque database-backed sessions, HttpOnly cookies and session-bound CSRF tokens.
- Rate-limited authentication routes and parameterized database queries.
- Authenticated post publishing, visibility-aware feed reads, profile reads and follow/unfollow endpoints.
- Local static frontend and API served from one Node.js process.
- Unit tests for password hashing and opaque session tokens.

Not yet implemented: email verification/recovery, MFA/passkeys, media upload, realtime messaging, community features, live LMLM inference, creator payouts, blockchain, production deployment and distributed rate limiting. The UI is not yet wired to the new API.

## Requirements

- Node.js 20+
- PostgreSQL 15+

## Run locally

1. Copy .env.example to .env and configure DATABASE_URL.
2. Install dependencies: npm install.
3. Apply the trusted-core migration:

   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/002_trusted_core.sql

4. Start: npm start
5. Open http://localhost:4173.
6. Verify API/database readiness at http://localhost:4173/healthz.

The frontend can still be opened without a database, but API routes return 503 until DATABASE_URL is configured and migrations are applied.

## API routes

- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me
- POST /api/auth/logout
- GET /api/feed?limit=20
- POST /api/posts
- GET /api/profiles/:username
- POST /api/users/:username/follow
- DELETE /api/users/:username/follow

Protected mutations require the telepora_csrf cookie value in the X-CSRF-Token header. See docs/TRUSTED-CORE-v0.2.md for request shapes and security boundaries.

## Verification

- npm run check — JavaScript syntax checks.
- npm test — automated unit and prototype tests.

## Repository map

- index.html, styles.css, app.js — responsive product prototype.
- server.mjs — static server and API entry point.
- server/core-api.mjs — trusted-core HTTP routes.
- server/security.mjs — password/session cryptographic helpers.
- server/index.mjs — separate Meta webhook integration service.
- db/ — PostgreSQL migrations.
- docs/ — product, architecture and implementation notes.
- test/ — Node.js test suite.

## Security boundary

This is an initial implementation foundation, not a production security certification. Before public launch, complete email verification and recovery, MFA/passkeys, distributed abuse controls, privacy/access-control integration tests, dependency auditing, managed secrets, backups and restore drills, observability, deployment hardening and an independent security review. Do not expose this service publicly before those controls are completed.
