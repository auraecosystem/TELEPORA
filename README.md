# TELEPORA

**Your world, in motion.** TELEPORA is a mobile-first social platform concept for people, creators and communities.

This repository is being built in public as a progressive product foundation. The current branch contains a dependency-free, responsive frontend prototype that can be opened directly in a browser.

## Current prototype

- Responsive social feed with For you, Following and Latest views
- Story / Circles strip and creator suggestions
- Post composer with local preview publishing
- Like and save interactions persisted in browser local storage
- Search across seeded posts
- Profile, explore, community, inbox and notifications navigation shells
- Light/dark appearance toggle
- PWA manifest foundation
- No external runtime dependencies

## Run locally

Open `index.html` in a browser, or serve the repository root with any static file server:

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

## Important implementation boundary

This is a frontend prototype, not a production social network. Authentication, durable user accounts, media uploads, real-time messaging, moderation, notifications, APIs, database persistence, creator payouts and Web3 integrations are not yet connected. Demo content is illustrative. Browser local storage is used only for prototype interactions.

## Product direction

See [docs/PRODUCT.md](docs/PRODUCT.md) for the proposed product architecture, phased roadmap, security principles and acceptance criteria.

## License

To be determined by the project owner.
