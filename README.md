# TELEPORA — Beyond Social. Beyond Connection.

TELEPORA is a future-oriented social technology platform. This repository contains the local Core v0.2 implementation: a responsive social interface, first-party authentication, persistent accounts, posts, reactions, comments, follows, direct messaging, message notifications, and PostgreSQL migrations.

## Requirements
- Node.js 20+
- No external services required for local mode
- PostgreSQL 14+ is optional for database mode

## Run locally

Implemented in this branch:
- PostgreSQL schema for users, profiles, sessions, follows, posts, comments, reactions, bookmarks, reports and audit events.
- Account registration and login with salted scrypt password hashes.
- Opaque database-backed sessions, HttpOnly cookies and session-bound CSRF tokens.
- Rate-limited authentication routes and parameterized database queries.
- Authenticated post publishing, visibility-aware feed reads, profile reads and follow/unfollow endpoints.
- Local static frontend and API served from one Node.js process.
- Unit tests for password hashing and opaque session tokens.

Open http://localhost:4173. The default local mode stores data in `data/telepora.local.json`; that file is created automatically and should be kept private. It is a single-process development store, not a horizontally scalable production database.

## PostgreSQL mode

Install the optional PostgreSQL driver and create a database:

```bash
npm install
createdb telepora
psql "$DATABASE_URL" -f db/001_core.sql
psql "$DATABASE_URL" -f db/002_connect.sql
```

Set `DATABASE_URL` in the process environment and start the server. For a local non-TLS database, set `PGSSL=disable`.

## Implemented API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health and storage mode |
| POST | `/api/auth/register` | Create account and session |
| POST | `/api/auth/login` | Authenticate and create session |
| POST | `/api/auth/logout` | Revoke current session |
| GET | `/api/auth/me` | Current authenticated user |
| GET | `/api/posts` | Recent public posts and own posts |
| POST | `/api/posts` | Publish a post (authenticated) |
| POST | `/api/posts/:id/reaction` | Toggle a reaction |
| POST | `/api/posts/:id/comments` | Add a comment |
| POST/DELETE | `/api/users/:id/follow` | Follow or unfollow |
| PATCH | `/api/profile` | Update display name and bio |
| POST | `/api/conversations` | Create or retrieve a one-to-one conversation by username |
| GET | `/api/conversations` | List the authenticated user's conversations |
| GET/POST | `/api/conversations/:id/messages` | Read or send conversation messages |
| GET | `/api/notifications` | List message notifications |
| POST | `/api/notifications/read` | Mark notifications as read |

## Security foundations

- Passwords use Node.js scrypt with per-password random salts.
- Session tokens are random, HttpOnly, SameSite=Strict cookies; only token hashes are persisted.
- Mutating requests reject cross-origin browser requests.
- API request bodies have a 32 KiB limit; registration and login are rate-limited.
- SQL statements are parameterized and database constraints enforce key invariants.
- Secrets and the local data file must never be committed.

Before public production deployment, add email verification, password reset, MFA/passkeys, robust distributed rate limiting, audit logs, content/report moderation, visibility-aware feed authorization, CSRF tokens for any cross-site auth requirement, database backups, observability, object storage, and a security review. The local JSON adapter is for development only.

## Product engines

Social · Connect · Intelligence · Community · Media · Economy · Identity · Developer · Spatial.

Direct one-to-one messaging and message notifications are implemented as request/response APIs; WebSocket delivery, group messaging, calls, media transfer, external network adapters, payments, spatial interfaces and developer app marketplace remain roadmap/integration foundations; no third-party service is contacted by this local build.

## Current release boundary

Core v0.3 is a local engineering foundation, not a public production launch. The PostgreSQL adapter is implemented but requires the optional `pg` package and a database provisioned by the operator. The local JSON adapter is the zero-configuration default. No external Meta, AI, payment, messaging or storage provider is contacted.
