# TELEPORA Core security notes

## Current controls
- scrypt password hashing with unique random salts.
- 256-bit opaque session tokens; SHA-256 hashes persisted server-side.
- HttpOnly, SameSite=Strict session cookie; Secure in production.
- Same-origin Origin validation on mutation requests.
- 32 KiB JSON body cap.
- Basic per-IP/per-route login and registration throttling.
- Parameterized PostgreSQL queries and relational constraints.
- Output encoding in the browser feed renderer.

## Before production
1. Add email verification, recovery, MFA/passkeys and credential-stuffing protection.
2. Replace process-local throttling with shared rate limiting and abuse detection.
3. Add account/session revocation UI, session rotation and security event audit logs.
4. Implement explicit visibility authorization for public, followers-only and private content; current feed retrieval exposes public and own posts, while followers/private access semantics are not yet complete.
5. Add moderation, reporting, block/mute, spam controls and content safety workflows.
6. Configure TLS, trusted reverse proxy handling, strict CSP, security headers and deployment secrets.
7. Add database backups, restore drills, migrations, monitoring and incident response.
8. Conduct independent application security and privacy reviews.

Do not put production secrets in the repository. The local JSON store contains password hashes and session hashes and must be treated as private application data.
