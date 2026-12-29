# TELEPORA — Unified Web Architecture

## Product boundary

TELEPORA is the social network. Meta is an optional external integration provider. A user must be able to register, publish, follow, discover, communicate and participate in communities without connecting Facebook, Instagram, Messenger or WhatsApp.

## System topology

```text
Browser / PWA
  ├── Social experience: feed, profiles, search, communities, creator studio
  ├── First-party identity and consent
  └── Connected accounts UI
          |
          v
Versioned application API (/api/v1)
  ├── Identity & sessions
  ├── Social graph & feed
  ├── Publishing & media
  ├── Messaging & notifications
  ├── Communities & moderation
  ├── Creator commerce
  └── Integration gateway
          |
          +---- PostgreSQL (source of truth)
          +---- Object storage (private media; signed URLs)
          +---- Durable queue (webhooks, media, notifications)
          +---- Realtime gateway (WebSocket/pub-sub)
          +---- Search index (later; PostgreSQL FTS first)
          |
          v
Provider adapters
  ├── Meta: Facebook Login for Business, Instagram, Messenger, WhatsApp
  ├── LMLM: optional user-controlled AI capabilities
  └── Future providers behind the same adapter contract
```

## Recommended implementation stack

- Web: preserve the current responsive prototype; evolve to TypeScript + React/Next.js when the product API is ready.
- API: Node.js 22+ service with versioned routes and strict request validation.
- Database: PostgreSQL; migrations are versioned and reviewed.
- Media: S3-compatible object storage, signed uploads, MIME sniffing, size limits and asynchronous scanning/transcoding.
- Realtime: WebSocket gateway backed by a durable pub/sub service.
- Jobs: durable queue for webhook delivery, notifications and media processing.
- Observability: structured redacted logs, metrics, tracing and an append-only security audit trail.

The repository currently has a static frontend prototype. The API and database files added with this change are an integration foundation, not a claim that every product domain is already implemented.

## Core bounded contexts

| Domain | Responsibilities |
|---|---|
| Identity | First-party accounts, sessions, profile, devices, consent |
| Social | Follow/block/mute, posts, comments, reactions, bookmarks, feed |
| Media | Upload authorization, asset metadata, processing and delivery |
| Communication | Conversations, participants, messages, attachments, read state |
| Communities | Spaces, membership, roles, channels, events |
| Trust & safety | Reports, moderation cases, appeals, audit events |
| Creator | Analytics, scheduling, memberships, orders and payouts |
| Integrations | OAuth state, provider tokens, webhook ingestion, revocation |

## Meta integration boundary

Meta is an adapter, not the canonical social graph.

- Store provider account identifiers separately from TELEPORA user IDs.
- Request only permissions required by a feature and obtain explicit user consent.
- Keep app secrets and access tokens server-side; encrypt tokens at rest using a managed key.
- Verify webhook signatures before parsing or processing events.
- Persist webhook events durably before acknowledging delivery; process them asynchronously and idempotently.
- Support disconnect/revocation and token expiry.
- Never scrape Meta surfaces or imply that a permission grants access to data outside its documented scope.
- Business asset connections do not grant permission to impersonate a user or publish without an explicit user action.

## Initial delivery sequence

1. Stabilize the responsive prototype and accessibility baseline.
2. Add first-party authentication, profile and PostgreSQL persistence.
3. Implement posts, media, follow graph, feed, comments, reactions and reporting.
4. Add Meta business-account connection and webhook ingestion.
5. Add inbox, communities, notifications and creator tooling.
6. Add optional LMLM capabilities with explicit controls and privacy boundaries.

## Security gates before public launch

- Threat model and abuse cases reviewed.
- OAuth state is one-time, short-lived and bound to the initiating session.
- Tokens encrypted at rest and never returned to browser JavaScript.
- Webhook signature verified against the raw request body.
- Rate limits, CSRF protection, strict CORS and CSP configured.
- Authorization enforced server-side for every resource.
- Data export, deletion, retention and consent workflows implemented.
- Dependency, unit, integration, accessibility and load tests pass.
- Privacy policy, terms, support contact and Meta App Review screencasts prepared.
