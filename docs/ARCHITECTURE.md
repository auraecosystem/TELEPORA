# TELEPORA Architecture — Initial Direction

## High-level structure

```text
Clients (web / mobile / desktop / spatial)
                 |
          API Gateway / BFF
                 |
   Identity & Policy Control Plane
                 |
  +--------------+------------------+
  |              |                  |
Social         Connect          Community
  |              |                  |
Media         Intelligence       Economy
  +--------------+------------------+
                 |
     Event bus / async workers
                 |
 PostgreSQL · Object storage · Search
 Cache · Observability · Audit records
                 |
 Integration adapters (Meta / other networks)
```

## Core boundaries

- **Identity and policy:** accounts, sessions, consent, roles, authorization, recovery and user data controls.
- **Social engine:** profiles, relationships, content, reactions, feed generation and discovery.
- **Connect engine:** conversations, messages, attachments, presence and call signaling.
- **Community engine:** spaces, membership, roles, events, governance and moderation.
- **Media engine:** upload authorization, scanning, transcoding, metadata and delivery.
- **Intelligence engine:** LMLM gateway, model routing, retrieval, memory scopes and agent permission enforcement.
- **Economy engine:** products, creator plans, orders, entitlements, ledger and payout integrations.
- **Developer engine:** scoped API credentials, app registration, webhooks, rate limits and extension sandbox.
- **Integration adapters:** external providers are isolated; provider credentials are encrypted and never exposed to clients.

## Recommended initial stack (decision proposal)

- Web client: TypeScript + React + Vite, with accessible component primitives.
- API: Node.js + TypeScript, modular HTTP service.
- Data: PostgreSQL; Redis-compatible cache only when required; object storage for media.
- Realtime: WebSocket gateway with durable event/outbox pattern.
- Search: PostgreSQL full-text first; dedicated search service when scale warrants it.
- AI: LMLM behind a policy-enforcing inference gateway.
- Operations: structured logs, metrics, traces, backups, migrations and CI.

The current v0.1 prototype is intentionally dependency-free and uses Node's built-in HTTP server. The stack above is a proposed production direction, not an implemented stack.

## Security baseline before production

- Argon2id password hashing, short-lived access tokens and rotated refresh sessions.
- MFA/passkeys and secure account recovery.
- Explicit authorization checks on every resource and action.
- Rate limits, anti-automation controls and abuse reporting.
- Encryption in transit and at rest; envelope encryption for provider tokens.
- Upload type validation, malware scanning and media processing isolation.
- Audit trails for privileged actions and agent tool calls.
- Consent, export, deletion and retention workflows.
- Threat modeling and independent security review before launch.
