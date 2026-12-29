# TELEPORA — Meta Developer App Configuration

## App profile

- **App name:** TELEPORA
- **Platform:** Web
- **Recommended Meta app type:** Business
- **Purpose:** Let TELEPORA users who manage business assets connect supported Instagram, Messenger and WhatsApp capabilities to their TELEPORA workspace.
- **Ownership:** Select the correct TELEPORA business portfolio when creating the app. Do not use a personal or unrelated business portfolio.

## Select these use cases

1. **Manage everything on your Page**
   - Connect eligible Facebook Pages for supported Page management and publishing workflows.
2. **Manage messaging & content on Instagram**
   - Connect eligible professional Instagram accounts.
   - Add only the Instagram messaging/content permissions required by the features actually shipped.
3. **Engage with customers on Messenger from Meta**
   - Connect Facebook Pages and support Page messaging workflows.
4. **Connect with customers through WhatsApp**
   - Onboard WhatsApp Business Accounts and phone numbers.
   - Support business-initiated notifications only where policy and template requirements permit.
## Business authorization

Configure **Facebook Login for Business** for business-owner authorization and Meta asset onboarding. Treat this as the authorization product/flow in the dashboard, not as a guaranteed separately selectable use-case tile.

Meta may show different compatible combinations in the current app creation flow. If the dashboard rejects a combination, create a separate provider app for the incompatible use case rather than forcing unrelated permissions into the same app.

## Important identity distinction

This Business app is for connecting business assets. It is not the login system for every TELEPORA consumer.

TELEPORA must retain first-party accounts. If consumer Facebook Login is later required, create a separate Consumer app for that purpose, because Meta app type is a foundational choice and the Business app's business permissions should not be used as a substitute for consumer authentication.

## Setup checklist in Meta for Developers

1. Open https://developers.facebook.com/apps/ and create an app named **TELEPORA**.
2. Choose the **Business** app type and the use cases listed above that are offered and compatible in the dashboard.
3. Associate the correct business portfolio. Complete business verification if Meta requires it for the production permissions or assets you need.
4. Add the production and staging domains to App Domains and configure the exact HTTPS OAuth redirect URI(s).
5. Configure the Instagram, Messenger and WhatsApp products/use cases and their webhook subscriptions.
6. Set the webhook callback URL to `https://YOUR_API_HOST/webhooks/meta`.
7. Set a long random webhook verify token. Keep it separate from the Meta App Secret.
8. Configure the required webhook fields for each enabled product. Subscribe only to events TELEPORA processes.
9. Test with app roles and test assets before requesting Advanced Access or App Review.
10. Provide a privacy policy, data deletion instructions, support contact and feature-specific screencasts before production review.

## Environment variables

Copy `.env.example` to `.env` for local development. Never commit the populated file.

- `META_APP_ID`: App ID from Meta App Dashboard.
- `META_APP_SECRET`: App Secret; server-side only.
- `META_GRAPH_VERSION`: Graph API version approved for this app.
- `META_WEBHOOK_VERIFY_TOKEN`: random webhook verification secret chosen by TELEPORA.
- `DATABASE_URL`: PostgreSQL connection string.

## Webhook contract

The initial server foundation implements Meta's GET webhook challenge and POST signature verification. POST events are written to `meta_webhook_events` before the endpoint acknowledges them. A background worker, idempotency strategy and provider-specific event processors must be added before enabling production subscriptions.

## Permission discipline

Do not request every permission during initial setup. Start in Development Mode with test users/assets. Add the minimum permissions needed for a demonstrated feature, then complete Meta App Review and business verification where required. Permission names and eligibility can change; use the live use-case configuration and official documentation as the source of truth.

## Current implementation status

- [x] Meta app configuration plan
- [x] Environment variable contract
- [x] Webhook challenge verification
- [x] Raw-body webhook signature verification
- [x] Durable webhook event persistence (PostgreSQL)
- [ ] Create the app in the TELEPORA Meta developer account
- [ ] Add credentials and configure dashboard products/use cases
- [ ] Configure OAuth redirect and provider token storage/encryption
- [ ] Add background processing, retries and idempotency
- [ ] Complete App Review and production verification

The repository change does not create a Meta developer app or access the user's Meta account. The dashboard creation and credential setup must be completed by an authorized account administrator.
