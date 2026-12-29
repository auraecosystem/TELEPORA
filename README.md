<img width="1536" height="1024" alt="7FF33EBD-1CCD-48CF-AB4E-5694C353A439" src="https://github.com/user-attachments/assets/62abadff-cf73-4b80-bba3-d20502475e1a" />

# TELEPORA

**Your world, in motion.** TELEPORA is a unified, mobile-first social platform for people, creators and communities.

The repository contains a responsive browser prototype plus the first server-side foundation for Meta business integrations.

## Current frontend prototype

- Responsive social feed with For you, Following and Latest views
- Circles / stories strip and creator suggestions
- Post composer with local preview publishing
- Like and save interactions persisted in browser local storage
- Search across seeded posts
- Profile, explore, community, inbox and notifications navigation shells
- Light/dark appearance toggle
- PWA manifest foundation
- No frontend runtime dependencies

The current browser interactions are a prototype; local storage is not a production database.

## Meta integration foundation

A Node.js API service provides:
- Meta webhook subscription challenge verification
- HMAC-SHA256 webhook signature verification against the raw request body
- PostgreSQL persistence of verified webhook payloads before acknowledging delivery
- A health endpoint

Meta setup and selected use cases are documented in [docs/META-APP-SETUP.md](docs/META-APP-SETUP.md). The platform architecture is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Run the frontend

Open `index.html` in a browser, or serve the repository root:

```bash
python3 -m http.server 4173
```

Visit `http://localhost:4173`.

### Run the integration API

Requirements: Node.js 22+ and PostgreSQL.

```bash
cp .env.example .env
# Set DATABASE_URL, META_APP_SECRET and META_WEBHOOK_VERIFY_TOKEN in .env
psql "$DATABASE_URL" -f db/001_meta_webhook_events.sql
npm install
npm test
npm run start:api
```

Health check: `GET http://localhost:8787/healthz`

Meta webhook callback: `https://YOUR_API_HOST/webhooks/meta`

Do not commit `.env`, Meta App Secrets, access tokens, database credentials or production webhook payloads.

## Product architecture and delivery plan

See:
- [docs/PRODUCT.md](docs/PRODUCT.md) — product thesis, feature domains, security principles and roadmap
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system boundaries and service topology
- [docs/META-APP-SETUP.md](docs/META-APP-SETUP.md) — Meta app use cases, dashboard setup and webhook contract

## Implementation boundary

TELEPORA is not yet a production social network. First-party authentication, durable user/profile/post storage, media upload processing, real-time messaging, moderation workflows, notifications, creator payouts, Meta OAuth token storage and background webhook processing remain future implementation work. The Meta app itself must be created by an authorized administrator in Meta for Developers; this repository does not create or configure an external Meta account.

## License

To be determined by the project owner.
<img width="563" height="408" alt="IMG_0383" src="https://github.com/user-attachments/assets/1bd494a8-f065-47d9-8b47-637e59a986bd" />
