# TELEPORA architecture — Core v0.2

## Product boundary

TELEPORA is a social platform and extensible social technology ecosystem. Open Graph metadata is a sharing capability, not the product's identity or primary graph. TELEPORA owns its first-party identity, social relationships, content and authorization model. Meta and other networks are optional adapters and must not become dependencies for core operation.

## Implemented Core v0.2

- Node.js HTTP application serving the existing responsive frontend and JSON API.
- First-party registration and login using scrypt password hashes.
- Opaque random session tokens in HttpOnly, SameSite=Strict cookies; only SHA-256 token hashes are stored.
- Persistent local development adapter using an atomic JSON file.
- PostgreSQL adapter selected by `DATABASE_URL`, using the optional `pg` driver.
- SQL schema for users, sessions, posts, follows, reactions and comments.
- API endpoints for account lifecycle, profile updates, posts, reactions, comments and follows.
- Browser interface connected to the first-party auth and social APIs.

## Logical engines

1. Social Engine — identity references, profiles, relationships, feeds, posts and discovery.
2. Connect Engine — messaging, presence, voice/video and translation (planned).
3. Intelligence Engine — LMLM inference, personal agents, retrieval and user-controlled assistance (planned).
4. Community Engine — groups, events, governance and shared knowledge (planned).
5. Media Engine — uploads, stories, streaming and creator publishing (planned).
6. Economy Engine — memberships, commerce, licensing and payouts (planned).
7. Identity Engine — credentials, privacy, account recovery and portable identity (partially foundational).
8. Developer Engine — API keys, scopes, SDKs, extension manifests and app directory (planned).
9. Spatial Engine — AR, virtual spaces, wearables and presence (planned).

## Request flow

Browser → same-origin HTTP API → authentication/session boundary → store adapter → local JSON or PostgreSQL. Future engines should use internal domain interfaces and asynchronous events rather than importing each other's persistence details.

## Storage strategy

The JSON adapter is a single-process local development convenience. It is not safe for multi-instance production operation. PostgreSQL is the intended durable production store; apply `db/001_core.sql` before setting `DATABASE_URL`. Use managed backups, migrations, connection pooling and least-privilege database credentials in production.

## Security boundary

Passwords are never returned by the API. Session tokens are random and only their hashes are stored. Cookies are HttpOnly and SameSite=Strict, with Secure enabled in production. Mutation requests with a mismatched Origin are rejected. SQL is parameterized. This is a baseline, not a completed production security certification.

## Next architecture milestones

- Email verification, recovery, passkeys/MFA and session/device management.
- Authorization-aware follower/private feeds and profile visibility controls.
- Media upload pipeline with signed object-storage URLs and content scanning.
- Moderation/reporting, audit trail, anti-spam and distributed rate limiting.
- Real-time event gateway for messaging and notifications.
- LMLM adapter boundary with explicit user consent, tool scopes and auditability.
- Developer platform: scoped OAuth, app review, event subscriptions, SDK and sandbox.
- External social adapters isolated behind permission-aware connectors.

## Connect Engine — v0.3

The first Connect slice supports authenticated one-to-one conversations, message history, message creation, and recipient notifications. The local file adapter persists these records across restarts. PostgreSQL mode uses `db/002_connect.sql` and parameterized queries. Conversation membership is checked for every read and write; message bodies are limited to 4,000 characters. Notifications are currently generated for new messages only.

This is not yet real-time transport: clients must poll the API. WebSocket/SSE delivery, group conversations, read receipts, typing indicators, attachments, block/report controls, push notifications, and end-to-end encryption require subsequent design and implementation. The current server-side storage and transport must not be described as end-to-end encrypted.
