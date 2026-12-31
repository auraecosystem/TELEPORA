# Social dashboard

Open `/social.html` for the feed-first TELEPORA social surface. The existing application remains available at `/`.

## Implemented integration

- Feed reads from the existing `GET /api/posts` endpoint.
- Publishing uses the existing authenticated `POST /api/posts` endpoint.
- Reactions use the existing authenticated `POST /api/posts/:id/reaction` endpoint.
- Profile identity is loaded from `GET /api/auth/me`.
- Search, responsive layout, light/dark mode, share-link copy and composer interactions run client-side.
- Requests remain same-origin and use the existing HttpOnly session cookie. No third-party service is contacted.

## Explicit limitations

Stories, following-feed ranking, comments UI, saved posts, notifications and media uploads are not represented as durable features on this page yet. Feed tabs are presentational until their API contracts exist. Media upload requires operator-configured storage. The local JSON adapter is not horizontally scalable production storage.

## Validation

Run `npm test` and `npm start`, then open `http://localhost:4173/social.html`. Verify feed reads, authenticated publishing, reaction persistence and anonymous publishing rejection.
