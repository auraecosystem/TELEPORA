# TELEPORA — Product and Engineering Direction

## Product thesis

TELEPORA is a social platform where identity, media, conversation, communities and creator-owned value live in one coherent experience. It should borrow familiar interaction patterns from established social products without copying their protected branding, assets, or proprietary implementation.

## Experience pillars

1. **Social graph** — profiles, follows, feed ranking, replies, reactions, saves and sharing.
2. **Media-native creation** — photos, short video, long-form posts, stories, carousels, drafts and accessible publishing.
3. **Private communication** — one-to-one and group messaging, attachments, read states, blocking and reporting.
4. **Communities** — public/private spaces, roles, moderation, events, channels and collaborative projects.
5. **Creator studio** — audience analytics, scheduling, memberships, subscriptions, digital products and transparent payouts.
6. **Discovery** — search, topics, recommendations, trends and opt-in personalization.
7. **AI assistance** — optional caption and accessibility support, creator workflows, spam detection and semantic discovery with user controls.
8. **Portable identity and value** — optional wallet linking and verifiable credentials; no token or wallet required to use core social features.

## Proposed architecture

- **Web client:** TypeScript + React (or a compatible meta-framework), responsive design system and progressive enhancement.
- **API:** versioned REST or typed RPC boundary; server-side authorization for every protected operation.
- **Data:** PostgreSQL for accounts, relationships, posts, comments, communities and entitlements.
- **Media:** object storage with signed upload/download URLs, image/video processing and CDN delivery.
- **Realtime:** WebSocket or managed pub/sub for messaging, presence and live activity.
- **Search:** PostgreSQL full-text initially; dedicated search service when scale requires it.
- **Jobs:** queue-backed media processing, notifications, moderation and analytics aggregation.
- **Observability:** structured logs, metrics, tracing, audit events and error reporting.

Technology selections are proposals, not implemented integrations. Choose vendors only after deployment, privacy, cost and operational requirements are confirmed.

## Core data domains

- Identity: User, Profile, Session, Device, Consent, Credential
- Social: Follow, Block, Mute, Post, MediaAsset, Comment, Reaction, Bookmark
- Communication: Conversation, Participant, Message, Attachment
- Community: Community, Membership, Role, Channel, Event, ModerationCase
- Creator: CreatorAccount, Subscription, Product, Order, Payout, AnalyticsEvent
- Trust: Report, ModerationAction, Appeal, AuditLog

## Security and trust requirements

- Secure password hashing or a vetted identity provider; short-lived sessions and refresh-token rotation.
- Authorization enforced server-side; never trust client-supplied ownership or role fields.
- Rate limits, abuse detection, upload validation, file size/type limits and malware scanning.
- CSRF protection where cookie sessions are used; strict CORS, CSP and secure headers.
- Private media served through scoped signed URLs; secrets only in managed server-side configuration.
- Block, mute, report, appeal, account export and account deletion flows.
- Data minimization, explicit consent and retention policies; do not train models on private content without informed opt-in.
- Wallet integrations must be optional and must never expose seed phrases or private keys to TELEPORA.

## Delivery phases

### Phase 0 — Foundation (current)
Responsive prototype, interaction model, product specification and repository baseline.

### Phase 1 — Real social MVP
Authentication, profile management, posts/media, follows, feed APIs, comments, reactions, saves, search, reporting and moderation basics.

### Phase 2 — Communication and community
Realtime inbox, group conversations, community spaces, roles, channels, events and notification preferences.

### Phase 3 — Creator economy
Creator analytics, scheduling, memberships, subscriptions, digital goods, payout ledger and fraud controls.

### Phase 4 — Intelligence and portability
User-controlled AI assistance, semantic discovery, interoperable identity and optional wallet-linked features.

## Non-goals for the first release

- A proprietary token or pay-to-use social graph.
- Fully autonomous AI moderation without human appeal.
- End-to-end encryption claims before independent design and security review.
- Claims of production-grade scale before load testing and operational readiness.

## Initial acceptance criteria

- Layout works at 360px mobile width and common desktop widths.
- Keyboard users can navigate primary actions and dialogs.
- Forms validate input and provide clear feedback.
- No secrets or private credentials are committed.
- Unit, accessibility, dependency and build checks are added before production release.
- Every server-side action enforces authentication, authorization, validation and rate limits.
